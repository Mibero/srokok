export type BatchInput = {
  id: string;
  category: string;
  quantity: number;
  expiresAt: Date;
  price: number;
  status: "active" | "reserved" | "donated" | "disposed" | "quarantined";
};

export type RiskLevel = "ok" | "attention" | "risk" | "critical";

export type RecommendedAction =
  | "sell"
  | "manager_check"
  | "discount"
  | "donate"
  | "quarantine";

export type RiskResult = {
  batchId: string;
  daysLeft: number;
  level: RiskLevel;
  valueAtRisk: number;
  quantityAtRisk: number;
  action: RecommendedAction;
  rationale: string;
};

export type Thresholds = {
  attentionDays: number;
  riskDays: number;
  criticalDays: number;
};

export const defaultThresholds: Thresholds = {
  attentionDays: 7,
  riskDays: 3,
  criticalDays: 1,
};

export function resolveThresholds(
  categoryThresholds: Record<string, Partial<Thresholds>> | undefined,
  category: string
): Thresholds {
  const categoryValue = categoryThresholds?.[category];
  if (!categoryValue) return defaultThresholds;
  return {
    attentionDays: categoryValue.attentionDays ?? defaultThresholds.attentionDays,
    riskDays: categoryValue.riskDays ?? defaultThresholds.riskDays,
    criticalDays: categoryValue.criticalDays ?? defaultThresholds.criticalDays,
  };
}

export function daysUntil(expiresAt: Date, now: Date): number {
  const startOfToday = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const startOfExpiry = Date.UTC(
    expiresAt.getUTCFullYear(),
    expiresAt.getUTCMonth(),
    expiresAt.getUTCDate()
  );
  return Math.floor((startOfExpiry - startOfToday) / 86400000);
}

export function assessBatch(
  batch: BatchInput,
  now: Date,
  thresholds: Thresholds = defaultThresholds
): RiskResult {
  const daysLeft = daysUntil(batch.expiresAt, now);
  const quantity = Math.max(0, batch.quantity);
  const valueAtRisk = Math.round(quantity * batch.price * 100) / 100;

  if (
    daysLeft < 0 ||
    batch.status === "quarantined" ||
    batch.status === "disposed"
  ) {
    return {
      batchId: batch.id,
      daysLeft,
      level: "critical",
      valueAtRisk,
      quantityAtRisk: quantity,
      action: "quarantine",
      rationale: "Просрочено или выведено из оборота",
    };
  }

  if (daysLeft === 0) {
    return {
      batchId: batch.id,
      daysLeft,
      level: "critical",
      valueAtRisk,
      quantityAtRisk: quantity,
      action: "manager_check",
      rationale: "Срок истекает сегодня — требуется проверка менеджера",
    };
  }

  if (batch.status === "reserved" || batch.status === "donated") {
    return {
      batchId: batch.id,
      daysLeft,
      level: "attention",
      valueAtRisk,
      quantityAtRisk: quantity,
      action: "manager_check",
      rationale: "Партия уже передана или зарезервирована",
    };
  }

  if (quantity === 0) {
    return {
      batchId: batch.id,
      daysLeft,
      level: "attention",
      valueAtRisk: 0,
      quantityAtRisk: 0,
      action: "manager_check",
      rationale: "Нулевой остаток — требуется сверка",
    };
  }

  if (daysLeft <= thresholds.criticalDays) {
    return {
      batchId: batch.id,
      daysLeft,
      level: "critical",
      valueAtRisk,
      quantityAtRisk: quantity,
      action: "donate",
      rationale: "Крайний срок — пригодные продукты передаются Фонду",
    };
  }

  if (daysLeft <= thresholds.riskDays) {
    return {
      batchId: batch.id,
      daysLeft,
      level: "risk",
      valueAtRisk,
      quantityAtRisk: quantity,
      action: "discount",
      rationale: "Высокий риск списания — рекомендована скидка",
    };
  }

  if (daysLeft <= thresholds.attentionDays) {
    return {
      batchId: batch.id,
      daysLeft,
      level: "attention",
      valueAtRisk,
      quantityAtRisk: quantity,
      action: "discount",
      rationale: "Срок приближается — рекомендована скидка",
    };
  }

  return {
    batchId: batch.id,
    daysLeft,
    level: "ok",
    valueAtRisk: 0,
    quantityAtRisk: 0,
    action: "sell",
    rationale: "Срок годности в норме",
  };
}

export function canReserveForDonation(
  batch: BatchInput,
  now: Date,
  requestedQuantity: number,
  thresholds: Thresholds = defaultThresholds
): { allowed: boolean; reason: string } {
  const result = assessBatch(batch, now, thresholds);
  if (result.daysLeft < 0) {
    return { allowed: false, reason: "Просроченный товар нельзя передавать" };
  }
  if (batch.status !== "active") {
    return { allowed: false, reason: "Партия недоступна для резервирования" };
  }
  if (requestedQuantity <= 0 || requestedQuantity > batch.quantity) {
    return { allowed: false, reason: "Некорректное количество" };
  }
  if (result.action === "manager_check") {
    return { allowed: false, reason: "Требуется проверка менеджера" };
  }
  return { allowed: true, reason: "Можно передать Фонду" };
}
