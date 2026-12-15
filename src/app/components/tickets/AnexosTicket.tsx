import { useEffect, useState } from "react";
import { FileText, ImageIcon, Loader2 } from "lucide-react";
import { getAnexosTicket, urlAnexo, type AnexoTicket } from "../../../lib/services/ticketsPublicos";

function tamanho(b: number): string {
  return b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

/** Anexos de um ticket (bucket privado; abre por URL assinada de 10 minutos). */
export function AnexosTicket({ ticketId }: { ticketId: string }) {
  const [anexos, setAnexos] = useState<AnexoTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [abrindo, setAbrindo] = useState<string | null>(null);

  useEffect(() => {
    getAnexosTicket(ticketId).then(setAnexos).catch(() => setAnexos([])).finally(() => setLoading(false));
  }, [ticketId]);

  async function abrir(a: AnexoTicket) {
    setAbrindo(a.id);
    try {
      window.open(await urlAnexo(a.storage_path), "_blank", "noopener");
    } finally {
      setAbrindo(null);
    }
  }

  if (loading) return <Loader2 size={14} className="text-[#14E9BC] animate-spin" />;
  if (anexos.length === 0) return null;

  return (
    <div className="mb-5">
      <p className="text-rise-fg-4 text-[11px] mb-1.5">Anexos</p>
      <div className="flex flex-wrap gap-2">
        {anexos.map((a) => (
          <button key={a.id} onClick={() => abrir(a)}
            className="flex items-center gap-1.5 bg-rise-bg border border-rise-line rounded-lg px-3 py-1.5 text-[12px] text-rise-fg-2 hover:border-[#14E9BC] hover:text-[#14E9BC] transition-colors max-w-full">
            {abrindo === a.id ? <Loader2 size={12} className="animate-spin" />
              : a.tipo_mime === "application/pdf" ? <FileText size={12} /> : <ImageIcon size={12} />}
            <span className="truncate max-w-[200px]">{a.nome}</span>
            <span className="text-rise-fg-4">{tamanho(a.tamanho_bytes)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
