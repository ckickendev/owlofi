import { colors } from '../theme';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

it.each([
  ['text', 'night'],
  ['text', 'deep'],
  ['text', 'line'],
  ['soft', 'night'],
  ['soft', 'deep'],
  ['lamp', 'night'],
  ['moon', 'deep'],
  ['ink', 'lamp'],
  ['ink', 'moon'],
] as const)('%s on %s is easy enough to read', (front, back) => {
  expect(contrast(colors[front], colors[back])).toBeGreaterThanOrEqual(4.5);
});
