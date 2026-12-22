import { useState, useEffect, FormEvent } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { getTarefaById, atualizarTarefa, type TarefaDB } from "../../lib/services/tarefas";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { getUsuarios, type UsuarioDB } from "../../lib/services/usuarios";
import { TarefaLink } from "../types";
import { Save, X, Plus, ExternalLink, Trash2 } from "lucide-react";
import { useToast } from "../context/ToastContext";

export default function EditarTarefa() {
  const toast = useToast();
  const { id } = useParams();
  const navigate = useNavigate();

  const [tarefa, setTarefa] = useState<TarefaDB | null>(null);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioDB[]>([]);

  const [formData, setFormData] = useState({
    titulo: "",
    descricao: "",
    departamento: "",
    status: "planejamento",
    prioridade: "media",
    responsavel_id: "",
    prazo: "",
    tags: "",
    progresso: 0,
    tipo: "outro",
    visibilidade: "departamento",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [links, setLinks] = useState<TarefaLink[]>([]);
  const [novoLink, setNovoLink] = useState({ titulo: "", url: "", tipo: "outro" as TarefaLink["tipo"] });

  useEffect(() => {
    getDepartamentos().then(setDepartamentos).catch(console.error);
    getUsuarios().then(setUsuarios).catch(console.error);
    if (id) {
      getTarefaById(id).then((t) => {
        if (t) {
          setTarefa(t);
          setFormData({
            titulo: t.titulo,
            descricao: t.descricao || "",
            departamento: t.departamento_id,
            status: t.status,
            prioridade: t.prioridade,
            responsavel_id: t.responsavel_id ?? "",
            prazo: t.prazo ?? "",
            tags: t.tags?.join(", ") || "",
            progresso: t.progresso || 0,
            tipo: t.tipo || "outro",
            visibilidade: t.visibilidade || "departamento",
          });
        }
      }).catch(console.error);
    }
  }, [id]);

  if (!tarefa) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
        <div className="max-w-[900px] mx-auto">
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-12 text-center">
            <p className="text-rise-fg-2 font-normal text-[16px] mb-6">
              Tarefa não encontrada
            </p>
            <Link
              to="/tarefas"
              className="text-brand hover:underline font-medium text-[14px]"
            >
              Voltar para Tarefas
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.titulo.trim()) {
      newErrors.titulo = "Título é obrigatório";
    }

    if (!formData.departamento) {
      newErrors.departamento = "Selecione um departamento";
    }

    if (!formData.responsavel_id) {
      newErrors.responsavel_id = "Responsável é obrigatório";
    }

    if (!formData.prazo) {
      newErrors.prazo = "Data de prazo é obrigatória";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm() || !id) return;
    try {
      await atualizarTarefa(id, {
        titulo: formData.titulo,
        descricao: formData.descricao || undefined,
        departamento_id: formData.departamento,
        status: formData.status,
        prioridade: formData.prioridade,
        responsavel_id: formData.responsavel_id || undefined,
        prazo: formData.prazo || undefined,
        tags: formData.tags ? formData.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
        tipo: formData.tipo,
        visibilidade: formData.visibilidade,
        progresso: Math.min(100, Math.max(0, Math.round(Number(formData.progresso) || 0))),
      });
      navigate(`/tarefas/${id}`);
    } catch (err) {
      console.error("Erro ao atualizar tarefa:", err);
      const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
      toast.error(/row-level security/i.test(msg) ? "Você não tem permissão para editar esta tarefa." : `Não foi possível salvar a tarefa. ${msg}`.trim());
    }
  };

  const handleAdicionarLink = () => {
    if (!novoLink.titulo.trim() || !novoLink.url.trim()) return;
    const url = novoLink.url.startsWith("http") ? novoLink.url : `https://${novoLink.url}`;
    setLinks((prev) => [...prev, { id: `link-${Date.now()}`, ...novoLink, url }]);
    setNovoLink({ titulo: "", url: "", tipo: "outro" });
  };

  const handleRemoverLink = (id: string) => {
    setLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const handleChange = (field: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Limpar erro do campo quando usuário começar a digitar
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-rise-bg px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16">
      <div className="max-w-[900px] mx-auto">
        {/* Header */}
        <div className="mb-6">

          <h1 className="font-data num font-semibold text-rise-fg text-[28px] tracking-[-0.02em] mb-2">
            Editar Tarefa
          </h1>
          <p className="text-rise-fg-2 text-[14px]">
            Atualize as informações da tarefa
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-8">
            <div className="space-y-6">
              {/* Título */}
              <div>
                <label className="block font-medium text-rise-fg text-[14px] mb-2">
                  Título da Tarefa *
                </label>
                <input
                  type="text"
                  value={formData.titulo}
                  onChange={(e) => handleChange("titulo", e.target.value)}
                  placeholder="Ex: Campanha de lançamento Q1"
                  className={`w-full bg-rise-raised border ${
                    errors.titulo ? "border-neg" : "border-rise-line"
                  } rounded-lg px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25`}
                />
                {errors.titulo && (
                  <p className="text-neg text-[12px] font-normal mt-1">
                    {errors.titulo}
                  </p>
                )}
              </div>

              {/* Descrição */}
              <div>
                <label className="block font-medium text-rise-fg text-[14px] mb-2">
                  Descrição
                </label>
                <textarea
                  value={formData.descricao}
                  onChange={(e) => handleChange("descricao", e.target.value)}
                  placeholder="Descreva os detalhes e objetivos da tarefa..."
                  rows={4}
                  className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 resize-none"
                />
              </div>

              {/* Departamento e Status */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Departamento *
                  </label>
                  <select
                    value={formData.departamento}
                    onChange={(e) => handleChange("departamento", e.target.value)}
                    className={`w-full bg-rise-raised border ${
                      errors.departamento ? "border-neg" : "border-rise-line"
                    } rounded-lg px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25`}
                  >
                    <option value="">Selecione um departamento</option>
                    {departamentos.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.nome}
                      </option>
                    ))}
                  </select>
                  {errors.departamento && (
                    <p className="text-neg text-[12px] font-normal mt-1">
                      {errors.departamento}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => handleChange("status", e.target.value)}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  >
                    <option value="planejamento">Planejamento</option>
                    <option value="em-andamento">Em Andamento</option>
                    <option value="concluido">Concluído</option>
                    <option value="pausado">Pausado</option>
                  </select>
                </div>
              </div>

              {/* Prioridade e Responsável */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Prioridade
                  </label>
                  <select
                    value={formData.prioridade}
                    onChange={(e) => handleChange("prioridade", e.target.value)}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Responsável *
                  </label>
                  <select
                    value={formData.responsavel_id}
                    onChange={(e) => handleChange("responsavel_id", e.target.value)}
                    className={`w-full bg-rise-raised border ${
                      errors.responsavel_id ? "border-neg" : "border-rise-line"
                    } rounded-lg px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25`}
                  >
                    <option value="">Selecione o responsável</option>
                    {usuarios.map((u) => (
                      <option key={u.id} value={u.id}>{u.nome}</option>
                    ))}
                  </select>
                  {errors.responsavel_id && (
                    <p className="text-neg text-[12px] font-normal mt-1">
                      {errors.responsavel_id}
                    </p>
                  )}
                </div>
              </div>

              {/* Prazo e Progresso */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Data de Prazo *
                  </label>
                  <input
                    type="date"
                    value={formData.prazo}
                    onChange={(e) => handleChange("prazo", e.target.value)}
                    className={`w-full bg-rise-raised border ${
                      errors.prazo ? "border-neg" : "border-rise-line"
                    } rounded-lg px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25`}
                  />
                  {errors.prazo && (
                    <p className="text-neg text-[12px] font-normal mt-1">
                      {errors.prazo}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Progresso ({formData.progresso}%)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={formData.progresso}
                    onChange={(e) => handleChange("progresso", parseInt(e.target.value))}
                    className="w-full h-2 bg-rise-raised rounded-lg appearance-none cursor-pointer accent-brand"
                  />
                  <div className="flex justify-between text-rise-fg-3 text-[12px] font-normal mt-1">
                    <span>0%</span>
                    <span>25%</span>
                    <span>50%</span>
                    <span>75%</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>

              {/* Tipo e Visibilidade */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Tipo
                  </label>
                  <select
                    value={formData.tipo}
                    onChange={(e) => handleChange("tipo", e.target.value)}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  >
                    <option value="backend">Backend</option>
                    <option value="frontend">Frontend</option>
                    <option value="infra">Infra</option>
                    <option value="design">Design</option>
                    <option value="marketing">Marketing</option>
                    <option value="comercial">Comercial</option>
                    <option value="ops">Operações</option>
                    <option value="pesquisa">Pesquisa</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-rise-fg text-[14px] mb-2">
                    Visibilidade
                  </label>
                  <select
                    value={formData.visibilidade}
                    onChange={(e) => handleChange("visibilidade", e.target.value)}
                    className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  >
                    <option value="publica">Pública</option>
                    <option value="departamento">Departamento</option>
                    <option value="pessoal">Pessoal</option>
                  </select>
                </div>
              </div>

              {/* Links */}
              <div>
                <label className="block font-medium text-rise-fg text-[14px] mb-2">
                  Links Externos
                </label>

                {links.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {links.map((link) => (
                      <div key={link.id} className="flex items-center gap-3 bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2">
                        <ExternalLink size={14} className="text-brand shrink-0" />
                        <span className="text-rise-fg text-[13px] font-normal flex-1 truncate">
                          {link.titulo}
                        </span>
                        <span className="text-rise-fg-3 text-[12px] font-normal truncate max-w-[180px]">
                          {link.url}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoverLink(link.id)}
                          className="text-rise-fg-3 hover:text-neg transition-colors shrink-0"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto_auto] gap-3">
                  <input
                    type="text"
                    value={novoLink.titulo}
                    onChange={(e) => setNovoLink((prev) => ({ ...prev, titulo: e.target.value }))}
                    placeholder="Título do link"
                    className="bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  />
                  <input
                    type="text"
                    value={novoLink.url}
                    onChange={(e) => setNovoLink((prev) => ({ ...prev, url: e.target.value }))}
                    placeholder="URL (ex: https://...)"
                    className="bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-2 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  />
                  <select
                    value={novoLink.tipo}
                    onChange={(e) => setNovoLink((prev) => ({ ...prev, tipo: e.target.value as TarefaLink["tipo"] }))}
                    className="bg-rise-bg border border-rise-line-3 rounded-[10px] px-3 py-2 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  >
                    <option value="figma">Figma</option>
                    <option value="drive">Drive</option>
                    <option value="notion">Notion</option>
                    <option value="github">GitHub</option>
                    <option value="jira">Jira</option>
                    <option value="outro">Outro</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAdicionarLink}
                    className="bg-rise-raised border border-rise-line text-brand px-4 py-2 rounded-lg hover:bg-rise-subtle transition-colors flex items-center gap-2 font-medium text-[14px] whitespace-nowrap"
                  >
                    <Plus size={16} />
                    Adicionar
                  </button>
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="block font-medium text-rise-fg text-[14px] mb-2">
                  Tags
                </label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => handleChange("tags", e.target.value)}
                  placeholder="Separe as tags com vírgulas (ex: campanha, marketing, Q1)"
                  className="w-full bg-rise-bg border border-rise-line-3 rounded-[10px] px-4 py-3 text-rise-fg font-normal text-[14px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
                <p className="text-rise-fg-3 text-[12px] font-normal mt-1">
                  Use vírgulas para separar múltiplas tags
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-4 mt-6">
            <button
              type="submit"
              className="bg-inverse text-on-inverse h-10 px-4 rounded-[10px] font-semibold text-[14px] justify-center flex items-center gap-2 hover:bg-inverse-hover transition-colors"
            >
              <Save size={20} />
              Salvar Alterações
            </button>
            <button
              type="button"
              onClick={() => navigate(`/tarefas/${id}`)}
              className="bg-rise-raised border border-rise-line text-rise-fg px-6 py-3 rounded-lg font-medium text-[14px] flex items-center gap-2 hover:bg-rise-subtle transition-colors"
            >
              <X size={20} />
              Cancelar
            </button>
          </div>

          <p className="text-rise-fg-3 text-[12px] font-normal mt-4">
            * Campos obrigatórios
          </p>
        </form>
      </div>
    </div>
  );
}
