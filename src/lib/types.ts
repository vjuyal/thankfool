export const categories = ['food', 'water', 'clothes', 'events', 'company'] as const;
export type Category = (typeof categories)[number];
export type PostKind = 'give' | 'need';
export type WaterType = 'bottled' | 'filtered' | 'tap';

export type WaterPoint = {
  id: string;
  name: string;
  kind: 'place';
  lat: number;
  lng: number;
  waterTypes: WaterType[];
  opensAt: string;
  closesAt: string;
  ownerNotes: string[];
  createdAt: string;
  distanceM: number;
  mapX: number;
  mapY: number;
};

export type NearbyPost = {
  id: string;
  userId: string;
  kind: PostKind;
  category: Category;
  title: string;
  firstName: string;
  photoUrl?: string;
  photoUrls?: string[];
  status: string;
  expiresAt: string;
  createdAt: string;
  giveCount: number;
  distanceM: number;
  featured?: boolean;
  detail: string;
  timeLeft?: string;
  urgency?: string;
  history?: string;
  description?: string;
  photoCount?: number;
};
