import type { KitInventoryItem, KitRequirement, KitTemplate } from "./composer";
import { planKits } from "./composer";

export function calculateTemplateCapacity(
  template: KitTemplate,
  requirements: KitRequirement[],
  inventoryItems: KitInventoryItem[],
  now: Date
): number {
  return planKits(inventoryItems, template, requirements, now).summary
    .plannedKitsCount;
}
