"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Trash2,
  History,
  CheckCircle2,
  AlertCircle,
  Dumbbell,
  Clock,
  Activity,
  ArrowRight,
} from "lucide-react";
import {
  getAllSessionsOffline,
  deleteWorkoutSessionOffline,
  clearAllWorkoutSessionsOffline,
  type WorkoutSessionPayload,
} from "@/lib/offline-storage";
import { CalorieScannerTab } from "@/components/nutrition/CalorieScannerTab";

export const FitnessTools: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"bmi" | "tdee" | "indo-meals" | "history-backup">("bmi");

  // BMI State
  const [weightKg, setWeightKg] = useState<number>(70);
  const [heightCm, setHeightCm] = useState<number>(172);

  // TDEE State
  const [gender, setGender] = useState<"male" | "female">("male");
  const [age, setAge] = useState<number>(24);
  const [activity, setActivity] = useState<number>(1.375); // 1.2: Sedentary, 1.375: Light, 1.55: Moderate, 1.725: Heavy
  const [goal, setGoal] = useState<"cut" | "maintain" | "bulk">("maintain");

  // Local History State
  const [sessions, setSessions] = useState<WorkoutSessionPayload[]>([]);
  const [statusNotice, setStatusNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);

  const refreshLocalRecords = async () => {
    try {
      const loadedSessions = await getAllSessionsOffline();
      setSessions(loadedSessions);
    } catch {
      setSessions([]);
    }
  };

  useEffect(() => {
    refreshLocalRecords();
  }, [activeTab]);

  const handleDeleteSingleSession = async (sessionId: string) => {
    await deleteWorkoutSessionOffline(sessionId);
    await refreshLocalRecords();
    setStatusNotice({ type: "ok", text: "Sesi latihan berhasil dihapus dari riwayat." });
  };

  const handleClearAllSessions = async () => {
    await clearAllWorkoutSessionsOffline();
    await refreshLocalRecords();
    setConfirmClearAll(false);
    setStatusNotice({ type: "ok", text: "Seluruh riwayat sesi latihan berhasil dikosongkan." });
  };

  // Calculate BMI
  const heightInMeters = heightCm / 100;
  const bmiValue = Number((weightKg / (heightInMeters * heightInMeters)).toFixed(1));
  const getBmiCategory = (bmi: number) => {
    if (bmi < 18.5) return { label: "Kekurangan Berat Badan", color: "text-amber-400", desc: "Perbanyak surplus kalori dan latihan beban." };
    if (bmi < 24.9) return { label: "Berat Badan Ideal (Normal)", color: "text-emerald-400", desc: "Pertahankan massa otot dan performa Anda!" };
    if (bmi < 29.9) return { label: "Kelebihan Berat (Overweight)", color: "text-orange-400", desc: "Prioritaskan defisit kalori moderat dan progressive overload." };
    return { label: "Obesitas", color: "text-rose-400", desc: "Konsultasikan pola makan dan tingkatkan aktivitas harian." };
  };
  const bmiCategory = getBmiCategory(bmiValue);

  // Calculate TDEE (Mifflin-St Jeor)
  const bmr =
    gender === "male"
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  const tdee = Math.round(bmr * activity);
  const targetCalories =
    goal === "cut" ? tdee - 400 : goal === "bulk" ? tdee + 300 : tdee;

  const proteinGrams = Math.round(weightKg * (goal === "cut" ? 2.2 : 2.0));
  const fatGrams = Math.round((targetCalories * 0.25) / 9);
  const carbsGrams = Math.round((targetCalories - (proteinGrams * 4 + fatGrams * 9)) / 4);

  return (
    <div className="w-full bg-[#111113] border border-white/[0.08] rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 space-y-5 sm:space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3.5 sm:gap-4 border-b border-white/[0.08] pb-4">
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
            Alat Kebugaran &amp; Nutrisi
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
            Kalkulator BMI, estimasi TDEE makro, scan kalori harian, serta riwayat sesi latihan.
          </p>
        </div>

        {/* Tab Switcher — proporsional tanpa overflow */}
        <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex sm:items-center gap-1 bg-[#18181B] p-1 rounded-xl border border-white/[0.08] text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("bmi")}
            className={`px-3.5 py-2 rounded-lg transition-colors min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center whitespace-nowrap ${
              activeTab === "bmi"
                ? "bg-[#DFFF00] text-black"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            BMI
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tdee")}
            className={`px-3.5 py-2 rounded-lg transition-colors min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center whitespace-nowrap ${
              activeTab === "tdee"
                ? "bg-[#DFFF00] text-black"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            TDEE &amp; Makro
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("indo-meals")}
            className={`px-3.5 py-2 rounded-lg transition-colors min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center whitespace-nowrap ${
              activeTab === "indo-meals"
                ? "bg-[#DFFF00] text-black"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            Scan Kalori
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history-backup")}
            className={`px-3.5 py-2 rounded-lg transition-colors min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "history-backup"
                ? "bg-[#DFFF00] text-black"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>Riwayat</span>
          </button>
        </div>
      </div>

      {/* TAB 1: BMI CALCULATOR */}
      {activeTab === "bmi" && (() => {
        const bmiNum = Number(bmiValue);
        const gaugePct = Math.max(2, Math.min(98, ((bmiNum - 14) / (36 - 14)) * 100));
        const idealMin = Math.round(18.5 * Math.pow(heightCm / 100, 2));
        const idealMax = Math.round(24.9 * Math.pow(heightCm / 100, 2));
        return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-in fade-in duration-150">
          <div className="space-y-4 bg-[#18181B] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-300">Tinggi Badan</label>
                <span className="font-metric text-xl font-black text-white tabular-nums">
                  {heightCm} <span className="text-xs text-[#DFFF00] font-mono">CM</span>
                </span>
              </div>
              <input
                type="range"
                min="130"
                max="210"
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer bg-zinc-800 accent-[#DFFF00]"
              />
              <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                <span>130 cm</span>
                <span>170 cm</span>
                <span>210 cm</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-300">Berat Badan</label>
                <span className="font-metric text-xl font-black text-white tabular-nums">
                  {weightKg} <span className="text-xs text-[#DFFF00] font-mono">KG</span>
                </span>
              </div>
              <input
                type="range"
                min="40"
                max="150"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer bg-zinc-800 accent-[#DFFF00]"
              />
              <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                <span>40 kg</span>
                <span>95 kg</span>
                <span>150 kg</span>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#18181B] border border-white/[0.08] flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-zinc-400 tracking-wider">
                  Skor BMI
                </span>
                <div className="font-metric text-5xl font-black text-white tabular-nums leading-none mt-1">
                  {bmiValue}
                </div>
              </div>
              <div className="text-right">
                <span className={`inline-block px-2.5 py-1 rounded-lg bg-[#111113] border border-white/10 text-xs font-bold ${bmiCategory.color}`}>
                  {bmiCategory.label}
                </span>
                <div className="text-[11px] font-mono text-zinc-400 mt-1.5 tabular-nums">
                  Ideal: {idealMin}–{idealMax} kg
                </div>
              </div>
            </div>

            {/* BMI Spectrum Gauge */}
            <div className="space-y-1.5">
              <div className="relative h-2.5 rounded-full overflow-hidden grid grid-cols-4 gap-0.5 bg-[#111113]">
                <div className="bg-sky-400/75" />
                <div className="bg-emerald-400/85" />
                <div className="bg-amber-400/80" />
                <div className="bg-rose-500/80" />
                <span
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#DFFF00] border-2 border-[#09090B] transition-all duration-150"
                  style={{ left: `${gaugePct}%` }}
                />
              </div>
              <div className="grid grid-cols-4 text-[10px] font-mono text-zinc-500 text-center">
                <span>&lt;18.5</span>
                <span>18.5–24.9</span>
                <span>25–29.9</span>
                <span>30+</span>
              </div>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              {bmiCategory.desc}
            </p>
          </div>
        </div>
        );
      })()}

      {/* TAB 2: TDEE & MACROS */}
      {activeTab === "tdee" && (() => {
        const pCal = proteinGrams * 4;
        const cCal = carbsGrams * 4;
        const fCal = fatGrams * 9;
        const totalMacroCal = Math.max(1, pCal + cCal + fCal);
        const pPct = Math.round((pCal / totalMacroCal) * 100);
        const cPct = Math.round((cCal / totalMacroCal) * 100);
        const fPct = Math.max(0, 100 - pPct - cPct);
        return (
        <div className="space-y-5 animate-in fade-in duration-150">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-zinc-400 block mb-1.5">Gender</label>
              <div className="grid grid-cols-2 gap-1 bg-[#18181B] p-1 rounded-xl border border-white/[0.08] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setGender("male")}
                  className={`py-1.5 rounded-lg transition-colors ${gender === "male" ? "bg-[#DFFF00] text-black" : "text-zinc-400 hover:text-white"}`}
                >
                  Pria
                </button>
                <button
                  type="button"
                  onClick={() => setGender("female")}
                  className={`py-1.5 rounded-lg transition-colors ${gender === "female" ? "bg-[#DFFF00] text-black" : "text-zinc-400 hover:text-white"}`}
                >
                  Wanita
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-400 block mb-1.5">Usia</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full bg-[#18181B] border border-white/[0.08] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white tabular-nums focus:outline-none focus:border-[#DFFF00]"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-400 block mb-1.5">Aktivitas Mingguan</label>
              <select
                value={activity}
                onChange={(e) => setActivity(Number(e.target.value))}
                className="w-full bg-[#18181B] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs font-medium text-white focus:outline-none focus:border-[#DFFF00]"
              >
                <option value={1.2}>Jarang Latihan</option>
                <option value={1.375}>Latihan 1-3x / minggu</option>
                <option value={1.55}>Latihan 3-5x / minggu</option>
                <option value={1.725}>Latihan 6-7x / minggu</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-zinc-400 block mb-1.5">Target Tubuh</label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as any)}
                className="w-full bg-[#18181B] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs font-medium text-white focus:outline-none focus:border-[#DFFF00]"
              >
                <option value="cut">Fat Loss · Defisit</option>
                <option value="maintain">Maintenance</option>
                <option value="bulk">Bulking · Surplus</option>
              </select>
            </div>
          </div>

          {/* Stacked Macro Proportion Bar */}
          <div className="p-4 rounded-2xl bg-[#18181B] border border-white/[0.08] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono uppercase text-zinc-400 font-bold">Proporsi Makro Harian</span>
              <span className="font-mono text-zinc-300 tabular-nums">
                P {pPct}% · K {cPct}% · L {fPct}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-[#111113]">
              <div className="bg-[#DFFF00] h-full" style={{ width: `${pPct}%` }} />
              <div className="bg-zinc-400 h-full" style={{ width: `${cPct}%` }} />
              <div className="bg-zinc-600 h-full" style={{ width: `${fPct}%` }} />
            </div>
          </div>

          {/* Results Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#18181B] border border-[#DFFF00]/40">
              <span className="text-[10px] font-mono uppercase font-bold text-[#DFFF00] tracking-wider">
                Target Harian
              </span>
              <div className="font-metric text-3xl font-black text-white tabular-nums mt-1">
                {targetCalories.toLocaleString("id-ID")} <span className="text-xs text-zinc-400 font-mono">KKAL</span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">TDEE: {tdee} kkal</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#18181B] border border-white/[0.08]">
              <span className="text-[10px] font-mono uppercase font-bold text-zinc-400 tracking-wider">
                Protein · {pPct}%
              </span>
              <div className="font-metric text-3xl font-black text-white tabular-nums mt-1">
                {proteinGrams} <span className="text-xs text-[#DFFF00] font-mono">GR</span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">{pCal} kkal</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#18181B] border border-white/[0.08]">
              <span className="text-[10px] font-mono uppercase font-bold text-zinc-400 tracking-wider">
                Karbohidrat · {cPct}%
              </span>
              <div className="font-metric text-3xl font-black text-white tabular-nums mt-1">
                {carbsGrams} <span className="text-xs text-zinc-300 font-mono">GR</span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">{cCal} kkal</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#18181B] border border-white/[0.08]">
              <span className="text-[10px] font-mono uppercase font-bold text-zinc-400 tracking-wider">
                Lemak · {fPct}%
              </span>
              <div className="font-metric text-3xl font-black text-white tabular-nums mt-1">
                {fatGrams} <span className="text-xs text-zinc-400 font-mono">GR</span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">{fCal} kkal</span>
            </div>
          </div>
        </div>
        );
      })()}

      {/* TAB 3: SCAN KALORI & ASUPAN HARIAN */}
      {activeTab === "indo-meals" && (
        <CalorieScannerTab
          targetCalories={targetCalories}
          targetProtein={proteinGrams}
          targetCarbs={carbsGrams}
          targetFat={fatGrams}
          onEditTarget={() => setActiveTab("tdee")}
        />
      )}

      {/* TAB 4: RINGKASAN & RIWAYAT SESI LATIHAN */}
      {activeTab === "history-backup" && (() => {
        const totalCompletedSets = sessions.reduce(
          (sum, session) =>
            sum +
            session.exercises.reduce(
              (exSum, ex) => exSum + ex.sets.filter((s) => s.completed).length,
              0
            ),
          0
        );
        const totalDurationMinutes = sessions.reduce(
          (sum, session) => sum + Math.max(1, Math.round(session.durationSeconds / 60)),
          0
        );

        return (
        <div className="space-y-5 animate-in fade-in duration-150">
          {/* Workout History Summary + Direct Analytics Link */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#161619] border border-white/[0.08] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#DFFF00]/12 border border-[#DFFF00]/30 flex items-center justify-center text-[#DFFF00] shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">
                    Ringkasan Riwayat Latihan
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Seluruh sesi tersimpan otomatis di perangkatmu tanpa perlu akun.
                  </p>
                </div>
              </div>

              <Link
                href="/progress"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#DFFF00]/12 hover:bg-[#DFFF00] border border-[#DFFF00]/35 text-[#DFFF00] hover:text-black font-metric font-bold text-xs uppercase tracking-wider transition-colors shrink-0"
              >
                <span>Lihat Grafik Progres</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-[#111113] border border-white/[0.06]">
                <span className="text-[10px] font-mono uppercase text-zinc-500 block">
                  Total Sesi
                </span>
                <span className="font-metric text-xl sm:text-2xl font-black text-white tabular-nums mt-0.5 block">
                  {sessions.length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#111113] border border-white/[0.06]">
                <span className="text-[10px] font-mono uppercase text-zinc-500 block">
                  Set Tuntas
                </span>
                <span className="font-metric text-xl sm:text-2xl font-black text-[#DFFF00] tabular-nums mt-0.5 block">
                  {totalCompletedSets}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#111113] border border-white/[0.06]">
                <span className="text-[10px] font-mono uppercase text-zinc-500 block">
                  Total Waktu
                </span>
                <span className="font-metric text-xl sm:text-2xl font-black text-white tabular-nums mt-0.5 block">
                  {totalDurationMinutes} <span className="text-[11px] font-mono text-zinc-400">mnt</span>
                </span>
              </div>
            </div>
          </div>

          {statusNotice && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                statusNotice.type === "ok"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
              }`}
            >
              {statusNotice.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusNotice.text}</span>
            </div>
          )}

          {/* Sessions History List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Riwayat Sesi Latihan · {sessions.length} sesi
              </span>

              {sessions.length > 0 && (
                <div>
                  {confirmClearAll ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleClearAllSessions}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500 text-black text-xs font-bold"
                      >
                        Yakin Kosongkan
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-semibold"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="text-xs font-semibold text-rose-400 hover:text-rose-300"
                    >
                      Kosongkan Semua
                    </button>
                  )}
                </div>
              )}
            </div>

            {sessions.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#161619] border border-white/[0.06] text-center space-y-1.5">
                <Dumbbell className="w-6 h-6 text-zinc-500 mx-auto" />
                <p className="text-xs sm:text-sm font-semibold text-zinc-300">
                  Belum ada riwayat sesi latihan tersimpan
                </p>
                <p className="text-xs text-zinc-500">
                  Selesaikan satu sesi di Tracker untuk mulai mencatat riwayat latihanmu.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {sessions.slice(0, 20).map((session) => {
                  const dateLabel = new Date(session.startedAt).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                  const mins = Math.max(1, Math.round(session.durationSeconds / 60));
                  const completedSets = session.exercises.reduce(
                    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
                    0
                  );
                  const volumeText =
                    session.totalVolumeKg > 0
                      ? `${session.totalVolumeKg.toLocaleString("id-ID")} KG`
                      : session.totalReps > 0
                      ? `${session.totalReps} rep · Berat Badan`
                      : "Berat Badan";

                  return (
                    <div
                      key={session.id}
                      className="p-3.5 rounded-2xl bg-[#161619] border border-white/[0.06] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-white truncate">
                            {session.title}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[#111113] border border-white/[0.06] text-zinc-400 font-mono">
                            {dateLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-zinc-400 font-mono">
                          <span className="text-[#DFFF00] font-bold">
                            {volumeText}
                          </span>
                          <span>•</span>
                          <span>{completedSets} set</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {mins} mnt
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteSingleSession(session.id)}
                        className="p-2 rounded-xl bg-[#111113] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
                        title="Hapus sesi ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        );
      })()}
    </div>
  );
};
