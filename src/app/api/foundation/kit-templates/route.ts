import { db } from "@/db";
import { kitTemplateRequirements, kitTemplates } from "@/db/schema";
import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  const templates = await db
    .select()
    .from(kitTemplates)
    .orderBy(asc(kitTemplates.name));
  const requirements = await db
    .select()
    .from(kitTemplateRequirements)
    .orderBy(asc(kitTemplateRequirements.priority));

  const templatesWithRequirements = templates.map((template) => ({
    ...template,
    requirements: requirements.filter(
      (requirement) => requirement.templateId === template.id
    ),
  }));

  return NextResponse.json({ templates: templatesWithRequirements });
}
