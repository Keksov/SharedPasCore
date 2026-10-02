export interface DeviceInfo {
  readonly index: number
  readonly mac: string
  readonly name: string
  readonly type: string
  readonly comPort?: string
  readonly capabilities: readonly string[]
}

/** Maps GATT service names (from device_type) to capability ids */
const gattServiceToCapability: Record<string, string> = {
  "Heart Rate": "ecg",
  "Blood Pressure": "blood_pressure",
}

function deriveCapabilities(deviceType: string, comPort?: string): readonly string[] {
  const caps: string[] = []
  if (comPort) caps.push("eeg")
  for (const service of deviceType.split("+")) {
    const cap = gattServiceToCapability[service]
    if (cap !== undefined && !caps.includes(cap)) caps.push(cap)
  }
  return caps
}

export type BodyMonitorState = "idle" | "starting" | "running" | "stopping"
export const REPLAY_SPEED_OPTIONS = [1, 2, 4, 10] as const
export type ReplaySpeed = (typeof REPLAY_SPEED_OPTIONS)[number]

export interface BodyMonitorStdioConfigureRequest {
  readonly type: "bodymonitor_stdio_configure"
  readonly params: readonly string[]
}

export interface BodyMonitorStdioStartRequest {
  readonly type: "bodymonitor_stdio_start"
}

export interface BodyMonitorStdioStopRequest {
  readonly type: "bodymonitor_stdio_stop"
}

export interface BodyMonitorStdioSetParamRequest {
  readonly type: "bodymonitor_stdio_setparam"
  readonly key: string
  readonly value: string
}

export interface BodyMonitorStdioQuitRequest {
  readonly type: "bodymonitor_stdio_quit"
}

export interface BodyMonitorServerListDevicesRequest {
  readonly type: "bodymonitor_server_list_devices"
}

export interface BodyMonitorServerPingDeviceRequest {
  readonly type: "bodymonitor_server_ping_device"
  readonly mac: string
}

export interface BodyMonitorServerDiagnoseEegRequest {
  readonly type: "bodymonitor_server_diagnose_eeg"
  readonly mac: string
}

export interface BodyMonitorAlphaRelaxationStartRequest {
  readonly type: "bodymonitor_request_alpha_relaxation_start"
  readonly durationMin: number
}

export interface BodyMonitorAlphaRelaxationStopRequest {
  readonly type: "bodymonitor_request_alpha_relaxation_stop"
}

export interface BodyMonitorSleepDrowseStartRequest {
  readonly type: "bodymonitor_request_sleep_drowse_start"
  readonly durationMin: number
}

export interface BodyMonitorSleepDrowseStopRequest {
  readonly type: "bodymonitor_request_sleep_drowse_stop"
}

export interface ReplayStartRequest {
  readonly type: "replay_start"
  readonly sessionId: number
  readonly timestampMs?: number
}

export interface ReplayStopRequest {
  readonly type: "replay_stop"
}

export interface ReplayPauseRequest {
  readonly type: "replay_pause"
}

export interface ReplaySeekRequest {
  readonly type: "replay_seek"
  readonly timestampMs: number
}

export interface ReplaySetSpeedRequest {
  readonly type: "replay_set_speed"
  readonly speed: ReplaySpeed
}

export type BodyMonitorBrowserMessage =
  | BodyMonitorServerListDevicesRequest
  | BodyMonitorServerPingDeviceRequest
  | BodyMonitorServerDiagnoseEegRequest
  | BodyMonitorAlphaRelaxationStartRequest
  | BodyMonitorAlphaRelaxationStopRequest
  | BodyMonitorSleepDrowseStartRequest
  | BodyMonitorSleepDrowseStopRequest
  | ReplayStartRequest
  | ReplayStopRequest
  | ReplayPauseRequest
  | ReplaySeekRequest
  | ReplaySetSpeedRequest
  | BodyMonitorStdioConfigureRequest
  | BodyMonitorStdioStartRequest
  | BodyMonitorStdioStopRequest
  | BodyMonitorStdioSetParamRequest
  | BodyMonitorStdioQuitRequest

export type AudioFileKind = "wav" | "flac" | "gnaural"

export type AudioTransportState = "idle" | "loading" | "playing" | "paused" | "stopping"

export type AudioRenderState = "idle" | "rendering" | "ready" | "failed"

export interface AudioStartRequest {
  readonly type: "audio_start"
  readonly filePath: string
}

export interface AudioStopRequest {
  readonly type: "audio_stop"
}

export interface AudioPauseRequest {
  readonly type: "audio_pause"
}

export interface AudioResumeRequest {
  readonly type: "audio_resume"
}

export interface AudioSeekRequest {
  readonly type: "audio_seek"
  readonly positionSec: number
}

export interface AudioSetVolumeRequest {
  readonly type: "audio_set_volume"
  readonly left: number
  readonly right: number
}

export interface AudioAlphaRelaxationStartRequest {
  readonly type: "audio_alpha_relaxation_start"
  readonly durationMin: number
}

export interface AudioAlphaRelaxationStopRequest {
  readonly type: "audio_alpha_relaxation_stop"
}

export interface AudioSleepDrowseStartRequest {
  readonly type: "audio_sleep_drowse_start"
  readonly durationMin: number
}

export interface AudioSleepDrowseStopRequest {
  readonly type: "audio_sleep_drowse_stop"
}

export interface AudioSubscribeScheduleRequest {
  readonly type: "audio_subscribe_schedule"
  readonly filePath: string | null
}

export type AudioBrowserMessage =
  | AudioStartRequest
  | AudioStopRequest
  | AudioPauseRequest
  | AudioResumeRequest
  | AudioSeekRequest
  | AudioSetVolumeRequest
  | AudioAlphaRelaxationStartRequest
  | AudioAlphaRelaxationStopRequest
  | AudioSleepDrowseStartRequest
  | AudioSleepDrowseStopRequest
  | AudioSubscribeScheduleRequest

// ── LC3.1a (план liveness-clock, решение LC-D13 — форма выбрана владельцем 2026-08-29) ──────────
//
// ЭХО ЖИВОСТИ КАНАЛА. Браузер шлёт `ui_echo { requestId }`, сервер отвечает `ui_echo_ack` С ТЕМ ЖЕ
// `requestId` и ТОМУ ЖЕ сокету (`aSocket.send`, не `publish`). Работы обработчик не делает никакой.
//
// ЗАЧЕМ ОТДЕЛЬНАЯ РУЧКА, А НЕ ОПОРА НА СУЩЕСТВУЮЩИЙ ОТВЕТ. Замер (LC1.1/LC1.2) показал: в
// аудио-протоколе КОРРЕЛЯЦИИ «запрос-ответ» НЕТ ВОВСЕ. `audio_status` порождают шесть чужих
// маршрутов запуска, и по полям чужой статус от ответа на нашу команду неотличим — привязка часов
// живости к нему дала бы ложную зелень от чужого окна. Здесь корреляция явная: чужое окно
// сообщения с НАШИМ `requestId` породить не может.
//
// Третий член союза, а не член `AudioBrowserMessage`/`BodyMonitorBrowserMessage` НАРОЧНО:
// подсемьи здесь разделяет строковый признак `type.startsWith("audio_")`, а не список, поэтому
// добавление внутрь любой из них рассогласовало бы тип с предикатом.
export interface UiEchoRequest {
  readonly type: "ui_echo"
  readonly requestId: string
}

