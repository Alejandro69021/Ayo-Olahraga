import { describe, expect, it } from "vitest";
import { ExerciseAttributeValueEnum } from "@/components/muscles/types";
import { EXERCISES_DATABASE } from "@/data/exercises";
import {
  buildBalancedWorkoutList,
  computeTrainedMuscles,
  filterAndSortExercises,
  type EquipmentType,
} from "@/lib/muscle-map";
import type { WorkoutSessionPayload } from "@/lib/offline-storage";

const LOOKUP = new Map(EXERCISES_DATABASE.map((e) => [e.id, e]));

describe("muscle-map routine builder & flexcard muscle resolution", () => {
  const userSelectedMuscles: ExerciseAttributeValueEnum[] = [
    ExerciseAttributeValueEnum.CHEST,
    ExerciseAttributeValueEnum.SHOULDERS,
    ExerciseAttributeValueEnum.BICEPS,
    ExerciseAttributeValueEnum.FOREARMS,
    ExerciseAttributeValueEnum.TRICEPS,
    ExerciseAttributeValueEnum.TRAPS,
    ExerciseAttributeValueEnum.BACK,
    ExerciseAttributeValueEnum.GLUTES,
    ExerciseAttributeValueEnum.HAMSTRINGS,
  ];

  it("prioritizes primaryMuscle matches before secondary-only matches", () => {
    const sorted = filterAndSortExercises(
      EXERCISES_DATABASE,
      ["bodyweight"],
      userSelectedMuscles
    );
    const firstSecondaryOnlyIdx = sorted.findIndex(
      (ex) => !userSelectedMuscles.includes(ex.primaryMuscle)
    );
    const lastPrimaryIdx = sorted.reduce(
      (acc, ex, i) => (userSelectedMuscles.includes(ex.primaryMuscle) ? i : acc),
      -1
    );
    if (firstSecondaryOnlyIdx !== -1) {
      expect(lastPrimaryIdx).toBeLessThan(firstSecondaryOnlyIdx);
    }
  });

  it("always includes BACK in balanced workout list for every equipment when BACK is selected", () => {
    const equipments: EquipmentType[] = [
      "bodyweight",
      "dumbbell",
      "barbell",
      "kettlebell",
      "plate",
    ];

    for (const eq of equipments) {
      const list = buildBalancedWorkoutList(
        EXERCISES_DATABASE,
        [eq],
        userSelectedMuscles,
        6
      );
      const hasBack = list.some(
        (ex) =>
          ex.primaryMuscle === ExerciseAttributeValueEnum.BACK ||
          ex.secondaryMuscles.includes(ExerciseAttributeValueEnum.BACK)
      );
      expect(hasBack, `expected BACK exercise for equipment ${eq}`).toBe(true);
      expect(
        list.some((ex) => ex.primaryMuscle === ExerciseAttributeValueEnum.QUADRICEPS),
        `unselected QUADRICEPS should not hijack primary slots for ${eq}`
      ).toBe(false);
    }
  });

  it("highlights BACK on flexcard when a BACK exercise is completed", () => {
    const session: WorkoutSessionPayload = {
      id: "s1",
      title: "Strength",
      startedAt: 1000,
      endedAt: 2000,
      durationSeconds: 1000,
      totalVolumeKg: 0,
      totalReps: 30,
      prsBroken: 0,
      exercises: [
        {
          id: "bw-pushup",
          name: "Standard Push-Up",
          sets: [
            {
              id: 1,
              exerciseId: "bw-pushup",
              exerciseName: "Standard Push-Up",
              setNumber: 1,
              weight: 0,
              reps: 15,
              completed: true,
              timestamp: 1500,
            },
          ],
        },
        {
          id: "bw-pullup",
          name: "Overhand Grip Pull-Up",
          sets: [
            {
              id: 2,
              exerciseId: "bw-pullup",
              exerciseName: "Overhand Grip Pull-Up",
              setNumber: 1,
              weight: 0,
              reps: 10,
              completed: true,
              timestamp: 1800,
            },
          ],
        },
      ],
      synced: false,
    };

    const { trainedPrimaryMuscles, trainedSecondaryMuscles } = computeTrainedMuscles(
      session,
      LOOKUP
    );
    expect(trainedPrimaryMuscles).toContain(ExerciseAttributeValueEnum.CHEST);
    expect(trainedPrimaryMuscles).toContain(ExerciseAttributeValueEnum.BACK);
    expect(trainedSecondaryMuscles).not.toContain(ExerciseAttributeValueEnum.BACK);
  });

  it("still highlights BACK on flexcard when BACK exercise was in plannedExerciseIds (tracking skipped)", () => {
    const session: WorkoutSessionPayload = {
      id: "s2",
      title: "Strength",
      startedAt: 1000,
      endedAt: 2000,
      durationSeconds: 1000,
      totalVolumeKg: 0,
      totalReps: 20,
      prsBroken: 0,
      exercises: [
        {
          id: "bw-pushup",
          name: "Standard Push-Up",
          sets: [
            {
              id: 1,
              exerciseId: "bw-pushup",
              exerciseName: "Standard Push-Up",
              setNumber: 1,
              weight: 0,
              reps: 20,
              completed: true,
              timestamp: 1500,
            },
          ],
        },
      ],
      plannedExerciseIds: ["bw-pushup", "bw-sky-divers"],
      synced: false,
    };

    const { trainedPrimaryMuscles } = computeTrainedMuscles(session, LOOKUP);
    expect(trainedPrimaryMuscles).toContain(ExerciseAttributeValueEnum.CHEST);
    expect(trainedPrimaryMuscles).toContain(ExerciseAttributeValueEnum.BACK);
  });
});
