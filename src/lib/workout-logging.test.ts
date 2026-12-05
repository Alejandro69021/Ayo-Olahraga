import { describe, expect, it } from "vitest";
import type { WorkoutSessionPayload } from "./offline-storage";
import {
  calculateBarbellPlates,
  cycleSetType,
  detectLivePersonalRecord,
  estimateOneRepMax,
  generateWarmupSets,
  getPreviousExerciseLog,
} from "./workout-logging";

function makeHistorySession(
  id: string,
  endedAt: number,
  exerciseId: string,
  sets: Array<{ weight: number; reps: number; completed?: boolean; setType?: "working" | "warmup" | "drop" | "failure" }>,
  note?: string
): WorkoutSessionPayload {
  return {
    id,
    title: "Sesi Uji",
    startedAt: endedAt - 1_800_000,
    endedAt,
    durationSeconds: 1800,
    totalVolumeKg: 1000,
    totalReps: 30,
    prsBroken: 0,
    synced: false,
    exercises: [
      {
        id: exerciseId,
        name: exerciseId,
        note,
        sets: sets.map((s, idx) => ({
          id: idx + 1,
          exerciseId,
          exerciseName: exerciseId,
          setNumber: idx + 1,
          weight: s.weight,
          reps: s.reps,
          completed: s.completed ?? true,
          timestamp: endedAt,
          setType: s.setType,
        })),
      },
    ],
  };
}

describe("workout-logging helpers", () => {
  it("memutar tipe set secara urut", () => {
    expect(cycleSetType("working")).toBe("warmup");
    expect(cycleSetType("warmup")).toBe("drop");
    expect(cycleSetType("drop")).toBe("failure");
    expect(cycleSetType("failure")).toBe("working");
  });

  it("mengambil log sesi terakhir termasuk catatan gerakan", () => {
    const older = makeHistorySession("s1", 1000, "bb-bench-press", [{ weight: 50, reps: 8 }], "Grip sempit");
    const newer = makeHistorySession("s2", 2000, "bb-bench-press", [{ weight: 55, reps: 10 }], "Bangku rata");
    const prev = getPreviousExerciseLog("bb-bench-press", [older, newer]);
    expect(prev?.sets).toHaveLength(1);
    expect(prev?.sets[0].weight).toBe(55);
    expect(prev?.note).toBe("Bangku rata");
  });

  it("mendeteksi rekor beban, e1RM, dan mengabaikan set pemanasan", () => {
    const hist = [
      makeHistorySession("s1", 1000, "bb-bench-press", [
        { weight: 60, reps: 8, setType: "working" },
      ]),
    ];

    expect(
      detectLivePersonalRecord("bb-bench-press", { weight: 65, reps: 5, setType: "warmup" }, hist)
    ).toBeNull();

    const weightPR = detectLivePersonalRecord(
      "bb-bench-press",
      { weight: 65, reps: 5, setType: "working" },
      hist
    );
    expect(weightPR?.kind).toBe("weight");

    const e1rmPR = detectLivePersonalRecord(
      "bb-bench-press",
      { weight: 60, reps: 12, setType: "working" },
      hist
    );
    expect(e1rmPR?.kind).toBe("e1rm");
    expect(estimateOneRepMax(60, 12)).toBe(84);
  });

  it("menghitung piringan barbel per sisi dengan presisi", () => {
    const res = calculateBarbellPlates(100, 20);
    expect(res.barOnly).toBe(false);
    expect(res.achievableWeightKg).toBe(100);
    expect(res.perSide).toEqual([{ weight: 20, count: 2 }]);

    const barOnly = calculateBarbellPlates(20, 20);
    expect(barOnly.barOnly).toBe(true);
    expect(barOnly.perSide).toEqual([]);
  });

  it("menghasilkan set pemanasan bertahap di bawah beban kerja", () => {
    const warmups = generateWarmupSets(80, 20);
    expect(warmups.length).toBeGreaterThanOrEqual(2);
    expect(warmups.every((w) => w.setType === "warmup")).toBe(true);
    expect(warmups.every((w) => w.weight < 80)).toBe(true);
    for (let i = 1; i < warmups.length; i++) {
      expect(warmups[i].weight).toBeGreaterThan(warmups[i - 1].weight);
    }
  });
});
