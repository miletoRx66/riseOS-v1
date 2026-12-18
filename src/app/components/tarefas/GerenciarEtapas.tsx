import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Modal } from "../common/Modal";
import { useToast } from "../../context/ToastContext";
import type { DepartamentoDB } from "../../../lib/services/departamentos";
import {
  atualizarEtapa, criarEtapa, excluirEtapa, getEtapas, podeGerenciarEtapas, reordenarEtapas,
} from "../../../lib/services/etapas";
import { moverEtapa, ordenarEtapas, STATUS_BASE, type Etapa, type StatusBase } from "../../../lib/etapas";

const CORES = ["#6B8AFF", "#14E9BC", "#28d939", "#f59e0b", "#f97316", "#ec5d5e", "#E879F9", "#bdbdbd"];

function msgErro(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "erro desconhecido";
}

export function GerenciarEtapas({
  departamentos,
  departamentoInicial,
  onFechar,
  onMudou,
}: {
  departamentos: DepartamentoDB[];
  departamentoInicial?: string;
  onFechar: () => void;
  onMudou: () => void;
}) {
  const { toast } = useToast();
  const [dep, setDep] = useState(departamentoInicial || departamentos[0]?.id || "");
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [pode, setPode] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [novoNome, setNovoNome] = useState("");
  const [novaBase, setNovaBase] = useState<StatusBase>("em-andamento");
  const [novaCor, setNovaCor] = useState(CORES[1]);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!dep) return;
    setCarregando(true);
    Promise.all([getEtapas(dep), podeGerenciarEtapas(dep)])
      .then(([e, p]) => {
        setEtapas(e);
        setPode(p);
      })
      .catch((e) => toast(`Não foi possível carregar as etapas: ${msgErro(e)}`, "error"))
      .finally(() => setCarregando(false));
  }, [dep, toast]);

  const adicionar = async () => {
    const label = novoNome.trim();
    if (!label) return;
    setSalvando(true);
    try {
      const ordem = Math.max(0, ...etapas.filter((e) => e.status_base === novaBase).map((e) => e.ordem)) + 1;
      const nova = await criarEtapa({ departamento_id: dep, label, cor: novaCor, status_base: novaBase, ordem });
      setEtapas((a) => [...a, nova]);
      setNovoNome("");
      onMudou();
    } catch (e) {
      toast(`Não foi possível criar: ${msgErro(e)}`, "error");
    } finally {
      setSalvando(false);
    }
  };

  const alterar = async (etapa: Etapa, campos: Partial<Pick<Etapa, "label" | "cor" | "status_base">>) => {
    const antes = etapas;
    setEtapas((a) => a.map((x) => (x.id === etapa.id ? { ...x, ...campos } : x)));
    try {
      await atualizarEtapa(etapa.id, campos);
      onMudou();
    } catch (e) {
      setEtapas(antes);
      toast(`Não foi possível salvar: ${msgErro(e)}`, "error");
    }
  };

  const mover = async (etapa: Etapa, direcao: -1 | 1) => {
    const mudancas = moverEtapa(etapas, etapa.id, direcao);
    if (!mudancas.length) return;
    const antes = etapas;
    setEtapas((a) => a.map((x) => ({ ...x, ordem: mudancas.find((m) => m.id === x.id)?.ordem ?? x.ordem })));
    try {
      await reordenarEtapas(mudancas);
      onMudou();
    } catch (e) {
      setEtapas(antes);
      toast(`Não foi possível reordenar: ${msgErro(e)}`, "error");
    }
  };

  const excluir = async (etapa: Etapa) => {
    if (!window.confirm(`Excluir a etapa "${etapa.label}"? As tarefas que estão nela continuam com o status geral atual, só sem a etapa.`)) return;
    try {
      await excluirEtapa(etapa.id);
      setEtapas((a) => a.filter((x) => x.id !== etapa.id));
      onMudou();
    } catch (e) {
      toast(`Não foi possível excluir: ${msgErro(e)}`, "error");
    }
  };

  const ordenadas = ordenarEtapas(etapas);
  const campo = "bg-rise-raised border border-rise-line rounded-lg px-3 py-2 text-rise-fg text-[13px] focus:outline-none focus:border-[#14E9BC]";

  return (
    <Modal isOpen onClose={onFechar} title="Etapas por departamento">
      <div className="flex flex-col gap-5">
        <p className="text-rise-fg-3 text-[13px]">
          Os 4 status gerais continuam valendo para todas as tarefas. Cada departamento pode criar etapas
          próprias dentro deles. Ao escolher uma etapa numa tarefa, o status geral acompanha.
        </p>

        <select value={dep} onChange={(e) => setDep(e.target.value)} className={campo}>
          {departamentos.map((d) => (
            <option key={d.id} value={d.id}>{d.nome}</option>
          ))}
        </select>

        {carregando ? (
          <p className="text-rise-fg-4 text-[13px]">Carregando...</p>
        ) : (
          <>
            {!pode && (
              <p className="text-rise-fg-4 text-[12px]">
                Só admins e gestores deste departamento podem alterar as etapas.
              </p>
            )}

            {STATUS_BASE.map((base) => {
              const doGrupo = ordenadas.filter((e) => e.status_base === base.valor);
              return (
                <div key={base.valor}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: base.cor }} />
                    <span className="text-rise-fg text-[13px] font-semibold">{base.rotulo}</span>
                  </div>
                  {doGrupo.length === 0 ? (
                    <p className="text-rise-fg-4 text-[12px] pl-4 mb-1">Sem etapas próprias</p>
                  ) : (
                    <div className="space-y-1.5 pl-4">
                      {doGrupo.map((etapa, i) => (
                        <div key={etapa.id} className="flex items-center gap-2 flex-wrap">
                          <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: etapa.cor }} />
                          {pode ? (
                            <>
                              <input
                                defaultValue={etapa.label}
                                maxLength={40}
                                onBlur={(e) => {
                                  const v = e.target.value.trim();
                                  if (v && v !== etapa.label) alterar(etapa, { label: v });
                                  else e.target.value = etapa.label;
                                }}
                                className={`${campo} flex-1 min-w-[140px] py-1.5`}
                              />
                              <select
                                value={etapa.cor}
                                onChange={(e) => alterar(etapa, { cor: e.target.value })}
                                className={`${campo} py-1.5`}
                                style={{ color: etapa.cor }}
                                title="Cor"
                              >
                                {Array.from(new Set([etapa.cor, ...CORES])).map((c) => (
                                  <option key={c} value={c} style={{ color: c }}>● {c}</option>
                                ))}
                              </select>
                              <select
                                value={etapa.status_base}
                                onChange={(e) => alterar(etapa, { status_base: e.target.value as StatusBase })}
                                className={`${campo} py-1.5`}
                                title="Status geral"
                              >
                                {STATUS_BASE.map((b) => (
                                  <option key={b.valor} value={b.valor}>{b.rotulo}</option>
                                ))}
                              </select>
                              <button type="button" disabled={i === 0} onClick={() => mover(etapa, -1)} className="p-1.5 text-rise-fg-3 hover:text-rise-fg disabled:opacity-30" title="Subir">
                                <ArrowUp size={14} />
                              </button>
                              <button type="button" disabled={i === doGrupo.length - 1} onClick={() => mover(etapa, 1)} className="p-1.5 text-rise-fg-3 hover:text-rise-fg disabled:opacity-30" title="Descer">
                                <ArrowDown size={14} />
                              </button>
                              <button type="button" onClick={() => excluir(etapa)} className="p-1.5 text-rise-fg-3 hover:text-[#ec5d5e]" title="Excluir">
                                <Trash2 size={14} />
                              </button>
                            </>
                          ) : (
                            <span className="text-rise-fg-2 text-[13px]">{etapa.label}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {pode && (
              <div className="border-t border-rise-line pt-4 flex flex-col gap-2">
                <span className="text-rise-fg text-[13px] font-semibold">Nova etapa</span>
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    value={novoNome}
                    onChange={(e) => setNovoNome(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adicionar(); } }}
                    placeholder="Ex.: Revisão"
                    maxLength={40}
                    className={`${campo} flex-1 min-w-[140px]`}
                  />
                  <select value={novaBase} onChange={(e) => setNovaBase(e.target.value as StatusBase)} className={campo} title="Dentro de qual status geral">
                    {STATUS_BASE.map((b) => (
                      <option key={b.valor} value={b.valor}>{b.rotulo}</option>
                    ))}
                  </select>
                  <select value={novaCor} onChange={(e) => setNovaCor(e.target.value)} className={campo} style={{ color: novaCor }} title="Cor">
                    {CORES.map((c) => (
                      <option key={c} value={c} style={{ color: c }}>● {c}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={adicionar}
                    disabled={!novoNome.trim() || salvando}
                    className="flex items-center gap-1.5 bg-[#14E9BC] text-[#000] px-3 py-2 rounded-lg text-[13px] font-semibold disabled:opacity-50"
                  >
                    <Plus size={14} /> Adicionar
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
