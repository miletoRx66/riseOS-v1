// Regras puras dos atalhos do Hub (sem React nem Supabase), para poder testar.

export interface HubLinkBase {
  id: string;
  nome: string;
  descricao: string;
  url: string | null;
  categoria: string;
  departamento_id: string | null;
  ordem: number;
}

/**
 * Normaliza o endereço digitado. Aceita "site.com" (vira https://site.com).
 * Recusa qualquer coisa que não seja http(s) — javascript:, data:, etc.
 * Vazio → null (link "em breve").
 */
export function normalizarUrl(entrada: string): { url: string | null } | { erro: string } {
  const texto = entrada.trim();
  if (!texto) return { url: null };
  if (/\s/.test(texto)) return { erro: "O endereço não pode ter espaços" };

  const temEsquema = /^[a-z][a-z0-9+.-]*:/i.test(texto);
  const candidata = temEsquema ? texto : `https://${texto}`;
  let parsed: URL;
  try {
    parsed = new URL(candidata);
  } catch {
    return { erro: "Endereço inválido" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { erro: "Use um endereço que comece com http:// ou https://" };
  }
  if (!parsed.hostname.includes(".") && parsed.hostname !== "localhost") {
    return { erro: "Endereço inválido" };
  }
  if (candidata.length > 2000) return { erro: "Endereço muito longo" };
  return { url: candidata };
}

/** Busca sem acento e sem diferenciar maiúsculas em nome, descrição, categoria e endereço. */
export function filtrarLinks<T extends HubLinkBase>(links: T[], busca: string): T[] {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const termo = norm(busca.trim());
  if (!termo) return links;
  return links.filter((l) =>
    norm(`${l.nome} ${l.descricao} ${l.categoria} ${l.url ?? ""}`).includes(termo)
  );
}

/**
 * Troca a posição de um link com o vizinho dentro do mesmo grupo.
 * Devolve as atualizações de ordem a gravar (vazio se não houver vizinho).
 * Se os dois tiverem a mesma ordem, renumera o grupo inteiro de 10 em 10.
 */
export function moverLink<T extends HubLinkBase>(
  grupo: T[],
  id: string,
  direcao: -1 | 1
): Array<{ id: string; ordem: number }> {
  const ordenado = [...grupo].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
  const i = ordenado.findIndex((l) => l.id === id);
  const j = i + direcao;
  if (i < 0 || j < 0 || j >= ordenado.length) return [];

  const a = ordenado[i];
  const b = ordenado[j];
  if (a.ordem !== b.ordem) {
    return [
      { id: a.id, ordem: b.ordem },
      { id: b.id, ordem: a.ordem },
    ];
  }
  [ordenado[i], ordenado[j]] = [ordenado[j], ordenado[i]];
  return ordenado
    .map((l, k) => ({ id: l.id, ordem: (k + 1) * 10, antes: l.ordem }))
    .filter((x) => x.ordem !== x.antes)
    .map(({ id: lid, ordem }) => ({ id: lid, ordem }));
}

/** Endereço curto para mostrar no cartão. */
export function urlCurta(url: string): string {
  return url.replace(/^https?:\/\//, "").split(/[?#]/)[0].replace(/\/$/, "");
}