export type BrowserMessage = BodyMonitorBrowserMessage | AudioBrowserMessage | UiEchoRequest

// file-browser (FB-D1): shared shapes for the universal file-open dialog. The server's
// FileSourceProvider produces these; the UI (via @protocol) consumes them. Defined once here so
// server and UI never drift. Provider methods/registry stay server-side (fs-browser-provider.ts).
export type FsEntryKind = 'dir' | 'file'

export interface FsEntry {
  readonly name: string
  readonly path: string
  readonly isDir: boolean
  readonly isSymlink: boolean
  readonly size: number
  readonly mtimeMs: number
  readonly ext: string
  readonly kind: FsEntryKind
}

export type FsRootKind = 'drive' | 'root' | 'home' | 'known' | 'volume'

export interface FsRoot {
  readonly id: string
  readonly label: string
  readonly path: string
  readonly kind: FsRootKind
}

export interface ListDirResult {
  readonly path: string
  readonly parent: string | null
  readonly entries: readonly FsEntry[]
}

export interface StatResult {
  readonly path: string
  readonly exists: boolean
  readonly isDir: boolean
  readonly isFile: boolean
  readonly size: number
  readonly mtimeMs: number
}

// Envelope for GET /fs/roots on the loopback browse server (FB-D2).
export interface FsRootsResponse {
  readonly provider: string
  readonly roots: readonly FsRoot[]
}

// GET /api/fs/info on the main server: advertises the loopback browse server, only to loopback
// callers (FB-D2). Remote callers get available:false / url:null.
export interface FsInfoResponse {
  readonly available: boolean
  readonly url: string | null
  readonly providers: readonly string[]
}

// NP7.16 (NP-D47, NP-D48): why the loopback browse server refused POST /fs/mkdir («Создать папку» in
// the folder picker). The server sends it as `reason` next to `error`; the UI names the cause in its
// own locale and never shows the server's text. One list for both sides — every provider maps its
// own failures onto it (MindWaveCore/server/fs-browser-local.ts), the UI classifies by it
// (GnauralCore/ui/fs-browser-api.ts).
//  * invalid-name   — not ONE legal folder name (rule of the provider's OS);
//  * invalid-path   — the parent is not an absolute path the provider can address;
//  * exists         — a folder OR a file with that name is already there;
//  * access         — the parent may not be written to (EACCES/EPERM/EROFS);
//  * parent-missing — the parent folder is gone (or is a file now), its volume is still there;
//  * unavailable    — the volume itself is not reachable (unplugged drive, dead network share);
//  * other          — anything else; the raw text stays in the server log.
export type FsCreateDirFailure =
  | 'invalid-name'
  | 'invalid-path'
  | 'exists'
  | 'access'
  | 'parent-missing'
  | 'unavailable'
  | 'other'

export const FS_CREATE_DIR_FAILURES: readonly FsCreateDirFailure[] = [
  'invalid-name',
  'invalid-path',
  'exists',
  'access',
  'parent-missing',
  'unavailable',
  'other',
]

export interface AudioEditorDocumentResponse {
  readonly filePath: string
  readonly content: string
  readonly modifiedAtMs: number
}

export interface AudioEditorSaveRequest {
  readonly path: string
  readonly content: string
  readonly expectedModifiedAtMs: number
}


/**
 * track-editor TE5.1 (TE-D12): validate a CANDIDATE document without writing it — the per-voice XML
 * escape hatch splices the user's block into the current document and asks Gnaural.exe whether the
 * result parses. The answer is the parsed schedule itself, so one round-trip both validates the text
 * and yields the voice to put into the editor's staging copy.
 */
export interface AudioEditorValidateRequest {
  /** The real file the candidate belongs to: the probe is written beside it (relative paths, roots). */
  readonly path: string
  readonly content: string
  /**
   * TE5.5: also parse and return the schedule. The editor lints while typing (issues only) and asks for
   * the schedule only when it is about to accept the text — parsing runs the preparse generators, which
   * is far too much work for a keystroke.
   */
  readonly withSchedule?: boolean
}

/**
 * TE5.5: one finding of `gnaural --validate-strict`. It names the voice and the entry INDEX, never a
 * line: the DOM reader carries no line numbers, and the editor — which has the text — maps index to
 * line itself. Codes: `entrycount-mismatch`, `attr-missing`, `attr-not-a-number`, `below-minimum`,
 * `above-maximum`, `no-entries`, `no-entry`.
 */
export interface AudioEditorValidateIssue {
  readonly voiceId: number
  /** -1 for an issue about the voice as a whole. */
  readonly entryIndex: number
  readonly code: string
  readonly attr?: string
  readonly value?: string
  readonly declared?: number
  readonly actual?: number
  readonly min?: number
  readonly max?: number
}

export interface AudioEditorValidateResponse {
  readonly issues: readonly AudioEditorValidateIssue[]
  /** Present only when `withSchedule` was asked for AND there were no issues. */
  readonly schedule?: GnauralScheduleData
}

export interface AudioEditorSaveResponse {
  readonly filePath: string
  readonly modifiedAtMs: number
  readonly savedAt: string
  readonly changed: boolean
}

export interface AudioScheduleVoicePatchRequest {
  readonly path: string
  readonly voiceId: number
  readonly hidden?: boolean
  readonly muted?: boolean
  readonly color?: string
}

export interface AudioScheduleVoicePatchResponse {
  readonly filePath: string
  readonly modifiedAtMs: number
  readonly savedAt: string
  readonly changed: boolean
  readonly voiceId: number
  readonly voiceIndex: number
}

