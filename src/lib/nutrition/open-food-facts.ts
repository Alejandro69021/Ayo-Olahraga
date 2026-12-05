/**
 * Open Food Facts API client — 100% free, no API key required.
 * Supports EAN-13 / UPC barcode lookup and online packaged food search.
 */

import type { FoodScanResult } from "./food-log";

interface OpenFoodFactsNutriments {
  "energy-kcal_serving"?: number;
  "energy-kcal_100g"?: number;
  "energy-kcal"?: number;
  proteins_serving?: number;
  proteins_100g?: number;
  carbohydrates_serving?: number;
  carbohydrates_100g?: number;
  fat_serving?: number;
  fat_100g?: number;
}

interface OpenFoodFactsProduct {
  code?: string;
  product_name?: string;
  product_name_id?: string;
  brands?: string;
  serving_size?: string;
  nutriments?: OpenFoodFactsNutriments;
}

function toSafeNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export function normalizeOpenFoodFactsProduct(
  product: OpenFoodFactsProduct,
  source: "barcode" | "search"
): FoodScanResult | null {
  const rawName = (product.product_name_id || product.product_name || "").trim();
  if (!rawName) return null;

  const n = product.nutriments || {};
  const hasServingCalories =
    n["energy-kcal_serving"] !== undefined &&
    Number(n["energy-kcal_serving"]) > 0;

  const calories = Math.round(
    hasServingCalories
      ? toSafeNumber(n["energy-kcal_serving"])
      : toSafeNumber(n["energy-kcal_100g"] ?? n["energy-kcal"])
  );

  const protein = Math.round(
    hasServingCalories && n.proteins_serving !== undefined
      ? toSafeNumber(n.proteins_serving)
      : toSafeNumber(n.proteins_100g)
  );

  const carbs = Math.round(
    hasServingCalories && n.carbohydrates_serving !== undefined
      ? toSafeNumber(n.carbohydrates_serving)
      : toSafeNumber(n.carbohydrates_100g)
  );

  const fat = Math.round(
    hasServingCalories && n.fat_serving !== undefined
      ? toSafeNumber(n.fat_serving)
      : toSafeNumber(n.fat_100g)
  );

  const brand = product.brands?.split(",")[0]?.trim();
  const servingLabel = hasServingCalories
    ? product.serving_size?.trim() || "1 takaran saji"
    : "per 100 g";

  return {
    dishName: brand && !rawName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${rawName}`
      : rawName,
    portionLabel: servingLabel,
    source,
    brand,
    barcode: product.code,
    calories,
    protein,
    carbs,
    fat,
    confidence: "tinggi",
  };
}

export async function lookupBarcodeOpenFoodFacts(
  rawBarcode: string
): Promise<FoodScanResult | null> {
  const barcode = rawBarcode.replace(/\D/g, "").trim();
  if (barcode.length < 6 || barcode.length > 18) {
    throw new Error("Format barcode tidak valid. Masukkan 8 sampai 14 digit angka.");
  }

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
    barcode
  )}.json?fields=code,product_name,product_name_id,brands,serving_size,nutriments`;

  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error("Gagal menghubungi database Open Food Facts.");
  }

  const data = (await res.json()) as {
    status?: number;
    product?: OpenFoodFactsProduct;
  };

  if (data.status !== 1 || !data.product) {
    return null;
  }

  return normalizeOpenFoodFactsProduct(data.product, "barcode");
}

export async function searchOpenFoodFacts(
  query: string
): Promise<FoodScanResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);

  try {
    const url = `https://world.openfoodfacts.org/api/v2/search?search_terms=${encodeURIComponent(
      trimmed
    )}&page_size=8&fields=code,product_name,product_name_id,brands,serving_size,nutriments`;

    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!res.ok) {
      return [];
    }

    const data = (await res.json()) as { products?: OpenFoodFactsProduct[] };
    if (!Array.isArray(data.products)) return [];

    return data.products
      .map((p) => normalizeOpenFoodFactsProduct(p, "search"))
      .filter((item): item is FoodScanResult => item !== null && item.calories > 0);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
