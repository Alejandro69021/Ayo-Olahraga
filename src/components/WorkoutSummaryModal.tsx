"use client";

import React, { useRef, useState } from "react";
import {
  Calendar,
  Clock,
  Download,
  Dumbbell,
  Activity,
  ImagePlus,
  LayoutGrid,
  Receipt,
  Share2,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";
import { EXERCISES_DATABASE } from "@/data/exercises";
import { WorkoutSessionPayload } from "@/lib/offline-storage";

interface WorkoutSummaryModalProps {
  session: WorkoutSessionPayload | null;
  onClose: () => void;
  programHref?: string | null;
  programSessionLabel?: string | null;
  onGoToProgram?: () => void;
}

type StoryTheme = "transparent" | "editorial" | "volt" | "receipt";

const STORY_THEMES: { id: StoryTheme; label: string; hint: string }[] = [
  { id: "transparent", label: "Stiker", hint: "PNG transparan atau tempel langsung di atas fotomu (auto-hapus setelah unduh)" },
  { id: "editorial", label: "Editorial", hint: "Poster gelap bergaya majalah olahraga dengan grid teknis" },
  { id: "volt", label: "Volt", hint: "Poster kuning elektrik #DFFF00 kontras tinggi" },
  { id: "receipt", label: "Struk Gym", hint: "Gaya struk latihan ikonik lengkap dengan rincian & barcode" },
];

const EXERCISE_LOOKUP = new Map(EXERCISES_DATABASE.map((e) => [e.id, e]));

function getFunVolumeEquivalence(totalVolumeKg: number): string | null {
  if (totalVolumeKg <= 0) return null;
  if (totalVolumeKg < 400) {
    const galon = Math.max(1, Math.round(totalVolumeKg / 19));
    return `Akumulasi ${totalVolumeKg.toLocaleString("id-ID")} kg ≈ ${galon} galon air`;
  }
  if (totalVolumeKg < 1500) {
    const motor = Math.max(1, Math.round(totalVolumeKg / 110));
    return `Akumulasi ${totalVolumeKg.toLocaleString("id-ID")} kg ≈ ${motor} motor matic`;
  }
  if (totalVolumeKg < 5500) {
    const mobil = (totalVolumeKg / 1300).toFixed(1).replace(".", ",");
    return `Akumulasi ${totalVolumeKg.toLocaleString("id-ID")} kg ≈ ${mobil} mobil city car`;
  }
  const gajah = (totalVolumeKg / 4500).toFixed(1).replace(".", ",");
  return `Akumulasi ${totalVolumeKg.toLocaleString("id-ID")} kg ≈ ${gajah} gajah dewasa`;
}

export const WorkoutSummaryModal: React.FC<WorkoutSummaryModalProps> = ({
  session,
  onClose,
  programHref,
  programSessionLabel,
  onGoToProgram,
}) => {
  const [storyTheme, setStoryTheme] = useState<StoryTheme>("editorial");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [bgPhotoUrl, setBgPhotoUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  if (!session) return null;

  const minutes = Math.floor(session.durationSeconds / 60);
  const seconds = session.durationSeconds % 60;
  const durationFormatted = `${minutes}m ${String(seconds).padStart(2, "0")}s`;

  const totalCompletedSets = session.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );

  // Cari angkatan terberat (Top Set) di sesi ini
  let bestLift: { weight: number; reps: number; exerciseName: string } | null = null;
  for (const ex of session.exercises) {
    for (const s of ex.sets) {
      if (!s.completed || s.weight <= 0) continue;
      if (
        !bestLift ||
        s.weight > bestLift.weight ||
        (s.weight === bestLift.weight && s.reps > bestLift.reps)
      ) {
        bestLift = { weight: s.weight, reps: s.reps, exerciseName: ex.name };
      }
    }
  }

  const isPureBodyweight = !bestLift;
  const funEquivalence = getFunVolumeEquivalence(session.totalVolumeKg);

  // Otot utama yang dilatih pada sesi ini
  const targetMuscles: string[] = [];
  const seenMuscles = new Set<string>();
  for (const ex of session.exercises) {
    const detail = EXERCISE_LOOKUP.get(ex.id);
    if (detail?.primaryMuscleName) {
      const cleanName = detail.primaryMuscleName.split("(")[0].trim();
      if (cleanName && !seenMuscles.has(cleanName.toLowerCase())) {
        seenMuscles.add(cleanName.toLowerCase());
        targetMuscles.push(cleanName);
      }
    }
  }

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

  const dateObj = new Date(session.endedAt || Date.now());
  const dateLabel = dateObj.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeLabel = dateObj.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const sessionTitle = (programSessionLabel || session.title || "SESI LATIHAN SELESAI").toUpperCase();

  const loadImageFromUrl = (url: string): Promise<HTMLImageElement | null> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  };

  const renderStoryCanvas = (
    theme: StoryTheme,
    photoImg: HTMLImageElement | null = null
  ): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;

    // -----------------------------------------------------------------------
    // TEMA 4: STRUK GYM (RECEIPT)
    // -----------------------------------------------------------------------
    if (theme === "receipt") {
      ctx.fillStyle = "#111215";
      ctx.fillRect(0, 0, 1080, 1920);

      // Kertas struk di tengah
      const rx = 95;
      const ry = 130;
      const rw = 890;
      const rh = 1660;
      ctx.fillStyle = "#F4F1EA";
      ctx.fillRect(rx, ry, rw, rh);

      // Gerigi atas & bawah struk
      ctx.fillStyle = "#111215";
      for (let x = rx; x < rx + rw; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x + 15, ry + 18);
        ctx.lineTo(x + 30, ry);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x, ry + rh);
        ctx.lineTo(x + 15, ry + rh - 18);
        ctx.lineTo(x + 30, ry + rh);
        ctx.fill();
      }

      const padX = rx + 64;
      const rightX = rx + rw - 64;

      ctx.fillStyle = "#111111";
      ctx.textAlign = "center";
      ctx.font = "900 58px 'Barlow Condensed', Impact, sans-serif";
      ctx.fillText("PAKAT", 540, ry + 115);

      ctx.font = "700 24px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#444444";
      ctx.fillText("STRUK BUKTI LATIHAN · RESMI", 540, ry + 158);
      ctx.fillText(`${dateLabel.toUpperCase()}  •  ${timeLabel} WIB`, 540, ry + 196);

      const drawDashed = (y: number) => {
        ctx.strokeStyle = "#888888";
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(rightX, y);
        ctx.stroke();
        ctx.setLineDash([]);
      };

      drawDashed(ry + 235);

      ctx.textAlign = "left";
      ctx.fillStyle = "#111111";
      ctx.font = "700 26px 'JetBrains Mono', monospace";
      ctx.fillText(`SESI   : ${sessionTitle.slice(0, 26)}`, padX, ry + 290);
      ctx.fillText(`DURASI : ${durationFormatted.toUpperCase()}`, padX, ry + 335);
      if (targetMuscles.length > 0) {
        ctx.fillText(`OTOT   : ${targetMuscles.slice(0, 3).join(", ").toUpperCase()}`, padX, ry + 380);
      }

      drawDashed(ry + 425);

      // Header kolom item
      ctx.font = "700 24px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#555555";
      ctx.fillText("GERAKAN", padX, ry + 472);
      ctx.textAlign = "right";
      ctx.fillText("SET / BEBAN", rightX, ry + 472);
      ctx.textAlign = "left";

      const items = session.exercises.slice(0, 7);
      let cursorY = ry + 532;
      items.forEach((ex, i) => {
        const completed = ex.sets.filter((s) => s.completed);
        const maxW = Math.max(0, ...completed.map((s) => s.weight));
        const rightLabel = maxW > 0 ? `${completed.length}×${maxW}kg` : `${completed.length} SET (BW)`;

        ctx.fillStyle = "#111111";
        ctx.font = "700 28px 'JetBrains Mono', monospace";
        ctx.fillText(`${String(i + 1).padStart(2, "0")} ${ex.name.slice(0, 24).toUpperCase()}`, padX, cursorY);
        ctx.textAlign = "right";
        ctx.fillText(rightLabel, rightX, cursorY);
        ctx.textAlign = "left";
        cursorY += 64;
      });

      const summaryY = Math.max(cursorY + 30, ry + 1020);
      drawDashed(summaryY);

      ctx.fillStyle = "#111111";
      ctx.font = "800 32px 'JetBrains Mono', monospace";
      if (bestLift) {
        ctx.fillText("ANGKATAN TERBERAT", padX, summaryY + 64);
        ctx.textAlign = "right";
        ctx.fillText(`${bestLift.weight} KG × ${bestLift.reps}`, rightX, summaryY + 64);
        ctx.textAlign = "left";
      } else {
        ctx.fillText("TOTAL REPETISI", padX, summaryY + 64);
        ctx.textAlign = "right";
        ctx.fillText(`${session.totalReps} REPS`, rightX, summaryY + 64);
        ctx.textAlign = "left";
      }

      ctx.font = "700 26px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#333333";
      ctx.fillText("TOTAL SET TUNTAS", padX, summaryY + 116);
      ctx.textAlign = "right";
      ctx.fillText(`${totalCompletedSets} SET`, rightX, summaryY + 116);
      ctx.textAlign = "left";

      if (funEquivalence) {
        ctx.font = "700 24px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#444444";
        ctx.fillText(funEquivalence.toUpperCase(), padX, summaryY + 172);
      }

      drawDashed(summaryY + 215);

      // Barcode dekoratif
      const bcY = ry + rh - 255;
      let bx = padX + 40;
      const pattern = [6, 3, 9, 4, 3, 12, 5, 3, 7, 4, 10, 3, 6, 8, 4, 3, 11, 5, 4, 9, 3, 7, 5, 10, 4, 6, 3, 8, 5, 12, 4, 6, 3, 9, 5, 4, 7, 3, 10];
      ctx.fillStyle = "#111111";
      pattern.forEach((w, idx) => {
        if (idx % 2 === 0 && bx + w < rightX - 40) {
          ctx.fillRect(bx, bcY, w * 2.2, 110);
        }
        bx += w * 2.8;
      });

      ctx.textAlign = "center";
      ctx.font = "700 24px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#333333";
      ctx.fillText("LUNAS · KERINGAT TERBAYAR TUNTAS", 540, ry + rh - 90);
      ctx.textAlign = "left";
      return canvas;
    }

    // -----------------------------------------------------------------------
    // TEMA 1, 2, 3: STIKER TRANSPARAN / EDITORIAL / VOLT
    // -----------------------------------------------------------------------
    const isTransparent = theme === "transparent";
    const isVolt = theme === "volt";

    if (isTransparent) {
      ctx.clearRect(0, 0, 1080, 1920);
      if (photoImg && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0) {
        // Center-crop cover ke 1080x1920
        const targetRatio = 1080 / 1920;
        const imgRatio = photoImg.naturalWidth / photoImg.naturalHeight;
        let sx = 0;
        let sy = 0;
        let sw = photoImg.naturalWidth;
        let sh = photoImg.naturalHeight;
        if (imgRatio > targetRatio) {
          sw = photoImg.naturalHeight * targetRatio;
          sx = (photoImg.naturalWidth - sw) / 2;
        } else {
          sh = photoImg.naturalWidth / targetRatio;
          sy = (photoImg.naturalHeight - sh) / 2;
        }
        ctx.drawImage(photoImg, sx, sy, sw, sh, 0, 0, 1080, 1920);

        // Gradient scrim lembut agar overlay teks tetap tajam di atas foto terang/gelap
        const scrim = ctx.createLinearGradient(0, 0, 0, 1920);
        scrim.addColorStop(0, "rgba(0, 0, 0, 0.56)");
        scrim.addColorStop(0.45, "rgba(0, 0, 0, 0.34)");
        scrim.addColorStop(1, "rgba(0, 0, 0, 0.78)");
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, 1080, 1920);
      }
    } else if (isVolt) {
      ctx.fillStyle = "#DFFF00";
      ctx.fillRect(0, 0, 1080, 1920);

      // Diagonal black brutalist top strip
      ctx.fillStyle = "#080808";
      ctx.fillRect(0, 0, 1080, 195);
    } else {
      // Editorial Dark Athletic
      const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
      grad.addColorStop(0, "#101218");
      grad.addColorStop(0.5, "#07080A");
      grad.addColorStop(1, "#040507");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Subtle technical coordinate grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
      ctx.lineWidth = 1.5;
      for (let gx = 90; gx < 1080; gx += 120) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, 1920);
        ctx.stroke();
      }
      for (let gy = 90; gy < 1920; gy += 120) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(1080, gy);
        ctx.stroke();
      }

      // Bold diagonal Volt accent slash
      ctx.fillStyle = "rgba(223, 255, 0, 0.08)";
      ctx.beginPath();
      ctx.moveTo(760, 0);
      ctx.lineTo(1080, 0);
      ctx.lineTo(1080, 520);
      ctx.lineTo(540, 520);
      ctx.closePath();
      ctx.fill();
    }

    const primaryText = isVolt ? "#080808" : "#FFFFFF";
    const accentText = isVolt ? "#080808" : "#DFFF00";
    const mutedText = isVolt ? "rgba(8,8,8,0.68)" : "rgba(255,255,255,0.68)";
    const cardBg = isVolt ? "rgba(8,8,8,0.09)" : isTransparent ? "rgba(8,8,8,0.45)" : "rgba(255,255,255,0.05)";
    const cardBorder = isVolt ? "rgba(8,8,8,0.22)" : "rgba(255,255,255,0.14)";

    if (isTransparent) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 5;
    }

    // Top Brand Header
    ctx.fillStyle = isVolt ? "#DFFF00" : accentText;
    ctx.font = "900 44px 'Barlow Condensed', Impact, sans-serif";
    ctx.fillText("PAKAT", 86, 122);

    ctx.fillStyle = isVolt ? "rgba(255,255,255,0.75)" : mutedText;
    ctx.font = "700 28px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(dateLabel.toUpperCase(), 994, 122);
    ctx.textAlign = "left";

    const fitText = (text: string, maxWidth: number): string => {
      if (ctx.measureText(text).width <= maxWidth) return text;
      let out = text;
      while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
        out = out.slice(0, -1);
      }
      return `${out.trimEnd()}…`;
    };

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    // Session Title
    ctx.fillStyle = primaryText;
    ctx.font = "900 72px 'Barlow Condensed', Impact, sans-serif";
    ctx.fillText(fitText(sessionTitle, 908), 86, 295);

    // Muscle Chips (auto-wrap pill badges, anti-terpotong)
    let afterChipsY = 340;
    if (targetMuscles.length > 0) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.font = "700 24px 'JetBrains Mono', monospace";
      const chipH = 44;
      const chipPadX = 20;
      const chipGapX = 14;
      const chipGapY = 14;
      const maxX = 994;
      let cx = 86;
      let cy = 326;
      let rows = 1;

      for (const muscle of targetMuscles.slice(0, 5)) {
        const label = fitText(muscle.toUpperCase(), 420);
        const pillW = Math.ceil(ctx.measureText(label).width) + chipPadX * 2;
        if (cx + pillW > maxX && cx > 86) {
          cx = 86;
          cy += chipH + chipGapY;
          rows += 1;
          if (rows > 2) break;
        }
        drawRoundedRect(cx, cy, pillW, chipH, 10);
        ctx.fillStyle = isVolt ? "rgba(8,8,8,0.12)" : "rgba(255,255,255,0.12)";
        ctx.fill();
        ctx.strokeStyle = isVolt ? "rgba(8,8,8,0.22)" : "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = isVolt ? "#080808" : "#FFFFFF";
        ctx.fillText(label, cx + chipPadX, cy + 30);
        cx += pillW + chipGapX;
      }
      ctx.restore();
      afterChipsY = cy + chipH + 26;
    }

    // Accent bar
    const accentY = Math.max(385, afterChipsY);
    const yShift = accentY - 385;
    ctx.fillStyle = accentText;
    ctx.fillRect(86, accentY, 160, 10);

    // HERO FLEX STAT (Angkatan Terberat / Total Reps)
    ctx.fillStyle = mutedText;
    ctx.font = "700 32px 'JetBrains Mono', monospace";
    ctx.fillText(
      isPureBodyweight ? "TOTAL REPETISI TUNTAS" : "ANGKATAN TERBERAT (TOP SET)",
      86,
      495 + yShift
    );

    const heroValue = isPureBodyweight
      ? session.totalReps.toLocaleString("id-ID")
      : String(bestLift!.weight);
    const heroUnit = isPureBodyweight ? "REPS" : "KG";

    ctx.fillStyle = primaryText;
    ctx.font = "900 210px 'Barlow Condensed', Impact, sans-serif";
    ctx.fillText(heroValue, 86, 680 + yShift);

    const heroWidth = ctx.measureText(heroValue).width;
    ctx.fillStyle = accentText;
    ctx.font = "900 78px 'Barlow Condensed', Impact, sans-serif";
    ctx.fillText(heroUnit, 86 + heroWidth + 22, 680 + yShift);

    // Hero subtitle
    ctx.fillStyle = primaryText;
    ctx.font = "700 36px 'Plus Jakarta Sans', sans-serif";
    const heroSub = isPureBodyweight
      ? `Bodyweight Session · ${session.exercises.length} Gerakan`
      : `${bestLift!.exerciseName} · ${bestLift!.reps} Reps`;
    ctx.fillText(fitText(heroSub, 908), 86, 750 + yShift);

    if (funEquivalence) {
      ctx.fillStyle = accentText;
      ctx.font = "700 28px 'JetBrains Mono', monospace";
      ctx.fillText(fitText(funEquivalence.toUpperCase(), 908), 86, 808 + yShift);
    }

    // 3 Stat Tiles Grid
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const tileY = 885 + yShift;
    const tileW = 286;
    const tileH = 190;
    const gap = 25;
    const tiles = [
      { label: "DURASI", value: durationFormatted },
      { label: "SET TUNTAS", value: `${totalCompletedSets} SET` },
      avgFormScore !== null
        ? { label: "AI FORM", value: `${avgFormScore}/100` }
        : { label: "TOTAL REPS", value: `${session.totalReps}` },
    ];

    tiles.forEach((tile, idx) => {
      const tx = 86 + idx * (tileW + gap);
      drawRoundedRect(tx, tileY, tileW, tileH, 16);
      ctx.fillStyle = cardBg;
      ctx.fill();
      ctx.strokeStyle = cardBorder;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = mutedText;
      ctx.font = "700 24px 'JetBrains Mono', monospace";
      ctx.fillText(tile.label, tx + 26, tileY + 56);

      ctx.fillStyle = primaryText;
      ctx.font = "900 58px 'Barlow Condensed', Impact, sans-serif";
      ctx.fillText(tile.value, tx + 26, tileY + 136);
    });

    if (isTransparent) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
    }

    // Exercise Breakdown
    const listStartY = 1155 + yShift;
    ctx.fillStyle = mutedText;
    ctx.font = "700 28px 'JetBrains Mono', monospace";
    ctx.fillText("HIGHLIGHT GERAKAN", 86, listStartY);

    session.exercises.slice(0, 5).forEach((ex, idx) => {
      const y = listStartY + 74 + idx * 78;
      const done = ex.sets.filter((s) => s.completed);
      const maxW = Math.max(0, ...done.map((s) => s.weight));

      ctx.fillStyle = primaryText;
      ctx.font = "700 36px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(fitText(ex.name, 640), 86, y);

      ctx.fillStyle = accentText;
      ctx.font = "700 30px 'JetBrains Mono', monospace";
      ctx.textAlign = "right";
      ctx.fillText(
        maxW > 0 ? `${done.length} SET · ${maxW} KG` : `${done.length} SET · BW`,
        994,
        y
      );
      ctx.textAlign = "left";
    });

    // Bottom Watermark
    ctx.fillStyle = mutedText;
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.fillText("PAKAT · FITNESS TRACKER", 86, 1840);
    if (session.prsBroken > 0) {
      ctx.fillStyle = accentText;
      ctx.textAlign = "right";
      ctx.fillText(`${session.prsBroken} REKOR BARU (PR)`, 994, 1840);
      ctx.textAlign = "left";
    }

    return canvas;
  };

  const generatePngBlob = async (theme: StoryTheme): Promise<Blob | null> => {
    const photoImg =
      theme === "transparent" && bgPhotoUrl ? await loadImageFromUrl(bgPhotoUrl) : null;
    const canvas = renderStoryCanvas(theme, photoImg);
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
      const hadCustomPhoto = storyTheme === "transparent" && Boolean(bgPhotoUrl);
      const blob = await generatePngBlob(storyTheme);
      if (!blob) return;
      const fileSuffix = hadCustomPhoto ? "foto-flexcard" : storyTheme;
      triggerDownload(blob, `pakat-story-${fileSuffix}.png`);
      if (hadCustomPhoto) {
        clearBgPhoto();
        toast.success("Flexcard berhasil diunduh. Foto sementara dihapus.");
      } else {
        toast.success("PNG 1080×1920 diunduh. Siap unggah ke IG Story.");
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareStory = async () => {
    setIsExporting(true);
    try {
      const hadCustomPhoto = storyTheme === "transparent" && Boolean(bgPhotoUrl);
      const blob = await generatePngBlob(storyTheme);
      const highlightText = isPureBodyweight
        ? `Total Repetisi: ${session.totalReps} reps`
        : `Angkatan Terberat: ${bestLift!.weight} kg × ${bestLift!.reps} · ${bestLift!.exerciseName}`;
      const shareText = `SESI SELESAI · PAKAT\n${highlightText}\nDurasi: ${durationFormatted} · ${totalCompletedSets} Set`;

      if (blob && typeof navigator !== "undefined" && navigator.share) {
        const fileSuffix = hadCustomPhoto ? "foto-flexcard" : storyTheme;
        const file = new File([blob], `pakat-story-${fileSuffix}.png`, { type: "image/png" });
        const canShareFile =
          typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

        if (canShareFile) {
          try {
            await navigator.share({
              title: "PAKAT IG Story",
              text: shareText,
              files: [file],
            });
            if (hadCustomPhoto) clearBgPhoto();
            return;
          } catch {
            return;
          }
        }
      }

      if (blob) {
        const fileSuffix = hadCustomPhoto ? "foto-flexcard" : storyTheme;
        triggerDownload(blob, `pakat-story-${fileSuffix}.png`);
        if (hadCustomPhoto) {
          clearBgPhoto();
          toast.success("Flexcard diunduh. Foto sementara dihapus.");
        } else {
          toast.success("PNG IG Story diunduh.");
        }
      }
    } finally {
      setIsExporting(false);
    }
  };

  const isVoltPreview = storyTheme === "volt";
  const isReceiptPreview = storyTheme === "receipt";
  const previewBgClass =
    storyTheme === "transparent"
      ? "bg-[repeating-conic-gradient(#1a1b20_0%_25%,#111216_0%_50%)] bg-[length:18px_18px] text-white"
      : isVoltPreview
      ? "bg-[#DFFF00] text-black"
      : isReceiptPreview
      ? "bg-[#F4F1EA] text-zinc-900 font-mono"
      : "bg-[#111113] text-white";

  return (
    <ResponsiveSheet
      open={Boolean(session)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Ringkasan Latihan IG Story"
      maxWidthClass="sm:max-w-md"
    >
        {/* Theme Switcher Header */}
        <div className="px-4 pt-3 sm:pt-4 pb-3.5 bg-[#111113] border-b border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#DFFF00]">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>RINGKASAN LATIHAN · IG STORY 9:16</span>
            </div>
            <button
              onClick={onClose}
              aria-label="Tutup Ringkasan"
              className="p-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-700/80 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STORY_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStoryTheme(t.id)}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-metric font-bold uppercase tracking-wide border transition-colors ${
                  storyTheme === t.id
                    ? "bg-[#DFFF00] text-black border-[#DFFF00]"
                    : "bg-[#14151A] text-zinc-300 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {storyTheme === "transparent" ? (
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
                  className="flex-1 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-dashed border-zinc-700 hover:border-[#DFFF00]/60 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors"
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
          ) : (
            <p className="text-[11px] text-zinc-400">
              {STORY_THEMES.find((t) => t.id === storyTheme)?.hint}
            </p>
          )}
        </div>

        {/* Live Preview Card */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1 bg-[#080808]">
          {isReceiptPreview ? (
            /* RECEIPT / STRUK GYM PREVIEW */
            <div className={`rounded-2xl p-5 border border-zinc-300 shadow-lg ${previewBgClass} space-y-3.5`}>
              <div className="text-center space-y-0.5">
                <div className="inline-flex items-center gap-1.5 font-metric text-xl font-black tracking-tight text-zinc-950">
                  <Receipt className="w-4 h-4" />
                  <span>PAKAT</span>
                </div>
                <p className="text-[10px] uppercase tracking-widest text-zinc-500">
                  STRUK BUKTI LATIHAN · {dateLabel} • {timeLabel}
                </p>
              </div>

              <div className="border-t border-dashed border-zinc-400 pt-2.5 text-[11px] space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-500">SESI</span>
                  <span className="font-bold text-zinc-900 truncate max-w-[65%]">{sessionTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">DURASI</span>
                  <span className="font-bold text-zinc-900">{durationFormatted}</span>
                </div>
                {targetMuscles.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">OTOT</span>
                    <span className="font-bold text-zinc-900 truncate max-w-[65%]">
                      {targetMuscles.slice(0, 3).join(", ")}
                    </span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-zinc-400 pt-2.5 space-y-1.5 text-[11px]">
                <div className="flex justify-between text-[10px] text-zinc-500 font-bold">
                  <span>GERAKAN</span>
                  <span>SET / BEBAN</span>
                </div>
                {session.exercises.slice(0, 6).map((ex, i) => {
                  const done = ex.sets.filter((s) => s.completed);
                  const maxW = Math.max(0, ...done.map((s) => s.weight));
                  return (
                    <div key={ex.id} className="flex justify-between gap-2">
                      <span className="truncate font-semibold text-zinc-900">
                        {String(i + 1).padStart(2, "0")} {ex.name}
                      </span>
                      <span className="shrink-0 font-bold text-zinc-900">
                        {maxW > 0 ? `${done.length}×${maxW}kg` : `${done.length} SET`}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-dashed border-zinc-400 pt-2.5 space-y-1 text-xs">
                <div className="flex justify-between font-black text-zinc-950">
                  <span>{isPureBodyweight ? "TOTAL REPETISI" : "ANGKATAN TERBERAT"}</span>
                  <span>
                    {isPureBodyweight
                      ? `${session.totalReps} REPS`
                      : `${bestLift!.weight} KG × ${bestLift!.reps}`}
                  </span>
                </div>
                {funEquivalence && (
                  <p className="text-[10px] text-zinc-600">{funEquivalence}</p>
                )}
              </div>

              {/* Mini Barcode */}
              <div className="border-t border-dashed border-zinc-400 pt-3 flex flex-col items-center gap-1.5">
                <div className="flex items-stretch justify-center gap-[2px] h-8 w-full px-6">
                  {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 2, 4, 2, 1, 3].map((w, i) => (
                    <span
                      key={i}
                      className="bg-zinc-900 inline-block"
                      style={{ width: `${w * 2}px` }}
                    />
                  ))}
                </div>
                <span className="text-[9px] tracking-[0.2em] text-zinc-500 uppercase">
                  LUNAS · KERINGAT TERBAYAR TUNTAS
                </span>
              </div>
            </div>
          ) : (
            /* STIKER / EDITORIAL / VOLT PREVIEW */
            <div
              className={`rounded-2xl p-5 border ${
                isVoltPreview ? "border-black/15" : "border-zinc-800"
              } ${previewBgClass} relative overflow-hidden`}
            >
              {storyTheme === "transparent" && bgPhotoUrl && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bgPhotoUrl}
                    alt="Foto latar sementara"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/35 to-black/80 pointer-events-none" />
                </>
              )}

              {/* Top Brand Row */}
              <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                <span className={isVoltPreview ? "text-black" : "text-[#DFFF00]"}>PAKAT</span>
                <span className={isVoltPreview ? "text-black/65" : "text-zinc-400"}>
                  {dateLabel.toUpperCase()}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    className={`font-metric text-2xl sm:text-3xl font-black uppercase leading-none ${
                      isVoltPreview ? "text-black" : "text-white"
                    }`}
                  >
                    {sessionTitle}
                  </h2>
                  {session.prsBroken > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                        isVoltPreview
                          ? "bg-black text-[#DFFF00]"
                          : "bg-[#DFFF00]/20 text-[#DFFF00] border border-[#DFFF00]/40"
                      }`}
                    >
                      {session.prsBroken} REKOR BARU
                    </span>
                  )}
                </div>

                {targetMuscles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {targetMuscles.slice(0, 4).map((muscle) => (
                      <span
                        key={muscle}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${
                          isVoltPreview
                            ? "bg-black/10 text-black"
                            : "bg-white/10 text-zinc-200 border border-white/10"
                        }`}
                      >
                        {muscle}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* HERO FLEX STAT */}
              <div className="pt-1 space-y-1">
                <div
                  className={`text-[10px] font-mono font-bold uppercase tracking-widest flex items-center gap-1.5 ${
                    isVoltPreview ? "text-black/65" : "text-zinc-400"
                  }`}
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>{isPureBodyweight ? "Total Repetisi Tuntas" : "Angkatan Terberat"}</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-metric text-6xl font-black leading-none tracking-tight">
                    {isPureBodyweight
                      ? session.totalReps.toLocaleString("id-ID")
                      : bestLift!.weight}
                  </span>
                  <span
                    className={`font-metric text-2xl font-black ${
                      isVoltPreview ? "text-black" : "text-[#DFFF00]"
                    }`}
                  >
                    {isPureBodyweight ? "REPS" : "KG"}
                  </span>
                </div>
                <p
                  className={`text-xs font-semibold ${
                    isVoltPreview ? "text-black/80" : "text-zinc-200"
                  }`}
                >
                  {isPureBodyweight
                    ? `Bodyweight Session · ${session.exercises.length} Gerakan`
                    : `${bestLift!.exerciseName} · ${bestLift!.reps} Reps`}
                </p>
                {funEquivalence && (
                  <p
                    className={`text-[11px] font-mono font-bold pt-0.5 ${
                      isVoltPreview ? "text-black/70" : "text-[#DFFF00]"
                    }`}
                  >
                    {funEquivalence}
                  </p>
                )}
              </div>

              {/* 3 Stat Tiles */}
              <div className="grid grid-cols-3 gap-2">
                <div
                  className={`rounded-xl p-2.5 border ${
                    isVoltPreview
                      ? "bg-black/10 border-black/15"
                      : "bg-white/5 border-white/10"
                  }`}
                >
                  <div
                    className={`text-[9px] font-mono font-bold uppercase flex items-center gap-1 ${
                      isVoltPreview ? "text-black/65" : "text-zinc-400"
                    }`}
                  >
                    <Clock className="w-3 h-3" /> Durasi
                  </div>
                  <div className="font-metric text-xl font-black mt-0.5">{durationFormatted}</div>
                </div>

                <div
                  className={`rounded-xl p-2.5 border ${
                    isVoltPreview
                      ? "bg-black/10 border-black/15"
                      : "bg-white/5 border-white/10"
                  }`}
                >
                  <div
                    className={`text-[9px] font-mono font-bold uppercase flex items-center gap-1 ${
                      isVoltPreview ? "text-black/65" : "text-zinc-400"
                    }`}
                  >
                    <LayoutGrid className="w-3 h-3" /> Set
                  </div>
                  <div className="font-metric text-xl font-black mt-0.5">{totalCompletedSets} SET</div>
                </div>

                <div
                  className={`rounded-xl p-2.5 border ${
                    isVoltPreview
                      ? "bg-black/10 border-black/15"
                      : "bg-white/5 border-white/10"
                  }`}
                >
                  <div
                    className={`text-[9px] font-mono font-bold uppercase flex items-center gap-1 ${
                      isVoltPreview ? "text-black/65" : "text-zinc-400"
                    }`}
                  >
                    <Activity className="w-3 h-3" /> {avgFormScore !== null ? "AI Form" : "Reps"}
                  </div>
                  <div className="font-metric text-xl font-black mt-0.5">
                    {avgFormScore !== null ? `${avgFormScore}/100` : session.totalReps}
                  </div>
                </div>
              </div>

              {/* Compact Exercise List */}
              <div
                className={`pt-3 border-t ${
                  isVoltPreview ? "border-black/15" : "border-white/10"
                } space-y-1.5`}
              >
                {session.exercises.slice(0, 4).map((ex) => {
                  const done = ex.sets.filter((s) => s.completed);
                  const maxW = Math.max(0, ...done.map((s) => s.weight));
                  return (
                    <div key={ex.id} className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium truncate">{ex.name}</span>
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          isVoltPreview ? "text-black" : "text-[#DFFF00]"
                        }`}
                      >
                        {maxW > 0 ? `${done.length} set · ${maxW}kg` : `${done.length} set · BW`}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div
                className={`text-[10px] font-mono uppercase tracking-widest flex items-center justify-between pt-1 ${
                  isVoltPreview ? "text-black/60" : "text-zinc-500"
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <Activity className="w-3 h-3" /> PAKAT
                </span>
                <span>FITNESS TRACKER</span>
              </div>
              </div>
            </div>
          )}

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
              className="py-3 px-3 rounded-2xl bg-[#DFFF00] hover:bg-[#e8ff4d] disabled:opacity-60 text-black font-metric font-black uppercase text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 transition-colors"
            >
              <Share2 className="w-4 h-4 stroke-[2.5]" />
              <span>Bagikan Story</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadStory}
              className="py-3 px-3 rounded-2xl bg-[#15161B] hover:bg-[#1E2028] border border-zinc-700 disabled:opacity-60 text-white font-metric font-bold uppercase text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Unduh PNG</span>
            </button>
          </div>

          {programHref && onGoToProgram ? (
            <button
              type="button"
              onClick={onGoToProgram}
              className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Calendar className="w-4 h-4" />
              <span>Kembali ke Jadwal Program</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white font-semibold text-xs transition-colors"
            >
              Tutup Ringkasan
            </button>
          )}
        </div>
    </ResponsiveSheet>
  );
};
