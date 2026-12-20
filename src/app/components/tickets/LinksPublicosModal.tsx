import { useEffect, useState } from "react";
import { Check, Copy, Link2, Loader2, Plus, X } from "lucide-react";
import {
  criarLinkPublico,
  definirLinkAtivo,
  getLinksPublicos,
  type LinkPublico,
} from "../../../lib/services/ticketsPublicos";
import { urlDoLink } from "../../../lib/solicitacaoPublica";
import type { DepartamentoDB } from "../../../lib/services/departamentos";

/**
 * Gestão dos links públicos de solicitação (somente administradores).
 * Cada link tem um código secreto; desativar invalida o link na hora.
 */
export function LinksPublicosModal({
  departamentos,
  usuarioId,
  onFechar,
}: {
  departamentos: DepartamentoDB[];
  usuarioId: string;
  onFechar: () => void;
}) {
  const [links, setLinks] = useState<LinkPublico[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [nome, setNome] = useState("");
  const [destino, setDestino] = useState("");
  const [criando, setCriando] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [alterando, setAlterando] = useState<string | null>(null);

  useEffect(() => {
    getLinksPublicos()
      .then(setLinks)
      .catch((e) => setErro((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const nomeDept = (id: string | null) =>
    id ? departamentos.find((d) => d.id === id)?.nome.trim() ?? id : "Sem departamento";

  async function criar() {
    if (!nome.trim() || criando) return;
    setCriando(true);
    setErro("");
    try {
      const novo = await criarLinkPublico(nome, destino || null, usuarioId);
      setLinks((l) => [novo, ...l]);
      setNome("");
      setDestino("");
      copiar(novo);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCriando(false);
    }
  }

  async function copiar(link: LinkPublico) {
    try {
      await navigator.clipboard.writeText(urlDoLink(link.codigo));
      setCopiado(link.id);
      setTimeout(() => setCopiado((c) => (c === link.id ? null : c)), 2000);
    } catch {
      setErro("Não foi possível copiar. Selecione o endereço e copie manualmente.");
    }
  }

  async function alternar(link: LinkPublico) {
    if (link.ativo && !confirm(`Desativar o link "${link.nome}"? Quem tiver o endereço não conseguirá mais enviar solicitações.`)) return;
    setAlterando(link.id);
    try {
      await definirLinkAtivo(link.id, !link.ativo);
      setLinks((l) => l.map((x) => (x.id === link.id ? { ...x, ativo: !x.ativo } : x)));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setAlterando(null);
    }
  }

  return (
    <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4" onClick={onFechar}>
      <div className="bg-rise-surface border border-rise-line-3 p-6 max-w-[640px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-1">
          <h2 className="text-rise-fg text-[18px] font-semibold flex items-center gap-2">
            <Link2 size={18} className="text-brand" /> Links públicos de solicitação
          </h2>
          <button onClick={onFechar} className="text-rise-fg-4 hover:text-rise-fg transition-colors"><X size={20} /></button>
        </div>
        <p className="text-rise-fg-3 text-[13px] mb-5">
          Quem tiver o link abre tickets sem conta no RiseOS. As solicitações chegam aqui marcadas como "Externo".
        </p>

        <div className="bg-rise-bg border border-rise-line-2 rounded-[14px] p-4 mb-5">
          <p className="text-rise-fg text-[13px] font-semibold mb-3">Novo link</p>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
            <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80}
              placeholder="Nome (ex.: Comercial)"
              className="bg-rise-surface border border-rise-line-2 rounded-[14px] px-3 py-2 text-rise-fg text-[13px] outline-none focus:border-brand" />
            <select value={destino} onChange={(e) => setDestino(e.target.value)}
              className="bg-rise-surface border border-rise-line-2 rounded-[14px] px-3 py-2 text-rise-fg text-[13px] outline-none focus:border-brand">
              <option value="">Departamento que recebe (opcional)</option>
              {departamentos.map((d) => <option key={d.id} value={d.id}>{d.nome.trim()}</option>)}
            </select>
            <button onClick={criar} disabled={!nome.trim() || criando}
              className="bg-inverse text-on-inverse h-9 px-4 rounded-[8px] font-semibold text-[13px] hover:bg-inverse-hover transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5">
              {criando ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Criar
            </button>
          </div>
          <p className="text-rise-fg-3 text-[11px] mt-2">O link é copiado automaticamente ao criar.</p>
        </div>

        {erro && <p className="text-neg text-[13px] mb-3">{erro}</p>}

        {loading ? (
          <div className="flex justify-center py-8"><Loader2 size={20} className="text-brand animate-spin" /></div>
        ) : links.length === 0 ? (
          <p className="text-rise-fg-3 text-[13px] text-center py-6">Nenhum link criado ainda.</p>
        ) : (
          <ul className="space-y-2">
            {links.map((l) => (
              <li key={l.id} className={`border border-rise-line rounded-xl p-3 ${l.ativo ? "" : "opacity-60"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-rise-fg text-[14px] font-semibold flex items-center gap-2">
                      {l.nome}
                      {!l.ativo && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-neg/15 text-neg">Desativado</span>}
                    </p>
                    <p className="text-rise-fg-3 text-[12px]">
                      {nomeDept(l.departamento_id)} · {l.total_envios} {l.total_envios === 1 ? "envio" : "envios"}
                      {l.ultimo_envio_em && ` · último em ${new Date(l.ultimo_envio_em).toLocaleDateString("pt-BR")}`}
                    </p>
                    {l.ativo && (
                      <p className="text-rise-fg-3 text-[11px] font-mono truncate mt-1" title={urlDoLink(l.codigo)}>
                        {urlDoLink(l.codigo)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {l.ativo && (
                      <button onClick={() => copiar(l)} title="Copiar link"
                        className="px-2.5 py-1.5 rounded-lg text-[12px] font-semibold text-brand hover:bg-brand/10 transition-colors flex items-center gap-1">
                        {copiado === l.id ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
                      </button>
                    )}
                    <button onClick={() => alternar(l)} disabled={alterando === l.id}
                      className="px-2.5 py-1.5 rounded-lg text-[12px] font-semibold text-rise-fg-3 hover:text-rise-fg hover:bg-rise-raised transition-colors disabled:opacity-50">
                      {l.ativo ? "Desativar" : "Reativar"}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
