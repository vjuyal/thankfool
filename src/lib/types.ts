export const categories = ['food', 'water', 'clothes', 'events', 'company'] as const;
export type Category = (typeof categories)[number];
export type PostKind = 'give' | 'need';

export type NearbyPost = {
  id: string;
  kind: PostKind;
  category: Category;
  title: string;
  firstName: string;
  image: import('./placeholders').PlaceholderKey;
  featured?: boolean;
  detail: string;
  distance: string;
  timeLeft?: string;
  urgency?: string;
  history?: string;
  description?: string;
  photoCount?: number;
  distanceBand: 'Within 1 km' | 'Within 3 km' | 'Within 5 km';
  approximateMapPoint: { latitude: number; longitude: number };
};
