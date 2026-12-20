import { tint } from "../../../lib/cor";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ExternalLink, FileText, Loader2, Search } from "lucide-react";
import {
  abrirDocumento,
  formatarTamanho,
  getDocumentos,
  type DocumentoDB,
} from "../../../lib/services/documentos";
import { useToast } from "../../context/ToastContext";

/**
 * Documentos reais de um departamento (tabela documentos).
 * Upload, edição e exclusão ficam na tela de Documentos.
 */
export function DocumentosDepartamento({
  departamentoId,
  cor = "var(--rise-brand)",
  busca = false,
  limite,
}: {
  departamentoId: string;
  cor?: string;
  busca?: boolean;
  limite?: number;
}) {
  const toast = useToast();
  const [docs, setDocs] = useState<DocumentoDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [termo, setTermo] = useState("");

  useEffect(() => {
    setLoading(true);
    getDocumentos(departamentoId)
      .then(setDocs)
      .catch(() => toast.error("Não foi possível carregar os documentos."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departamentoId]);

  const filtrados = docs.filter((d) => d.titulo.toLowerCase().includes(termo.toLowerCase()));
  const visiveis = limite ? filtrados.slice(0, limite) : filtrados;

  async function abrir(doc: DocumentoDB) {
    try {
      await abrirDocumento(doc);
    } catch {
      toast.error("Não foi possível abrir o documento.");
    }
  }

  return (
    <div className="space-y-3">
      {busca && docs.length > 0 && (
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-rise-fg-3" />
          <input
            type="text"
            placeholder="Pesquisar documentos..."
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            className="w-full bg-rise-surface border border-rise-line-2 rounded-[14px] pl-11 pr-4 py-3 text-rise-fg text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
          />
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 size={20} className="text-brand animate-spin" />
        </div>
      ) : visiveis.length === 0 ? (
        <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-8 text-center">
          <FileText size={36} className="text-rise-fg-3 mx-auto mb-3" />
          <p className="text-rise-fg-2 text-[14px]">
            {termo ? "Nenhum documento encontrado" : "Nenhum documento neste departamento"}
          </p>
        </div>
      ) : (
        visiveis.map((doc) => {
          const podeAbrir = !!(doc.gitbook_url || doc.storage_path);
          return (
            <div
              key={doc.id}
              className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4 hover:border-rise-line-3 transition-colors flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${tint(cor, 0x20)}`, color: cor }}
                >
                  <FileText size={20} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-rise-fg text-[15px] font-semibold mb-1 truncate">{doc.titulo}</h4>
                  <div className="flex items-center gap-2 text-rise-fg-2 text-[13px] flex-wrap">
                    <span>{doc.autor?.nome ?? "—"}</span>
                    <span>•</span>
                    <span>{doc.gitbook_url ? "Link" : formatarTamanho(doc.tamanho_bytes)}</span>
                    <span>•</span>
                    <span>{doc.tipo}</span>
                    <span>•</span>
                    <span>{new Date(doc.atualizado_em ?? doc.criado_em).toLocaleDateString("pt-BR")}</span>
                  </div>
                </div>
              </div>
              {podeAbrir && (
                <button
                  onClick={() => abrir(doc)}
                  className="p-2 rounded-lg bg-rise-raised hover:bg-rise-subtle transition-colors flex-shrink-0"
                  title="Abrir"
                >
                  <ExternalLink size={18} className="text-brand" />
                </button>
              )}
            </div>
          );
        })
      )}

      <Link to="/documentos" className="inline-block text-[13px] text-rise-fg-3 hover:text-brand transition-colors">
        {limite && filtrados.length > limite ? `Ver todos os ${filtrados.length} documentos` : "Gerenciar documentos"} →
      </Link>
    </div>
  );
}
