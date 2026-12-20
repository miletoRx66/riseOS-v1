import { useState } from "react";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Badge } from "../common/Badge";
import { Input, Select, TextArea } from "../common/FormFields";
import { useToast } from "../../context/ToastContext";
import {
  REGIMES, SITUACOES, STATUS_AUSENCIA, TIPOS_AUSENCIA, TIPOS_REGISTRO, GRAVIDADES, diasAusencia, tempoDeCasa,
  type Regime, type Situacao,
} from "../../../lib/rh";
import {
  salvarColaborador, mensagemErroRH, type Ausencia, type Colaborador, type ColaboradorInput, type RegistroRH,
} from "../../../lib/services/rh";

export const dataBR = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");

const VAZIA: ColaboradorInput = {
  nome: "", email: null, usuario_id: null, cargo: null, departamento_id: null, gestor_id: null,
  regime: "clt", admissao: null, desligamento: null, situacao: "ativo", observacoes: null,
};

export function FichaColaborador({
  colaborador, colaboradores, departamentos, usuarios, ausencias, registros, hoje, onSalvou, onFechar, onNovoRegistro,
}: {
  colaborador: Colaborador | null;
  colaboradores: Colaborador[];
  departamentos: { id: string; nome: string }[];
  usuarios: { id: string; nome: string }[];
  ausencias: Ausencia[];
  registros: RegistroRH[];
  hoje: string;
  onSalvou: () => Promise<void> | void;
  onFechar: () => void;
  onNovoRegistro: (colaboradorId: string) => void;
}) {
  const toast = useToast();
  const [f, setF] = useState<ColaboradorInput>(() => {
    if (!colaborador) return VAZIA;
    const { id: _id, ...rest } = colaborador;
    return rest;
  });
  const [salvando, setSalvando] = useState(false);
  const usados = new Set(colaboradores.filter((c) => c.usuario_id && c.id !== colaborador?.id).map((c) => c.usuario_id));
  const minhas = colaborador ? ausencias.filter((a) => a.colaborador_id === colaborador.id) : [];
  const log = colaborador ? registros.filter((r) => r.colaborador_id === colaborador.id) : [];
  const tc = tempoDeCasa(f.admissao, f.desligamento ?? hoje);

  const salvar = async () => {
    setSalvando(true);
    try {
      await salvarColaborador(colaborador?.id, {
        ...f, nome: f.nome.trim(), email: f.email?.trim() || null, cargo: f.cargo?.trim() || null,
        observacoes: f.observacoes?.trim() || null,
        desligamento: f.situacao === "desligado" ? f.desligamento : null,
      });
      await onSalvou();
      toast.success(colaborador ? "Ficha atualizada" : "Ficha criada");
      onFechar();
    } catch (e) { toast.error(mensagemErroRH(e)); }
    finally { setSalvando(false); }
  };

  const valido = f.nome.trim().length >= 2 && (f.situacao !== "desligado" || !!f.desligamento);

  return (
    <Modal isOpen onClose={onFechar} size="lg" title={colaborador ? colaborador.nome : "Nova ficha"}
      description={colaborador ? [f.cargo, tc && `${tc} de casa`].filter(Boolean).join(" · ") || "Ficha de RH" : "Visível só para admins"}
      footer={
        <div className="flex justify-between gap-2 w-full flex-wrap">
          {colaborador ? <Button variant="ghost" onClick={() => onNovoRegistro(colaborador.id)}>Registrar no log</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onFechar}>Cancelar</Button>
            <Button loading={salvando} disabled={!valido} onClick={salvar}>{colaborador ? "Salvar" : "Criar ficha"}</Button>
          </div>
        </div>
      }>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Nome" required maxLength={120} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          <Input label="E-mail de trabalho" type="email" maxLength={200} value={f.email ?? ""} onChange={(e) => setF({ ...f, email: e.target.value || null })} />
          <Input label="Cargo" maxLength={120} value={f.cargo ?? ""} onChange={(e) => setF({ ...f, cargo: e.target.value || null })} />
          <Select label="Área" value={f.departamento_id ?? ""} onChange={(e) => setF({ ...f, departamento_id: e.target.value || null })}
            options={[{ value: "", label: "—" }, ...departamentos.map((d) => ({ value: d.id, label: d.nome }))]} />
          <Select label="Gestor" value={f.gestor_id ?? ""} onChange={(e) => setF({ ...f, gestor_id: e.target.value || null })}
            options={[{ value: "", label: "—" }, ...colaboradores.filter((c) => c.id !== colaborador?.id && c.situacao !== "desligado").map((c) => ({ value: c.id, label: c.nome }))]} />
          <Select label="Usuário do RiseOS (opcional)" value={f.usuario_id ?? ""} onChange={(e) => setF({ ...f, usuario_id: e.target.value || null })}
            helperText="Liga a ficha ao login, para os pedidos de ausência da pessoa"
            options={[{ value: "", label: "Sem login" }, ...usuarios.filter((u) => !usados.has(u.id)).map((u) => ({ value: u.id, label: u.nome }))]} />
          <Select label="Regime" value={f.regime} onChange={(e) => setF({ ...f, regime: e.target.value as Regime })}
            options={(Object.keys(REGIMES) as Regime[]).map((r) => ({ value: r, label: REGIMES[r] }))} />
          <Select label="Situação" value={f.situacao}
            onChange={(e) => { const s = e.target.value as Situacao; setF({ ...f, situacao: s, desligamento: s === "desligado" ? f.desligamento ?? hoje : null }); }}
            options={(Object.keys(SITUACOES) as Situacao[]).map((s) => ({ value: s, label: SITUACOES[s].rotulo }))} />
          <Input label="Admissão" type="date" value={f.admissao ?? ""} onChange={(e) => setF({ ...f, admissao: e.target.value || null })} />
          {f.situacao === "desligado" && (
            <Input label="Desligamento" type="date" required value={f.desligamento ?? ""} onChange={(e) => setF({ ...f, desligamento: e.target.value || null })} />
          )}
        </div>
        <TextArea label="Observações" rows={3} maxLength={4000} value={f.observacoes ?? ""} onChange={(e) => setF({ ...f, observacoes: e.target.value || null })} />

        {colaborador && (
          <>
            <section>
              <h3 className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em] mb-2">Ausências</h3>
              {minhas.length === 0 ? <p className="text-rise-fg-3 text-[13px]">Nenhuma.</p> : (
                <ul className="flex flex-col divide-y divide-rise-line text-[13px]">
                  {minhas.slice(0, 12).map((a) => (
                    <li key={a.id} className="py-2 flex items-center gap-2 flex-wrap">
                      <span className="text-rise-fg font-medium">{TIPOS_AUSENCIA[a.tipo].rotulo}</span>
                      <span className="text-rise-fg-2">{dataBR(a.inicio)} a {dataBR(a.fim)} · {diasAusencia(a.inicio, a.fim)} dia(s)</span>
                      <Badge variant={STATUS_AUSENCIA[a.status].tom} size="sm" className="ml-auto">{STATUS_AUSENCIA[a.status].rotulo}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h3 className="text-rise-fg-3 text-[11px] font-semibold uppercase tracking-[0.08em] mb-2">Log de RH</h3>
              {log.length === 0 ? <p className="text-rise-fg-3 text-[13px]">Nenhum registro.</p> : (
                <ul className="flex flex-col gap-2.5">
                  {log.map((r) => (
                    <li key={r.id} className="rounded-[10px] border border-rise-line p-3 text-[13px]">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge variant={TIPOS_REGISTRO[r.tipo].tom} size="sm">{TIPOS_REGISTRO[r.tipo].rotulo}</Badge>
                        {r.gravidade && <Badge variant={GRAVIDADES[r.gravidade].tom} size="sm">{GRAVIDADES[r.gravidade].rotulo}</Badge>}
                        {r.categoria && <span className="text-rise-fg-2">{r.categoria}</span>}
                        <span className="text-rise-fg-3 ml-auto">{dataBR(r.data)} · {r.autor?.nome ?? "—"}</span>
                      </div>
                      <p className="text-rise-fg whitespace-pre-wrap break-words">{r.descricao}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
