export const storedPostCategories = [
  'food',
  'water',
  'clothes',
  'events',
  'company',
  'other',
] as const;

export const nearbyCategoryFilters = ['food', 'clothes', 'events', 'company'] as const;

export const postFormCategories = [
  'food',
  'clothes',
  'events',
  'company',
  'other',
] as const;

export type Category = (typeof storedPostCategories)[number];
export type NearbyCategory = (typeof nearbyCategoryFilters)[number];
export type PostFormCategory = (typeof postFormCategories)[number];
