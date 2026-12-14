export function formatDistance(distanceM: number): string {
  if (distanceM < 1000) return `${Math.max(distanceM, 50)} m`;

  const kilometers = distanceM / 1000;
  return `${kilometers.toFixed(1).replace(/\.0$/, '')} km`;
}
