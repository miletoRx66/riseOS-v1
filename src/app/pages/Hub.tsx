import { useEffect, useMemo, useState } from "react";
import {
  Archive, ArrowDown, ArrowUp, BarChart3, BookOpen, Briefcase, Calendar, Clock, Database, ExternalLink,
  FileText, Globe, HardDrive, Link2, Mail, MessageSquare, Monitor, Pencil, PieChart, Plus, Search,
  Shield, Trash2, TrendingUp, Users, Wrench, X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Modal } from "../components/common/Modal";
import { Button } from "../components/common/Button";
import { Input, Select, TextArea } from "../components/common/FormFields";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import {
  atualizarHubLink, criarHubLink, excluirHubLink, getHubLinks, reordenarHubLinks,
  type HubLink, type HubLinkInput,
} from "../../lib/services/hubLinks";
import { filtrarLinks, moverLink, normalizarUrl, urlCurta } from "../../lib/hubLinks";

const ICONES: Record<string, typeof Globe> = {
  globe: Globe,
  monitor: Monitor,
  "trending-up": TrendingUp,
  archive: Archive,
  "book-open": BookOpen,
  "pie-chart": PieChart,
  "hard-drive": HardDrive,
  "file-text": FileText,
  "bar-chart": BarChart3,
  users: Users,
  mail: Mail,
  calendar: Calendar,
  "message-square": MessageSquare,
  briefcase: Briefcase,
  database: Database,
  shield: Shield,
  wrench: Wrench,
  link: Link2,
};

const CORES = ["#14E9BC", "#6B8AFF", "#28d939", "#f59e0b", "#f97316", "#ec5d5e", "#E879F9", "#bdbdbd"];

const VAZIO: HubLinkInput = {
  nome: "",
  descricao: "",
  url: null,
  icone: "globe",
  cor: "#14E9BC",
  categoria: "Geral",
  departamento_id: null,
};

function msgErro(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "erro desconhecido";
}

