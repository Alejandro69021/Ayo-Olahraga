import { describe, expect, it } from "vitest";
import { generatePlan } from "./generator";
import type { UserProfile } from "./program-types";
import {
  buildProgramShareUrl,
  decodeProgramShareCode,
  encodeProgramShareCode,
} from "./share";

const sampleProfile: UserProfile = {
  id: "me",
  updatedAt: 1_750_000_000_000,
  adultConfirmed: true,
  goal: "otot",
  level: "Menengah",
  daysPerWeek: 3,
  sessionMinutes: 45,
  equipment: ["dumbbell", "bodyweight"],
  priorityMuscles: ["CHEST"],
  jointComplaints: [],
};

describe("program share & import", () => {
  it("melakukan encode dan decode kode program secara presisi", () => {
    const plan = generatePlan(sampleProfile);
    const code = encodeProgramShareCode(plan);
    expect(code.startsWith("LOKCIN1_")).toBe(true);

    const decoded = decodeProgramShareCode(code);
    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe(plan.name);
    expect(decoded?.goal).toBe(plan.goal);
    expect(decoded?.level).toBe(plan.level);
    expect(decoded?.weeks).toHaveLength(plan.weeks.length);
    expect(decoded?.weeks[0].sessions.length).toBe(plan.weeks[0].sessions.length);
  });

  it("mendekode langsung dari tautan URL penuh", () => {
    const plan = generatePlan(sampleProfile);
    const url = buildProgramShareUrl(plan, "https://lokcin.app");
    expect(url).toContain("https://lokcin.app/program?import=LOKCIN1_");

    const decoded = decodeProgramShareCode(url);
    expect(decoded).not.toBeNull();
    expect(decoded?.daysPerWeek).toBe(3);
  });

  it("menolak kode rusak atau tidak valid secara aman", () => {
    expect(decodeProgramShareCode("")).toBeNull();
    expect(decodeProgramShareCode("bukan-kode-valid")).toBeNull();
    expect(decodeProgramShareCode("LOKCIN1_!!!invalid-base64")).toBeNull();
  });
});
