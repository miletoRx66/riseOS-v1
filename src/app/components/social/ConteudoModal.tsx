import { useState } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Badge } from "../common/Badge";
import { Input, Select, TextArea } from "../common/FormFields";
import { useToast } from "../../context/ToastContext";
import { STATUS_SOCIAL, estaAtrasado, statusInfo, type StatusSocial } from "../../../lib/social";
import {
  atualizarConteudo, criarConteudo, excluirConteudo, mensagemErroSocial,
  type ConteudoDB, type ConteudoInput, type OpcaoSocial,
} from "../../../lib/services/social";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const dataBR = (iso: string) => `${+iso.slice(8, 10)} ${MESES[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;

export const VAZIO = (data: string): ConteudoInput => ({
  titulo: "", data, hora: null, canais: [], formato_id: null, objetivo_id: null, status: "roteirizando",
  responsavel_id: null, copy: null, orientacoes: null, legenda: null, link_arte: null, link_publicacao: null,
});

function Bloco({ titulo, texto }: { titulo: string; texto: string | null }) {
  if (!texto) return null;
  return (
    <section>
      <h3 className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em] mb-1.5">{titulo}</h3>
      <p className="text-rise-fg text-[14px] whitespace-pre-wrap break-words">{texto}</p>
    </section>
  );
}

export function ConteudoModal({
  conteudo, inicial, opcoes, equipe, podeEditar, hoje, onSalvou, onFechar,
}: {
  conteudo: ConteudoDB | null;
  inicial?: ConteudoInput;
  opcoes: OpcaoSocial[];
  equipe: { id: string; nome: string }[];
  podeEditar: boolean;
  hoje: string;
  onSalvou: (id?: string) => Promise<void> | void;
  onFechar: () => void;
}) {
  const toast = useToast();
  const [editando, setEditando] = useState(!conteudo);
  const [f, setF] = useState<ConteudoInput>(() => {
    if (!conteudo) return inicial ?? VAZIO(hoje);
    const { id: _i, criado_em: _c, atualizado_em: _a, responsavel: _r, ...resto } = conteudo;
    return resto;
  });
  const [salvando, setSalvando] = useState(false);
  const porId = new Map(opcoes.map((o) => [o.id, o]));
  const lista = (tipo: OpcaoSocial["tipo"], atual?: string | null) =>
    opcoes.filter((o) => o.tipo === tipo && (o.ativo || o.id === atual));

  const salvar = async () => {
    setSalvando(true);
    try {
      const dados: ConteudoInput = { ...f, titulo: f.titulo.trim(), hora: f.hora || null };
      if (conteudo) await atualizarConteudo(conteudo.id, dados);
      const id = conteudo ? conteudo.id : await criarConteudo(dados);
      await onSalvou(id);
      toast.success(conteudo ? "Conteúdo atualizado" : "Conteúdo criado");
      onFechar();
    } catch (e) {
      toast.error(mensagemErroSocial(e));
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async () => {
    if (!conteudo || !window.confirm(`Excluir "${conteudo.titulo}"? Isso não pode ser desfeito.`)) return;
    try {
      await excluirConteudo(conteudo.id);
      await onSalvou();
      toast.success("Conteúdo excluído");
      onFechar();
    } catch (e) {
      toast.error(mensagemErroSocial(e));
    }
  };

  // ---------------- Visualização ----------------
  if (conteudo && !editando) {
    const st = statusInfo(conteudo.status);
    const atrasado = estaAtrasado(conteudo, hoje);
    return (
      <Modal isOpen onClose={onFechar} size="lg" title={conteudo.titulo}
        description={`${dataBR(conteudo.data)}${conteudo.hora ? ` · ${conteudo.hora.slice(0, 5)}` : ""}`}
        footer={podeEditar ? (
          <div className="flex justify-between gap-2 w-full">
            <Button variant="ghost" onClick={excluir}><Trash2 size={15} /> Excluir</Button>
            <Button onClick={() => setEditando(true)}>Editar</Button>
          </div>
        ) : undefined}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-2 items-center">
            <Badge variant={atrasado ? "error" : st.tom}>{atrasado ? `Atrasado · ${st.rotulo}` : st.rotulo}</Badge>
            {conteudo.canais.map((id) => porId.get(id)).filter(Boolean).map((o) => (
              <span key={o!.id} className="inline-flex items-center gap-1.5 h-6 px-2 rounded-full border border-rise-line text-[12px] text-rise-fg">
                <span className="size-2 rounded-full" style={{ backgroundColor: o!.cor }} />{o!.rotulo}
              </span>
            ))}
            {conteudo.formato_id && <Badge>{porId.get(conteudo.formato_id)?.rotulo}</Badge>}
            {conteudo.objetivo_id && <Badge variant="info">{porId.get(conteudo.objetivo_id)?.rotulo}</Badge>}
          </div>
          <p className="text-rise-fg-2 text-[13px]">Responsável: {conteudo.responsavel?.nome ?? "ninguém"}</p>
          <Bloco titulo="Copy" texto={conteudo.copy} />
          <Bloco titulo="Orientações para o design" texto={conteudo.orientacoes} />
          <Bloco titulo="Legenda" texto={conteudo.legenda} />
          <div className="flex flex-wrap gap-3">
            {conteudo.link_arte && (
              <a href={conteudo.link_arte} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand text-[13px] font-semibold hover:underline">
                <ExternalLink size={14} /> Arte
              </a>
            )}
            {conteudo.link_publicacao && (
              <a href={conteudo.link_publicacao} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-brand text-[13px] font-semibold hover:underline">
                <ExternalLink size={14} /> Publicação
              </a>
            )}
          </div>
          {!conteudo.copy && !conteudo.orientacoes && !conteudo.legenda && (
            <p className="text-rise-fg-3 text-[13px]">Ainda sem copy, orientações ou legenda.</p>
          )}
        </div>
      </Modal>
    );
  }

  // ---------------- Edição ----------------
  const valido = f.titulo.trim().length >= 2 && !!f.data;
  return (
    <Modal isOpen onClose={onFechar} size="lg" title={conteudo ? "Editar conteúdo" : "Novo conteúdo"}
      description="Visível para toda a empresa no calendário do Social"
      footer={
        <div className="flex justify-end gap-2 w-full">
          <Button variant="secondary" onClick={() => (conteudo ? setEditando(false) : onFechar())}>Cancelar</Button>
          <Button loading={salvando} disabled={!valido} onClick={salvar}>{conteudo ? "Salvar" : "Criar conteúdo"}</Button>
        </div>
      }>
      <div className="flex flex-col gap-4">
        <Input label="Campanha / título" required maxLength={160} placeholder="Ex.: Diversificar é alocar com intenção"
          value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input label="Data" type="date" required value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
          <Input label="Hora (opcional)" type="time" value={f.hora?.slice(0, 5) ?? ""} onChange={(e) => setF({ ...f, hora: e.target.value || null })} />
          <Select label="Andamento" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as StatusSocial })}
            options={STATUS_SOCIAL.map((s) => ({ value: s.valor, label: s.rotulo }))} />
        </div>
        <div>
          <span className="block text-rise-fg-2 text-[13px] font-medium mb-1.5">Canais</span>
          <div className="flex flex-wrap gap-2">
            {lista("canal").map((o) => {
              const on = f.canais.includes(o.id);
              return (
                <button key={o.id} type="button" aria-pressed={on}
                  onClick={() => setF({ ...f, canais: on ? f.canais.filter((x) => x !== o.id) : [...f.canais, o.id] })}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-[13px] transition-colors ${on ? "border-brand bg-brand/10 text-rise-fg" : "border-rise-line-3 text-rise-fg-2 hover:bg-rise-hover"}`}>
                  <span className="size-2 rounded-full" style={{ backgroundColor: o.cor }} />{o.rotulo}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select label="Formato" value={f.formato_id ?? ""} onChange={(e) => setF({ ...f, formato_id: e.target.value || null })}
            options={[{ value: "", label: "—" }, ...lista("formato", f.formato_id).map((o) => ({ value: o.id, label: o.rotulo }))]} />
          <Select label="Objetivo" value={f.objetivo_id ?? ""} onChange={(e) => setF({ ...f, objetivo_id: e.target.value || null })}
            options={[{ value: "", label: "—" }, ...lista("objetivo", f.objetivo_id).map((o) => ({ value: o.id, label: o.rotulo }))]} />
          <Select label="Responsável" value={f.responsavel_id ?? ""} onChange={(e) => setF({ ...f, responsavel_id: e.target.value || null })}
            options={[{ value: "", label: "Ninguém" }, ...equipe.map((p) => ({ value: p.id, label: p.nome }))]} />
        </div>
        <TextArea label="Copy" rows={4} maxLength={8000} value={f.copy ?? ""} onChange={(e) => setF({ ...f, copy: e.target.value })} />
        <TextArea label="Orientações para o design" rows={3} maxLength={4000} value={f.orientacoes ?? ""} onChange={(e) => setF({ ...f, orientacoes: e.target.value })} />
        <TextArea label="Legenda" rows={4} maxLength={4000} value={f.legenda ?? ""} onChange={(e) => setF({ ...f, legenda: e.target.value })}
          helperText={`${(f.legenda ?? "").length} caracteres`} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Link da arte (Figma, Drive…)" type="url" maxLength={1000} placeholder="https://"
            value={f.link_arte ?? ""} onChange={(e) => setF({ ...f, link_arte: e.target.value || null })} />
          <Input label="Link da publicação" type="url" maxLength={1000} placeholder="https://"
            value={f.link_publicacao ?? ""} onChange={(e) => setF({ ...f, link_publicacao: e.target.value || null })} />
        </div>
      </div>
    </Modal>
  );
}
