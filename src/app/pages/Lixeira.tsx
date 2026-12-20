import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useToast } from "../context/ToastContext";
import { Pagina, CabecalhoPagina, Painel } from "../components/common/Pagina";
import { Badge } from "../components/common/Badge";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { filtroCls } from "../components/common/estilos";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { listarLixeira, restaurarDaLixeira, TIPOS_LIXEIRA, type ItemLixeira, type TipoLixeira } from "../../lib/services/lixeira";

const msg = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "Erro desconhecido");

function haQuanto(iso: string | null): string {
  if (!iso) return "—";
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 30) return `há ${dias} dias`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

export default function Lixeira() {
  const toast = useToast();
  const [itens, setItens] = useState<ItemLixeira[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tipo, setTipo] = useState<"todos" | TipoLixeira>("todos");
  const [restaurando, setRestaurando] = useState<string | null>(null);

  const carregar = () => {
    setCarregando(true);
    Promise.all([listarLixeira(), getDepartamentos()])
      .then(([i, d]) => {
        setItens(i);
        setDepartamentos(d);
        setErro(null);
      })
      .catch((e) => setErro(msg(e)))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const nomeArea = useMemo(() => {
    const m = new Map(departamentos.map((d) => [d.id, d.nome.trim()]));
    return (x: string | null) => (x ? m.get(x) ?? x : "—");
  }, [departamentos]);

  const visiveis = itens.filter((i) => tipo === "todos" || i.tipo === tipo);

  const restaurar = async (i: ItemLixeira) => {
    setRestaurando(i.id);
    try {
      await restaurarDaLixeira(i.tipo, i.id);
      setItens((l) => l.filter((x) => !(x.id === i.id && x.tipo === i.tipo)));
      toast.success(`${TIPOS_LIXEIRA[i.tipo].rotulo} restaurado(a)`);
    } catch (e) {
      toast.error(msg(e));
    } finally {
      setRestaurando(null);
    }
  };

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Lixeira"
        descricao="Itens excluídos ficam aqui e podem ser restaurados por quem pode excluí-los"
      />

      <div className="flex items-center gap-3 flex-wrap">
        <select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} className={filtroCls}>
          <option value="todos">Todos os tipos</option>
          {(Object.keys(TIPOS_LIXEIRA) as TipoLixeira[]).map((t) => (
            <option key={t} value={t}>{TIPOS_LIXEIRA[t].rotulo}</option>
          ))}
        </select>
        <span className="ml-auto num text-rise-fg-3 text-[12px]">{visiveis.length} {visiveis.length === 1 ? "item" : "itens"}</span>
      </div>

      {carregando ? (
        <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : erro ? (
        <Alert tone="error" title="Não foi possível abrir a lixeira.">
          <p className="mb-3">{erro}</p>
          <Button size="sm" variant="secondary" onClick={carregar}>Tentar de novo</Button>
        </Alert>
      ) : visiveis.length === 0 ? (
        <EmptyState icon={<Trash2 size={20} />} title="A lixeira está vazia" description="Quando você excluir uma tarefa, OKR, ticket ou parceiro, ele aparece aqui." />
      ) : (
        <Painel flush>
          <div className="overflow-x-auto">
            <table className="tabela min-w-[720px]">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Tipo</th>
                  <th>Área</th>
                  <th>Excluído</th>
                  <th className="r"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((i) => (
                  <tr key={`${i.tipo}-${i.id}`}>
                    <td className="font-sans font-medium text-rise-fg max-w-[360px] truncate">{i.titulo}</td>
                    <td><Badge>{TIPOS_LIXEIRA[i.tipo].rotulo}</Badge></td>
                    <td className="font-sans text-rise-fg-2">{nomeArea(i.departamento_id)}</td>
                    <td className="font-sans text-rise-fg-2">
                      {haQuanto(i.deletado_em)}
                      {i.deletado_por && <span className="block text-rise-fg-3 text-[12px]">por {i.deletado_por}</span>}
                    </td>
                    <td className="r">
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={restaurando === i.id}
                        disabled={!!restaurando}
                        onClick={() => restaurar(i)}
                        aria-label={`Restaurar ${i.titulo}`}
                      >
                        <RotateCcw size={14} /> Restaurar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
      )}

      <p className="text-rise-fg-3 text-[12px]">Por enquanto nada é apagado de vez: os itens ficam na lixeira até serem restaurados.</p>
    </Pagina>
  );
}
