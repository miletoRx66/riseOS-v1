import { createContext, useContext, useEffect, useState, ReactNode } from "react";

// A página informa o nome do item aberto (tarefa, OKR...) para a barra superior.
const Ctx = createContext<{ titulo: string | null; setTitulo: (t: string | null) => void }>({
  titulo: null,
  setTitulo: () => {},
});

export function TituloPaginaProvider({ children }: { children: ReactNode }) {
  const [titulo, setTitulo] = useState<string | null>(null);
  return <Ctx.Provider value={{ titulo, setTitulo }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTituloPaginaAtual() {
  return useContext(Ctx).titulo;
}

/** Chame na página de detalhe: useTituloPagina(tarefa?.titulo) */
// eslint-disable-next-line react-refresh/only-export-components
export function useTituloPagina(titulo: string | null | undefined) {
  const { setTitulo } = useContext(Ctx);
  useEffect(() => {
    setTitulo(titulo ?? null);
    return () => setTitulo(null);
  }, [titulo, setTitulo]);
}