export default function Hub() {
  const { usuario, podeEditar } = useAuth();
  const { toast } = useToast();
  const [links, setLinks] = useState<HubLink[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState(false);
  const [formAberto, setFormAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<HubLink | null>(null);

  const isAdmin = !!usuario?.isAdmin;
  const podeEditarLink = (dep: string | null) => (dep ? podeEditar(dep) : isAdmin);
  const departamentosEditaveis = departamentos.filter((d) => podeEditar(d.id));
  const podeEditarAlgo = isAdmin || departamentosEditaveis.length > 0;

  const carregar = () => {
    setCarregando(true);
    Promise.all([getHubLinks(), getDepartamentos()])
      .then(([l, d]) => {
        setLinks(l);
        setDepartamentos(d);
        setErroCarga(null);
      })
      .catch((e) => setErroCarga(msgErro(e)))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const visiveis = useMemo(() => filtrarLinks(links, busca), [links, busca]);
  const ordenar = (l: HubLink[]) => [...l].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
  const corporativos = ordenar(visiveis.filter((l) => l.url && !l.departamento_id));
  const emBreve = ordenar(visiveis.filter((l) => !l.url));
  const porDepartamento = departamentos
    .map((d) => ({ dep: d, links: ordenar(visiveis.filter((l) => l.url && l.departamento_id === d.id)) }))
    .filter((g) => g.links.length > 0);

  const grupoDe = (l: HubLink) =>
    links.filter((x) => x.departamento_id === l.departamento_id && !!x.url === !!l.url);

  const mover = async (l: HubLink, direcao: -1 | 1) => {
    const mudancas = moverLink(grupoDe(l), l.id, direcao);
    if (!mudancas.length) return;
    const antes = links;
    setLinks((atual) => atual.map((x) => ({ ...x, ordem: mudancas.find((m) => m.id === x.id)?.ordem ?? x.ordem })));
    try {
      await reordenarHubLinks(mudancas);
    } catch (e) {
      setLinks(antes);
      toast(`Não foi possível reordenar: ${msgErro(e)}`, "error");
    }
  };

  const excluir = async (l: HubLink) => {
    if (!window.confirm(`Excluir o atalho "${l.nome}"?`)) return;
    try {
      await excluirHubLink(l.id);
      setLinks((atual) => atual.filter((x) => x.id !== l.id));
      toast("Atalho excluído", "success");
    } catch (e) {
      toast(`Não foi possível excluir: ${msgErro(e)}`, "error");
    }
  };

  const abrirNovo = () => {
    setEmEdicao(null);
    setFormAberto(true);
  };
  const abrirEdicao = (l: HubLink) => {
    setEmEdicao(l);
    setFormAberto(true);
  };

  const salvar = async (input: HubLinkInput) => {
    if (emEdicao) {
      const atualizado = await atualizarHubLink(emEdicao.id, input);
      setLinks((atual) => atual.map((x) => (x.id === atualizado.id ? atualizado : x)));
      toast("Atalho atualizado", "success");
    } else {
      const doGrupo = links.filter((x) => x.departamento_id === input.departamento_id && !!x.url === !!input.url);
      const ordem = Math.max(0, ...doGrupo.map((x) => x.ordem)) + 10;
      const novo = await criarHubLink(input, ordem);
      setLinks((atual) => [...atual, novo]);
      toast("Atalho criado", "success");
    }
    setFormAberto(false);
  };

  const categorias = useMemo(() => Array.from(new Set(links.map((l) => l.categoria))).sort(), [links]);

  const renderCartao = (l: HubLink, grupo: HubLink[]) => {
    const pos = grupo.findIndex((x) => x.id === l.id);
    return (
      <CartaoLink
        key={l.id}
        link={l}
        editavel={editando && podeEditarLink(l.departamento_id)}
        primeiro={pos === 0}
        ultimo={pos === grupo.length - 1}
        onMover={(d) => mover(l, d)}
        onEditar={() => abrirEdicao(l)}
        onExcluir={() => excluir(l)}
      />
    );
  };

  return (
    <div className="min-h-screen bg-rise-bg p-4 md:p-8">
      <div className="max-w-[1200px] mx-auto">
        {/* Header */}
        <div className="mb-10 flex flex-col md:flex-row md:items-start md:justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#14E9BC] to-[#6B8AFF] flex items-center justify-center flex-shrink-0">
                <Globe size={22} className="text-[#000]" />
              </div>
              <div>
                <h1 className="font-bold text-rise-fg text-[32px] leading-tight">Hub de Links</h1>
                <p className="text-rise-fg-4 text-[14px]">O escritório central da Rise Finance</p>
              </div>
            </div>
            <p className="text-rise-fg-2 text-[16px] max-w-[600px]">
              Todos os sistemas, plataformas e ferramentas da Rise em um único lugar.
              Acesse rapidamente o que precisa sem sair do Rise OS.
            </p>
          </div>
          {podeEditarAlgo && (
            <div className="flex gap-2 flex-shrink-0">
              {editando && (
                <Button size="sm" onClick={abrirNovo}>
                  <Plus size={16} /> Novo atalho
                </Button>
              )}
              <Button size="sm" variant={editando ? "secondary" : "outline"} onClick={() => setEditando((v) => !v)}>
                {editando ? <><X size={16} /> Concluir</> : <><Pencil size={16} /> Editar atalhos</>}
              </Button>
            </div>
          )}
        </div>

        {/* Busca */}
        <div className="relative mb-10 max-w-[480px]">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-rise-fg-4" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar links..."
            className="w-full bg-rise-surface border border-rise-line rounded-xl pl-11 pr-4 py-3 text-rise-fg text-[14px] focus:outline-none focus:border-[#14E9BC]"
          />
        </div>

        {carregando ? (
          <p className="text-rise-fg-4 text-[14px]">Carregando links...</p>
        ) : erroCarga ? (
          <div className="bg-rise-surface border border-[#ec5d5e]/40 rounded-xl p-6 text-[14px]">
            <p className="text-rise-fg mb-2">Não foi possível carregar os links.</p>
            <p className="text-rise-fg-4 mb-4">{erroCarga}</p>
            <Button size="sm" variant="outline" onClick={carregar}>Tentar de novo</Button>
          </div>
        ) : (
          <>
            {busca && !visiveis.length && (
              <p className="text-rise-fg-4 text-[14px] mb-10">Nenhum link encontrado para "{busca}".</p>
            )}

            {corporativos.length > 0 && (
              <Secao titulo="Links Corporativos" contador={`${corporativos.length} ativos`}>
                {corporativos.map((l) => renderCartao(l, corporativos))}
              </Secao>
            )}

            {porDepartamento.map(({ dep, links: ls }) => (
              <Secao key={dep.id} titulo={dep.nome} contador={`${ls.length}`} cor={dep.cor}>
                {ls.map((l) => renderCartao(l, ls))}
              </Secao>
            ))}

            {emBreve.length > 0 && (
              <Secao titulo="Em Breve" contador={`${emBreve.length}`} apagado>
                {emBreve.map((l) =>
                  renderCartao(l, emBreve.filter((x) => x.departamento_id === l.departamento_id))
                )}
              </Secao>
            )}

            {!busca && !links.length && (
              <div className="bg-rise-surface border border-rise-line-2 border-dashed rounded-xl p-8 text-center text-rise-fg-4 text-[14px]">
                Nenhum atalho cadastrado ainda.
              </div>
            )}

            {editando && !isAdmin && (
              <p className="text-rise-fg-4 text-[13px]">
                Você pode criar e editar atalhos do(s) seu(s) departamento(s). Links corporativos são editados por admins.
              </p>
            )}
          </>
        )}
      </div>

      {formAberto && (
        <FormularioLink
          inicial={emEdicao ?? { ...VAZIO, departamento_id: isAdmin ? null : departamentosEditaveis[0]?.id ?? null }}
          titulo={emEdicao ? "Editar atalho" : "Novo atalho"}
          opcoesDepartamento={[
            ...(isAdmin ? [{ value: "", label: "Corporativo (todos)" }] : []),
            ...departamentosEditaveis.map((d) => ({ value: d.id, label: d.nome })),
          ]}
          categorias={categorias}
          onFechar={() => setFormAberto(false)}
          onSalvar={salvar}
        />
      )}
    </div>
  );
}

function Secao({
  titulo, contador, cor, apagado, children,
}: {
  titulo: string;
  contador: string;
  cor?: string;
  apagado?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-12">
      <div className="flex items-center gap-3 mb-5">
        {cor && <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cor }} />}
        <h2 className={`${apagado ? "text-rise-fg-4" : "text-rise-fg"} text-[18px] font-semibold`}>{titulo}</h2>
        <span
          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
            apagado ? "bg-rise-line text-rise-fg-4" : "bg-[#14E9BC]/10 text-[#14E9BC]"
          }`}
        >
          {contador}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{children}</div>
    </section>
  );
}

function CartaoLink({
  link, editavel, primeiro, ultimo, onMover, onEditar, onExcluir,
}: {
  link: HubLink;
  editavel: boolean;
  primeiro: boolean;
  ultimo: boolean;
  onMover: (d: -1 | 1) => void;
  onEditar: () => void;
  onExcluir: () => void;
}) {
  const Icon = ICONES[link.icone] ?? Globe;
  const ativo = !!link.url;

  const conteudo = (
    <>
      <div className="flex items-start justify-between">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${link.cor}${ativo ? "18" : "10"}`, color: ativo ? link.cor : `${link.cor}60` }}
        >
          <Icon size={22} />
        </div>
        {ativo ? (
          <ExternalLink size={16} className="text-rise-fg-4 mt-0.5" />
        ) : (
          <div className="flex items-center gap-1.5 bg-rise-raised border border-rise-line-2 rounded-full px-2.5 py-1">
            <Clock size={10} className="text-rise-fg-4" />
            <span className="text-rise-fg-4 text-[10px] font-semibold">Em breve</span>
          </div>
        )}
      </div>

      <div className="flex-1">
        <p className={`${ativo ? "text-rise-fg" : "text-rise-fg-4"} text-[16px] font-semibold mb-1`}>{link.nome}</p>
        <p className={`${ativo ? "text-rise-fg-3" : "text-rise-fg-4"} text-[13px] leading-relaxed`}>{link.descricao}</p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${ativo ? "" : "opacity-40"}`}
          style={{ backgroundColor: `${link.cor}15`, color: link.cor }}
        >
          {link.categoria}
        </span>
        {link.url && (
          <span className="text-rise-fg-4 text-[11px] truncate max-w-[160px]">{urlCurta(link.url)}</span>
        )}
      </div>
    </>
  );

  const base = "relative bg-rise-surface border rounded-xl p-6 flex flex-col gap-4 transition-all duration-200";

  if (editavel) {
    const botao = "p-1.5 rounded-md text-rise-fg-3 hover:text-rise-fg hover:bg-rise-raised disabled:opacity-30 disabled:hover:bg-transparent";
    return (
      <div className={`${base} border-dashed border-rise-line-3`}>
        <div className="absolute top-2 right-2 flex gap-0.5 bg-rise-surface rounded-lg border border-rise-line px-1 py-0.5 z-10">
          <button type="button" className={botao} title="Mover para trás" disabled={primeiro} onClick={() => onMover(-1)}>
            <ArrowUp size={14} />
          </button>
          <button type="button" className={botao} title="Mover para frente" disabled={ultimo} onClick={() => onMover(1)}>
            <ArrowDown size={14} />
          </button>
          <button type="button" className={botao} title="Editar" onClick={onEditar}>
            <Pencil size={14} />
          </button>
          <button type="button" className={`${botao} hover:!text-[#ec5d5e]`} title="Excluir" onClick={onExcluir}>
            <Trash2 size={14} />
          </button>
        </div>
        {conteudo}
      </div>
    );
  }

  if (!link.url) {
    return <div className={`${base} border-rise-line-2 opacity-60 cursor-not-allowed`}>{conteudo}</div>;
  }

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`group ${base} border-rise-line hover:border-rise-line-3 cursor-pointer`}
    >
      {conteudo}
    </a>
  );
}

