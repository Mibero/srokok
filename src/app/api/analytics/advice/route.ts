import { getAdvice } from "@/lib/ai-advisor";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json();
  const aggregates = Array.isArray(body.aggregates) ? body.aggregates : [];
  const valid = aggregates
    .filter(
      (item: { category?: unknown; quantity?: unknown; daysLeft?: unknown }) =>
        typeof item?.category === "string" &&
        Number.isFinite(Number(item?.quantity)) &&
        Number.isFinite(Number(item?.daysLeft))
    )
    .slice(0, 20)
    .map((item: { category: string; quantity: number; daysLeft: number }) => ({
      category: item.category,
      quantity: Number(item.quantity),
      daysLeft: Number(item.daysLeft),
    }));

  const advice = await getAdvice(valid);
  if (!advice) {
    return NextResponse.json(
      { error: "AI-советник недоступен или не настроен." },
      { status: 503 }
    );
  }
  return NextResponse.json({ advice });
}
