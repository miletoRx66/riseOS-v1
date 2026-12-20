import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ClipboardList, Plus, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Pagina, CabecalhoPagina, Abas } from "../components/common/Pagina";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { filtroCls, botaoPrimarioCls } from "../components/common/estilos";
import { ListaFormularios } from "../components/formularios/ListaFormularios";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { listarFormularios, mensagemErroFormulario, type FormularioDB } from "../../lib/services/formularios";
import type { StatusFormulario } from "../../lib/formularios";

type Aba = "responder" | "gerenciar";

export default function Formularios() {
  const { podeEditar, usuario } = useAuth();
  const [lista, setLista] = useState<FormularioDB[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("responder");
  const [busca, setBusca] = useState("");
  const [area, setArea] = useState("todas");
  const [status, setStatus] = useState<"todos" | StatusFormulario>("todos");

  const carregar = () => {
    setCarregando(true);
    Promise.all([listarFormularios(), getDepartamentos()])
      .then(([f, d]) => {
        setLista(f);
        setDepartamentos(d);
        setErro(null);
      })
      .catch((e) => setErro(mensagemErroFormulario(e)))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const criaAlgum = !!usuario?.isAdmin || departamentos.some((d) => podeEditar(d.id));
  const nomeArea = useMemo(() => {
    const m = new Map(departamentos.map((d) => [d.id, d.nome.trim()]));
    return (x: string) => m.get(x) ?? x;
  }, [departamentos]);

  const abertos = lista.filter((f) => f.status === "aberto");
  const meus = lista.filter((f) => podeEditar(f.departamento_id));
  const base = aba === "responder" ? abertos : meus;
  const q = busca.trim().toLowerCase();
  const visiveis = base.filter(
    (f) =>
      (!q || f.titulo.toLowerCase().includes(q)) &&
      (area === "todas" || f.departamento_id === area) &&
      (aba === "responder" || status === "todos" || f.status === status),
  );

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Formulários"
        descricao="Responda formulários das áreas ou crie os da sua"
        acoes={
          criaAlgum && (
            <Link to="/formularios/novo" className={botaoPrimarioCls}>
              <Plus size={16} /> Novo formulário
            </Link>
          )
        }
      />

      {criaAlgum && (
        <Abas<Aba>
          valor={aba}
          onChange={setAba}
          abas={[
            { valor: "responder", label: "Para responder", contador: abertos.length },
            { valor: "gerenciar", label: "Das minhas áreas", contador: meus.length },
          ]}
        />
      )}

      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <label className="flex items-center gap-2 h-9 px-3 rounded-[8px] bg-rise-surface border border-rise-line-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 w-full sm:w-72 transition-colors">
          <Search size={15} className="text-rise-fg-3 flex-shrink-0" aria-hidden />
          <span className="sr-only">Buscar formulários</span>
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar pelo título"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-rise-fg text-[13px]"
          />
        </label>
        <select aria-label="Área" value={area} onChange={(e) => setArea(e.target.value)} className={filtroCls}>
          <option value="todas">Todas as áreas</option>
          {departamentos.map((d) => (
            <option key={d.id} value={d.id}>{d.nome}</option>
          ))}
        </select>
        {aba === "gerenciar" && (
          <select aria-label="Situação" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={filtroCls}>
            <option value="todos">Todas as situações</option>
            <option value="rascunho">Rascunho</option>
            <option value="aberto">Recebendo respostas</option>
            <option value="encerrado">Encerrado</option>
          </select>
        )}
      </div>

      {carregando ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[168px] rounded-[14px]" />)}
        </div>
      ) : erro ? (
        <Alert tone="error" title="Não foi possível carregar os formulários.">
          <p className="mb-3">{erro}</p>
          <Button size="sm" variant="secondary" onClick={carregar}>Tentar de novo</Button>
        </Alert>
      ) : visiveis.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={20} />}
          title={aba === "responder" ? "Nenhum formulário aberto" : "Nenhum formulário nas suas áreas"}
          description={aba === "responder" ? "Quando uma área abrir um formulário, ele aparece aqui." : "Crie o primeiro para começar a receber respostas."}
        />
      ) : (
        <ListaFormularios formularios={visiveis} nomeArea={nomeArea} mostrarRespostas={(f) => podeEditar(f.departamento_id)} />
      )}
    </Pagina>
  );
}
