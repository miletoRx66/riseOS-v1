import { useState } from "react";
import { Plus } from "lucide-react";
import { Modal } from "../common/Modal";
import { Button } from "../common/Button";
import { Input } from "../common/FormFields";
import { Abas } from "../common/Pagina";
import { useToast } from "../../context/ToastContext";
import { TIPOS_OPCAO, type TipoOpcao } from "../../../lib/social";
import { atualizarOpcao, criarOpcao, mensagemErroSocial, type OpcaoSocial } from "../../../lib/services/social";

/** Canais, formatos e objetivos do Social: criar, renomear, trocar cor, arquivar. */
export function OpcoesModal({ opcoes, onMudou, onFechar }: {
  opcoes: OpcaoSocial[]; onMudou: () => Promise<void> | void; onFechar: () => void;
}) {
  const toast = useToast();
  const [tipo, setTipo] = useState<TipoOpcao>("canal");
  const [edicao, setEdicao] = useState<Record<string, { rotulo: string; cor: string }>>({});
  const [novo, setNovo] = useState({ rotulo: "", cor: "#4ACEAD" });
  const [salvando, setSalvando] = useState<string | null>(null);
  const doTipo = opcoes.filter((o) => o.tipo === tipo);
  const valor = (o: OpcaoSocial) => edicao[o.id] ?? { rotulo: o.rotulo, cor: o.cor };

  const executar = async (chave: string, fn: () => Promise<void>, msg: string) => {
    setSalvando(chave);
    try { await fn(); await onMudou(); toast.success(msg); return true; }
    catch (e) { toast.error(mensagemErroSocial(e)); return false; }
    finally { setSalvando(null); }
  };

  return (
    <Modal isOpen onClose={onFechar} size="md" title="Opções do Social"
      description="Arquivar tira a opção dos cadastros novos, mas mantém nos conteúdos antigos.">
      <Abas<TipoOpcao> abas={(Object.keys(TIPOS_OPCAO) as TipoOpcao[]).map((t) => ({ valor: t, label: TIPOS_OPCAO[t].plural, contador: opcoes.filter((o) => o.tipo === t && o.ativo).length }))}
        valor={tipo} onChange={setTipo} className="mb-4" />
      <ul className="flex flex-col gap-2">
        {doTipo.map((o) => {
          const v = valor(o);
          return (
            <li key={o.id} className={`flex items-center gap-2 ${o.ativo ? "" : "opacity-60"}`}>
              <input type="color" aria-label={`Cor de ${o.rotulo}`} value={v.cor}
                onChange={(e) => setEdicao((x) => ({ ...x, [o.id]: { ...v, cor: e.target.value.toUpperCase() } }))}
                className="size-9 rounded-[8px] border border-rise-line-3 bg-transparent cursor-pointer flex-shrink-0" />
              <Input aria-label="Nome" value={v.rotulo} maxLength={40}
                onChange={(e) => setEdicao((x) => ({ ...x, [o.id]: { ...v, rotulo: e.target.value } }))} />
              {edicao[o.id] && (
                <Button size="sm" loading={salvando === o.id}
                  onClick={async () => {
                    if (await executar(o.id, () => atualizarOpcao(o.id, { rotulo: v.rotulo.trim(), cor: v.cor }), "Opção atualizada")) {
                      setEdicao((x) => { const n = { ...x }; delete n[o.id]; return n; });
                    }
                  }}>Salvar</Button>
              )}
              <Button size="sm" variant="secondary" loading={salvando === `a${o.id}`}
                onClick={() => executar(`a${o.id}`, () => atualizarOpcao(o.id, { ativo: !o.ativo }), o.ativo ? "Opção arquivada" : "Opção reativada")}>
                {o.ativo ? "Arquivar" : "Reativar"}
              </Button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center gap-2 rounded-[10px] border border-dashed border-rise-line-3 p-2">
        <input type="color" aria-label="Cor da nova opção" value={novo.cor} onChange={(e) => setNovo({ ...novo, cor: e.target.value.toUpperCase() })}
          className="size-9 rounded-[8px] border border-rise-line-3 bg-transparent cursor-pointer flex-shrink-0" />
        <Input aria-label="Nova opção" placeholder={`Novo ${TIPOS_OPCAO[tipo].rotulo.toLowerCase()}`} maxLength={40}
          value={novo.rotulo} onChange={(e) => setNovo({ ...novo, rotulo: e.target.value })} />
        <Button size="sm" disabled={!novo.rotulo.trim()} loading={salvando === "novo"}
          onClick={async () => {
            if (await executar("novo", () => criarOpcao({ tipo, rotulo: novo.rotulo.trim(), cor: novo.cor, ordem: Math.max(0, ...doTipo.map((o) => o.ordem)) + 1 }), "Opção criada")) {
              setNovo({ rotulo: "", cor: novo.cor });
            }
          }}>
          <Plus size={14} /> Adicionar
        </Button>
      </div>
    </Modal>
  );
}
