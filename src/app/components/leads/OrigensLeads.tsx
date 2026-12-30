import { useEffect, useRef, useState } from "react";
import Papa from "papaparse";
import { Check, ClipboardList, Copy, FileSpreadsheet, Globe, KeyRound, Plus, Upload } from "lucide-react";
import { Painel } from "../common/Pagina";
import { Badge } from "../common/Badge";
import { Button } from "../common/Button";
import { Alert } from "../common/Alert";
import { Modal } from "../common/Modal";
import { Input, Select } from "../common/FormFields";
import { EmptyState } from "../common/EmptyState";
import { useToast } from "../../context/ToastContext";
import { listarFormularios, type FormularioDB } from "../../../lib/services/formularios";
import {
  ENDPOINT_SITE, atualizarOrigem, criarOrigem, importarLeads, mensagemErroLead, type OrigemLead,
} from "../../../lib/services/leads";
import { TIPOS_ORIGEM, exemploCodigoSite, gerarChave, linhasCsvParaDados, type TipoOrigem } from "../../../lib/leads";

const ICONE: Record<TipoOrigem, typeof Globe> = { formulario: ClipboardList, site: Globe, importacao: FileSpreadsheet };
const data = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "nunca");

export function OrigensLeads({
  origens, podeTrabalhar, responsaveis, onMudou, onImportou,
}: {
  origens: OrigemLead[];
  podeTrabalhar: boolean;
  responsaveis: { id: string; nome: string }[];
  onMudou: (o: OrigemLead) => void;
  onImportou: () => void;
}) {
  const toast = useToast();
  const [nova, setNova] = useState(false);
  const [importar, setImportar] = useState<OrigemLead | null>(null);
  const [verSite, setVerSite] = useState<OrigemLead | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-rise-fg-2 text-[13px] flex-1 min-w-[240px]">
          Cada origem é um canal de entrada. Leads de formulários e do site chegam sozinhos; planilhas você importa aqui.
        </p>
        {podeTrabalhar && (
          <Button onClick={() => setNova(true)}><Plus size={16} /> Nova origem</Button>
        )}
      </div>

      {origens.length === 0 ? (
        <EmptyState icon={<Globe size={20} />} title="Nenhuma origem ainda" description="Crie uma origem para começar a receber leads." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {origens.map((o) => {
            const Icone = ICONE[o.tipo];
            return (
              <Painel key={o.id} className={o.ativa ? "" : "opacity-70"}>
                <div className="flex items-start gap-3">
                  <span className="size-9 rounded-[10px] bg-rise-raised border border-rise-line-3 grid place-items-center text-rise-fg-3 flex-shrink-0">
                    <Icone size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-rise-fg text-[15px] font-semibold truncate">{o.nome}</p>
                    <p className="text-rise-fg-3 text-[12px]">{TIPOS_ORIGEM[o.tipo].rotulo}</p>
                  </div>
                  <Badge variant={o.ativa ? "success" : "default"}>{o.ativa ? "Ativa" : "Desativada"}</Badge>
                </div>
                {o.tipo === "formulario" && (
                  <p className="text-rise-fg-2 text-[13px] mt-3 truncate">
                    Formulário: {o.formulario?.titulo ?? <span className="text-warn">formulário excluído</span>}
                  </p>
                )}
                <div className="mt-3">
                  {podeTrabalhar ? (
                    <Select
                      label="Novos leads caem para"
                      value={o.responsavel_padrao_id ?? ""}
                      onChange={async (e) => {
                        const id = e.target.value || null;
                        try {
                          onMudou(await atualizarOrigem(o.id, { responsavel_padrao_id: id }));
                          toast.success(id ? `Novos leads de "${o.nome}" vão para ${responsaveis.find((r) => r.id === id)?.nome ?? "a pessoa escolhida"}` : "Novos leads desta origem entram sem responsável");
                        } catch (err) { toast.error(mensagemErroLead(err)); }
                      }}
                      options={[{ value: "", label: "Ninguém (distribuir manualmente)" }, ...responsaveis.map((r) => ({ value: r.id, label: r.nome }))]}
                    />
                  ) : (
                    <p className="text-rise-fg-2 text-[13px]">
                      Novos leads caem para: {responsaveis.find((r) => r.id === o.responsavel_padrao_id)?.nome ?? "ninguém"}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between text-[12px] text-rise-fg-3 mt-3">
                  <span className="num">{o.total_leads} {o.total_leads === 1 ? "lead" : "leads"}</span>
                  <span>Último: {data(o.ultimo_lead_em)}</span>
                </div>
                {podeTrabalhar && (
                  <div className="flex gap-2 flex-wrap mt-4 pt-4 border-t border-rise-line">
                    {o.tipo === "site" && (
                      <Button size="sm" variant="secondary" onClick={() => setVerSite(o)}><KeyRound size={14} /> Chave e código</Button>
                    )}
                    {o.tipo === "importacao" && o.ativa && (
                      <Button size="sm" variant="secondary" onClick={() => setImportar(o)}><Upload size={14} /> Importar CSV</Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        if (o.ativa && !window.confirm(`Desativar "${o.nome}"? Novos leads desta origem deixam de entrar.`)) return;
                        try {
                          onMudou(await atualizarOrigem(o.id, { ativa: !o.ativa }));
                          toast.success(o.ativa ? "Origem desativada" : "Origem reativada");
                        } catch (e) { toast.error(mensagemErroLead(e)); }
                      }}
                    >
                      {o.ativa ? "Desativar" : "Reativar"}
                    </Button>
                  </div>
                )}
              </Painel>
            );
          })}
        </div>
      )}

      {nova && (
        <NovaOrigemModal
          onFechar={() => setNova(false)}
          onCriada={(o) => {
            setNova(false);
            onMudou(o);
            toast.success("Origem criada");
            if (o.tipo === "site") setVerSite(o);
            if (o.tipo === "importacao") setImportar(o);
          }}
        />
      )}
      {verSite && (
        <SiteModal
          origem={verSite}
          onFechar={() => setVerSite(null)}
          onMudou={(o) => { setVerSite(o); onMudou(o); }}
        />
      )}
      {importar && (
        <ImportarModal
          origem={importar}
          onFechar={() => setImportar(null)}
          onImportou={() => { setImportar(null); onImportou(); }}
        />
      )}
    </div>
  );
}

function NovaOrigemModal({ onFechar, onCriada }: { onFechar: () => void; onCriada: (o: OrigemLead) => void }) {
  const [tipo, setTipo] = useState<TipoOrigem>("formulario");
  const [nome, setNome] = useState("");
  const [formulario, setFormulario] = useState("");
  const [formularios, setFormularios] = useState<FormularioDB[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    listarFormularios().then(setFormularios).catch(() => setFormularios([]));
  }, []);

  const salvar = async () => {
    setErro(null);
    if (nome.trim().length < 2) return setErro("Dê um nome para a origem.");
    if (tipo === "formulario" && !formulario) return setErro("Escolha o formulário.");
    setSalvando(true);
    try {
      onCriada(await criarOrigem({ nome, tipo, formulario_id: tipo === "formulario" ? formulario : null }));
    } catch (e) {
      setErro(mensagemErroLead(e));
      setSalvando(false);
    }
  };

  return (
    <Modal isOpen onClose={onFechar} title="Nova origem de leads" size="sm"
      footer={<><Button variant="secondary" onClick={onFechar}>Cancelar</Button><Button onClick={salvar} loading={salvando}>Criar origem</Button></>}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Tipo de origem">
          {(Object.keys(TIPOS_ORIGEM) as TipoOrigem[]).map((t) => {
            const Icone = ICONE[t];
            const on = tipo === t;
            return (
              <button key={t} type="button" role="radio" aria-checked={on} onClick={() => setTipo(t)}
                className={`flex items-start gap-3 text-left p-3 rounded-[10px] border transition-colors ${on ? "border-brand-bd bg-brand-subtle/50" : "border-rise-line-3 hover:bg-rise-hover"}`}>
                <Icone size={18} className={on ? "text-brand mt-0.5" : "text-rise-fg-3 mt-0.5"} />
                <span>
                  <span className="block text-rise-fg text-[14px] font-semibold">{TIPOS_ORIGEM[t].rotulo}</span>
                  <span className="block text-rise-fg-3 text-[12px]">{TIPOS_ORIGEM[t].descricao}</span>
                </span>
              </button>
            );
          })}
        </div>
        <Input label="Nome da origem" required maxLength={80} placeholder={tipo === "site" ? "Ex.: Waitlist Riser" : tipo === "importacao" ? "Ex.: Waitlist (planilha de dezembro)" : "Ex.: Formulário BATS"}
          value={nome} onChange={(e) => setNome(e.target.value)} />
        {tipo === "formulario" && (
          <Select label="Formulário" required value={formulario}
            onChange={(e) => { setFormulario(e.target.value); if (!nome) setNome(formularios.find((f) => f.id === e.target.value)?.titulo.slice(0, 80) ?? ""); }}
            helperText="Só as respostas que chegarem depois de ligar viram leads."
            options={[{ value: "", label: formularios.length ? "Escolha o formulário" : "Nenhum formulário disponível" },
              ...formularios.map((f) => ({ value: f.id, label: f.titulo }))]} />
        )}
        {erro && <Alert tone="error">{erro}</Alert>}
      </div>
    </Modal>
  );
}

