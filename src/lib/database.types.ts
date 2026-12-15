// =============================================================================
// RiseOS — Tipos TypeScript do schema Supabase (projeto oaqasiaorraprtfzjlfo)
// GERADO a partir do banco de produção — não editar à mão a parte gerada.
// Para regenerar: npx supabase gen types typescript --project-id oaqasiaorraprtfzjlfo
// e preserve a seção "Tipos de conveniência" no final do arquivo.
// =============================================================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      anexos: {
        Row: {
          criado_em: string | null
          id: string
          nome: string
          storage_path: string
          tamanho_bytes: number | null
          tarefa_id: string
          tipo_mime: string | null
          upload_por: string
          url_publica: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          id?: string
          nome: string
          storage_path: string
          tamanho_bytes?: number | null
          tarefa_id: string
          tipo_mime?: string | null
          upload_por: string
          url_publica?: string | null
        }
        Update: {
          criado_em?: string | null
          id?: string
          nome?: string
          storage_path?: string
          tamanho_bytes?: number | null
          tarefa_id?: string
          tipo_mime?: string | null
          upload_por?: string
          url_publica?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anexos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anexos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anexos_upload_por_fkey"
            columns: ["upload_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      aprovacao_decisoes: {
        Row: {
          aprovador_id: string
          comentario: string | null
          criada_em: string | null
          decisao: string
          delegado_para: string | null
          id: string
          instancia_id: string
          step_id: string
        }
        ComputedFields: never
        Insert: {
          aprovador_id: string
          comentario?: string | null
          criada_em?: string | null
          decisao: string
          delegado_para?: string | null
          id?: string
          instancia_id: string
          step_id: string
        }
        Update: {
          aprovador_id?: string
          comentario?: string | null
          criada_em?: string | null
          decisao?: string
          delegado_para?: string | null
          id?: string
          instancia_id?: string
          step_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aprovacao_decisoes_aprovador_id_fkey"
            columns: ["aprovador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacao_decisoes_delegado_para_fkey"
            columns: ["delegado_para"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacao_decisoes_instancia_id_fkey"
            columns: ["instancia_id"]
            isOneToOne: false
            referencedRelation: "aprovacao_instancias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacao_decisoes_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "aprovacao_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      aprovacao_instancias: {
        Row: {
          concluida_em: string | null
          criada_em: string | null
          fluxo_id: string
          id: string
          status: string
          step_atual: number | null
          tarefa_id: string
        }
        ComputedFields: never
        Insert: {
          concluida_em?: string | null
          criada_em?: string | null
          fluxo_id: string
          id?: string
          status?: string
          step_atual?: number | null
          tarefa_id: string
        }
        Update: {
          concluida_em?: string | null
          criada_em?: string | null
          fluxo_id?: string
          id?: string
          status?: string
          step_atual?: number | null
          tarefa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aprovacao_instancias_fluxo_id_fkey"
            columns: ["fluxo_id"]
            isOneToOne: false
            referencedRelation: "fluxos_aprovacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacao_instancias_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacao_instancias_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      aprovacao_steps: {
        Row: {
          aprovador_id: string | null
          fluxo_id: string
          id: string
          label: string
          obriga_comentario: boolean | null
          ordem: number
          papel_aprovador: string | null
          prazo_horas: number | null
        }
        ComputedFields: never
        Insert: {
          aprovador_id?: string | null
          fluxo_id: string
          id?: string
          label: string
          obriga_comentario?: boolean | null
          ordem: number
          papel_aprovador?: string | null
          prazo_horas?: number | null
        }
        Update: {
          aprovador_id?: string | null
          fluxo_id?: string
          id?: string
          label?: string
          obriga_comentario?: boolean | null
          ordem?: number
          papel_aprovador?: string | null
          prazo_horas?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "aprovacao_steps_aprovador_id_fkey"
            columns: ["aprovador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacao_steps_fluxo_id_fkey"
            columns: ["fluxo_id"]
            isOneToOne: false
            referencedRelation: "fluxos_aprovacao"
            referencedColumns: ["id"]
          },
        ]
      }
      atividades: {
        Row: {
          criado_em: string | null
          descricao: string
          id: string
          metadata: Json | null
          tarefa_id: string
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          descricao: string
          id?: string
          metadata?: Json | null
          tarefa_id: string
          tipo: string
          usuario_id: string
        }
        Update: {
          criado_em?: string | null
          descricao?: string
          id?: string
          metadata?: Json | null
          tarefa_id?: string
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "atividades_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atividades_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      canais: {
        Row: {
          arquivado: boolean | null
          criado_em: string | null
          criado_por: string
          departamento_id: string | null
          expira_em: string | null
          id: string
          nome: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean | null
          criado_em?: string | null
          criado_por: string
          departamento_id?: string | null
          expira_em?: string | null
          id?: string
          nome?: string | null
          tipo: string
        }
        Update: {
          arquivado?: boolean | null
          criado_em?: string | null
          criado_por?: string
          departamento_id?: string | null
          expira_em?: string | null
          id?: string
          nome?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "canais_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canais_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      canal_membros: {
        Row: {
          canal_id: string
          silenciado_ate: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          canal_id: string
          silenciado_ate?: string | null
          usuario_id: string
        }
        Update: {
          canal_id?: string
          silenciado_ate?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canal_membros_canal_id_fkey"
            columns: ["canal_id"]
            isOneToOne: false
            referencedRelation: "canais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canal_membros_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comentarios: {
        Row: {
          autor_id: string
          conteudo: string
          criado_em: string | null
          deletado: boolean | null
          editado: boolean | null
          editado_em: string | null
          id: string
          mencoes: string[] | null
          parent_id: string | null
          tarefa_id: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          conteudo: string
          criado_em?: string | null
          deletado?: boolean | null
          editado?: boolean | null
          editado_em?: string | null
          id?: string
          mencoes?: string[] | null
          parent_id?: string | null
          tarefa_id: string
        }
        Update: {
          autor_id?: string
          conteudo?: string
          criado_em?: string | null
          deletado?: boolean | null
          editado?: boolean | null
          editado_em?: string | null
          id?: string
          mencoes?: string[] | null
          parent_id?: string | null
          tarefa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comentarios_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comentarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_cliente_notas: {
        Row: {
          cliente_id: string
          conteudo: string
          criado_em: string
          id: string
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          conteudo: string
          criado_em?: string
          id?: string
          tipo?: string
          usuario_id?: string
        }
        Update: {
          cliente_id?: string
          conteudo?: string
          criado_em?: string
          id?: string
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_cliente_notas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "crm_clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_cliente_notas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_clientes: {
        Row: {
          atualizado_em: string
          categoria_assessor: string | null
          criado_em: string
          email: string | null
          empresa: string | null
          id: string
          nome: string
          notas: string | null
          originador_id: string | null
          persona: string[] | null
          prazo: string | null
          prioridade: string | null
          responsavel_id: string | null
          segmento: string | null
          status: string
          telefone: string | null
          tipo: string
          valor_potencial: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          categoria_assessor?: string | null
          criado_em?: string
          email?: string | null
          empresa?: string | null
          id?: string
          nome: string
          notas?: string | null
          originador_id?: string | null
          persona?: string[] | null
          prazo?: string | null
          prioridade?: string | null
          responsavel_id?: string | null
          segmento?: string | null
          status?: string
          telefone?: string | null
          tipo?: string
          valor_potencial?: number | null
        }
        Update: {
          atualizado_em?: string
          categoria_assessor?: string | null
          criado_em?: string
          email?: string | null
          empresa?: string | null
          id?: string
          nome?: string
          notas?: string | null
          originador_id?: string | null
          persona?: string[] | null
          prazo?: string | null
          prioridade?: string | null
          responsavel_id?: string | null
          segmento?: string | null
          status?: string
          telefone?: string | null
          tipo?: string
          valor_potencial?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_clientes_originador_id_fkey"
            columns: ["originador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_clientes_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_operacao_comentarios: {
        Row: {
          conteudo: string
          criado_em: string | null
          id: string
          operacao_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          conteudo: string
          criado_em?: string | null
          id?: string
          operacao_id: string
          usuario_id: string
        }
        Update: {
          conteudo?: string
          criado_em?: string | null
          id?: string
          operacao_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_operacao_comentarios_operacao_id_fkey"
            columns: ["operacao_id"]
            isOneToOne: false
            referencedRelation: "crm_operacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_operacao_comentarios_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_operacoes: {
        Row: {
          atualizado_em: string
          cliente_id: string | null
          criado_em: string
          data_inicio: string | null
          descricao: string | null
          id: string
          originador_id: string | null
          prazo: string | null
          prioridade: string | null
          proximo_followup: string | null
          responsavel_id: string | null
          status: string
          tipo: string | null
          titulo: string
          valor: number | null
          valor_distribuido: number | null
          valor_estruturado: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cliente_id?: string | null
          criado_em?: string
          data_inicio?: string | null
          descricao?: string | null
          id?: string
          originador_id?: string | null
          prazo?: string | null
          prioridade?: string | null
          proximo_followup?: string | null
          responsavel_id?: string | null
          status?: string
          tipo?: string | null
          titulo: string
          valor?: number | null
          valor_distribuido?: number | null
          valor_estruturado?: number | null
        }
        Update: {
          atualizado_em?: string
          cliente_id?: string | null
          criado_em?: string
          data_inicio?: string | null
          descricao?: string | null
          id?: string
          originador_id?: string | null
          prazo?: string | null
          prioridade?: string | null
          proximo_followup?: string | null
          responsavel_id?: string | null
          status?: string
          tipo?: string | null
          titulo?: string
          valor?: number | null
          valor_distribuido?: number | null
          valor_estruturado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_operacoes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "crm_clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_operacoes_originador_id_fkey"
            columns: ["originador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_operacoes_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      departamentos: {
        Row: {
          cor: string
          criado_em: string | null
          icon: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          cor: string
          criado_em?: string | null
          icon: string
          id: string
          nome: string
        }
        Update: {
          cor?: string
          criado_em?: string | null
          icon?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      documentos: {
        Row: {
          atualizado_em: string | null
          autor_id: string
          criado_em: string | null
          deletado: boolean | null
          departamento_id: string
          gitbook_url: string | null
          id: string
          storage_path: string | null
          tamanho_bytes: number | null
          tipo: string
          titulo: string
          url_publica: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          autor_id: string
          criado_em?: string | null
          deletado?: boolean | null
          departamento_id: string
          gitbook_url?: string | null
          id?: string
          storage_path?: string | null
          tamanho_bytes?: number | null
          tipo: string
          titulo: string
          url_publica?: string | null
        }
        Update: {
          atualizado_em?: string | null
          autor_id?: string
          criado_em?: string | null
          deletado?: boolean | null
          departamento_id?: string
          gitbook_url?: string | null
          id?: string
          storage_path?: string | null
          tamanho_bytes?: number | null
          tipo?: string
          titulo?: string
          url_publica?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documentos_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      fin_produtos: {
        Row: {
          cor: string
          criado_em: string | null
          descricao: string | null
          id: string
          nome: string
          status: string | null
        }
        ComputedFields: never
        Insert: {
          cor?: string
          criado_em?: string | null
          descricao?: string | null
          id: string
          nome: string
          status?: string | null
        }
        Update: {
          cor?: string
          criado_em?: string | null
          descricao?: string | null
          id?: string
          nome?: string
          status?: string | null
        }
        Relationships: []
      }
      fin_snapshots: {
        Row: {
          atualizado_em: string | null
          aum_total: number
          classe: string
          competencia: string
          criado_em: string | null
          criado_por: string | null
          fonte: string | null
          id: string
          notas: string | null
          produto_id: string
          total_aportes: number
          total_resgates: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          aum_total?: number
          classe?: string
          competencia: string
          criado_em?: string | null
          criado_por?: string | null
          fonte?: string | null
          id?: string
          notas?: string | null
          produto_id: string
          total_aportes?: number
          total_resgates?: number
        }
        Update: {
          atualizado_em?: string | null
          aum_total?: number
          classe?: string
          competencia?: string
          criado_em?: string | null
          criado_por?: string | null
          fonte?: string | null
          id?: string
          notas?: string | null
          produto_id?: string
          total_aportes?: number
          total_resgates?: number
        }
        Relationships: [
          {
            foreignKeyName: "fin_snapshots_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fin_snapshots_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "fin_produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      fin_transacoes: {
        Row: {
          categoria: string
          competencia: string
          criado_em: string | null
          criado_por: string | null
          data: string
          descricao: string
          fonte: string | null
          id: string
          status: string | null
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          competencia: string
          criado_em?: string | null
          criado_por?: string | null
          data: string
          descricao: string
          fonte?: string | null
          id?: string
          status?: string | null
          tipo: string
          valor: number
        }
        Update: {
          categoria?: string
          competencia?: string
          criado_em?: string | null
          criado_por?: string | null
          data?: string
          descricao?: string
          fonte?: string | null
          id?: string
          status?: string | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "fin_transacoes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fluxos_aprovacao: {
        Row: {
          ativo: boolean | null
          criado_em: string | null
          criado_por: string
          departamento_id: string | null
          descricao: string | null
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          criado_em?: string | null
          criado_por: string
          departamento_id?: string | null
          descricao?: string | null
          id?: string
          nome: string
        }
        Update: {
          ativo?: boolean | null
          criado_em?: string | null
          criado_por?: string
          departamento_id?: string | null
          descricao?: string | null
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "fluxos_aprovacao_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fluxos_aprovacao_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      key_results: {
        Row: {
          atualizado_em: string | null
          criado_em: string | null
          descricao: string
          id: string
          metrica: string | null
          okr_id: string
          progresso: number | null
          status: string | null
          unidade: string | null
          valor_atual: number | null
          valor_inicial: number | null
          valor_meta: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          criado_em?: string | null
          descricao: string
          id?: string
          metrica?: string | null
          okr_id: string
          progresso?: number | null
          status?: string | null
          unidade?: string | null
          valor_atual?: number | null
          valor_inicial?: number | null
          valor_meta: number
        }
        Update: {
          atualizado_em?: string | null
          criado_em?: string | null
          descricao?: string
          id?: string
          metrica?: string | null
          okr_id?: string
          progresso?: number | null
          status?: string | null
          unidade?: string | null
          valor_atual?: number | null
          valor_inicial?: number | null
          valor_meta?: number
        }
        Relationships: [
          {
            foreignKeyName: "key_results_okr_id_fkey"
            columns: ["okr_id"]
            isOneToOne: false
            referencedRelation: "okrs"
            referencedColumns: ["id"]
          },
        ]
      }
      kr_snapshots: {
        Row: {
          comentario: string | null
          criado_em: string | null
          id: string
          kr_id: string
          registrado_por: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          comentario?: string | null
          criado_em?: string | null
          id?: string
          kr_id: string
          registrado_por: string
          valor: number
        }
        Update: {
          comentario?: string | null
          criado_em?: string | null
          id?: string
          kr_id?: string
          registrado_por?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "kr_snapshots_kr_id_fkey"
            columns: ["kr_id"]
            isOneToOne: false
            referencedRelation: "key_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kr_snapshots_kr_id_fkey"
            columns: ["kr_id"]
            isOneToOne: false
            referencedRelation: "v_key_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kr_snapshots_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens: {
        Row: {
          audio_duracao: number | null
          audio_url: string | null
          autor_id: string
          canal_id: string
          conteudo: string | null
          criado_em: string | null
          deletado: boolean | null
          editado: boolean | null
          editado_em: string | null
          id: string
          mencoes: string[] | null
          parent_id: string | null
          task_share_id: string | null
          thread_count: number | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          audio_duracao?: number | null
          audio_url?: string | null
          autor_id: string
          canal_id: string
          conteudo?: string | null
          criado_em?: string | null
          deletado?: boolean | null
          editado?: boolean | null
          editado_em?: string | null
          id?: string
          mencoes?: string[] | null
          parent_id?: string | null
          task_share_id?: string | null
          thread_count?: number | null
          tipo?: string
        }
        Update: {
          audio_duracao?: number | null
          audio_url?: string | null
          autor_id?: string
          canal_id?: string
          conteudo?: string | null
          criado_em?: string | null
          deletado?: boolean | null
          editado?: boolean | null
          editado_em?: string | null
          id?: string
          mencoes?: string[] | null
          parent_id?: string | null
          task_share_id?: string | null
          thread_count?: number | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_canal_id_fkey"
            columns: ["canal_id"]
            isOneToOne: false
            referencedRelation: "canais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "mensagens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_task_share_id_fkey"
            columns: ["task_share_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_task_share_id_fkey"
            columns: ["task_share_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes: {
        Row: {
          corpo: string | null
          criada_em: string | null
          entidade_id: string | null
          entidade_tipo: string | null
          id: string
          lida: boolean | null
          link_interno: string | null
          tipo: string
          titulo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          corpo?: string | null
          criada_em?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          lida?: boolean | null
          link_interno?: string | null
          tipo: string
          titulo: string
          usuario_id: string
        }
        Update: {
          corpo?: string | null
          criada_em?: string | null
          entidade_id?: string | null
          entidade_tipo?: string | null
          id?: string
          lida?: boolean | null
          link_interno?: string | null
          tipo?: string
          titulo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      okr_tarefas: {
        Row: {
          okr_id: string
          tarefa_id: string
        }
        ComputedFields: never
        Insert: {
          okr_id: string
          tarefa_id: string
        }
        Update: {
          okr_id?: string
          tarefa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "okr_tarefas_okr_id_fkey"
            columns: ["okr_id"]
            isOneToOne: false
            referencedRelation: "okrs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "okr_tarefas_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "okr_tarefas_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      okrs: {
        Row: {
          atualizado_em: string | null
          criado_em: string | null
          data_fim: string | null
          data_inicio: string | null
          departamento_id: string
          id: string
          periodo: string
          progresso: number | null
          responsavel_id: string
          titulo: string
          visibilidade: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          criado_em?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          departamento_id: string
          id?: string
          periodo: string
          progresso?: number | null
          responsavel_id: string
          titulo: string
          visibilidade?: string | null
        }
        Update: {
          atualizado_em?: string | null
          criado_em?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          departamento_id?: string
          id?: string
          periodo?: string
          progresso?: number | null
          responsavel_id?: string
          titulo?: string
          visibilidade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "okrs_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "okrs_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      permissoes: {
        Row: {
          criado_em: string | null
          departamento_id: string | null
          id: string
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          departamento_id?: string | null
          id?: string
          tipo: string
          usuario_id: string
        }
        Update: {
          criado_em?: string | null
          departamento_id?: string | null
          id?: string
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "permissoes_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permissoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_comentarios: {
        Row: {
          conteudo: string
          criado_em: string | null
          id: string
          parceiro_id: string
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          conteudo: string
          criado_em?: string | null
          id?: string
          parceiro_id: string
          tipo?: string
          usuario_id: string
        }
        Update: {
          conteudo?: string
          criado_em?: string | null
          id?: string
          parceiro_id?: string
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_comentarios_parceiro_id_fkey"
            columns: ["parceiro_id"]
            isOneToOne: false
            referencedRelation: "pipeline_parceiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_comentarios_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_contatos: {
        Row: {
          criado_em: string
          criado_por: string | null
          decisor: boolean
          email: string | null
          id: string
          nome: string
          papel: string | null
          parceiro_id: string
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          decisor?: boolean
          email?: string | null
          id?: string
          nome: string
          papel?: string | null
          parceiro_id: string
          telefone?: string | null
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          decisor?: boolean
          email?: string | null
          id?: string
          nome?: string
          papel?: string | null
          parceiro_id?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_contatos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_contatos_parceiro_id_fkey"
            columns: ["parceiro_id"]
            isOneToOne: false
            referencedRelation: "pipeline_parceiros"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_historico_distribuicao: {
        Row: {
          criado_em: string | null
          id: string
          observacao: string | null
          parceiro_id: string | null
          usuario_id: string | null
          valor_anterior: number | null
          valor_novo: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          id?: string
          observacao?: string | null
          parceiro_id?: string | null
          usuario_id?: string | null
          valor_anterior?: number | null
          valor_novo: number
        }
        Update: {
          criado_em?: string | null
          id?: string
          observacao?: string | null
          parceiro_id?: string | null
          usuario_id?: string | null
          valor_anterior?: number | null
          valor_novo?: number
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_historico_distribuicao_parceiro_id_fkey"
            columns: ["parceiro_id"]
            isOneToOne: false
            referencedRelation: "pipeline_parceiros"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_parceiros: {
        Row: {
          administradora_apex: boolean
          api_em_uso: boolean
          atualizado_em: string | null
          aum: number | null
          bloqueio_contratual: boolean | null
          classificacao: string
          contrato_assinado: boolean
          criado_em: string | null
          data_inicial: string | null
          despesas: number | null
          estimativa_lancamento: string | null
          fee_parceiro: number | null
          forecast_anual: number | null
          forecast_ytd: number | null
          gargalo: string | null
          id: string
          impacto: string | null
          modulos_infra: string[]
          nda_assinado: boolean | null
          observacoes: string | null
          ordem: number | null
          originador: string | null
          parceiro: string
          produto: string
          proximos_passos: string | null
          responsavel_nome: string | null
          status: string
          trilha: string
          usa_software_rise: boolean
          valor_distribuido: number | null
        }
        ComputedFields: never
        Insert: {
          administradora_apex?: boolean
          api_em_uso?: boolean
          atualizado_em?: string | null
          aum?: number | null
          bloqueio_contratual?: never
          classificacao: string
          contrato_assinado?: boolean
          criado_em?: string | null
          data_inicial?: string | null
          despesas?: number | null
          estimativa_lancamento?: string | null
          fee_parceiro?: number | null
          forecast_anual?: number | null
          forecast_ytd?: number | null
          gargalo?: string | null
          id?: string
          impacto?: string | null
          modulos_infra?: string[]
          nda_assinado?: boolean | null
          observacoes?: string | null
          ordem?: number | null
          originador?: string | null
          parceiro: string
          produto: string
          proximos_passos?: string | null
          responsavel_nome?: string | null
          status?: string
          trilha?: string
          usa_software_rise?: boolean
          valor_distribuido?: number | null
        }
        Update: {
          administradora_apex?: boolean
          api_em_uso?: boolean
          atualizado_em?: string | null
          aum?: number | null
          bloqueio_contratual?: never
          classificacao?: string
          contrato_assinado?: boolean
          criado_em?: string | null
          data_inicial?: string | null
          despesas?: number | null
          estimativa_lancamento?: string | null
          fee_parceiro?: number | null
          forecast_anual?: number | null
          forecast_ytd?: number | null
          gargalo?: string | null
          id?: string
          impacto?: string | null
          modulos_infra?: string[]
          nda_assinado?: boolean | null
          observacoes?: string | null
          ordem?: number | null
          originador?: string | null
          parceiro?: string
          produto?: string
          proximos_passos?: string | null
          responsavel_nome?: string | null
          status?: string
          trilha?: string
          usa_software_rise?: boolean
          valor_distribuido?: number | null
        }
        Relationships: []
      }
      preferencias_notificacao: {
        Row: {
          atualizado_em: string | null
          preferencias: Json | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          preferencias?: Json | null
          usuario_id: string
        }
        Update: {
          atualizado_em?: string | null
          preferencias?: Json | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preferencias_notificacao_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          atualizado_em: string | null
          avatar_url: string | null
          cargo: string | null
          criado_em: string | null
          departamento_id: string | null
          id: string
          nome: string
          tema: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          avatar_url?: string | null
          cargo?: string | null
          criado_em?: string | null
          departamento_id?: string | null
          id: string
          nome: string
          tema?: string | null
        }
        Update: {
          atualizado_em?: string | null
          avatar_url?: string | null
          cargo?: string | null
          criado_em?: string | null
          departamento_id?: string | null
          id?: string
          nome?: string
          tema?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      status_config: {
        Row: {
          cor: string
          criado_em: string | null
          departamento_id: string | null
          eh_final: boolean | null
          id: string
          label: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          cor: string
          criado_em?: string | null
          departamento_id?: string | null
          eh_final?: boolean | null
          id?: string
          label: string
          ordem: number
        }
        Update: {
          cor?: string
          criado_em?: string | null
          departamento_id?: string | null
          eh_final?: boolean | null
          id?: string
          label?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "status_config_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      subtarefas: {
        Row: {
          concluida: boolean | null
          criado_em: string | null
          id: string
          ordem: number | null
          responsavel_id: string | null
          tarefa_id: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          concluida?: boolean | null
          criado_em?: string | null
          id?: string
          ordem?: number | null
          responsavel_id?: string | null
          tarefa_id: string
          titulo: string
        }
        Update: {
          concluida?: boolean | null
          criado_em?: string | null
          id?: string
          ordem?: number | null
          responsavel_id?: string | null
          tarefa_id?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "subtarefas_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtarefas_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtarefas_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_links: {
        Row: {
          criado_em: string | null
          id: string
          tarefa_id: string
          tipo: string | null
          titulo: string
          url: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          id?: string
          tarefa_id: string
          tipo?: string | null
          titulo: string
          url: string
        }
        Update: {
          criado_em?: string | null
          id?: string
          tarefa_id?: string
          tipo?: string | null
          titulo?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_links_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_links_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_papeis: {
        Row: {
          criado_em: string | null
          id: string
          papel: string
          tarefa_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          id?: string
          papel: string
          tarefa_id: string
          usuario_id: string
        }
        Update: {
          criado_em?: string | null
          id?: string
          papel?: string
          tarefa_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_papeis_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_papeis_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "v_tarefas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_papeis_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_recorrencias: {
        Row: {
          antecedencia_dias: number
          ativo: boolean
          atualizado_em: string
          criado_em: string
          criado_por: string
          data_fim: string | null
          data_inicio: string
          departamento_id: string
          descricao: string | null
          dia_mes: number | null
          dia_semana: number | null
          frequencia: string
          id: string
          prioridade: string
          proxima_geracao: string
          responsavel_id: string | null
          tags: string[] | null
          tipo: string | null
          titulo: string
          visibilidade: string
        }
        ComputedFields: never
        Insert: {
          antecedencia_dias?: number
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por: string
          data_fim?: string | null
          data_inicio?: string
          departamento_id: string
          descricao?: string | null
          dia_mes?: number | null
          dia_semana?: number | null
          frequencia: string
          id?: string
          prioridade?: string
          proxima_geracao: string
          responsavel_id?: string | null
          tags?: string[] | null
          tipo?: string | null
          titulo: string
          visibilidade?: string
        }
        Update: {
          antecedencia_dias?: number
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          criado_por?: string
          data_fim?: string | null
          data_inicio?: string
          departamento_id?: string
          descricao?: string | null
          dia_mes?: number | null
          dia_semana?: number | null
          frequencia?: string
          id?: string
          prioridade?: string
          proxima_geracao?: string
          responsavel_id?: string | null
          tags?: string[] | null
          tipo?: string | null
          titulo?: string
          visibilidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_recorrencias_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_recorrencias_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_recorrencias_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_templates: {
        Row: {
          atualizado_em: string | null
          criado_em: string | null
          criado_por: string
          departamento_id: string | null
          descricao: string | null
          fluxo_aprovacao_id: string | null
          id: string
          nome: string
          prioridade: string | null
          sla_dias: number | null
          tags: string[] | null
          tipo: string | null
          usos: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string | null
          criado_em?: string | null
          criado_por: string
          departamento_id?: string | null
          descricao?: string | null
          fluxo_aprovacao_id?: string | null
          id?: string
          nome: string
          prioridade?: string | null
          sla_dias?: number | null
          tags?: string[] | null
          tipo?: string | null
          usos?: number | null
        }
        Update: {
          atualizado_em?: string | null
          criado_em?: string | null
          criado_por?: string
          departamento_id?: string | null
          descricao?: string | null
          fluxo_aprovacao_id?: string | null
          id?: string
          nome?: string
          prioridade?: string | null
          sla_dias?: number | null
          tags?: string[] | null
          tipo?: string | null
          usos?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_templates_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_templates_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_templates_fluxo_aprovacao_id_fkey"
            columns: ["fluxo_aprovacao_id"]
            isOneToOne: false
            referencedRelation: "fluxos_aprovacao"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefas: {
        Row: {
          aprovacao_id: string | null
          atualizado_em: string | null
          concluido_em: string | null
          criado_em: string | null
          criado_por: string
          data_inicio: string | null
          deletado: boolean | null
          departamento_id: string
          descricao: string | null
          id: string
          prazo: string | null
          prioridade: string
          progresso: number | null
          recorrencia_id: string | null
          responsavel_id: string | null
          status: string
          tags: string[] | null
          template_id: string | null
          tipo: string | null
          titulo: string
          visibilidade: string
        }
        ComputedFields: never
        Insert: {
          aprovacao_id?: string | null
          atualizado_em?: string | null
          concluido_em?: string | null
          criado_em?: string | null
          criado_por: string
          data_inicio?: string | null
          deletado?: boolean | null
          departamento_id: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          prioridade?: string
          progresso?: number | null
          recorrencia_id?: string | null
          responsavel_id?: string | null
          status?: string
          tags?: string[] | null
          template_id?: string | null
          tipo?: string | null
          titulo: string
          visibilidade?: string
        }
        Update: {
          aprovacao_id?: string | null
          atualizado_em?: string | null
          concluido_em?: string | null
          criado_em?: string | null
          criado_por?: string
          data_inicio?: string | null
          deletado?: boolean | null
          departamento_id?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          prioridade?: string
          progresso?: number | null
          recorrencia_id?: string | null
          responsavel_id?: string | null
          status?: string
          tags?: string[] | null
          template_id?: string | null
          tipo?: string | null
          titulo?: string
          visibilidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_tarefas_aprovacao"
            columns: ["aprovacao_id"]
            isOneToOne: false
            referencedRelation: "aprovacao_instancias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_recorrencia_id_fkey"
            columns: ["recorrencia_id"]
            isOneToOne: false
            referencedRelation: "tarefa_recorrencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tarefa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      template_favoritos: {
        Row: {
          criado_em: string | null
          template_id: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          template_id: string
          usuario_id: string
        }
        Update: {
          criado_em?: string | null
          template_id?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_favoritos_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tarefa_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "template_favoritos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      template_links: {
        Row: {
          id: string
          template_id: string
          tipo: string | null
          titulo: string
          url: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          template_id: string
          tipo?: string | null
          titulo: string
          url: string
        }
        Update: {
          id?: string
          template_id?: string
          tipo?: string | null
          titulo?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_links_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tarefa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      template_subtarefas: {
        Row: {
          id: string
          ordem: number
          responsavel_papel: string | null
          template_id: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          ordem: number
          responsavel_papel?: string | null
          template_id: string
          titulo: string
        }
        Update: {
          id?: string
          ordem?: number
          responsavel_papel?: string | null
          template_id?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_subtarefas_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tarefa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          atualizado_em: string
          criado_em: string
          departamento_id: string | null
          descricao: string | null
          id: string
          prazo: string | null
          prioridade: string
          reportado_por: string | null
          resolvido_em: string | null
          responsavel_id: string | null
          status: string
          tipo: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          departamento_id?: string | null
          descricao?: string | null
          id?: string
          prazo?: string | null
          prioridade?: string
          reportado_por?: string | null
          resolvido_em?: string | null
          responsavel_id?: string | null
          status?: string
          tipo?: string
          titulo: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          departamento_id?: string | null
          descricao?: string | null
          id?: string
          prazo?: string | null
          prioridade?: string
          reportado_por?: string | null
          resolvido_em?: string | null
          responsavel_id?: string | null
          status?: string
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_reportado_por_fkey"
            columns: ["reportado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_key_results: {
        Row: {
          atualizado_em: string | null
          criado_em: string | null
          descricao: string | null
          id: string | null
          metrica: string | null
          okr_id: string | null
          okr_titulo: string | null
          periodo: string | null
          progresso: number | null
          status: string | null
          status_calculado: string | null
          unidade: string | null
          valor_atual: number | null
          valor_inicial: number | null
          valor_meta: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "key_results_okr_id_fkey"
            columns: ["okr_id"]
            isOneToOne: false
            referencedRelation: "okrs"
            referencedColumns: ["id"]
          },
        ]
      }
      v_tarefas: {
        Row: {
          aprovacao_id: string | null
          atualizado_em: string | null
          criado_em: string | null
          criado_por: string | null
          data_inicio: string | null
          deletado: boolean | null
          departamento_cor: string | null
          departamento_id: string | null
          departamento_nome: string | null
          descricao: string | null
          id: string | null
          prazo: string | null
          prioridade: string | null
          progresso: number | null
          responsavel_avatar: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          status: string | null
          subtarefas_concluidas: number | null
          tags: string[] | null
          template_id: string | null
          tipo: string | null
          titulo: string | null
          total_anexos: number | null
          total_comentarios: number | null
          total_subtarefas: number | null
          visibilidade: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "fk_tarefas_aprovacao"
            columns: ["aprovacao_id"]
            isOneToOne: false
            referencedRelation: "aprovacao_instancias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "tarefa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      excluir_documento: {
        Args: { p_documento_id: string }
        Returns: undefined
      }
      excluir_tarefa: { Args: { p_tarefa_id: string }; Returns: undefined }
      fn_gerar_tarefas_recorrentes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_proxima_ocorrencia: {
        Args: {
          p_apos: string
          p_dia_mes: number
          p_dia_semana: number
          p_frequencia: string
        }
        Returns: string
      }
      gerar_tarefa_recorrencia_agora: {
        Args: { p_recorrencia_id: string }
        Returns: {
          aprovacao_id: string | null
          atualizado_em: string | null
          criado_em: string | null
          criado_por: string
          data_inicio: string | null
          deletado: boolean | null
          departamento_id: string
          descricao: string | null
          id: string
          prazo: string | null
          prioridade: string
          progresso: number | null
          recorrencia_id: string | null
          responsavel_id: string | null
          status: string
          tags: string[] | null
          template_id: string | null
          tipo: string | null
          titulo: string
          visibilidade: string
        }
        SetofOptions: {
          from: "*"
          to: "tarefas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_or_create_canal_departamento: {
        Args: { dept_id: string; uid: string }
        Returns: string
      }
      get_or_create_canal_p2p: {
        Args: { uid1: string; uid2: string }
        Returns: string
      }
      has_dept_access: {
        Args: { dept_id: string; user_id: string }
        Returns: boolean
      }
      is_admin: { Args: { user_id: string }; Returns: boolean }
      is_canal_membro: { Args: { p_canal_id: string }; Returns: boolean }
      retomar_tarefa_recorrencia: {
        Args: { p_recorrencia_id: string }
        Returns: {
          antecedencia_dias: number
          ativo: boolean
          atualizado_em: string
          criado_em: string
          criado_por: string
          data_fim: string | null
          data_inicio: string
          departamento_id: string
          descricao: string | null
          dia_mes: number | null
          dia_semana: number | null
          frequencia: string
          id: string
          prioridade: string
          proxima_geracao: string
          responsavel_id: string | null
          tags: string[] | null
          tipo: string | null
          titulo: string
          visibilidade: string
        }
        SetofOptions: {
          from: "*"
          to: "tarefa_recorrencias"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

// =============================================================================
// Tipos de conveniência para uso nos componentes
// =============================================================================
export type Profile         = Database["public"]["Tables"]["profiles"]["Row"];
export type Departamento    = Database["public"]["Tables"]["departamentos"]["Row"];
export type Tarefa          = Database["public"]["Tables"]["tarefas"]["Row"];
export type TarefaInsert    = Database["public"]["Tables"]["tarefas"]["Insert"];
export type TarefaUpdate    = Database["public"]["Tables"]["tarefas"]["Update"];
export type Subtarefa       = Database["public"]["Tables"]["subtarefas"]["Row"];
export type TarefaLink      = Database["public"]["Tables"]["tarefa_links"]["Row"];
export type TarefaPapel     = Database["public"]["Tables"]["tarefa_papeis"]["Row"];
export type Comentario      = Database["public"]["Tables"]["comentarios"]["Row"];
export type Anexo           = Database["public"]["Tables"]["anexos"]["Row"];
export type Atividade       = Database["public"]["Tables"]["atividades"]["Row"];
export type OKR             = Database["public"]["Tables"]["okrs"]["Row"];
export type KeyResult       = Database["public"]["Tables"]["key_results"]["Row"];
export type KRSnapshot      = Database["public"]["Tables"]["kr_snapshots"]["Row"];
export type Documento       = Database["public"]["Tables"]["documentos"]["Row"];
export type Canal           = Database["public"]["Tables"]["canais"]["Row"];
export type Mensagem        = Database["public"]["Tables"]["mensagens"]["Row"];
export type Notificacao     = Database["public"]["Tables"]["notificacoes"]["Row"];
export type StatusConfig    = Database["public"]["Tables"]["status_config"]["Row"];

// Tarefa com joins da view v_tarefas
export type TarefaCompleta = Tarefa & {
  responsavel_nome: string | null;
  responsavel_avatar: string | null;
  departamento_nome: string;
  departamento_cor: string;
  total_subtarefas: number;
  subtarefas_concluidas: number;
  total_comentarios: number;
  total_anexos: number;
};
