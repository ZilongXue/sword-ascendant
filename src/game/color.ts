export type RGB = [number, number, number];
export const mixColor = (a: number, b: number, k: number): number => {
  const m = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return m(16) | m(8) | m(0);
};
/** how much a multiply colour darkens the picture: 0 none, 1 a lot */
export const darkness = (c: number): number => Math.max(0, Math.min(1, (0.92 - (((c >> 16) & 255) * 0.35 + ((c >> 8) & 255) * 0.5 + (c & 255) * 0.15) / 255) / 0.45));
