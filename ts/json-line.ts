// gnauralcity GCY3.1 (GCY-D23): помощники разбора JSON-строк, общие для всех владельцев протоколов —
// GnauralCore, BodyMonitorCore, хоста MindWave — и для событий датчиков (`sensor-events.ts`). Перенесены
// из прежнего общего `protocol.ts` без изменения кода. `isNumber` и `isNonNegativeNumber` были там
// приватными и стали экспортом: после разреза их зовут гарды и разборщики нескольких владельцев, и
// одна копия лучше трёх. Гарды одного владельца (`isUnitInterval`, `isStringArray`, `isNumberArray`)
// уехали к нему.

export const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null
}

export const isNumber = (value: unknown): value is number => {
  return typeof value === "number" && Number.isFinite(value)
}

export const isNonNegativeNumber = (value: unknown): value is number => {
  return isNumber(value) && value >= 0
}

export const parseJsonLine = (line: string): unknown | null => {
  try {
    return JSON.parse(line) as unknown
  } catch {
    return null
  }
}
