import { daysUntil, defaultThresholds } from "../expiry/engine";
import type { FundInventoryStatus, KitHouseholdType } from "./domain";

export type KitInventoryItem = {
  id: string;
  productName: string;
  category: string;
  quantity: number;
  unit: string;
  expirationDate: Date;
  status: FundInventoryStatus;
  estimatedPrice: number | null;
};

export type KitTemplate = {
  id: string;
  name: string;
  householdType: KitHouseholdType;
  excludedCategories: string[];
};

export type KitRequirement = {
  category: string;
  minQuantity: number;
  maxQuantity: number | null;
  required: boolean;
  priority: number;
};

export type PlannedKitItem = {
  inventoryItemId: string;
  productName: string;
  category: string;
  quantity: number;
  unit: string;
  expirationDate: Date;
};

export type PlannedKit = {
  items: PlannedKitItem[];
  unitsUsed: number;
  estimatedPrice: number;
};

export type KitShortageReason =
  | "excluded_by_template"
  | "no_usable_items"
  | "insufficient_quantity";

export type KitShortage = {
  category: string;
  required: boolean;
  missingQuantity: number;
  reason: KitShortageReason;
};

export type ExpiringSoonItem = {
  inventoryItemId: string;
  productName: string;
  category: string;
  daysLeft: number;
  quantityRemaining: number;
};

export type KitPlanSummary = {
  plannedKitsCount: number;
  totalUnitsUsed: number;
  estimatedTotalPrice: number;
};

export type KitPlan = {
  plannedKits: PlannedKit[];
  shortages: KitShortage[];
  expiringSoon: ExpiringSoonItem[];
  summary: KitPlanSummary;
};

type PoolItem = KitInventoryItem & { remaining: number };

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}

function isUsable(item: KitInventoryItem, now: Date): boolean {
  return (
    item.status === "received" &&
    item.quantity > 0 &&
    daysUntil(item.expirationDate, now) >= 1
  );
}

function comparePoolItems(a: PoolItem, b: PoolItem): number {
  const byExpiration = a.expirationDate.getTime() - b.expirationDate.getTime();
  if (byExpiration !== 0) return byExpiration;
  if (a.category !== b.category) return a.category < b.category ? -1 : 1;
  if (a.productName !== b.productName)
    return a.productName < b.productName ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

function compareRequirements(a: KitRequirement, b: KitRequirement): number {
  if (a.priority !== b.priority) return b.priority - a.priority;
  if (a.category === b.category) return 0;
  return a.category < b.category ? -1 : 1;
}

export function planKits(
  inventoryItems: KitInventoryItem[],
  template: KitTemplate,
  requirements: KitRequirement[],
  now: Date,
  desiredKits?: number
): KitPlan {
  const pool = new Map<string, PoolItem>();
  for (const item of inventoryItems) {
    if (!isUsable(item, now)) continue;
    pool.set(item.id, { ...item, remaining: item.quantity });
  }
  const ordered = [...pool.values()].sort(comparePoolItems);

  const normalizedRequirements = requirements
    .filter((requirement) => requirement.minQuantity > 0)
    .sort(compareRequirements);

  const shortages: KitShortage[] = [];
  const shortageCategories = new Set<string>();
  const plannedKits: PlannedKit[] = [];
  const kitLimit = Math.max(0, desiredKits ?? Number.POSITIVE_INFINITY);

  for (let kitIndex = 0; kitIndex < kitLimit; kitIndex += 1) {
    if (normalizedRequirements.length === 0) break;

    const attemptItems: PlannedKitItem[] = [];
    let attemptUnits = 0;
    let attemptPrice = 0;
    let complete = true;

    for (const requirement of normalizedRequirements) {
      const target =
        requirement.maxQuantity === null
          ? requirement.minQuantity
          : Math.min(requirement.minQuantity, requirement.maxQuantity);

      if (template.excludedCategories.includes(requirement.category)) {
        recordShortage(shortages, shortageCategories, {
          category: requirement.category,
          required: requirement.required,
          missingQuantity: target,
          reason: "excluded_by_template",
        });
        if (requirement.required) {
          complete = false;
          break;
        }
        continue;
      }

      const candidates = ordered.filter(
        (candidate) =>
          candidate.category === requirement.category && candidate.remaining > 0
      );
      const availableQuantity = candidates.reduce(
        (sum, candidate) => sum + candidate.remaining,
        0
      );

      if (candidates.length === 0) {
        recordShortage(shortages, shortageCategories, {
          category: requirement.category,
          required: requirement.required,
          missingQuantity: target,
          reason: "no_usable_items",
        });
        if (requirement.required) {
          complete = false;
          break;
        }
        continue;
      }

      if (availableQuantity < target) {
        recordShortage(shortages, shortageCategories, {
          category: requirement.category,
          required: requirement.required,
          missingQuantity: roundPrice(target - availableQuantity),
          reason: "insufficient_quantity",
        });
        if (requirement.required) {
          complete = false;
          break;
        }
        continue;
      }

      let toTake = target;
      for (const candidate of candidates) {
        if (toTake <= 0) break;
        const take = Math.min(toTake, candidate.remaining);
        if (take <= 0) continue;
        candidate.remaining -= take;
        toTake -= take;
        attemptItems.push({
          inventoryItemId: candidate.id,
          productName: candidate.productName,
          category: candidate.category,
          quantity: take,
          unit: candidate.unit,
          expirationDate: candidate.expirationDate,
        });
        attemptUnits += take;
        attemptPrice += take * (candidate.estimatedPrice ?? 0);
      }
    }

    if (!complete || attemptItems.length === 0) {
      for (const allocated of attemptItems) {
        const poolItem = pool.get(allocated.inventoryItemId);
        if (poolItem) poolItem.remaining += allocated.quantity;
      }
      break;
    }

    plannedKits.push({
      items: attemptItems,
      unitsUsed: attemptUnits,
      estimatedPrice: roundPrice(attemptPrice),
    });
  }

  const expiringSoon = ordered
    .filter(
      (candidate) => daysUntil(candidate.expirationDate, now) <= defaultThresholds.riskDays
    )
    .map((candidate) => ({
      inventoryItemId: candidate.id,
      productName: candidate.productName,
      category: candidate.category,
      daysLeft: daysUntil(candidate.expirationDate, now),
      quantityRemaining: candidate.remaining,
    }));

  const totalUnitsUsed = plannedKits.reduce(
    (sum, kit) => sum + kit.unitsUsed,
    0
  );
  const estimatedTotalPrice = roundPrice(
    plannedKits.reduce((sum, kit) => sum + kit.estimatedPrice, 0)
  );

  return {
    plannedKits,
    shortages,
    expiringSoon,
    summary: {
      plannedKitsCount: plannedKits.length,
      totalUnitsUsed,
      estimatedTotalPrice,
    },
  };
}

function recordShortage(
  shortages: KitShortage[],
  seenCategories: Set<string>,
  shortage: KitShortage
): void {
  if (seenCategories.has(shortage.category)) return;
  seenCategories.add(shortage.category);
  shortages.push(shortage);
}
