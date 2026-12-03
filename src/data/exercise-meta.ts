/**
 * Metadata penyusun program (Program Builder) — LOCKIN
 *
 * Melengkapi src/data/exercises.ts (yang sudah punya primaryMuscle, secondaryMuscles, difficulty).
 * Setiap gerakan (154 gerakan) dipetakan secara EKSPLISIT (tanpa tebakan string ID) agar pola gerak,
 * peran (main/accessory/finisher/skill), kelelahan sistemik, dan filter kehati-hatian sendi akurat.
 *
 * jointCaution = area yang perlu DIHINDARI/DIGANTI bila pengguna melaporkan keluhan di sana.
 * Ini filter kehati-hatian sederhana, BUKAN penilaian medis.
 */

export type MovementPattern =
  | "squat" | "lunge" | "hinge" | "hinge-ballistic"
  | "h-push" | "v-push" | "dip" | "h-pull" | "v-pull"
  | "elbow-flexion" | "elbow-extension" | "delt-raise" | "rear-delt"
  | "core-flexion" | "core-stability" | "core-rotation"
  | "calf" | "bridge" | "carry" | "prone-extension" | "mobility" | "full-body";

export type ExerciseRole = "main" | "accessory" | "finisher" | "skill";
export type LoadType = "external" | "bodyweight" | "time";
export type JointArea = "shoulder" | "elbow" | "wrist" | "lowerBack" | "knee" | "ankle";
export type Level3 = 1 | 2 | 3;

export interface ExerciseMeta {
  pattern: MovementPattern;
  role: ExerciseRole;
  /** 1 = ringan, 3 = sangat melelahkan secara sistemik (beban aksial / CNS tinggi). */
  systemicFatigue: Level3;
  /** 1 = mudah dipelajari, 3 = butuh teknik tinggi. Gerakan skill 3 tidak diberikan ke pemula. */
  skillDemand: Level3;
  loadType: LoadType;
  /** Rentang repetisi (atau detik bila loadType = "time") untuk hipertrofi/umum. */
  repRange: readonly [number, number];
  /** Layak untuk beban berat rendah-repetisi (fokus kekuatan). */
  strengthFriendly: boolean;
  unilateral: boolean;
  jointCaution: readonly JointArea[];
}

const m = (
  pattern: MovementPattern,
  role: ExerciseRole,
  systemicFatigue: Level3,
  skillDemand: Level3,
  loadType: LoadType,
  repRange: readonly [number, number],
  strengthFriendly: boolean,
  unilateral: boolean,
  jointCaution: readonly JointArea[],
): ExerciseMeta => ({
  pattern,
  role,
  systemicFatigue,
  skillDemand,
  loadType,
  repRange,
  strengthFriendly,
  unilateral,
  jointCaution,
});

