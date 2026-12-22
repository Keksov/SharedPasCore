# SharedPasCore

Target location for shared Pascal units used across products.

Only genuinely shared infrastructure belongs here, for example logging and JSONL helpers.
Product-specific protocols and device helpers stay with the owning product.

Current canonical shared units:

- `LogCore.pas`
- `JsonLogWriter.pas`
- `JsonLineProtocol.pas`
- `PatientDeadline.pas` — a wait limit that counts only the time a CPU was available (load-aware-deadlines
  LAD2.3); its server twin is `HostKitCore/server/process-deadline.ts`

Shared TypeScript (`ts/`, imported by relative path — there is no alias):

- `json-line.ts` — parsing JSON lines and checking parsed values (`isRecord`, `parseJsonLine`,
  `isNumber`, `isNonNegativeNumber`);
- `sensor-events.ts` — body-sensor runtime events (heart rate, breath phase, EEG snapshot, band
  power), their parsers and the log-chart data shape;
- `log-chart.ts` — building the log chart from those events.

Until gnauralcity GCY3.1 (GCY-D23) `ts/protocol.ts` held the whole browser/server protocol of all
products. It was cut by owners: audio, schedule, editor, projects, undo log, file browser and
spectrogram — `GnauralCore/ui/protocol/`; BodyMonitor — `BodyMonitorCore/ui/protocol.ts`; the shell's
liveness echo — `HostKitCore/server/ui-echo.ts`; replay, session archive and the host's
`BrowserMessage`/`ServerEvent` unions — `MindWaveCore/server/protocol.ts`.