// project-store PR2.4 (owner req 9): live in-memory mute for the RUNNING engine — persistence of
// voice colour/hidden/muted lives in the project's voiceState section, not in the .gnaural file.
export interface AudioVoiceMuteItem {
  /** Voice INDEX in dump order (the engine's mute_voice addresses positions, not <id>). */
  readonly voiceIndex: number
  /**
   * new-project NP-D24: the voice's `<id>`, and the address the server PREFERS.
   *
   * WHY an id when the engine understands positions only. The engine plays the schedule it LOADED
   * (`load` goes out from beginStartSequence alone); saving the file while it plays does not reload
   * it — it only wakes the watcher, so the client gets a fresh dump of the FILE and counts indexes
   * in it. Delete a voice mid-playback (NP5.2) and the two compositions differ: playing [A,B,C] and
   * dumping [B,C], index 1 means C to the client and B to the engine — the toggle mutes a different
   * voice. Given `voiceId`, the server resolves the index against the composition the engine loaded
   * (gnaural-session getLoadedSchedule) instead of trusting the client's count.
   *
   * `voiceIndex` above stays REQUIRED: it is the fallback for when there is nothing to resolve
   * against (the engine has not loaded a schedule) and the only thing an older client sends.
   */
  readonly voiceId?: number
  readonly muted: boolean
}

export interface AudioVoiceMuteRequest {
  readonly path: string
  readonly items: readonly AudioVoiceMuteItem[]
}

export interface AudioVoiceMuteResponse {
  readonly applied: number
}

// project-store (PR-D5): the "Project" entity — a per-source-file folder under the user-data root
// holding subsystem-owned sections (project.scp.json) and the undo-log commit log. Server core is
// MindWaveCore/server/project-store.ts; the UI talks REST /api/projects*. Defined once here so
// server and UI never drift.
export type ProjectSourceStatus = "ok" | "missing"

export interface ProjectSourceInfo {
  readonly path: string
  readonly sizeBytes: number | null
  readonly modifiedAtMs: number | null
}

export interface ProjectInfo {
  readonly id: string
  readonly dir: string
  readonly source: ProjectSourceInfo
  readonly sourceStatus: ProjectSourceStatus
  readonly createdAt: string
  readonly updatedAt: string
  readonly sections: readonly string[]
  /** undo-global-journal UG4.2 (req 6) + undo-legacy-removal UR-D3: on-disk size of the
   *  project's undo-log/ folder (null = none). */
  readonly undoJournalBytes: number | null
  /** project-temp-files PTF3.1 (owner 2026-08-10: «их размер учитывался при подсчёте места,
   *  занимаемого проектом»): the project folder on disk, recursively — journal, shadow, sections AND
   *  the render working copies that now live in its `tmp/`. The caches keyed by the same source live
   *  elsewhere and are added by the caller, which already holds the cache summary. */
  readonly projectBytes: number
}

export interface ProjectOpenRequest {
  readonly path: string
}

export interface ProjectListResponse {
  readonly projects: readonly ProjectInfo[]
}

export interface ProjectSectionResponse {
  readonly id: string
  readonly name: string
  readonly value: unknown
}

export interface ProjectSectionPutRequest {
  readonly id: string
  readonly name: string
  /** null removes the section (a project stores only its own overrides, PR-D13). */
  readonly value: unknown
}

// shadow-model (SM2.1, SM-D6): the schedule SHADOW — a per-project sidecar carrying the schedule
// WITH point ids, so ids survive a restart without being re-minted and positionally re-attached.
// The shadow is authoritative for IDENTITY and HISTORY; the `.gnaural` stays authoritative for
// CONTENT (SM-D1), and `sourceHash` is what tells the two apart.
export interface ProjectShadowResponse {
  readonly id: string
  /** Stored shadow, or null when there is none (fresh machine, first open). */
  readonly shadow: { readonly sourceHash: string; readonly savedAtMs: number; readonly schedule: unknown } | null
  /** Hash of the source file right now — null when the file is gone. */
  readonly currentHash: string | null
  readonly currentBytes: number | null
  /** true = the shadow describes the file's CURRENT content, so its ids may be used as they are. */
  readonly matchesSource: boolean
}

export interface ProjectShadowPutRequest {
  readonly id: string
  /** The schedule in `toScheduleWithIds()` shape; null clears the shadow. */
  readonly schedule: unknown
}

export interface ProjectShadowPutResponse {
  readonly id: string
  /** The hash the shadow was stamped with — null when the source file could not be read. */
  readonly sourceHash: string | null
}

// undo-versioned-log (VL3.1, VL-D4): the per-project append-only commit log — the versioned
// replacement for the whole-journal undo.json transport (fully removed at undo-legacy-removal).
// Server core is MindWaveCore/server/version-log-store.ts; REST /api/projects/undo-log*.
// A commit is content-opaque for the server: payload semantics live in the editor (VL-D1).
export type ProjectUndoLogCommitType = "snapshot" | "delta" | "meta"

export interface ProjectUndoLogCommitInput {
  readonly cid: string
  /** cid of the parent commit; null only for the root of an empty log (S3). */
  readonly parent: string | null
  readonly type: ProjectUndoLogCommitType
  readonly atMs: number
  readonly payload: unknown
}

export interface ProjectUndoLogCommit extends ProjectUndoLogCommitInput {
  /** Server-assigned, strictly increasing in write order (S4). */
  readonly seq: number
}

export interface ProjectUndoLogRefs {
  readonly main: string | null
  readonly head: string | null
  readonly tags: Readonly<Record<string, string>>
}

/** GC limits (VL-D6): 0/absent = unlimited; the client forwards the editor's undo settings. */
export interface ProjectUndoLogGcPolicy {
  readonly maxCommits?: number
  readonly maxAgeMs?: number
  readonly maxBytes?: number
}

// journal-first JF4.2 (JF-D23): a call used to be able to address a SECOND log — the per-track
// editor's draft journal in `<project>/track-drafts/<name>/` — through a `log` parameter. Drafts are
// gone (one document, one journal), so the parameter went with them: a project has exactly one undo
// log, and there is no name to give.
export interface ProjectUndoLogAppendRequest {
  readonly id: string
  readonly commits: readonly ProjectUndoLogCommitInput[]
  /** Move refs.main to the last batch commit present in the log after the call (S5). */
  readonly advanceMain?: boolean
  readonly gc?: ProjectUndoLogGcPolicy
}

/** 200 on full acceptance; 409 with the SAME body when the batch was cut at rejectedFrom (S3 —
 *  the accepted prefix IS persisted, the client reconciles by re-reading the chain). */
export interface ProjectUndoLogAppendResponse {
  readonly id: string
  readonly appended: number
  readonly skipped: number
  readonly rejectedFrom: string | null
  readonly refs: ProjectUndoLogRefs
}

export interface ProjectUndoLogChainResponse {
  readonly id: string
  /** Newest-first: commits[0] is `from`, each next one is the parent of the previous. */
  readonly commits: readonly ProjectUndoLogCommit[]
  readonly refs: ProjectUndoLogRefs
  readonly hasMore: boolean
}

export interface ProjectUndoLogRefsRequest {
  readonly id: string
  readonly main?: string | null
  readonly head?: string | null
  /** name -> cid to set, name -> null to delete the tag (VL-D9). */
  readonly tags?: Readonly<Record<string, string | null>>
}

export interface ProjectUndoLogRefsResponse {
  readonly id: string
  readonly refs: ProjectUndoLogRefs
}

