export function formatDistance(distanceM: number): string {
  if (distanceM < 1000) return `${Math.max(distanceM, 50)} m`;

  const kilometers = distanceM / 1000;
  return `${kilometers.toFixed(1).replace(/\.0$/, '')} km`;
}

export function formatHoldUntil(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const hours = date.getHours();
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = hours < 12 ? 'am' : 'pm';
  const minutes = date.getMinutes();
  return minutes === 0
    ? `${hour12}${suffix}`
    : `${hour12}:${String(minutes).padStart(2, '0')}${suffix}`;
}

export function formatRelativeTime(value: string, now = Date.now()): string {
  const date = new Date(value);
  const elapsed = Math.max(0, now - date.getTime());
  if (!Number.isFinite(elapsed)) return 'Date unavailable';
  if (elapsed < 60_000) return 'Just now';
  if (elapsed < 3_600_000) return Math.floor(elapsed / 60_000) + 'm ago';
  if (elapsed < 86_400_000) return Math.floor(elapsed / 3_600_000) + 'h ago';
  if (elapsed <= 7 * 86_400_000) return Math.floor(elapsed / 86_400_000) + 'd ago';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric',
  });
}
