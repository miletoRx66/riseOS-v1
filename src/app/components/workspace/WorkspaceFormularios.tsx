import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ClipboardList, Plus } from "lucide-react";
import { ListaFormularios } from "../formularios/ListaFormularios";
import { EmptyState } from "../common/EmptyState";
import { Alert } from "../common/Alert";
import { Skeleton } from "../common/Loading";
import { botaoPrimarioCls } from "../common/estilos";
import { listarFormularios, mensagemErroFormulario, type FormularioDB } from "../../../lib/services/formularios";

interface WorkspaceFormulariosProps {
  departamento: { id: string; nome: string; cor: string };
  temPermissao: boolean;
}

/** Formulários do departamento (dados reais, migration 020). */
export function WorkspaceFormularios({ departamento, temPermissao }: WorkspaceFormulariosProps) {
  const [lista, setLista] = useState<FormularioDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    listarFormularios()
      .then((f) => setLista(f.filter((x) => x.departamento_id === departamento.id)))
      .catch((e) => setErro(mensagemErroFormulario(e)))
      .finally(() => setCarregando(false));
  }, [departamento.id]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-rise-fg text-[17px] font-semibold">Formulários</h2>
          <p className="text-rise-fg-3 text-[13px] mt-0.5">Formulários de {departamento.nome}</p>
        </div>
        {temPermissao && (
          <Link to={`/formularios/novo?area=${encodeURIComponent(departamento.id)}`} className={botaoPrimarioCls}>
            <Plus size={16} /> Novo formulário
          </Link>
        )}
      </div>

      {carregando ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1].map((i) => <Skeleton key={i} className="h-[168px] rounded-[14px]" />)}
        </div>
      ) : erro ? (
        <Alert tone="error">{erro}</Alert>
      ) : lista.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={20} />}
          title="Nenhum formulário ainda"
          description={temPermissao ? "Crie um formulário para coletar informações de dentro ou de fora da Rise." : "Esta área ainda não tem formulários abertos."}
        />
      ) : (
        <ListaFormularios formularios={lista} mostrarRespostas={() => temPermissao} />
      )}
    </div>
  );
}
