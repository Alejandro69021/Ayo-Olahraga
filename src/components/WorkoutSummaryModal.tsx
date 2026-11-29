"use client";

import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Dumbbell,
  Flame,
  LayoutGrid,
  Layers,
  Share2,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { WorkoutSessionPayload } from "@/lib/offline-storage";

interface WorkoutSummaryModalProps {
  session: WorkoutSessionPayload | null;
  onClose: () => void;
  programHref?: string | null;
  programSessionLabel?: string | null;
  onGoToProgram?: () => void;
}

type StoryTheme = "transparent" | "dark" | "volt";

const STORY_THEMES: { id: StoryTheme; label: string; hint: string }[] = [
  { id: "transparent", label: "Stiker Strava", hint: "PNG Transparan untuk tempel di foto selfie IG Story" },
  { id: "dark", label: "Dark Topo", hint: "Poster gelap kontur atletis 9:16" },
  { id: "volt", label: "Volt Poster", hint: "Poster solid #DFFF00 kontras tinggi" },
];

export const WorkoutSummaryModal: React.FC<WorkoutSummaryModalProps> = ({
  session,
  onClose,
  programHref,
  programSessionLabel,
  onGoToProgram,
}) => {
  const [storyTheme, setStoryTheme] = useState<StoryTheme>("transparent");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  React.useEffect(() => {
    if (session) {
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [session]);

  if (!session) return null;

  const minutes = Math.floor(session.durationSeconds / 60);
  const seconds = session.durationSeconds % 60;
  const durationFormatted = `${minutes}m ${String(seconds).padStart(2, "0")}s`;

  const totalCompletedSets = session.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );

  const isPureBodyweight = session.totalVolumeKg === 0;
  const setsWithForm = session.exercises.flatMap((ex) =>
    ex.sets.filter((s) => s.formSummary && typeof s.formSummary.avgScore === "number")
  );
  const avgFormScore =
    setsWithForm.length > 0
      ? Math.round(
          setsWithForm.reduce((sum, s) => sum + (s.formSummary?.avgScore || 0), 0) /
            setsWithForm.length
        )
      : null;

  const dateLabel = new Date(session.endedAt || Date.now()).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const renderStoryCanvas = (theme: StoryTheme): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;

    const isTransparent = theme === "transparent";
    const isVolt = theme === "volt";

    if (isTransparent) {
      ctx.clearRect(0, 0, 1080, 1920);
    } else if (isVolt) {
      ctx.fillStyle = "#DFFF00";
      ctx.fillRect(0, 0, 1080, 1920);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, 1920);
      grad.addColorStop(0, "#121418");
      grad.addColorStop(0.55, "#080808");
      grad.addColorStop(1, "#050506");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Subtle Strava-style topographic contour lines
      ctx.strokeStyle = "rgba(223, 255, 0, 0.08)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        const baseY = 240 + i * 175;
        ctx.moveTo(0, baseY);
        ctx.bezierCurveTo(320, baseY - 90, 740, baseY + 110, 1080, baseY - 35);
        ctx.stroke();
      }
    }

    const primaryText = isVolt ? "#080808" : "#FFFFFF";
    const accentText = isVolt ? "#080808" : "#DFFF00";
    const mutedText = isVolt ? "rgba(8,8,8,0.65)" : "rgba(255,255,255,0.68)";
    const dividerColor = isVolt ? "rgba(8,8,8,0.18)" : "rgba(255,255,255,0.18)";

    // Shadow for crisp legibility on transparent sticker over bright selfies
    if (isTransparent) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
    }

    // Top Brand Header (Strava style)
    ctx.fillStyle = accentText;
    ctx.font = "800 40px 'Barlow Condensed', Impact, sans-serif";
    ctx.fillText("AYO-OLAHRAGA", 86, 150);

    ctx.fillStyle = mutedText;
    ctx.font = "600 28px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(dateLabel.toUpperCase(), 994, 150);
    ctx.textAlign = "left";

    // Session Title
    ctx.fillStyle = primaryText;
    ctx.font = "800 66px 'Barlow Condensed', Impact, sans-serif";
    const title = (programSessionLabel || session.title || "SESI LATIHAN").toUpperCase().slice(0, 28);
    ctx.fillText(title, 86, 240);

    // Horizontal Accent Bar
    ctx.fillStyle = accentText;
    ctx.fillRect(86, 275, 130, 8);

    // Strava-style Massive Vertical Metrics
    const drawMetric = (label: string, value: string, unit: string, y: number) => {
      ctx.fillStyle = mutedText;
      ctx.font = "700 30px 'JetBrains Mono', monospace";
      ctx.fillText(label, 86, y);

      ctx.fillStyle = primaryText;
      ctx.font = "800 132px 'Barlow Condensed', Impact, sans-serif";
      ctx.fillText(value, 86, y + 122);

      const valWidth = ctx.measureText(value).width;
      ctx.fillStyle = accentText;
      ctx.font = "800 52px 'Barlow Condensed', Impact, sans-serif";
      ctx.fillText(unit, 86 + valWidth + 18, y + 122);
    };

    if (isPureBodyweight) {
      drawMetric("TOTAL REPETISI / DETIK", session.totalReps.toLocaleString("id-ID"), "REPS", 410);
    } else {
      drawMetric("TOTAL VOLUME ANGKATAN", session.totalVolumeKg.toLocaleString("id-ID"), "KG", 410);
    }

    drawMetric("DURASI LATIHAN", durationFormatted, "", 670);
    drawMetric("SET SELESAI", String(totalCompletedSets), `SETS · ${session.exercises.length} GERAKAN`, 930);

    if (avgFormScore !== null) {
      drawMetric("AI FORM SCORE", `${avgFormScore}`, "/ 100", 1170);
    }

    // Divider before exercise highlights
    const listStartY = avgFormScore !== null ? 1360 : 1220;
    ctx.fillStyle = dividerColor;
    ctx.fillRect(86, listStartY, 908, 3);

    ctx.fillStyle = mutedText;
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.fillText("RINGKASAN GERAKAN", 86, listStartY + 54);

    const topExercises = session.exercises.slice(0, 5);
    topExercises.forEach((ex, idx) => {
      const y = listStartY + 118 + idx * 66;
      const doneSets = ex.sets.filter((s) => s.completed).length;
      ctx.fillStyle = primaryText;
      ctx.font = "700 36px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(ex.name.slice(0, 30), 86, y);

      ctx.fillStyle = accentText;
      ctx.font = "700 32px 'JetBrains Mono', monospace";
      ctx.textAlign = "right";
      ctx.fillText(`${doneSets} SET`, 994, y);
      ctx.textAlign = "left";
    });

    // Bottom Watermark
    ctx.fillStyle = mutedText;
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.fillText("AYO-OLAHRAGA.PWA · OFFLINE FITNESS TRACKER", 86, 1840);

    return canvas;
  };

  const generatePngBlob = (theme: StoryTheme): Promise<Blob | null> => {
    const canvas = renderStoryCanvas(theme);
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadStory = async () => {
    setIsExporting(true);
    try {
      const blob = await generatePngBlob(storyTheme);
      if (!blob) return;
      const suffix = storyTheme === "transparent" ? "stiker-transparan" : storyTheme;
      triggerDownload(blob, `ayo-olahraga-story-${suffix}.png`);
      setStatusMessage("PNG 1080×1920 berhasil diunduh! Siap tempel ke IG Story.");
      setTimeout(() => setStatusMessage(null), 3200);
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareStory = async () => {
    setIsExporting(true);
    try {
      const blob = await generatePngBlob(storyTheme);
      const shareText = `SESI SELESAI · AYO-OLAHRAGA\n${
        isPureBodyweight
          ? `Total Rep/Detik: ${session.totalReps}`
          : `Total Volume: ${session.totalVolumeKg.toLocaleString("id-ID")} KG`
      }\nDurasi: ${durationFormatted} · ${totalCompletedSets} Set (${session.exercises.length} Gerakan)`;

      if (blob && typeof navigator !== "undefined" && navigator.share) {
        const file = new File([blob], `ayo-olahraga-story-${storyTheme}.png`, { type: "image/png" });
        const canShareFile =
          typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

        if (canShareFile) {
          try {
            await navigator.share({
              title: "Ayo-Olahraga IG Story",
              text: shareText,
              files: [file],
            });
            return;
          } catch {
            // User dismissed share sheet
            return;
          }
        }
      }

      // Fallback on desktop: download the crisp Strava-style PNG directly
      if (blob) {
        const suffix = storyTheme === "transparent" ? "stiker-transparan" : storyTheme;
        triggerDownload(blob, `ayo-olahraga-story-${suffix}.png`);
        setStatusMessage("Gambar IG Story (PNG) diunduh—langsung unggah ke Instagram Story!");
        setTimeout(() => setStatusMessage(null), 3200);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const previewBgClass =
    storyTheme === "transparent"
      ? "bg-[repeating-conic-gradient(#1a1b20_0%_25%,#111216_0%_50%)] bg-[length:18px_18px]"
      : storyTheme === "volt"
      ? "bg-[#DFFF00] text-black"
      : "bg-gradient-to-b from-[#14161B] via-[#090A0D] to-[#050506] text-white";

  const isVoltPreview = storyTheme === "volt";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/95 backdrop-blur-xl overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-[#0A0A0A] border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] my-auto animate-in slide-in-from-bottom-6 duration-300">
        <button
          onClick={onClose}
          aria-label="Tutup Ringkasan"
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-black/60 text-zinc-300 hover:text-white border border-zinc-700/80 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Theme Switcher Header */}
        <div className="px-4 pt-4 pb-3 bg-[#0D0E12] border-b border-zinc-800/80 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#DFFF00]">
            <Trophy className="w-4 h-4" />
            <span>RINGKASAN ALA STRAVA · IG STORY 9:16</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {STORY_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStoryTheme(t.id)}
                className={`py-2 px-2 rounded-xl text-[11px] font-metric font-bold uppercase tracking-wide border transition-colors ${
                  storyTheme === t.id
                    ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                    : "bg-[#14151A] text-zinc-300 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-zinc-400">
            {STORY_THEMES.find((t) => t.id === storyTheme)?.hint}
          </p>
        </div>

        {/* Strava-Style Live Preview Card */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1 bg-[#080808]">
          <div
            className={`rounded-2xl p-5 border ${
              isVoltPreview ? "border-black/15" : "border-zinc-800"
            } ${previewBgClass} space-y-5 relative overflow-hidden`}
          >
            {/* Top Brand Row */}
            <div className="flex items-center justify-between text-[11px] font-mono font-bold">
              <span className={isVoltPreview ? "text-black" : "text-[#DFFF00]"}>AYO-OLAHRAGA</span>
              <span className={isVoltPreview ? "text-black/65" : "text-zinc-400"}>
                {dateLabel.toUpperCase()}
              </span>
            </div>

            <div>
              <h2
                className={`font-metric text-2xl sm:text-3xl font-black uppercase leading-none ${
                  isVoltPreview ? "text-black" : "text-white"
                }`}
              >
                {programSessionLabel || session.title || "SESI LATIHAN SELESAI"}
              </h2>
              <div className={`w-12 h-1 mt-2 ${isVoltPreview ? "bg-black" : "bg-[#DFFF00]"}`} />
            </div>

            {/* Strava-style Stacked Big Stats */}
            <div className="space-y-3.5">
              <div>
                <div
                  className={`text-[10px] font-mono font-bold uppercase flex items-center gap-1.5 ${
                    isVoltPreview ? "text-black/65" : "text-zinc-400"
                  }`}
                >
                  <Dumbbell className="w-3 h-3" />
                  <span>{isPureBodyweight ? "TOTAL REPS / DETIK" : "TOTAL VOLUME ANGKATAN"}</span>
                </div>
                <div
                  className={`font-metric text-5xl font-black leading-none tabular-nums mt-0.5 ${
                    isVoltPreview ? "text-black" : "text-white"
                  }`}
                >
                  {isPureBodyweight
                    ? session.totalReps.toLocaleString("id-ID")
                    : session.totalVolumeKg.toLocaleString("id-ID")}{" "}
                  <span className={`text-xl ${isVoltPreview ? "text-black/75" : "text-[#DFFF00]"}`}>
                    {isPureBodyweight ? "REPS" : "KG"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div
                    className={`text-[10px] font-mono font-bold uppercase flex items-center gap-1 ${
                      isVoltPreview ? "text-black/65" : "text-zinc-400"
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>DURASI</span>
                  </div>
                  <div
                    className={`font-metric text-3xl font-black tabular-nums leading-tight ${
                      isVoltPreview ? "text-black" : "text-white"
                    }`}
                  >
                    {durationFormatted}
                  </div>
                </div>

                <div>
                  <div
                    className={`text-[10px] font-mono font-bold uppercase flex items-center gap-1 ${
                      isVoltPreview ? "text-black/65" : "text-zinc-400"
                    }`}
                  >
                    <Layers className="w-3 h-3" />
                    <span>SET SELESAI</span>
                  </div>
                  <div
                    className={`font-metric text-3xl font-black tabular-nums leading-tight ${
                      isVoltPreview ? "text-black" : "text-white"
                    }`}
                  >
                    {totalCompletedSets}{" "}
                    <span className={`text-sm ${isVoltPreview ? "text-black/70" : "text-[#DFFF00]"}`}>
                      SETS
                    </span>
                  </div>
                </div>
              </div>

              {avgFormScore !== null && (
                <div
                  className={`px-3 py-2 rounded-xl text-xs font-mono font-bold flex items-center justify-between ${
                    isVoltPreview
                      ? "bg-black/10 text-black"
                      : "bg-black/45 border border-zinc-800 text-zinc-200"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI FORM SCORE</span>
                  </span>
                  <span className={isVoltPreview ? "text-black" : "text-[#DFFF00]"}>
                    {avgFormScore}/100
                  </span>
                </div>
              )}
            </div>

            {/* Exercise Summary */}
            <div
              className={`pt-3 border-t space-y-1.5 ${
                isVoltPreview ? "border-black/15" : "border-white/15"
              }`}
            >
              {session.exercises.slice(0, 5).map((ex, i) => (
                <div key={i} className="flex items-center justify-between text-xs gap-2">
                  <span
                    className={`flex items-center gap-1.5 truncate font-semibold ${
                      isVoltPreview ? "text-black" : "text-zinc-100"
                    }`}
                  >
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isVoltPreview ? "text-black" : "text-[#DFFF00]"
                      }`}
                    />
                    <span className="truncate">{ex.name}</span>
                  </span>
                  <span
                    className={`font-mono text-[11px] font-bold shrink-0 ${
                      isVoltPreview ? "text-black/80" : "text-[#DFFF00]"
                    }`}
                  >
                    {ex.sets.filter((s) => s.completed).length} SET
                  </span>
                </div>
              ))}
            </div>

            <div
              className={`text-[10px] font-mono uppercase tracking-widest flex items-center justify-between pt-1 ${
                isVoltPreview ? "text-black/60" : "text-zinc-500"
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <Flame className="w-3 h-3" /> AYO-OLAHRAGA
              </span>
              <span>OFFLINE PWA</span>
            </div>
          </div>

          {statusMessage && (
            <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-300 text-center font-medium">
              {statusMessage}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-[#080808] flex flex-col gap-2 border-t border-zinc-800/80">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleShareStory}
              className="py-3 px-3 rounded-xl font-metric font-black text-xs sm:text-sm uppercase tracking-wide flex items-center justify-center gap-1.5 bg-[#DFFF00] hover:bg-[#e8ff4d] text-black transition-colors disabled:opacity-60"
            >
              <Share2 className="w-4 h-4 stroke-[2.5]" />
              <span>BAGIKAN IG STORY</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadStory}
              className="py-3 px-3 rounded-xl font-metric font-bold text-xs sm:text-sm uppercase tracking-wide flex items-center justify-center gap-1.5 bg-[#15161B] hover:bg-[#1E2028] text-white border border-zinc-700 transition-colors disabled:opacity-60"
            >
              <Download className="w-4 h-4 text-[#DFFF00]" />
              <span>UNDUH PNG</span>
            </button>
          </div>

          {programHref && onGoToProgram ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onGoToProgram}
                className="py-2.5 px-3 rounded-xl font-metric font-bold text-xs uppercase tracking-wider bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>JADWAL PROGRAM</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-3 rounded-xl font-metric font-bold text-xs uppercase tracking-wider text-zinc-300 hover:text-white bg-[#141414] hover:bg-[#1E1E1E] border border-zinc-800 flex items-center justify-center gap-1.5 transition-colors"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>MENU LATIHAN</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl font-metric font-bold text-xs uppercase tracking-wider text-zinc-300 hover:text-white bg-[#141414] hover:bg-[#1E1E1E] border border-zinc-800 transition-colors"
            >
              KEMBALI KE MENU LATIHAN
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
