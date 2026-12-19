import { iniciais } from "../../../lib/iniciais";

const TAMANHOS = { sm: "w-8 h-8 text-[11px]", md: "w-10 h-10 text-[13px]", lg: "w-12 h-12 text-[15px]" };

/** Avatar do Design System Rise: círculo neutro com as duas iniciais do nome. */
export function AvatarIniciais({ nome, tamanho = "md", className = "" }: { nome?: string | null; tamanho?: keyof typeof TAMANHOS; className?: string }) {
  return (
    <span
      className={`${TAMANHOS[tamanho]} rounded-full bg-rise-subtle text-rise-fg font-semibold tracking-[0.02em] flex items-center justify-center flex-shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      {iniciais(nome)}
    </span>
  );
}
