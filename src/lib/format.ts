export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatBRLCompact(value: number): string {
  if (value >= 1_000_000_000)
    return `R$ ${(value / 1_000_000_000).toFixed(1).replace(".", ",")}B`;
  if (value >= 1_000_000)
    return `R$ ${(value / 1_000_000).toFixed(1).replace(".", ",")}M`;
  if (value >= 1_000)
    return `R$ ${(value / 1_000).toFixed(0)}K`;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Converte para Date sem deslocar o dia. Colunas `date` do Postgres chegam como
 * "YYYY-MM-DD", que `new Date()` interpreta como meia-noite UTC — em Brasília
 * isso vira o dia anterior. Datas sem horário são lidas no fuso local.
 */
export function paraData(valor: string | Date): Date {
  if (valor instanceof Date) return valor;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(valor);
}
