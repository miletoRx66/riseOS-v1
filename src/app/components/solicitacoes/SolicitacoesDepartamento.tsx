import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Inbox, Plus } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { Painel, Segmentado } from "../common/Pagina";
import { Badge } from "../common/Badge";
import { Alert } from "../common/Alert";
import { Button } from "../common/Button";
import { EmptyState } from "../common/EmptyState";
import { Skeleton } from "../common/Loading";
import { botaoPrimarioCls } from "../common/estilos";
import { NovaSolicitacaoModal } from "./NovaSolicitacaoModal";
import { getDepartamentos, type DepartamentoDB } from "../../../lib/services/departamentos";
import { listarSolicitacoesDoDepartamento, mensagemErro, type SolicitacaoDB } from "../../../lib/services/solicitacoes";
import {
  PRIORIDADE_SOLICITACAO, STATUS_EM_ABERTO, STATUS_SOLICITACAO, formatarDataCurta, solicitacaoAtrasada,
} from "../../../lib/solicitacoes";
import { hojeISO } from "../../../lib/indicadoresTarefas";

type Filtro = "em_aberto" | "todas";

/**
 * Solicitações recebidas por um departamento, dentro da página dele.
 * A equipe da área (e admins) vê todas; quem é de fora vê só as que pediu (RLS).
 */
export function SolicitacoesDepartamento({ departamentoId, nome }: { departamentoId: string; nome: string }) {
  const { usuario, podeEditar } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [lista, setLista] = useState<SolicitacaoDB[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("em_aberto");
  const [novaAberta, setNovaAberta] = useState(false);

  const eu = usuario?.id ?? "";
  const daEquipe = !!usuario?.isAdmin || podeEditar(departamentoId);
  const hoje = hojeISO();

  const carregar = () => {
    setCarregando(true);
    listarSolicitacoesDoDepartamento(departamentoId)
      .then((s) => { setLista(s); setErro(null); })
      .catch((e) => setErro(mensagemErro(e)))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, [departamentoId]);
  useEffect(() => { getDepartamentos().then(setDepartamentos).catch(() => {}); }, []);

  const abertas = lista.filter((s) => STATUS_EM_ABERTO.includes(s.status));
  const atrasadas = abertas.filter((s) => solicitacaoAtrasada(s, hoje)).length;
  const visiveis = filtro === "em_aberto" ? abertas : lista;

  return (
    <section className="mb-8" aria-labelledby={`solicitacoes-${departamentoId}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 id={`solicitacoes-${departamentoId}`} className="font-semibold text-rise-fg text-[17px] leading-snug flex items-center gap-2">
            <Inbox size={18} /> Solicitações
          </h2>
          <p className="text-rise-fg-3 text-[13px] mt-0.5">
            {daEquipe
              ? `Pedidos feitos a ${nome} · ${abertas.length} em aberto${atrasadas ? ` · ${atrasadas} atrasada${atrasadas > 1 ? "s" : ""}` : ""}`
              : `Peça algo a ${nome}. Aqui aparecem só os pedidos que você fez.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Segmentado<Filtro>
            opcoes={[{ valor: "em_aberto", label: "Em aberto" }, { valor: "todas", label: "Todas" }]}
            valor={filtro}
            onChange={setFiltro}
          />
          <button type="button" onClick={() => setNovaAberta(true)} className={botaoPrimarioCls}>
            <Plus size={16} /> Nova solicitação
          </button>
        </div>
      </div>

      <Painel flush>
        {carregando ? (
          <div className="flex flex-col gap-2 p-4">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-11" />)}
          </div>
        ) : erro ? (
          <div className="p-4">
            <Alert tone="error" title="Não foi possível carregar as solicitações.">
              <p className="mb-3">{erro}</p>
              <Button size="sm" variant="secondary" onClick={carregar}>Tentar de novo</Button>
            </Alert>
          </div>
        ) : visiveis.length === 0 ? (
          <div className="p-4">
            <EmptyState
              compact
              icon={<Inbox size={20} />}
              title={filtro === "em_aberto" ? "Nenhuma solicitação em aberto" : "Nenhuma solicitação ainda"}
              description={daEquipe ? `Quando alguém pedir algo a ${nome}, aparece aqui.` : `Use "Nova solicitação" para pedir algo a ${nome}.`}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela min-w-[760px]">
              <thead>
                <tr>
                  <th className="w-16">Nº</th>
                  <th>Solicitação</th>
                  <th>Quem pediu</th>
                  <th>Responsável</th>
                  <th>Prioridade</th>
                  <th>Situação</th>
                  <th>Prazo</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((s) => {
                  const atrasada = solicitacaoAtrasada(s, hoje);
                  const abrir = () => navigate(`/solicitacoes/${s.id}`);
                  return (
                    <tr
                      key={s.id}
                      className="cursor-pointer"
                      onClick={abrir}
                      onKeyDown={(e) => { if (e.key === "Enter") abrir(); }}
                      tabIndex={0}
                      aria-label={`Abrir solicitação ${s.numero}: ${s.titulo}`}
                    >
                      <td className="text-rise-fg-3">#{s.numero}</td>
                      <td><span className="block font-sans font-medium text-rise-fg max-w-[340px] truncate">{s.titulo}</span></td>
                      <td className="font-sans text-rise-fg-2">{s.solicitante_id === eu ? "Você" : s.solicitante?.nome ?? "—"}</td>
                      <td className="font-sans text-rise-fg-2">
                        {s.responsavel ? (s.responsavel_id === eu ? "Você" : s.responsavel.nome) : <span className="text-rise-fg-3">Ninguém ainda</span>}
                      </td>
                      <td><Badge variant={PRIORIDADE_SOLICITACAO[s.prioridade].tom}>{PRIORIDADE_SOLICITACAO[s.prioridade].rotulo}</Badge></td>
                      <td><Badge variant={STATUS_SOLICITACAO[s.status].tom}>{STATUS_SOLICITACAO[s.status].rotulo}</Badge></td>
                      <td className={atrasada ? "text-neg" : "text-rise-fg-2"}>
                        {s.prazo ? formatarDataCurta(s.prazo) : <span className="text-rise-fg-3">—</span>}
                        {atrasada && <span className="block font-sans text-[11px]">Atrasada</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Painel>

      {novaAberta && (
        <NovaSolicitacaoModal
          departamentos={departamentos}
          areaInicial={departamentoId}
          onFechar={() => setNovaAberta(false)}
          onCriada={(s) => {
            setNovaAberta(false);
            toast.success(`Solicitação #${s.numero} enviada para ${nome}`);
            navigate(`/solicitacoes/${s.id}`);
          }}
        />
      )}
    </section>
  );
}