function SiteModal({ origem, onFechar, onMudou }: { origem: OrigemLead; onFechar: () => void; onMudou: (o: OrigemLead) => void }) {
  const toast = useToast();
  const [copiado, setCopiado] = useState<string | null>(null);
  const [trocando, setTrocando] = useState(false);
  const codigo = exemploCodigoSite(ENDPOINT_SITE, origem.chave);

  const copiar = async (texto: string, qual: string) => {
    try { await navigator.clipboard.writeText(texto); setCopiado(qual); setTimeout(() => setCopiado(null), 2000); }
    catch { toast.error("Não foi possível copiar."); }
  };

  return (
    <Modal isOpen onClose={onFechar} title={`Ligar o site: ${origem.nome}`} size="md"
      description="Envie este endereço, a chave e o exemplo para quem cuida do site da Rise.">
      <div className="flex flex-col gap-4">
        {[{ rot: "Endereço", val: ENDPOINT_SITE, k: "url" }, { rot: "Chave secreta da origem", val: origem.chave, k: "chave" }].map((x) => (
          <div key={x.k} className="flex flex-col gap-1.5">
            <span className="text-rise-fg-2 text-[13px] font-medium">{x.rot}</span>
            <div className="flex gap-2">
              <input readOnly value={x.val} onFocus={(e) => e.target.select()} aria-label={x.rot}
                className="flex-1 min-w-0 h-10 bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 text-rise-fg text-[12px] font-data" />
              <Button variant="secondary" onClick={() => copiar(x.val, x.k)} aria-label={`Copiar ${x.rot}`}>
                {copiado === x.k ? <Check size={15} /> : <Copy size={15} />}
              </Button>
            </div>
          </div>
        ))}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-rise-fg-2 text-[13px] font-medium">Exemplo de código</span>
            <button type="button" className="text-brand text-[12px] font-semibold hover:underline" onClick={() => copiar(codigo, "codigo")}>
              {copiado === "codigo" ? "Copiado" : "Copiar"}
            </button>
          </div>
          <pre className="text-[12px] leading-relaxed font-data bg-rise-bg border border-rise-line-3 rounded-[10px] p-3 overflow-x-auto text-rise-fg-2">{codigo}</pre>
        </div>
        <Alert tone="info">
          Nome, e-mail e telefone são reconhecidos pelo nome do campo (ex.: "nome", "email", "telefone" ou "whatsapp"). Qualquer outro campo aparece em "Dados recebidos".
        </Alert>
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-rise-line">
          <span className="text-rise-fg-3 text-[12px]">Se a chave vazar, troque-a. O site precisará usar a nova.</span>
          <Button size="sm" variant="danger" loading={trocando} onClick={async () => {
            if (!window.confirm("Trocar a chave? O site deixa de enviar leads até ser atualizado com a nova chave.")) return;
            setTrocando(true);
            try { onMudou(await atualizarOrigem(origem.id, { chave: gerarChave() })); toast.success("Chave trocada"); }
            catch (e) { toast.error(mensagemErroLead(e)); }
            finally { setTrocando(false); }
          }}>
            Trocar chave
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ImportarModal({ origem, onFechar, onImportou }: { origem: OrigemLead; onFechar: () => void; onImportou: () => void }) {
  const toast = useToast();
  const arquivo = useRef<HTMLInputElement>(null);
  const [linhas, setLinhas] = useState<Record<string, string>[]>([]);
  const [colunas, setColunas] = useState<string[]>([]);
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const ler = (f: File) => {
    setErro(null);
    setNomeArquivo(f.name);
    Papa.parse<Record<string, unknown>>(f, {
      header: true,
      skipEmptyLines: true,
      complete: (r) => {
        const l = linhasCsvParaDados(r.data);
        if (!l.length) return setErro("Não encontrei linhas com dados nesse arquivo.");
        if (l.length > 2000) return setErro(`O arquivo tem ${l.length} linhas. Importe no máximo 2.000 por vez.`);
        setLinhas(l);
        setColunas((r.meta.fields ?? []).filter(Boolean));
      },
      error: () => setErro("Não foi possível ler o arquivo. Use CSV com a primeira linha de títulos."),
    });
  };

  const temContato = colunas.some((c) => /nome|name|e-?mail|telefone|celular|whats|phone|fone/i.test(c));

  return (
    <Modal isOpen onClose={() => !enviando && onFechar()} title={`Importar para: ${origem.nome}`} size="md"
      footer={<>
        <Button variant="secondary" onClick={onFechar} disabled={enviando}>Cancelar</Button>
        <Button disabled={!linhas.length || !temContato} loading={enviando} onClick={async () => {
          setEnviando(true);
          try {
            const r = await importarLeads(origem.id, linhas);
            toast.success(`${r.importados} leads importados${r.ignorados ? ` · ${r.ignorados} ignorados (sem contato ou e-mail repetido)` : ""}`);
            onImportou();
          } catch (e) { setErro(mensagemErroLead(e)); setEnviando(false); }
        }}>
          Importar {linhas.length || ""} {linhas.length === 1 ? "lead" : "leads"}
        </Button>
      </>}>
      <div className="flex flex-col gap-4">
        <p className="text-rise-fg-2 text-[13px]">
          Arquivo CSV com a primeira linha de títulos. As colunas de nome, e-mail e telefone são reconhecidas pelo título; as demais viram "dados recebidos". E-mails que já existem nesta origem são ignorados.
        </p>
        <input ref={arquivo} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) ler(f); }} />
        <Button variant="secondary" onClick={() => arquivo.current?.click()}>
          <Upload size={15} /> {nomeArquivo || "Escolher arquivo CSV"}
        </Button>
        {linhas.length > 0 && (
          <div className="rounded-[10px] border border-rise-line p-3 text-[13px]">
            <p className="text-rise-fg"><span className="num font-semibold">{linhas.length}</span> linhas · <span className="num">{colunas.length}</span> colunas</p>
            <p className="text-rise-fg-3 text-[12px] mt-1 break-words">{colunas.join(" · ")}</p>
          </div>
        )}
        {linhas.length > 0 && !temContato && (
          <Alert tone="warning">Nenhuma coluna parece ser nome, e-mail ou telefone. Renomeie os títulos e tente de novo.</Alert>
        )}
        {erro && <Alert tone="error">{erro}</Alert>}
      </div>
    </Modal>
  );
}
