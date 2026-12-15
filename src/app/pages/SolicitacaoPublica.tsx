import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router";
import { AlertCircle, CheckCircle2, FileText, ImageIcon, Loader2, Paperclip, Send, X } from "lucide-react";
import { buscarLinkPublico, enviarSolicitacao } from "../../lib/services/ticketsPublicos";
import {
  MAX_ARQUIVOS,
  MIME_ACEITOS,
  TIPOS_SOLICITACAO,
  URGENCIAS,
  validarArquivo,
  validarSolicitacao,
  type TipoSolicitacao,
  type Urgencia,
} from "../../lib/solicitacaoPublica";

const FORM_VAZIO = {
  nome: "",
  email: "",
  tipo: "bug" as TipoSolicitacao,
  urgencia: "media" as Urgencia,
  titulo: "",
  descricao: "",
  website: "", // honeypot: fica escondido; só robôs preenchem
};

function Logo() {
  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="w-10 h-10 bg-gradient-to-br from-[#14E9BC] to-[#28d939] rounded-xl flex items-center justify-center">
        <span className="font-bold text-[#000] text-[20px]">R</span>
      </div>
      <span className="font-bold text-rise-fg text-[20px]">Rise Finance · Suporte</span>
    </div>
  );
}

/**
 * Formulário público (sem login) para registrar erros e pedidos.
 * Aberto pelo link /solicitacao/:codigo que um administrador gera em Tickets.
 */
