import { z } from "zod";

export const advisorSchema = z.object({
  summary: z.string(),
  observations: z.array(z.string()),
  suggested_actions: z.array(z.string()),
  rationale: z.string(),
  uncertainty: z.string(),
});

export type AdvisorResult = z.infer<typeof advisorSchema>;

export function advisorEnabled(): boolean {
  return Boolean(
    process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL
  );
}

function stripFences(text: string): string {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

export async function getAdvice(
  aggregates: { category: string; quantity: number; daysLeft: number }[]
): Promise<AdvisorResult | null> {
  if (!advisorEnabled()) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${process.env.AI_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL,
        max_tokens: 600,
        messages: [
          {
            role: "system",
            content:
              "Верни только JSON без обёрток. Поля: summary, observations, suggested_actions, rationale, uncertainty. Никаких персональных данных.",
          },
          {
            role: "user",
            content: JSON.stringify(aggregates),
          },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string") return null;
    const parsed = advisorSchema.safeParse(JSON.parse(stripFences(content)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
