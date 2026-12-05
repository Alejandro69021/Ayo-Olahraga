export interface BodyMeasurementEntry {
  id: string;
  dateMs: number;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
}

const STORAGE_KEY = "lockin_body_measurements_v1";

export function loadBodyMeasurements(): BodyMeasurementEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === "string" && typeof item.dateMs === "number")
      .sort((a, b) => b.dateMs - a.dateMs);
  } catch {
    return [];
  }
}

export function saveBodyMeasurements(entries: readonly BodyMeasurementEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    const sorted = [...entries].sort((a, b) => b.dateMs - a.dateMs).slice(0, 120);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function addBodyMeasurement(
  input: Omit<BodyMeasurementEntry, "id" | "dateMs"> & { dateMs?: number }
): BodyMeasurementEntry[] {
  const existing = loadBodyMeasurements();
  const nextEntry: BodyMeasurementEntry = {
    id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dateMs: input.dateMs ?? Date.now(),
    ...(typeof input.weightKg === "number" && input.weightKg > 0 ? { weightKg: input.weightKg } : {}),
    ...(typeof input.waistCm === "number" && input.waistCm > 0 ? { waistCm: input.waistCm } : {}),
    ...(typeof input.chestCm === "number" && input.chestCm > 0 ? { chestCm: input.chestCm } : {}),
    ...(typeof input.armCm === "number" && input.armCm > 0 ? { armCm: input.armCm } : {}),
    ...(typeof input.thighCm === "number" && input.thighCm > 0 ? { thighCm: input.thighCm } : {}),
  };
  const updated = [nextEntry, ...existing];
  saveBodyMeasurements(updated);
  return updated;
}

export function deleteBodyMeasurement(id: string): BodyMeasurementEntry[] {
  const updated = loadBodyMeasurements().filter((e) => e.id !== id);
  saveBodyMeasurements(updated);
  return updated;
}

export function computeWeightDeltaKg(
  entries: readonly BodyMeasurementEntry[]
): number | null {
  const withWeight = entries
    .filter((e) => typeof e.weightKg === "number" && e.weightKg > 0)
    .sort((a, b) => b.dateMs - a.dateMs);
  if (withWeight.length < 2) return null;
  return Math.round(((withWeight[0].weightKg ?? 0) - (withWeight[1].weightKg ?? 0)) * 10) / 10;
}
