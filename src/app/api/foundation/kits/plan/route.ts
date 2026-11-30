import { db } from "@/db";
import {
  fundInventoryItems,
  kitTemplateRequirements,
  kitTemplates,
} from "@/db/schema";
import { planKits } from "@/lib/kits/composer";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный JSON." }, { status: 400 });
  }
  const payload = body as Record<string, unknown>;
  const templateId = String(payload.templateId ?? "");
  const desiredRaw = payload.desiredCount;
  const asOfRaw = payload.asOfDate;

  if (!uuidPattern.test(templateId)) {
    return NextResponse.json({ error: "Некорректный templateId." }, { status: 400 });
  }

  let desiredCount: number | undefined;
  if (desiredRaw !== undefined && desiredRaw !== null && desiredRaw !== "") {
    desiredCount = Number(desiredRaw);
    if (!Number.isInteger(desiredCount) || desiredCount <= 0) {
      return NextResponse.json({ error: "desiredCount должен быть положительным целым." }, { status: 400 });
    }
  }

  let now = new Date();
  if (asOfRaw) {
    const parsed = new Date(String(asOfRaw));
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ error: "Некорректная asOfDate." }, { status: 400 });
    }
    now = parsed;
  }

  const [template] = await db
    .select()
    .from(kitTemplates)
    .where(eq(kitTemplates.id, templateId));
  if (!template) {
    return NextResponse.json({ error: "Шаблон набора не найден." }, { status: 404 });
  }

  const requirements = await db
    .select()
    .from(kitTemplateRequirements)
    .where(eq(kitTemplateRequirements.templateId, templateId));

  const inventory = await db.select().from(fundInventoryItems);
  const inventoryItems = inventory.map((item) => ({
    id: item.id,
    productName: item.productName,
    category: item.category,
    quantity: Number(item.quantity),
    unit: item.unit,
    expirationDate: item.expirationDate,
    status: item.status,
    estimatedPrice: item.estimatedPrice === null ? null : Number(item.estimatedPrice),
  }));

  const plan = planKits(
    inventoryItems,
    {
      id: template.id,
      name: template.name,
      householdType: template.householdType,
      excludedCategories: template.excludedCategories ?? [],
    },
    requirements.map((requirement) => ({
      category: requirement.category,
      minQuantity: Number(requirement.minQuantity),
      maxQuantity: requirement.maxQuantity === null ? null : Number(requirement.maxQuantity),
      required: requirement.required,
      priority: requirement.priority,
    })),
    now,
    desiredCount
  );

  return NextResponse.json({ ok: true, plan });
}
