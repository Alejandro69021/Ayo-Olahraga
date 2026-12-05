"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Download,
  ImagePlus,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";
import { BrandLogo } from "@/components/icons/EquipmentIcons";
import {
  ExerciseAttributeValueEnum,
  MuscleIllustration,
} from "@/components/BodyAnatomyMap";
import { EXERCISES_DATABASE } from "@/data/exercises";
import { WorkoutSessionPayload } from "@/lib/offline-storage";
import { computeTrainedMuscles } from "@/lib/muscle-map";

interface WorkoutSummaryModalProps {
  session: WorkoutSessionPayload | null;
  onClose: () => void;
  programHref?: string | null;
  programSessionLabel?: string | null;
  onGoToProgram?: () => void;
}

type StoryTheme = "muscle-map" | "transparent" | "editorial" | "receipt";

const STORY_THEMES: { id: StoryTheme; label: string; hint: string }[] = [
  { id: "muscle-map", label: "Peta Otot", hint: "Peta anatomi otot depan & belakang yang menyala sesuai sesi latihanmu" },
  { id: "transparent", label: "Stiker", hint: "Overlay bersih di atas foto latihanmu atau PNG transparan" },
  { id: "editorial", label: "Editorial", hint: "Poster gelap minimalis LOCKIN dengan hierarki angka besar" },
  { id: "receipt", label: "Struk Gym", hint: "Struk latihan bersih bergaya kertas thermal dengan barcode" },
];

const EXERCISE_LOOKUP = new Map(EXERCISES_DATABASE.map((e) => [e.id, e]));

/** Serialize an inline React SVG element with computed fill/stroke into a crisp Image for Canvas export */
async function renderSvgElementToImage(svgEl: SVGSVGElement): Promise<HTMLImageElement> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const origNodes = svgEl.querySelectorAll("path, circle, rect, polygon, polyline, ellipse, line, g");
  const cloneNodes = clone.querySelectorAll("path, circle, rect, polygon, polyline, ellipse, line, g");

  origNodes.forEach((orig, idx) => {
    const target = cloneNodes[idx];
    if (!target) return;
    const cs = window.getComputedStyle(orig);
    if (cs.fill && cs.fill !== "none") {
      target.setAttribute("fill", cs.fill);
    }
    if (cs.stroke && cs.stroke !== "none") {
      target.setAttribute("stroke", cs.stroke);
      if (cs.strokeWidth) target.setAttribute("stroke-width", cs.strokeWidth);
    }
    if (cs.opacity && cs.opacity !== "1") {
      target.setAttribute("opacity", cs.opacity);
    }
  });

  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function drawLockinMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  plateColor: string,
  shaftColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  // LOCKIN Geometric L + Target-Lock Mark
  const s = size / 64;
  ctx.scale(s, s);
  ctx.translate(-32, -32);

  // Shaft
  ctx.fillStyle = shaftColor;
  ctx.beginPath();
  ctx.roundRect(10, 10, 12, 44, 3.5); ctx.roundRect(10, 42, 44, 12, 3.5);
  ctx.fill();

  // Plates
  ctx.fillStyle = plateColor;
  ctx.beginPath();
  ctx.roundRect(29, 10, 25, 9, 2.8);
  ctx.roundRect(45, 10, 9, 25, 2.8);
  ctx.roundRect(29, 25, 10, 10, 2.8);
  ctx.fill();
  ctx.fill();
  ctx.restore();
}

