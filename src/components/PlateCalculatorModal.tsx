"use client";

import React, { useMemo, useState } from "react";
import { Calculator, Check, Minus, Plus, X } from "lucide-react";
import { calculateBarbellPlates } from "@/lib/workout-logging";

interface PlateCalculatorModalProps {
  open: boolean;
  initialWeightKg: number;
  exerciseName: string;
  onClose: () => void;
  onApplyWeight?: (weightKg: number) => void;
}

const BAR_OPTIONS = [
  { kg: 20, label: "Bar 20 kg" },
  { kg: 15, label: "Bar 15 kg" },
  { kg: 10, label: "Bar 10 kg" },
  { kg: 0, label: "Tanpa Bar" },
];

const PLATE_STYLE: Record<number, { height: string; color: string }> = {
  20: { height: "h-16", color: "bg-[#DFFF00] text-black border-[#DFFF00]" },
  15: { height: "h-14", color: "bg-amber-400 text-black border-amber-300" },
  10: { height: "h-12", color: "bg-emerald-400 text-black border-emerald-300" },
  5: { height: "h-10", color: "bg-zinc-200 text-black border-white" },
  2.5: { height: "h-8", color: "bg-zinc-500 text-white border-zinc-400" },
  1.25: { height: "h-7", color: "bg-zinc-700 text-zinc-100 border-zinc-500" },
};

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  open,
  initialWeightKg,
  exerciseName,
  onClose,
  onApplyWeight,
}) => {
  const [targetWeight, setTargetWeight] = useState<number>(
    initialWeightKg > 0 ? initialWeightKg : 40
  );
  const [barWeight, setBarWeight] = useState<number>(20);

  React.useEffect(() => {
    if (open) {
      setTargetWeight(initialWeightKg > 0 ? initialWeightKg : 40);
    }
  }, [open, initialWeightKg]);

  const result = useMemo(
    () => calculateBarbellPlates(targetWeight, barWeight),
    [targetWeight, barWeight]
  );

  if (!open) return null;

  const expandedPlates: number[] = [];
  result.perSide.forEach((p) => {
    for (let i = 0; i < p.count; i++) {
      expandedPlates.push(p.weight);
    }
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kalkulator Piringan Beban"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#111113] border border-white/[0.1] rounded-3xl p-5 space-y-4 text-zinc-100"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="space-y-0.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-metric font-bold uppercase tracking-widest text-[#DFFF00]">
              <Calculator className="w-3.5 h-3.5" />
              <span>Kalkulator Piringan</span>
            </div>
            <h3 className="font-metric text-lg font-extrabold uppercase text-white truncate">
              {exerciseName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kalkulator piringan"
            className="p-2 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pilih Berat Bar */}
        <div className="space-y-1.5">
          <span className="text-[10px] font-metric font-bold uppercase tracking-wider text-zinc-400">
            Berat Batang Barbel
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {BAR_OPTIONS.map((opt) => (
              <button
                key={opt.kg}
                type="button"
                onClick={() => setBarWeight(opt.kg)}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                  barWeight === opt.kg
                    ? "bg-[#DFFF00]/15 border-[#DFFF00] text-[#DFFF00]"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input Target Total */}
        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTargetWeight((w) => Math.max(0, Number((w - 2.5).toFixed(1))))}
            aria-label="Kurangi 2.5 kg"
            className="w-11 h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white"
          >
            <Minus className="w-4 h-4" />
          </button>
          <div className="text-center">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              Target Total
            </div>
            <div className="font-metric text-3xl font-black text-white tabular-nums">
              {targetWeight} <span className="text-base text-[#DFFF00]">KG</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTargetWeight((w) => Number((w + 2.5).toFixed(1)))}
            aria-label="Tambah 2.5 kg"
            className="w-11 h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Visualisasi Lengan Barbel Per Sisi */}
        <div className="rounded-2xl bg-[#0A0B0E] border border-zinc-800/80 p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="font-semibold text-zinc-200">Piringan per sisi</span>
            <span className="font-mono text-[#DFFF00]">
              Tercapai: {result.achievableWeightKg} kg
            </span>
          </div>

          <div className="h-20 flex items-center justify-center">
            {result.barOnly ? (
              <div className="text-xs text-zinc-400 text-center">
                Cukup batang barbel saja tanpa piringan tambahan.
              </div>
            ) : (
              <div className="flex items-center">
                <div className="w-10 h-2.5 bg-zinc-500 rounded-l-full" />
                <div className="w-2.5 h-6 bg-zinc-400 rounded-sm mr-0.5" />
                <div className="flex items-center gap-1">
                  {expandedPlates.slice(0, 8).map((pw, idx) => {
                    const style = PLATE_STYLE[pw] ?? {
                      height: "h-8",
                      color: "bg-zinc-600 text-white border-zinc-500",
                    };
                    return (
                      <div
                        key={`${pw}-${idx}`}
                        className={`${style.height} min-w-[26px] px-1 rounded-md border flex items-center justify-center text-[10px] font-mono font-black ${style.color}`}
                      >
                        {pw}
                      </div>
                    );
                  })}
                </div>
                <div className="w-8 h-2.5 bg-zinc-600 rounded-r-full ml-0.5" />
              </div>
            )}
          </div>

          {result.perSide.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-800/80">
              {result.perSide.map((item) => (
                <span
                  key={item.weight}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-mono font-semibold text-zinc-200"
                >
                  {item.count} × {item.weight} kg
                </span>
              ))}
            </div>
          )}

          {result.remainderPerSideKg > 0 && (
            <p className="text-[11px] text-amber-300">
              Sisa {result.remainderPerSideKg} kg per sisi tidak terbagi dengan piringan standar.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-metric font-bold uppercase tracking-wider text-zinc-300"
          >
            Tutup
          </button>
          {onApplyWeight && (
            <button
              type="button"
              onClick={() => {
                onApplyWeight(result.achievableWeightKg);
                onClose();
              }}
              className="flex-1 py-3 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-black text-xs font-metric font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Terapkan {result.achievableWeightKg} kg</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
