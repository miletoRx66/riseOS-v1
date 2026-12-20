import { tint } from "../../lib/cor";
import { useState, useEffect, useRef, ChangeEvent, DragEvent } from "react";
import { paraData } from "../../lib/format";
import { estaAtrasada, hojeISO } from "../../lib/indicadoresTarefas";
import { Link } from "react-router";
import { getTarefas, criarTarefa, atualizarTarefa, type TarefaDB } from "../../lib/services/tarefas";
import { getDepartamentos, type DepartamentoDB } from "../../lib/services/departamentos";
import { TaskCard } from "../components/common/TaskCard";
import { CalendarioTarefas } from "../components/tarefas/CalendarioTarefas";
import { Plus, Filter, LayoutGrid, List, Upload, X, CheckCircle, AlertCircle, FileSpreadsheet, Search, User, Repeat, CalendarDays, Columns3, Workflow } from "lucide-react";
import { GerenciarEtapas } from "../components/tarefas/GerenciarEtapas";
import Papa from "papaparse";
import { useAuth } from "../context/AuthContext";
import { Pagina, CabecalhoPagina, Segmentado } from "../components/common/Pagina";
import { botaoPrimarioCls, botaoSecundarioCls, filtroCls } from "../components/common/estilos";

const KANBAN_COLUMNS = [
  { status: "planejamento", label: "Planejamento", color: "var(--rise-info)" },
  { status: "em-andamento", label: "Em Andamento", color: "var(--rise-pos)" },
  { status: "concluido",    label: "Concluído",    color: "var(--rise-fg-3)" },
] as const;

interface CSVTarefa {
  titulo: string;
  departamento: string;
  status: string;
  prioridade: string;
  responsavel: string;
  prazo: string;
  descricao?: string;
}

