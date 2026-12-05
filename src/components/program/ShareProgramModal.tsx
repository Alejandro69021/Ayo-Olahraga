"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Download, Link2, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { GOAL_LABEL_ID, type ProgramPlan } from "@/lib/program/program-types";
import {
  buildProgramShareUrl,
  decodeProgramShareCode,
  encodeProgramShareCode,
} from "@/lib/program/share";

interface ShareProgramModalProps {
  open: boolean;
  mode: "share" | "import";
  plan: ProgramPlan | null;
  onClose: () => void;
  onImportPlan: (imported: ProgramPlan) => Promise<void>;
}

export const ShareProgramModal: React.FC<ShareProgramModalProps> = ({
  open,
  mode,
  plan,
  onClose,
  onImportPlan,
}) => {
  const [activeMode, setActiveMode] = useState<"share" | "import">(mode);
  const [copiedType, setCopiedType] = useState<"url" | "code" | null>(null);
  const [importInput, setImportInput] = useState<string>("");
  const [importError, setImportError] = useState<string>("");
  const [isImporting, setIsImporting] = useState<boolean>(false);

  React.useEffect(() => {
    if (open) {
      setActiveMode(mode);
      setCopiedType(null);
      setImportError("");
    }
  }, [open, mode]);

  const shareCode = useMemo(
    () => (plan ? encodeProgramShareCode(plan) : ""),
    [plan]
  );

  const shareUrl = useMemo(() => {
    if (!plan) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://lockin.app";
    return buildProgramShareUrl(plan, origin);
  }, [plan]);

  const parsedPreview = useMemo(() => {
    if (!importInput.trim()) return null;
    return decodeProgramShareCode(importInput);
  }, [importInput]);

  if (!open) return null;

  const handleCopy = async (text: string, kind: "url" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      toast.success(
        kind === "url"
          ? "Tautan program berhasil disalin."
          : "Kode program berhasil disalin."
      );
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      toast.error("Gagal menyalin ke clipboard.");
    }
  };

  const handleNativeShare = async () => {
    if (!plan || !shareUrl) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `LOCKIN · ${plan.name}`,
          text: `Coba program latihan ${plan.daysPerWeek} hari ini di LOCKIN`,
          url: shareUrl,
        });
      } catch {
        // Pengguna membatalkan dialog share
      }
    } else {
      await handleCopy(shareUrl, "url");
    }
  };

  const handleConfirmImport = async () => {
    const decoded = decodeProgramShareCode(importInput);
    if (!decoded) {
      setImportError("Tautan atau kode program tidak valid. Pastikan salinan lengkap.");
      return;
    }
    setIsImporting(true);
    setImportError("");
    try {
      await onImportPlan(decoded);
      setImportInput("");
      onClose();
    } catch {
      setImportError("Gagal menyimpan program ke perangkat.");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bagikan dan Impor Program"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#111113] border border-white/[0.1] rounded-3xl p-5 space-y-4 text-zinc-100"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-[#DFFF00]">
              <Share2 className="w-3.5 h-3.5" />
              <span>Berbagi Rutinitas LOCKIN</span>
            </div>
            <h3 className="font-metric text-lg font-extrabold uppercase text-white">
              {activeMode === "share" ? "Bagikan Program" : "Impor Program Teman"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog berbagi"
            className="p-2 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
          <button
            type="button"
            disabled={!plan}
            onClick={() => setActiveMode("share")}
            className={`py-2 rounded-lg text-xs font-metric font-bold uppercase tracking-wider transition-colors disabled:opacity-40 ${
              activeMode === "share"
                ? "bg-[#DFFF00] text-black"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Bagikan
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("import")}
            className={`py-2 rounded-lg text-xs font-metric font-bold uppercase tracking-wider transition-colors ${
              activeMode === "import"
                ? "bg-[#DFFF00] text-black"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Impor Kode
          </button>
        </div>

        {activeMode === "share" && plan ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-zinc-950/80 border border-zinc-800 p-3.5 space-y-1">
              <div className="text-sm font-bold text-white">{plan.name}</div>
              <p className="text-xs text-zinc-400">
                {GOAL_LABEL_ID[plan.goal]} · {plan.level} · {plan.daysPerWeek} hari/minggu · {plan.mesocycleWeeks} minggu
              </p>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Kirim tautan atau kode di bawah ke teman gym. Program akan langsung terbuka tanpa perlu login atau server tambahan.
            </p>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleCopy(shareUrl, "url")}
                className="w-full py-3 px-4 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-black font-metric font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
              >
                {copiedType === "url" ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                <span>
                  {copiedType === "url" ? "Tautan Tersalin" : "Salin Tautan Program"}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(shareCode, "code")}
                  className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copiedType === "code" ? (
                    <Check className="w-3.5 h-3.5 text-[#DFFF00]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  )}
                  <span>{copiedType === "code" ? "Kode Disalin" : "Salin Kode"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#DFFF00]" />
                  <span>Kirim Langsung</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-zinc-400 leading-relaxed">
              Tempel tautan berbagi atau kode berawalan <code className="text-[#DFFF00]">LOCKIN1_</code> dari temanmu untuk langsung mengaktifkan jadwalnya.
            </p>

            <textarea
              rows={3}
              value={importInput}
              onChange={(e) => {
                setImportInput(e.target.value);
                setImportError("");
              }}
              placeholder="Tempel tautan atau kode LOCKIN1_... di sini"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#DFFF00]"
            />

            {parsedPreview && (
              <div className="rounded-xl bg-[#DFFF00]/10 border border-[#DFFF00]/40 p-3 space-y-1">
                <div className="text-[10px] font-metric font-bold uppercase tracking-wider text-[#DFFF00]">
                  Pratinjau Siap Impor
                </div>
                <div className="text-sm font-bold text-white">{parsedPreview.name}</div>
                <p className="text-xs text-zinc-300">
                  {GOAL_LABEL_ID[parsedPreview.goal]} · {parsedPreview.level} · {parsedPreview.daysPerWeek} hari/minggu · {parsedPreview.mesocycleWeeks} minggu
                </p>
              </div>
            )}

            {importError && (
              <p className="text-xs font-semibold text-rose-300">{importError}</p>
            )}

            <button
              type="button"
              disabled={isImporting || !importInput.trim()}
              onClick={handleConfirmImport}
              className="w-full py-3 px-4 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] disabled:opacity-50 text-black font-metric font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>{isImporting ? "Menyimpan..." : "Simpan & Aktifkan Program"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
