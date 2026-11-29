import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdvisorResult } from "@/lib/ai-advisor";

export function AdvisorPanel({ advice }: { advice: AdvisorResult | null }) {
  if (!advice) return null;
  return (
    <Card className="mt-6 py-5">
      <CardHeader className="px-5">
        <div className="flex items-center gap-2">
          <CardTitle className="text-base">AI-советник</CardTitle>
          <Badge variant="outline">только рекомендации</Badge>
        </div>
        <CardDescription>
          Модель объясняет агрегированные данные. Решения о сроках, скидках и передачах принимает детерминированный код.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-5 text-sm">
        <p className="font-medium">{advice.summary}</p>
        <ul className="list-inside list-disc text-muted-foreground">
          {advice.observations.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
        <p className="rounded-md bg-muted px-4 py-3 text-xs text-muted-foreground">
          Неопределённость: {advice.uncertainty}
        </p>
      </CardContent>
    </Card>
  );
}