export interface ProjectUndoLogClearRequest {
  readonly id: string
}

// undo-orphan-branches (OB-D1/OB-D5): abandoned lines of the log — flat tips, newest first.
// GET /api/projects/undo-log/branches lists them; the branch content itself is read with the
// ordinary chain GET (from=tip&limit=commits). POST /api/projects/undo-log/delete-branch removes
// exactly the tip's exclusive suffix (409 when a tag protects it).
export interface ProjectUndoLogBranch {
  readonly tip: string
  /** Nearest {main, head}-reachable ancestor, or null (graft/cut root); not part of the chain. */
  readonly forkParent: string | null
  /** Chain length above forkParent. */
  readonly commits: number
  /** What delete-branch would remove — the suffix owned by this tip alone. */
  readonly exclusiveCommits: number
  readonly fromMs: number
  readonly toMs: number
  readonly snapshots: number
  /** Tag names pointing into the chain (GC-protection badges; they also block deletion). */
  readonly tags: readonly string[]
}

export interface ProjectUndoLogBranchesResponse {
  readonly id: string
  readonly branches: readonly ProjectUndoLogBranch[]
}

export interface ProjectUndoLogDeleteBranchRequest {
  readonly id: string
  readonly tip: string
}

export interface ProjectUndoLogDeleteBranchResponse {
  readonly id: string
  readonly deleted: number
}

export interface ProjectRelinkRequest {
  readonly id: string
  readonly path: string
}

/** PR5.2 (PR-D10): import a text export bundle; the bundle shape is validated server-side. */
export interface ProjectImportRequest {
  readonly bundle: unknown
  /** Replace an existing project for the same source file (the 409-conflict escape hatch). */
  readonly overwrite?: boolean
}

export interface ProjectSettings {
  readonly userDataRoot: string
}

export interface ProjectsMigrationSummary {
  readonly copied: number
  readonly skipped: number
}

export interface ProjectSettingsPatchRequest {
  /** '' resets to the built-in default (%LOCALAPPDATA%\KKSoundCore). */
  readonly userDataRoot: string
  /** PR3.2: copy the projects tree from the previous root into the new one before switching.
   *  Existing destination folders are skipped; the old root is never deleted. */
  readonly migrate?: boolean
}

export interface ProjectSettingsResponse {
  readonly userDataRoot: string
  /** The root the server actually uses: the configured value, or the built-in default when unset. */
  readonly effectiveUserDataRoot: string
  /** Present when the PATCH ran a migration. */
  readonly migrated?: ProjectsMigrationSummary
}

export type LogSessionKind = "scan" | "monitor"

export type LogSessionStatus = "active" | "completed" | "failed" | "interrupted"

export interface LogDeviceSummary {
  readonly capability: string
  readonly label: string
}

export interface ArchivedLogSummary {
  readonly id: number
  readonly kind: LogSessionKind
  readonly createdAt: string
  readonly startedAt: string
  readonly endedAt?: string
  readonly defaultName: string
  readonly customName?: string
  readonly effectiveName: string
  readonly isFavorite: boolean
  readonly status: LogSessionStatus
  readonly sourceRunId?: string
  readonly commandLine?: string
  readonly eventCount: number
  readonly exitCode?: number
  readonly deviceSummary: readonly LogDeviceSummary[]
  readonly audioSchedule?: GnauralScheduleData
  readonly audioScheduleStartedAtMs?: number
  readonly tags: readonly string[]
}

export interface ArchivedLogDetail extends ArchivedLogSummary {}

export interface ArchivedLogEventRecord {
  readonly id: number
  readonly sessionId: number
  readonly seqNo: number
  readonly createdAt: string
  readonly eventType: BodyMonitorServerEvent["type"]
  readonly payload: BodyMonitorServerEvent
  readonly rawLine?: string
}

export interface ArchivedLogListResult {
  readonly items: readonly ArchivedLogSummary[]
  readonly page: number
  readonly pageSize: number
  readonly total: number
}

export interface LogSettings {
  readonly retentionDays: number
}

export type LogChartPanel = "ecg" | "breath" | "eeg"

export type LogChartRenderMode = "line" | "scatter" | "step"

export const EEG_SNAPSHOT_SERIES_KEYS = [
  "raw",
  "poorSignal",
  "attention",
  "meditation",
  "delta",
  "theta",
  "alpha1",
  "alpha2",
  "beta1",
  "beta2",
  "gamma1",
  "gamma2",
] as const

export const ALGO_BP_SERIES_KEYS = [
  "bpDelta",
  "bpTheta",
  "bpAlpha",
  "bpBeta",
  "bpGamma",
] as const

export const LOG_CHART_SERIES_ORDER = [
  "hr",
  "rr",
  "breath_phase",
  ...EEG_SNAPSHOT_SERIES_KEYS,
  ...ALGO_BP_SERIES_KEYS,
] as const

export type EegSnapshotSeriesKey = (typeof EEG_SNAPSHOT_SERIES_KEYS)[number]

export type LogChartSeriesKey = (typeof LOG_CHART_SERIES_ORDER)[number]

export type LogChartPoint = readonly [timestampMs: number, value: number]

export interface LogChartSeriesMeta {
  readonly panel: LogChartPanel
  readonly unit?: string
  readonly renderMode: LogChartRenderMode
  readonly defaultVisible: boolean
}

export interface LogChartSeries extends LogChartSeriesMeta {
  readonly key: LogChartSeriesKey
  readonly points: readonly LogChartPoint[]
}

export interface LogChartDataSnapshot {
  readonly series: readonly LogChartSeries[]
  readonly minTimestampMs: number | null
  readonly maxTimestampMs: number | null
}

export interface ArchivedLogChartData extends LogChartDataSnapshot {
  readonly sessionId: number
  readonly sessionName: string
}

export const LOG_CHART_SERIES_META: Record<LogChartSeriesKey, LogChartSeriesMeta> = {
  hr: {
    panel: "ecg",
    unit: "bpm",
    renderMode: "line",
    defaultVisible: true,
  },
  rr: {
    panel: "ecg",
    unit: "ms",
    renderMode: "scatter",
    defaultVisible: true,
  },
  breath_phase: {
    panel: "breath",
    renderMode: "step",
    defaultVisible: true,
  },
  raw: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  poorSignal: {
    panel: "eeg",
    unit: "%",
    renderMode: "line",
    defaultVisible: true,
  },
  attention: {
    panel: "eeg",
    unit: "%",
    renderMode: "line",
    defaultVisible: true,
  },
  meditation: {
    panel: "eeg",
    unit: "%",
    renderMode: "line",
    defaultVisible: true,
  },
  delta: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  theta: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  alpha1: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  alpha2: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  beta1: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  beta2: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  gamma1: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  gamma2: {
    panel: "eeg",
    renderMode: "line",
    defaultVisible: false,
  },
  bpDelta: {
    panel: "eeg",
    unit: "dB",
    renderMode: "line",
    defaultVisible: false,
  },
  bpTheta: {
    panel: "eeg",
    unit: "dB",
    renderMode: "line",
    defaultVisible: false,
  },
  bpAlpha: {
    panel: "eeg",
    unit: "dB",
    renderMode: "line",
    defaultVisible: false,
  },
  bpBeta: {
    panel: "eeg",
    unit: "dB",
    renderMode: "line",
    defaultVisible: false,
  },
  bpGamma: {
    panel: "eeg",
    unit: "dB",
    renderMode: "line",
    defaultVisible: false,
  },
}

