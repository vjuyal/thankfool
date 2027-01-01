import type { Category } from './categories';
import type { WaterGateState } from './water-availability';

export type { Category } from './categories';
export type PostKind = 'give' | 'need';
export type WaterType = 'bottled' | 'filtered' | 'tap';

export type WaterPoint = {
  id: string;
  ownerId: string;
  ownerFirstName: string;
  name: string;
  kind: 'place' | 'gate';
  lat: number;
  lng: number;
  waterTypes: WaterType[];
  opensAt?: string;
  closesAt?: string;
  ownerNotes: string[];
  createdAt: string;
  distanceM: number;
  mapDistanceM?: number;
  lastConfirmedAt?: string;
  confirmationCountMonth?: number;
  distinctConfirmers90d?: number;
  verified: boolean;
  viewerConfirmed: boolean;
  availability?: WaterGateState;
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
  availableUntil?: string;
  reservedUntil?: string;
  reservedFirstName?: string;
  distanceM?: number;
  approximateMapPoint?: { latitude: number; longitude: number };
  featured?: boolean;
  detail: string;
  timeLeft?: string;
  urgency?: string;
  history?: string;
  description?: string;
  photoCount?: number;
};
