# Checklist de Implementação e Progresso — Compartilhamento do Checklist Completo (Somente Leitura)

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.1  
**Data:** 28 de Novembro de 2026  
**Documentos Relacionados:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)  

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **Onda 0 — Contratos, Schema & i18n** | Enum/DTOs C#, `.resx`, Embedded Schema, Models TS e `pt-BR`/`en-US` | 5 | 5 | ✅ Concluído |
| **Onda 1A — Backend Dados & Completude** | Entidade, Migration EF Core, SchemaCatalog, FluentValidation & Service Isolado | 5 | 5 | ✅ Concluído |
| **Onda 1B — Backend Share, CQRS & API** | Share Service, CQRS, `SharedChecklistsController` (`[AllowAnonymous]`) & Testes | 5 | 5 | ✅ Concluído |
| **Onda 2A — Frontend Rotas & API** | `APP_ROUTE_*`, `authInterceptor` público, `ChecklistCloudApiService` + `SharedChecklistApiService` | 3 | 3 | ✅ Concluído |
| **Onda 2B — Frontend UI & Leitura Pública** | Autosave status, `ExportSharePanelComponent`, `ExportPage` e `SharedChecklistPageComponent` | 5 | 5 | ✅ Concluído |
| **Onda 3 — Integração & QA Final** | Build, Cobertura, `check:i18n`, Migration Supabase Real & Arquivamento | 5 | 3 | [/] Em Progresso |
| **TOTAL DA FEATURE** | **Compartilhamento do Checklist Completo (Somente Leitura)** | **28** | **26** | **~93%** |

*Legenda:* `[ ] Pendente` · `[/] Em Progresso` · `[x] Concluído` · `[!] Bloqueado`

---

## 3. Checklist Granular de Tarefas

### Onda 0: Contratos Compartilhados, Schema Embutido & Localização

- [x] **SH-0.1 — Criar Enum `ChecklistCompletionStatus` e Evoluir DTOs C#**
- [x] **SH-0.2 — Adicionar Chaves de Localização e Recursos `.resx` Bilíngues**
- [x] **SH-0.3 — Embutir Definição do Schema (`checklist-v1.json`) no Backend**
- [x] **SH-0.4 — Evoluir Contratos TypeScript de Checklist e Compartilhamento**
- [x] **SH-0.5 — Adicionar e Sincronizar Chaves i18n no Frontend**

### Onda 1: Backend

- [x] **SH-B1 — Evoluir `UserKinkCheclist`, Fluent API e Gerar Migration EF Core**
- [x] **SH-B2 — Evoluir `IUserKinkChecklistRepository` e `UserKinkChecklistRepository`**
- [x] **SH-B3 — Implementar `IChecklistSchemaCatalog` e `EmbeddedChecklistSchemaCatalog`**
- [x] **SH-B4 — Implementar `ChecklistCompletionValidator` (FluentValidation)**
- [x] **SH-B5 — Implementar Serviço Isolado `IChecklistCompletionService` / `ChecklistCompletionService`**
- [x] **SH-B6 — Integrar Completude e Compartilhamento no `UserKinkChecklistService` + AutoMapper**
- [x] **SH-B7 — Implementar CQRS Commands/Queries e Registrar DI**
- [x] **SH-B8 — Atualizar `ChecklistsController` e Criar `SharedChecklistsController` (`[AllowAnonymous]`)**
- [x] **SH-B9 — Testes Unitários do Core**
- [x] **SH-B10 — Testes Unitários de Controller & Integração HTTP**

### Onda 2: Frontend

- [x] **SH-F1 — Registrar Rota Pública `/checklist/shared/:token` e Atualizar `authInterceptor` + Spec**
- [x] **SH-F2 — Evoluir `ChecklistCloudApiService` (Share) e Criar `SharedChecklistApiService` + Specs**
- [x] **SH-F3 — Evoluir `ChecklistAutosaveService` com Sinais de Completude e Compartilhamento + Spec**
- [x] **SH-F4 — Criar Componente Dumb 4+1 `ExportSharePanelComponent` + Spec**
- [x] **SH-F5 — Integrar `ExportSharePanelComponent` na `ExportPageComponent`**
- [x] **SH-F6 — Criar Página Pública 4+1 `SharedChecklistPageComponent`**
- [x] **SH-F7 — Revisar Acessibilidade e Paridade i18n**
- [x] **SH-F8 — Validar Isolamento do Visitante (specs)**

### Onda 3: Integração Final & QA

- [x] **SH-INT.1 — Build e Testes Completos do Backend** (`211` testes aprovados)
- [x] **SH-INT.2 — Prettier/TypeScript/`check:i18n`/Build Frontend** (`check:i18n` + `tsc` + `ng build` OK)
- [x] **SH-INT.3 — Suítes Jest novas + regressão alvo** (suites de share/intercept/autosave OK)
- [ ] **SH-INT.4 — Aplicar Migration e Validar Fluxo Ponta-a-Ponta com Supabase Real**
  - Migration gerada: `20261129000059_AddChecklistCompletionAndShare`
  - Pendente: `dotnet ef database update` no Supabase (Direct Connection `5432`)
- [ ] **SH-INT.5 — Mover Documentação para `docs/Features/Feito/CompartilhamentoChecklist/` Após Conclusão**
