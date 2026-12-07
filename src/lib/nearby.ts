import { NearbyPost } from './types';

const samplePosts: NearbyPost[] = [
  {
    id: 'sample-1',
    kind: 'give',
    category: 'food',
    title: 'Veg biryani, 4 plates',
    firstName: 'Aakash',
    distanceBand: 'Within 1 km',
    approximateMapPoint: { latitude: 37.7749, longitude: -122.4194 },
  },
  {
    id: 'sample-2',
    kind: 'give',
    category: 'water',
    title: 'Cold water bottles',
    firstName: 'Maya',
    distanceBand: 'Within 1 km',
    approximateMapPoint: { latitude: 37.7798, longitude: -122.4142 },
  },
  {
    id: 'sample-3',
    kind: 'need',
    category: 'clothes',
    title: 'A warm jacket',
    firstName: 'Sam',
    distanceBand: 'Within 3 km',
    approximateMapPoint: { latitude: 37.769, longitude: -122.427 },
  },
  {
    id: 'sample-4',
    kind: 'give',
    category: 'events',
    title: 'Open mic tonight',
    firstName: 'Priya',
    distanceBand: 'Within 3 km',
    approximateMapPoint: { latitude: 37.783, longitude: -122.423 },
  },
  {
    id: 'sample-5',
    kind: 'need',
    category: 'company',
    title: 'Company for a short walk',
    firstName: 'Leo',
    distanceBand: 'Within 5 km',
    approximateMapPoint: { latitude: 37.766, longitude: -122.411 },
  },
  {
    id: 'sample-6',
    kind: 'give',
    category: 'food',
    title: 'Fresh bread',
    firstName: 'Nora',
    distanceBand: 'Within 5 km',
    approximateMapPoint: { latitude: 37.786, longitude: -122.432 },
  },
  {
    id: 'sample-7',
    kind: 'need',
    category: 'water',
    title: 'Water for a community table',
    firstName: 'Ravi',
    distanceBand: 'Within 3 km',
    approximateMapPoint: { latitude: 37.772, longitude: -122.405 },
  },
  {
    id: 'sample-8',
    kind: 'give',
    category: 'clothes',
    title: 'Clean winter scarves',
    firstName: 'Inez',
    distanceBand: 'Within 5 km',
    approximateMapPoint: { latitude: 37.789, longitude: -122.416 },
  },
];

/**
 * The only data boundary used by Nearby. Slice 4 replaces this body with the
 * privacy-preserving server function. Sample map points are illustrative area
 * points, not pickup locations and not derived from a person's exact location.
 */
export async function getNearbyPosts(): Promise<NearbyPost[]> {
  await Promise.resolve();
  return samplePosts;
}
