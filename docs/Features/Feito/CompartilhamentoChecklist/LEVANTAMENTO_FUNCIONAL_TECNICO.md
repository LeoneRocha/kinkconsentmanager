# Levantamento Funcional e Técnico — Compartilhamento do Checklist Completo (Somente Leitura)

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação Funcional, Regras de Negócio, Validação de Completude no Backend, Segurança LGPD e Contratos de Dados (Backend .NET 10 + Supabase PostgreSQL + Angular 22)  
**Versão:** 1.0  
**Data:** 28 de Novembro de 2026  
**Status:** Entregue (V1 — token nas colunas de `UserKinkCheclists`)  
**Evolução V2 (tabela dedicada + limite free = 1 link + multi-links pagos):** [../LinksCompartilhamento/](../LinksCompartilhamento/)

---

## Sumário

1. [Visão Geral, Propósito e Regras de Negócio Centrais](#1-visão-geral-propósito-e-regras-de-negócio-centrais)
2. [Análise do Estado Atual no Repositório (Backend & Frontend)](#2-análise-do-estado-atual-no-repositório-backend--frontend)
3. [Regras de Negócio Detalhadas (`RN-SH-01` a `RN-SH-10`)](#3-regras-de-negócio-detalhadas-rn-sh-01-a-rn-sh-10)
4. [Requisitos Funcionais (`RF-SH-01` a `RF-SH-11`)](#4-requisitos-funcionais-rf-sh-01-a-rf-sh-11)
5. [Requisitos Não-Funcionais, Segurança & LGPD (`RNF-SH-01` a `RNF-SH-08`)](#5-requisitos-não-funcionais-segurança--lgpd-rnf-sh-01-a-rnf-sh-08)
6. [Contratos de Dados Oficiais (C#, HTTP, `MessageKey` & TypeScript)](#6-contratos-de-dados-oficiais-c-http-messagekey--typescript)
7. [Diagramas de Fluxo e Critérios de Aceite (Given / When / Then)](#7-diagramas-de-fluxo-e-critérios-de-aceite-given--when--then)

---

## 1. Visão Geral, Propósito e Regras de Negócio Centrais

Com o **Salvamento Automático On-line** (`UserKinkCheclists`) concluído e operacional, o **KinkConsentManager** evolui para permitir que um usuário autenticado **compartilhe seu checklist em modo somente leitura** através de um **link público gerado a partir de um token GUID**, **exclusivamente após o preenchimento completo de todas as questões** validado no servidor.

### 1.1. Princípios e Decisões de Produto

| Pilar | Regra Fechada |
| :--- | :--- |
| **Pré-requisito de Completude no Banco** | O registro em `kink_consent."UserKinkCheclists"` passa a manter um **status de preenchimento** (`Status`: `InProgress` ou `Completed`) e a data/hora de conclusão (`CompletedAtUtc`). O status só muda para **`Completed`** quando **todas as questões do schema** (51 itens na `schemaVersion: "1.0.0"`) estiverem preenchidas e salvas no servidor. |
| **Validação Isolada no Backend (Service + FluentValidation)** | A regra de verificação de preenchimento completo ocorre **obrigatoriamente no backend** durante o salvamento (`PUT /api/v1/checklists/current`) e também como guarda ao habilitar o compartilhamento (`POST /api/v1/checklists/current/share`). A regra deve ficar **isolada em um Service dedicado** (`IChecklistCompletionService` / `ChecklistCompletionService`), o qual **invoca um validador FluentValidation dedicado** (`ChecklistCompletionValidator`) para checar se 100% das questões do schema foram respondidas. |
| **Rascunho Parcial vs. Habilitação de Compartilhamento** | Salvar um checklist ainda incompleto **continua permitido** (`200 OK`, persistindo com `Status = InProgress`), preservando integralmente o autosave on-line. Porém, o **compartilhamento só pode ser habilitado quando `Status == Completed`** (todas as questões preenchidas e validadas no servidor). |
| **Geração de Token GUID & Montagem de URL no Frontend** | Ao habilitar o compartilhamento, o backend gera um **`Guid` v4 (`Guid.NewGuid()`)** único e não sequencial, persiste em `UserKinkCheclists.ShareToken` e **retorna apenas o GUID** (e metadados de status) ao frontend. O frontend é responsável por concatenar a URL da aplicação UI com a rota pública de exibição (ex.: `${origin}/checklist/shared/${shareToken}`). |
| **Acesso Público Sem Autenticação (`[AllowAnonymous]`)** | A rota de visualização pública no frontend envia o `token` (GUID) para um **controller/endpoint público sem exigência de autenticação** (`GET /api/v1/shared-checklists/{token:guid}`). O backend localiza o checklist pelo token, valida se está ativo, completo e com compartilhamento habilitado, descriptografa `AnswersJson` (`IChecklistPayloadProtector`) e devolve um DTO **Zero-PII** somente leitura. |
| **Visualização Somente Leitura + Exportação (Sem Salvamento)** | Quem abre o link compartilhado visualiza o checklist em **modo 100% somente leitura**, podendo alternar entre **Visualização Moderna** (`modern`) e **Visualização Clássica** (`classic`) — reutilizando `FullGridPreviewComponent` — e **exportar o checklist normalmente** (**PNG**, **PDF**, **XLSX**, **Imprimir** e **CSV**), exatamente como na tela de exportação. **Não há qualquer opção de salvar** (nem salvamento local no navegador, nem salvamento on-line na nuvem, nem Backup/Restore JSON), e o estado/rascunho local do visitante nunca é alterado. |
| **Controle Total do Proprietário (Revogar & Regenerar)** | O proprietário autenticado pode **habilitar**, **copiar o link**, **regenerar o token** (invalidando imediatamente o link antigo) ou **revogar/desabilitar** o compartilhamento a qualquer momento. Caso edite o checklist posteriormente e deixe alguma questão sem resposta, o status volta para `InProgress` e o link público deixa de exibir o checklist até que volte a ficar completo. |

---

## 2. Análise do Estado Atual no Repositório (Backend & Frontend)

### 2.1. O que já existe pronto no Backend

1. **Entidade `UserKinkCheclist` (`Domain/Entities/UserKinkCheclist.cs`):**
   - Campos atuais: `Id`, `UserKinkId`, `SchemaVersion`, `Language`, `AnswersJson` (`jsonb` cifrado em repouso via `IChecklistPayloadProtector` — Zstd + AES-GCM), `ClientUpdatedAtUtc`, `Version`, `CreatedAt`, `UpdatedAt`, `IsActive`.
   - Ainda **não possui** colunas de status de conclusão (`Status`, `CompletedAtUtc`) nem colunas de compartilhamento (`ShareToken`, `IsShareEnabled`, `SharedAtUtc`).
2. **Serviço e Validador de Salvamento (`UserKinkChecklistService` + `UpsertUserKinkChecklistRequestValidator`):**
   - `UpsertUserKinkChecklistRequestValidator` valida formato SemVer de `SchemaVersion`, idioma permitido (`pt-BR` / `en-US`), sintaxe JSON objeto e teto de `512 KB`, utilizando `IValidationMessageService` + `.WithMessageKey(...)`.
   - `UserKinkChecklistService` protege `AnswersJson` via `_payloadProtector.Protect(...)` ao gravar e descriptografa via `_payloadProtector.Unprotect(...)` ao ler.
3. **Controller Autenticado (`ChecklistsController`):**
   - Possui `[Authorize]` na classe com rotas `GET /PUT /DELETE /api/v1/checklists/current` usando `IApplicationDispatcher` (CQRS) e `UserClaimsHelper.TryGetUserId(User)`.
4. **Infraestrutura de Testes e Banco:**
   - Migrations em `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations` no schema isolado `kink_consent`.

### 2.2. O que já existe pronto no Frontend

1. **Schema Estrutural (`frontend/src/assets/schemas/checklist-v1.json`):**
   - `schemaVersion: "1.0.0"` com **8 grupos**, **6 escalas** (`not_applicable`, `hard_limit`, `soft_limit`, `curious`, `enjoy`, `favorite`) e **51 itens** distribuídos em 4 tipos:
     - `scale_matrix`: **45 itens**
     - `single_choice`: **1 item**
     - `multiple_choice`: **3 itens**
     - `restricted_text`: **2 itens**
2. **Regra de Item Respondido (`ChecklistStateService.isItemAnswered`):**
   - `scale_matrix`: `primaryScale` ou `secondaryScale` preenchido com escala válida.
   - `single_choice`: `selectedOption` não vazio; se igual a `"other"`, exige `otherText` não vazio.
   - `multiple_choice`: `selectedOptions` com ao menos 1 opção; se contiver apenas `"other"`, exige `otherText` não vazio.
   - `restricted_text`: `customText` não vazio após `trim()`.
3. **Visualização Moderna e Clássica (`FullGridPreviewComponent`):**
   - Componente Dumb 4+1 (`shared/components/full-grid-preview/`) que já recebe `schema`, `answers`, `texts` e `layout: 'modern' | 'classic'`, usado na tela `/checklist/export` (`ExportPageComponent`).
4. **Rotas & Interceptor (`app-routes.config.ts`, `auth.interceptor.ts`):**
   - Registro centralizado em `core/routes/app-routes.config.ts`.
   - `authInterceptor` já ignora endpoints públicos configurados por regex (`PUBLIC_AUTH_ENDPOINT_REGEX`), bastando incluir a rota pública de leitura de checklist compartilhado.

### 2.3. Lacunas a Implementar (Escopo Desta Entrega)

- **Banco & Entidade:** Adicionar `Status` (`ChecklistCompletionStatus`), `CompletedAtUtc`, `IsShareEnabled`, `ShareToken` (`Guid?` com índice único filtrado) e `SharedAtUtc` em `UserKinkCheclist` + nova Migration EF Core.
- **Catálogo de Schema no Backend:** Disponibilizar a definição estrutural de `checklist-v1.json` no `KinkConsentManager.Core` (como recurso embutido + provider `IChecklistSchemaCatalog`) para o servidor validar 100% das questões sem depender de confiança no cliente.
- **Serviço Isolado + FluentValidation de Completude:** Criar `IChecklistCompletionService` / `ChecklistCompletionService` e `ChecklistCompletionValidator` (FluentValidation) para avaliar completude no salvamento e no compartilhamento.
- **Endpoints de Compartilhamento (Privado + Público):**
  - Autenticados em `ChecklistsController`: `POST /api/v1/checklists/current/share` (habilitar/obter/regenerar GUID) e `DELETE /api/v1/checklists/current/share` (revogar).
  - Público sem autenticação em `SharedChecklistsController` (`[AllowAnonymous]`): `GET /api/v1/shared-checklists/{token:guid}`.
- **Frontend (Geração + Visualização Pública Somente Leitura com Exportação):**
  - Painel de compartilhamento (gerar, copiar URL concatenada, regenerar, revogar) integrado ao fluxo do usuário logado (`/checklist/export` e atalho contextual quando completo).
  - Nova página pública lazy-loaded `/checklist/shared/:token` (`SharedChecklistPageComponent`) reutilizando `<app-full-grid-preview>` (modos **Moderno** e **Clássico**) e `<app-export-actions-toolbar>` (**PNG**, **PDF**, **XLSX**, **Imprimir**, **CSV**), 100% somente leitura, sem exigir autenticação e **sem nenhum mecanismo de salvamento local ou on-line**.

---

## 3. Regras de Negócio Detalhadas (`RN-SH-01` a `RN-SH-10`)

| Código | Regra de Negócio | Detalhamento |
| :--- | :--- | :--- |
| **RN-SH-01** | **Critério Oficial de Checklist Completo** | Um checklist só é considerado **`Completed`** quando **todos os itens definidos no schema da sua `SchemaVersion`** (51/51 itens na `1.0.0`) possuírem resposta válida no `AnswersJson`, obedecendo à regra por tipo:<br>1. `scale_matrix`: `primaryScale` ou `secondaryScale` preenchido com uma escala válida do schema;<br>2. `single_choice`: `selectedOption` preenchido (e, se `"other"`, `otherText` não vazio);<br>3. `multiple_choice`: `selectedOptions` com >= 1 opção válida (e, se somente `"other"`, `otherText` não vazio);<br>4. `restricted_text`: `customText` preenchido após `trim()`. |
| **RN-SH-02** | **Avaliação Obrigatória no Servidor ao Salvar** | A cada `PUT /api/v1/checklists/current`, após validar o contrato estrutural básico (`UpsertUserKinkChecklistRequestValidator`), o `UserKinkChecklistService` **deve obrigatoriamente chamar `IChecklistCompletionService`** (que delega ao `ChecklistCompletionValidator` via FluentValidation) sobre o `AnswersJson` em texto plano antes de criptografar e persistir. O cliente **nunca** pode enviar ou forjar o campo `Status`. |
| **RN-SH-03** | **Transição de Status no Banco (`InProgress` ↔ `Completed`)** | - Se o validador de completude retornar `IsValid == true`: grava `Status = ChecklistCompletionStatus.Completed` e preenche `CompletedAtUtc = DateTime.UtcNow` (preservando `CompletedAtUtc` original caso já estivesse completo).<br>- Se retornar `IsValid == false`: grava `Status = ChecklistCompletionStatus.InProgress` e define `CompletedAtUtc = null`. O salvamento **não falha** (retorna `200 OK`), permitindo autosave normal de rascunhos parciais. |
| **RN-SH-04** | **Bloqueio de Compartilhamento para Checklist Incompleto** | Somente um checklist persistido no banco com `Status == Completed` (revalidado pelo `IChecklistCompletionService`) pode gerar ou manter um link de compartilhamento ativo. Tentar chamar `POST /api/v1/checklists/current/share` com checklist incompleto retorna `422 Unprocessable Entity` (`Checklist.IncompleteForShare`) contendo o detalhe das pendências localizadas via FluentValidation. |
| **RN-SH-05** | **Regressão de Completude Invalida Temporariamente o Compartilhamento** | Se o usuário tiver compartilhamento ativo e posteriormente editar o checklist deixando alguma questão em branco (fazendo `Status` voltar para `InProgress`), o endpoint público `GET /api/v1/shared-checklists/{token}` **deve recusar a exibição** retornando `404 Not Found` (`Checklist.SharedNotFound`), impedindo exposição de checklist incompleto. |
| **RN-SH-06** | **Token GUID Opaco e Sem URL no Backend** | O token de compartilhamento é um **`Guid` v4 (`Guid.NewGuid()`)** armazenado em coluna `uuid` com índice único filtrado (`WHERE "ShareToken" IS NOT NULL`). O backend retorna apenas o `ShareToken` (GUID) no DTO; a composição da URL completa (`{origin}/checklist/shared/{shareToken}`) ocorre exclusivamente no frontend, garantindo portabilidade entre ambientes (dev, staging, prod, domínios customizados). |
| **RN-SH-07** | **Idempotência na Geração vs. Regeneração Explícita** | - `POST /api/v1/checklists/current/share` com `Regenerate = false` (padrão): se já existir `ShareToken` ativo, retorna o mesmo `Guid` (idempotente); se não existir, gera um novo `Guid` e ativa `IsShareEnabled = true`.<br>- `POST /api/v1/checklists/current/share` com `Regenerate = true`: gera um **novo `Guid`**, substitui o anterior em `ShareToken` e invalida imediatamente o link antigo. |
| **RN-SH-08** | **Revogação e Exclusão Total** | - `DELETE /api/v1/checklists/current/share` define `IsShareEnabled = false`, `ShareToken = null` e `SharedAtUtc = null` (idempotente).<br>- `DELETE /api/v1/checklists/current` (*Limpar tudo*) remove o registro `UserKinkCheclist`, invalidando automaticamente qualquer token previamente gerado. |
| **RN-SH-09** | **Acesso Público Somente Leitura e Zero-PII** | O endpoint `GET /api/v1/shared-checklists/{token:guid}` é público (`[AllowAnonymous]`) e retorna apenas `SchemaVersion`, `Language`, `AnswersJson` (descriptografado), `CompletedAtUtc` e `UpdatedAt`. Nunca expõe `Id`, `UserKinkId`, `Email`, `UserName` ou qualquer metadado de conta. Qualquer token inexistente, revogado, inativo ou de checklist incompleto retorna indistintamente `404 Not Found` (`Checklist.SharedNotFound`) para evitar enumeração de estados. |
| **RN-SH-10** | **Isolamento do Visitante, Exportação Permitida e Proibição de Salvamento** | Ao abrir `/checklist/shared/:token`, o frontend renderiza a visualização em estado local isolado da página (`SharedChecklistPageComponent`), **sem sobrescrever nem ler o `ChecklistStateService` ou o `localStorage`** do visitante. O visitante pode alternar livremente entre **Visualização Moderna** e **Visualização Clássica**, mudar o idioma da interface (`pt-BR` / `en-US`) em tempo real e **exportar normalmente** (**PNG**, **PDF**, **XLSX**, **Imprimir** e **CSV**). **Nenhum recurso de salvamento** (local no navegador, on-line no banco de dados ou Backup/Restore JSON) pode estar disponível ou ser acionado nesta rota. |

---

## 4. Requisitos Funcionais (`RF-SH-01` a `RF-SH-11`)

| ID | Requisito Funcional | Comportamento Esperado | Prioridade |
| :--- | :--- | :--- | :---: |
| **RF-SH-01** | **Persistência de Status e Compartilhamento no Banco** | Evoluir `kink_consent."UserKinkCheclists"` com colunas `Status` (`int`, default `0` = `InProgress`), `CompletedAtUtc` (`timestamptz?`), `IsShareEnabled` (`bool`, default `false`), `ShareToken` (`uuid?`, índice único filtrado) e `SharedAtUtc` (`timestamptz?`). | Alta |
| **RF-SH-02** | **Serviço Isolado de Validação de Completude + FluentValidation** | Criar `IChecklistCompletionService` / `ChecklistCompletionService` que carrega a definição da `SchemaVersion` via `IChecklistSchemaCatalog` e executa `ChecklistCompletionValidator` (FluentValidation) retornando `ChecklistCompletionResult` (`IsComplete`, `TotalQuestions`, `AnsweredQuestions`, `MissingItemIds`, `ValidationFailures`). | Alta |
| **RF-SH-03** | **Avaliação Automática de Completude no Salvamento (`PUT /api/v1/checklists/current`)** | `UserKinkChecklistService.UpsertCurrentAsync` invoca `IChecklistCompletionService`, atualiza `Status` (`InProgress` / `Completed`) e `CompletedAtUtc`, e retorna no `UserKinkChecklistDto` os campos `Status`, `IsComplete`, `CompletedAtUtc`, `IsShareEnabled`, `ShareToken` e `SharedAtUtc`. | Alta |
| **RF-SH-04** | **Habilitar / Obter / Regenerar Token (`POST /api/v1/checklists/current/share`)** | Endpoint autenticado (`[Authorize]`) que verifica existência e completude via `IChecklistCompletionService` + FluentValidation. Se completo, gera/retorna `ShareToken` (`Guid`) em `ChecklistShareDto`; se incompleto, retorna `422 Unprocessable Entity` (`Checklist.IncompleteForShare`). | Alta |
| **RF-SH-05** | **Revogar Compartilhamento (`DELETE /api/v1/checklists/current/share`)** | Endpoint autenticado (`[Authorize]`) que desabilita e limpa `ShareToken` de forma idempotente (`200 OK`), invalidando imediatamente o link público. | Alta |
| **RF-SH-06** | **Consulta Pública por Token (`GET /api/v1/shared-checklists/{token:guid}`)** | Controller dedicado `SharedChecklistsController` com `[AllowAnonymous]`. Busca checklist pelo `token`, verifica `IsActive && IsShareEnabled && Status == Completed`, descriptografa `AnswersJson` e retorna `200 OK` (`SharedChecklistPublicDto`) ou `404 Not Found` (`Checklist.SharedNotFound`). | Alta |
| **RF-SH-07** | **Estado de Completude e Compartilhamento no Frontend** | Atualizar `CloudChecklistDto` e `ChecklistAutosaveService` para refletir o status vindo do servidor (`isServerCompleted`, `shareToken`, `isShareEnabled`), garantindo que o botão/painel de compartilhamento só habilite quando o backend confirmar `isComplete === true` e o checklist estiver salvo sem alterações pendentes. | Alta |
| **RF-SH-08** | **Painel de Compartilhamento na UI (`/checklist/export`)** | Adicionar seção/componente Dumb 4+1 (`ExportSharePanelComponent`) em `/checklist/export` permitindo:<br>- Visitante deslogado: aviso informando que é necessário estar logado e com salvamento on-line completo;<br>- Logado com checklist incompleto: aviso indicando que todas as questões precisam ser preenchidas e salvas para habilitar o compartilhamento;<br>- Logado com checklist completo **sem token gerado** (`!shareToken`): exibe **somente** o botão **Gerar link de compartilhamento** (botão *Copiar* oculto);<br>- Logado com checklist completo **com token já gerado** (`shareToken` presente): **oculta** o botão **Gerar link de compartilhamento** e exibe a URL concatenada (`${origin}/checklist/shared/${shareToken}`, com `?layout=modern|classic` conforme estilo selecionado) acompanhada do botão **Copiar link** (além das ações secundárias **Abrir visualização**, **Gerar novo link** para rotacionar o token e **Desativar link** para revogar — ao desativar, volta a exibir apenas o botão **Gerar link de compartilhamento**). | Alta |
| **RF-SH-09** | **Rota Pública Somente Leitura (`/checklist/shared/:token`)** | Criar rota pública lazy-loaded em `app-routes.config.ts` (`checklistShared: 'shared/:token'`) carregando `SharedChecklistPageComponent` sem exigir login e sem acionar `checklistFillGuard`. | Alta |
| **RF-SH-10** | **Visualização Moderna & Clássica + Exportação (Sem Salvamento Local/On-line)** | `SharedChecklistPageComponent` consome `GET /api/v1/shared-checklists/{token}`, carrega o `ChecklistSchema` via `SCHEMA_REPOSITORY_TOKEN`, exibe banner informativo de modo **Somente Leitura**, permite alternar entre **Visualização Moderna** e **Visualização Clássica** (respeitando query param `?layout=classic|modern` inicial quando presente), renderiza `<app-full-grid-preview>` e disponibiliza a barra de exportação (**PNG**, **PDF**, **XLSX**, **Imprimir** e **CSV**) reutilizando `ExportActionsToolbarComponent` (com botão *Voltar ao Checklist* oculto) e os serviços de exportação existentes. **Não exibe nem permite salvamento local (`localStorage`), salvamento on-line (`PUT /checklists/current`), edição de respostas ou Backup/Restore JSON.** Trata estados de carregamento, token inválido/expirado (`404`) e erro de rede com botão de tentar novamente. | Alta |
| **RF-SH-11** | **Internacionalização Bilíngue & Acessibilidade** | 100% das chaves novas sincronizadas em `pt-BR.json` e `en-US.json` (`check:i18n` com `0` pendências), mensagens backend em `.resx` (`en-US` e `pt-BR`), `[attr.title]`, `aria-label` e anúncios via `AccessibilityService`. | Alta |

---

## 5. Requisitos Não-Funcionais, Segurança & LGPD (`RNF-SH-01` a `RNF-SH-08`)

- **RNF-SH-01 — Zero-PII na Rota Pública:** `SharedChecklistPublicDto` nunca contém `Id`, `UserKinkId`, `Email`, `UserName` ou cabeçalhos identificadores do dono.
- **RNF-SH-02 — Entropia e Não-Previsibilidade do Token:** Utilizar `Guid.NewGuid()` (UUID v4, 122 bits de entropia aleatória). Proibido usar IDs numéricos sequenciais (`UserKinkCheclist.Id`) ou `Guid.CreateVersion7()` (que expõe timestamp).
- **RNF-SH-03 — Proteção Contra Enumeração e Brute-Force:**
  - Qualquer falha na busca pública (GUID inexistente, revogado, checklist inativo ou incompleto) retorna exatamente o mesmo `404 Not Found` (`Checklist.SharedNotFound`);
  - Aplicar política de **Rate Limiting** (ou preparar atributo `[EnableRateLimiting]` alinhado ao `SmartCoreHub.Core.SDK`) na rota pública `GET /api/v1/shared-checklists/{token:guid}` para mitigar varredura automatizada.
- **RNF-SH-04 — Privacidade em Logs & Telemetria:** Nunca registrar `AnswersJson` nem o `ShareToken` completo em logs do Serilog ou eventos do Application Insights (em logs técnicos, se necessário, registrar apenas os primeiros 8 caracteres mascarados ou `UserKinkId` nas rotas autenticadas).
- **RNF-SH-05 — Descriptografia Controlada em Memória:** `AnswersJson` permanece comprimido (Zstd) e cifrado (AES-GCM) no banco PostgreSQL via `IChecklistPayloadProtector`; a descriptografia ocorre exclusivamente em memória na entrega da resposta HTTP sobre HTTPS.
- **RNF-SH-06 — `authInterceptor` Transparente na Rota Pública:** O interceptor do Angular não deve anexar `Authorization: Bearer` nem tentar `/auth/refresh` em chamadas para `/api/v1/shared-checklists/*`.
- **RNF-SH-07 — Conformidade Arquitetural & Paridade de Schema:**
  - Backend: `ServiceResponse<T>`, CQRS (`IApplicationDispatcher`), `FluentValidation` com `IValidationMessageService`, `BaseApiController`, XML docs completos;
  - Paridade automática por teste unitário garantindo que o schema embutido no backend (`checklist-v1.json`) contém exatamente os mesmos IDs e tipos que `frontend/src/assets/schemas/checklist-v1.json`;
  - Frontend: Standalone, `OnPush`, padrão 4+1, zero `[innerHTML]` bruto, `strict: true`, zero `any`.
- **RNF-SH-08 — Metas de Cobertura Automatizada:** >= **90%** nos novos serviços, validadores e controllers do Backend e nos serviços do Frontend; >= **85%** nos novos componentes de UI.

---

## 6. Contratos de Dados Oficiais (C#, HTTP, `MessageKey` & TypeScript)

### 6.1. Backend C# — Enum e DTOs (`KinkConsentManager.Core.Domain`)

```csharp
namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Status de completude do preenchimento do checklist persistido.</summary>
public enum ChecklistCompletionStatus
{
    /// <summary>Checklist salvo parcialmente (ainda existem questões sem resposta).</summary>
    InProgress = 0,

    /// <summary>Todas as questões do schema foram preenchidas e validadas no servidor.</summary>
    Completed = 1
}
```

```csharp
namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>Representação pública do checklist persistido do usuário autenticado (evolução de UserKinkChecklistDto).</summary>
public sealed record UserKinkChecklistDto(
    long Id,
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime ClientUpdatedAtUtc,
    int Version,
    ChecklistCompletionStatus Status,
    bool IsComplete,
    DateTime? CompletedAtUtc,
    bool IsShareEnabled,
    Guid? ShareToken,
    DateTime? SharedAtUtc,
    DateTime CreatedAt,
    DateTime UpdatedAt);

/// <summary>Requisição para habilitar ou regenerar o token de compartilhamento.</summary>
/// <param name="Regenerate">Quando true, gera um novo GUID invalidando o token anterior.</param>
public sealed record GenerateChecklistShareRequestDto(bool Regenerate = false);

/// <summary>Retorno da habilitação/geração do token GUID de compartilhamento (sem URL hardcoded).</summary>
public sealed record ChecklistShareDto(
    Guid ShareToken,
    bool IsShareEnabled,
    DateTime SharedAtUtc,
    ChecklistCompletionStatus Status);

/// <summary>Payload Zero-PII devolvido pela rota pública sem autenticação para visualização somente leitura.</summary>
public sealed record SharedChecklistPublicDto(
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime? CompletedAtUtc,
    DateTime UpdatedAt);
```

### 6.2. Endpoints HTTP REST

| Método & Rota | Auth | Request Body | Respostas (`ServiceResponse<T>`) | Descrição |
| :--- | :---: | :--- | :--- | :--- |
| `PUT /api/v1/checklists/current` | Bearer | `UpsertUserKinkChecklistRequestDto` | `200 OK` (`UserKinkChecklistDto` com `Status`, `IsComplete`, `ShareToken`)<br>`400 Bad Request` · `409 Conflict` | Salva checklist e avalia completude via `IChecklistCompletionService` + `ChecklistCompletionValidator`. |
| `POST /api/v1/checklists/current/share` | Bearer | `GenerateChecklistShareRequestDto` *(opcional)* | `200 OK` (`ChecklistShareDto` com `ShareToken` GUID)<br>`404 Not Found` (`Checklist.NotFound`)<br>`422 Unprocessable Entity` (`Checklist.IncompleteForShare`)<br>`401 Unauthorized` | Valida completude no servidor e gera/retorna (ou regenera) o `Guid` de compartilhamento. |
| `DELETE /api/v1/checklists/current/share` | Bearer | — | `200 OK` (`bool`: `true`)<br>`401 Unauthorized` | Revoga o compartilhamento limpando `ShareToken` e `IsShareEnabled = false`. |
| `GET /api/v1/shared-checklists/{token:guid}` | **Público (`[AllowAnonymous]`)** | — | `200 OK` (`SharedChecklistPublicDto`)<br>`404 Not Found` (`Checklist.SharedNotFound`) | Busca checklist completo e compartilhado pelo token GUID para exibição somente leitura. |

### 6.3. Catálogo Canônico de `MessageKey` (`ChecklistMessageKeys` & `ValidationMessageKeys`)

| Constante | Valor da Chave | Mensagem (`en-US`) | Mensagem (`pt-BR`) |
| :--- | :--- | :--- | :--- |
| `ChecklistShareEnabled` | `Checklist.ShareEnabled` | Checklist sharing link generated successfully. | Link de compartilhamento do checklist gerado com sucesso. |
| `ChecklistShareRevoked` | `Checklist.ShareRevoked` | Checklist sharing disabled successfully. | Compartilhamento do checklist desativado com sucesso. |
| `ChecklistSharedRetrieved` | `Checklist.SharedRetrieved` | Shared checklist retrieved successfully. | Checklist compartilhado recuperado com sucesso. |
| `ChecklistSharedNotFound` | `Checklist.SharedNotFound` | The shared checklist link is invalid, expired, or no longer available. | O link do checklist compartilhado é inválido, expirou ou não está mais disponível. |
| `ChecklistIncompleteForShare` | `Checklist.IncompleteForShare` | Complete and save all checklist questions before enabling sharing. | Preencha e salve todas as questões do checklist antes de habilitar o compartilhamento. |
| `ChecklistUnsupportedSchema` | `Validation.Checklist.UnsupportedSchema` | The informed checklist schema version is not supported. | A versão de schema do checklist informada não é suportada. |
| `ChecklistQuestionUnanswered` | `Validation.Checklist.QuestionUnanswered` | All checklist questions must be answered to mark it as complete. | Todas as questões do checklist devem ser respondidas para marcá-lo como completo. |

### 6.4. Frontend TypeScript — Contratos (`core/models/cloud-checklist.model.ts`)

```typescript
export type ChecklistCompletionStatus = 'InProgress' | 'Completed' | 0 | 1;

export interface CloudChecklistDto {
  readonly id: number;
  readonly schemaVersion: string;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly clientUpdatedAtUtc: string;
  readonly version: number;
  readonly status: ChecklistCompletionStatus;
  readonly isComplete: boolean;
  readonly completedAtUtc: string | null;
  readonly isShareEnabled: boolean;
  readonly shareToken: string | null;
  readonly sharedAtUtc: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GenerateChecklistShareRequest {
  readonly regenerate?: boolean;
}

export interface ChecklistShareDto {
  readonly shareToken: string;
  readonly isShareEnabled: boolean;
  readonly sharedAtUtc: string;
  readonly status: ChecklistCompletionStatus;
}

export interface SharedChecklistPublicDto {
  readonly schemaVersion: string;
  readonly language: SupportedLanguage;
  readonly answersJson: string;
  readonly completedAtUtc: string | null;
  readonly updatedAt: string;
}
```

---

## 7. Diagramas de Fluxo e Critérios de Aceite (Given / When / Then)

### 7.1. Fluxo de Salvamento com Validação de Completude Isolada (Service + FluentValidation)

```mermaid
sequenceDiagram
    actor User as Usuário Logado
    participant UI as Frontend (/checklist/fill)
    participant API as PUT /api/v1/checklists/current
    participant Svc as UserKinkChecklistService
    participant Comp as ChecklistCompletionService
    participant FV as ChecklistCompletionValidator (FluentValidation)
    participant DB as Supabase (UserKinkCheclists)

    User->>UI: Responde a última questão e salva
    UI->>API: PUT /api/v1/checklists/current (AnswersJson)
    API->>Svc: UpsertCurrentAsync(userKinkId, request)
    Svc->>Comp: EvaluateAsync(schemaVersion, answersJson)
    Comp->>FV: ValidateAsync(ChecklistCompletionValidationInput)
    FV-->>Comp: ValidationResult (IsValid + MissingItemIds)
    Comp-->>Svc: ChecklistCompletionResult(IsComplete = true/false)
    alt Todas as 51 questões respondidas (IsComplete == true)
        Svc->>DB: Persiste AnswersJson (cifrado) + Status = Completed + CompletedAtUtc
    else Ainda faltam questões (IsComplete == false)
        Svc->>DB: Persiste AnswersJson (cifrado) + Status = InProgress + CompletedAtUtc = null
    end
    DB-->>Svc: Entidade atualizada
    Svc-->>UI: 200 OK (UserKinkChecklistDto com IsComplete e ShareToken)
```

### 7.2. Fluxo de Geração de Token GUID e Visualização Pública Somente Leitura

```mermaid
sequenceDiagram
    actor Owner as Proprietário Logado
    actor Guest as Visitante (Sem Login)
    participant ExportUI as Frontend (/checklist/export)
    participant ShareAPI as POST /api/v1/checklists/current/share
    participant PublicUI as Frontend (/checklist/shared/:token)
    participant PublicAPI as GET /api/v1/shared-checklists/{token}
    participant DB as Supabase (UserKinkCheclists)

    Owner->>ExportUI: Clica em "Gerar link de compartilhamento"
    ExportUI->>ShareAPI: POST /api/v1/checklists/current/share (Bearer JWT)
    ShareAPI->>DB: Verifica Status == Completed (revalidado via ChecklistCompletionService)
    ShareAPI->>DB: Salva ShareToken = Guid.NewGuid(), IsShareEnabled = true
    ShareAPI-->>ExportUI: 200 OK ({ shareToken: "guid..." })
    ExportUI->>Owner: Concatena `${origin}/checklist/shared/${shareToken}` e exibe botão Copiar

    Owner-->>Guest: Envia URL compartilhada
    Guest->>PublicUI: Abre /checklist/shared/{token}
    PublicUI->>PublicAPI: GET /api/v1/shared-checklists/{token} (Sem Authorization)
    PublicAPI->>DB: SELECT WHERE ShareToken = @token AND IsShareEnabled AND Status = Completed AND IsActive
    alt Token válido e checklist completo
        PublicAPI-->>PublicUI: 200 OK (SharedChecklistPublicDto — Zero-PII)
        PublicUI-->>Guest: Exibe FullGridPreview (Somente Leitura — Moderno ou Clássico)
    else Token inválido, revogado ou checklist incompleto
        PublicAPI-->>PublicUI: 404 Not Found (Checklist.SharedNotFound)
        PublicUI-->>Guest: Exibe estado amigável de link indisponível
    end
```

### 7.3. Critérios de Aceite (Given / When / Then)

1. **Cenário 1 — Salvamento parcial mantém status `InProgress` e bloqueia compartilhamento:**
   - **Dado** um usuário autenticado que respondeu 50 de 51 questões e salvou on-line,
   - **Quando** `PUT /api/v1/checklists/current` é processado pelo servidor,
   - **Então** o `ChecklistCompletionService` (via `ChecklistCompletionValidator`) identifica a questão pendente, grava `Status = InProgress` com `200 OK`, e uma chamada a `POST /api/v1/checklists/current/share` retorna `422 Unprocessable Entity` (`Checklist.IncompleteForShare`).
2. **Cenário 2 — Preenchimento da última questão marca `Completed` no banco e libera compartilhamento:**
   - **Dado** o mesmo usuário que agora responde a 51ª questão e salva on-line,
   - **Quando** `PUT /api/v1/checklists/current` é processado,
   - **Então** o `ChecklistCompletionService` (via FluentValidation) valida 51/51 questões, grava `Status = Completed` e `CompletedAtUtc` no banco, e o frontend habilita o painel de compartilhamento.
3. **Cenário 3 — Geração de token GUID, alternância de botão (Gerar → Copiar) e concatenação de URL no frontend:**
   - **Dado** um checklist com `Status = Completed` no banco e ainda sem `ShareToken`,
   - **Quando** a seção de compartilhamento é exibida, mostra **apenas o botão *"Gerar link de compartilhamento"*** (sem botão *"Copiar link"*); e **quando** o usuário clica em *"Gerar link de compartilhamento"*,
   - **Então** o backend grava e retorna um `Guid` v4 em `ChecklistShareDto.ShareToken` (sem URL), o frontend concatena `${window.location.origin}/checklist/shared/${shareToken}`, **oculta o botão *"Gerar link de compartilhamento"*** e passa a exibir **o botão *"Copiar link"*** (inclusive em acessos futuros enquanto o token continuar ativo).
4. **Cenário 4 — Visualização pública somente leitura (Moderno e Clássico) com exportação e sem salvamento:**
   - **Dado** um visitante anônimo (sem login) que abre `/checklist/shared/{token}`,
   - **Quando** a página chama `GET /api/v1/shared-checklists/{token}`,
   - **Então** o endpoint responde `200 OK` sem exigir token Bearer e sem PII, a página renderiza `<app-full-grid-preview>` em modo somente leitura permitindo alternar entre **Visualização Moderna** e **Visualização Clássica**, trocar o idioma (`pt-BR` / `en-US`) e **exportar em PNG, PDF, XLSX, Imprimir ou CSV**, **sem exibir nem permitir qualquer opção de salvamento (local ou on-line) ou Backup/Restore JSON**.
5. **Cenário 5 — Revogação ou regeneração invalida o link anterior imediatamente:**
   - **Dado** um link compartilhado ativo,
   - **Quando** o proprietário clica em *"Desativar link"* (`DELETE /api/v1/checklists/current/share`) ou *"Gerar novo link"* (`regenerate: true`),
   - **Então** qualquer acesso subsequente ao token antigo em `GET /api/v1/shared-checklists/{oldToken}` retorna `404 Not Found` (`Checklist.SharedNotFound`).
6. **Cenário 6 — Regressão de completude após edição:**
   - **Dado** um checklist completo com link ativo,
   - **Quando** o proprietário remove a resposta de uma questão e salva,
   - **Então** o backend altera `Status` para `InProgress` e o link público passa a retornar `404 Not Found` até que todas as questões voltem a ser preenchidas e salvas.