export const createEmptyLogChartDataSnapshot = (): LogChartDataSnapshot => {
  return {
    series: LOG_CHART_SERIES_ORDER.map((key) => ({
      key,
      ...LOG_CHART_SERIES_META[key],
      points: [],
    })),
    minTimestampMs: null,
    maxTimestampMs: null,
  }
}

export interface RuntimeHrNotificationEvent {
  readonly event: "hr_notification"
  readonly epoch?: number
  readonly ts?: string
  readonly hr: number
  readonly rr: readonly number[]
}

export interface RuntimeBreathPhaseEvent {
  readonly event: "breath_phase"
  readonly epoch?: number
  readonly ts?: string
  readonly phase: "inhale" | "exhale"
  readonly extremum?: "peak" | "valley"
  readonly hr?: number
  readonly rrRawMs?: number
  readonly rrSmoothMs?: number
  readonly deltaMs?: number
  readonly sampleIndex?: number
}

export interface RuntimeSnapshotEvent {
  readonly event: "snapshot"
  readonly epoch?: number
  readonly ts?: string
  readonly raw?: number
  readonly poorSignal?: number
  readonly attention?: number
  readonly meditation?: number
  readonly delta?: number
  readonly theta?: number
  readonly alpha1?: number
  readonly alpha2?: number
  readonly beta1?: number
  readonly beta2?: number
  readonly gamma1?: number
  readonly gamma2?: number
}

export interface BodyMonitorStatusEvent {
  readonly type: "bodymonitor_status"
  readonly state: BodyMonitorState
  readonly sessionState?: BodyMonitorState
  readonly runId?: string
  readonly commandLine?: string
}

export interface BodyMonitorStartedEvent {
  readonly type: "bodymonitor_started"
  readonly runId: string
  readonly params: readonly string[]
  readonly commandLine: string
}

export interface BodyMonitorScanCommandEvent {
  readonly type: "bodymonitor_scan_command"
  readonly runId: string
  readonly cmd: "list_devices"
  readonly commandLine: string
}

export interface BodyMonitorOutputEvent {
  readonly type: "bodymonitor_output"
  readonly runId: string
  readonly stream: "stdout" | "stderr"
  readonly line: string
  readonly parsedJson?: unknown
}

export interface BodyMonitorDeviceEvent {
  readonly type: "bodymonitor_device"
  readonly runId: string
  readonly device: DeviceInfo
}

export interface BodyMonitorDevicesEvent {
  readonly type: "bodymonitor_devices"
  readonly runId: string
  readonly devices: readonly DeviceInfo[]
}

export interface BodyMonitorPingResultEvent {
  readonly type: "bodymonitor_ping_result"
  readonly mac: string
  readonly ok: boolean
  readonly identifier?: string
  readonly message?: string
  readonly elapsedMs?: number
}

export type BodyMonitorScanDeviceStage =
  | "queued"
  | "probing"
  | "complete"
  | "failed"
  | "not_connectable"
  | "cancelled"

export interface BodyMonitorScanDeviceStatusEvent {
  readonly type: "bodymonitor_scan_device_status"
  readonly runId: string
  readonly mac: string
  readonly stage: BodyMonitorScanDeviceStage
  readonly index: number
  readonly totalCount: number
  readonly completedCount: number
  readonly message?: string
}

export interface BodyMonitorErrorEvent {
  readonly type: "bodymonitor_error"
  readonly message: string
  readonly runId?: string
}

export interface EegDiagnosticsBleInfo {
  readonly ok: boolean
  readonly identifier?: string
  readonly elapsedMs?: number
  readonly message?: string
}

export interface EegDiagnosticsComInfo {
  readonly found: boolean
  readonly port?: string
  readonly description?: string
  readonly pnpDeviceId?: string
}

export interface BodyMonitorEegDiagnosticsEvent {
  readonly type: "bodymonitor_eeg_diagnostics"
  readonly mac: string
  readonly updatedAtMs: number
  readonly ble?: EegDiagnosticsBleInfo
  readonly com?: EegDiagnosticsComInfo
  readonly overallKey: "ok" | "ble_missing" | "com_missing" | "checking" | "error"
  readonly message?: string
  readonly errorCode?: number
  readonly errorStage?: string
}

export interface BodyMonitorExitEvent {
  readonly type: "bodymonitor_exit"
  readonly runId: string
  readonly exitCode: number
}

export interface BodyMonitorStdioAckEvent {
  readonly type: "bodymonitor_stdio_ack"
  readonly cmd: string
  readonly ok: boolean
  readonly error?: string
}

export interface BodyMonitorStdioReadyEvent {
  readonly type: "bodymonitor_stdio_ready"
}

export interface BodyMonitorServerReadyEvent {
  readonly type: "bodymonitor_server_ready"
}

export interface GnauralScheduleEntry {
  readonly startSec: number
  readonly endSec: number
  readonly durationSec: number
  readonly baseFreqStart: number
  readonly baseFreqEnd: number
  readonly beatFreqHalfStart: number
  readonly beatFreqHalfEnd: number
  readonly volLStart: number
  readonly volLEnd: number
  readonly volRStart: number
  readonly volREnd: number
  /** undo-branch-merge BM-D2: editor-only point identity, present ONLY in undo-log snapshot
   *  payloads (id of this entry's START point; endPointId — of the LAST entry's end point).
   *  Never produced by the FPC parser or written to .gnaural; the server is content-agnostic. */
  readonly pointId?: string
  readonly endPointId?: string
  /** point-serial PS-D1 (owner 2026-08-07): the point's human-readable serial — unique within its
   *  voice, never reused. Rides EXACTLY like pointId/endPointId: snapshot/shadow payloads only,
   *  never the .gnaural file, unknown to the FPC parser. */
  readonly pointSerial?: number
  readonly endPointSerial?: number
}

