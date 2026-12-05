"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  ScanBarcode,
  Search,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Utensils,
  X,
  Upload,
} from "lucide-react";
import {
  LOCAL_FOOD_CATALOG,
  computeDailyNutritionTotals,
  createFoodLogEntry,
  getTodayDateKey,
  loadFoodLog,
  saveFoodLog,
  scaleNutrition,
  searchLocalFoodCatalog,
  type FoodLogEntry,
  type FoodScanResult,
} from "@/lib/nutrition/food-log";
import {
  lookupBarcodeOpenFoodFacts,
  searchOpenFoodFacts,
} from "@/lib/nutrition/open-food-facts";

interface CalorieScannerTabProps {
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  onEditTarget?: () => void;
}

type ScannerMode = "photo" | "barcode" | "search";

const PORTION_MULTIPLIERS = [0.5, 1, 1.5, 2];

const SOURCE_LABELS: Record<FoodLogEntry["source"], string> = {
  "ai-photo": "Scan Foto",
  barcode: "Barcode",
  search: "Katalog",
  manual: "Manual",
};

async function resizeImageToJpegBase64(
  file: File,
  maxSide: number = 1024
): Promise<{ base64: string; previewUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser tidak mendukung pemrosesan gambar."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        const base64 = dataUrl.split(",")[1] || "";
        resolve({ base64, previewUrl: dataUrl, mimeType: "image/jpeg" });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const CalorieScannerTab: React.FC<CalorieScannerTabProps> = ({
  targetCalories,
  targetProtein,
  targetCarbs,
  targetFat,
  onEditTarget,
}) => {
  const [mode, setMode] = useState<ScannerMode>("photo");
  const [entries, setEntries] = useState<FoodLogEntry[]>([]);
  const [todayKey] = useState<string>(() => getTodayDateKey());

  // Photo AI scan state
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [scanningPhoto, setScanningPhoto] = useState<boolean>(false);
  const [scanError, setScanError] = useState<{ code?: string; message: string } | null>(null);
  const [scanResult, setScanResult] = useState<FoodScanResult | null>(null);
  const [portionMultiplier, setPortionMultiplier] = useState<number>(1);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  // Barcode scan state
  const [barcodeInput, setBarcodeInput] = useState<string>("");
  const [loadingBarcode, setLoadingBarcode] = useState<boolean>(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [barcodeDetectorSupported, setBarcodeDetectorSupported] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanRafRef = useRef<number | null>(null);

  // Search & Manual state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [onlineResults, setOnlineResults] = useState<FoodScanResult[]>([]);
  const [searchingOnline, setSearchingOnline] = useState<boolean>(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState<boolean>(false);
  const [manualName, setManualName] = useState<string>("");
  const [manualCalories, setManualCalories] = useState<string>("");
  const [manualProtein, setManualProtein] = useState<string>("");
  const [manualCarbs, setManualCarbs] = useState<string>("");
  const [manualFat, setManualFat] = useState<string>("");

  useEffect(() => {
    setEntries(loadFoodLog());
    if (typeof window !== "undefined" && "BarcodeDetector" in window) {
      setBarcodeDetectorSupported(true);
    }
  }, []);

  const stopBarcodeCamera = () => {
    if (scanRafRef.current !== null) {
      cancelAnimationFrame(scanRafRef.current);
      scanRafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopBarcodeCamera();
    };
  }, []);

  useEffect(() => {
    if (mode !== "barcode") {
      stopBarcodeCamera();
    }
  }, [mode]);

  const todayEntries = useMemo(
    () => entries.filter((e) => e.dateKey === todayKey),
    [entries, todayKey]
  );

  const dailyTotals = useMemo(
    () => computeDailyNutritionTotals(entries, todayKey),
    [entries, todayKey]
  );

  const localCatalogResults = useMemo(
    () => searchLocalFoodCatalog(searchQuery),
    [searchQuery]
  );

  const addEntryToLog = (scan: FoodScanResult, multiplier: number = 1) => {
    const newEntry = createFoodLogEntry(scan, multiplier);
    const updated = [newEntry, ...entries];
    setEntries(updated);
    saveFoodLog(updated);
    setSavedFeedback(`${newEntry.name} ditambahkan ke asupan hari ini.`);
    setTimeout(() => setSavedFeedback(null), 3000);
  };

  const handleRemoveEntry = (id: string) => {
    const updated = entries.filter((e) => e.id !== id);
    setEntries(updated);
    saveFoodLog(updated);
  };

  const handleResetToday = () => {
    const updated = entries.filter((e) => e.dateKey !== todayKey);
    setEntries(updated);
    saveFoodLog(updated);
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setScanError(null);
    setScanResult(null);
    setPortionMultiplier(1);
    setScanningPhoto(true);

    try {
      const { base64, previewUrl, mimeType } = await resizeImageToJpegBase64(file);
      setPhotoPreview(previewUrl);

      const res = await fetch("/api/scan-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });

      const data = (await res.json()) as Partial<FoodScanResult> & {
        code?: string;
        error?: string;
      };

      if (!res.ok) {
        setScanError({
          code: data.code,
          message: data.error || "Gagal menganalisis foto makanan.",
        });
        return;
      }

      setScanResult({
        dishName: data.dishName || "Makanan Terdeteksi",
        portionLabel: data.portionLabel || "1 porsi",
        confidence: data.confidence || "sedang",
        source: "ai-photo",
        calories: Number(data.calories) || 0,
        protein: Number(data.protein) || 0,
        carbs: Number(data.carbs) || 0,
        fat: Number(data.fat) || 0,
        items: Array.isArray(data.items) ? data.items : [],
        notes: data.notes,
      });
    } catch (err) {
      setScanError({
        message:
          err instanceof Error
            ? err.message
            : "Gagal memproses gambar. Coba unggah ulang.",
      });
    } finally {
      setScanningPhoto(false);
    }
  };

  const handleLookupBarcode = async (codeToLookup?: string) => {
    const target = (codeToLookup ?? barcodeInput).trim();
    if (!target) return;

    setBarcodeError(null);
    setScanResult(null);
    setPortionMultiplier(1);
    setLoadingBarcode(true);

    try {
      const found = await lookupBarcodeOpenFoodFacts(target);
      if (!found) {
        setBarcodeError(
          "Produk tidak ditemukan di Open Food Facts. Coba cari manual atau gunakan Scan Foto AI."
        );
        return;
      }
      setScanResult(found);
    } catch (err) {
      setBarcodeError(
        err instanceof Error ? err.message : "Gagal memeriksa barcode produk."
      );
    } finally {
      setLoadingBarcode(false);
    }
  };

  const startBarcodeCamera = async () => {
    setBarcodeError(null);
    if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
      setBarcodeError(
        "Browser ini belum mendukung deteksi barcode kamera otomatis. Ketik angka barcode di bawah."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      requestAnimationFrame(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const DetectorCtor = (window as unknown as {
          BarcodeDetector: new (opts?: { formats?: string[] }) => {
            detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }).BarcodeDetector;

        const detector = new DetectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
        });

        const tick = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const code = barcodes[0]?.rawValue;
            if (code) {
              setBarcodeInput(code);
              stopBarcodeCamera();
              await handleLookupBarcode(code);
              return;
            }
          } catch {
            // Keep scanning frames silently
          }
          scanRafRef.current = requestAnimationFrame(tick);
        };

        scanRafRef.current = requestAnimationFrame(tick);
      });
    } catch {
      stopBarcodeCamera();
      setBarcodeError(
        "Izin kamera ditolak atau kamera tidak tersedia. Kamu tetap bisa ketik nomor barcode secara manual."
      );
    }
  };

  const handleOnlineSearch = async () => {
    if (searchQuery.trim().length < 2) return;
    setOnlineError(null);
    setSearchingOnline(true);
    try {
      const results = await searchOpenFoodFacts(searchQuery);
      setOnlineResults(results);
      if (results.length === 0) {
        setOnlineError("Tidak ada produk kemasan yang cocok di Open Food Facts.");
      }
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : "Gagal mencari produk online."
      );
    } finally {
      setSearchingOnline(false);
    }
  };

  const handleAddManualMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = manualName.trim();
    const cal = Math.round(Number(manualCalories) || 0);
    if (!trimmedName || cal <= 0) return;

    addEntryToLog({
      dishName: trimmedName,
      portionLabel: "1 porsi",
      source: "manual",
      calories: cal,
      protein: Math.round(Number(manualProtein) || 0),
      carbs: Math.round(Number(manualCarbs) || 0),
      fat: Math.round(Number(manualFat) || 0),
    });

    setManualName("");
    setManualCalories("");
    setManualProtein("");
    setManualCarbs("");
    setManualFat("");
    setShowManualForm(false);
  };

  const safeTargetCalories = Math.max(1, targetCalories);
  const caloriePct = Math.min(100, Math.round((dailyTotals.calories / safeTargetCalories) * 100));
  const remainingCalories = targetCalories - dailyTotals.calories;
  const scaledPreview = scanResult ? scaleNutrition(scanResult, portionMultiplier) : null;

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* MOBILE-ONLY COMPACT DAILY CALORIE STRIP */}
      <div className="lg:hidden p-3.5 rounded-2xl bg-[#161619] border border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-metric text-xl font-black text-white tabular-nums leading-none">
              {dailyTotals.calories.toLocaleString("id-ID")}
            </span>
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
              / {targetCalories.toLocaleString("id-ID")} kkal
            </span>
          </div>
          <span
            className={`text-[11px] font-mono font-semibold tabular-nums ${
              remainingCalories >= 0 ? "text-[#DFFF00]" : "text-amber-400"
            }`}
          >
            {remainingCalories >= 0
              ? `Sisa ${remainingCalories.toLocaleString("id-ID")} kkal`
              : `Lebih ${Math.abs(remainingCalories).toLocaleString("id-ID")} kkal`}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#0F0F11]">
          <div
            className={`h-full transition-all duration-300 ${
              remainingCalories >= 0 ? "bg-[#DFFF00]" : "bg-amber-400"
            }`}
            style={{ width: `${caloriePct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
      {/* LEFT COLUMN: SCANNER & INPUT WORKSPACE */}
      <div className="lg:col-span-7 p-3.5 sm:p-5 rounded-2xl bg-[#161619] border border-white/[0.08] space-y-4">
        {/* Restrained Neutral Mode Switcher (no competing yellow) */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0F0F11] border border-white/[0.07]">
          <button
            type="button"
            onClick={() => {
              setMode("photo");
              setScanResult(null);
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-1.5 sm:px-2 min-h-[42px] sm:min-h-[38px] rounded-lg text-[11px] sm:text-xs font-metric font-bold uppercase tracking-wide transition-colors border ${
              mode === "photo"
                ? "bg-zinc-800 text-white border-white/15"
                : "border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03]"
            }`}
          >
            <Camera className={`w-3.5 h-3.5 shrink-0 ${mode === "photo" ? "text-[#DFFF00]" : ""}`} />
            <span>Scan Foto</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("barcode");
              setScanResult(null);
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-1.5 sm:px-2 min-h-[42px] sm:min-h-[38px] rounded-lg text-[11px] sm:text-xs font-metric font-bold uppercase tracking-wide transition-colors border ${
              mode === "barcode"
                ? "bg-zinc-800 text-white border-white/15"
                : "border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03]"
            }`}
          >
            <ScanBarcode className={`w-3.5 h-3.5 shrink-0 ${mode === "barcode" ? "text-[#DFFF00]" : ""}`} />
            <span>Barcode</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("search");
              setScanResult(null);
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 sm:py-2 px-1.5 sm:px-2 min-h-[42px] sm:min-h-[38px] rounded-lg text-[11px] sm:text-xs font-metric font-bold uppercase tracking-wide transition-colors border ${
              mode === "search"
                ? "bg-zinc-800 text-white border-white/15"
                : "border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03]"
            }`}
          >
            <Search className={`w-3.5 h-3.5 shrink-0 ${mode === "search" ? "text-[#DFFF00]" : ""}`} />
            <span>Cari Cepat</span>
          </button>
        </div>

        {/* Saved Toast Banner */}
        {savedFeedback && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedFeedback}</span>
          </div>
        )}

        {/* MODE 1: SCAN FOTO AI */}
        {mode === "photo" && (
          <div className="space-y-4">
            <div className="p-4 sm:p-6 rounded-2xl bg-[#111113] border border-dashed border-white/15 hover:border-[#DFFF00]/45 transition-colors text-center space-y-3.5">
              {photoPreview ? (
                <div className="relative max-w-xs mx-auto rounded-xl overflow-hidden border border-white/10">
                  <img
                    src={photoPreview}
                    alt="Pratinjau makanan"
                    className="w-full max-h-52 object-cover"
                  />
                  {!scanningPhoto && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoPreview(null);
                        setScanResult(null);
                        setScanError(null);
                      }}
                      className="absolute top-2 right-2 p-2 rounded-lg bg-black/75 text-white hover:bg-black"
                      title="Hapus foto"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[#18181B] border border-white/10 text-[#DFFF00] flex items-center justify-center mx-auto">
                  <Camera className="w-5 h-5" />
                </div>
              )}

              <div>
                <h4 className="text-sm font-bold text-white">
                  Scan Foto Makanan untuk Hitung Kalori Otomatis
                </h4>
                <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto leading-relaxed">
                  Cocok untuk nasi padang, ayam geprek, masakan rumah, minuman kafe, hingga makanan internasional.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
                <label className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 min-h-[44px] rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-black font-metric font-extrabold text-xs uppercase tracking-wider cursor-pointer transition-colors">
                  <Camera className="w-4 h-4" />
                  <span>{scanningPhoto ? "Menganalisis..." : "Ambil Foto"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoFileChange}
                    disabled={scanningPhoto}
                    className="hidden"
                  />
                </label>

                <label className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 min-h-[44px] rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-white/10 text-zinc-200 font-metric font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-[#DFFF00]" />
                  <span>Unggah Gambar</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoFileChange}
                    disabled={scanningPhoto}
                    className="hidden"
                  />
                </label>
              </div>

              {scanningPhoto && (
                <div className="inline-flex items-center gap-2 text-xs text-[#DFFF00] font-mono pt-1">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mendeteksi hidangan dan menghitung estimasi kalori...</span>
                </div>
              )}
            </div>

            {scanError && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{scanError.message}</p>
                </div>
                {scanError.code === "MISSING_API_KEY" && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setMode("barcode")}
                      className="px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-bold text-[11px]"
                    >
                      Coba Scan Barcode
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("search")}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-[11px]"
                    >
                      Buka Cari Cepat
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* MODE 2: SCAN BARCODE */}
        {mode === "barcode" && (
          <div className="space-y-3.5">
            <div className="p-4 rounded-2xl bg-[#111113] border border-white/[0.06] space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h4 className="text-sm font-bold text-white">
                    Scan Barcode Kemasan Gratis
                  </h4>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Data nutrisi resmi produk minimarket dari Open Food Facts.
                  </p>
                </div>

                {barcodeDetectorSupported && (
                  <button
                    type="button"
                    onClick={cameraActive ? stopBarcodeCamera : startBarcodeCamera}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-metric font-bold uppercase tracking-wide transition-colors shrink-0 ${
                      cameraActive
                        ? "bg-rose-500/20 border border-rose-500/40 text-rose-300"
                        : "bg-[#18181B] hover:bg-zinc-800 border border-white/10 text-zinc-100"
                    }`}
                  >
                    <ScanBarcode className="w-3.5 h-3.5 text-[#DFFF00]" />
                    <span>{cameraActive ? "Tutup Kamera" : "Kamera"}</span>
                  </button>
                )}
              </div>

              {cameraActive && (
                <div className="relative rounded-xl overflow-hidden bg-black border border-[#DFFF00]/40">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-48 object-cover"
                  />
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-52 h-20 rounded-lg border-2 border-[#DFFF00] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                  </div>
                  <span className="absolute bottom-2 inset-x-0 text-center text-[11px] font-mono text-[#DFFF00]">
                    Arahkan garis ke barcode kemasan...
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleLookupBarcode();
                  }}
                  placeholder="Ketik angka barcode EAN-13, misal 8992761136024"
                  className="flex-1 bg-[#18181B] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#DFFF00]"
                />
                <button
                  type="button"
                  onClick={() => handleLookupBarcode()}
                  disabled={loadingBarcode || barcodeInput.trim().length < 6}
                  className="px-4 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] disabled:opacity-40 text-black font-metric font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors shrink-0"
                >
                  {loadingBarcode ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  <span>Cek Produk</span>
                </button>
              </div>

              {barcodeError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{barcodeError}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SHARED SCAN RESULT CARD */}
        {scanResult && scaledPreview && (mode === "photo" || mode === "barcode") && (
          <div className="p-4 rounded-2xl bg-[#12140F] border border-[#DFFF00]/45 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-metric font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30">
                    {SOURCE_LABELS[scanResult.source]}
                  </span>
                  {scanResult.confidence && (
                    <span className="text-[10px] font-mono text-zinc-400">
                      Akurasi: {scanResult.confidence}
                    </span>
                  )}
                </div>
                <h4 className="font-metric text-lg font-extrabold text-white mt-1.5 leading-snug">
                  {scanResult.dishName}
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Porsi dasar: {scanResult.portionLabel}
                </p>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <div className="font-metric text-2xl sm:text-3xl font-black text-[#DFFF00] tabular-nums leading-none">
                  {scaledPreview.calories} <span className="text-xs font-mono text-zinc-400">KKAL</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-300 mt-1 tabular-nums">
                  P {scaledPreview.protein}g · K {scaledPreview.carbs}g · L {scaledPreview.fat}g
                </div>
              </div>
            </div>

            {scanResult.items && scanResult.items.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-white/[0.08]">
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block">
                  Rincian Komponen Terdeteksi
                </span>
                {scanResult.items.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-2 text-xs py-1 px-2.5 rounded-lg bg-[#0E0E10]"
                  >
                    <span className="text-zinc-200 truncate">
                      {item.name}{" "}
                      <span className="text-zinc-500 font-mono">
                        · {Math.round(item.portionGrams * portionMultiplier)} g
                      </span>
                    </span>
                    <span className="font-mono text-zinc-300 shrink-0 tabular-nums">
                      {Math.round(item.calories * portionMultiplier)} kkal
                    </span>
                  </div>
                ))}
              </div>
            )}

            {scanResult.notes && (
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {scanResult.notes}
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <span className="text-[11px] text-zinc-400 mr-1 shrink-0">Porsi:</span>
                {PORTION_MULTIPLIERS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPortionMultiplier(m)}
                    className={`flex-1 sm:flex-none px-2.5 py-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded-lg text-xs font-mono font-bold border transition-colors ${
                      portionMultiplier === m
                        ? "bg-zinc-800 border-[#DFFF00]/60 text-[#DFFF00]"
                        : "bg-[#111113] border-white/10 text-zinc-400 hover:border-white/25"
                    }`}
                  >
                    {m}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  addEntryToLog(scanResult, portionMultiplier);
                  setScanResult(null);
                  setPhotoPreview(null);
                }}
                className="w-full sm:w-auto px-4 py-3 sm:py-2.5 min-h-[44px] sm:min-h-0 rounded-xl bg-[#DFFF00] hover:bg-[#EAFF4D] text-black font-metric font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Tambah ke Intake</span>
              </button>
            </div>
          </div>
        )}

        {/* MODE 3: CARI CEPAT & CATAT MANUAL */}
        {mode === "search" && (
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleOnlineSearch();
                  }}
                  placeholder="Cari nasi, dada ayam, telur, atau produk..."
                  className="w-full bg-[#111113] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#DFFF00]"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleOnlineSearch}
                  disabled={searchingOnline || searchQuery.trim().length < 2}
                  className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-[#111113] hover:bg-zinc-800 disabled:opacity-40 border border-white/10 text-zinc-200 text-xs font-metric font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors shrink-0"
                >
                  {searchingOnline ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#DFFF00]" />
                  ) : (
                    <Search className="w-3.5 h-3.5 text-[#DFFF00]" />
                  )}
                  <span>Online</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowManualForm((prev) => !prev)}
                  className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-[#111113] hover:bg-zinc-800 border border-white/10 text-[#DFFF00] text-xs font-metric font-bold uppercase tracking-wide flex items-center justify-center gap-1 transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Manual</span>
                </button>
              </div>
            </div>

            {showManualForm && (
              <form
                onSubmit={handleAddManualMeal}
                className="p-3.5 rounded-xl bg-[#111113] border border-[#DFFF00]/30 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                    Catat Makanan Manual
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowManualForm(false)}
                    className="text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Nama makanan"
                    className="bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#DFFF00]"
                  />
                  <input
                    type="number"
                    required
                    min="1"
                    value={manualCalories}
                    onChange={(e) => setManualCalories(e.target.value)}
                    placeholder="Kalori dalam kkal"
                    className="bg-[#18181B] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#DFFF00]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={manualProtein}
                    onChange={(e) => setManualProtein(e.target.value)}
                    placeholder="Protein g"
                    className="bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#DFFF00]"
                  />
                  <input
                    type="number"
                    min="0"
                    value={manualCarbs}
                    onChange={(e) => setManualCarbs(e.target.value)}
                    placeholder="Karbo g"
                    className="bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#DFFF00]"
                  />
                  <input
                    type="number"
                    min="0"
                    value={manualFat}
                    onChange={(e) => setManualFat(e.target.value)}
                    placeholder="Lemak g"
                    className="bg-[#18181B] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#DFFF00]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#DFFF00] hover:bg-[#EAFF4D] text-black font-metric font-extrabold text-xs uppercase tracking-wider"
                >
                  Simpan ke Log
                </button>
              </form>
            )}

            {onlineError && (
              <p className="text-xs text-amber-400">{onlineError}</p>
            )}

            {onlineResults.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#DFFF00] block">
                  Hasil Produk Open Food Facts
                </span>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {onlineResults.map((item, idx) => (
                    <div
                      key={`${item.barcode || item.dishName}-${idx}`}
                      className="p-3 rounded-xl bg-[#111113] border border-[#DFFF00]/25 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white truncate">{item.dishName}</h4>
                        <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                          <span className="text-[#DFFF00] font-bold">{item.calories} kkal</span>
                          <span className="mx-1.5 text-zinc-600">·</span>
                          <span>P {item.protein}g · K {item.carbs}g · L {item.fat}g</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addEntryToLog(item)}
                        className="p-2 rounded-lg bg-[#18181B] hover:bg-[#DFFF00] text-zinc-200 hover:text-black border border-white/10 transition-colors shrink-0"
                        title="Tambah ke log"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block">
                Katalog Pangan Lokal · {localCatalogResults.length} menu
              </span>
              <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
                {localCatalogResults.map((meal) => (
                  <div
                    key={meal.id}
                    className="p-3 rounded-xl bg-[#111113] border border-white/[0.06] hover:border-white/15 flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white truncate">{meal.name}</h4>
                      <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                        <span className="text-[#DFFF00] font-bold">{meal.calories} kkal</span>
                        <span className="mx-1.5 text-zinc-600">·</span>
                        <span>P {meal.protein}g · {meal.portionLabel}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        addEntryToLog({
                          dishName: meal.name,
                          portionLabel: meal.portionLabel,
                          source: "search",
                          calories: meal.calories,
                          protein: meal.protein,
                          carbs: meal.carbs,
                          fat: meal.fat,
                        })
                      }
                      className="p-2 rounded-lg bg-[#18181B] hover:bg-[#DFFF00] text-zinc-200 hover:text-black border border-white/10 transition-colors shrink-0"
                      title="Tambah ke intake hari ini"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: DAILY INTAKE SUMMARY + LIVE MEAL LOG */}
      <div className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-[#161619] border border-white/[0.08] space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#DFFF00]" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-300 font-bold">
                Asupan Hari Ini
              </span>
            </div>
            {onEditTarget && (
              <button
                type="button"
                onClick={onEditTarget}
                className="text-[11px] font-mono text-zinc-400 hover:text-[#DFFF00] transition-colors"
              >
                Target TDEE · Ubah
              </button>
            )}
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-metric text-3xl font-black text-white tabular-nums leading-none">
                {dailyTotals.calories.toLocaleString("id-ID")}
              </span>
              <span className="text-xs font-mono text-zinc-400 tabular-nums">
                / {targetCalories.toLocaleString("id-ID")} kkal
              </span>
            </div>
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                remainingCalories >= 0 ? "text-[#DFFF00]" : "text-amber-400"
              }`}
            >
              {remainingCalories >= 0
                ? `Sisa ${remainingCalories.toLocaleString("id-ID")}`
                : `Lebih ${Math.abs(remainingCalories).toLocaleString("id-ID")}`}
            </span>
          </div>

          <div className="h-2 w-full rounded-full overflow-hidden bg-[#0F0F11]">
            <div
              className={`h-full transition-all duration-300 ${
                remainingCalories >= 0 ? "bg-[#DFFF00]" : "bg-amber-400"
              }`}
              style={{ width: `${caloriePct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-[#111113] border border-white/[0.06]">
              <span className="text-[10px] font-mono uppercase text-zinc-500 block">Protein</span>
              <span className="text-xs font-mono font-bold text-white tabular-nums">
                {dailyTotals.protein}g
              </span>
              <span className="text-[10px] font-mono text-zinc-500 block">/ {targetProtein}g</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#111113] border border-white/[0.06]">
              <span className="text-[10px] font-mono uppercase text-zinc-500 block">Karbo</span>
              <span className="text-xs font-mono font-bold text-white tabular-nums">
                {dailyTotals.carbs}g
              </span>
              <span className="text-[10px] font-mono text-zinc-500 block">/ {targetCarbs}g</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#111113] border border-white/[0.06]">
              <span className="text-[10px] font-mono uppercase text-zinc-500 block">Lemak</span>
              <span className="text-xs font-mono font-bold text-white tabular-nums">
                {dailyTotals.fat}g
              </span>
              <span className="text-[10px] font-mono text-zinc-500 block">/ {targetFat}g</span>
            </div>
          </div>
        </div>

        {/* LIVE LOGGED MEALS LIST */}
        <div className="space-y-2.5 pt-3.5 border-t border-white/[0.08]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-bold">
              Catatan Hari Ini · {todayEntries.length} item
            </span>
            {todayEntries.length > 0 && (
              <button
                type="button"
                onClick={handleResetToday}
                className="text-[11px] font-semibold text-rose-400 hover:text-rose-300"
              >
                Reset
              </button>
            )}
          </div>

          {todayEntries.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#111113] border border-white/[0.05] text-center">
              <p className="text-xs text-zinc-500 leading-relaxed">
                Belum ada makanan tercatat. Hasil scan atau pilihan dari panel kiri akan langsung muncul di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[270px] overflow-y-auto pr-1">
              {todayEntries.map((entry) => {
                const timeStr = new Date(entry.timestamp).toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-[#111113] border border-white/[0.06] flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">
                          {entry.name}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                          {timeStr}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400 mt-0.5 tabular-nums">
                        <span className="text-[#DFFF00] font-bold">{entry.calories} kkal</span>
                        <span className="mx-1 text-zinc-600">·</span>
                        <span>P {entry.protein}g · K {entry.carbs}g · L {entry.fat}g</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveEntry(entry.id)}
                      className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#18181B] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 transition-colors shrink-0"
                      title="Hapus dari catatan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};
