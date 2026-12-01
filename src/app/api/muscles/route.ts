export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { db, schema } from "@/db/client";

export async function GET() {
  try {
    const list = await db.select().from(schema.muscles);
    return NextResponse.json(
      { success: true, data: list },
      {
        headers: {
          "Cache-Control": "private, max-age=300",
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