export interface GnauralScheduleVoice {
  readonly id: number
  readonly type: string
  readonly typeIndex: number
  readonly description: string
  readonly hidden: boolean
  readonly muted: boolean
  readonly mono: boolean
  readonly color: string | null
  readonly audioFilePath: string
  readonly totalDurationSec: number
  readonly entryCount: number
  readonly entries: readonly GnauralScheduleEntry[]
  /** point-serial PS-D1: the voice's NEXT serial to mint — persisted so a deleted point's serial is
   *  not reused after a restart. Snapshot/shadow payloads only, like the entries' pointSerial. */
  readonly nextPointSerial?: number
}

export interface GnauralScheduleData {
  readonly title: string
  readonly author: string
  readonly description: string
  readonly totalTimeSec: number
  readonly loopCount: number
  readonly overallVolL: number
  readonly overallVolR: number
  readonly stereoSwap: boolean
  /** journal-first JF-D16: false = the schedule does NOT wrap, so the last entry is a terminal
   *  zero-duration one carrying the last point's values (a fade at the end becomes possible).
   *  ABSENT means cyclic — the dump emits the field only when it is off, so every schedule written
   *  before the flag existed dumps byte-identically and its signature does not move. */
  readonly cyclic?: boolean
  readonly voiceCount: number
  readonly voices: readonly GnauralScheduleVoice[]
}

export interface AudioStatusEvent {
  readonly type: "audio_status"
  readonly transportState: AudioTransportState
  readonly renderState: AudioRenderState
  readonly filePath?: string
  readonly fileKind?: AudioFileKind
  readonly runId?: string
  readonly renderRunId?: string
  readonly positionSec?: number
  readonly durationSec?: number
}

export interface AudioProgressEvent {
  readonly type: "audio_progress"
  readonly positionSec: number
  /** 1-based loop index during multi-loop playback (TP2.2). Absent for single-loop or an older cli. */
  readonly loop?: number
}

export interface AudioErrorEvent {
  readonly type: "audio_error"
  readonly message: string
  readonly filePath?: string
}

export interface AudioExitEvent {
  readonly type: "audio_exit"
  readonly role: "playback" | "render"
  readonly exitCode: number
  readonly runId?: string
  readonly filePath?: string
}

export interface AudioRenderProgressEvent {
  readonly type: "audio_render_progress"
  readonly filePath: string
}

export interface AudioRenderDoneEvent {
  readonly type: "audio_render_done"
  readonly filePath: string
  readonly tempWavPath: string
}

export interface AudioScheduleLoadedEvent {
  readonly type: "audio_schedule_loaded"
  readonly filePath: string
  readonly schedule: GnauralScheduleData
  readonly loadedAtMs?: number
}

export interface AudioScheduleChangedEvent {
  readonly type: "audio_schedule_changed"
  readonly filePath: string
}

export interface ReplayStartedEvent {
  readonly type: "replay_started"
  readonly sessionId: number
  readonly sessionName: string
  readonly kind: LogSessionKind
  readonly devices: readonly LogDeviceSummary[]
  readonly speed: ReplaySpeed
  readonly startedAtMs?: number
  readonly audioSchedule?: GnauralScheduleData
  readonly audioScheduleStartedAtMs?: number
  readonly cursorTimestampMs?: number
}

export interface ReplayProgressEvent {
  readonly type: "replay_progress"
  readonly sessionId: number
  readonly speed: ReplaySpeed
  readonly cursorTimestampMs?: number
}

export interface ReplayStoppedEvent {
  readonly type: "replay_stopped"
  readonly sessionId: number
}

export interface ReplayPausedEvent {
  readonly type: "replay_paused"
  readonly sessionId: number
  readonly cursorTimestampMs?: number
}

export interface ReplayFinishedEvent {
  readonly type: "replay_finished"
  readonly sessionId: number
}

export type BodyMonitorServerEvent =
  | BodyMonitorStatusEvent
  | BodyMonitorStartedEvent
  | BodyMonitorScanCommandEvent
  | BodyMonitorOutputEvent
  | BodyMonitorDeviceEvent
  | BodyMonitorDevicesEvent
  | BodyMonitorPingResultEvent
  | BodyMonitorScanDeviceStatusEvent
  | BodyMonitorEegDiagnosticsEvent
  | BodyMonitorErrorEvent
  | BodyMonitorExitEvent
  | BodyMonitorStdioAckEvent
  | BodyMonitorStdioReadyEvent
  | BodyMonitorServerReadyEvent
  | ReplayStartedEvent
  | ReplayProgressEvent
  | ReplayStoppedEvent
  | ReplayPausedEvent
  | ReplayFinishedEvent

export type AudioServerEvent =
  | AudioStatusEvent
  | AudioProgressEvent
  | AudioErrorEvent
  | AudioExitEvent
  | AudioRenderProgressEvent
  | AudioRenderDoneEvent
  | AudioScheduleLoadedEvent
  | AudioScheduleChangedEvent

/** LC3.1a (LC-D13): ответ на `ui_echo`, тому же сокету, с тем же `requestId`. См. `UiEchoRequest`. */
export interface UiEchoAckEvent {
  readonly type: "ui_echo_ack"
  readonly requestId: string
}

export type ServerEvent = BodyMonitorServerEvent | AudioServerEvent | UiEchoAckEvent

export const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null
}

