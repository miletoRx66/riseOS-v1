/** Cor translúcida que funciona com hex ("#4ACEAD") e com tokens do tema ("var(--rise-pos)").
 *  `alfa` aceita 0–1 ou o byte de alfa do hex (0x00–0xff), como no antigo `${cor}20`. */
export function tint(cor: string | null | undefined, alfa: number): string {
  const base = cor || "var(--rise-fg-3)";
  const a = alfa > 1 ? alfa / 255 : alfa;
  const pct = Math.round(Math.max(0, Math.min(1, a)) * 1000) / 10;
  return `color-mix(in srgb, ${base} ${pct}%, transparent)`;
}
