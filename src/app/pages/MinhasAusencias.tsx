import { useEffect, useState } from "react";
import { CalendarOff, Plus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Pagina, CabecalhoPagina, Painel } from "../components/common/Pagina";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/Badge";
import { Modal } from "../components/common/Modal";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { Input, Select, TextArea } from "../components/common/FormFields";
import { dataBR } from "../components/rh/FichaColaborador";
import { STATUS_AUSENCIA, TIPOS_AUSENCIA, diasAusencia, type TipoAusencia } from "../../lib/rh";
import { isoLocal } from "../../lib/releases";
import { decidirAusencia, minhasAusencias, mensagemErroRH, pedirAusencia, type Ausencia } from "../../lib/services/rh";

export default function MinhasAusencias() {
  const { usuario } = useAuth();
  const toast = useToast();
  const hoje = isoLocal(new Date());
  const [lista, setLista] = useState<Ausencia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [pedido, setPedido] = useState<{ tipo: TipoAusencia; inicio: string; fim: string; observacao: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = () => {
    if (!usuario) return;
    minhasAusencias(usuario.id).then(setLista).catch((e) => toast.error(mensagemErroRH(e))).finally(() => setCarregando(false));
  };
  useEffect(carregar, [usuario?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const valido = !!pedido && !!pedido.inicio && !!pedido.fim && pedido.fim >= pedido.inicio;

  return (
    <Pagina>
      <CabecalhoPagina titulo="Minhas ausências" descricao="Peça férias, folga ou registre um atestado. O RH (admins) aprova e você recebe o aviso no sino."
        acoes={<Button onClick={() => setPedido({ tipo: "ferias", inicio: hoje, fim: hoje, observacao: "" })}><Plus size={16} /> Pedir ausência</Button>} />

      {carregando ? <Skeleton className="h-40" /> : lista.length === 0 ? (
        <EmptyState icon={<CalendarOff size={20} />} title="Nenhum pedido ainda" description="Seus pedidos de ausência aparecem aqui." />
      ) : (
        <Painel flush>
          <div className="overflow-x-auto">
            <table className="tabela min-w-[640px]">
              <thead><tr><th>Tipo</th><th>Período</th><th>Dias</th><th>Situação</th><th /></tr></thead>
              <tbody>
                {lista.map((a) => (
                  <tr key={a.id}>
                    <td className="font-sans text-rise-fg">{TIPOS_AUSENCIA[a.tipo].rotulo}</td>
                    <td>{dataBR(a.inicio)} a {dataBR(a.fim)}</td>
                    <td>{diasAusencia(a.inicio, a.fim)}</td>
                    <td className="font-sans">
                      <Badge variant={STATUS_AUSENCIA[a.status].tom} size="sm">{STATUS_AUSENCIA[a.status].rotulo}</Badge>
                      {a.status === "recusada" && a.motivo_recusa && <span className="block text-rise-fg-3 text-[12px] mt-1">{a.motivo_recusa}</span>}
                    </td>
                    <td className="text-right">
                      {a.status === "pendente" && (
                        <Button size="sm" variant="ghost" onClick={async () => {
                          if (!window.confirm("Cancelar este pedido?")) return;
                          try { await decidirAusencia(a.id, "cancelada"); carregar(); toast.success("Pedido cancelado"); }
                          catch (e) { toast.error(mensagemErroRH(e)); }
                        }}>Cancelar</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
      )}

      {pedido && (
        <Modal isOpen onClose={() => setPedido(null)} title="Pedir ausência"
          description={`${diasAusencia(pedido.inicio, pedido.fim >= pedido.inicio ? pedido.fim : pedido.inicio)} dia(s) corrido(s)`}
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button variant="secondary" onClick={() => setPedido(null)}>Cancelar</Button>
              <Button loading={salvando} disabled={!valido} onClick={async () => {
                setSalvando(true);
                try {
                  await pedirAusencia({ tipo: pedido.tipo, inicio: pedido.inicio, fim: pedido.fim, observacao: pedido.observacao.trim() || null });
                  setPedido(null); carregar(); toast.success("Pedido enviado ao RH");
                } catch (e) { toast.error(mensagemErroRH(e)); }
                finally { setSalvando(false); }
              }}>Enviar pedido</Button>
            </div>
          }>
          <div className="flex flex-col gap-4">
            <Select label="Tipo" value={pedido.tipo} onChange={(e) => setPedido({ ...pedido, tipo: e.target.value as TipoAusencia })}
              options={(Object.keys(TIPOS_AUSENCIA) as TipoAusencia[]).map((t) => ({ value: t, label: TIPOS_AUSENCIA[t].rotulo }))} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="Início" type="date" value={pedido.inicio} onChange={(e) => setPedido({ ...pedido, inicio: e.target.value, fim: pedido.fim < e.target.value ? e.target.value : pedido.fim })} />
              <Input label="Fim" type="date" min={pedido.inicio} value={pedido.fim} onChange={(e) => setPedido({ ...pedido, fim: e.target.value })} />
            </div>
            <TextArea label="Observação (opcional)" rows={3} maxLength={2000} value={pedido.observacao}
              placeholder={pedido.tipo === "atestado" ? "Não precisa colocar o motivo médico." : ""}
              onChange={(e) => setPedido({ ...pedido, observacao: e.target.value })} />
          </div>
        </Modal>
      )}
    </Pagina>
  );
}
