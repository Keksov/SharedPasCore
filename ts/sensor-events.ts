// gnauralcity GCY3.1 (GCY-D23): события датчиков (пульс, фаза дыхания, снимок ЭЭГ, мощности ритмов)
// и форма данных графика, который из них строится. Это действительно общее: события разбирают
// интерфейс BodyMonitorCore, реплей хоста MindWave и его сервер (архив, `server/log-chart.ts`), а
// `log-chart.ts` рядом собирает из них график. Перенесено из прежнего общего `protocol.ts` без
// изменения кода; всё, что там принадлежало одному владельцу, разъехалось по владельцам (GnauralCore,
// BodyMonitorCore, MindWave, HostKitCore).

import { isNumber, isRecord } from './json-line'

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

const isNumberArray = (value: unknown): value is readonly number[] => {
  return Array.isArray(value) && value.every(isNumber)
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
