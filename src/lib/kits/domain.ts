export const fundInventoryStatuses = [
  "received",
  "allocated",
  "issued",
  "written_off",
] as const;

export type FundInventoryStatus = (typeof fundInventoryStatuses)[number];

export const kitStatuses = [
  "planned",
  "assembling",
  "assembled",
  "issued",
  "cancelled",
] as const;

export type KitStatus = (typeof kitStatuses)[number];

export const kitHouseholdTypes = [
  "single",
  "family",
  "elderly",
  "child",
  "no_cooking",
] as const;

export type KitHouseholdType = (typeof kitHouseholdTypes)[number];
