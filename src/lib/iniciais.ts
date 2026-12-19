/** Duas iniciais do nome: primeira letra do primeiro e do último nome ("Andre Mileto" → "AM").
 *  Nome de uma palavra usa as duas primeiras letras ("Admin" → "AD"). Ignora "de", "da", "dos"... */
const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

export function iniciais(nome?: string | null): string {
  const partes = (nome ?? "")
    .trim()
    .split(/\s+/)
    .filter((p) => p && !PARTICULAS.has(p.toLowerCase()));
  if (partes.length === 0) return "?";
  const letra = (p: string) => (Array.from(p)[0] ?? "").toLocaleUpperCase("pt-BR");
  if (partes.length === 1) return Array.from(partes[0]).slice(0, 2).join("").toLocaleUpperCase("pt-BR");
  return letra(partes[0]) + letra(partes[partes.length - 1]);
}
