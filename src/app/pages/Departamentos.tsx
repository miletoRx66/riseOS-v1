import { useState, useEffect, FormEvent } from "react";
import { DepartmentCard } from "../components/common/DepartmentCard";
import { getDepartamentosComStats, criarDepartamento, atualizarDepartamento, type DepartamentoComStats } from "../../lib/services/departamentos";
import { Plus, X, Megaphone, Settings, TrendingUp, Package, Users, Briefcase, Lightbulb, HeadphonesIcon, DollarSign, Pencil } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Pagina, CabecalhoPagina, Kpis, Kpi } from "../components/common/Pagina";
import { EmptyState } from "../components/common/EmptyState";
import { Skeleton } from "../components/common/Loading";
import { botaoPrimarioCls } from "../components/common/estilos";

export default function Departamentos() {
  const { usuario, podeEditar } = useAuth();
  const [departamentos, setDepartamentos] = useState<DepartamentoComStats[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  useEffect(() => {
    getDepartamentosComStats()
      .then(setDepartamentos)
      .catch(console.error)
      .finally(() => setCarregando(false));
  }, []);
  const [formData, setFormData] = useState({
    nome: "",
    cor: "#4ACEAD",
    icon: "briefcase",
    membros: 0,
    descricao: "",
    leitura_aberta: false,
  });

  const availableIcons = [
    { id: "megaphone", name: "Megaphone", component: Megaphone },
    { id: "settings", name: "Settings", component: Settings },
    { id: "trending-up", name: "Trending Up", component: TrendingUp },
    { id: "package", name: "Package", component: Package },
    { id: "briefcase", name: "Briefcase", component: Briefcase },
    { id: "users", name: "Users", component: Users },
    { id: "lightbulb", name: "Lightbulb", component: Lightbulb },
    { id: "headphones", name: "Headphones", component: HeadphonesIcon },
    { id: "dollar-sign", name: "Dollar Sign", component: DollarSign },
  ];

  const availableColors = [
    "#4ACEAD", // Teal
    "#4ADE80", // Verde
    "#7C9CFF", // Azul
    "#E4739A", // Rosa
    "#F5A524", // Laranja
    "#F87171", // Vermelho
    "#8b5cf6", // Roxo
    "#06b6d4", // Cyan
  ];

  const handleAbrirEdicao = (dept: DepartamentoComStats) => {
    setEditandoId(dept.id);
    setFormData({ nome: dept.nome, cor: dept.cor, icon: dept.icon, membros: dept.membros, descricao: "", leitura_aberta: !!dept.leitura_aberta });
    setErroForm(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErroForm(null);
    try {
      if (editandoId) {
        const atualizado = await atualizarDepartamento(editandoId, { nome: formData.nome, cor: formData.cor, icon: formData.icon, leitura_aberta: formData.leitura_aberta });
        setDepartamentos((prev) => prev.map((d) => d.id === editandoId ? { ...d, ...atualizado } : d));
      } else {
        const novo = await criarDepartamento({ nome: formData.nome, cor: formData.cor, icon: formData.icon });
        setDepartamentos((prev) => [...prev, { ...novo, membros: 0, tarefasAbertas: 0, documentos: 0 }]);
      }
      setIsModalOpen(false);
      setEditandoId(null);
      setFormData({ nome: "", cor: "#4ACEAD", icon: "briefcase", membros: 0, descricao: "", leitura_aberta: false });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro desconhecido";
      setErroForm(`Falha ao ${editandoId ? "atualizar" : "criar"} departamento: ${msg}`);
      console.error("Erro ao salvar departamento:", err);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Departamentos"
        descricao="Espaços de trabalho de cada departamento"
        acoes={
          usuario?.isAdmin && (
            <button type="button" onClick={() => setIsModalOpen(true)} className={botaoPrimarioCls}>
              <Plus size={16} /> Novo departamento
            </button>
          )
        }
      />

      <Kpis>
        <Kpi rotulo="Departamentos" valor={departamentos.length} carregando={carregando} />
        <Kpi rotulo="Membros" valor={departamentos.reduce((acc, d) => acc + d.membros, 0)} carregando={carregando} />
        <Kpi rotulo="Tarefas abertas" valor={departamentos.reduce((acc, d) => acc + d.tarefasAbertas, 0)} carregando={carregando} />
        <Kpi rotulo="Documentos" valor={departamentos.reduce((acc, d) => acc + d.documentos, 0)} carregando={carregando} />
      </Kpis>

        {/* Departments Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {carregando ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[148px] rounded-[14px]" />
            ))
          ) : departamentos.length === 0 ? (
            <div className="col-span-full">
              <EmptyState icon={<Users size={20} />} title="Nenhum departamento encontrado" />
            </div>
          ) : departamentos.map((dept) => {
            const temAcesso = usuario?.isAdmin || podeEditar(dept.id) || !!dept.leitura_aberta;
            const isOwn = dept.id === usuario?.departamento;
            return (
              <div key={dept.id} className="relative group/card">
                <DepartmentCard
                  {...dept}
                  locked={!temAcesso}
                  isOwn={isOwn}
                />
                {usuario?.isAdmin && (
                  <button
                    onClick={() => handleAbrirEdicao(dept)}
                    className="absolute top-3 right-3 size-8 bg-rise-raised border border-rise-line-3 rounded-[8px] flex items-center justify-center text-rise-fg-2 hover:text-rise-fg transition-colors opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
                    title="Editar departamento"
                    aria-label={`Editar ${dept.nome}`}
                  >
                    <Pencil size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>


      {/* Modal - Novo Departamento */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 max-w-[600px] overflow-y-auto w-full max-h-[92vh] sm:max-h-[88vh] rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-rise-line">
              <h2 className="font-semibold text-rise-fg text-[17px] leading-snug">
                {editandoId ? "Editar Departamento" : "Novo Departamento"}
              </h2>
              <button
                onClick={() => { setIsModalOpen(false); setEditandoId(null); setErroForm(null); }}
                className="text-rise-fg-2 hover:text-rise-fg transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="p-6">
              <div className="space-y-6">
                {/* Nome do Departamento */}
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Nome do Departamento *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    placeholder="Ex: Marketing, Vendas, TI..."
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  />
                </div>

                {/* Cor do Departamento */}
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-3">
                    Cor do Departamento *
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                    {availableColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setFormData({ ...formData, cor: color })}
                        className={`w-10 h-10 rounded-lg transition-colors ${
                          formData.cor === color
                            ? "ring-2 ring-rise-fg ring-offset-2 ring-offset-rise-surface"
                            : "hover:scale-110"
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                {/* Ícone do Departamento */}
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-3">
                    Ícone do Departamento *
                  </label>
                  <div className="grid grid-cols-4 gap-3">
                    {availableIcons.map((icon) => {
                      const IconComponent = icon.component;
                      return (
                        <button
                          key={icon.id}
                          type="button"
                          onClick={() => setFormData({ ...formData, icon: icon.id })}
                          className={`flex flex-col items-center gap-2 p-3 rounded-lg border transition-colors ${
                            formData.icon === icon.id
                              ? "border-brand bg-brand/10"
                              : "border-rise-line hover:border-rise-line-3 bg-rise-raised"
                          }`}
                        >
                          <IconComponent
                            size={24}
                            style={{ color: formData.icon === icon.id ? formData.cor : "var(--rise-fg-2)" }}
                          />
                          <span className="font-normal text-rise-fg-2 text-[10px]">
                            {icon.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Leitura aberta (só na edição) */}
                {editandoId && (
                  <label className="flex items-start gap-3 rounded-[10px] border border-rise-line-3 p-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.leitura_aberta}
                      onChange={(e) => setFormData({ ...formData, leitura_aberta: e.target.checked })}
                      className="mt-0.5 size-4 accent-[var(--rise-brand)]"
                    />
                    <span>
                      <span className="block font-medium text-rise-fg text-[14px]">Aberto para toda a empresa (leitura)</span>
                      <span className="block text-rise-fg-3 text-[12px] mt-0.5">
                        Qualquer pessoa vê a página do departamento: tarefas da área, OKRs e documentos. Só a equipe e os admins editam. Tarefas pessoais continuam privadas.
                      </span>
                    </span>
                  </label>
                )}

                {/* Número de Membros */}
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Número de Membros Inicial
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.membros}
                    onChange={(e) => setFormData({ ...formData, membros: parseInt(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  />
                </div>

                {/* Descrição */}
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Descrição (opcional)
                  </label>
                  <textarea
                    value={formData.descricao}
                    onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                    placeholder="Descreva o propósito e responsabilidades deste departamento..."
                    rows={4}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 resize-none"
                  />
                </div>

                {/* Preview */}
                <div className="border-t border-rise-line pt-6">
                  <p className="font-medium text-rise-fg-2 text-[12px] mb-3">
                    PREVIEW
                  </p>
                  <div className="bg-rise-raised border border-rise-line rounded-lg p-4">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-12 h-12 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${formData.cor}20`, color: formData.cor }}
                      >
                        {(() => {
                          const SelectedIcon = availableIcons.find((i) => i.id === formData.icon)?.component || Briefcase;
                          return <SelectedIcon size={24} />;
                        })()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-rise-fg text-[16px]">
                          {formData.nome || "Nome do Departamento"}
                        </h3>
                        <p className="font-normal text-rise-fg-2 text-[13px]">
                          {formData.membros} membro{formData.membros !== 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="mt-8 pt-6 border-t border-rise-line">
                {erroForm && (
                  <p className="text-neg text-[13px] font-normal mb-4 p-3 bg-neg/10 border border-neg/30 rounded-lg">
                    {erroForm}
                  </p>
                )}
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => { setIsModalOpen(false); setEditandoId(null); setErroForm(null); }}
                    className="px-6 py-3 rounded-lg font-semibold text-[14px] text-rise-fg-2 hover:text-rise-fg hover:bg-rise-raised transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={salvando}
                    className="bg-inverse text-on-inverse h-10 px-4 rounded-[10px] font-semibold text-[14px] justify-center hover:bg-inverse-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {salvando ? (editandoId ? "Salvando..." : "Criando...") : (editandoId ? "Salvar Alterações" : "Criar Departamento")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </Pagina>
  );
}