const isStringArray = (value: unknown): value is readonly string[] => {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

const isNumber = (value: unknown): value is number => {
  return typeof value === "number" && Number.isFinite(value)
}

const isNonNegativeNumber = (value: unknown): value is number => {
  return isNumber(value) && value >= 0
}

const isUnitInterval = (value: unknown): value is number => {
  return isNumber(value) && value >= 0 && value <= 1
}

const isNumberArray = (value: unknown): value is readonly number[] => {
  return Array.isArray(value) && value.every(isNumber)
}

export const isBodyMonitorBrowserMessage = (value: BrowserMessage): value is BodyMonitorBrowserMessage => {
  // LC3.1a: до появления третьего члена союза (`UiEchoRequest`) «не audio_» и означало
  // «bodymonitor». Теперь нет, и предикат обязан это учитывать — иначе он врёт о типе, а врущее
  // сужение типа опаснее отсутствующего: компилятор перестаёт спорить ровно там, где ошибся бы
  // человек. Вызывающих у него сегодня нет ни одного (проверено по всем пяти репозиториям), но
  // чинится он здесь и сейчас, а не оставляется ловушкой следующему.
  return !value.type.startsWith("audio_") && value.type !== "ui_echo"
}

export const isAudioBrowserMessage = (value: BrowserMessage): value is AudioBrowserMessage => {
  return value.type.startsWith("audio_")
}

export const isBrowserMessage = (value: unknown): value is BrowserMessage => {
  if (!isRecord(value)) {
    return false
  }

  // LC3.1a (LC-D13, п.3): без этой ветки `ui_echo` утонул бы в `invalid-message` — это ИЗМЕРЕНО на
  // отвергнутых кандидатах (незнакомый тип даёт `bodymonitor_error «Unknown browser message type»`
  // и строку в лог сервера). `requestId` обязан быть непустой строкой: пустой не отличить от
  // отсутствующего, а на нём строится вся корреляция «наш запрос — наш ответ».
  if (value.type === "ui_echo") {
    return typeof value.requestId === "string" && value.requestId !== ""
  }

  if (value.type === "audio_start") {
    return typeof value.filePath === "string" && value.filePath.trim() !== ""
  }

  if (value.type === "audio_stop") {
    return true
  }

  if (value.type === "audio_pause") {
    return true
  }

  if (value.type === "audio_resume") {
    return true
  }

  if (value.type === "audio_seek") {
    return isNonNegativeNumber(value.positionSec)
  }

  if (value.type === "audio_set_volume") {
    return isUnitInterval(value.left) && isUnitInterval(value.right)
  }

  if (value.type === "audio_alpha_relaxation_start") {
    return typeof value.durationMin === "number" && Number.isInteger(value.durationMin) && value.durationMin > 0
  }

  if (value.type === "audio_alpha_relaxation_stop") {
    return true
  }

  if (value.type === "audio_sleep_drowse_start") {
    return typeof value.durationMin === "number" && Number.isInteger(value.durationMin) && value.durationMin > 0
  }

  if (value.type === "audio_sleep_drowse_stop") {
    return true
  }

  if (value.type === "audio_subscribe_schedule") {
    return value.filePath === null || (typeof value.filePath === "string" && value.filePath.trim() !== "")
  }

  if (value.type === "replay_pause") {
    return true
  }

  if (value.type === "replay_seek") {
    return isNumber(value.timestampMs)
  }

  if (value.type === "bodymonitor_stdio_configure") {
    return isStringArray(value.params)
  }

  if (value.type === "bodymonitor_stdio_start") {
    return true
  }

  if (value.type === "bodymonitor_stdio_stop") {
    return true
  }

  if (value.type === "bodymonitor_stdio_setparam") {
    return typeof value.key === "string" && typeof value.value === "string"
  }

  if (value.type === "bodymonitor_stdio_quit") {
    return true
  }

  if (value.type === "bodymonitor_server_list_devices") {
    return true
  }

  if (value.type === "bodymonitor_server_ping_device") {
    return typeof value.mac === "string" && value.mac.trim() !== ""
  }

  if (value.type === "bodymonitor_server_diagnose_eeg") {
    return typeof value.mac === "string" && value.mac.trim() !== ""
  }

  if (value.type === "bodymonitor_request_alpha_relaxation_start") {
    return typeof value.durationMin === "number" && Number.isInteger(value.durationMin) && value.durationMin > 0
  }

  if (value.type === "bodymonitor_request_alpha_relaxation_stop") {
    return true
  }

  if (value.type === "bodymonitor_request_sleep_drowse_start") {
    return typeof value.durationMin === "number" && Number.isInteger(value.durationMin) && value.durationMin > 0
  }

  if (value.type === "bodymonitor_request_sleep_drowse_stop") {
    return true
  }

  if (value.type === "replay_start") {
    return typeof value.sessionId === "number"
      && Number.isInteger(value.sessionId)
      && value.sessionId > 0
      && (value.timestampMs === undefined || isNumber(value.timestampMs))
  }

  if (value.type === "replay_stop") {
    return true
  }

  if (value.type === "replay_set_speed") {
    return typeof value.speed === "number" && REPLAY_SPEED_OPTIONS.includes(value.speed as ReplaySpeed)
  }

  return false
}

export const parseJsonLine = (line: string): unknown | null => {
  try {
    return JSON.parse(line) as unknown
  } catch {
    return null
  }
}

const normalizeMacAddress = (value: string): string | null => {
  const normalized = value.trim().toLowerCase()
  return normalized === "" ? null : normalized
}

export const parseDeviceInfoFromJson = (value: unknown): DeviceInfo | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "ble_device" || value.level !== "info") {
    return null
  }

  if (
    typeof value.index !== "number" ||
    typeof value.mac !== "string" ||
    typeof value.identifier !== "string" ||
    typeof value.device_type !== "string"
  ) {
    return null
  }

  const comPort = typeof value.com_port === "string" && value.com_port !== ""
    ? value.com_port
    : undefined
  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  return {
    index: value.index,
    mac,
    name: value.identifier,
    type: value.device_type,
    ...(comPort !== undefined ? { comPort } : {}),
    capabilities: deriveCapabilities(value.device_type, comPort),
  }
}

export const parseDeviceInfo = (line: string): DeviceInfo | null => {
  return parseDeviceInfoFromJson(parseJsonLine(line))
}

export const parseBlePingResultFromJson = (value: unknown): BodyMonitorPingResultEvent | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "ble_ping" || typeof value.ok !== "boolean" || typeof value.mac !== "string") {
    return null
  }

  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  return {
    type: "bodymonitor_ping_result",
    mac,
    ok: value.ok,
    identifier: typeof value.identifier === "string" ? value.identifier : undefined,
    message: typeof value.message === "string" ? value.message : undefined,
    elapsedMs: isNonNegativeNumber(value.elapsed_ms) ? value.elapsed_ms : undefined,
  }
}

const scanDeviceStages = new Set<BodyMonitorScanDeviceStage>([
  "queued",
  "probing",
  "complete",
  "failed",
  "not_connectable",
  "cancelled",
])

export const parseBleScanDeviceStatusFromJson = (value: unknown): Omit<BodyMonitorScanDeviceStatusEvent, "runId"> | null => {
  if (!isRecord(value)) {
    return null
  }

  if (
    value.event !== "ble_scan_device" ||
    typeof value.mac !== "string" ||
    typeof value.stage !== "string" ||
    !isNumber(value.index) ||
    !isNumber(value.total) ||
    !isNumber(value.completed)
  ) {
    return null
  }

  const stage = value.stage as BodyMonitorScanDeviceStage
  if (!scanDeviceStages.has(stage)) {
    return null
  }

  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  return {
    type: "bodymonitor_scan_device_status",
    mac,
    stage,
    index: Math.trunc(value.index),
    totalCount: Math.max(0, Math.trunc(value.total)),
    completedCount: Math.max(0, Math.trunc(value.completed)),
    message: typeof value.message === "string" ? value.message : undefined,
  }
}

export const getRuntimeEventTimestampMs = (value: unknown): number | null => {
  if (!isRecord(value)) {
    return null
  }

  if (isNumber(value.ep)) {
    return Math.round(value.ep * 1000)
  }

  if (typeof value.t === "string") {
    const parsed = Date.parse(value.t)
    if (Number.isFinite(parsed)) {
      return parsed
    }
  }

  return null
}

