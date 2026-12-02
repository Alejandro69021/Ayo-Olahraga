import { ExerciseAttributeValueEnum } from "@/components/muscles/types";
import type { ExerciseDetail } from "@/data/exercises";
import type { WorkoutSessionPayload } from "@/lib/offline-storage";

export type EquipmentType = ExerciseDetail["equipment"];

const VALID_MUSCLES = new Set<string>(Object.values(ExerciseAttributeValueEnum));

function toMuscleEnum(val: string | undefined): ExerciseAttributeValueEnum | null {
  if (!val) return null;
  return VALID_MUSCLES.has(val) ? (val as ExerciseAttributeValueEnum) : null;
}

/**
 * Filter exercises for the selected equipment and target muscles,
 * prioritizing exercises whose primaryMuscle matches selectedMuscles
 * before secondary-only matches.
 */
export function filterAndSortExercises(
  database: readonly ExerciseDetail[],
  selectedEquipments: readonly string[],
  selectedMuscles: readonly ExerciseAttributeValueEnum[]
): ExerciseDetail[] {
  const equipMatches = database.filter(
    (ex) => selectedEquipments.length === 0 || selectedEquipments.includes(ex.equipment)
  );

  if (selectedMuscles.length === 0) {
    return equipMatches;
  }

  const primaryMatches: ExerciseDetail[] = [];
  const secondaryOnlyMatches: ExerciseDetail[] = [];

  for (const ex of equipMatches) {
    if (selectedMuscles.includes(ex.primaryMuscle)) {
      primaryMatches.push(ex);
    } else if (ex.secondaryMuscles.some((sm) => selectedMuscles.includes(sm))) {
      secondaryOnlyMatches.push(ex);
    }
  }

  return [...primaryMatches, ...secondaryOnlyMatches];
}

/**
 * Build a balanced workout list that guarantees coverage across every
 * selected target muscle (e.g. BACK is never pushed out by database order),
 * while also balancing across selected equipment when multiple are chosen.
 */
export function buildBalancedWorkoutList(
  database: readonly ExerciseDetail[],
  selectedEquipments: readonly string[],
  selectedMuscles: readonly ExerciseAttributeValueEnum[],
  minExercises = 6
): ExerciseDetail[] {
  const sorted = filterAndSortExercises(database, selectedEquipments, selectedMuscles);
  if (sorted.length === 0) return [];

  if (selectedMuscles.length === 0) {
    return sorted.slice(0, minExercises);
  }

  const targetCount = Math.min(
    sorted.length,
    Math.max(minExercises, selectedMuscles.length)
  );

  const chosen: ExerciseDetail[] = [];
  const chosenIds = new Set<string>();
  let equipCursor = 0;

  const pickCandidate = (candidates: ExerciseDetail[]): ExerciseDetail | undefined => {
    const available = candidates.filter((ex) => !chosenIds.has(ex.id));
    if (available.length === 0) return undefined;

    if (selectedEquipments.length > 1) {
      for (let offset = 0; offset < selectedEquipments.length; offset++) {
        const preferredEquip =
          selectedEquipments[(equipCursor + offset) % selectedEquipments.length];
        const match = available.find((ex) => ex.equipment === preferredEquip);
        if (match) {
          equipCursor = (equipCursor + offset + 1) % selectedEquipments.length;
          return match;
        }
      }
    }

    return available[0];
  };

  // Pass 1: Ensure every selected muscle gets at least one exercise (primary first, fallback secondary)
  for (const muscle of selectedMuscles) {
    if (chosen.length >= targetCount) break;
    const primaryPool = sorted.filter((ex) => ex.primaryMuscle === muscle);
    let pick = pickCandidate(primaryPool);
    if (!pick) {
      const secondaryPool = sorted.filter((ex) => ex.secondaryMuscles.includes(muscle));
      pick = pickCandidate(secondaryPool);
    }
    if (pick) {
      chosen.push(pick);
      chosenIds.add(pick.id);
    }
  }

  // Pass 2: Round-robin extra primary exercises across selected muscles until targetCount
  let addedInRound = true;
  while (chosen.length < targetCount && addedInRound) {
    addedInRound = false;
    for (const muscle of selectedMuscles) {
      if (chosen.length >= targetCount) break;
      const primaryPool = sorted.filter((ex) => ex.primaryMuscle === muscle);
      const pick = pickCandidate(primaryPool);
      if (pick) {
        chosen.push(pick);
        chosenIds.add(pick.id);
        addedInRound = true;
      }
    }
  }

  // Pass 3: Fill any remaining slots from sorted pool
  for (const ex of sorted) {
    if (chosen.length >= targetCount) break;
    if (!chosenIds.has(ex.id)) {
      chosen.push(ex);
      chosenIds.add(ex.id);
    }
  }

  return chosen;
}

/**
 * Compute primary and secondary trained muscles for the Flexcard anatomy map.
 * Includes:
 * 1. Exercises with completed sets (or logged reps/weight).
 * 2. Planned exercises included in the session (e.g. when user clicked
 *    "Lanjut tanpa mengisi tracking" / "Selesaikan sesi tanpa mengisi tracking").
 */
export function computeTrainedMuscles(
  session: WorkoutSessionPayload | null,
  exerciseLookup: ReadonlyMap<string, ExerciseDetail>
): {
  trainedPrimaryMuscles: ExerciseAttributeValueEnum[];
  trainedSecondaryMuscles: ExerciseAttributeValueEnum[];
} {
  if (!session) {
    return {
      trainedPrimaryMuscles: [],
      trainedSecondaryMuscles: [],
    };
  }

  const primarySet = new Set<ExerciseAttributeValueEnum>();
  const secondarySet = new Set<ExerciseAttributeValueEnum>();

  const addFromMeta = (meta: ExerciseDetail) => {
    primarySet.add(meta.primaryMuscle);
    for (const sec of meta.secondaryMuscles) {
      secondarySet.add(sec);
    }
  };

  for (const ex of session.exercises) {
    const hasActivity =
      ex.sets.length === 0 ||
      ex.sets.some(
        (s) => s.completed || (Number(s.reps) || 0) > 0 || (Number(s.weight) || 0) > 0
      );
    if (!hasActivity) continue;

    const meta = exerciseLookup.get(ex.id);
    if (meta) {
      addFromMeta(meta);
    } else {
      const p = toMuscleEnum(ex.primaryMuscle);
      if (p) primarySet.add(p);
      if (Array.isArray(ex.secondaryMuscles)) {
        for (const sec of ex.secondaryMuscles) {
          const parsed = toMuscleEnum(sec);
          if (parsed) secondarySet.add(parsed);
        }
      }
    }
  }

  // Also include exercises that were part of the session routine even if tracking was skipped
  if (Array.isArray(session.plannedExerciseIds)) {
    for (const id of session.plannedExerciseIds) {
      const meta = exerciseLookup.get(id);
      if (meta) {
        addFromMeta(meta);
      }
    }
  }

  for (const p of primarySet) {
    secondarySet.delete(p);
  }

  return {
    trainedPrimaryMuscles: Array.from(primarySet),
    trainedSecondaryMuscles: Array.from(secondarySet),
  };
}
