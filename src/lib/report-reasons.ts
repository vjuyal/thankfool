// The report sheet submits the original value. Only the copy changes.
const reasons = new Map<string, { label: string; headline: string }>([
  ['Not free', { label: "They're asking for money", headline: 'Asking for money' }],
  ['Spam or ad', { label: 'Spam or a scam', headline: 'Spam or a scam' }],
  ['Wrong category', { label: 'Wrong category', headline: 'Wrong category' }],
  [
    'Feels unsafe',
    { label: 'Inappropriate or unsafe', headline: 'Inappropriate or unsafe' },
  ],
  ['Something else', { label: 'Something else', headline: 'Something else' }],
]);

export function reportLabel(value: string) {
  return reasons.get(value)?.label ?? value;
}

export function reportHeadline(value: string) {
  return value === 'other' ? 'Something else' : (reasons.get(value)?.headline ?? value);
}

export function removalMessage(value?: string | null) {
  const reason = value && reasons.get(value);
  if (!reason || value === 'Something else') return "Removed. This isn't allowed here.";
  return 'Removed. ' + reason.headline + " isn't allowed here.";
}
