// Regras puras do Social (migration 027). Datas "AAAA-MM-DD".

export type StatusSocial = "roteirizando" | "design" | "design_ok" | "agendado" | "publicado";
export type TipoOpcao = "canal" | "formato" | "objetivo";
export type Tom = "default" | "success" | "warning" | "error" | "info" | "brand";

export const STATUS_SOCIAL: { valor: StatusSocial; rotulo: string; tom: Tom; cor: string }[] = [
  { valor: "roteirizando", rotulo: "Roteirizando", tom: "warning", cor: "var(--rise-warn)" },
  { valor: "design", rotulo: "Design", tom: "info", cor: "var(--rise-s4)" },
  { valor: "design_ok", rotulo: "Design OK", tom: "brand", cor: "var(--rise-brand)" },
  { valor: "agendado", rotulo: "Agendado", tom: "info", cor: "var(--rise-info)" },
  { valor: "publicado", rotulo: "Publicado", tom: "success", cor: "var(--rise-pos)" },
];
export const statusInfo = (s: StatusSocial) => STATUS_SOCIAL.find((x) => x.valor === s) ?? STATUS_SOCIAL[0];

export const TIPOS_OPCAO: Record<TipoOpcao, { rotulo: string; plural: string }> = {
  canal: { rotulo: "Canal", plural: "Canais" },
  formato: { rotulo: "Formato", plural: "Formatos" },
  objetivo: { rotulo: "Objetivo", plural: "Objetivos" },
};

export interface ConteudoBase {
  data: string;
  status: StatusSocial;
  canais: string[];
}

/** Passou da data e ainda não foi publicado. */
export const estaAtrasado = (c: ConteudoBase, hoje: string) => c.status !== "publicado" && c.data < hoje;

/** Em produção = ainda não agendado nem publicado. */
export const emProducao = (c: ConteudoBase) => c.status === "roteirizando" || c.status === "design" || c.status === "design_ok";

export function indicadoresSocial(conteudos: ConteudoBase[], hoje: string, prefixoMes: string) {
  const doMes = conteudos.filter((c) => c.data.startsWith(prefixoMes));
  const proximos7 = (() => {
    const fim = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10) + 7)).toISOString().slice(0, 10);
    return conteudos.filter((c) => c.data >= hoje && c.data <= fim && c.status !== "publicado").length;
  })();
  return {
    noMes: doMes.length,
    publicadosNoMes: doMes.filter((c) => c.status === "publicado").length,
    agendados: conteudos.filter((c) => c.status === "agendado" && c.data >= hoje).length,
    emProducao: conteudos.filter(emProducao).length,
    atrasados: conteudos.filter((c) => estaAtrasado(c, hoje)).length,
    proximos7,
  };
}

/** Quantos conteúdos do conjunto usam cada canal. */
export function contarPorCanal(conteudos: ConteudoBase[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of conteudos) for (const id of c.canais) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}

const celula = (v: string) => (/[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function socialParaCsv(
  linhas: { data: string; hora: string | null; titulo: string; status: StatusSocial; canais: string[]; formato: string | null;
    objetivo: string | null; responsavel: string | null; legenda: string | null; link_publicacao: string | null }[],
): string {
  const cab = ["Data", "Hora", "Conteúdo", "Andamento", "Canais", "Formato", "Objetivo", "Responsável", "Legenda", "Link"];
  const corpo = linhas.map((l) => [
    `${l.data.slice(8, 10)}/${l.data.slice(5, 7)}/${l.data.slice(0, 4)}`, l.hora?.slice(0, 5) ?? "", l.titulo,
    statusInfo(l.status).rotulo, l.canais.join(", "), l.formato ?? "", l.objetivo ?? "", l.responsavel ?? "",
    l.legenda ?? "", l.link_publicacao ?? "",
  ]);
  return "﻿" + [cab, ...corpo].map((r) => r.map(celula).join(";")).join("\r\n") + "\r\n";
}
