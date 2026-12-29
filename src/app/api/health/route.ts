import { NextResponse } from "next/server";

import { getStoreAdapter, storeBackendName } from "@/lib/json-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const backend = storeBackendName();

  try {
    const { activities, entries } = await getStoreAdapter().load();
    return NextResponse.json({
      backend,
      storeReadable: true,
      activityCount: activities.length,
      entryCount: entries.length,
      timestamp: new Date().toISOString(),
    });
  } catch (e) {
    return NextResponse.json(
      {
        backend,
        storeReadable: false,
        error: e instanceof Error ? e.message : String(e),
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
