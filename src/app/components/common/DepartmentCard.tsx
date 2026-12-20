import { tint } from "../../../lib/cor";
import { Link } from "react-router";
import { Megaphone, Settings, TrendingUp, Package, Users, CheckSquare, FileText, DollarSign, Briefcase, Lightbulb, HeadphonesIcon, Lock } from "lucide-react";

interface DepartmentCardProps {
  id: string;
  nome: string;
  cor: string;
  icon: string;
  membros: number;
  tarefasAbertas: number;
  documentos: number;
  locked?: boolean;
  isOwn?: boolean;
}

// Suporta kebab-case (novos) e PascalCase (departamentos existentes no banco)
const iconMap: Record<string, React.ElementType> = {
  megaphone: Megaphone,
  Megaphone: Megaphone,
  settings: Settings,
  Settings: Settings,
  "trending-up": TrendingUp,
  TrendingUp: TrendingUp,
  package: Package,
  Package: Package,
  "dollar-sign": DollarSign,
  DollarSign: DollarSign,
  briefcase: Briefcase,
  Briefcase: Briefcase,
  lightbulb: Lightbulb,
  Lightbulb: Lightbulb,
  headphones: HeadphonesIcon,
  HeadphonesIcon: HeadphonesIcon,
  users: Users,
  Users: Users,
};

export function DepartmentCard({ id, nome, cor, icon, membros, tarefasAbertas, documentos, locked = false, isOwn = false }: DepartmentCardProps) {
  const Icon = iconMap[icon as keyof typeof iconMap] || Settings;
  const destino = `/departamentos/${id}`;

  const inner = (
    <>
      <div className="flex items-start justify-between mb-4">
        <div
          className="size-10 rounded-[10px] flex items-center justify-center"
          style={{ backgroundColor: locked ? "var(--rise-raised)" : tint(cor, 0.14) }}
        >
          {locked
            ? <Lock size={20} className="text-rise-fg-4" />
            : <Icon size={20} style={{ color: cor }} />
          }
        </div>
        <div className="flex items-center gap-2">
          {isOwn && (
            <span className="inline-flex items-center h-5 px-1.5 rounded-[5px] border bg-brand-subtle border-brand-bd text-brand text-[11px] font-semibold">
              Meu dept
            </span>
          )}
          <div className="flex items-center gap-1.5 text-rise-fg-3" title="Membros">
            <Users size={14} />
            <span className="num font-medium text-[13px]">{membros}</span>
          </div>
        </div>
      </div>

      <h3 className={`font-semibold text-[15px] leading-5 mb-3 ${locked ? "text-rise-fg-4" : "text-rise-fg"}`}>
        {nome}
      </h3>

      <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${locked ? "text-rise-fg-4" : "text-rise-fg-3"}`}>
        <div className="flex items-center gap-1.5">
          <CheckSquare size={14} />
          <span className="font-normal text-[13px]">{tarefasAbertas} tarefas</span>
        </div>
        <div className="flex items-center gap-1.5">
          <FileText size={14} />
          <span className="font-normal text-[13px]">{documentos} docs</span>
        </div>
      </div>

      {locked && (
        <p className="text-rise-fg-3 text-[12px] mt-3">Acesso restrito</p>
      )}
    </>
  );

  if (locked) {
    return (
      <div className="w-full bg-rise-bg border border-dashed border-rise-line-3 rounded-[14px] p-5 cursor-not-allowed opacity-70">
        {inner}
      </div>
    );
  }

  return (
    <Link
      to={destino}
      className={`w-full block bg-rise-surface border rounded-[14px] p-5 hover:border-rise-line-3 hover:bg-rise-hover transition-colors group ${
        isOwn ? "border-brand-bd" : "border-rise-line-2"
      }`}
    >
      {inner}
    </Link>
  );
}