export default function Tarefas() {
  const { usuario } = useAuth();
  const [tarefas, setTarefas] = useState<TarefaDB[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoDB[]>([]);

  const recarregarTarefas = () => {
    if (!usuario) return;
    const filtro = usuario.isAdmin ? {} : { departamento_id: usuario.departamento };
    getTarefas(filtro).then(setTarefas).catch(console.error);
  };
  useEffect(() => {
    if (!usuario) return;
    recarregarTarefas();
    getDepartamentos().then(setDepartamentos).catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario?.id, usuario?.isAdmin, usuario?.departamento]);
  const [etapasAberto, setEtapasAberto] = useState(false);
  const podeVerEtapas = !!usuario && (usuario.isAdmin || usuario.permissoes.some((p) => p.startsWith("editar-")));
  const [activeTab, setActiveTab] = useState<"todas" | "minhas">("todas");
  const [visao, setVisao] = useState<"quadro" | "calendario">(() => {
    try { return localStorage.getItem("riseos.tarefas.visao") === "calendario" ? "calendario" : "quadro"; } catch { return "quadro"; }
  });
  const trocarVisao = (v: "quadro" | "calendario") => {
    setVisao(v);
    try { localStorage.setItem("riseos.tarefas.visao", v); } catch { /* sem armazenamento */ }
  };
  const [selectedDept, setSelectedDept] = useState<string>("todos");
  const [selectedStatus, setSelectedStatus] = useState<string>("todos");
  const [selectedPrioridade, setSelectedPrioridade] = useState<string>("todos");
  const [selectedTipo, setSelectedTipo] = useState<string>("todos");
  const [busca, setBusca] = useState<string>("");
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CSVTarefa[]>([]);
  const [importStep, setImportStep] = useState<"upload" | "preview" | "success">("upload");
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importando, setImportando] = useState(false);
  const [importCount, setImportCount] = useState(0);

  const draggingRef = useRef<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);

  const today = hojeISO();

  const filteredTasks = tarefas.filter((task) => {
    if (activeTab === "minhas" && usuario) {
      const isResponsavel = task.responsavel_id === usuario.id;
      const isPessoal = task.visibilidade === "pessoal";
      if (!isResponsavel && !isPessoal) return false;
    }
    if (selectedDept !== "todos" && task.departamento_id !== selectedDept) return false;
    if (selectedStatus === "atrasadas") {
      if (!estaAtrasada(task, today)) return false;
    } else if (selectedStatus === "sem-responsavel") {
      if (task.responsavel_id || task.status === "concluido") return false;
    } else if (selectedStatus !== "todos" && task.status !== selectedStatus) return false;
    if (selectedPrioridade !== "todos" && task.prioridade !== selectedPrioridade) return false;
    if (selectedTipo !== "todos" && task.tipo !== selectedTipo) return false;
    if (busca.trim()) {
      const q = busca.toLowerCase();
      const matches =
        task.titulo.toLowerCase().includes(q) ||
        task.responsavel?.nome.toLowerCase().includes(q) ||
        task.tags?.some((tag) => tag.toLowerCase().includes(q));
      if (!matches) return false;
    }
    return true;
  });

  const statusCount = {
    planejamento: tarefas.filter((t) => t.status === "planejamento").length,
    "em-andamento": tarefas.filter((t) => t.status === "em-andamento").length,
    concluido: tarefas.filter((t) => t.status === "concluido").length,
    atrasadas: tarefas.filter((t) => estaAtrasada(t, today)).length,
  };

  const toggleStatus = (status: string) =>
    setSelectedStatus((prev) => (prev === status ? "todos" : status));

  const handleOpenImportModal = () => {
    setIsImportModalOpen(true);
    setImportStep("upload");
    setCsvFile(null);
    setParsedData([]);
    setImportErrors([]);
  };

  const handleCloseImportModal = () => {
    setIsImportModalOpen(false);
    setIsDragging(false);
    setCsvFile(null);
    setParsedData([]);
    setImportErrors([]);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === "text/csv") {
      handleFileUpload(files[0]);
    }
  };

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleFileUpload = (file: File) => {
    setCsvFile(file);
    setImportErrors([]);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const errors: string[] = [];
        const validData: CSVTarefa[] = [];

        results.data.forEach((row: any, index) => {
          // Validação de campos obrigatórios
          if (!row.titulo || !row.titulo.trim()) {
            errors.push(`Linha ${index + 2}: Título é obrigatório`);
            return;
          }
          if (!row.departamento || !row.departamento.trim()) {
            errors.push(`Linha ${index + 2}: Departamento é obrigatório`);
            return;
          }
          if (!row.responsavel || !row.responsavel.trim()) {
            errors.push(`Linha ${index + 2}: Responsável é obrigatório`);
            return;
          }
          if (!row.prazo || !row.prazo.trim()) {
            errors.push(`Linha ${index + 2}: Prazo é obrigatório`);
            return;
          }

          // Validação de departamento válido
          const deptIds = departamentos.map((d) => d.id);
          const deptNomes = departamentos.map((d) => d.nome.toLowerCase());
          const dept = row.departamento.toLowerCase().trim();
          
          let deptId = "";
          if (deptIds.includes(dept)) {
            deptId = dept;
          } else {
            const deptIndex = deptNomes.indexOf(dept);
            if (deptIndex >= 0) {
              deptId = deptIds[deptIndex];
            } else {
              errors.push(`Linha ${index + 2}: Departamento "${row.departamento}" inválido. Use: marketing, ops, comercial ou produto`);
              return;
            }
          }

          // Validação de status
          const validStatus = ["planejamento", "em-andamento", "concluido"];
          const status = row.status ? row.status.toLowerCase().trim() : "planejamento";
          if (!validStatus.includes(status)) {
            errors.push(`Linha ${index + 2}: Status "${row.status}" inválido. Use: planejamento, em-andamento ou concluido`);
            return;
          }

          // Validação de prioridade
          const validPrioridade = ["baixa", "media", "alta"];
          const prioridade = row.prioridade ? row.prioridade.toLowerCase().trim() : "media";
          if (!validPrioridade.includes(prioridade)) {
            errors.push(`Linha ${index + 2}: Prioridade "${row.prioridade}" inválida. Use: baixa, media ou alta`);
            return;
          }

          validData.push({
            titulo: row.titulo.trim(),
            departamento: deptId,
            status: status,
            prioridade: prioridade,
            responsavel: row.responsavel.trim(),
            prazo: row.prazo.trim(),
            descricao: row.descricao ? row.descricao.trim() : "",
          });
        });

        if (errors.length > 0) {
          setImportErrors(errors);
        } else if (validData.length > 0) {
          setParsedData(validData);
          setImportStep("preview");
        } else {
          setImportErrors(["Nenhuma tarefa válida encontrada no arquivo CSV"]);
        }
      },
      error: (error) => {
        setImportErrors([`Erro ao processar arquivo: ${error.message}`]);
      },
    });
  };

  const handleConfirmImport = async () => {
    if (!usuario) return;
    setImportando(true);
    setImportCount(0);

    const erros: string[] = [];
    const falharam: typeof parsedData = [];
    let salvos = 0;

    for (const task of parsedData) {
      try {
        await criarTarefa({
          titulo: task.titulo,
          descricao: task.descricao || undefined,
          departamento_id: task.departamento,
          status: task.status,
          prioridade: task.prioridade,
          prazo: task.prazo || undefined,
          tags: [],
          tipo: "outro",
          visibilidade: "departamento",
          criado_por: usuario.id,
        });
        salvos++;
        setImportCount(salvos);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Erro desconhecido";
        erros.push(`"${task.titulo}": ${msg}`);
        falharam.push(task);
      }
    }

    setImportando(false);

    if (erros.length > 0) {
      // Mantém só as linhas que falharam: reimportar não recria as já salvas
      setParsedData(falharam);
      setImportErrors(salvos > 0
        ? [`${salvos} tarefa(s) importada(s). Abaixo ficaram só as que falharam:`, ...erros]
        : erros);
      setTarefas(await getTarefas());
      // Fica na revisão (não no upload, que exigiria reenviar o arquivo inteiro)
      setImportStep("preview");
    } else {
      // Recarrega a lista do banco após importar tudo
      const novas = await getTarefas();
      setTarefas(novas);
      setImportStep("success");
      setTimeout(() => handleCloseImportModal(), 2500);
    }
  };

  const downloadExemploCSV = () => {
    const csvContent = `titulo,departamento,status,prioridade,responsavel,prazo,descricao
Revisar proposta comercial,comercial,planejamento,alta,João Silva,2026-03-01,Revisar proposta enviada para cliente XYZ
Atualizar documentação técnica,produto,em-andamento,media,Maria Santos,2026-02-25,Atualizar docs da API v2
Planejar evento de networking,marketing,planejamento,baixa,Ana Costa,2026-03-15,Organizar evento para parceiros
Configurar novo servidor,ops,em-andamento,alta,Carlos Lima,2026-02-20,Setup do servidor de produção`;

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "exemplo-tarefas.csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const statusLabels: Record<string, string> = {
    planejamento: "Planejamento",
    "em-andamento": "Em Andamento",
    concluido: "Concluído",
  };

  const prioridadeLabels: Record<string, string> = {
    baixa: "Baixa",
    media: "Média",
    alta: "Alta",
  };

  function handleKanbanDragStart(e: DragEvent<HTMLDivElement>, id: string) {
    draggingRef.current = id;
    setDraggingId(id);
    e.dataTransfer.effectAllowed = "move";
  }
  function handleKanbanDragEnd() {
    setDraggingId(null);
    setDragOverStatus(null);
    draggingRef.current = null;
  }
  function handleKanbanDragOver(e: DragEvent<HTMLDivElement>, status: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverStatus(status);
  }
  async function handleKanbanDrop(e: DragEvent<HTMLDivElement>, novoStatus: string) {
    e.preventDefault();
    const id = draggingRef.current;
    if (!id) return;
    const tarefa = tarefas.find((t) => t.id === id);
    if (!tarefa || tarefa.status === novoStatus) { handleKanbanDragEnd(); return; }
    setTarefas((prev) => prev.map((t) => t.id === id ? { ...t, status: novoStatus } : t));
    handleKanbanDragEnd();
    try {
      await atualizarTarefa(id, { status: novoStatus } as Partial<TarefaDB>);
    } catch {
      setTarefas((prev) => prev.map((t) => t.id === id ? { ...t, status: tarefa.status } : t));
    }
  }

  const filtrosAtivos =
    selectedDept !== "todos" || selectedStatus !== "todos" || selectedPrioridade !== "todos" || selectedTipo !== "todos" || !!busca.trim();

  const cartoesStatus = [
    { chave: "planejamento", rotulo: "Planejamento", valor: statusCount.planejamento, cor: "var(--rise-info)" },
    { chave: "em-andamento", rotulo: "Em andamento", valor: statusCount["em-andamento"], cor: "var(--rise-pos)" },
    { chave: "concluido", rotulo: "Concluídas", valor: statusCount.concluido, cor: "var(--rise-brand)" },
    { chave: "atrasadas", rotulo: "Atrasadas", valor: statusCount.atrasadas, cor: "var(--rise-neg)" },
  ];

  return (
    <Pagina>
      <CabecalhoPagina
        titulo="Tarefas"
        descricao="Gerencie as tarefas dos departamentos"
        acoes={
          <>
            <Link to="/tarefas/kanban" className={botaoSecundarioCls}>
              <LayoutGrid size={16} /> Kanban por área
            </Link>
            <Link to="/tarefas/recorrencias" className={botaoSecundarioCls}>
              <Repeat size={16} /> Recorrências
            </Link>
            <button type="button" onClick={handleOpenImportModal} className={botaoSecundarioCls}>
              <Upload size={16} /> Importar
            </button>
            <Link to="/tarefas/nova" className={botaoPrimarioCls}>
              <Plus size={16} /> Nova tarefa
            </Link>
          </>
        }
      />

      <div className="flex items-center gap-3 flex-wrap">
        <Segmentado
          rotulo="Quais tarefas"
          valor={activeTab}
          onChange={(v) => setActiveTab(v)}
          opcoes={[
            { valor: "todas", label: "Todas" },
            { valor: "minhas", label: "Minhas", icone: <User size={15} /> },
          ]}
        />
        <Segmentado
          rotulo="Visualização"
          valor={visao}
          onChange={(v) => trocarVisao(v)}
          opcoes={[
            { valor: "quadro", label: "Quadro", icone: <Columns3 size={15} /> },
            { valor: "calendario", label: "Calendário", icone: <CalendarDays size={15} /> },
          ]}
        />
        <div className="flex-1" />
        {podeVerEtapas && (
          <button
            type="button"
            onClick={() => setEtapasAberto(true)}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-[8px] text-rise-fg-2 hover:bg-rise-hover hover:text-rise-fg text-[13px] font-semibold"
            title="Etapas próprias de cada departamento"
          >
            <Workflow size={16} /> Etapas
          </button>
        )}
      </div>
      {etapasAberto && (
        <GerenciarEtapas
          departamentos={departamentos}
          departamentoInicial={selectedDept !== "todos" ? selectedDept : usuario?.departamento || undefined}
          onFechar={() => setEtapasAberto(false)}
          onMudou={recarregarTarefas}
        />
      )}

      {/* Indicadores (clique para filtrar) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-rise-surface border border-rise-line-2 rounded-[14px] overflow-hidden">
        {cartoesStatus.map((c) => {
          const on = selectedStatus === c.chave;
          return (
            <button
              key={c.chave}
              type="button"
              aria-pressed={on}
              onClick={() => toggleStatus(c.chave)}
              className={`relative text-left px-4 py-4 sm:px-6 sm:py-5 flex flex-col gap-2 min-w-0 transition-colors shadow-[-1px_0_0_0_var(--rise-line),0_-1px_0_0_var(--rise-line)] ${
                on ? "bg-rise-raised" : "hover:bg-rise-hover"
              }`}
            >
              <span className="flex items-center gap-2 text-rise-fg-2 text-[13px] leading-4 font-medium">
                <span className="size-2 rounded-full" style={{ backgroundColor: c.cor }} aria-hidden />
                {c.rotulo}
              </span>
              <span className={`font-data num font-semibold text-[24px] leading-[28px] sm:text-[30px] sm:leading-[34px] tracking-[-0.02em] ${c.chave === "atrasadas" && c.valor > 0 ? "text-neg" : "text-rise-fg"}`}>
                {c.valor}
              </span>
              {on && <span className="absolute inset-x-0 bottom-0 h-0.5" style={{ backgroundColor: c.cor }} aria-hidden />}
            </button>
          );
        })}
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
        <label className="flex items-center gap-2 h-9 px-3 rounded-[8px] bg-rise-surface border border-rise-line-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25 w-full sm:w-64 transition-colors">
          <Search size={15} className="text-rise-fg-3 flex-shrink-0" aria-hidden />
          <span className="sr-only">Buscar tarefas</span>
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar tarefas…"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-rise-fg text-[13px]"
          />
        </label>

        <select aria-label="Departamento" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)} className={filtroCls}>
          <option value="todos">Todos os departamentos</option>
          {departamentos.map((dept) => (
            <option key={dept.id} value={dept.id}>
              {dept.nome}
            </option>
          ))}
        </select>

        <select aria-label="Status" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className={filtroCls}>
          <option value="todos">Todos os status</option>
          <option value="planejamento">Planejamento</option>
          <option value="em-andamento">Em andamento</option>
          <option value="concluido">Concluído</option>
          <option value="atrasadas">Atrasadas</option>
          <option value="sem-responsavel">Sem responsável</option>
        </select>

        <select aria-label="Prioridade" value={selectedPrioridade} onChange={(e) => setSelectedPrioridade(e.target.value)} className={filtroCls}>
          <option value="todos">Todas as prioridades</option>
          <option value="alta">Alta</option>
          <option value="media">Média</option>
          <option value="baixa">Baixa</option>
        </select>

        <select aria-label="Tipo" value={selectedTipo} onChange={(e) => setSelectedTipo(e.target.value)} className={filtroCls}>
          <option value="todos">Todos os tipos</option>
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

        {filtrosAtivos && (
          <button
            type="button"
            onClick={() => {
              setSelectedDept("todos");
              setSelectedStatus("todos");
              setSelectedPrioridade("todos");
              setSelectedTipo("todos");
              setBusca("");
            }}
            className="text-brand hover:underline font-semibold text-[13px] px-1"
          >
            Limpar filtros
          </button>
        )}
      </div>

        {visao === "calendario" && <CalendarioTarefas tarefas={filteredTasks} />}

        {/* Kanban Board */}
        {visao === "quadro" && (
        <div className="flex gap-4 overflow-x-auto pb-6 select-none">
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            const isOver = dragOverStatus === col.status;
            const isHighlighted = selectedStatus === col.status;
            return (
              <div
                key={col.status}
                className="flex-shrink-0 flex flex-col"
                style={{ width: "min(320px, 85vw)" }}
                onDragOver={(e) => handleKanbanDragOver(e, col.status)}
                onDragLeave={() => setDragOverStatus(null)}
                onDrop={(e) => handleKanbanDrop(e, col.status)}
              >
                {/* Column header */}
                <div
                  className={`flex items-center justify-between px-3 h-10 mb-2 rounded-[10px] border transition-colors ${
                    isOver || isHighlighted ? "bg-rise-raised" : "bg-rise-surface border-rise-line-2"
                  }`}
                  style={isOver || isHighlighted ? { borderColor: col.color } : undefined}
                >
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ backgroundColor: col.color }} aria-hidden />
                    <span className="font-semibold text-[13px] text-rise-fg">{col.label}</span>
                  </div>
                  <span className="num inline-flex items-center h-5 px-1.5 rounded-[5px] border bg-neu-bg border-neu-bd text-neu-tx text-[11px] font-semibold">
                    {colTasks.length}
                  </span>
                </div>

                {/* Drop zone */}
                <div
                  className={`flex-1 space-y-2.5 min-h-[200px] rounded-[12px] p-1 transition-colors ${
                    isOver ? "bg-brand-subtle/40 ring-1 ring-brand/30" : ""
                  }`}
                >
                  {colTasks.length > 0 ? (
                    colTasks.map((task) => {
                      const dept = departamentos.find((d) => d.id === task.departamento_id);
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => handleKanbanDragStart(e, task.id)}
                          onDragEnd={handleKanbanDragEnd}
                          className={`transition-colors ${draggingId === task.id ? "opacity-40 scale-95" : ""}`}
                        >
                          <TaskCard
                            id={task.id}
                            titulo={task.titulo}
                            departamento={dept?.nome ?? task.departamento_id}
                            status={task.status}
                            prioridade={task.prioridade}
                            responsavel={task.responsavel?.nome ?? "—"}
                            prazo={task.prazo ?? ""}
                            descricao={task.descricao ?? undefined}
                            recorrente={!!task.recorrencia_id}
                            etapa={task.etapa}
                          />
                        </div>
                      );
                    })
                  ) : (
                    <div
                      className={`border border-dashed rounded-[12px] p-8 text-center transition-colors ${
                        isOver ? "border-brand/50" : "border-rise-line-3"
                      }`}
                    >
                      <p className="text-rise-fg-3 text-[13px]">
                        {isOver ? "Soltar aqui" : "Nenhuma tarefa"}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )}

      {/* Modal de Importação */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-[var(--rise-scrim)] backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4">
          <div className="bg-rise-surface border border-rise-line-3 max-w-[900px] w-full max-h-[92vh] sm:max-h-[88vh] overflow-y-auto rounded-t-[16px] sm:rounded-[14px] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.5)]">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-rise-line">
              <div>
                <h2 className="font-semibold text-rise-fg text-[17px] leading-snug">
                  Importar Tarefas via CSV
                </h2>
                <p className="font-normal text-rise-fg-2 text-[14px] mt-1">
                  {importStep === "upload" && "Faça upload do arquivo CSV com suas tarefas"}
                  {importStep === "preview" && `${parsedData.length} tarefas encontradas - Revise antes de importar`}
                  {importStep === "success" && "Importação concluída com sucesso!"}
                </p>
              </div>
              <button
                onClick={handleCloseImportModal}
                className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-rise-raised transition-colors"
              >
                <X size={20} className="text-rise-fg-2" />
              </button>
            </div>

            {/* Step: Upload */}
            {importStep === "upload" && (
              <div className="p-6">
                {/* Instruções */}
                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 mb-6">
                  <h3 className="font-semibold text-rise-fg text-[14px] mb-3">
                    Formato do arquivo CSV
                  </h3>
                  <div className="space-y-2 text-[13px] font-normal text-rise-fg-2">
                    <p>• <strong className="text-rise-fg">Colunas obrigatórias:</strong> titulo, departamento, responsavel, prazo</p>
                    <p>• <strong className="text-rise-fg">Colunas opcionais:</strong> status, prioridade, descricao</p>
                    <p>• <strong className="text-rise-fg">Departamentos válidos:</strong> marketing, ops, comercial, produto</p>
                    <p>• <strong className="text-rise-fg">Status válidos:</strong> planejamento, em-andamento, concluido</p>
                    <p>• <strong className="text-rise-fg">Prioridades válidas:</strong> baixa, media, alta</p>
                    <p>• <strong className="text-rise-fg">Formato de data:</strong> AAAA-MM-DD (ex: 2026-03-15)</p>
                  </div>
                  <button
                    onClick={downloadExemploCSV}
                    className="mt-4 text-brand hover:underline font-medium text-[13px] flex items-center gap-2"
                  >
                    <FileSpreadsheet size={16} />
                    Baixar arquivo CSV de exemplo
                  </button>
                </div>

                {/* Upload Area */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-lg p-10 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? "border-brand bg-brand/10"
                      : "border-rise-line hover:border-rise-line-3 hover:bg-rise-raised"
                  }`}
                >
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    className="hidden"
                    id="csv-upload"
                  />
                  <label htmlFor="csv-upload" className="cursor-pointer">
                    <div
                      className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4"
                      style={{ backgroundColor: "#14E9BC20" }}
                    >
                      <FileSpreadsheet size={40} className="text-brand" />
                    </div>
                    {csvFile ? (
                      <div>
                        <p className="font-semibold text-rise-fg text-[16px] mb-1">
                          {csvFile.name}
                        </p>
                        <p className="font-normal text-rise-fg-2 text-[14px]">
                          {(csvFile.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold text-rise-fg text-[18px] mb-2">
                          Arraste e solte seu arquivo CSV aqui
                        </p>
                        <p className="font-normal text-rise-fg-2 text-[14px] mb-3">
                          ou clique para selecionar
                        </p>
                        <p className="font-normal text-rise-fg-4 text-[12px]">
                          Apenas arquivos .csv
                        </p>
                      </>
                    )}
                  </label>
                </div>

                {/* Erros */}
                {importErrors.length > 0 && (
                  <div className="mt-6 bg-neg/10 border border-neg/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={20} className="text-neg flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-semibold text-neg text-[14px] mb-2">
                          Erros encontrados no arquivo:
                        </h4>
                        <ul className="space-y-1">
                          {importErrors.map((error, index) => (
                            <li
                              key={index}
                              className="font-normal text-neg text-[13px]"
                            >
                              • {error}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step: Preview */}
            {importStep === "preview" && (
              <div className="p-6">
                {importErrors.length > 0 && (
                  <div className="mb-6 bg-neg/10 border border-neg/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={20} className="text-neg flex-shrink-0 mt-0.5" />
                      <ul className="space-y-1">
                        {importErrors.map((error, index) => (
                          <li key={index} className="font-normal text-neg text-[13px]">
                            • {error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
                <div className="bg-rise-raised border border-rise-line rounded-lg overflow-hidden mb-6">
                  <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                    <table className="w-full">
                      <thead className="bg-rise-surface sticky top-0">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold text-rise-fg text-[13px] border-b border-rise-line">
                            Título
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-rise-fg text-[13px] border-b border-rise-line">
                            Departamento
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-rise-fg text-[13px] border-b border-rise-line">
                            Status
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-rise-fg text-[13px] border-b border-rise-line">
                            Prioridade
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-rise-fg text-[13px] border-b border-rise-line">
                            Responsável
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-rise-fg text-[13px] border-b border-rise-line">
                            Prazo
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedData.map((task, index) => (
                          <tr key={index} className="border-b border-rise-line hover:bg-rise-raised">
                            <td className="px-4 py-3 font-normal text-rise-fg text-[13px]">
                              {task.titulo}
                            </td>
                            <td className="px-4 py-3">
                              {(() => {
                                const dept = departamentos.find((d) => d.id === task.departamento);
                                return (
                                  <span
                                    className="px-2 py-1 rounded text-[11px] font-medium"
                                    style={{
                                      backgroundColor: `${tint(dept?.cor ?? "var(--rise-brand)", 0x20)}`,
                                      color: dept?.cor ?? "var(--rise-brand)",
                                    }}
                                  >
                                    {dept?.nome ?? task.departamento}
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-1 rounded bg-rise-raised text-rise-fg-2 text-[11px] font-normal">
                                {statusLabels[task.status]}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-1 rounded text-[11px] font-medium ${
                                  task.prioridade === "alta"
                                    ? "bg-neg/20 text-neg"
                                    : task.prioridade === "media"
                                    ? "bg-warn/20 text-warn"
                                    : "bg-info/20 text-info"
                                }`}
                              >
                                {prioridadeLabels[task.prioridade]}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-normal text-rise-fg-2 text-[13px]">
                              {task.responsavel}
                            </td>
                            <td className="px-4 py-3 font-normal text-rise-fg-2 text-[13px]">
                              {paraData(task.prazo).toLocaleDateString("pt-BR")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex items-center justify-between bg-brand/10 border border-brand/30 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle size={20} className="text-brand" />
                    <p className="font-medium text-rise-fg text-[14px]">
                      {parsedData.length} {parsedData.length === 1 ? "tarefa pronta" : "tarefas prontas"} para importação
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Step: Success */}
            {importStep === "success" && (
              <div className="p-10 text-center">
                <div className="w-20 h-20 bg-pos/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle size={40} className="text-pos" />
                </div>
                <h3 className="font-semibold text-rise-fg text-[24px] mb-3">
                  {parsedData.length} {parsedData.length === 1 ? "Tarefa Importada" : "Tarefas Importadas"}!
                </h3>
                <p className="font-normal text-rise-fg-2 text-[15px]">
                  As tarefas foram adicionadas com sucesso ao sistema.
                </p>
              </div>
            )}

            {/* Modal Footer */}
            {importStep !== "success" && (
              <div className="flex items-center justify-end gap-3 p-6 border-t border-rise-line">
                <button
                  onClick={handleCloseImportModal}
                  className="px-5 py-2.5 rounded-lg bg-rise-raised text-rise-fg-2 font-semibold text-[14px] hover:bg-rise-raised transition-colors"
                >
                  Cancelar
                </button>
                {importStep === "preview" && (
                  <button
                    onClick={handleConfirmImport}
                    disabled={importando}
                    className="px-5 py-2.5 rounded-lg bg-inverse text-on-inverse font-semibold text-[14px] hover:bg-inverse-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {importando
                      ? `Importando... (${importCount}/${parsedData.length})`
                      : `Importar ${parsedData.length} tarefa${parsedData.length !== 1 ? "s" : ""}`}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Pagina>
  );
}
