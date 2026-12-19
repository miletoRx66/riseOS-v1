import { Link } from "react-router";
import { Upload } from "lucide-react";
import { DocumentosDepartamento } from "../documentos/DocumentosDepartamento";

interface WorkspaceDocumentosProps {
  departamento: {
    id: string;
    nome: string;
    cor: string;
  };
  temPermissao: boolean;
}

export function WorkspaceDocumentos({ departamento, temPermissao }: WorkspaceDocumentosProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-rise-fg text-[24px] mb-2">Documentos</h2>
          <p className="font-normal text-rise-fg-2 text-[15px]">
            Documentos do departamento {departamento.nome}
          </p>
        </div>
        {temPermissao && (
          <Link
            to="/documentos"
            className="bg-inverse text-on-inverse px-6 py-3 rounded-lg font-semibold text-[14px] flex items-center gap-2 hover:bg-inverse-hover transition-colors"
          >
            <Upload size={20} />
            Adicionar documento
          </Link>
        )}
      </div>

      <DocumentosDepartamento departamentoId={departamento.id} cor={departamento.cor} busca />
    </div>
  );
}
