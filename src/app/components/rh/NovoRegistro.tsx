import { useState } from "react";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Input, Select, TextArea } from "../common/FormFields";
import { useToast } from "../../context/ToastContext";
import { CATEGORIAS, GRAVIDADES, TIPOS_REGISTRO, type Gravidade, type TipoRegistro } from "../../../lib/rh";
import { registrar, mensagemErroRH, type Colaborador } from "../../../lib/services/rh";

/** Novo registro no log de RH (imutável depois de salvo). */
export function NovoRegistro({ colaboradores, colaboradorId, hoje, onSalvou, onFechar }: {
  colaboradores: Colaborador[]; colaboradorId?: string; hoje: string;
  onSalvou: () => Promise<void> | void; onFechar: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({
    colaborador_id: colaboradorId ?? "", tipo: "feedback" as TipoRegistro, categoria: "", gravidade: "leve" as Gravidade,
    data: hoje, descricao: "",
  });
  const [salvando, setSalvando] = useState(false);
  const valido = !!f.colaborador_id && f.descricao.trim().length >= 3;

  return (
    <Modal isOpen onClose={onFechar} title="Registrar no log de RH"
      description="Visível só para admins. Depois de salvo, o registro não pode ser alterado nem apagado."
      footer={
        <div className="flex justify-end gap-2 w-full">
          <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
          <Button loading={salvando} disabled={!valido} onClick={async () => {
            setSalvando(true);
            try {
              await registrar({
                colaborador_id: f.colaborador_id, tipo: f.tipo, categoria: f.categoria || null,
                gravidade: f.tipo === "ocorrencia" ? f.gravidade : null, data: f.data, descricao: f.descricao.trim(),
              });
              await onSalvou();
              toast.success("Registro salvo");
              onFechar();
            } catch (e) { toast.error(mensagemErroRH(e)); }
            finally { setSalvando(false); }
          }}>Registrar</Button>
        </div>
      }>
      <div className="flex flex-col gap-4">
        <Select label="Colaborador" required value={f.colaborador_id} onChange={(e) => setF({ ...f, colaborador_id: e.target.value })}
          options={[{ value: "", label: "Escolha" }, ...colaboradores.map((c) => ({ value: c.id, label: c.nome }))]} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select label="Tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoRegistro, categoria: "" })}
            options={(Object.keys(TIPOS_REGISTRO) as TipoRegistro[]).map((t) => ({ value: t, label: TIPOS_REGISTRO[t].rotulo }))} />
          <Input label="Data" type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <Select label="Categoria" value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}
            options={[{ value: "", label: "—" }, ...CATEGORIAS[f.tipo].map((c) => ({ value: c, label: c }))]} />
          {f.tipo === "ocorrencia" && (
            <Select label="Gravidade" value={f.gravidade} onChange={(e) => setF({ ...f, gravidade: e.target.value as Gravidade })}
              options={(Object.keys(GRAVIDADES) as Gravidade[]).map((g) => ({ value: g, label: GRAVIDADES[g].rotulo }))} />
          )}
        </div>
        <TextArea label="Descrição" required rows={5} maxLength={4000} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
      </div>
    </Modal>
  );
}
