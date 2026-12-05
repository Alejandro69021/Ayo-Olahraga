import { describe, expect, it } from "vitest";
import { EXERCISES_DATABASE, getDefaultTrackingMode } from "./exercises";
import { getRuleSetForExercise } from "@/lib/pose/rules/config";

describe("EXERCISES_DATABASE catalog integrity", () => {
  it("contains at least 324 curated exercises with unique IDs", () => {
    expect(EXERCISES_DATABASE.length).toBeGreaterThanOrEqual(324);
    const ids = EXERCISES_DATABASE.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has at least 54 exercises for every equipment type", () => {
    const counts: Record<string, number> = {};
    for (const ex of EXERCISES_DATABASE) {
      counts[ex.equipment] = (counts[ex.equipment] ?? 0) + 1;
    }
    for (const eq of ["barbell", "dumbbell", "bodyweight", "kettlebell", "plate", "cable_machine"]) {
      expect(counts[eq] ?? 0, `Equipment ${eq} should have >= 54 exercises`).toBeGreaterThanOrEqual(54);
    }
  });

  it("provides a valid YouTube tutorial videoUrl and thumbnail for 100% of exercises", () => {
    for (const ex of EXERCISES_DATABASE) {
      expect(ex.videoUrl, `Missing videoUrl for ${ex.id}`).toMatch(
        /^https:\/\/www\.youtube\.com\/(embed\/|shorts\/|watch\?v=)[A-Za-z0-9_-]{11}$/
      );
      expect(ex.fullVideoImageUrl, `Missing fullVideoImageUrl for ${ex.id}`).toMatch(
        /^https:\/\/img\.youtube\.com\/vi\/[A-Za-z0-9_-]{11}\/hqdefault\.jpg$/
      );
    }
  });

  it("maps 100% of exercises explicitly to their exact matching AI Form Coach RuleSet without fallback", () => {
    for (const ex of EXERCISES_DATABASE) {
      expect(ex.formCoach, `Missing formCoach config for ${ex.id}`).toBeDefined();
      const matched = getRuleSetForExercise(ex.id);
      expect(matched, `Exercise ${ex.id} is not registered in ALL_RULESETS`).not.toBeNull();
      expect(matched?.id, `RuleSet mismatch for ${ex.id}`).toBe(ex.formCoach?.ruleSetId);
      if (matched && matched.view !== "any" && ex.formCoach?.view) {
        expect(
          ex.formCoach.view,
          `Camera view mismatch for ${ex.id}: formCoach.view=${ex.formCoach.view} vs RuleSet(${matched.id}).view=${matched.view}`
        ).toBe(matched.view);
      }
      if (matched && ex.formCoach?.cameraTip) {
        const tip = ex.formCoach.cameraTip.toLowerCase();
        if (matched.view === "side") {
          expect(tip, `cameraTip conflict for side-view ${ex.id}`).not.toMatch(/dari depan/);
        }
        if (matched.view === "front") {
          expect(tip, `cameraTip conflict for front-view ${ex.id}`).not.toMatch(/dari samping/);
        }
      }
    }
  });

  it("strictly matches equipment type without cross-contamination in names", () => {
    for (const ex of EXERCISES_DATABASE) {
      const lowerName = ex.name.toLowerCase();
      if (ex.equipment === "bodyweight") {
        expect(lowerName).not.toMatch(/barbell|dumbbell|kettlebell|plate/);
      }
      if (ex.equipment === "barbell") {
        expect(lowerName).not.toMatch(/dumbbell|kettlebell|weight plate/);
      }
      if (ex.equipment === "dumbbell") {
        expect(lowerName).not.toMatch(/barbell|kettlebell|weight plate/);
      }
      if (ex.equipment === "kettlebell") {
        expect(lowerName).not.toMatch(/barbell|dumbbell|weight plate/);
      }
      if (ex.equipment === "plate") {
        expect(lowerName).not.toMatch(/barbell|dumbbell|kettlebell/);
      }
    }
  });

  it("resolves time-based tracking mode for isometric and carry exercises", () => {
    const plank = EXERCISES_DATABASE.find((e) => e.id === "bw-plank");
    const wallSit = EXERCISES_DATABASE.find((e) => e.id === "bw-wall-sit");
    const squat = EXERCISES_DATABASE.find((e) => e.id === "bb-back-squat");
    expect(plank && getDefaultTrackingMode(plank)).toBe("time");
    expect(wallSit && getDefaultTrackingMode(wallSit)).toBe("time");
    expect(squat && getDefaultTrackingMode(squat)).toBe("reps");
  });
});
