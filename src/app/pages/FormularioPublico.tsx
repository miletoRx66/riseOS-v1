import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { CheckCircle2, Loader2 } from "lucide-react";
import { CamposResposta } from "../components/formularios/CamposResposta";
import { Alert } from "../components/common/Alert";
import { Input } from "../components/common/FormFields";
import { abrirFormularioPublico, enviarRespostaPublica, type FormularioPublico as Frm } from "../../lib/services/formularios";
import { validarRespostas, type Respostas } from "../../lib/formularios";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Formulário respondido por quem não tem conta (link público). */
export default function FormularioPublico() {
  const { codigo = "" } = useParams();
  const [frm, setFrm] = useState<Frm | null>(null);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [valores, setValores] = useState<Respostas>({});
  const [erros, setErros] = useState<Record<string, string>>({});
  const [ident, setIdent] = useState({ nome: "", email: "", website: "" });
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  useEffect(() => {
    abrirFormularioPublico(codigo)
      .then((f) => {
        setFrm(f);
        document.title = `${f.titulo} · Rise`;
      })
      .catch((e) => setErroCarga((e as Error).message));
  }, [codigo]);

  const enviar = async () => {
    if (!frm) return;
    const e = validarRespostas(frm.campos, valores);
    if (frm.pedir_identificacao) {
      if (ident.nome.trim().length < 2) e.__nome = "Informe seu nome";
      if (!EMAIL.test(ident.email.trim())) e.__email = "Informe um e-mail válido";
    } else if (ident.email.trim() && !EMAIL.test(ident.email.trim())) {
      e.__email = "E-mail inválido";
    }
    setErros(e);
    if (Object.keys(e).length) {
      const primeiro = Object.keys(e)[0];
      document.getElementById(primeiro.startsWith("__") ? `pub-${primeiro.slice(2)}` : `campo-${primeiro}`)?.focus();
      return;
    }
    setEnviando(true);
    setErroEnvio(null);
    try {
      await enviarRespostaPublica({ codigo, respostas: valores, ...ident });
      setEnviado(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setErroEnvio((err as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-rise-bg flex justify-center px-4 py-8 sm:py-14">
      <div className="w-full max-w-[680px] flex flex-col gap-6">
        <div className="flex items-center gap-2.5">
          <span className="size-7 rounded-[7px] bg-inverse text-on-inverse grid place-items-center font-bold text-[14px]">R</span>
          <span className="text-rise-fg font-semibold text-[15px]">Rise Finance</span>
        </div>

        {!frm && !erroCarga && (
          <div className="flex justify-center py-20">
            <Loader2 size={24} className="text-brand animate-spin" aria-label="Carregando" />
          </div>
        )}

        {erroCarga && (
          <Alert tone="error" title="Não foi possível abrir o formulário">
            {erroCarga}
          </Alert>
        )}

        {frm && enviado && (
          <div className="bg-rise-surface border border-rise-line-2 rounded-[16px] p-8 flex flex-col items-center text-center gap-3">
            <CheckCircle2 size={40} className="text-pos" />
            <h1 className="m-0 text-rise-fg text-[22px] font-medium">Resposta enviada</h1>
            <p className="text-rise-fg-2 text-[14px]">Obrigado! {frm.area ? `A equipe de ${frm.area} recebeu suas respostas.` : "Recebemos suas respostas."}</p>
          </div>
        )}

        {frm && !enviado && (
          <form
            noValidate
            onSubmit={(e) => { e.preventDefault(); enviar(); }}
            className="bg-rise-surface border border-rise-line-2 rounded-[16px] p-5 sm:p-8 flex flex-col gap-7"
          >
            <header className="flex flex-col gap-2">
              {frm.area && <span className="text-rise-fg-3 text-[12px] font-semibold uppercase tracking-[0.08em]">{frm.area}</span>}
              <h1 className="m-0 text-rise-fg text-[24px] sm:text-[28px] leading-tight font-medium tracking-[-0.02em]">{frm.titulo}</h1>
              {frm.descricao && <p className="text-rise-fg-2 text-[14px] whitespace-pre-wrap">{frm.descricao}</p>}
              <p className="text-rise-fg-3 text-[12px]"><span className="text-neg">*</span> obrigatória</p>
            </header>

            {frm.pedir_identificacao && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-rise-line">
                <Input id="pub-nome" label="Seu nome" required autoComplete="name" maxLength={120}
                  value={ident.nome} onChange={(e) => setIdent((x) => ({ ...x, nome: e.target.value }))} error={erros.__nome} />
                <Input id="pub-email" label="Seu e-mail" required type="email" autoComplete="email" maxLength={200}
                  value={ident.email} onChange={(e) => setIdent((x) => ({ ...x, email: e.target.value }))} error={erros.__email} />
              </div>
            )}

            {/* Campo-armadilha para robôs: invisível para pessoas */}
            <div aria-hidden className="absolute -left-[9999px] w-px h-px overflow-hidden">
              <label>
                Site
                <input tabIndex={-1} autoComplete="off" value={ident.website} onChange={(e) => setIdent((x) => ({ ...x, website: e.target.value }))} />
              </label>
            </div>

            <CamposResposta
              campos={frm.campos}
              valores={valores}
              erros={erros}
              desabilitado={enviando}
              onChange={(cid, v) => {
                setValores((x) => ({ ...x, [cid]: v }));
                if (erros[cid]) setErros((x) => { const y = { ...x }; delete y[cid]; return y; });
              }}
            />

            {erroEnvio && <Alert tone="error">{erroEnvio}</Alert>}

            <button
              type="submit"
              disabled={enviando}
              className="h-12 w-full sm:w-auto sm:self-end sm:px-8 inline-flex items-center justify-center gap-2 rounded-[10px] bg-inverse text-on-inverse hover:bg-inverse-hover font-semibold text-[15px] transition-colors disabled:opacity-50"
            >
              {enviando && <Loader2 size={16} className="animate-spin" />}
              {enviando ? "Enviando…" : "Enviar respostas"}
            </button>
          </form>
        )}

        <p className="text-rise-fg-3 text-[12px] text-center">Formulário enviado pelo RiseOS · Rise Finance</p>
      </div>
    </div>
  );
}
