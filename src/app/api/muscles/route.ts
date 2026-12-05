export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db/client";

const RATE_WINDOW_MS = 60_000;
const MAX_REQ_PER_MIN = 60;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function allowRequest(req: NextRequest): boolean {
  const now = Date.now();
  if (ipHits.size > 2000) ipHits.clear();
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local";
  const rec = ipHits.get(ip);
  if (!rec || now > rec.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (rec.count >= MAX_REQ_PER_MIN) return false;
  rec.count += 1;
  return true;
}

export async function GET(req: NextRequest) {
  if (!allowRequest(req)) {
    return NextResponse.json(
      { success: false, error: "Terlalu banyak permintaan. Coba lagi sebentar." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  try {
    const list = await db.select().from(schema.muscles);
    return NextResponse.json(
      { success: true, data: list },
      {
        headers: {
          "Cache-Control": "private, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  } catch (error: unknown) {
    // Log detailed error server-side only; never expose SQL/driver internals to clients
    console.error("[api/muscles] Database query failed:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat data otot." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
