// Menções em texto livre: "@Nome Completo" (pessoa) ou "@Departamento".
// O texto guarda o nome por extenso; os ids vão em colunas próprias para o
// banco decidir quem avisar.

export interface AlvoMencao {
  tipo: "usuario" | "departamento";
  id: string;
  nome: string;
}

export interface Trecho {
  texto: string;
  alvo?: AlvoMencao;
}

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Letra, número ou sublinhado logo depois do nome quer dizer que o nome continua
const continuaPalavra = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);

/** Quebra o texto em trechos, marcando as menções reconhecidas. */
export function separarMencoes(textoOriginal: string, alvos: AlvoMencao[]): Trecho[] {
  // NFC para que cada posição do texto corresponda à mesma posição normalizada
  const texto = textoOriginal.normalize("NFC");
  const ordenados = [...alvos].filter((a) => a.nome.trim()).sort((a, b) => b.nome.length - a.nome.length);
  const base = normalizar(texto);
  const trechos: Trecho[] = [];
  let livre = "";
  let i = 0;

  while (i < texto.length) {
    const anterior = i > 0 ? texto[i - 1] : undefined;
    if (texto[i] === "@" && !continuaPalavra(anterior)) {
      const achado = ordenados.find((a) => {
        const n = normalizar(a.nome);
        return base.startsWith(n, i + 1) && !continuaPalavra(texto[i + 1 + n.length]);
      });
      if (achado) {
        if (livre) trechos.push({ texto: livre });
        livre = "";
        const fim = i + 1 + achado.nome.length;
        trechos.push({ texto: texto.slice(i, fim), alvo: achado });
        i = fim;
        continue;
      }
    }
    livre += texto[i];
    i++;
  }
  if (livre) trechos.push({ texto: livre });
  return trechos;
}

/** Ids mencionados, sem repetição, separados por tipo. */
export function extrairMencoes(texto: string, alvos: AlvoMencao[]) {
  const usuarios = new Set<string>();
  const departamentos = new Set<string>();
  for (const t of separarMencoes(texto, alvos)) {
    if (t.alvo?.tipo === "usuario") usuarios.add(t.alvo.id);
    if (t.alvo?.tipo === "departamento") departamentos.add(t.alvo.id);
  }
  return { mencoes: [...usuarios], departamentos_mencionados: [...departamentos] };
}

/** "@" sendo digitado na posição do cursor: devolve o termo ou null. */
export function termoEmDigitacao(texto: string, cursor: number): { inicio: number; termo: string } | null {
  const antes = texto.slice(0, cursor);
  const at = antes.lastIndexOf("@");
  if (at < 0) return null;
  if (at > 0 && continuaPalavra(antes[at - 1])) return null;
  const termo = antes.slice(at + 1);
  if (termo.length > 40 || /\n/.test(termo) || /\s{2}/.test(termo)) return null;
  return { inicio: at, termo };
}

/** Sugestões para o termo digitado (até `limite`). */
export function sugerirAlvos(termo: string, alvos: AlvoMencao[], limite = 6): AlvoMencao[] {
  const t = normalizar(termo.trim());
  return alvos
    .filter((a) => !t || normalizar(a.nome).split(/\s+/).some((p) => p.startsWith(t)) || normalizar(a.nome).startsWith(t))
    .slice(0, limite);
}
