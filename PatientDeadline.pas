unit PatientDeadline;

{
  load-aware-deadlines LAD2.3 (LAD-D1, LAD-D2, LAD-D8; F-0151): срок ожидания, который считает только то
  время, когда процессор был доступен. Число срока — у вызывающего и прежнее; меняется ход времени.
  Парный модуль сервера — HostKitCore/server/process-deadline.ts, правила те же.

  Спрашивать Expired можно сколь угодно часто: раз в PATIENT_TICK_MS он разбирает прошедший отрезок.
  Отрезок НЕ засчитывается, если:
    * ждём процесс (aPid <> 0), и у него или его потомка есть поток, который готов работать и стоит в
      очереди к процессору (снимок ядра, NtQuerySystemInformation; прав администратора не надо);
    * ждём не процесс (aPid = 0), и за отрезок не простаивало ни одно ядро (GetSystemTimes);
    * ждём процесс, который сам ждёт устройство (aWaitsForDevice), — любое из двух: его потоки спят,
      пока голодает чужая служба связи;
    * стоял сам ожидающий: между двумя вопросами прошло больше двух шагов. Ответ за это время мог
      прийти, а прочитать его было некому.
  Узнать не удалось — отрезок засчитывается: обычные часы, а не вечное ожидание.
}

{$mode objfpc}{$H+}

interface

const
    PATIENT_TICK_MS = 1000;

type
    TPatientDeadline = class
    private
        Fpid: LongWord;
        FtimeoutMs: QWord;
        FcountedMs: QWord;
        FtickAt: QWord;
        FidleTime: QWord;
        FidleKnown: Boolean;
        FwatchIdle: Boolean;
        function starvedSinceTick: Boolean;
    public
        { aPid — процесс, которого ждут; 0 — ждут не процесс. }
        constructor Create(aTimeoutMs: QWord; aPid: LongWord = 0; aWaitsForDevice: Boolean = False);
        { Срок — заново, с этого момента. }
        procedure Restart;
        function Expired: Boolean;
    end;

implementation

uses
    Windows, SysUtils;

const
    SYSTEM_PROCESS_INFORMATION   = 5;
    STATUS_SUCCESS               = 0;
    STATUS_INFO_LENGTH_MISMATCH  = LongInt($C0000004);
    { SYSTEM_PROCESS_INFORMATION и SYSTEM_THREAD_INFORMATION, 64 бита. }
    PROCESS_THREAD_COUNT         = $04;
    PROCESS_CREATE_TIME          = $20;
    PROCESS_PID                  = $50;
    PROCESS_PARENT_PID           = $58;
    PROCESS_HEADER_SIZE          = $100;
    THREAD_SIZE                  = $50;
    THREAD_STATE                 = $44;
    THREAD_STATE_READY           = 1;
    THREAD_STATE_DEFERRED_READY  = 7;

type
    TFamilyMember = record
        pid: QWord;
        createTime: Int64;
    end;

function NtQuerySystemInformation(aClass: LongWord; aBuffer: Pointer; aLength: LongWord;
    aNeeded: PLongWord): LongInt; stdcall; external 'ntdll.dll';
{ Своё объявление: в модуле Windows этой версии FPC его параметры — var, а нужен только простой. }
function getSystemIdleTime(aIdle, aKernel, aUser: Pointer): LongBool; stdcall;
    external 'kernel32.dll' name 'GetSystemTimes';

{*******************************************************************************
* readSystemProcesses
*   Процессы системы с потоками; пусто — узнать не удалось.
*******************************************************************************}
function readSystemProcesses: TBytes;
var
    status: LongInt;
    needed: LongWord;
    attempt: Integer;
begin
    Result := nil;
    SetLength(Result, 1024 * 1024);
    { Список растёт между двумя вызовами — берём с запасом и пробуем ещё. }
    for attempt := 1 to 4 do
    begin
        needed := 0;
        status := NtQuerySystemInformation(SYSTEM_PROCESS_INFORMATION, @Result[0], Length(Result), @needed);
        if status = STATUS_SUCCESS then
            Exit;
        if status <> STATUS_INFO_LENGTH_MISMATCH then
            Break;
        SetLength(Result, needed * 2);
    end;
    Result := nil;
end;

