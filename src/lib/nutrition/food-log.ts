/**
 * Daily Calorie & Macro Intake Storage + Curated Indonesian Food Reference Catalog
 * Offline-first localStorage persistence keyed per local calendar date.
 */

export type FoodLogSource = "ai-photo" | "barcode" | "search" | "manual";

export interface ScannedFoodItem {
  name: string;
  portionGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodScanResult {
  dishName: string;
  portionLabel: string;
  confidence?: "tinggi" | "sedang" | "rendah";
  source: FoodLogSource;
  brand?: string;
  barcode?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  items?: ScannedFoodItem[];
  notes?: string;
}

export interface FoodLogEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD in local time
  timestamp: number;
  source: FoodLogSource;
  name: string;
  portionLabel: string;
  multiplier: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  items?: ScannedFoodItem[];
}

export interface DailyNutritionTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  entryCount: number;
}

export interface LocalFoodCatalogItem {
  id: string;
  name: string;
  category: "Makanan Utama" | "Protein" | "Karbohidrat" | "Minuman & Camilan";
  portionLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

const STORAGE_KEY = "lockin_food_log_v1";

/**
 * Curated everyday Indonesian & fitness food reference values
 * Based on common TKPI Kemenkes serving equivalents so offline search always works.
 */
export const LOCAL_FOOD_CATALOG: LocalFoodCatalogItem[] = [
  { id: "nasi-putih", name: "Nasi Putih", category: "Karbohidrat", portionLabel: "1 centong · 150 g", calories: 195, protein: 4, carbs: 43, fat: 0 },
  { id: "nasi-merah", name: "Nasi Merah", category: "Karbohidrat", portionLabel: "1 centong · 150 g", calories: 165, protein: 4, carbs: 35, fat: 1 },
  { id: "dada-ayam-panggang", name: "Dada Ayam Panggang Tanpa Kulit", category: "Protein", portionLabel: "1 potong · 150 g", calories: 248, protein: 46, carbs: 0, fat: 5 },
  { id: "telur-rebus", name: "Telur Ayam Rebus", category: "Protein", portionLabel: "2 butir · 100 g", calories: 155, protein: 13, carbs: 1, fat: 11 },
  { id: "telur-dadar", name: "Telur Dadar Padang", category: "Protein", portionLabel: "1 potong · 90 g", calories: 195, protein: 11, carbs: 3, fat: 15 },
  { id: "tempe-orek", name: "Tempe Orek Kering", category: "Protein", portionLabel: "1 porsi · 100 g", calories: 220, protein: 16, carbs: 18, fat: 10 },
  { id: "tahu-bacem", name: "Tahu Bacem", category: "Protein", portionLabel: "2 potong · 100 g", calories: 135, protein: 10, carbs: 9, fat: 7 },
  { id: "ikan-kembung-bakar", name: "Ikan Kembung Bakar", category: "Protein", portionLabel: "1 ekor · 120 g", calories: 190, protein: 24, carbs: 0, fat: 10 },
  { id: "padang-rendang", name: "Nasi Padang dengan Rendang Daging", category: "Makanan Utama", portionLabel: "1 porsi komplit", calories: 680, protein: 32, carbs: 75, fat: 28 },
  { id: "ayam-geprek", name: "Ayam Geprek Sambal Bawang dengan Nasi", category: "Makanan Utama", portionLabel: "1 porsi", calories: 620, protein: 35, carbs: 68, fat: 24 },
  { id: "sate-ayam", name: "Sate Ayam Madura dengan Lontong", category: "Makanan Utama", portionLabel: "10 tusuk & lontong", calories: 480, protein: 28, carbs: 52, fat: 18 },
  { id: "gado-gado", name: "Gado-Gado Telur Bumbu Kacang", category: "Makanan Utama", portionLabel: "1 porsi", calories: 380, protein: 16, carbs: 44, fat: 16 },
  { id: "soto-ayam", name: "Soto Ayam Bening dengan Nasi", category: "Makanan Utama", portionLabel: "1 mangkuk & nasi", calories: 410, protein: 24, carbs: 58, fat: 9 },
  { id: "bakso-sapi", name: "Bakso Sapi Komplit dengan Mi", category: "Makanan Utama", portionLabel: "1 mangkuk", calories: 430, protein: 22, carbs: 50, fat: 15 },
  { id: "nasi-goreng-ayam", name: "Nasi Goreng Ayam Telur", category: "Makanan Utama", portionLabel: "1 piring", calories: 560, protein: 22, carbs: 70, fat: 21 },
  { id: "pecel-lele", name: "Pecel Lele Goreng dengan Nasi & Lalapan", category: "Makanan Utama", portionLabel: "1 porsi", calories: 520, protein: 28, carbs: 58, fat: 19 },
  { id: "bubur-ayam", name: "Bubur Ayam Komplit Cakwe", category: "Makanan Utama", portionLabel: "1 mangkuk", calories: 360, protein: 18, carbs: 54, fat: 8 },
  { id: "nasi-uduk", name: "Nasi Uduk Polos", category: "Karbohidrat", portionLabel: "1 porsi · 200 g", calories: 330, protein: 6, carbs: 52, fat: 11 },
  { id: "nasi-uduk-komplit", name: "Nasi Uduk Komplit Ayam & Orek Tempe", category: "Makanan Utama", portionLabel: "1 porsi komplit", calories: 610, protein: 28, carbs: 66, fat: 25 },
  { id: "nasi-kuning", name: "Nasi Kuning Komplit Telur & Tempe", category: "Makanan Utama", portionLabel: "1 porsi", calories: 540, protein: 20, carbs: 68, fat: 20 },
  { id: "nasi-pecel", name: "Nasi Pecel Sayur Bumbu Kacang", category: "Makanan Utama", portionLabel: "1 porsi", calories: 420, protein: 14, carbs: 62, fat: 13 },
  { id: "ketoprak", name: "Ketoprak Lontong Tahu Bihun", category: "Makanan Utama", portionLabel: "1 porsi", calories: 460, protein: 16, carbs: 64, fat: 15 },
  { id: "mie-ayam-bakso", name: "Mie Ayam Bakso Sawi", category: "Makanan Utama", portionLabel: "1 mangkuk", calories: 490, protein: 24, carbs: 62, fat: 16 },
  { id: "rawon-daging", name: "Rawon Daging Sapi dengan Nasi", category: "Makanan Utama", portionLabel: "1 mangkuk & nasi", calories: 510, protein: 30, carbs: 56, fat: 18 },
  { id: "ayam-bakar", name: "Ayam Bakar Kecap Dada atau Paha", category: "Protein", portionLabel: "1 potong · 140 g", calories: 265, protein: 32, carbs: 8, fat: 11 },
  { id: "ayam-goreng", name: "Ayam Goreng Kuning", category: "Protein", portionLabel: "1 potong · 130 g", calories: 290, protein: 29, carbs: 4, fat: 17 },
  { id: "sate-taichan", name: "Sate Taichan Dada Ayam", category: "Protein", portionLabel: "10 tusuk · 150 g", calories: 250, protein: 42, carbs: 2, fat: 7 },
  { id: "pempek-kapal-selam", name: "Pempek Kapal Selam Cuko", category: "Makanan Utama", portionLabel: "1 buah sedang", calories: 380, protein: 16, carbs: 54, fat: 11 },
  { id: "martabak-telur", name: "Martabak Telur Daging", category: "Minuman & Camilan", portionLabel: "2 potong", calories: 340, protein: 14, carbs: 28, fat: 19 },
  { id: "tempe-mendoan", name: "Tempe Mendoan Goreng", category: "Minuman & Camilan", portionLabel: "2 lembar", calories: 230, protein: 11, carbs: 20, fat: 12 },
  { id: "bakwan-sayur", name: "Bakwan Sayur Goreng", category: "Minuman & Camilan", portionLabel: "2 buah", calories: 210, protein: 4, carbs: 24, fat: 11 },
  { id: "ubi-rebus", name: "Ubi Jalar Rebus", category: "Karbohidrat", portionLabel: "1 buah sedang · 150 g", calories: 135, protein: 2, carbs: 32, fat: 0 },
  { id: "kentang-rebus", name: "Kentang Rebus", category: "Karbohidrat", portionLabel: "1 porsi · 200 g", calories: 174, protein: 4, carbs: 40, fat: 0 },
  { id: "es-teh-manis", name: "Es Teh Manis", category: "Minuman & Camilan", portionLabel: "1 gelas · 300 ml", calories: 95, protein: 0, carbs: 24, fat: 0 },
  { id: "kopi-susu-gula-aren", name: "Es Kopi Susu Gula Aren", category: "Minuman & Camilan", portionLabel: "1 cup · 250 ml", calories: 185, protein: 4, carbs: 28, fat: 6 },
  { id: "mi-goreng-instan", name: "Mi Goreng Instan dengan Telur", category: "Makanan Utama", portionLabel: "1 bungkus & 1 telur", calories: 470, protein: 15, carbs: 56, fat: 21 },
  { id: "oatmeal-pisang", name: "Oatmeal Masak dengan Pisang", category: "Karbohidrat", portionLabel: "50 g oat & 1 pisang", calories: 295, protein: 8, carbs: 58, fat: 4 },
  { id: "roti-gandum", name: "Roti Gandum Utuh", category: "Karbohidrat", portionLabel: "2 lembar · 70 g", calories: 180, protein: 7, carbs: 32, fat: 3 },
  { id: "pisang-ambon", name: "Pisang Ambon", category: "Minuman & Camilan", portionLabel: "1 buah sedang · 110 g", calories: 105, protein: 1, carbs: 27, fat: 0 },
  { id: "alpukat", name: "Buah Alpukat Segar", category: "Minuman & Camilan", portionLabel: "setengah buah · 100 g", calories: 160, protein: 2, carbs: 9, fat: 15 },
  { id: "susu-uht", name: "Susu UHT Full Cream", category: "Minuman & Camilan", portionLabel: "1 kotak · 250 ml", calories: 150, protein: 8, carbs: 12, fat: 8 },
  { id: "kopi-susu-gula-aren", name: "Es Kopi Susu Gula Aren", category: "Minuman & Camilan", portionLabel: "1 gelas reguler", calories: 210, protein: 4, carbs: 32, fat: 7 },
  { id: "whey-protein", name: "Whey Protein Isolate", category: "Protein", portionLabel: "1 scoop · 30 g", calories: 120, protein: 25, carbs: 2, fat: 1 },
];

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function scaleNutrition(
  base: { calories: number; protein: number; carbs: number; fat: number },
  multiplier: number
): { calories: number; protein: number; carbs: number; fat: number } {
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  return {
    calories: Math.round(base.calories * safeMult),
    protein: Math.round(base.protein * safeMult),
    carbs: Math.round(base.carbs * safeMult),
    fat: Math.round(base.fat * safeMult),
  };
}

export function computeDailyNutritionTotals(
  entries: FoodLogEntry[],
  dateKey: string
): DailyNutritionTotals {
  const filtered = entries.filter((e) => e.dateKey === dateKey);
  return filtered.reduce<DailyNutritionTotals>(
    (acc, item) => ({
      calories: acc.calories + Math.round(Number(item.calories) || 0),
      protein: acc.protein + Math.round(Number(item.protein) || 0),
      carbs: acc.carbs + Math.round(Number(item.carbs) || 0),
      fat: acc.fat + Math.round(Number(item.fat) || 0),
      entryCount: acc.entryCount + 1,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, entryCount: 0 }
  );
}

export function searchLocalFoodCatalog(query: string): LocalFoodCatalogItem[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return LOCAL_FOOD_CATALOG;
  return LOCAL_FOOD_CATALOG.filter(
    (item) =>
      item.name.toLowerCase().includes(trimmed) ||
      item.category.toLowerCase().includes(trimmed)
  );
}

export function loadFoodLog(): FoodLogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FoodLogEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.dateKey === "string" &&
        typeof item.name === "string" &&
        typeof item.calories === "number"
    );
  } catch {
    return [];
  }
}

export function saveFoodLog(entries: FoodLogEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    // Keep up to 300 most recent entries to keep localStorage lightweight
    const bounded = entries.slice(0, 300);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function createFoodLogEntry(
  scan: FoodScanResult,
  multiplier: number = 1,
  now: Date = new Date()
): FoodLogEntry {
  const scaled = scaleNutrition(scan, multiplier);
  const portionText =
    multiplier === 1
      ? scan.portionLabel
      : `${multiplier}x · ${scan.portionLabel}`;

  return {
    id: `food-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    dateKey: getTodayDateKey(now),
    timestamp: now.getTime(),
    source: scan.source,
    name: scan.dishName,
    portionLabel: portionText,
    multiplier,
    calories: scaled.calories,
    protein: scaled.protein,
    carbs: scaled.carbs,
    fat: scaled.fat,
    ...(scan.items && scan.items.length > 0 ? { items: scan.items } : {}),
  };
}
