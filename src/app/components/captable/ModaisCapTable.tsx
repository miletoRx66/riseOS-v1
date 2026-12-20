import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { Download, FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Alert } from "../common/Alert";
import { Input, Select, TextArea } from "../common/FormFields";
import { useToast } from "../../context/ToastContext";
import {
  FREQUENCIAS, TIPOS_TITULAR, formatarCotas, formatarMoeda, formatarPct, participacoes, simularRodada,
  type Frequencia, type TipoTitular,
} from "../../../lib/captable";
import {
  importar, lancar, mensagemErroCT, registrarRodada, salvarPlano, salvarTitular, transferir,
  type PlanoVesting, type Titular,
} from "../../../lib/services/captable";
import { baixarCsv } from "../departamentos/ImportarReleases";

type Fechar = { onSalvou: () => Promise<void> | void; onFechar: () => void };
/** "1.234,5" (formato BR) ou "1234.5" → 1234.5 */
export const n = (v: string) => {
  const t = String(v).trim().replace(/\s|R\$/g, "");
  return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
};
const ok = (v: string) => v.trim() !== "" && Number.isFinite(n(v));

function Rodape({ onFechar, salvando, desabilitado, rotulo, onSalvar }: { onFechar: () => void; salvando: boolean; desabilitado: boolean; rotulo: string; onSalvar: () => void }) {
  return (
    <div className="flex justify-end gap-2 w-full">
      <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
      <Button loading={salvando} disabled={desabilitado} onClick={onSalvar}>{rotulo}</Button>
    </div>
  );
}

function useSalvar({ onSalvou, onFechar }: Fechar) {
  const toast = useToast();
  const [salvando, setSalvando] = useState(false);
  const rodar = async (fn: () => Promise<unknown>, msg: string) => {
    setSalvando(true);
    try { await fn(); await onSalvou(); toast.success(msg); onFechar(); }
    catch (e) { toast.error(mensagemErroCT(e)); }
    finally { setSalvando(false); }
  };
  return { salvando, rodar };
}

// ---------------- Titular ----------------
export function TitularModal({ titular, ...p }: Fechar & { titular: Titular | null }) {
  const { salvando, rodar } = useSalvar(p);
  const [f, setF] = useState(() => ({
    nome: titular?.nome ?? "", tipo: titular?.tipo ?? ("investidor" as TipoTitular), papel: titular?.papel ?? "",
    email: titular?.email ?? "", observacao: titular?.observacao ?? "", ativo: titular?.ativo ?? true,
  }));
  return (
    <Modal isOpen onClose={p.onFechar} title={titular ? "Editar titular" : "Novo titular"}
      footer={<Rodape onFechar={p.onFechar} salvando={salvando} desabilitado={f.nome.trim().length < 2} rotulo={titular ? "Salvar" : "Criar titular"}
        onSalvar={() => rodar(() => salvarTitular(titular?.id, {
          nome: f.nome.trim(), tipo: f.tipo, papel: f.papel.trim() || null, email: f.email.trim().toLowerCase() || null,
          observacao: f.observacao.trim() || null, ativo: f.ativo,
        }), titular ? "Titular atualizado" : "Titular criado")} />}>
      <div className="flex flex-col gap-4">
        <Input label="Nome" required maxLength={120} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select label="Tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoTitular })}
            options={(Object.keys(TIPOS_TITULAR) as TipoTitular[]).map((t) => ({ value: t, label: TIPOS_TITULAR[t].rotulo }))} />
          <Input label="Papel (opcional)" maxLength={80} placeholder="Ex.: CEO, Anjo" value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })} />
          <Input label="E-mail (opcional)" type="email" maxLength={200} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </div>
        <TextArea label="Observação" rows={2} maxLength={2000} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} />
        <p className="text-rise-fg-3 text-[12px]">As cotas entram pelo botão "Lançar" ou por uma rodada.</p>
      </div>
    </Modal>
  );
}