{*******************************************************************************
* processWaitsForCpu
*   Есть ли у процесса aPid или его потомка поток, который готов работать, но
*   ждёт процессор. Потомки нужны: программа-генератор бывает обёрткой (py.exe),
*   и считает не она. Потомок рождён не раньше родителя — иначе это чужой
*   процесс, чей умерший родитель отдал свой PID нашему.
*******************************************************************************}
function processWaitsForCpu(aPid: LongWord): Boolean;
var
    info: TBytes;
    entry: PByte;
    family: array of TFamilyMember;
    pid: QWord;
    parent: QWord;
    createTime: Int64;
    grown: Boolean;
    known: Boolean;
    i: Integer;

    function nextEntry: Boolean;
    var
        offset: LongWord;
    begin
        offset := PLongWord(entry)^;
        Result := offset <> 0;
        Inc(entry, offset);
    end;

    procedure addMember;
    begin
        SetLength(family, Length(family) + 1);
        family[High(family)].pid := pid;
        family[High(family)].createTime := createTime;
        grown := True;
    end;

    function hasReadyThread: Boolean;
    var
        thread: Integer;
        state: LongWord;
    begin
        for thread := 0 to Integer(PLongWord(entry + PROCESS_THREAD_COUNT)^) - 1 do
        begin
            state := PLongWord(entry + PROCESS_HEADER_SIZE + thread * THREAD_SIZE + THREAD_STATE)^;
            if (state = THREAD_STATE_READY) or (state = THREAD_STATE_DEFERRED_READY) then
                Exit(True);
        end;
        Result := False;
    end;
begin
    Result := False;
    info := readSystemProcesses;
    if info = nil then
        Exit;

    family := nil;
    { Порядок списка родства не обещает — проходим, пока семья растёт. }
    repeat
        grown := False;
        entry := @info[0];
        repeat
            pid := PQWord(entry + PROCESS_PID)^;
            parent := PQWord(entry + PROCESS_PARENT_PID)^;
            createTime := PInt64(entry + PROCESS_CREATE_TIME)^;
            known := False;
            for i := 0 to High(family) do
                known := known or (family[i].pid = pid);
            if not known then
            begin
                if pid = aPid then
                    addMember
                else
                    for i := 0 to High(family) do
                        if (family[i].pid = parent) and (family[i].createTime <= createTime) then
                        begin
                            addMember;
                            Break;
                        end;
                if (Length(family) > 0) and (family[High(family)].pid = pid) and hasReadyThread then
                    Exit(True);
            end;
        until not nextEntry;
    until not grown;
end;

{*******************************************************************************
* Create
*******************************************************************************}
constructor TPatientDeadline.Create(aTimeoutMs: QWord; aPid: LongWord; aWaitsForDevice: Boolean);
begin
    inherited Create;
    FtimeoutMs := aTimeoutMs;
    Fpid := aPid;
    FwatchIdle := (aPid = 0) or aWaitsForDevice;
    Restart;
end;

{*******************************************************************************
* Restart
*******************************************************************************}
procedure TPatientDeadline.Restart;
begin
    FcountedMs := 0;
    FtickAt := GetTickCount64();
    FidleTime := 0;
    FidleKnown := FwatchIdle and getSystemIdleTime(@FidleTime, nil, nil);
end;

{*******************************************************************************
* starvedSinceTick
*******************************************************************************}
function TPatientDeadline.starvedSinceTick: Boolean;
var
    idleTime: QWord;
    idleKnown: Boolean;
begin
    Result := False;
    if FwatchIdle then
    begin
        idleTime := 0;
        idleKnown := getSystemIdleTime(@idleTime, nil, nil);
        { Простой, который с начала работы машины равен нулю, — счётчик не работает, а не нехватка. }
        Result := idleKnown and FidleKnown and (idleTime > 0) and (idleTime = FidleTime);
        FidleTime := idleTime;
        FidleKnown := idleKnown;
    end;
    if (not Result) and (Fpid <> 0) then
        Result := processWaitsForCpu(Fpid);
end;

{*******************************************************************************
* Expired
*******************************************************************************}
function TPatientDeadline.Expired: Boolean;
var
    elapsedMs: QWord;
begin
    elapsedMs := GetTickCount64() - FtickAt;
    if (elapsedMs < PATIENT_TICK_MS) and (FcountedMs + elapsedMs < FtimeoutMs) then
        Exit(False);

    if (not starvedSinceTick) and (elapsedMs <= 2 * PATIENT_TICK_MS) then
        Inc(FcountedMs, elapsedMs);
    FtickAt := GetTickCount64();
    Result := FcountedMs >= FtimeoutMs;
end;

end.
