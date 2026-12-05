"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  History,
  Link2,
  PieChart,
  Plus,
  Ruler,
  StickyNote,
  Trash2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import {
  getAllSessionsOffline,
  type WorkoutSessionPayload,
} from "@/lib/offline-storage";
import {
  computeConsistencyAndStreak,
  computeMonthlyReport,
  computeMuscleDistribution,
  computeYearInReview,
  getExercisePerformanceHistory,
  listLoggedExercises,
  type ConsistencyDayCell,
} from "@/lib/progress-analytics";
import {
  addBodyMeasurement,
  computeWeightDeltaKg,
  deleteBodyMeasurement,
  loadBodyMeasurements,
  type BodyMeasurementEntry,
} from "@/lib/body-measurements";

type PerfMetric = "e1rm" | "weight" | "volume" | "reps";

const METRIC_OPTIONS: Array<{ id: PerfMetric; label: string; unit: string }> = [
  { id: "e1rm", label: "Estimasi 1RM", unit: "kg" },
  { id: "weight", label: "Beban Tertinggi", unit: "kg" },
  { id: "reps", label: "Repetisi", unit: "rep" },
  { id: "volume", label: "Volume Sesi", unit: "kg" },
];

const WEEKDAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export const ProgressDashboard: React.FC = () => {
  const [sessions, setSessions] = useState<WorkoutSessionPayload[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>("");
  const [metric, setMetric] = useState<PerfMetric>("e1rm");
  const [selectedDayCell, setSelectedDayCell] = useState<ConsistencyDayCell | null>(null);

  // Bulan laporan
  const nowDate = useMemo(() => new Date(), []);
  const [reportYear, setReportYear] = useState<number>(() => nowDate.getFullYear());
  const [reportMonth, setReportMonth] = useState<number>(() => nowDate.getMonth());

  // Ukuran tubuh
  const [measurements, setMeasurements] = useState<BodyMeasurementEntry[]>([]);
  const [bmWeight, setBmWeight] = useState<string>("");
  const [bmWaist, setBmWaist] = useState<string>("");
  const [bmChest, setBmChest] = useState<string>("");
  const [bmArm, setBmArm] = useState<string>("");
  const [bmThigh, setBmThigh] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    setMeasurements(loadBodyMeasurements());
    getAllSessionsOffline()
      .catch(() => [] as WorkoutSessionPayload[])
      .then((loaded) => {
        if (cancelled) return;
        setSessions(loaded);
        const logged = listLoggedExercises(loaded);
        if (logged.length > 0) {
          const first = logged[0];
          setSelectedExerciseId(first.id);
          const firstSeries = getExercisePerformanceHistory(first.id, loaded);
          if (firstSeries.isBodyweightDominant) {
            setMetric("reps");
          }
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const consistency = useMemo(
    () => computeConsistencyAndStreak(sessions),
    [sessions]
  );

  const loggedExercises = useMemo(
    () => listLoggedExercises(sessions),
    [sessions]
  );

  const activeExerciseId =
    selectedExerciseId || loggedExercises[0]?.id || "";

  const perfSeries = useMemo(() => {
    if (!activeExerciseId) return null;
    return getExercisePerformanceHistory(activeExerciseId, sessions);
  }, [activeExerciseId, sessions]);

  const monthlyReport = useMemo(
    () => computeMonthlyReport(sessions, reportYear, reportMonth),
    [sessions, reportYear, reportMonth]
  );

  const muscleDistribution = useMemo(
    () => computeMuscleDistribution(sessions),
    [sessions]
  );

  const yearReview = useMemo(
    () => computeYearInReview(sessions, nowDate.getFullYear()),
    [sessions, nowDate]
  );

  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort((a, b) => (b.endedAt || b.startedAt || 0) - (a.endedAt || a.startedAt || 0))
        .slice(0, 5),
    [sessions]
  );

  const weightDelta = useMemo(
    () => computeWeightDeltaKg(measurements),
    [measurements]
  );

  const weightSparklinePoints = useMemo(() => {
    return measurements
      .filter((m) => typeof m.weightKg === "number" && m.weightKg > 0)
      .sort((a, b) => a.dateMs - b.dateMs)
      .slice(-10)
      .map((m) => ({
        label: new Date(m.dateMs).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
        }),
        value: m.weightKg ?? 0,
      }));
  }, [measurements]);

  const handleSelectExercise = (nextId: string) => {
    setSelectedExerciseId(nextId);
    const series = getExercisePerformanceHistory(nextId, sessions);
    if (series.isBodyweightDominant) {
      setMetric("reps");
    } else if (metric === "reps") {
      setMetric("e1rm");
    }
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(reportYear, reportMonth + delta, 1);
    setReportYear(d.getFullYear());
    setReportMonth(d.getMonth());
  };

  const handleSaveMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    const parseNum = (v: string) => {
      const n = Number(v.trim().replace(",", "."));
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    const weightKg = parseNum(bmWeight);
    const waistCm = parseNum(bmWaist);
    const chestCm = parseNum(bmChest);
    const armCm = parseNum(bmArm);
    const thighCm = parseNum(bmThigh);

    if (!weightKg && !waistCm && !chestCm && !armCm && !thighCm) {
      toast.error("Isi minimal satu ukuran tubuh terlebih dahulu.");
      return;
    }

    const updated = addBodyMeasurement({
      weightKg,
      waistCm,
      chestCm,
      armCm,
      thighCm,
    });
    setMeasurements(updated);
    setBmWeight("");
    setBmWaist("");
    setBmChest("");
    setBmArm("");
    setBmThigh("");
    toast.success("Catatan ukuran tubuh tersimpan.");
  };

  const handleDeleteMeasurement = (id: string) => {
    setMeasurements(deleteBodyMeasurement(id));
  };

  const chartPoints = useMemo(() => {
    if (!perfSeries || perfSeries.points.length === 0) return [];
    return perfSeries.points.slice(-12).map((pt) => ({
      label: pt.dateLabel,
      value:
        metric === "e1rm"
          ? pt.bestE1RM
          : metric === "weight"
          ? pt.bestWeightKg
          : metric === "reps"
          ? pt.bestReps
          : pt.sessionVolumeKg,
    }));
  }, [perfSeries, metric]);

  const activeMetricMeta =
    METRIC_OPTIONS.find((m) => m.id === metric) ?? METRIC_OPTIONS[0];

  if (isLoading) {
    return (
      <div className="max-w-xl mx-auto bg-[#111113] border border-white/[0.08] rounded-2xl p-6 text-center text-sm text-zinc-400">
        Memuat analitik progres latihan...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Baris KPI Utama */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-metric uppercase tracking-wider text-zinc-400">
            <Flame className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>Streak Mingguan</span>
          </div>
          <div className="font-metric text-3xl font-black text-white tabular-nums">
            {consistency.currentWeekStreak}{" "}
            <span className="text-sm font-bold text-[#DFFF00]">Minggu</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            Rekor terpanjang: {consistency.longestWeekStreak} minggu
          </p>
        </div>

        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-metric uppercase tracking-wider text-zinc-400">
            <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sesi Bulan Ini</span>
          </div>
          <div className="font-metric text-3xl font-black text-white tabular-nums">
            {monthlyReport.sessionsCount}{" "}
            <span className="text-sm font-bold text-zinc-400">Sesi</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            {monthlyReport.isCurrentOngoingMonth
              ? `Bulan lalu penuh: ${monthlyReport.prevMonthSessionsCount} sesi`
              : monthlyReport.sessionsDelta >= 0
              ? `+${monthlyReport.sessionsDelta} dibanding bulan lalu`
              : `${monthlyReport.sessionsDelta} dibanding bulan lalu`}
          </p>
        </div>

        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-metric uppercase tracking-wider text-zinc-400">
            <TrendingUp className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>Volume Bulan Ini</span>
          </div>
          <div className="font-metric text-2xl sm:text-3xl font-black text-white tabular-nums truncate">
            {monthlyReport.totalVolumeKg.toLocaleString("id-ID")}{" "}
            <span className="text-sm font-bold text-[#DFFF00]">kg</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            {monthlyReport.isCurrentOngoingMonth
              ? `Bulan lalu penuh: ${monthlyReport.prevMonthVolumeKg.toLocaleString("id-ID")} kg`
              : monthlyReport.volumeDeltaPct !== null
              ? `${monthlyReport.volumeDeltaPct >= 0 ? "+" : ""}${monthlyReport.volumeDeltaPct}% dari bulan lalu`
              : `${monthlyReport.totalDurationMinutes} menit total latihan`}
          </p>
        </div>

        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-metric uppercase tracking-wider text-zinc-400">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Total Set Tuntas</span>
          </div>
          <div className="font-metric text-3xl font-black text-white tabular-nums">
            {consistency.totalSets}{" "}
            <span className="text-sm font-bold text-zinc-400">Set</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            {consistency.totalSessions} sesi tercatat · {monthlyReport.prsBroken} PR bulan ini
          </p>
        </div>
      </section>

      {/* Grid Utama 2 Kolom Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        {/* Kolom Kiri: Grafik Performa, Laporan Bulanan, Distribusi Otot & Riwayat Sesi */}
        <div className="min-w-0 space-y-6">
          {/* Grafik Performa Gerakan & Estimasi 1RM / Repetisi */}
          <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-800 pb-3">
              <div className="space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-[#DFFF00]">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Tren Performa Gerakan</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white">
                  {perfSeries?.isBodyweightDominant
                    ? "Progres Repetisi Berat Badan"
                    : "Progres Beban & Estimasi 1RM"}
                </h2>
              </div>

              {loggedExercises.length > 0 && (
                <select
                  aria-label="Pilih gerakan untuk melihat grafik progres"
                  value={activeExerciseId}
                  onChange={(e) => handleSelectExercise(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs font-semibold text-white min-h-[40px] max-w-full sm:max-w-[260px]"
                >
                  {loggedExercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} · {ex.sessionCount} sesi
                    </option>
                  ))}
                </select>
              )}
            </div>

            {loggedExercises.length === 0 || !perfSeries || chartPoints.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-11 h-11 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-200">
                    Belum ada riwayat performa gerakan
                  </p>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    Selesaikan minimal satu sesi di tracker agar grafik estimasi 1RM dan tren repetisi langsung terbentuk.
                  </p>
                </div>
                <Link
                  href="/tracker"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-black text-xs font-metric font-extrabold uppercase tracking-wider"
                >
                  Mulai Latihan Sekarang
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex flex-wrap items-center p-0.5 rounded-xl bg-zinc-950 border border-zinc-800">
                    {METRIC_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMetric(opt.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-metric font-bold uppercase tracking-wider transition-colors ${
                          metric === opt.id
                            ? "bg-[#DFFF00] text-black"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {perfSeries.isBodyweightDominant ? (
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono">
                        Rekor Reps:{" "}
                        <strong className="text-[#DFFF00]">
                          {perfSeries.allTimeBestReps} rep
                        </strong>
                      </span>
                    ) : (
                      <>
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono">
                          Rekor 1RM:{" "}
                          <strong className="text-[#DFFF00]">
                            {perfSeries.allTimeBestE1RM} kg
                          </strong>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono">
                          Beban Maks:{" "}
                          <strong className="text-white">
                            {perfSeries.allTimeBestWeightKg} kg
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* SVG Line Chart */}
                {(() => {
                  const W = 560;
                  const H = 190;
                  const padX = 28;
                  const padY = 20;
                  const vals = chartPoints.map((p) => p.value);
                  const maxV = Math.max(...vals, 1);
                  const minV = Math.min(...vals, 0);
                  const span = Math.max(maxV - minV, 1);

                  const coords = chartPoints.map((pt, idx) => {
                    const x =
                      chartPoints.length === 1
                        ? W / 2
                        : padX + (idx / (chartPoints.length - 1)) * (W - padX * 2);
                    const y = H - padY - ((pt.value - minV) / span) * (H - padY * 2);
                    return { ...pt, x, y };
                  });

                  const polyline = coords.map((c) => `${c.x},${c.y}`).join(" ");
                  const areaPath =
                    coords.length > 1
                      ? `M ${coords[0].x} ${H - padY} L ${coords
                          .map((c) => `${c.x} ${c.y}`)
                          .join(" L ")} L ${coords[coords.length - 1].x} ${H - padY} Z`
                      : "";

                  return (
                    <div className="rounded-2xl bg-[#0A0B0E] border border-zinc-800/80 p-3 space-y-2">
                      <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="w-full h-44 overflow-visible"
                        role="img"
                        aria-label={`Grafik ${activeMetricMeta.label}`}
                      >
                        <defs>
                          <linearGradient id="lockinVoltArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#DFFF00" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#DFFF00" stopOpacity="0" />
                          </linearGradient>
                        </defs>

                        {[0, 0.5, 1].map((ratio) => {
                          const y = padY + ratio * (H - padY * 2);
                          return (
                            <line
                              key={ratio}
                              x1={padX}
                              x2={W - padX}
                              y1={y}
                              y2={y}
                              stroke="rgba(255,255,255,0.06)"
                              strokeDasharray="4 4"
                            />
                          );
                        })}

                        {areaPath && <path d={areaPath} fill="url(#lockinVoltArea)" />}
                        {coords.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="#DFFF00"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={polyline}
                          />
                        )}

                        {coords.map((c, idx) => (
                          <g key={`${c.label}-${idx}`}>
                            <circle
                              cx={c.x}
                              cy={c.y}
                              r="4.5"
                              fill="#09090B"
                              stroke="#DFFF00"
                              strokeWidth="2.5"
                            />
                            <text
                              x={c.x}
                              y={c.y - 10}
                              textAnchor="middle"
                              fill="#E4E4E7"
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              {c.value}
                            </text>
                          </g>
                        ))}
                      </svg>

                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 px-2">
                        <span>{chartPoints[0]?.label}</span>
                        <span>
                          Satuan: {activeMetricMeta.unit} · {chartPoints.length} sesi terakhir
                        </span>
                        <span>{chartPoints[chartPoints.length - 1]?.label}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </section>

          {/* Laporan Bulanan Otomatis */}
          <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
              <div className="space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-emerald-400">
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Laporan Bulanan</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white capitalize">
                  {monthlyReport.monthLabel}
                </h2>
              </div>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                <div className="text-[10px] text-zinc-400">Total Sesi</div>
                <div className="font-metric text-xl font-black text-white">
                  {monthlyReport.sessionsCount}
                </div>
              </div>
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                <div className="text-[10px] text-zinc-400">Total Set</div>
                <div className="font-metric text-xl font-black text-white">
                  {monthlyReport.totalSets}
                </div>
              </div>
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                <div className="text-[10px] text-zinc-400">Durasi Total</div>
                <div className="font-metric text-xl font-black text-white">
                  {monthlyReport.totalDurationMinutes} mnt
                </div>
              </div>
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                <div className="text-[10px] text-zinc-400">Rekor Pecah</div>
                <div className="font-metric text-xl font-black text-[#DFFF00]">
                  {monthlyReport.prsBroken} PR
                </div>
              </div>
            </div>

            {monthlyReport.topMuscles.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-300">
                  Otot Paling Banyak Dilatih Bulan Ini
                </p>
                <ul className="space-y-2">
                  {monthlyReport.topMuscles.map((m) => {
                    const maxSets = monthlyReport.topMuscles[0]?.sets || 1;
                    const pct = Math.min(100, Math.round((m.sets / maxSets) * 100));
                    return (
                      <li key={m.muscle} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-zinc-200">{m.label}</span>
                          <span className="font-mono text-zinc-400">{m.sets} set</span>
                        </div>
                        <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                Belum ada sesi tercatat pada bulan ini.
              </p>
            )}
          </section>

          {/* Distribusi Otot & Ringkasan Tahunan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-[#DFFF00]">
                    <PieChart className="w-3.5 h-3.5" />
                    <span>Distribusi Otot</span>
                  </div>
                  <h3 className="text-base font-bold text-white">Porsi Latihan Keseluruhan</h3>
                </div>
                <span className="text-xs font-mono text-zinc-400">
                  {muscleDistribution.totalSets} set
                </span>
              </div>

              {muscleDistribution.items.length > 0 ? (
                <ul className="space-y-2.5">
                  {muscleDistribution.items.map((item) => (
                    <li key={item.muscle} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">{item.label}</span>
                        <span className="font-mono text-zinc-400">
                          {item.pct}% · {item.sets} set
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#DFFF00]"
                          style={{ width: `${Math.max(4, item.pct)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500">
                  Belum ada data distribusi otot.
                </p>
              )}
            </section>

            <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-amber-400">
                    <Award className="w-3.5 h-3.5" />
                    <span>Ringkasan Tahunan</span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    Kilas Balik {yearReview.year}
                  </h3>
                </div>
                <Trophy className="w-5 h-5 text-[#DFFF00] shrink-0" />
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                  <div className="text-[10px] text-zinc-400">Total Tonase</div>
                  <div className="font-metric text-xl font-black text-[#DFFF00]">
                    {yearReview.totalTons.toLocaleString("id-ID")} Ton
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                  <div className="text-[10px] text-zinc-400">Total Sesi</div>
                  <div className="font-metric text-xl font-black text-white">
                    {yearReview.totalSessions} Sesi
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                  <div className="text-[10px] text-zinc-400">Jam Latihan</div>
                  <div className="font-metric text-xl font-black text-white">
                    {yearReview.totalDurationHours} Jam
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                  <div className="text-[10px] text-zinc-400">Total PR</div>
                  <div className="font-metric text-xl font-black text-emerald-300">
                    {yearReview.totalPRs} PR
                  </div>
                </div>
              </div>

              {yearReview.favoriteExerciseName && (
                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3 text-xs space-y-0.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Gerakan Terfavorit
                  </div>
                  <div className="font-bold text-white truncate">
                    {yearReview.favoriteExerciseName}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Dilatih dalam {yearReview.favoriteExerciseCount} sesi tahun ini
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Riwayat Sesi Terbaru */}
          <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div className="space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-zinc-400">
                  <History className="w-3.5 h-3.5 text-[#DFFF00]" />
                  <span>Log Terakhir</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Riwayat Sesi Terbaru
                </h2>
              </div>
              <span className="text-xs font-mono text-zinc-500">
                5 sesi terakhir
              </span>
            </div>

            {recentSessions.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Belum ada riwayat sesi tersimpan.
              </p>
            ) : (
              <ul className="space-y-3">
                {recentSessions.map((sess) => {
                  const ts = sess.endedAt || sess.startedAt || 0;
                  const dateLabel = new Date(ts).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                  const mins = Math.max(1, Math.round((sess.durationSeconds || 0) / 60));
                  const notedExercises = (sess.exercises ?? []).filter(
                    (e) => Boolean(e.note) || Boolean(e.supersetGroup)
                  );
                  return (
                    <li
                      key={sess.id}
                      className="rounded-xl bg-zinc-950/70 border border-zinc-800/80 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{sess.title}</div>
                          <div className="text-[11px] font-mono text-zinc-400">
                            {dateLabel} · {sess.exercises?.length ?? 0} gerakan
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                          <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-zinc-500" />
                            {mins} mnt
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-white">
                            {(sess.totalVolumeKg || 0).toLocaleString("id-ID")} kg
                          </span>
                          {sess.prsBroken > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-[#DFFF00]/15 border border-[#DFFF00]/50 text-[#DFFF00] font-bold">
                              {sess.prsBroken} PR
                            </span>
                          )}
                        </div>
                      </div>

                      {notedExercises.length > 0 && (
                        <div className="pt-1.5 border-t border-zinc-800/80 space-y-1">
                          {notedExercises.slice(0, 3).map((ex) => (
                            <div
                              key={ex.id}
                              className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400"
                            >
                              {ex.supersetGroup && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#DFFF00]/10 border border-[#DFFF00]/35 text-[#DFFF00] font-mono text-[10px]">
                                  <Link2 className="w-2.5 h-2.5" />
                                  Superset {ex.supersetGroup}
                                </span>
                              )}
                              <span className="font-semibold text-zinc-300">{ex.name}</span>
                              {ex.note && (
                                <span className="inline-flex items-center gap-1 text-zinc-400">
                                  <StickyNote className="w-3 h-3 text-zinc-500" />
                                  {ex.note}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Kolom Kanan Sticky: Kalender Konsistensi 4 Minggu & Ukuran Tubuh */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          {/* Kalender Konsistensi 4 Minggu Rata Senin–Minggu */}
          <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Konsistensi 4 Minggu</h3>
                <p className="text-xs text-zinc-400">
                  {consistency.sessionsLast28} sesi tuntas · ketuk tanggal aktif untuk detail
                </p>
              </div>
              <Flame className="w-5 h-5 text-[#DFFF00] shrink-0" />
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-mono uppercase text-zinc-500">
              {WEEKDAY_HEADERS.map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {consistency.activeDaysLast28.map((cell) => {
                const isSelected = selectedDayCell?.dateKey === cell.dateKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() =>
                      setSelectedDayCell(isSelected ? null : cell)
                    }
                    title={`${cell.dateLabel} · ${cell.count} sesi`}
                    className={`aspect-square rounded-lg flex items-center justify-center text-[11px] font-mono font-bold border transition-all ${
                      cell.count > 0
                        ? isSelected
                          ? "bg-[#DFFF00] text-black border-white ring-2 ring-[#DFFF00]/60"
                          : "bg-[#DFFF00] text-black border-[#DFFF00] hover:brightness-110"
                        : cell.isToday
                        ? "bg-zinc-900 text-white border-zinc-500"
                        : cell.isFuture
                        ? "bg-zinc-950/30 text-zinc-700 border-zinc-900 cursor-default"
                        : "bg-zinc-950/80 text-zinc-500 border-zinc-800/80 hover:border-zinc-700"
                    }`}
                  >
                    {cell.dayNumber}
                  </button>
                );
              })}
            </div>

            {selectedDayCell && (
              <div className="rounded-xl bg-zinc-950/90 border border-zinc-800 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{selectedDayCell.dateLabel}</span>
                  <span className="font-mono text-[#DFFF00]">
                    {selectedDayCell.count > 0
                      ? `${selectedDayCell.count} sesi · ${selectedDayCell.totalVolumeKg.toLocaleString("id-ID")} kg`
                      : "Hari istirahat"}
                  </span>
                </div>
                {selectedDayCell.sessionTitles.length > 0 && (
                  <p className="text-[11px] text-zinc-400 truncate">
                    {selectedDayCell.sessionTitles.join(" · ")}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-1">
              <span>Senin–Minggu</span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-zinc-900 border border-zinc-700" />
                  Istirahat
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#DFFF00]" />
                  Latihan
                </span>
              </div>
            </div>
          </section>

          {/* Catatan Ukuran Tubuh + Mini Grafik Tren Berat */}
          <section className="bg-[#111113] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Ukuran Tubuh</h3>
                <p className="text-xs text-zinc-400">
                  {weightDelta !== null
                    ? `Perubahan berat terakhir: ${weightDelta >= 0 ? "+" : ""}${weightDelta} kg`
                    : "Catat berat badan dan lingkar tubuh secara berkala"}
                </p>
              </div>
              <Ruler className="w-5 h-5 text-emerald-400 shrink-0" />
            </div>

            {weightSparklinePoints.length >= 2 && (() => {
              const W = 280;
              const H = 64;
              const pad = 10;
              const vals = weightSparklinePoints.map((p) => p.value);
              const maxV = Math.max(...vals);
              const minV = Math.min(...vals);
              const span = Math.max(maxV - minV, 0.5);
              const pts = weightSparklinePoints.map((p, i) => ({
                x: pad + (i / (weightSparklinePoints.length - 1)) * (W - pad * 2),
                y: H - pad - ((p.value - minV) / span) * (H - pad * 2),
              }));
              return (
                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                    <span>Tren Berat Badan</span>
                    <span className="text-emerald-300">
                      {vals[vals.length - 1]} kg
                    </span>
                  </div>
                  <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-14 overflow-visible">
                    <polyline
                      fill="none"
                      stroke="#34D399"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
                    />
                    {pts.map((p, idx) => (
                      <circle
                        key={idx}
                        cx={p.x}
                        cy={p.y}
                        r="3"
                        fill="#09090B"
                        stroke="#34D399"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>
                </div>
              );
            })()}

            <form onSubmit={handleSaveMeasurement} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={bmWeight}
                  onChange={(e) => setBmWeight(e.target.value)}
                  placeholder="Berat kg"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={bmWaist}
                  onChange={(e) => setBmWaist(e.target.value)}
                  placeholder="Pinggang cm"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={bmChest}
                  onChange={(e) => setBmChest(e.target.value)}
                  placeholder="Dada cm"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={bmArm}
                  onChange={(e) => setBmArm(e.target.value)}
                  placeholder="Lengan cm"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
                />
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={bmThigh}
                onChange={(e) => setBmThigh(e.target.value)}
                placeholder="Paha cm"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white placeholder:text-zinc-500"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-black font-metric font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Simpan Pengukuran</span>
              </button>
            </form>

            {measurements.length > 0 && (
              <ul className="space-y-2 max-h-56 overflow-y-auto pr-1 pt-1">
                {measurements.slice(0, 8).map((entry) => {
                  const dateLabel = new Date(entry.dateMs).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                  const parts = [
                    entry.weightKg ? `Berat ${entry.weightKg} kg` : null,
                    entry.waistCm ? `Pinggang ${entry.waistCm} cm` : null,
                    entry.chestCm ? `Dada ${entry.chestCm} cm` : null,
                    entry.armCm ? `Lengan ${entry.armCm} cm` : null,
                    entry.thighCm ? `Paha ${entry.thighCm} cm` : null,
                  ].filter(Boolean);

                  return (
                    <li
                      key={entry.id}
                      className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-3 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[10px] font-mono text-zinc-500">
                          {dateLabel}
                        </div>
                        <p className="text-zinc-200 leading-snug">
                          {parts.join(" · ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMeasurement(entry.id)}
                        aria-label="Hapus catatan ukuran tubuh"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
