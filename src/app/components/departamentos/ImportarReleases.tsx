import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Alert } from "../common/Alert";
import { useToast } from "../../context/ToastContext";
import {
  COLUNAS_MODELO, arquivoComEntregaUnica, camposParaAtualizar, lerLinhas, mapearColunas, planejarImportacao, releasesParaCsv,
  type Campo, type LinhaRelease,
} from "../../../lib/importarReleases";
import {
  atualizarReleaseImportada, criarProjetos, criarReleasesEmLote, mensagemErroRelease,
  type ProjetoDB, type ReleaseDB,
} from "../../../lib/services/releases";

const CORES = ["#D97706", "#0D9488", "#7C3AED", "#2563EB", "#16A34A", "#DB2777", "#64748B", "#4ACEAD"];
const ROTULOS: Record<Campo, string> = {
  projeto: "Projeto", versao: "Número/versão", nome: "Nome", modulo: "Módulo", status: "Andamento", inicio: "Início",
  entrega_prevista: "Entrega prevista", entrega_real: "Entrega real", p0: "P0", descricao: "Descrição",
  id_externo: "ID do Track",
};

export function baixarCsv(nome: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

const MODELO = releasesParaCsv([
  { projeto: "Apex", versao: "1.5", nome: "Distribuição parte 2 — lock-up, ANBIMA, histórico, triagem", modulo: "Distribuição",
    status: "em desenvolvimento", inicio: "2026-12-09", entrega_prevista: "2026-12-23", entrega_real: null, p0: false,
    descricao: "Lock-up, ANBIMA, histórico e triagem na distribuição de fundos" },
  { projeto: "Rise Private", versao: "3.21", nome: "Correções do pentest", modulo: "Segurança",
    status: "entregue", inicio: "2026-12-01", entrega_prevista: "2026-12-15", entrega_real: "2026-12-16", p0: true, descricao: "" },
]);

export function ImportarReleases({ departamentoId, projetos, releases, onImportou, onFechar }: {
  departamentoId: string;
  projetos: ProjetoDB[];
  releases: ReleaseDB[];
  onImportou: () => Promise<void> | void;
  onFechar: () => void;
}) {
  const toast = useToast();
  const arquivo = useRef<HTMLInputElement>(null);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);
  const [mapa, setMapa] = useState<Partial<Record<Campo, string>>>({});
  const [lidas, setLidas] = useState<{ validas: LinhaRelease[]; erros: { linha: number; motivo: string }[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [importando, setImportando] = useState(false);

  const plano = useMemo(
    () => (lidas ? planejarImportacao(lidas.validas, projetos, releases, mapa) : null),
    [lidas, projetos, releases, mapa],
  );
  const avisos = lidas?.validas.filter((l) => l.avisos.length) ?? [];

  const ler = (f: File) => {
    setErro(null);
    setLidas(null);
    setNomeArquivo(f.name);
    Papa.parse<Record<string, unknown>>(f, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (r) => {
        const cab = (r.meta.fields ?? []).filter(Boolean);
        const m = mapearColunas(cab);
        if (!m.projeto) return setErro(`Não achei a coluna do projeto. Colunas do arquivo: ${cab.join(", ") || "nenhuma"}.`);
        if (!m.versao && !m.nome) return setErro("Não achei a coluna do número/versão nem a do nome da release.");
        if (!m.entrega_prevista && !m.entrega_real) return setErro("Não achei nenhuma coluna de data de entrega.");
        if (r.data.length > 2000) return setErro(`O arquivo tem ${r.data.length} linhas. Importe no máximo 2.000 por vez.`);
        setMapa(m);
        setLidas(lerLinhas(r.data, m));
      },
      error: () => setErro("Não foi possível ler o arquivo. Use CSV com a primeira linha de títulos."),
    });
  };

  const importar = async () => {
    if (!plano) return;
    setImportando(true);
    try {
      // 1. projetos que ainda não existem
      const base = Math.max(0, ...projetos.map((p) => p.ordem));
      const criados = await criarProjetos(departamentoId, plano.projetosNovos.map((nome, i) => ({
        nome, cor: CORES[(projetos.length + i) % CORES.length], ordem: base + i + 1,
      })));
      const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const idProjeto = new Map([...projetos, ...criados].map((p) => [norm(p.nome), p.id]));

      // 2. novas
      await criarReleasesEmLote(departamentoId, plano.inserir.map((l) => ({
        projeto_id: idProjeto.get(norm(l.projeto))!,
        versao: l.versao, nome: l.nome, modulo: l.modulo, descricao: l.descricao, p0: l.p0, okr_id: null,
        inicio: l.inicio, entrega_prevista: l.entrega_prevista, entrega_real: l.entrega_real, status: l.status,
        id_externo: l.id_externo,
      })));

      // 3. alteradas (só os campos que vieram no arquivo)
      for (let i = 0; i < plano.atualizar.length; i += 10) {
        await Promise.all(plano.atualizar.slice(i, i + 10).map(({ id, linha }) => {
          const campos = camposParaAtualizar(linha, mapa);
          return atualizarReleaseImportada(id, Object.fromEntries(campos.map((c) => [c, linha[c]])) as never);
        }));
      }

      await onImportou();
      toast.success(`Importação concluída: ${plano.inserir.length} nova${plano.inserir.length === 1 ? "" : "s"}, ${plano.atualizar.length} atualizada${plano.atualizar.length === 1 ? "" : "s"}`);
      onFechar();
    } catch (e) {
      await onImportou();
      setErro(`A importação parou no meio: ${mensagemErroRelease(e)}. O que já foi gravado ficou; corrija o arquivo e importe de novo (nada é duplicado).`);
    } finally {
      setImportando(false);
    }
  };

  const total = plano ? plano.inserir.length + plano.atualizar.length : 0;

  return (
    <Modal isOpen onClose={onFechar} size="lg" title="Importar releases"
      description="CSV exportado do Track (ou no modelo). Releases já existentes são reconhecidas pelo projeto + número e só são atualizadas — nunca duplicadas."
      footer={
        <div className="flex justify-between gap-2 w-full flex-wrap">
          <Button variant="ghost" onClick={() => baixarCsv("modelo-releases.csv", MODELO)}><Download size={15} /> Baixar modelo</Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
            <Button loading={importando} disabled={!plano || total === 0} onClick={importar}>
              <Upload size={15} /> {plano && total ? `Importar ${total} release${total === 1 ? "" : "s"}` : "Importar"}
            </Button>
          </div>
        </div>
      }>
      <div className="flex flex-col gap-4">
        <input ref={arquivo} type="file" accept=".csv,text/csv" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) ler(f); e.target.value = ""; }} />
        <button type="button" onClick={() => arquivo.current?.click()}
          className="flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-rise-line-3 p-6 text-center hover:border-brand hover:bg-rise-hover transition-colors">
          <FileSpreadsheet size={22} className="text-rise-fg-3" />
          <span className="text-rise-fg text-[14px] font-medium">{nomeArquivo ?? "Escolher arquivo CSV"}</span>
          <span className="text-rise-fg-3 text-[12px]">
            Aceita o export do Track (Projeto, Versão, Release, Status, Início, Entrega (ET), Entrega (backlog), Descrição, ID da release) e o modelo: {COLUNAS_MODELO.join(", ")}
          </span>
        </button>

        {erro && <Alert tone="error" title="Não deu para importar">{erro}</Alert>}

        {lidas && plano && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                ["Novas", plano.inserir.length, "text-pos"],
                ["Atualizadas", plano.atualizar.length, "text-brand"],
                ["Sem mudança", plano.iguais, "text-rise-fg-2"],
                ["Com erro", lidas.erros.length + plano.repetidasNoArquivo.length, lidas.erros.length ? "text-neg" : "text-rise-fg-2"],
              ].map(([r, v, c]) => (
                <div key={r as string} className="rounded-[10px] border border-rise-line p-3">
                  <p className="text-rise-fg-3 text-[12px]">{r}</p>
                  <p className={`font-data num text-[22px] font-semibold ${c}`}>{v}</p>
                </div>
              ))}
            </div>

            <p className="text-rise-fg-3 text-[12px]">
              Colunas usadas: {(Object.keys(mapa) as Campo[]).map((c) => `${ROTULOS[c]} ← "${mapa[c]}"`).join(" · ")}.
              {" "}Colunas ausentes não apagam o que já está cadastrado.
            </p>

            {(arquivoComEntregaUnica(mapa) || !mapa.inicio) && (
              <Alert tone="warning" title="Arquivo sem algumas datas">
                {[
                  arquivoComEntregaUnica(mapa) && "Tem só uma data de entrega: nas concluídas ela vira a entrega real, e o \"% no prazo\" não tem como comparar com o planejado. Releases que já existem mantêm a entrega prevista que tinham.",
                  !mapa.inicio && "Não tem a coluna de início: releases novas ficam fora da velocidade média; as que já existem mantêm o início que tinham.",
                ].filter(Boolean).join(" ")}
                {" "}Para os números completos, exporte do Track com Início, Entrega (ET), Entrega (backlog) e ID da release.
              </Alert>
            )}

            {plano.projetosNovos.length > 0 && (
              <Alert tone="info" title={`${plano.projetosNovos.length} projeto${plano.projetosNovos.length === 1 ? "" : "s"} novo${plano.projetosNovos.length === 1 ? "" : "s"} será criado${plano.projetosNovos.length === 1 ? "" : "s"}`}>
                {plano.projetosNovos.join(", ")}. Se for só diferença de nome, renomeie o projeto no RiseOS (botão Projetos) ou no arquivo antes de importar.
              </Alert>
            )}

            {(lidas.erros.length > 0 || plano.repetidasNoArquivo.length > 0) && (
              <details className="rounded-[10px] border border-rise-line p-3 text-[13px]">
                <summary className="cursor-pointer text-rise-fg font-medium">Linhas que ficam de fora</summary>
                <ul className="mt-2 flex flex-col gap-1 text-rise-fg-2">
                  {lidas.erros.slice(0, 50).map((e) => <li key={e.linha}>Linha {e.linha}: {e.motivo}</li>)}
                  {plano.repetidasNoArquivo.map((n) => <li key={`r${n}`}>Linha {n}: repetida no próprio arquivo (vale a primeira)</li>)}
                </ul>
              </details>
            )}

            {avisos.length > 0 && (
              <details className="rounded-[10px] border border-rise-line p-3 text-[13px]">
                <summary className="cursor-pointer text-rise-fg font-medium">{avisos.length} linha{avisos.length === 1 ? "" : "s"} com ajuste automático</summary>
                <ul className="mt-2 flex flex-col gap-1 text-rise-fg-2">
                  {avisos.slice(0, 50).map((l) => <li key={l.linha}>Linha {l.linha} ({l.projeto} {l.versao ?? l.nome}): {l.avisos.join("; ")}</li>)}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