// ---------------- Lançamento / transferência ----------------
export function LancamentoModal({ titulares, saldos, hoje, ...p }: Fechar & { titulares: Titular[]; saldos: Map<string, number>; hoje: string }) {
  const { salvando, rodar } = useSalvar(p);
  const [tipo, setTipo] = useState<"emissao" | "transferencia" | "ajuste" | "cancelamento">("emissao");
  const [f, setF] = useState({ socio: "", para: "", cotas: "", valor: "", data: hoje, descricao: "" });
  const cotas = n(f.cotas);
  const valido = !!f.socio && ok(f.cotas) && cotas !== 0 && (tipo !== "transferencia" || (!!f.para && f.para !== f.socio && cotas > 0))
    && (tipo === "ajuste" || cotas > 0);
  const salvar = () => rodar(async () => {
    const valor = ok(f.valor) ? n(f.valor) : null;
    const descricao = f.descricao.trim() || null;
    if (tipo === "transferencia") await transferir({ de: f.socio, para: f.para, cotas, data: f.data, valor, descricao });
    else await lancar({ socio_id: f.socio, data: f.data, tipo, cotas: tipo === "cancelamento" ? -cotas : cotas, valor, descricao });
  }, "Lançamento registrado");
  const ativos = titulares.filter((t) => t.ativo);
  return (
    <Modal isOpen onClose={p.onFechar} title="Lançar no livro de cotas"
      description="O livro é imutável: para corrigir, faça um ajuste (positivo ou negativo)."
      footer={<Rodape onFechar={p.onFechar} salvando={salvando} desabilitado={!valido} rotulo="Lançar" onSalvar={salvar} />}>
      <div className="flex flex-col gap-4">
        <Select label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} options={[
          { value: "emissao", label: "Emissão (novas cotas)" }, { value: "transferencia", label: "Transferência entre titulares" },
          { value: "ajuste", label: "Ajuste (+/−)" }, { value: "cancelamento", label: "Cancelamento (baixa de cotas)" },
        ]} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select label={tipo === "transferencia" ? "De" : "Titular"} required value={f.socio} onChange={(e) => setF({ ...f, socio: e.target.value })}
            options={[{ value: "", label: "Escolha" }, ...ativos.map((t) => ({ value: t.id, label: `${t.nome} · ${formatarCotas(saldos.get(t.id) ?? 0)}` }))]} />
          {tipo === "transferencia" && (
            <Select label="Para" required value={f.para} onChange={(e) => setF({ ...f, para: e.target.value })}
              options={[{ value: "", label: "Escolha" }, ...ativos.filter((t) => t.id !== f.socio).map((t) => ({ value: t.id, label: t.nome }))]} />
          )}
          <Input label={tipo === "ajuste" ? "Cotas (+ ou −)" : "Cotas"} required inputMode="decimal" value={f.cotas} onChange={(e) => setF({ ...f, cotas: e.target.value })} />
          <Input label="Valor pago em R$ (opcional)" inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />
          <Input label="Data" type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
        </div>
        <Input label="Descrição (opcional)" maxLength={500} placeholder="Ex.: alteração contratual nº 3" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
      </div>
    </Modal>
  );
}

