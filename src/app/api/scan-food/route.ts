import { NextRequest, NextResponse } from "next/server";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_BASE64_CHARS = 5_500_000; // ~4 MB binary image
const DAILY_LIMIT_PER_IP = 25;
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_TRACKED_IPS = 5000;
const SAFE_MODEL_RE = /^[a-z0-9][a-z0-9.-]{1,60}$/i;
const SECURE_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

// Bounded in-memory rate limiter per IP to prevent memory DoS and quota abuse
const ipUsageMap = new Map<string, { count: number; resetAt: number }>();

function isSameOriginRequest(req: NextRequest): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite === 'cross-site') return false;
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function hasValidImageMagicBytes(base64: string, mimeType: string): boolean {
  try {
    const head = Buffer.from(base64.slice(0, 32), 'base64');
    if (head.length < 12) return false;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isWebp = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
    if (mimeType === 'image/png') return isPng;
    if (mimeType === 'image/webp') return isWebp;
    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
}

function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  if (ipUsageMap.size > MAX_TRACKED_IPS) {
    for (const [k, v] of ipUsageMap.entries()) {
      if (now > v.resetAt) ipUsageMap.delete(k);
    }
    if (ipUsageMap.size > MAX_TRACKED_IPS) ipUsageMap.clear();
  }
  const record = ipUsageMap.get(ip);

  if (!record || now > record.resetAt) {
    ipUsageMap.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remaining: DAILY_LIMIT_PER_IP - 1 };
  }

  if (record.count >= DAILY_LIMIT_PER_IP) {
    return { allowed: false, remaining: 0 };
  }

  record.count += 1;
  return { allowed: true, remaining: DAILY_LIMIT_PER_IP - record.count };
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "local";
}