function FormularioLink({
  inicial, titulo, opcoesDepartamento, categorias, onFechar, onSalvar,
}: {
  inicial: HubLinkInput;
  titulo: string;
  opcoesDepartamento: { value: string; label: string }[];
  categorias: string[];
  onFechar: () => void;
  onSalvar: (input: HubLinkInput) => Promise<void>;
}) {
  const [nome, setNome] = useState(inicial.nome);
  const [url, setUrl] = useState(inicial.url ?? "");
  const [descricao, setDescricao] = useState(inicial.descricao);
  const [categoria, setCategoria] = useState(inicial.categoria);
  const [departamento, setDepartamento] = useState(inicial.departamento_id ?? "");
  const [icone, setIcone] = useState(inicial.icone);
  const [cor, setCor] = useState(inicial.cor);
  const [erroUrl, setErroUrl] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    const r = normalizarUrl(url);
    if ("erro" in r) {
      setErroUrl(r.erro);
      return;
    }
    setErroUrl(null);
    if (!nome.trim()) {
      setErro("Dê um nome ao atalho");
      return;
    }
    setSalvando(true);
    try {
      await onSalvar({
        nome: nome.trim(),
        url: r.url,
        descricao: descricao.trim(),
        categoria: categoria.trim() || "Geral",
        departamento_id: departamento || null,
        icone,
        cor,
      });
    } catch (err) {
      setErro(`Não foi possível salvar: ${msgErro(err)}`);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onFechar}
      title={titulo}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onFechar} type="button">Cancelar</Button>
          <Button size="sm" type="submit" form="form-hub-link" disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar"}
          </Button>
        </>
      }
    >
      <form id="form-hub-link" onSubmit={enviar} className="flex flex-col gap-5">
        <Input label="Nome" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        <Input
          label="Endereço"
          placeholder="https://..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          error={erroUrl ?? undefined}
          helperText="Deixe em branco para mostrar como “Em breve”."
        />
        <TextArea
          label="Descrição"
          rows={2}
          maxLength={300}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Input
              label="Categoria"
              maxLength={40}
              list="hub-categorias"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
            />
            <datalist id="hub-categorias">
              {categorias.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <Select
            label="Onde aparece"
            options={opcoesDepartamento}
            value={departamento}
            onChange={(e) => setDepartamento(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-rise-fg text-[14px]">Ícone</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(ICONES).map(([chave, Icon]) => (
              <button
                key={chave}
                type="button"
                title={chave}
                onClick={() => setIcone(chave)}
                className={`w-10 h-10 rounded-lg flex items-center justify-center border transition-colors ${
                  icone === chave ? "border-[#14E9BC] bg-[#14E9BC]/10" : "border-rise-line hover:bg-rise-raised"
                }`}
                style={{ color: icone === chave ? cor : undefined }}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-rise-fg text-[14px]">Cor</span>
          <div className="flex flex-wrap gap-2">
            {CORES.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                onClick={() => setCor(c)}
                className={`w-8 h-8 rounded-full border-2 ${cor === c ? "border-rise-fg" : "border-transparent"}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        {erro && <p className="text-[#ec5d5e] text-[13px]">{erro}</p>}
      </form>
    </Modal>
  );
}