// ---------------- Rodada (com simulação) ----------------
export function RodadaModal({ titulares, saldos, hoje, ...p }: Fechar & { titulares: Titular[]; saldos: Map<string, number>; hoje: string }) {
  const { salvando, rodar } = useSalvar(p);
  const [f, setF] = useState({ nome: "", data: hoje, pre: "", observacao: "", atualizar: true });
  const [aloc, setAloc] = useState<{ socio: string; valor: string }[]>([{ socio: "", valor: "" }]);
  const nomes = new Map(titulares.map((t) => [t.id, t.nome]));
  const alocacoes = aloc.filter((a) => a.socio && ok(a.valor) && n(a.valor) > 0).map((a) => ({ socio_id: a.socio, valor: n(a.valor) }));
  const sim = useMemo(() => (ok(f.pre) && alocacoes.length ? simularRodada(saldos, n(f.pre), alocacoes) : null), [saldos, f.pre, alocacoes]);
  const antes = participacoes(saldos);
  const ids = sim ? [...new Set([...antes.keys(), ...sim.depois.keys()])] : [];
  const valido = f.nome.trim().length >= 2 && !!sim;
  return (
    <Modal isOpen onClose={p.onFechar} size="lg" title="Registrar rodada"
      description="Preço por cota = pre-money ÷ cotas atuais. A simulação abaixo é exatamente o que será gravado."
      footer={<Rodape onFechar={p.onFechar} salvando={salvando} desabilitado={!valido} rotulo="Registrar rodada"
        onSalvar={() => rodar(() => registrarRodada({ nome: f.nome.trim(), data: f.data, pre_money: n(f.pre), alocacoes, observacao: f.observacao.trim() || null, atualizar_valuation: f.atualizar }), "Rodada registrada")} />}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input label="Nome" required maxLength={80} placeholder="Ex.: Seed" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          <Input label="Data" type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <Input label="Pre-money (R$)" required inputMode="decimal" value={f.pre} onChange={(e) => setF({ ...f, pre: e.target.value })} />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-rise-fg-2 text-[13px] font-medium">Investidores da rodada</span>
          {aloc.map((a, i) => (
            <div key={i} className="flex gap-2 items-end">
              <Select aria-label="Investidor" value={a.socio} onChange={(e) => setAloc(aloc.map((x, j) => (j === i ? { ...x, socio: e.target.value } : x)))}
                options={[{ value: "", label: "Escolha o titular" }, ...titulares.filter((t) => t.ativo).map((t) => ({ value: t.id, label: t.nome }))]} />
              <Input aria-label="Valor investido (R$)" placeholder="Valor (R$)" inputMode="decimal" value={a.valor}
                onChange={(e) => setAloc(aloc.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)))} />
              <Button variant="ghost" size="sm" aria-label="Remover" disabled={aloc.length === 1} onClick={() => setAloc(aloc.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setAloc([...aloc, { socio: "", valor: "" }])}><Plus size={14} /> Investidor</Button>
          <p className="text-rise-fg-3 text-[12px]">Investidor novo? Cadastre antes em "Novo titular".</p>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-rise-fg-2">
          <input type="checkbox" checked={f.atualizar} onChange={(e) => setF({ ...f, atualizar: e.target.checked })} className="size-4 accent-[var(--rise-brand)]" />
          Atualizar o valuation para o post-money
        </label>
        <TextArea label="Observação" rows={2} maxLength={2000} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} />
        {sim ? (
          <div className="rounded-[10px] border border-rise-line p-3 text-[13px]">
            <p className="text-rise-fg mb-2">
              Preço por cota <strong>{formatarMoeda(sim.preco, "BRL")}</strong> · captado <strong>{formatarMoeda(sim.captado, "BRL")}</strong> ·
              post-money <strong>{formatarMoeda(sim.postMoney, "BRL")}</strong> · {formatarCotas(sim.cotasEmitidas)} cotas novas
            </p>
            <table className="w-full text-[12.5px]">
              <thead><tr className="text-rise-fg-3 text-left"><th className="py-1">Titular</th><th>Antes</th><th>Depois</th><th>Variação</th></tr></thead>
              <tbody>
                {ids.map((id) => (
                  <tr key={id} className="border-t border-rise-line">
                    <td className="py-1 text-rise-fg">{nomes.get(id) ?? "—"}</td>
                    <td>{formatarPct(antes.get(id) ?? 0)}</td>
                    <td>{formatarPct(sim.depois.get(id) ?? 0)}</td>
                    <td className={(sim.depois.get(id) ?? 0) - (antes.get(id) ?? 0) < 0 ? "text-neg" : "text-pos"}>
                      {((sim.depois.get(id) ?? 0) - (antes.get(id) ?? 0) >= 0 ? "+" : "") + formatarPct((sim.depois.get(id) ?? 0) - (antes.get(id) ?? 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : saldos.size === 0 ? (
          <Alert tone="warning" title="Sem cotas cadastradas">Lance as cotas atuais antes de registrar uma rodada.</Alert>
        ) : null}
      </div>
    </Modal>
  );
}

// ---------------- Plano de vesting ----------------
export function PlanoModal({ plano, titulares, hoje, ...p }: Fechar & { plano: PlanoVesting | null; titulares: Titular[]; hoje: string }) {
  const { salvando, rodar } = useSalvar(p);
  const [f, setF] = useState(() => ({
    socio_id: plano?.socio_id ?? "", nome: plano?.nome ?? "ILP", cotas: plano ? String(plano.cotas_outorgadas) : "",
    data_outorga: plano?.data_outorga ?? hoje, inicio: plano?.inicio ?? hoje, meses_total: String(plano?.meses_total ?? 48),
    cliff_meses: String(plano?.cliff_meses ?? 12), frequencia: plano?.frequencia ?? ("mensal" as Frequencia), observacao: plano?.observacao ?? "",
  }));
  const travado = !!plano && plano.cotas_exercidas > 0;
  const mt = Number(f.meses_total), cl = Number(f.cliff_meses);
  const valido = !!f.socio_id && f.nome.trim().length >= 2 && ok(f.cotas) && n(f.cotas) > 0 && mt >= 1 && mt <= 120 && cl >= 0 && cl <= mt;
  return (
    <Modal isOpen onClose={p.onFechar} title={plano ? "Editar plano de vesting" : "Novo plano de vesting / ILP"}
      description={travado ? "Já houve exercício: cotas, início, prazo, cliff e frequência ficam travados." : "As cotas só entram na Cap Table quando forem exercidas."}
      footer={<Rodape onFechar={p.onFechar} salvando={salvando} desabilitado={!valido} rotulo={plano ? "Salvar" : "Criar plano"}
        onSalvar={() => rodar(() => salvarPlano(plano?.id, {
          socio_id: f.socio_id, nome: f.nome.trim(), cotas_outorgadas: n(f.cotas), data_outorga: f.data_outorga, inicio: f.inicio,
          meses_total: mt, cliff_meses: cl, frequencia: f.frequencia, observacao: f.observacao.trim() || null,
        }), plano ? "Plano atualizado" : "Plano criado")} />}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select label="Beneficiário" required value={f.socio_id} disabled={!!plano} onChange={(e) => setF({ ...f, socio_id: e.target.value })}
          options={[{ value: "", label: "Escolha" }, ...titulares.filter((t) => t.ativo || t.id === f.socio_id).map((t) => ({ value: t.id, label: t.nome }))]} />
        <Input label="Nome do plano" required maxLength={80} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
        <Input label="Cotas outorgadas" required inputMode="decimal" disabled={travado} value={f.cotas} onChange={(e) => setF({ ...f, cotas: e.target.value })} />
        <Input label="Data da outorga" type="date" value={f.data_outorga} onChange={(e) => setF({ ...f, data_outorga: e.target.value })} />
        <Input label="Início do vesting" type="date" disabled={travado} value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} />
        <Select label="Liberação" disabled={travado} value={f.frequencia} onChange={(e) => setF({ ...f, frequencia: e.target.value as Frequencia })}
          options={(Object.keys(FREQUENCIAS) as Frequencia[]).map((x) => ({ value: x, label: FREQUENCIAS[x].rotulo }))} />
        <Input label="Prazo total (meses)" type="number" min={1} max={120} disabled={travado} value={f.meses_total} onChange={(e) => setF({ ...f, meses_total: e.target.value })} />
        <Input label="Cliff (meses)" type="number" min={0} max={mt || 120} disabled={travado} value={f.cliff_meses} onChange={(e) => setF({ ...f, cliff_meses: e.target.value })} />
        <div className="sm:col-span-2"><TextArea label="Observação" rows={2} maxLength={2000} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></div>
      </div>
    </Modal>
  );
}

// ---------------- Importação CSV ----------------
const MODELO = "﻿nome;tipo;papel;email;cotas;data\r\nFulano de Tal;fundador;CEO;fulano@exemplo.com;1000;2023-01-01\r\nFundo Exemplo;investidor;;;250;2024-06-01\r\n";
const TIPO_CSV = (v: string): string => {
  const s = v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const achou = (Object.keys(TIPOS_TITULAR) as TipoTitular[]).find((t) => t === s || TIPOS_TITULAR[t].rotulo.toLowerCase().startsWith(s));
  return achou ?? (s.startsWith("socio") || s.startsWith("founder") ? "fundador" : "investidor");
};

export function ImportarModal(p: Fechar) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [linhas, setLinhas] = useState<Record<string, string>[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const total = linhas.reduce((s, l) => s + (ok(l.cotas ?? "") ? n(l.cotas) : 0), 0);
  return (
    <Modal isOpen onClose={p.onFechar} title="Importar titulares e cotas"
      description="CSV com nome;tipo;papel;email;cotas;data. Cria os titulares que não existem e lança as cotas como emissão."
      footer={
        <div className="flex justify-between gap-2 w-full">
          <Button variant="ghost" onClick={() => baixarCsv("modelo-cap-table.csv", MODELO)}><Download size={15} /> Baixar modelo</Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={p.onFechar}>Cancelar</Button>
            <Button loading={salvando} disabled={!linhas.length} onClick={async () => {
              setSalvando(true);
              try { const r = await importar(linhas); await p.onSalvou(); toast.success(`${r.titulares} titular(es) e ${r.movimentos} lançamento(s)`); p.onFechar(); }
              catch (e) { toast.error(mensagemErroCT(e)); }
              finally { setSalvando(false); }
            }}>Importar {linhas.length || ""}</Button>
          </div>
        </div>
      }>
      <input ref={ref} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) return;
        Papa.parse<Record<string, string>>(file, {
          header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""),
          complete: (r) => {
            const l = r.data.filter((x) => (x.nome ?? "").trim().length >= 2).map((x) => ({
              nome: x.nome.trim(), tipo: TIPO_CSV(x.tipo ?? ""), papel: x.papel ?? "", email: x.email ?? "",
              cotas: ok(x.cotas ?? "") ? String(n(x.cotas)) : "", data: /^\d{4}-\d{2}-\d{2}$/.test((x.data ?? "").trim()) ? x.data.trim() : "",
            }));
            if (!l.length) { setErro("Não encontrei linhas com a coluna nome."); setLinhas([]); return; }
            setErro(null); setLinhas(l);
          },
          error: () => setErro("Não foi possível ler o arquivo."),
        });
      }} />
      <button type="button" onClick={() => ref.current?.click()}
        className="w-full flex flex-col items-center gap-2 rounded-[12px] border border-dashed border-rise-line-3 p-6 hover:border-brand hover:bg-rise-hover">
        <FileSpreadsheet size={22} className="text-rise-fg-3" />
        <span className="text-rise-fg text-[14px] font-medium">{linhas.length ? `${linhas.length} linha(s) · ${formatarCotas(total)} cotas` : "Escolher arquivo CSV"}</span>
      </button>
      {erro && <Alert tone="error" title="Não deu para ler" className="mt-3">{erro}</Alert>}
    </Modal>
  );
}