function toCleanInt(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { code: "FORBIDDEN_ORIGIN", error: "Permintaan lintas situs ditolak." },
      { status: 403, headers: SECURE_HEADERS }
    );
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const configuredModel =
    process.env.GEMINI_VISION_MODEL?.trim() || process.env.GEMINI_MODEL?.trim();
  const model =
    !configuredModel || configuredModel === "gemini-2.5-flash" || !SAFE_MODEL_RE.test(configuredModel)
      ? "gemini-3.5-flash-lite"
      : configuredModel;

  if (!apiKey) {
    return NextResponse.json(
      {
        code: "MISSING_API_KEY",
        error:
          "Fitur Scan Foto AI membutuhkan GEMINI_API_KEY di file .env.local pada server. Kamu tetap bisa memakai Scan Barcode dan Cari Cepat secara gratis.",
      },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        error:
          "Batas harian scan foto AI telah tercapai untuk hari ini. Gunakan Scan Barcode atau Cari Cepat untuk melanjutkan pencatatan.",
      },
      { status: 429 }
    );
  }

  let body: { imageBase64?: string; mimeType?: string };
  try {
    body = (await req.json()) as { imageBase64?: string; mimeType?: string };
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const mimeType = (body.mimeType || "image/jpeg").toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      {
        code: "UNSUPPORTED_TYPE",
        error: "Format gambar harus JPG, PNG, atau WebP.",
      },
      { status: 400 }
    );
  }

  const rawBase64 = (body.imageBase64 || "").replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "").replace(/\s+/g, "").trim();
  if (!rawBase64 || rawBase64.length > MAX_BASE64_CHARS || !/^[A-Za-z0-9+/=]+$/.test(rawBase64) || !hasValidImageMagicBytes(rawBase64, mimeType)) {
    return NextResponse.json(
      {
        code: "INVALID_IMAGE",
        error: "File gambar tidak valid, rusak, atau melebihi batas 4 MB.",
      },
      { status: 400, headers: SECURE_HEADERS }
    );
  }

  const prompt = [
    "Kamu adalah ahli gizi olahraga yang menganalisis foto makanan atau minuman untuk aplikasi fitness Indonesia LOKCIN.",
    "Identifikasi hidangan yang terlihat di foto secara realistis, termasuk masakan Indonesia seperti nasi padang, ayam geprek, warteg, soto, sate, bakso, gorengan, kopi susu, serta makanan internasional.",
    "Aturan wajib:",
    "1. Jika gambar BUKAN makanan atau minuman, set isFood ke false dan jelaskan singkat di notes.",
    "2. Pecah setiap komponen makanan yang terlihat di piring atau gelas ke dalam array items beserta estimasi berat dalam gram, kalori, protein, karbohidrat, dan lemak.",
    "3. Gunakan Bahasa Indonesia yang ringkas dan jelas, tanpa tanda kurung sama sekali.",
    "4. Total kalori, protein, karbohidrat, dan lemak harus konsisten dengan jumlah seluruh items.",
    "5. Kembalikan HANYA JSON sesuai skema.",
  ].join("\n");

  const geminiPayload = {
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
              data: rawBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          isFood: { type: "BOOLEAN" },
          dishName: { type: "STRING" },
          portionLabel: { type: "STRING" },
          confidence: {
            type: "STRING",
            enum: ["tinggi", "sedang", "rendah"],
          },
          items: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                portionGrams: { type: "NUMBER" },
                calories: { type: "NUMBER" },
                protein: { type: "NUMBER" },
                carbs: { type: "NUMBER" },
                fat: { type: "NUMBER" },
              },
              required: ["name", "portionGrams", "calories", "protein", "carbs", "fat"],
            },
          },
          totalCalories: { type: "NUMBER" },
          totalProtein: { type: "NUMBER" },
          totalCarbs: { type: "NUMBER" },
          totalFat: { type: "NUMBER" },
          notes: { type: "STRING" },
        },
        required: [
          "isFood",
          "dishName",
          "portionLabel",
          "confidence",
          "items",
          "totalCalories",
          "totalProtein",
          "totalCarbs",
          "totalFat",
        ],
      },
    },
  };

  try {
    const baseUrl =
      process.env.GEMINI_BASE_URL?.trim().replace(/\/+$/, "") ||
      "https://generativelanguage.googleapis.com/v1beta";
    const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(geminiPayload),
    });

    if (!res.ok) {
      const upstreamText = await res.text().catch(() => "");
      return NextResponse.json(
        {
          code: "UPSTREAM_ERROR",
          error:
            "Layanan analisis foto sedang sibuk atau API key tidak valid. Coba ulangi beberapa saat lagi.",
          ...(process.env.NODE_ENV !== "production"
            ? { upstreamStatus: res.status, upstreamDetail: upstreamText.slice(0, 500) }
            : {}),
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        {
          code: "EMPTY_RESPONSE",
          error: "Model tidak mengembalikan hasil analisis. Coba foto dengan pencahayaan lebih jelas.",
        },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as {
      isFood?: boolean;
      dishName?: string;
      portionLabel?: string;
      confidence?: "tinggi" | "sedang" | "rendah";
      items?: Array<{
        name?: string;
        portionGrams?: number;
        calories?: number;
        protein?: number;
        carbs?: number;
        fat?: number;
      }>;
      totalCalories?: number;
      totalProtein?: number;
      totalCarbs?: number;
      totalFat?: number;
      notes?: string;
    };

    if (!parsed.isFood) {
      return NextResponse.json(
        {
          code: "NOT_FOOD",
          error:
            parsed.notes ||
            "Gambar tidak terdeteksi sebagai makanan atau minuman. Arahkan kamera langsung ke hidanganmu.",
        },
        { status: 422 }
      );
    }

    const cleanItems = Array.isArray(parsed.items)
      ? parsed.items
          .filter((it) => it && typeof it.name === "string" && it.name.trim().length > 0)
          .map((it) => ({
            name: it.name!.trim(),
            portionGrams: toCleanInt(it.portionGrams),
            calories: toCleanInt(it.calories),
            protein: toCleanInt(it.protein),
            carbs: toCleanInt(it.carbs),
            fat: toCleanInt(it.fat),
          }))
      : [];

    const sumCal = cleanItems.reduce((s, i) => s + i.calories, 0);
    const sumP = cleanItems.reduce((s, i) => s + i.protein, 0);
    const sumC = cleanItems.reduce((s, i) => s + i.carbs, 0);
    const sumF = cleanItems.reduce((s, i) => s + i.fat, 0);

    return NextResponse.json({
      dishName: (parsed.dishName || "Makanan Terdeteksi").trim(),
      portionLabel: (parsed.portionLabel || "1 porsi").trim(),
      confidence: parsed.confidence || "sedang",
      source: "ai-photo",
      calories: toCleanInt(parsed.totalCalories) || sumCal,
      protein: toCleanInt(parsed.totalProtein) || sumP,
      carbs: toCleanInt(parsed.totalCarbs) || sumC,
      fat: toCleanInt(parsed.totalFat) || sumF,
      items: cleanItems,
      notes: parsed.notes?.trim() || undefined,
      remainingScansToday: rate.remaining,
    });
  } catch {
    return NextResponse.json(
      {
        code: "SERVER_ERROR",
        error: "Terjadi kendala saat memproses foto makanan.",
      },
      { status: 500 }
    );
  }
}
