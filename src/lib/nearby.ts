import { NearbyPost } from './types';

const samplePosts: NearbyPost[] = [
  {
    id: 'sample-1',
    kind: 'give',
    category: 'food',
    title: 'Veg biryani, 4 plates',
    firstName: 'Ravi',
    image: 'biryani',
    featured: true,
    detail: 'still warm',
    distance: '400 m',
    timeLeft: '2 h left',
    urgency: 'Going fast',
    history: 'Gave 6 times',
    description: 'Made too much. Fresh today, still warm. Bring a box if you can.',
    photoCount: 3,
    distanceBand: 'Within 1 km',
    approximateMapPoint: { latitude: 37.3382, longitude: -121.8863 },
  },
  {
    id: 'sample-2',
    kind: 'give',
    category: 'water',
    title: 'Needs a few water bottles',
    firstName: 'Meena',
    image: 'water',
    detail: 'power cut',
    distance: '1.6 km',
    distanceBand: 'Within 1 km',
    approximateMapPoint: { latitude: 37.344, longitude: -121.879 },
  },
  {
    id: 'sample-3',
    kind: 'need',
    category: 'clothes',
    title: 'Warm winter jacket',
    firstName: 'Sam',
    image: 'jacket',
    detail: 'Medium · today',
    distance: '1 km',
    distanceBand: 'Within 3 km',
    approximateMapPoint: { latitude: 37.331, longitude: -121.894 },
  },
  {
    id: 'sample-4',
    kind: 'give',
    category: 'events',
    title: 'Open mic tonight',
    firstName: 'Priya',
    image: 'books',
    detail: 'Walk at 8 PM',
    distance: '2 km',
    distanceBand: 'Within 3 km',
    approximateMapPoint: { latitude: 37.35, longitude: -121.89 },
  },
  {
    id: 'sample-5',
    kind: 'need',
    category: 'company',
    title: 'Company for a short walk',
    firstName: 'Leo',
    image: 'books',
    detail: 'Walk at 8 PM',
    distance: '2 km',
    distanceBand: 'Within 5 km',
    approximateMapPoint: { latitude: 37.329, longitude: -121.878 },
  },
  {
    id: 'sample-6',
    kind: 'give',
    category: 'food',
    title: 'Fresh bread',
    firstName: 'Nora',
    image: 'bread',
    detail: 'baked today',
    distance: '600 m',
    distanceBand: 'Within 5 km',
    approximateMapPoint: { latitude: 37.352, longitude: -121.9 },
  },
  {
    id: 'sample-7',
    kind: 'need',
    category: 'water',
    title: 'Water for a community table',
    firstName: 'Ravi',
    image: 'water',
    detail: 'community table',
    distance: '2 km',
    distanceBand: 'Within 3 km',
    approximateMapPoint: { latitude: 37.336, longitude: -121.868 },
  },
  {
    id: 'sample-8',
    kind: 'give',
    category: 'clothes',
    title: 'Clean winter scarves',
    firstName: 'Inez',
    image: 'jacket',
    detail: 'clean · today',
    distance: '3 km',
    distanceBand: 'Within 5 km',
    approximateMapPoint: { latitude: 37.355, longitude: -121.884 },
  },
];

/**
 * The only data boundary used by Nearby. Slice 4 replaces this body with the
 * privacy-preserving server function. Sample map points are illustrative area
 * points, not pickup locations and not derived from a person's exact location.
 */
export async function getNearbyPosts(): Promise<NearbyPost[]> {
  await Promise.resolve();
  return [samplePosts[0], samplePosts[2], samplePosts[1], ...samplePosts.slice(3)];
}

export async function getNearbyPost(id: string): Promise<NearbyPost | undefined> {
  await Promise.resolve();
  return samplePosts.find((post) => post.id === id);
}

export const nearbySampleCopy = {
  area: 'San Jose, within 2 km',
  searchPlaceholder: 'Search food, water, meetups',
} as const;

export const welcomePins = [
  { key: 'biryani', label: 'Veg biryani', detail: '400 m', image: 'biryani' },
  { key: 'jacket', label: 'Warm jacket', detail: '1 km', image: 'jacket' },
  { key: 'water', label: 'Water bottles', detail: '300 m', image: 'water' },
  { key: 'books', label: 'Kids books', detail: '900 m', image: 'books' },
  { key: 'bread', label: 'Fresh bread', detail: '600 m', image: 'bread' },
  { key: 'walk', label: 'Walk at 8 PM', detail: '2 going', image: undefined },
] as const;