export const WorkoutSummaryModal: React.FC<WorkoutSummaryModalProps> = ({
  session,
  onClose,
  programHref,
  programSessionLabel,
  onGoToProgram,
}) => {
  const [storyTheme, setStoryTheme] = useState<StoryTheme>("muscle-map");
  const [isExporting, setIsExporting] = useState(false);
  const [bgPhotoUrl, setBgPhotoUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const muscleSvgRef = useRef<HTMLDivElement | null>(null);

  const clearBgPhoto = React.useCallback(() => {
    setBgPhotoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Pilih file gambar JPG, PNG, atau WebP.");
      return;
    }
    setBgPhotoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  React.useEffect(() => {
    if (session) {
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
      clearBgPhoto();
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [session, clearBgPhoto]);

  React.useEffect(() => {
    return () => {
      if (bgPhotoUrl) URL.revokeObjectURL(bgPhotoUrl);
    };
  }, [bgPhotoUrl]);

  // Compute primary & secondary trained muscles from completed and planned session exercises
  const { trainedPrimaryMuscles, trainedSecondaryMuscles } = useMemo(
    () => computeTrainedMuscles(session, EXERCISE_LOOKUP),
    [session]
  );

  if (!session) return null;

  const mins = Math.floor(session.durationSeconds / 60);
  const secs = session.durationSeconds % 60;
  const clockFormatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  const totalCompletedSets = session.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );

  const totalVolumeKg = session.exercises.reduce((acc, ex) => {
    const meta = EXERCISE_LOOKUP.get(ex.id);
    if (meta?.equipment === "bodyweight" || meta?.trackingMode === "time") return acc;
    return (
      acc +
      ex.sets
        .filter((s) => s.completed)
        .reduce((sAcc, s) => sAcc + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0)
    );
  }, 0);

  const totalRepsOrSeconds = session.exercises.reduce(
    (acc, ex) =>
      acc +
      ex.sets
        .filter((s) => s.completed)
        .reduce((sAcc, s) => sAcc + (Number(s.reps) || 0), 0),
    0
  );

  const estimatedCalories = Math.max(
    18,
    Math.round(session.durationSeconds * 0.085 + totalCompletedSets * 5.5)
  );

  const completedExercises = session.exercises.filter((ex) =>
    ex.sets.some((s) => s.completed)
  );

  const sessionDateObj = new Date(session.endedAt || Date.now());
  const dateLabel = sessionDateObj.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
  const timeLabel = sessionDateObj.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateStamp = `${dateLabel} · ${timeLabel}`;
  const sessionTitle = programSessionLabel || "Strength";

  const hasWeightedVolume = totalVolumeKg > 0;
  const heroValue = hasWeightedVolume
    ? `${totalVolumeKg.toLocaleString("id-ID")} kg`
    : `${totalCompletedSets} Set`;
  const heroLabel = hasWeightedVolume ? "TOTAL VOLUME" : "TOTAL SET SELESAI";

  const activeThemeMeta =
    STORY_THEMES.find((t) => t.id === storyTheme) ?? STORY_THEMES[0];

  const renderStoryPngBlob = async (): Promise<Blob> => {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    if (typeof document !== "undefined" && document.fonts?.ready) {
      await document.fonts.ready;
    }

    const displayFont = '"Barlow Condensed", "Plus Jakarta Sans", system-ui, sans-serif';
    const bodyFont = '"Plus Jakarta Sans", system-ui, sans-serif';
    const monoFont = '"JetBrains Mono", ui-monospace, monospace';

    const drawCoverPhoto = async (photoUrl: string) => {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = photoUrl;
      });
      const scale = Math.max(W / img.width, H / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      // Clean dark scrim at top & bottom for text legibility
      const topGrad = ctx.createLinearGradient(0, 0, 0, 420);
      topGrad.addColorStop(0, "rgba(9,9,11,0.58)"); topGrad.addColorStop(0.55, "rgba(9,9,11,0.2)");
      topGrad.addColorStop(1, "rgba(9,9,11,0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, W, 420);

      const botGrad = ctx.createLinearGradient(0, H - 760, 0, H);
      botGrad.addColorStop(0, "rgba(9,9,11,0)");
      botGrad.addColorStop(0.45, "rgba(9,9,11,0.34)"); botGrad.addColorStop(1, "rgba(9,9,11,0.74)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, H - 760, W, 760);
    };

    // ==================== THEME 1: PETA OTOT (Garmin × LOCKIN) ====================
    if (storyTheme === "muscle-map") {
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural chevron lines in outer background (zero glow)
      ctx.strokeStyle = "rgba(255,255,255,0.035)";
      ctx.lineWidth = 3;
      for (let i = -2; i < 10; i++) {
        const y = 140 + i * 200;
        ctx.beginPath();
        ctx.moveTo(0, y - 140);
        ctx.lineTo(W / 2, y + 60);
        ctx.lineTo(W, y - 140);
        ctx.stroke();
      }

      // Soft dark center vignette so anatomy map pops cleanly
      ctx.fillStyle = "#09090B";
      ctx.beginPath();
      ctx.ellipse(W / 2, 920, 440, 520, 0, 0, Math.PI * 2);
      ctx.fill();

      // Top Header Left: Icon + Title + Date
      drawLockinMark(ctx, 118, 178, 66, "#DFFF00", "#FAFAFA");
      ctx.textAlign = "left";
      ctx.fillStyle = "#FAFAFA";
      ctx.font = `800 54px ${bodyFont}`;
      ctx.fillText(sessionTitle, 180, 176);

      ctx.fillStyle = "#A1A1AA";
      ctx.font = `500 32px ${monoFont}`;
      ctx.fillText(dateStamp, 180, 224);

      // Top Right Wordmark
      ctx.textAlign = "right";
      ctx.fillStyle = "#DFFF00";
      ctx.font = `900 34px ${displayFont}`;
      ctx.fillText("LOCKIN", W - 84, 188);

      // Center Dynamic Muscle Anatomy SVG
      const svgEl = muscleSvgRef.current?.querySelector("svg");
      if (svgEl) {
        try {
          const svgImg = await renderSvgElementToImage(svgEl);
          const targetW = 860;
          const targetH = (targetW * 462) / 535;
          ctx.drawImage(svgImg, (W - targetW) / 2, 470, targetW, targetH);
        } catch {
          // Fallback text if SVG serialization is blocked
        }
      }

      // Minimalist 2-dot Legend
      ctx.textAlign = "left";
      ctx.fillStyle = "#DFFF00";
      ctx.beginPath();
      ctx.arc(340, 1280, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#A1A1AA";
      ctx.font = `600 26px ${monoFont}`;
      ctx.fillText("OTOT UTAMA", 362, 1289);

      ctx.fillStyle = "#A1A1AA";
      ctx.beginPath();
      ctx.arc(600, 1280, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText("PENDUKUNG", 622, 1289);

      // Bottom Garmin-inspired Stat Block (clean, airy, tabular)
      ctx.textAlign = "left";
      ctx.fillStyle = "#FAFAFA";
      ctx.font = `900 132px ${displayFont}`;
      ctx.fillText(clockFormatted, 84, 1520);

      ctx.fillStyle = "#A1A1AA";
      ctx.font = `500 32px ${bodyFont}`;
      ctx.fillText("Total Waktu", 84, 1568);

      // Hairline divider
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(84, 1618, W - 168, 2);

      // Bottom 2-Column Stats
      ctx.fillStyle = "#FAFAFA";
      ctx.font = `800 64px ${displayFont}`;
      ctx.fillText(`${estimatedCalories} kkal`, 84, 1712);
      ctx.fillStyle = "#A1A1AA";
      ctx.font = `500 30px ${bodyFont}`;
      ctx.fillText(`Est. Kalori · ${totalCompletedSets} Set`, 84, 1756);

      ctx.fillStyle = "#DFFF00";
      ctx.font = `800 64px ${displayFont}`;
      ctx.fillText(
        hasWeightedVolume ? `${totalVolumeKg.toLocaleString("id-ID")} kg` : `${totalRepsOrSeconds} Rep`,
        W / 2 + 20,
        1712
      );
      ctx.fillStyle = "#A1A1AA";
      ctx.font = `500 30px ${bodyFont}`;
      ctx.fillText(hasWeightedVolume ? "Total Volume" : "Total Repetisi", W / 2 + 20, 1756);
    }

    // ==================== THEME 2: STIKER (Photo / Transparent) ====================
    else if (storyTheme === "transparent") {
      if (bgPhotoUrl) {
        await drawCoverPhoto(bgPhotoUrl);
      } else {
        ctx.clearRect(0, 0, W, H); const topSil = ctx.createLinearGradient(0, 0, 0, 440); topSil.addColorStop(0, "rgba(9,9,11,0.62)"); topSil.addColorStop(0.55, "rgba(9,9,11,0.22)"); topSil.addColorStop(1, "rgba(9,9,11,0)"); ctx.fillStyle = topSil; ctx.fillRect(0, 0, W, 440); const botSil = ctx.createLinearGradient(0, H - 820, 0, H); botSil.addColorStop(0, "rgba(9,9,11,0)"); botSil.addColorStop(0.45, "rgba(9,9,11,0.34)"); botSil.addColorStop(1, "rgba(9,9,11,0.74)"); ctx.fillStyle = botSil; ctx.fillRect(0, H - 820, W, 820);
      }

      // Top Left Brand
      drawLockinMark(ctx, 118, 172, 60, "#DFFF00", "#FAFAFA");
      ctx.textAlign = "left";
      ctx.fillStyle = "#FAFAFA";
      ctx.font = `900 44px ${displayFont}`;
      ctx.fillText("LOCKIN", 170, 188);

      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = `600 28px ${monoFont}`;
      ctx.fillText(dateStamp, W - 84, 184);

      // Bottom Clean Overlay (airy typography, zero heavy boxes)
      ctx.textAlign = "left";
      ctx.fillStyle = "#DFFF00";
      ctx.font = `700 28px ${monoFont}`;
      ctx.fillText(sessionTitle.toUpperCase(), 84, 1380);

      ctx.fillStyle = "#FAFAFA";
      ctx.font = `900 156px ${displayFont}`;
      ctx.fillText(heroValue, 84, 1525);

      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(84, 1575, W - 168, 2);

      // 3 airy inline metrics
      const cols = [
        { val: clockFormatted, lbl: "DURASI" },
        { val: `${totalCompletedSets}`, lbl: "SET" },
        { val: `${completedExercises.length}`, lbl: "GERAKAN" },
      ];
      cols.forEach((c, i) => {
        const x = 84 + i * 320;
        ctx.fillStyle = "#FAFAFA";
        ctx.font = `800 62px ${displayFont}`;
        ctx.fillText(c.val, x, 1665);
        ctx.fillStyle = "rgba(255,255,255,0.68)";
        ctx.font = `600 24px ${monoFont}`;
        ctx.fillText(c.lbl, x, 1708);
      });
    }

    // ==================== THEME 3: EDITORIAL (Architectural LOCKIN) ====================
    else if (storyTheme === "editorial") {
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, W, H);

      // Header
      drawLockinMark(ctx, 118, 174, 62, "#DFFF00", "#FAFAFA");
      ctx.textAlign = "left";
      ctx.fillStyle = "#FAFAFA";
      ctx.font = `900 44px ${displayFont}`;
      ctx.fillText("LOCKIN", 172, 190);

      ctx.textAlign = "right";
      ctx.fillStyle = "#71717A";
      ctx.font = `600 26px ${monoFont}`;
      ctx.fillText(dateStamp.toUpperCase(), W - 84, 186);

      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fillRect(84, 240, W - 168, 2);

      // Hero Metric
      ctx.textAlign = "left";
      ctx.fillStyle = "#DFFF00";
      ctx.font = `700 28px ${monoFont}`;
      ctx.fillText(`01 / ${heroLabel}`, 84, 340);

      ctx.fillStyle = "#FAFAFA";
      ctx.font = `900 180px ${displayFont}`;
      ctx.fillText(heroValue, 84, 510);

      // 3-Column Hairline Strip
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fillRect(84, 575, W - 168, 2);
      ctx.fillRect(84, 740, W - 168, 2);

      const metrics = [
        { k: "WAKTU", v: clockFormatted },
        { k: "SET SELESAI", v: `${totalCompletedSets}` },
        { k: "EST. KALORI", v: `${estimatedCalories} kkal` },
      ];
      metrics.forEach((m, i) => {
        const x = 84 + i * 310;
        ctx.fillStyle = "#71717A";
        ctx.font = `600 24px ${monoFont}`;
        ctx.fillText(m.k, x, 632);
        ctx.fillStyle = "#FAFAFA";
        ctx.font = `800 54px ${displayFont}`;
        ctx.fillText(m.v, x, 704);
      });

      // Top 3 Exercises (spacious, uncrowded)
      ctx.fillStyle = "#71717A";
      ctx.font = `700 26px ${monoFont}`;
      ctx.fillText("02 / RINGKASAN GERAKAN", 84, 845);

      const top3 = completedExercises.slice(0, 3);
      top3.forEach((ex, i) => {
        const y = 940 + i * 210;
        const doneSets = ex.sets.filter((s) => s.completed);
        const maxW = Math.max(0, ...doneSets.map((s) => Number(s.weight) || 0));
        const statText = maxW > 0 ? `${doneSets.length} set · ${maxW} kg` : `${doneSets.length} set`;

        ctx.fillStyle = "#DFFF00";
        ctx.font = `700 28px ${monoFont}`;
        ctx.fillText(`0${i + 1}`, 84, y);

        ctx.fillStyle = "#FAFAFA";
        ctx.font = `800 46px ${bodyFont}`;
        const shortName = ex.name.length > 26 ? `${ex.name.slice(0, 25)}…` : ex.name;
        ctx.fillText(shortName, 160, y);

        ctx.fillStyle = "#A1A1AA";
        ctx.font = `600 30px ${monoFont}`;
        ctx.fillText(statText, 160, y + 50);

        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(84, y + 96, W - 168, 2);
      });

      if (completedExercises.length > 3) {
        ctx.fillStyle = "#71717A";
        ctx.font = `600 28px ${monoFont}`;
        ctx.fillText(`+${completedExercises.length - 3} gerakan lainnya`, 84, 1615);
      }

      // Footer
      ctx.fillStyle = "#71717A";
      ctx.font = `600 26px ${monoFont}`;
      ctx.fillText("LOCKIN · STAY LOCKED IN", 84, 1810);
    }

    // ==================== THEME 4: STRUK GYM (Minimal Thermal Receipt) ====================
    else {
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, W, H);

      const rx = 110;
      const ry = 140;
      const rw = W - 220;
      const rh = H - 280;

      ctx.fillStyle = "#F4F4F0";
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 28);
      ctx.fill();

      ctx.fillStyle = "#111113";
      ctx.textAlign = "center";
      ctx.font = `900 72px ${displayFont}`;
      ctx.fillText("LOCKIN", W / 2, ry + 118);

      ctx.fillStyle = "#52525B";
      ctx.font = `600 24px ${monoFont}`;
      ctx.fillText(`${sessionTitle.toUpperCase()} · ${dateStamp}`, W / 2, ry + 166);

      // Dashed divider
      ctx.strokeStyle = "#A1A1AA";
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx + 64, ry + 220);
      ctx.lineTo(rx + rw - 64, ry + 220);
      ctx.stroke();
      ctx.setLineDash([]);

      // Spacious Item List (max 5)
      const list = completedExercises.slice(0, 5);
      list.forEach((ex, i) => {
        const y = ry + 310 + i * 140;
        const doneSets = ex.sets.filter((s) => s.completed);
        const maxW = Math.max(0, ...doneSets.map((s) => Number(s.weight) || 0));
        const rightVal = maxW > 0 ? `${doneSets.length}x · ${maxW}kg` : `${doneSets.length} set`;

        ctx.textAlign = "left";
        ctx.fillStyle = "#111113";
        ctx.font = `700 34px ${bodyFont}`;
        const label = ex.name.length > 22 ? `${ex.name.slice(0, 21)}…` : ex.name;
        ctx.fillText(label, rx + 64, y);

        ctx.textAlign = "right";
        ctx.font = `700 30px ${monoFont}`;
        ctx.fillText(rightVal, rx + rw - 64, y);
      });

      // Bottom totals
      const totalY = ry + rh - 410;
      ctx.strokeStyle = "#A1A1AA";
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(rx + 64, totalY);
      ctx.lineTo(rx + rw - 64, totalY);
      ctx.stroke();
      ctx.setLineDash([]);

      const rows = [
        ["TOTAL WAKTU", clockFormatted],
        ["TOTAL SET", `${totalCompletedSets} SET`],
        ["TOTAL VOLUME", hasWeightedVolume ? `${totalVolumeKg.toLocaleString("id-ID")} KG` : `${totalRepsOrSeconds} REP`],
      ];
      rows.forEach(([k, v], i) => {
        const y = totalY + 75 + i * 64;
        ctx.textAlign = "left";
        ctx.fillStyle = "#52525B";
        ctx.font = `600 26px ${monoFont}`;
        ctx.fillText(k, rx + 64, y);

        ctx.textAlign = "right";
        ctx.fillStyle = "#111113";
        ctx.font = `800 32px ${monoFont}`;
        ctx.fillText(v, rx + rw - 64, y);
      });

      // Clean barcode
      const barY = ry + rh - 140;
      ctx.fillStyle = "#111113";
      for (let b = 0; b < 34; b++) {
        const bw = b % 3 === 0 ? 10 : 5;
        ctx.fillRect(rx + 110 + b * 19, barY, bw, 68);
      }
    }

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gagal membuat file PNG"));
      }, "image/png");
    });
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadStory = async () => {
    setIsExporting(true);
    try {
      const blob = await renderStoryPngBlob();
      const suffix = `${storyTheme}-${new Date(session.endedAt || Date.now()).toISOString().slice(0, 10)}`;
      triggerDownload(blob, `lockin-story-${suffix}.png`);
      if (storyTheme === "transparent" && bgPhotoUrl) {
        clearBgPhoto();
        toast.success("Flexcard berhasil diunduh. Foto latar otomatis dihapus dari perangkat.");
      } else {
        toast.success("Flexcard 9:16 berhasil diunduh.");
      }
    } catch {
      toast.error("Gagal mengekspor Flexcard PNG.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareStory = async () => {
    setIsExporting(true);
    try {
      const blob = await renderStoryPngBlob();
      const suffix = `${storyTheme}-${new Date(session.endedAt || Date.now()).toISOString().slice(0, 10)}`;
      const file = new File([blob], `lockin-story-${suffix}.png`, { type: "image/png" });
      const nav = navigator as Navigator & {
        canShare?: (data: { files?: File[] }) => boolean;
      };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({
          title: "LOCKIN Workout Story",
          text: `${sessionTitle} · ${clockFormatted} · ${heroValue}`,
          files: [file],
        });
        if (storyTheme === "transparent" && bgPhotoUrl) clearBgPhoto();
      } else {
        triggerDownload(blob, `lockin-story-${suffix}.png`);
        if (storyTheme === "transparent" && bgPhotoUrl) clearBgPhoto();
        toast.success("Flexcard diunduh — siap langsung diunggah ke IG Story / TikTok.");
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        toast.error("Gagal membagikan Flexcard.");
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ResponsiveSheet open={Boolean(session)} onOpenChange={(open) => !open && onClose()} title="Ringkasan Latihan Flexcard" maxWidthClass="sm:max-w-md">
      <div className="w-full max-w-md mx-auto bg-[#111113] border border-white/[0.08] rounded-3xl overflow-hidden text-zinc-100 flex flex-col max-h-[88vh]">
        {/* Top Modal Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-white/[0.08] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-metric text-xl font-black uppercase tracking-tight text-white">
                Sesi Selesai
              </h2>
              <p className="text-[11px] font-mono text-zinc-400">
                Flexcard 9:16 · {dateStamp}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup ringkasan"
              className="p-2 rounded-full bg-[#18181B] hover:bg-zinc-800 text-zinc-400 hover:text-white border border-white/[0.08] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 4-Theme Selector */}
          <div className="grid grid-cols-4 gap-1.5">
            {STORY_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStoryTheme(t.id)}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-metric font-bold uppercase tracking-wide border transition-colors ${
                  storyTheme === t.id
                    ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                    : "bg-[#18181B] text-zinc-300 border-white/[0.08] hover:border-white/20"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {storyTheme === "transparent" && (
            <div className="pt-0.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-dashed border-white/[0.14] hover:border-[#DFFF00]/60 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <ImagePlus className="w-4 h-4 text-[#DFFF00]" />
                  <span>{bgPhotoUrl ? "Ganti Foto" : "Tambah Foto Latar"}</span>
                </button>
                {bgPhotoUrl && (
                  <button
                    type="button"
                    onClick={clearBgPhoto}
                    title="Hapus foto latar"
                    className="py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 9:16 Live Preview Canvas */}
        <div className="px-4 py-3 flex-1 min-h-0 overflow-y-auto flex flex-col items-center">
          <div
            className={`relative w-full max-w-[210px] sm:max-w-[220px] aspect-[9/16] shrink-0 rounded-2xl overflow-hidden border border-white/[0.12] flex flex-col justify-between ${
              storyTheme === "receipt"
                ? "bg-[#09090B] p-3"
                : storyTheme === "transparent"
                  ? "bg-[#09090B]"
                  : "bg-[#09090B] p-5"
            }`}
          >
            {/* PREVIEW 1: PETA OTOT (Garmin × LOCKIN) */}
            {storyTheme === "muscle-map" && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-md bg-[#DFFF00] text-black flex items-center justify-center shrink-0">
                      <BrandLogo className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white leading-tight truncate">
                        {sessionTitle}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400">{dateStamp}</div>
                    </div>
                  </div>
                  <span className="font-metric text-xs font-black tracking-wider text-[#DFFF00] shrink-0">
                    LOCKIN
                  </span>
                </div>

                {/* Live Muscle Map Front & Back */}
                <div className="my-auto py-2 space-y-2">
                  <div ref={muscleSvgRef} className="w-full px-1">
                    <MuscleIllustration
                      selectedMuscles={trainedPrimaryMuscles}
                      secondaryMuscles={trainedSecondaryMuscles}
                      onToggleMuscle={() => {}}
                      interactive={false}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-4 text-[9px] font-mono uppercase tracking-wider text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00]" />
                      Utama
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                      Pendukung
                    </span>
                  </div>
                </div>

                {/* Bottom Garmin-style Metrics */}
                <div className="space-y-2.5">
                  <div>
                    <div className="font-metric text-4xl font-black text-white tabular-nums leading-none">
                      {clockFormatted}
                    </div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">Total Waktu</div>
                  </div>
                  <div className="border-t border-white/[0.1] pt-2.5 grid grid-cols-2 gap-3">
                    <div>
                      <div className="font-metric text-xl font-extrabold text-white tabular-nums leading-none">
                        {estimatedCalories} kkal
                      </div>
                      <div className="text-[9px] text-zinc-400 mt-0.5">
                        Est. Kalori · {totalCompletedSets} Set
                      </div>
                    </div>
                    <div>
                      <div className="font-metric text-xl font-extrabold text-[#DFFF00] tabular-nums leading-none">
                        {hasWeightedVolume
                          ? `${totalVolumeKg.toLocaleString("id-ID")} kg`
                          : `${totalRepsOrSeconds} Rep`}
                      </div>
                      <div className="text-[9px] text-zinc-400 mt-0.5">
                        {hasWeightedVolume ? "Total Volume" : "Total Repetisi"}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* PREVIEW 2: STIKER */}
            {storyTheme === "transparent" && (
              <>
                {bgPhotoUrl ? (
                  <img
                    src={bgPhotoUrl}
                    alt="Foto latar latihan"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        "linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)",
                      backgroundSize: "16px 16px",
                      backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                    }}
                  />
                )}
                <div className="relative z-10 p-4 pb-10 flex items-center justify-between bg-gradient-to-b from-black/65 via-black/25 to-transparent [text-shadow:0_2px_10px_rgba(0,0,0,0.75)]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-5 h-5 rounded bg-[#DFFF00] text-black flex items-center justify-center">
                      <BrandLogo className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-metric text-xs font-black text-white">LOCKIN</span>
                  </div>
                  <span className="text-[9px] font-mono text-zinc-300">{dateStamp}</span>
                </div>

                <div className="relative z-10 p-4 pt-20 mt-auto bg-gradient-to-t from-black/75 via-black/40 to-transparent space-y-2.5 [text-shadow:0_2px_12px_rgba(0,0,0,0.8)]">
                  <div>
                    <div className="text-[9px] font-mono uppercase tracking-wider text-[#DFFF00]">
                      {sessionTitle}
                    </div>
                    <div className="font-metric text-4xl font-black text-white tabular-nums leading-none mt-0.5">
                      {heroValue}
                    </div>
                  </div>
                  <div className="border-t border-white/20 pt-2 grid grid-cols-3 gap-2">
                    <div>
                      <div className="font-metric text-base font-extrabold text-white tabular-nums leading-none">
                        {clockFormatted}
                      </div>
                      <div className="text-[8px] font-mono text-zinc-300 mt-0.5">DURASI</div>
                    </div>
                    <div>
                      <div className="font-metric text-base font-extrabold text-white tabular-nums leading-none">
                        {totalCompletedSets}
                      </div>
                      <div className="text-[8px] font-mono text-zinc-300 mt-0.5">SET</div>
                    </div>
                    <div>
                      <div className="font-metric text-base font-extrabold text-white tabular-nums leading-none">
                        {completedExercises.length}
                      </div>
                      <div className="text-[8px] font-mono text-zinc-300 mt-0.5">GERAKAN</div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* PREVIEW 3: EDITORIAL */}
            {storyTheme === "editorial" && (
              <>
                <div className="flex items-center justify-between border-b border-white/[0.1] pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-5 h-5 rounded bg-[#DFFF00] text-black flex items-center justify-center">
                      <BrandLogo className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-metric text-xs font-black text-white">LOCKIN</span>
                  </div>
                  <span className="text-[9px] font-mono text-zinc-500">{dateStamp}</span>
                </div>

                <div className="space-y-3 my-auto">
                  <div>
                    <div className="text-[9px] font-mono text-[#DFFF00] tracking-wider">
                      01 / {heroLabel}
                    </div>
                    <div className="font-metric text-5xl font-black text-white tabular-nums leading-none mt-1">
                      {heroValue}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 border-y border-white/[0.1] py-2.5 text-left">
                    <div>
                      <div className="text-[8px] font-mono text-zinc-500">WAKTU</div>
                      <div className="font-metric text-base font-bold text-white tabular-nums">
                        {clockFormatted}
                      </div>
                    </div>
                    <div>
                      <div className="text-[8px] font-mono text-zinc-500">SET</div>
                      <div className="font-metric text-base font-bold text-white tabular-nums">
                        {totalCompletedSets}
                      </div>
                    </div>
                    <div>
                      <div className="text-[8px] font-mono text-zinc-500">KALORI</div>
                      <div className="font-metric text-base font-bold text-white tabular-nums">
                        {estimatedCalories}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    {completedExercises.slice(0, 3).map((ex, i) => {
                      const doneSets = ex.sets.filter((s) => s.completed);
                      const maxW = Math.max(0, ...doneSets.map((s) => Number(s.weight) || 0));
                      return (
                        <div key={ex.id} className="flex items-baseline justify-between gap-2">
                          <span className="text-[11px] font-semibold text-white truncate">
                            <span className="font-mono text-[#DFFF00] mr-1.5">0{i + 1}</span>
                            {ex.name}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-400 shrink-0 tabular-nums">
                            {maxW > 0 ? `${doneSets.length}×${maxW}kg` : `${doneSets.length} set`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="text-[9px] font-mono text-zinc-500 tracking-wider">
                  LOCKIN · STAY LOCKED IN
                </div>
              </>
            )}

            {/* PREVIEW 4: STRUK GYM */}
            {storyTheme === "receipt" && (
              <div className="w-full h-full rounded-xl bg-[#F4F4F0] text-[#111113] p-4 flex flex-col justify-between">
                <div className="text-center border-b border-dashed border-zinc-400 pb-2.5">
                  <div className="font-metric text-xl font-black tracking-tight">LOCKIN</div>
                  <div className="text-[9px] font-mono text-zinc-500">
                    {sessionTitle.toUpperCase()} · {dateStamp}
                  </div>
                </div>

                <div className="space-y-2 my-auto py-2">
                  {completedExercises.slice(0, 5).map((ex) => {
                    const doneSets = ex.sets.filter((s) => s.completed);
                    const maxW = Math.max(0, ...doneSets.map((s) => Number(s.weight) || 0));
                    return (
                      <div key={ex.id} className="flex items-baseline justify-between gap-2 text-[10px]">
                        <span className="font-semibold truncate">{ex.name}</span>
                        <span className="font-mono font-bold shrink-0 tabular-nums">
                          {maxW > 0 ? `${doneSets.length}x·${maxW}kg` : `${doneSets.length} set`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-dashed border-zinc-400 pt-2.5 space-y-1 text-[10px] font-mono">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">WAKTU</span>
                    <span className="font-bold tabular-nums">{clockFormatted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">VOLUME</span>
                    <span className="font-bold tabular-nums">{heroValue}</span>
                  </div>
                  <div className="pt-2 flex justify-center gap-0.5">
                    {Array.from({ length: 24 }).map((_, i) => (
                      <span
                        key={i}
                        className="h-4 bg-[#111113]"
                        style={{ width: i % 3 === 0 ? "3px" : "1.5px" }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <p className="text-[11px] text-zinc-400 text-center mt-2.5 max-w-xs">
            {activeThemeMeta.hint}
          </p>
        </div>

        {/* Bottom Action Buttons */}
        <div className="px-4 py-3 border-t border-white/[0.08] bg-[#111113] space-y-2 shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadStory}
              className="h-11 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] disabled:opacity-60 text-black font-metric font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? "Membuat..." : "Unduh PNG"}</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleShareStory}
              className="h-11 rounded-xl bg-[#18181B] hover:bg-zinc-800 disabled:opacity-60 text-white border border-white/[0.1] font-metric font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Share2 className="w-4 h-4 text-[#DFFF00]" />
              <span>Bagikan</span>
            </button>
          </div>

          {programHref && onGoToProgram && (
            <button
              type="button"
              onClick={onGoToProgram}
              className="w-full h-10 rounded-xl border border-white/[0.1] hover:border-[#DFFF00]/50 text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
            >
              Kembali ke Jadwal Program
            </button>
          )}
        </div>
      </div>
    </ResponsiveSheet>
  );
};
