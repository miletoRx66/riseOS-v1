import { useState } from "react";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Alert } from "../common/Alert";
import { Input, Select, TextArea } from "../common/FormFields";
import type { DepartamentoDB } from "../../../lib/services/departamentos";
import { criarSolicitacao, mensagemErro, type SolicitacaoDB } from "../../../lib/services/solicitacoes";
import {
  CATEGORIA_SOLICITACAO, PRIORIDADE_SOLICITACAO, validarSolicitacao,
  type CategoriaSolicitacao, type NovaSolicitacao, type PrioridadeSolicitacao,
} from "../../../lib/solicitacoes";
import { hojeISO } from "../../../lib/indicadoresTarefas";

export function NovaSolicitacaoModal({
  departamentos, onFechar, onCriada, areaInicial,
}: {
  departamentos: DepartamentoDB[];
  onFechar: () => void;
  onCriada: (s: SolicitacaoDB) => void;
  areaInicial?: string;
}) {
  const [form, setForm] = useState<NovaSolicitacao>({
    titulo: "",
    descricao: "",
    departamento_destino: areaInicial ?? "",
    categoria: "outro",
    prioridade: "media",
    prazo: null,
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const hoje = hojeISO();

  const set = <K extends keyof NovaSolicitacao>(k: K, v: NovaSolicitacao[K]) => setForm((f) => ({ ...f, [k]: v }));

  const enviar = async () => {
    const e = validarSolicitacao(form, hoje);
    setErros(e);
    if (Object.keys(e).length) return;
    setEnviando(true);
    setErroEnvio(null);
    try {
      onCriada(await criarSolicitacao(form));
    } catch (err) {
      setErroEnvio(mensagemErro(err));
      setEnviando(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={() => !enviando && onFechar()}
      title="Nova solicitação"
      description="A área escolhida recebe um aviso e você acompanha o andamento por aqui."
      footer={
        <>
          <Button variant="secondary" onClick={onFechar} disabled={enviando}>Cancelar</Button>
          <Button onClick={enviar} loading={enviando}>Enviar solicitação</Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => { e.preventDefault(); enviar(); }}
      >
        <Input
          label="O que você precisa?"
          required
          autoFocus
          maxLength={160}
          placeholder="Ex.: Acesso de leitura ao ERP financeiro"
          value={form.titulo}
          onChange={(e) => set("titulo", e.target.value)}
          error={erros.titulo}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Para qual área"
            required
            value={form.departamento_destino}
            onChange={(e) => set("departamento_destino", e.target.value)}
            error={erros.departamento_destino}
            options={[{ value: "", label: "Escolha a área" }, ...departamentos.map((d) => ({ value: d.id, label: d.nome }))]}
          />
          <Select
            label="Tipo"
            value={form.categoria}
            onChange={(e) => set("categoria", e.target.value as CategoriaSolicitacao)}
            options={Object.entries(CATEGORIA_SOLICITACAO).map(([value, label]) => ({ value, label }))}
          />
          <Select
            label="Prioridade"
            value={form.prioridade}
            onChange={(e) => set("prioridade", e.target.value as PrioridadeSolicitacao)}
            options={Object.entries(PRIORIDADE_SOLICITACAO).map(([value, p]) => ({ value, label: p.rotulo }))}
          />
          <Input
            label="Para quando (opcional)"
            type="date"
            min={hoje}
            value={form.prazo ?? ""}
            onChange={(e) => set("prazo", e.target.value || null)}
            error={erros.prazo}
          />
        </div>
        <TextArea
          label="Detalhes"
          rows={5}
          maxLength={5000}
          placeholder="Contexto, links e o que conta como pronto."
          value={form.descricao}
          onChange={(e) => set("descricao", e.target.value)}
          error={erros.descricao}
        />
        {erroEnvio && <Alert tone="error">{erroEnvio}</Alert>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
