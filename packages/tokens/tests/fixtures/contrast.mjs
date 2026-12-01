import assert from 'node:assert/strict';

function channels(color) {
  if (typeof color !== 'string') return color;
  assert.match(color, /^#[\da-f]{6}$/i);
  return [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255);
}

function luminance(color) {
  const [r, g, b] = channels(color).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

export function composite(front, alpha, back) {
  const background = channels(back);
  return channels(front).map((channel, index) => channel * alpha + background[index] * (1 - alpha));
}

export function assertRatio(first, second, expected) {
  assert.equal(contrast(first, second).toFixed(2), expected.toFixed(2), `${first} on ${second}`);
}
