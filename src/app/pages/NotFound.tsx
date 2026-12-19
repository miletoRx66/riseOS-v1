import { Link } from "react-router";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg flex items-center justify-center p-8">
      <div className="text-center">
        <h1 className="font-bold text-rise-fg text-[72px] mb-4">
          404
        </h1>
        <p className="font-normal text-rise-fg-2 text-[20px] mb-8">
          Página não encontrada
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 bg-inverse text-on-inverse px-6 py-3 rounded-lg font-semibold text-[14px] hover:bg-inverse-hover transition-colors"
        >
          <Home size={20} />
          Voltar para Dashboard
        </Link>
      </div>
    </div>
  );
}