export const EXERCISE_META: Record<string, ExerciseMeta> = {
  // =========================================================================
  // 1. BARBELL (31 GERAKAN)
  // =========================================================================
  // Base (10)
  "bb-bench-press":          m("h-push", "main", 2, 2, "external", [5, 10], true, false, ["shoulder"]),
  "bb-incline-press":        m("h-push", "main", 2, 2, "external", [6, 12], true, false, ["shoulder"]),
  "bb-back-squat":           m("squat", "main", 3, 3, "external", [5, 10], true, false, ["knee", "lowerBack"]),
  "bb-bent-row":             m("h-pull", "main", 3, 2, "external", [6, 12], true, false, ["lowerBack"]),
  "bb-reverse-lunges":       m("lunge", "accessory", 2, 2, "external", [8, 12], false, true, ["knee"]),
  "bb-deadlift":             m("hinge", "main", 3, 3, "external", [3, 8], true, false, ["lowerBack"]),
  "bb-romanian-deadlift":    m("hinge", "main", 2, 2, "external", [6, 12], true, false, ["lowerBack"]),
  "bb-overhead-press":       m("v-push", "main", 2, 3, "external", [5, 10], true, false, ["shoulder", "lowerBack"]),
  "bb-barbell-curl":         m("elbow-flexion", "accessory", 1, 1, "external", [8, 15], false, false, ["elbow", "wrist"]),
  "bb-skull-crusher":        m("elbow-extension", "accessory", 1, 2, "external", [8, 15], false, false, ["elbow", "shoulder"]),
  // Expanded (12)
  "bb-front-squat":          m("squat", "main", 3, 3, "external", [5, 10], true, false, ["knee", "wrist", "lowerBack"]),
  "bb-sumo-deadlift":        m("hinge", "main", 3, 3, "external", [4, 8], true, false, ["lowerBack", "knee"]),
  "bb-close-grip-bench":     m("h-push", "accessory", 2, 2, "external", [6, 12], true, false, ["shoulder", "elbow", "wrist"]),
  "bb-decline-bench":        m("h-push", "main", 2, 2, "external", [6, 12], true, false, ["shoulder"]),
  "bb-pendlay-row":          m("h-pull", "main", 3, 2, "external", [6, 10], true, false, ["lowerBack"]),
  "bb-hip-thrust":           m("bridge", "main", 2, 2, "external", [8, 15], true, false, ["lowerBack"]),
  "bb-good-morning":         m("hinge", "accessory", 2, 3, "external", [8, 12], false, false, ["lowerBack"]),
  "bb-shrug":                m("h-pull", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "bb-walking-lunge":        m("lunge", "accessory", 2, 2, "external", [8, 12], false, true, ["knee", "ankle"]),
  "bb-upright-row":          m("delt-raise", "accessory", 1, 2, "external", [10, 15], false, false, ["shoulder", "wrist"]),
  "bb-floor-press":          m("h-push", "main", 2, 1, "external", [6, 12], true, false, ["elbow"]),
  "bb-wrist-curl":           m("elbow-flexion", "finisher", 1, 1, "external", [12, 20], false, false, ["wrist"]),
  // More (9)
  "bb-push-press":           m("v-push", "main", 3, 3, "external", [4, 8], true, false, ["shoulder", "lowerBack", "knee"]),
  "bb-split-squat":          m("lunge", "main", 2, 2, "external", [8, 12], false, true, ["knee"]),
  "bb-stiff-leg-deadlift":   m("hinge", "main", 3, 2, "external", [6, 12], true, false, ["lowerBack"]),
  "bb-reverse-curl":         m("elbow-flexion", "accessory", 1, 1, "external", [10, 15], false, false, ["elbow", "wrist"]),
  "bb-standing-calf-raise":  m("calf", "accessory", 1, 1, "external", [10, 20], false, false, ["ankle"]),
  "bb-bulgarian-split-squat": m("lunge", "main", 3, 3, "external", [6, 12], false, true, ["knee", "ankle"]),
  "bb-glute-bridge":         m("bridge", "accessory", 2, 1, "external", [8, 15], true, false, []),
  "bb-landmine-press":       m("v-push", "main", 2, 2, "external", [8, 12], false, true, []),
  "bb-high-pull":            m("hinge-ballistic", "skill", 3, 3, "external", [5, 10], false, false, ["shoulder", "lowerBack"]),

  // =========================================================================
  // 2. DUMBBELL (31 GERAKAN)
  // =========================================================================
  // Base (10)
  "db-bench-press":          m("h-push", "main", 2, 1, "external", [6, 12], true, false, ["shoulder"]),
  "db-incline-press":        m("h-push", "main", 2, 1, "external", [8, 12], false, false, ["shoulder"]),
  "db-floor-press":          m("h-push", "accessory", 1, 1, "external", [8, 12], false, true, []),
  "db-single-row":           m("h-pull", "main", 2, 1, "external", [8, 12], false, true, []),
  "db-bicep-curl":           m("elbow-flexion", "accessory", 1, 1, "external", [8, 15], false, false, ["elbow"]),
  "db-hammer-curl":          m("elbow-flexion", "accessory", 1, 1, "external", [8, 15], false, false, ["elbow"]),
  "db-lateral-raise":        m("delt-raise", "accessory", 1, 1, "external", [10, 20], false, false, ["shoulder"]),
  "db-rear-delt-fly":        m("rear-delt", "accessory", 1, 1, "external", [10, 20], false, false, ["shoulder"]),
  "db-goblet-squat":         m("squat", "main", 2, 1, "external", [8, 15], false, false, ["knee"]),
  "db-bulgarian-squat":      m("lunge", "main", 2, 2, "external", [8, 12], false, true, ["knee"]),
  // New (4)
  "db-romanian-deadlift":          m("hinge", "main", 2, 2, "external", [8, 12], false, false, ["lowerBack"]),
  "db-glute-bridge":               m("bridge", "accessory", 1, 1, "external", [10, 20], false, false, []),
  "db-standing-calf-raise":        m("calf", "accessory", 1, 1, "external", [10, 20], false, false, ["ankle"]),
  "db-overhead-triceps-extension": m("elbow-extension", "accessory", 1, 1, "external", [8, 15], false, false, ["elbow", "shoulder"]),
  // Expanded (12)
  "db-shoulder-press":       m("v-push", "main", 2, 1, "external", [6, 12], true, false, ["shoulder"]),
  "db-arnold-press":         m("v-push", "accessory", 2, 2, "external", [8, 12], false, false, ["shoulder"]),
  "db-chest-fly":            m("h-push", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "db-decline-press":        m("h-push", "main", 2, 1, "external", [8, 12], false, false, ["shoulder"]),
  "db-chest-supported-row":  m("h-pull", "main", 1, 1, "external", [8, 15], false, false, []),
  "db-pullover":             m("h-pull", "accessory", 1, 2, "external", [10, 15], false, false, ["shoulder"]),
  "db-walking-lunge":        m("lunge", "accessory", 2, 2, "external", [8, 12], false, true, ["knee", "ankle"]),
  "db-step-up":              m("lunge", "accessory", 2, 1, "external", [8, 12], false, true, ["knee"]),
  "db-concentration-curl":   m("elbow-flexion", "accessory", 1, 1, "external", [10, 15], false, true, ["elbow"]),
  "db-triceps-kickback":     m("elbow-extension", "accessory", 1, 1, "external", [10, 15], false, true, ["elbow"]),
  "db-shrug":                m("h-pull", "accessory", 1, 1, "external", [12, 20], false, false, []),
  "db-farmer-walk":          m("carry", "finisher", 2, 1, "time", [25, 45], false, false, ["wrist"]),
  // More (5)
  "db-front-raise":          m("delt-raise", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "db-incline-curl":         m("elbow-flexion", "accessory", 1, 2, "external", [8, 15], false, false, ["elbow", "shoulder"]),
  "db-skull-crusher":        m("elbow-extension", "accessory", 1, 2, "external", [8, 15], false, false, ["elbow"]),
  "db-sumo-squat":           m("squat", "main", 2, 1, "external", [10, 15], false, false, ["knee"]),
  "db-reverse-lunge":        m("lunge", "accessory", 2, 1, "external", [8, 12], false, true, ["knee"]),

  // =========================================================================
  // 3. BODYWEIGHT (31 GERAKAN)
  // =========================================================================
  // Base (11)
  "bw-pushup":               m("h-push", "main", 1, 1, "bodyweight", [8, 20], false, false, ["wrist", "shoulder"]),
  "bw-diamond-pushup":       m("h-push", "accessory", 1, 2, "bodyweight", [6, 15], false, false, ["wrist", "elbow", "shoulder"]),
  "bw-pike-pushup":          m("v-push", "main", 1, 2, "bodyweight", [6, 15], false, false, ["wrist", "shoulder"]),
  "bw-air-squat":            m("squat", "main", 1, 1, "bodyweight", [10, 25], false, false, ["knee"]),
  "bw-sky-divers":           m("prone-extension", "finisher", 1, 1, "time", [20, 40], false, false, ["lowerBack"]),
  "bw-pullup":               m("v-pull", "main", 2, 2, "bodyweight", [4, 12], true, false, ["shoulder", "elbow"]),
  "bw-hanging-knees":        m("core-flexion", "accessory", 1, 2, "bodyweight", [8, 15], false, false, ["shoulder"]),
  "bw-plank":                m("core-stability", "finisher", 1, 1, "time", [20, 60], false, false, ["shoulder"]),
  "bw-dips":                 m("dip", "accessory", 2, 2, "bodyweight", [6, 12], false, false, ["shoulder", "elbow", "wrist"]),
  "bw-glute-bridge":         m("bridge", "accessory", 1, 1, "bodyweight", [12, 25], false, false, []),
  "bw-calf-raise":           m("calf", "accessory", 1, 1, "bodyweight", [10, 25], false, true, ["ankle"]),
  // Expanded (13)
  "bw-incline-pushup":       m("h-push", "main", 1, 1, "bodyweight", [10, 20], false, false, ["wrist"]),
  "bw-decline-pushup":       m("h-push", "main", 1, 2, "bodyweight", [8, 18], false, false, ["wrist", "shoulder"]),
  "bw-archer-pushup":        m("h-push", "skill", 2, 3, "bodyweight", [5, 12], false, true, ["wrist", "shoulder", "elbow"]),
  "bw-chinup":               m("v-pull", "main", 2, 2, "bodyweight", [4, 12], true, false, ["shoulder", "elbow"]),
  "bw-inverted-row":         m("h-pull", "main", 1, 1, "bodyweight", [8, 18], false, false, ["elbow"]),
  "bw-jump-squat":           m("squat", "skill", 2, 2, "bodyweight", [8, 15], false, false, ["knee", "ankle"]),
  "bw-walking-lunge":        m("lunge", "accessory", 1, 1, "bodyweight", [10, 16], false, true, ["knee"]),
  "bw-bulgarian-split-squat": m("lunge", "main", 2, 2, "bodyweight", [8, 15], false, true, ["knee"]),
  "bw-side-plank":           m("core-stability", "finisher", 1, 1, "time", [20, 45], false, true, ["shoulder"]),
  "bw-wall-sit":             m("squat", "finisher", 1, 1, "time", [25, 60], false, false, ["knee"]),
  "bw-hollow-hold":          m("core-stability", "finisher", 1, 2, "time", [20, 45], false, false, ["lowerBack"]),
  "bw-dead-hang":            m("carry", "finisher", 1, 1, "time", [20, 45], false, false, ["shoulder", "wrist"]),
  "bw-mountain-climbers":    m("core-flexion", "finisher", 1, 1, "bodyweight", [16, 30], false, false, ["wrist", "shoulder"]),
  // More (7)
  "bw-burpee":               m("full-body", "finisher", 2, 2, "bodyweight", [8, 15], false, false, ["knee", "wrist", "shoulder"]),
  "bw-reverse-lunge":        m("lunge", "accessory", 1, 1, "bodyweight", [10, 16], false, true, ["knee"]),
  "bw-bicycle-crunch":       m("core-rotation", "finisher", 1, 1, "bodyweight", [14, 24], false, false, ["lowerBack"]),
  "bw-dead-bug":             m("core-stability", "finisher", 1, 1, "bodyweight", [10, 16], false, false, []),
  "bw-bird-dog":             m("prone-extension", "finisher", 1, 1, "bodyweight", [10, 16], false, true, []),
  "bw-bench-dip":            m("dip", "accessory", 1, 1, "bodyweight", [8, 15], false, false, ["shoulder", "wrist"]),
  "bw-leg-raise":            m("core-flexion", "accessory", 1, 2, "bodyweight", [8, 15], false, false, ["lowerBack"]),

  // =========================================================================
  // 4. KETTLEBELL (31 GERAKAN)
  // =========================================================================
  // Base (6)
  "kb-swing":                m("hinge-ballistic", "skill", 2, 2, "external", [10, 20], false, false, ["lowerBack"]),
  "kb-goblet-squat":         m("squat", "main", 2, 1, "external", [8, 15], false, false, ["knee"]),
  "kb-clean-press":          m("full-body", "skill", 2, 3, "external", [5, 10], false, true, ["shoulder", "wrist", "lowerBack"]),
  "kb-single-row":           m("h-pull", "main", 2, 1, "external", [8, 12], false, true, []),
  "kb-snatch":               m("full-body", "skill", 3, 3, "external", [5, 10], false, true, ["shoulder", "wrist", "lowerBack"]),
  "kb-halo":                 m("mobility", "finisher", 1, 1, "external", [6, 12], false, false, ["shoulder"]),
  // Expanded (12)
  "kb-sumo-deadlift":        m("hinge", "main", 2, 1, "external", [8, 15], false, false, ["lowerBack"]),
  "kb-overhead-press":       m("v-push", "main", 2, 2, "external", [6, 12], false, true, ["shoulder", "wrist"]),
  "kb-floor-press":          m("h-push", "main", 1, 1, "external", [8, 15], false, true, ["wrist"]),
  "kb-gorilla-row":          m("h-pull", "main", 2, 2, "external", [8, 14], false, true, ["lowerBack"]),
  "kb-front-rack-squat":     m("squat", "main", 2, 2, "external", [6, 12], false, false, ["knee", "wrist"]),
  "kb-reverse-lunge":        m("lunge", "accessory", 2, 1, "external", [8, 12], false, true, ["knee"]),
  "kb-windmill":             m("core-rotation", "skill", 2, 3, "external", [6, 10], false, true, ["shoulder", "lowerBack"]),
  "kb-turkish-getup":        m("full-body", "skill", 3, 3, "external", [3, 6], false, true, ["shoulder", "knee", "wrist"]),
  "kb-high-pull":            m("hinge-ballistic", "skill", 2, 2, "external", [8, 15], false, true, ["shoulder", "lowerBack"]),
  "kb-suitcase-carry":       m("carry", "finisher", 1, 1, "time", [25, 45], false, true, ["wrist"]),
  "kb-farmer-walk":          m("carry", "finisher", 2, 1, "time", [25, 45], false, false, ["wrist"]),
  "kb-thruster":             m("full-body", "main", 3, 2, "external", [6, 12], false, false, ["knee", "shoulder"]),
  // More (13)
  "kb-romanian-deadlift":    m("hinge", "main", 2, 1, "external", [8, 15], false, false, ["lowerBack"]),
  "kb-single-leg-rdl":       m("hinge", "accessory", 2, 2, "external", [8, 12], false, true, ["lowerBack", "ankle"]),
  "kb-push-press":           m("v-push", "main", 2, 2, "external", [6, 12], false, true, ["shoulder", "knee"]),
  "kb-clean":                m("hinge-ballistic", "skill", 2, 2, "external", [6, 12], false, true, ["wrist", "lowerBack"]),
  "kb-american-swing":       m("hinge-ballistic", "skill", 3, 3, "external", [10, 18], false, false, ["shoulder", "lowerBack"]),
  "kb-russian-twist":        m("core-rotation", "finisher", 1, 1, "external", [12, 20], false, false, ["lowerBack"]),
  "kb-sumo-squat":           m("squat", "main", 2, 1, "external", [10, 15], false, false, ["knee"]),
  "kb-walking-lunge":        m("lunge", "accessory", 2, 2, "external", [8, 12], false, true, ["knee", "ankle"]),
  "kb-rack-carry":           m("carry", "finisher", 2, 2, "time", [25, 45], false, false, ["wrist", "lowerBack"]),
  "kb-overhead-carry":       m("carry", "finisher", 2, 3, "time", [20, 40], false, false, ["shoulder", "lowerBack"]),
  "kb-slingshot":            m("core-stability", "finisher", 1, 1, "external", [10, 16], false, false, ["wrist"]),
  "kb-figure-eight":         m("hinge", "finisher", 1, 2, "external", [10, 16], false, false, ["lowerBack"]),
  "kb-glute-bridge":         m("bridge", "accessory", 1, 1, "external", [10, 18], false, false, []),

  // =========================================================================
  // 5. WEIGHT PLATE (30 GERAKAN)
  // =========================================================================
  // Base (5)
  "plate-g2oh":              m("full-body", "skill", 2, 2, "external", [6, 10], false, false, ["shoulder", "lowerBack"]),
  "plate-steering-raise":    m("delt-raise", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "plate-russian-twist":     m("core-rotation", "finisher", 1, 1, "external", [12, 24], false, false, ["lowerBack"]),
  "plate-overhead-squat":    m("squat", "accessory", 2, 3, "external", [6, 10], false, false, ["shoulder", "knee", "lowerBack"]),
  "plate-pinch-carry":       m("carry", "finisher", 1, 1, "time", [20, 40], false, false, ["wrist"]),
  // Expanded (11)
  "plate-svend-press":       m("h-push", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "plate-halo":              m("mobility", "finisher", 1, 1, "external", [8, 14], false, false, ["shoulder"]),
  "plate-goblet-squat":      m("squat", "main", 2, 1, "external", [10, 15], false, false, ["knee"]),
  "plate-overhead-lunge":    m("lunge", "accessory", 2, 2, "external", [8, 12], false, true, ["knee", "shoulder"]),
  "plate-bent-row":          m("h-pull", "main", 2, 1, "external", [10, 15], false, false, ["lowerBack"]),
  "plate-bicep-curl":        m("elbow-flexion", "accessory", 1, 1, "external", [10, 15], false, false, ["elbow"]),
  "plate-overhead-triceps":  m("elbow-extension", "accessory", 1, 1, "external", [10, 15], false, false, ["elbow", "shoulder"]),
  "plate-weighted-crunch":   m("core-flexion", "finisher", 1, 1, "external", [12, 20], false, false, ["lowerBack"]),
  "plate-side-bend":         m("core-rotation", "finisher", 1, 1, "external", [12, 20], false, true, ["lowerBack"]),
  "plate-glute-bridge":      m("bridge", "accessory", 1, 1, "external", [12, 20], false, false, []),
  "plate-front-hold":        m("delt-raise", "finisher", 1, 2, "time", [20, 45], false, false, ["shoulder"]),
  // More (14)
  "plate-bus-driver":        m("delt-raise", "finisher", 1, 1, "external", [10, 16], false, false, ["shoulder"]),
  "plate-shoulder-press":    m("v-push", "main", 2, 1, "external", [8, 15], false, false, ["shoulder"]),
  "plate-shrug":             m("h-pull", "accessory", 1, 1, "external", [12, 20], false, false, []),
  "plate-rdl":               m("hinge", "main", 2, 1, "external", [10, 15], false, false, ["lowerBack"]),
  "plate-sumo-squat":        m("squat", "main", 2, 1, "external", [10, 15], false, false, ["knee"]),
  "plate-reverse-lunge":     m("lunge", "accessory", 2, 1, "external", [8, 12], false, true, ["knee"]),
  "plate-walking-lunge":     m("lunge", "accessory", 2, 2, "external", [8, 12], false, true, ["knee", "ankle"]),
  "plate-floor-press":       m("h-push", "main", 1, 1, "external", [10, 15], false, false, ["elbow"]),
  "plate-upright-row":       m("delt-raise", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "plate-woodchop":          m("core-rotation", "finisher", 1, 2, "external", [10, 16], false, true, ["lowerBack"]),
  "plate-sit-up":            m("core-flexion", "finisher", 1, 2, "external", [10, 18], false, false, ["lowerBack"]),
  "plate-calf-raise":        m("calf", "accessory", 1, 1, "external", [12, 20], false, false, ["ankle"]),
  "plate-good-morning":      m("hinge", "accessory", 2, 2, "external", [10, 15], false, false, ["lowerBack"]),
  "plate-thruster":          m("full-body", "main", 2, 2, "external", [8, 15], false, false, ["knee", "shoulder"]),

  // =========================================================================
  // 6. EXTRA 51 GERAKAN (TOTAL 205 GERAKAN LOCKIN)
  // =========================================================================
  // Barbell Extra (10)
  "bb-pause-back-squat":      m("squat", "main", 3, 3, "external", [4, 8], true, false, ["knee", "lowerBack"]),
  "bb-pendlay-row-strict":    m("h-pull", "main", 3, 2, "external", [6, 10], true, false, ["lowerBack"]),
  "bb-zercher-squat-pro":     m("squat", "main", 3, 3, "external", [5, 10], true, false, ["knee", "lowerBack", "elbow"]),
  "bb-landmine-single-press": m("v-push", "main", 2, 2, "external", [8, 12], false, true, []),
  "bb-meadows-row":           m("h-pull", "main", 2, 2, "external", [8, 12], false, true, ["lowerBack"]),
  "bb-landmine-tbar-row":     m("h-pull", "main", 2, 2, "external", [8, 12], true, false, ["lowerBack"]),
  "bb-strict-floor-press":    m("h-push", "main", 2, 1, "external", [6, 12], true, false, ["elbow"]),
  "bb-rack-pull-heavy":       m("hinge", "main", 3, 2, "external", [4, 8], true, false, ["lowerBack"]),
  "bb-behind-hack-squat":     m("squat", "main", 3, 3, "external", [6, 12], true, false, ["knee", "lowerBack"]),
  "bb-drag-curl-peak":        m("elbow-flexion", "accessory", 1, 2, "external", [8, 15], false, false, ["elbow", "shoulder"]),

  // Dumbbell Extra (10)
  "db-spider-curl-strict":    m("elbow-flexion", "accessory", 1, 1, "external", [10, 15], false, false, ["elbow"]),
  "db-zottman-curl-strict":   m("elbow-flexion", "accessory", 1, 2, "external", [8, 15], false, false, ["elbow", "wrist"]),
  "db-tate-press":            m("elbow-extension", "accessory", 1, 2, "external", [10, 15], false, false, ["elbow"]),
  "db-incline-bicep-curl":    m("elbow-flexion", "accessory", 1, 2, "external", [8, 15], false, false, ["elbow", "shoulder"]),
  "db-spider-curl":           m("elbow-flexion", "accessory", 1, 1, "external", [10, 15], false, false, ["elbow"]),
  "db-flat-skull-crusher":    m("elbow-extension", "accessory", 1, 2, "external", [8, 15], false, false, ["elbow"]),
  "db-chest-pullover":        m("h-push", "accessory", 1, 2, "external", [10, 15], false, false, ["shoulder"]),
  "db-weighted-step-up":      m("lunge", "accessory", 2, 1, "external", [8, 12], false, true, ["knee"]),
  "db-wide-sumo-squat":       m("squat", "main", 2, 1, "external", [10, 15], false, false, ["knee"]),
  "db-incline-y-raise":       m("rear-delt", "accessory", 1, 1, "external", [12, 20], false, false, ["shoulder"]),

  // Bodyweight Extra (10)
  "bw-scapular-pushup":       m("h-push", "finisher", 1, 1, "bodyweight", [12, 20], false, false, ["wrist", "shoulder"]),
  "bw-nordic-hamstring-curl": m("hinge", "skill", 2, 3, "bodyweight", [4, 8], false, false, ["knee"]),
  "bw-pseudo-planche-pushup": m("h-push", "skill", 2, 3, "bodyweight", [6, 12], false, false, ["wrist", "shoulder"]),
  "bw-l-sit-hold":            m("core-stability", "skill", 2, 3, "time", [15, 35], false, false, ["wrist", "shoulder"]),
  "bw-shrimp-squat":          m("lunge", "skill", 2, 3, "bodyweight", [5, 10], false, true, ["knee", "ankle"]),
  "bw-bear-crawl-walk":       m("carry", "finisher", 2, 1, "time", [20, 45], false, false, ["wrist", "shoulder"]),
  "bw-hollow-body-rock":      m("core-stability", "finisher", 1, 2, "time", [20, 45], false, false, ["lowerBack"]),
  "bw-reverse-snow-angel":    m("prone-extension", "finisher", 1, 1, "time", [20, 40], false, false, ["shoulder"]),
  "bw-explosive-broad-jump":  m("squat", "skill", 2, 2, "bodyweight", [5, 10], false, false, ["knee", "ankle"]),
  "bw-explosive-jump-squat":  m("squat", "skill", 2, 2, "bodyweight", [8, 15], false, false, ["knee", "ankle"]),

  // Kettlebell Extra (10)
  "kb-deck-squat":            m("squat", "skill", 2, 3, "external", [6, 12], false, false, ["knee", "lowerBack"]),
  "kb-bottoms-up-press":      m("v-push", "skill", 2, 3, "external", [5, 10], false, true, ["shoulder", "wrist"]),
  "kb-figure-8-pass":         m("hinge", "finisher", 1, 2, "external", [10, 16], false, false, ["lowerBack"]),
  "kb-single-high-pull":      m("hinge-ballistic", "skill", 2, 2, "external", [8, 15], false, true, ["shoulder", "lowerBack"]),
  "kb-cossack-squat":         m("lunge", "accessory", 2, 2, "external", [8, 12], false, true, ["knee", "ankle"]),
  "kb-rack-march":            m("carry", "finisher", 2, 1, "time", [25, 45], false, false, ["wrist", "lowerBack"]),
  "kb-single-floor-press":    m("h-push", "main", 1, 1, "external", [8, 15], false, true, ["wrist"]),
  "kb-suitcase-deadlift":     m("hinge", "main", 2, 2, "external", [8, 12], false, true, ["lowerBack"]),
  "kb-offset-split-squat":    m("lunge", "main", 2, 2, "external", [8, 12], false, true, ["knee"]),
  "kb-around-the-world":      m("core-stability", "finisher", 1, 1, "external", [10, 16], false, false, ["wrist"]),

  // Weight Plate Extra (11)
  "plate-squeeze-svend-press": m("h-push", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "plate-seated-bus-driver":   m("delt-raise", "finisher", 1, 1, "external", [10, 16], false, false, ["shoulder"]),
  "plate-front-deltoid-raise": m("delt-raise", "accessory", 1, 1, "external", [10, 15], false, false, ["shoulder"]),
  "plate-rotational-halo":     m("mobility", "finisher", 1, 1, "external", [8, 14], false, false, ["shoulder"]),
  "plate-goblet-front-squat":  m("squat", "main", 2, 1, "external", [10, 15], false, false, ["knee"]),
  "plate-heel-elevated-squat": m("squat", "main", 2, 1, "external", [10, 15], false, false, ["knee"]),
  "plate-hammer-bicep-curl":   m("elbow-flexion", "accessory", 1, 1, "external", [10, 15], false, false, ["elbow"]),
  "plate-forearm-pinch-curl":  m("elbow-flexion", "finisher", 1, 1, "external", [12, 20], false, false, ["wrist"]),
  "plate-overhead-tricep-ext": m("elbow-extension", "accessory", 1, 1, "external", [10, 15], false, false, ["elbow", "shoulder"]),
  "plate-hinge-bent-row":      m("h-pull", "main", 2, 1, "external", [10, 15], false, false, ["lowerBack"]),
  "plate-weighted-ab-crunch":  m("core-flexion", "finisher", 1, 1, "external", [12, 20], false, false, ["lowerBack"]),
};
