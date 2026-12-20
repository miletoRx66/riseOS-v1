import { useState } from "react";
import { Users, LayoutGrid, Columns3 } from "lucide-react";

export function ParceirosB2B() {
  const [view, setView] = useState<'grid' | 'kanban'>('grid');

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-rise-fg text-[20px]">
          Parceiros B2B
        </h2>
        <div className="flex items-center gap-3">
          {/* View Toggle */}
          <div className="flex items-center bg-rise-surface border border-rise-line-2 rounded-[14px] p-1">
            <button
              onClick={() => setView('grid')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded transition-colors font-medium text-[13px] ${
                view === 'grid'
                  ? 'bg-inverse text-on-inverse'
                  : 'text-rise-fg-2 hover:text-rise-fg'
              }`}
            >
              <LayoutGrid size={14} />
              Grid
            </button>
            <button
              onClick={() => setView('kanban')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded transition-colors font-medium text-[13px] ${
                view === 'kanban'
                  ? 'bg-inverse text-on-inverse'
                  : 'text-rise-fg-2 hover:text-rise-fg'
              }`}
            >
              <Columns3 size={14} />
              Kanban
            </button>
          </div>
          
          <button className="flex items-center gap-2 bg-inverse text-on-inverse h-9 px-4 rounded-[8px] hover:bg-inverse-hover transition-colors font-medium text-[14px]">
            <Users size={16} />
            Adicionar Parceiro
          </button>
        </div>
      </div>
      
      {/* Grid View */}
      {view === 'grid' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* Parceiro 1 - Parceria fechada */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 hover:border-brand transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-brand to-pos rounded-lg flex items-center justify-center text-on-inverse font-semibold text-[16px]">
                  TI
                </div>
                <div>
                  <h3 className="font-semibold text-rise-fg text-[16px]">
                    Tech Innovations Ltda
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-pos/13 text-pos px-2 py-0.5 rounded text-[12px] font-medium mt-1">
                    <div className="w-1.5 h-1.5 bg-pos rounded-full"></div>
                    Parceria fechada
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Contrato desde</span>
                <span className="text-rise-fg font-medium">Jan 2024</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Receita Mensal</span>
                <span className="text-brand font-semibold">R$ 45.000</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Próxima Renovação</span>
                <span className="text-rise-fg font-medium">Jan 2026</span>
              </div>
            </div>

            <div className="pt-4 border-t border-rise-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rise-fg-2 text-[12px] font-normal">Health Score</span>
                <span className="text-pos text-[12px] font-semibold">92%</span>
              </div>
              <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-pos to-brand" style={{ width: '92%' }}></div>
              </div>
            </div>
          </div>

          {/* Parceiro 2 - Parceria fechada */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 hover:border-brand transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-brand to-pos rounded-lg flex items-center justify-center text-on-inverse font-semibold text-[16px]">
                  GS
                </div>
                <div>
                  <h3 className="font-semibold text-rise-fg text-[16px]">
                    Global Solutions Inc
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-pos/13 text-pos px-2 py-0.5 rounded text-[12px] font-medium mt-1">
                    <div className="w-1.5 h-1.5 bg-pos rounded-full"></div>
                    Parceria fechada
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Contrato desde</span>
                <span className="text-rise-fg font-medium">Mar 2023</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Receita Mensal</span>
                <span className="text-brand font-semibold">R$ 78.500</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Próxima Renovação</span>
                <span className="text-rise-fg font-medium">Mar 2026</span>
              </div>
            </div>

            <div className="pt-4 border-t border-rise-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rise-fg-2 text-[12px] font-normal">Health Score</span>
                <span className="text-pos text-[12px] font-semibold">88%</span>
              </div>
              <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-pos to-brand" style={{ width: '88%' }}></div>
              </div>
            </div>
          </div>

          {/* Parceiro 3 - Parceria fechada */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 hover:border-brand transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-brand to-pos rounded-lg flex items-center justify-center text-on-inverse font-semibold text-[16px]">
                  MC
                </div>
                <div>
                  <h3 className="font-semibold text-rise-fg text-[16px]">
                    Mega Corp Brasil
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-pos/13 text-pos px-2 py-0.5 rounded text-[12px] font-medium mt-1">
                    <div className="w-1.5 h-1.5 bg-pos rounded-full"></div>
                    Parceria fechada
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Contrato desde</span>
                <span className="text-rise-fg font-medium">Jun 2022</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Receita Mensal</span>
                <span className="text-brand font-semibold">R$ 125.000</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Próxima Renovação</span>
                <span className="text-rise-fg font-medium">Jun 2026</span>
              </div>
            </div>

            <div className="pt-4 border-t border-rise-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rise-fg-2 text-[12px] font-normal">Health Score</span>
                <span className="text-pos text-[12px] font-semibold">95%</span>
              </div>
              <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-pos to-brand" style={{ width: '95%' }}></div>
              </div>
            </div>
          </div>

          {/* Parceiro 4 - Em Avanço */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 hover:border-brand transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-brand to-pos rounded-lg flex items-center justify-center text-on-inverse font-semibold text-[16px]">
                  DS
                </div>
                <div>
                  <h3 className="font-semibold text-rise-fg text-[16px]">
                    Digital Systems SA
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-s5/13 text-s5 px-2 py-0.5 rounded text-[12px] font-medium mt-1">
                    <div className="w-1.5 h-1.5 bg-s5 rounded-full"></div>
                    Em Avanço
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Primeiro contato</span>
                <span className="text-rise-fg font-medium">Out 2024</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Receita Estimada</span>
                <span className="text-brand font-semibold">R$ 32.000</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Próximo Follow-up</span>
                <span className="text-rise-fg font-medium">20 Fev 2025</span>
              </div>
            </div>

            <div className="pt-4 border-t border-rise-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rise-fg-2 text-[12px] font-normal">Interesse</span>
                <span className="text-s5 text-[12px] font-semibold">Alto</span>
              </div>
              <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-s5 to-s5" style={{ width: '75%' }}></div>
              </div>
            </div>
          </div>

          {/* Parceiro 5 - Conversa iniciada */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 hover:border-brand transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-brand to-pos rounded-lg flex items-center justify-center text-on-inverse font-semibold text-[16px]">
                  EP
                </div>
                <div>
                  <h3 className="font-semibold text-rise-fg text-[16px]">
                    Enterprise Partners
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-info/13 text-info px-2 py-0.5 rounded text-[12px] font-medium mt-1">
                    <div className="w-1.5 h-1.5 bg-info rounded-full"></div>
                    Conversa iniciada
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Primeiro contato</span>
                <span className="text-rise-fg font-medium">Ago 2024</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Receita Estimada</span>
                <span className="text-brand font-semibold">R$ 56.800</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Próximo Follow-up</span>
                <span className="text-rise-fg font-medium">18 Fev 2025</span>
              </div>
            </div>

            <div className="pt-4 border-t border-rise-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rise-fg-2 text-[12px] font-normal">Interesse</span>
                <span className="text-info text-[12px] font-semibold">Médio</span>
              </div>
              <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-info to-info" style={{ width: '60%' }}></div>
              </div>
            </div>
          </div>

          {/* Parceiro 6 - Solicitação de contato */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 hover:border-brand transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-brand to-pos rounded-lg flex items-center justify-center text-on-inverse font-semibold text-[16px]">
                  NS
                </div>
                <div>
                  <h3 className="font-semibold text-rise-fg text-[16px]">
                    Nova Sistemas Ltda
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-warn/13 text-warn px-2 py-0.5 rounded text-[12px] font-medium mt-1">
                    <div className="w-1.5 h-1.5 bg-warn rounded-full"></div>
                    Solicitação de contato
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Solicitação em</span>
                <span className="text-rise-fg font-medium">Fev 2025</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Receita Estimada</span>
                <span className="text-brand font-semibold">R$ 28.500</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Responsável</span>
                <span className="text-rise-fg font-medium">Carlos Silva</span>
              </div>
            </div>

            <div className="pt-4 border-t border-rise-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rise-fg-2 text-[12px] font-normal">Prioridade</span>
                <span className="text-warn text-[12px] font-semibold">Média</span>
              </div>
              <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-warn to-warn" style={{ width: '50%' }}></div>
              </div>
            </div>
          </div>

          {/* Parceiro 7 - Stand by */}
          <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-5 hover:border-brand transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-brand to-pos rounded-lg flex items-center justify-center text-on-inverse font-semibold text-[16px]">
                  AI
                </div>
                <div>
                  <h3 className="font-semibold text-rise-fg text-[16px]">
                    Alpha Industries
                  </h3>
                  <span className="inline-flex items-center gap-1 bg-rise-fg-3/13 text-rise-fg-3 px-2 py-0.5 rounded text-[12px] font-medium mt-1">
                    <div className="w-1.5 h-1.5 bg-rise-fg-3 rounded-full"></div>
                    Stand by
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Adicionado em</span>
                <span className="text-rise-fg font-medium">Jan 2025</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Receita Estimada</span>
                <span className="text-brand font-semibold">R$ 65.000</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-rise-fg-2 font-normal">Status</span>
                <span className="text-rise-fg font-medium">Aguardando</span>
              </div>
            </div>

            <div className="pt-4 border-t border-rise-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-rise-fg-2 text-[12px] font-normal">Prioridade</span>
                <span className="text-rise-fg-3 text-[12px] font-semibold">Baixa</span>
              </div>
              <div className="w-full h-2 bg-rise-raised rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-rise-fg-3 to-rise-fg-3" style={{ width: '30%' }}></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Kanban View */}
      {view === 'kanban' && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {/* Stand by Column */}
          <div className="flex-shrink-0 w-[300px]">
            <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-rise-fg text-[15px]">
                  Stand by
                </h3>
                <span className="bg-rise-fg-3/13 text-rise-fg-3 px-2 py-0.5 rounded text-[12px] font-semibold">
                  1
                </span>
              </div>
              
              <div className="space-y-3">
                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 hover:border-rise-fg-3 transition-colors cursor-pointer">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-brand to-pos rounded flex items-center justify-center text-on-inverse font-semibold text-[14px]">
                      AI
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-rise-fg text-[14px]">
                        Alpha Industries
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Receita Est.</span>
                      <span className="text-brand font-semibold">R$ 65k</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Adicionado</span>
                      <span className="text-rise-fg">Jan 2025</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Solicitação de contato Column */}
          <div className="flex-shrink-0 w-[300px]">
            <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-rise-fg text-[15px]">
                  Solicitação de contato
                </h3>
                <span className="bg-warn/13 text-warn px-2 py-0.5 rounded text-[12px] font-semibold">
                  1
                </span>
              </div>
              
              <div className="space-y-3">
                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 hover:border-warn transition-colors cursor-pointer">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-brand to-pos rounded flex items-center justify-center text-on-inverse font-semibold text-[14px]">
                      NS
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-rise-fg text-[14px]">
                        Nova Sistemas Ltda
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Receita Est.</span>
                      <span className="text-brand font-semibold">R$ 28.5k</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Responsável</span>
                      <span className="text-rise-fg">Carlos Silva</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Conversa iniciada Column */}
          <div className="flex-shrink-0 w-[300px]">
            <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-rise-fg text-[15px]">
                  Conversa iniciada
                </h3>
                <span className="bg-info/13 text-info px-2 py-0.5 rounded text-[12px] font-semibold">
                  1
                </span>
              </div>
              
              <div className="space-y-3">
                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 hover:border-info transition-colors cursor-pointer">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-brand to-pos rounded flex items-center justify-center text-on-inverse font-semibold text-[14px]">
                      EP
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-rise-fg text-[14px]">
                        Enterprise Partners
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Receita Est.</span>
                      <span className="text-brand font-semibold">R$ 56.8k</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Follow-up</span>
                      <span className="text-rise-fg">18 Fev</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Em Avanço Column */}
          <div className="flex-shrink-0 w-[300px]">
            <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-rise-fg text-[15px]">
                  Em Avanço
                </h3>
                <span className="bg-s5/13 text-s5 px-2 py-0.5 rounded text-[12px] font-semibold">
                  1
                </span>
              </div>
              
              <div className="space-y-3">
                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 hover:border-s5 transition-colors cursor-pointer">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-brand to-pos rounded flex items-center justify-center text-on-inverse font-semibold text-[14px]">
                      DS
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-rise-fg text-[14px]">
                        Digital Systems SA
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Receita Est.</span>
                      <span className="text-brand font-semibold">R$ 32k</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Interesse</span>
                      <span className="text-s5 font-semibold">Alto</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Parceria fechada Column */}
          <div className="flex-shrink-0 w-[300px]">
            <div className="bg-rise-surface border border-rise-line-2 rounded-[14px] p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-rise-fg text-[15px]">
                  Parceria fechada
                </h3>
                <span className="bg-pos/13 text-pos px-2 py-0.5 rounded text-[12px] font-semibold">
                  3
                </span>
              </div>
              
              <div className="space-y-3">
                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 hover:border-pos transition-colors cursor-pointer">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-brand to-pos rounded flex items-center justify-center text-on-inverse font-semibold text-[14px]">
                      MC
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-rise-fg text-[14px]">
                        Mega Corp Brasil
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Receita/mês</span>
                      <span className="text-brand font-semibold">R$ 125k</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Health Score</span>
                      <span className="text-pos font-semibold">95%</span>
                    </div>
                  </div>
                </div>

                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 hover:border-pos transition-colors cursor-pointer">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-brand to-pos rounded flex items-center justify-center text-on-inverse font-semibold text-[14px]">
                      GS
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-rise-fg text-[14px]">
                        Global Solutions Inc
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Receita/mês</span>
                      <span className="text-brand font-semibold">R$ 78.5k</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Health Score</span>
                      <span className="text-pos font-semibold">88%</span>
                    </div>
                  </div>
                </div>

                <div className="bg-rise-raised border border-rise-line rounded-lg p-4 hover:border-pos transition-colors cursor-pointer">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-brand to-pos rounded flex items-center justify-center text-on-inverse font-semibold text-[14px]">
                      TI
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-rise-fg text-[14px]">
                        Tech Innovations Ltda
                      </h4>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Receita/mês</span>
                      <span className="text-brand font-semibold">R$ 45k</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-rise-fg-2">Health Score</span>
                      <span className="text-pos font-semibold">92%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
