import { describe, it, expect } from "vitest";
import {
  computeDailyNutritionTotals,
  createFoodLogEntry,
  getTodayDateKey,
  scaleNutrition,
  searchLocalFoodCatalog,
  type FoodLogEntry,
} from "./food-log";
import { normalizeOpenFoodFactsProduct } from "./open-food-facts";

describe("nutrition food-log utilities", () => {
  it("scales calories and macros cleanly with multiplier", () => {
    const scaled = scaleNutrition(
      { calories: 410, protein: 24, carbs: 58, fat: 9 },
      1.5
    );
    expect(scaled).toEqual({
      calories: 615,
      protein: 36,
      carbs: 87,
      fat: 14,
    });
  });

  it("computes daily totals strictly for the requested date key", () => {
    const entries: FoodLogEntry[] = [
      {
        id: "1",
        dateKey: "2026-12-04",
        timestamp: 1000,
        source: "ai-photo",
        name: "Ayam Geprek",
        portionLabel: "1 porsi",
        multiplier: 1,
        calories: 620,
        protein: 35,
        carbs: 68,
        fat: 24,
      },
      {
        id: "2",
        dateKey: "2026-12-04",
        timestamp: 2000,
        source: "barcode",
        name: "Susu UHT",
        portionLabel: "250 ml",
        multiplier: 1,
        calories: 150,
        protein: 8,
        carbs: 12,
        fat: 8,
      },
      {
        id: "3",
        dateKey: "2026-12-03",
        timestamp: 500,
        source: "search",
        name: "Nasi Padang",
        portionLabel: "1 porsi",
        multiplier: 1,
        calories: 680,
        protein: 32,
        carbs: 75,
        fat: 28,
      },
    ];

    const totals = computeDailyNutritionTotals(entries, "2026-12-04");
    expect(totals).toEqual({
      calories: 770,
      protein: 43,
      carbs: 80,
      fat: 32,
      entryCount: 2,
    });
  });

  it("filters local Indonesian food catalog by name or category", () => {
    const ayamResults = searchLocalFoodCatalog("ayam");
    expect(ayamResults.length).toBeGreaterThanOrEqual(4);
    expect(ayamResults.some((item) => item.id === "dada-ayam-panggang")).toBe(true);
  });

  it("creates a scaled food log entry with local date key", () => {
    const fixedDate = new Date(2026, 11, 4, 9, 30, 0);
    const entry = createFoodLogEntry(
      {
        dishName: "Telur Ayam Rebus",
        portionLabel: "2 butir",
        source: "search",
        calories: 155,
        protein: 13,
        carbs: 1,
        fat: 11,
      },
      2,
      fixedDate
    );

    expect(entry.dateKey).toBe(getTodayDateKey(fixedDate));
    expect(entry.calories).toBe(310);
    expect(entry.protein).toBe(26);
    expect(entry.portionLabel).toBe("2x · 2 butir");
  });

  it("normalizes Open Food Facts product payload preferring serving values", () => {
    const normalized = normalizeOpenFoodFactsProduct(
      {
        code: "8992761136024",
        product_name_id: "Susu UHT Full Cream",
        brands: "Ultra Milk, Ultrajaya",
        serving_size: "250 ml",
        nutriments: {
          "energy-kcal_serving": 150,
          proteins_serving: 8,
          carbohydrates_serving: 12,
          fat_serving: 8,
        },
      },
      "barcode"
    );

    expect(normalized).not.toBeNull();
    expect(normalized?.dishName).toBe("Ultra Milk Susu UHT Full Cream");
    expect(normalized?.calories).toBe(150);
    expect(normalized?.protein).toBe(8);
    expect(normalized?.portionLabel).toBe("250 ml");
  });
});
