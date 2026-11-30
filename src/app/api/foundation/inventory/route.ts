import { db } from "@/db";
import { fundInventoryItems } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  const items = await db
    .select()
    .from(fundInventoryItems)
    .orderBy(desc(fundInventoryItems.expirationDate));
  return NextResponse.json({ items });
}