export default function SolicitacaoPublica() {
  const { codigo = "" } = useParams();
  const [link, setLink] = useState<{ nome: string } | null>(null);
  const [estado, setEstado] = useState<"carregando" | "invalido" | "form" | "enviado">("carregando");
  const [form, setForm] = useState({ ...FORM_VAZIO });
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroEnvio, setErroEnvio] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [protocolo, setProtocolo] = useState("");
  const inputArquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = "Solicitação de suporte · Rise Finance";
    buscarLinkPublico(codigo)
      .then((l) => { setLink(l); setEstado("form"); })
      .catch(() => setEstado("invalido"));
  }, [codigo]);

  function adicionarArquivos(lista: FileList | null) {
    if (!lista) return;
    const novos: File[] = [];
    const problemas: string[] = [];
    for (const a of Array.from(lista)) {
      const erro = validarArquivo(a);
      if (erro) problemas.push(erro);
      else novos.push(a);
    }
    const todos = [...arquivos, ...novos];
    if (todos.length > MAX_ARQUIVOS) problemas.push(`Envie no máximo ${MAX_ARQUIVOS} arquivos`);
    setArquivos(todos.slice(0, MAX_ARQUIVOS));
    setErros((e) => {
      const { arquivos: _, ...resto } = e;
      return problemas.length ? { ...resto, arquivos: problemas.join(" · ") } : resto;
    });
    if (inputArquivo.current) inputArquivo.current.value = "";
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    const v = validarSolicitacao(form);
    setErros(v);
    setErroEnvio("");
    if (Object.keys(v).length) return;

    const dados = new FormData();
    dados.append("codigo", codigo);
    for (const [k, valor] of Object.entries(form)) dados.append(k, valor.trim());
    for (const a of arquivos) dados.append("arquivos", a, a.name);

    setEnviando(true);
    try {
      const r = await enviarSolicitacao(dados);
      setProtocolo(r.protocolo);
      setEstado("enviado");
    } catch (err) {
      setErroEnvio((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  function novaSolicitacao() {
    setForm((f) => ({ ...FORM_VAZIO, nome: f.nome, email: f.email }));
    setArquivos([]);
    setErros({});
    setProtocolo("");
    setEstado("form");
  }

  const campo = "w-full bg-rise-bg border rounded-lg px-4 py-3 text-rise-fg text-[14px] focus:border-[#14E9BC] focus:outline-none";
  const borda = (k: string) => (erros[k] ? "border-[#ec5d5e]" : "border-rise-line");
  const Erro = ({ k }: { k: string }) => (erros[k] ? <p className="text-[#ec5d5e] text-[12px] mt-1">{erros[k]}</p> : null);

  return (
    <div className="min-h-screen bg-rise-bg flex justify-center p-4 sm:py-12">
      <div className="w-full max-w-[620px]">
        <div className="bg-rise-surface border border-rise-line rounded-2xl p-6 sm:p-8">
          <Logo />

          {estado === "carregando" && (
            <div className="flex justify-center py-16">
              <Loader2 size={24} className="text-[#14E9BC] animate-spin" />
            </div>
          )}

          {estado === "invalido" && (
            <div className="text-center py-8">
              <AlertCircle size={40} className="text-[#ec5d5e] mx-auto mb-3" />
              <h1 className="text-rise-fg text-[20px] font-bold mb-2">Link inválido ou desativado</h1>
              <p className="text-rise-fg-2 text-[14px]">Peça um novo link à equipe da Rise Finance.</p>
            </div>
          )}

          {estado === "enviado" && (
            <div className="text-center py-6">
              <CheckCircle2 size={44} className="text-[#28d939] mx-auto mb-3" />
              <h1 className="text-rise-fg text-[22px] font-bold mb-2">Solicitação recebida</h1>
              <p className="text-rise-fg-2 text-[14px] mb-5">
                A equipe foi avisada e vai analisar. Guarde o protocolo para acompanhar:
              </p>
              <p className="inline-block font-mono text-[22px] font-bold tracking-wider text-[#14E9BC] bg-[#14E9BC]/10 rounded-lg px-5 py-2 mb-6">
                {protocolo}
              </p>
              <div>
                <button onClick={novaSolicitacao}
                  className="text-[14px] text-rise-fg-2 hover:text-[#14E9BC] underline underline-offset-4 transition-colors">
                  Enviar outra solicitação
                </button>
              </div>
            </div>
          )}

          {estado === "form" && link && (
            <form onSubmit={enviar} noValidate>
              <h1 className="text-rise-fg text-[22px] font-bold mb-1">Reportar um erro ou fazer um pedido</h1>
              <p className="text-rise-fg-2 text-[14px] mb-6">
                Canal: <span className="text-rise-fg font-semibold">{link.nome}</span>. Não é preciso ter conta no RiseOS.
              </p>

              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="nome" className="block text-rise-fg text-[13px] font-semibold mb-1.5">Seu nome *</label>
                    <input id="nome" autoComplete="name" value={form.nome}
                      onChange={(e) => setForm({ ...form, nome: e.target.value })} className={`${campo} ${borda("nome")}`} />
                    <Erro k="nome" />
                  </div>
                  <div>
                    <label htmlFor="email" className="block text-rise-fg text-[13px] font-semibold mb-1.5">Seu e-mail *</label>
                    <input id="email" type="email" autoComplete="email" value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })} className={`${campo} ${borda("email")}`} />
                    <Erro k="email" />
                  </div>
                </div>

                <fieldset>
                  <legend className="block text-rise-fg text-[13px] font-semibold mb-1.5">O que você quer registrar?</legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(Object.entries(TIPOS_SOLICITACAO) as [TipoSolicitacao, { label: string; ajuda: string }][]).map(([v, c]) => (
                      <label key={v} className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                        form.tipo === v ? "border-[#14E9BC] bg-[#14E9BC]/5" : "border-rise-line hover:border-rise-fg-4"}`}>
                        <input type="radio" name="tipo" checked={form.tipo === v}
                          onChange={() => setForm({ ...form, tipo: v })} className="mt-1 accent-[#14E9BC]" />
                        <span>
                          <span className="block text-rise-fg text-[14px] font-semibold">{c.label}</span>
                          <span className="block text-rise-fg-3 text-[12px]">{c.ajuda}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="titulo" className="block text-rise-fg text-[13px] font-semibold mb-1.5">Resumo *</label>
                  <input id="titulo" maxLength={200} value={form.titulo} placeholder="Ex.: Erro ao gerar boleto no portal"
                    onChange={(e) => setForm({ ...form, titulo: e.target.value })} className={`${campo} ${borda("titulo")}`} />
                  <Erro k="titulo" />
                </div>

                <div>
                  <label htmlFor="descricao" className="block text-rise-fg text-[13px] font-semibold mb-1.5">O que aconteceu? *</label>
                  <textarea id="descricao" rows={6} maxLength={5000} value={form.descricao}
                    placeholder={"Onde estava (tela ou sistema), o que fez, o que esperava e o que apareceu.\nSe houver mensagem de erro, copie aqui."}
                    onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                    className={`${campo} ${borda("descricao")} resize-y`} />
                  <Erro k="descricao" />
                </div>

                <fieldset>
                  <legend className="block text-rise-fg text-[13px] font-semibold mb-1.5">Quanto isso afeta seu trabalho?</legend>
                  <div className="flex flex-wrap gap-2">
                    {(Object.entries(URGENCIAS) as [Urgencia, { label: string }][]).map(([v, c]) => (
                      <label key={v} className={`px-3.5 py-2 rounded-lg border text-[13px] cursor-pointer transition-colors ${
                        form.urgencia === v ? "border-[#14E9BC] bg-[#14E9BC]/5 text-rise-fg font-semibold" : "border-rise-line text-rise-fg-2 hover:border-rise-fg-4"}`}>
                        <input type="radio" name="urgencia" className="sr-only" checked={form.urgencia === v}
                          onChange={() => setForm({ ...form, urgencia: v })} />
                        {c.label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <span className="block text-rise-fg text-[13px] font-semibold mb-1.5">Prints ou arquivos (opcional)</span>
                  {arquivos.length > 0 && (
                    <ul className="space-y-1.5 mb-2">
                      {arquivos.map((a, i) => (
                        <li key={`${a.name}-${i}`} className="flex items-center justify-between gap-2 bg-rise-bg border border-rise-line rounded-lg px-3 py-2 text-[13px]">
                          <span className="flex items-center gap-2 min-w-0 text-rise-fg-2">
                            {a.type === "application/pdf" ? <FileText size={14} /> : <ImageIcon size={14} />}
                            <span className="truncate">{a.name}</span>
                          </span>
                          <button type="button" onClick={() => setArquivos(arquivos.filter((_, j) => j !== i))}
                            aria-label={`Remover ${a.name}`} className="text-rise-fg-3 hover:text-[#ec5d5e]">
                            <X size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {arquivos.length < MAX_ARQUIVOS && (
                    <button type="button" onClick={() => inputArquivo.current?.click()}
                      className="w-full border border-dashed border-rise-line-3 rounded-lg py-3 text-[13px] text-rise-fg-3 hover:text-[#14E9BC] hover:border-[#14E9BC]/50 transition-colors flex items-center justify-center gap-2">
                      <Paperclip size={14} /> Anexar print ou PDF (até {MAX_ARQUIVOS}, 5 MB cada)
                    </button>
                  )}
                  <input ref={inputArquivo} type="file" multiple accept={MIME_ACEITOS.join(",")} className="hidden"
                    onChange={(e) => adicionarArquivos(e.target.files)} />
                  <Erro k="arquivos" />
                </div>

                {/* Honeypot: invisível para pessoas */}
                <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                  <label htmlFor="website">Website</label>
                  <input id="website" tabIndex={-1} autoComplete="off" value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })} />
                </div>

                {erroEnvio && (
                  <div className="bg-[#ec5d5e]/10 border border-[#ec5d5e]/40 rounded-lg p-3 flex items-start gap-2">
                    <AlertCircle size={16} className="text-[#ec5d5e] flex-shrink-0 mt-0.5" />
                    <p className="text-[#ec5d5e] text-[13px]">{erroEnvio}</p>
                  </div>
                )}

                <button type="submit" disabled={enviando}
                  className="w-full bg-gradient-to-r from-[#14E9BC] to-[#28d939] text-[#000] py-3 rounded-lg font-semibold text-[15px] hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2">
                  {enviando ? <><Loader2 size={16} className="animate-spin" /> Enviando...</> : <><Send size={16} /> Enviar solicitação</>}
                </button>
              </div>
            </form>
          )}
        </div>
        <p className="text-center text-rise-fg-4 text-[12px] mt-4">Rise Finance · RiseOS</p>
      </div>
    </div>
  );
}