export const parseHrNotificationEvent = (value: unknown): RuntimeHrNotificationEvent | null => {
  if (!isRecord(value) || value.e !== "hr" || !isNumber(value.h)) {
    return null
  }

  return {
    event: "hr_notification",
    epoch: isNumber(value.ep) ? value.ep : undefined,
    ts: typeof value.t === "string" ? value.t : undefined,
    hr: value.h,
    rr: isNumberArray(value.r) ? value.r : [],
  }
}

export const parseBreathPhaseEvent = (value: unknown): RuntimeBreathPhaseEvent | null => {
  if (!isRecord(value) || value.e !== "bp") {
    return null
  }

  const phase = value.p === "i"
    ? "inhale"
    : value.p === "e"
      ? "exhale"
      : null

  if (phase === null) {
    return null
  }

  const extremum = value.x === "pk"
    ? "peak"
    : value.x === "vy"
      ? "valley"
      : undefined

  return {
    event: "breath_phase",
    epoch: isNumber(value.ep) ? value.ep : undefined,
    ts: typeof value.t === "string" ? value.t : undefined,
    phase,
    extremum,
    hr: isNumber(value.h) ? value.h : undefined,
    rrRawMs: isNumber(value.r0) ? value.r0 : undefined,
    rrSmoothMs: isNumber(value.r1) ? value.r1 : undefined,
    deltaMs: isNumber(value.dm) ? value.dm : undefined,
    sampleIndex: isNumber(value.si) ? value.si : undefined,
  }
}

export const parseSnapshotEvent = (value: unknown): RuntimeSnapshotEvent | null => {
  if (!isRecord(value) || value.e !== "s") {
    return null
  }

  const snapshot: RuntimeSnapshotEvent = {
    event: "snapshot",
    epoch: isNumber(value.ep) ? value.ep : undefined,
    ts: typeof value.t === "string" ? value.t : undefined,
    raw: isNumber(value.rw) ? value.rw : undefined,
    poorSignal: isNumber(value.ps) ? value.ps : undefined,
    attention: isNumber(value.at) ? value.at : undefined,
    meditation: isNumber(value.md) ? value.md : undefined,
    delta: isNumber(value.d) ? value.d : undefined,
    theta: isNumber(value.th) ? value.th : undefined,
    alpha1: isNumber(value.a1) ? value.a1 : undefined,
    alpha2: isNumber(value.a2) ? value.a2 : undefined,
    beta1: isNumber(value.b1) ? value.b1 : undefined,
    beta2: isNumber(value.b2) ? value.b2 : undefined,
    gamma1: isNumber(value.g1) ? value.g1 : undefined,
    gamma2: isNumber(value.g2) ? value.g2 : undefined,
  }

  const hasMetric = EEG_SNAPSHOT_SERIES_KEYS.some((key) => snapshot[key] !== undefined)
  return hasMetric ? snapshot : null
}

export interface RuntimeAlgoBandPowerEvent {
  readonly event: "algo_band_power"
  readonly epoch?: number
  readonly delta?: number
  readonly theta?: number
  readonly alpha?: number
  readonly beta?: number
  readonly gamma?: number
}

export const parseAlgoBandPowerEvent = (value: unknown): RuntimeAlgoBandPowerEvent | null => {
  if (!isRecord(value) || value.e !== "ap") {
    return null
  }

  const event: RuntimeAlgoBandPowerEvent = {
    event: "algo_band_power",
    epoch: isNumber(value.ep) ? value.ep : undefined,
    delta: isNumber(value.d) ? value.d : undefined,
    theta: isNumber(value.th) ? value.th : undefined,
    alpha: isNumber(value.a) ? value.a : undefined,
    beta: isNumber(value.b) ? value.b : undefined,
    gamma: isNumber(value.g) ? value.g : undefined,
  }

  const hasMetric = event.delta !== undefined || event.theta !== undefined ||
    event.alpha !== undefined || event.beta !== undefined || event.gamma !== undefined
  return hasMetric ? event : null
}

export const parseStdioAck = (value: unknown): BodyMonitorStdioAckEvent | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "stdio_ack" || typeof value.cmd !== "string" || typeof value.ok !== "boolean") {
    return null
  }

  return {
    type: "bodymonitor_stdio_ack",
    cmd: value.cmd,
    ok: value.ok,
    error: typeof value.error === "string" ? value.error : undefined
  }
}

export const isStdioReadyLine = (value: unknown): boolean => {
  return isRecord(value) && value.event === "stdio_ready"
}

export const isServerReadyLine = (value: unknown): boolean => {
  return isRecord(value) && value.event === "server_ready"
}

export const toJson = (event: ServerEvent): string => {
  return JSON.stringify(event)
}

const EEG_DIAGNOSTICS_OVERALL_KEYS = new Set<BodyMonitorEegDiagnosticsEvent["overallKey"]>([
  "ok", "ble_missing", "com_missing", "checking", "error",
])

export const parseEegDiagnosticsFromJson = (value: unknown): BodyMonitorEegDiagnosticsEvent | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "eeg_diagnostics" || typeof value.mac !== "string") {
    return null
  }

  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  const overallKey = typeof value.overall_key === "string" && EEG_DIAGNOSTICS_OVERALL_KEYS.has(
    value.overall_key as BodyMonitorEegDiagnosticsEvent["overallKey"]
  )
    ? (value.overall_key as BodyMonitorEegDiagnosticsEvent["overallKey"])
    : "error"

  const ble: EegDiagnosticsBleInfo | undefined = isRecord(value.ble)
    ? {
        ok: typeof value.ble.ok === "boolean" ? value.ble.ok : false,
        identifier: typeof value.ble.identifier === "string" ? value.ble.identifier : undefined,
        elapsedMs: isNonNegativeNumber(value.ble.elapsed_ms) ? value.ble.elapsed_ms : undefined,
        message: typeof value.ble.message === "string" ? value.ble.message : undefined,
      }
    : undefined

  const com: EegDiagnosticsComInfo | undefined = isRecord(value.com)
    ? {
        found: typeof value.com.found === "boolean" ? value.com.found : false,
        port: typeof value.com.port === "string" ? value.com.port : undefined,
        description: typeof value.com.description === "string" ? value.com.description : undefined,
        pnpDeviceId: typeof value.com.pnp_device_id === "string" ? value.com.pnp_device_id : undefined,
      }
    : undefined

  return {
    type: "bodymonitor_eeg_diagnostics",
    mac,
    updatedAtMs: isNonNegativeNumber(value.updated_at_ms) ? value.updated_at_ms : Date.now(),
    ...(ble !== undefined ? { ble } : {}),
    ...(com !== undefined ? { com } : {}),
    overallKey,
    message: typeof value.message === "string" ? value.message : undefined,
    errorCode: typeof value.error_code === "number" ? value.error_code : undefined,
    errorStage: typeof value.error_stage === "string" ? value.error_stage : undefined,
  }
}
export * from './spectrogram-protocol'
