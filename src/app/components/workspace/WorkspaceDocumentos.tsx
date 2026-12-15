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
          <h2 className="font-['Inter:Bold',sans-serif] text-rise-fg text-[24px] mb-2">Documentos</h2>
          <p className="font-['Inter:Regular',sans-serif] text-rise-fg-2 text-[15px]">
            Documentos do departamento {departamento.nome}
          </p>
        </div>
        {temPermissao && (
          <Link
            to="/documentos"
            className="bg-[#14E9BC] text-[#000] px-6 py-3 rounded-lg font-['Inter:Semi_Bold',sans-serif] text-[14px] flex items-center gap-2 hover:bg-[#12d4a8] transition-colors"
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
