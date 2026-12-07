# Levantamento Funcional e Técnico — Perfil no Share e nos Exports do Checklist

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Extensão do Perfil (`UserKinkProfile`) para inclusão **opt-in** na página compartilhada e nos exports (PDF / imagem / Excel / CSV)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** PX-B0..PX-F4 implementados (92% — INT smoke E2E ao vivo e arquivamento em `Feito/` pendentes)  
**Planos:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) ([Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Dependências:**  
- [Perfil do Usuário](../PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (preferências + `Metadata` tipado)  
- [Compartilhamento Checklist](../Feito/CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md) + [Links de Compartilhamento](../Feito/LinksCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- Página `/checklist/export` e `/checklist/shared/:token` (export PNG/PDF/XLSX/CSV/Print já existentes)

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Estado Atual](#2-estado-atual)
3. [Decisões de Produto](#3-decisões-de-produto)
4. [Modelo de Dados](#4-modelo-de-dados)
5. [Payload Público do Perfil (Zero-PII)](#5-payload-público-do-perfil-zero-pii)
6. [Regras de Negócio](#6-regras-de-negócio)
7. [Requisitos Funcionais](#7-requisitos-funcionais)
8. [Requisitos Não-Funcionais e LGPD](#8-requisitos-não-funcionais-e-lgpd)
9. [Contratos de API](#9-contratos-de-api)
10. [Frontend](#10-frontend)
11. [Exports (ordem e conteúdo)](#11-exports-ordem-e-conteúdo)
12. [Critérios de Aceite](#12-critérios-de-aceite)
13. [Fora de Escopo](#13-fora-de-escopo)
14. [Ondas sugeridas (índice)](#14-ondas-sugeridas-índice)

---

## 1. Visão Geral e Motivação

O usuário já pode:

| Capacidade | Onde |
| :--- | :--- |
| Preencher preferências kink | `/profile` → `UserKinkProfile.Metadata` |
| Compartilhar checklist completo | painel em `/checklist/export` → link `/checklist/shared/:token` |
| Exportar checklist | PNG, PDF, XLSX, CSV, Imprimir (export autenticado e página compartilhada) |

Falta uma ponte **explícita e opt-in**: ao compartilhar ou exportar o checklist, o dono pode **incluir os interesses do perfil** como uma **segunda seção / “página”**, **depois** do grid do checklist — para o parceiro (ou o próprio dono no PDF) ver papéis, tolerância à dor, experiências, relacionamentos, locais e categorias sem misturar isso com as respostas item a item.

```mermaid
flowchart TD
  profile["/profile UserKinkProfile"]
  exportUi["/checklist/export"]
  sharePanel["Toggle Incluir perfil"]
  shareApi["POST .../share IncludeProfile"]
  publicPage["/checklist/shared/:token"]
  exports["PDF / PNG / XLSX / CSV"]

  profile -->|"opt-in"| sharePanel
  exportUi --> sharePanel
  sharePanel --> shareApi
  shareApi -->|"snapshot no share"| publicPage
  publicPage -->|"checklist + seção perfil"| exports
  exportUi -->|"toggle export local"| exports
```

---

## 2. Estado Atual

| Peça | Situação |
| :--- | :--- |
| `UserKinkProfile` | Preferências em `Metadata` jsonb tipado; GET/PUT `/api/v1/profile` |
| `UserKinkChecklistShare` | Token, Label, Expires, Revoked — **sem** flag de perfil |
| `SharedChecklistPublicDto` | Zero-PII: schema, language, answers, datas — **sem** perfil |
| Shared page | Só `<app-full-grid-preview>` + toolbar de export |
| Export services | Montam linhas/páginas só a partir do schema + answers |

---

## 3. Decisões de Produto

| Decisão | Escolha fechada |
| :--- | :--- |
| **Opt-in** | O perfil **nunca** entra no share/export por padrão. O dono ativa um toggle **Incluir interesses do perfil**. |
| **Onde ativar (share)** | No painel de compartilhamento (`ExportSharePanel`), no mesmo fluxo de gerar/atualizar link — espelhando o processo atual de share do checklist. |
| **Onde ativar (export autenticado)** | Toggle independente na tela `/checklist/export` (e na shared page o visitante **não** escolhe: herda o que o dono gravou no link). |
| **Pré-requisito** | Profile deve existir (GET `/profile` ≠ 404). Sem profile: toggle desabilitado + copy “Complete seu perfil para incluir”. |
| **Snapshot no share** | Ao gerar/atualizar share com `IncludeProfile = true`, o backend **copia** DisplayName + Metadata para um snapshot no registro do share. Mudanças posteriores em `/profile` **não** alteram links já emitidos até regenerar/atualizar o share. |
| **Export do dono** | Usa o perfil **atual** (GET `/profile` no momento do export), não o snapshot do share (salvo se estiver exportando a partir da página pública). |
| **Export na página pública** | Se o DTO público trouxer `profile`, os exports do visitante incluem a seção; senão, só o checklist. |
| **Ordem visual / arquivo** | **1º** checklist completo · **2º** seção “Interesses do perfil” (nova “página” / bloco após o grid). |
| **Zero-PII** | Snapshot/DTO público **não** inclui Login, Email, `UserKinkId`, `AccountKind`, `PlanTier`. Nick (`DisplayName`) + preferências do Metadata **sim** (são o conteúdo consensual compartilhado). |
| **Profile público isolado** | **Não** criar rota `/profile/:id` ou share só de perfil nesta feature — só **perfil anexado ao checklist**. |

---

## 4. Modelo de Dados

### 4.1. Extensão de `UserKinkChecklistShares`

| Coluna | Tipo | Default | Notas |
| :--- | :--- | :--- | :--- |
| `IncludeProfile` | `boolean` | `false` | Opt-in do dono para este link |
| `ProfileSnapshotJson` | `jsonb` / `text` nullable | `null` | Snapshot tipado quando `IncludeProfile`; `null` se desligado |

```csharp
// Conceitual — Fluent: ProfileSnapshotJson com HasConversion para SharedProfileSnapshot
public bool IncludeProfile { get; set; }
public SharedProfileSnapshot? ProfileSnapshot { get; set; }
```

- **ON DELETE CASCADE** do share permanece (exclusão de conta / revoke).
- Regenerar token: se `IncludeProfile` continuar true, **re-snapshot** do profile atual no momento da regeneração.
- Desligar include: `IncludeProfile = false` e `ProfileSnapshot = null` (PATCH metadata ou flag no generate).

### 4.2. Objeto tipado do snapshot (espelha Metadata público)

```csharp
public sealed class SharedProfileSnapshot
{
    public string DisplayName { get; set; } = string.Empty;
    public List<string> Roles { get; set; } = new();
    public ProfilePainTolerance PainTolerance { get; set; }
    public ProfileExperienceLevel TheoreticalExperience { get; set; }
    public int? TheoreticalExperienceYears { get; set; }
    public ProfileExperienceLevel PracticalExperience { get; set; }
    public int? PracticalExperienceYears { get; set; }
    public List<ProfileRelationshipType> RelationshipTypes { get; set; } = new();
    public List<ProfileLocation> Locations { get; set; } = new();
    public List<ProfileInterestCategory> InterestCategories { get; set; } = new();
    /// <summary>UTC do momento do snapshot (auditoria leve, sem PII).</summary>
    public DateTime CapturedAtUtc { get; set; }
}
```

Reutilizar enums/objetos de [PerfilUsuario §5](../PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md) e as mesmas options JSON (`JsonStringEnumMemberName` snake_case).

---

## 5. Payload Público do Perfil (Zero-PII)

```csharp
/// <summary>Perfil anexado ao checklist compartilhado — sem dados de conta.</summary>
public sealed record SharedProfilePublicDto(
    string DisplayName,
    IReadOnlyList<string> Roles,
    ProfilePainTolerance PainTolerance,
    ProfileExperienceLevel TheoreticalExperience,
    int? TheoreticalExperienceYears,
    ProfileExperienceLevel PracticalExperience,
    int? PracticalExperienceYears,
    IReadOnlyList<ProfileRelationshipType> RelationshipTypes,
    IReadOnlyList<ProfileLocation> Locations,
    IReadOnlyList<ProfileInterestCategory> InterestCategories,
    DateTime CapturedAtUtc);
```

TypeScript (espelho):

```ts
export interface SharedProfilePublicDto {
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: ProfilePainToleranceId;
  readonly theoreticalExperience: ProfileExperienceLevelId;
  readonly theoreticalExperienceYears: number | null;
  readonly practicalExperience: ProfileExperienceLevelId;
  readonly practicalExperienceYears: number | null;
  readonly relationshipTypes: readonly ProfileRelationshipType[];
  readonly locations: readonly ProfileLocation[];
  readonly interestCategories: readonly ProfileInterestCategory[];
  readonly capturedAtUtc: string;
}
```

---

## 6. Regras de Negócio

| Código | Regra |
| :--- | :--- |
| **RN-PX-01** | `IncludeProfile` default `false`. Sem opt-in explícito, share e export autenticado **não** incluem perfil. |
| **RN-PX-02** | `IncludeProfile = true` exige profile existente e válido (mesmas regras de save do perfil). Caso contrário `422` (`Profile.RequiredForShareInclude` ou MessageKey alinhada). |
| **RN-PX-03** | Com `IncludeProfile = true`, o backend grava snapshot completo (DisplayName + Metadata) no share; GET público devolve `profile` no DTO. |
| **RN-PX-04** | Com `IncludeProfile = false`, `profile` no DTO público é `null` e `ProfileSnapshotJson` é limpo. |
| **RN-PX-05** | Snapshot **não** muda quando o dono edita `/profile`; só em generate/regenerate/update explícito do share com include ativo. |
| **RN-PX-06** | Ordem obrigatória: bloco checklist → bloco perfil (UI shared, PDF páginas/seções, PNG composição, XLSX abas/seções, CSV linhas). |
| **RN-PX-07** | Labels de enums/kinds no export e na shared page vêm de i18n (`profile.*` / resx), nunca de strings hard-coded no serviço de export. |
| **RN-PX-08** | Visitante da shared page **não** vê toggle para “adicionar perfil”; só consome o que o link carrega. |
| **RN-PX-09** | Checklist incompleto continua bloqueando share (RN-SH existentes); include de perfil **não** relaxa completude. |
| **RN-PX-10** | Login, e-mail, ids internos, `AccountKind` e `PlanTier` **nunca** entram no snapshot nem nos exports públicos. |

---

## 7. Requisitos Funcionais

| Código | Requisito | Prioridade |
| :--- | :--- | :--- |
| **RF-PX-01** | Estender `GenerateChecklistShareRequest` / metadata PATCH com `includeProfile: boolean`. | Alta |
| **RF-PX-02** | Persistência `IncludeProfile` + `ProfileSnapshotJson` na tabela de shares + migration. | Alta |
| **RF-PX-03** | Estender `SharedChecklistPublicDto` com `profile: SharedProfilePublicDto \| null`. | Alta |
| **RF-PX-04** | UI no painel de share: toggle + estado desabilitado sem profile + hint. | Alta |
| **RF-PX-05** | Shared page: após o grid, seção/página **Interesses do perfil** (somente se `profile != null`). | Alta |
| **RF-PX-06** | Export autenticado: toggle “Incluir interesses do perfil”; ao exportar, buscar profile atual e anexar. | Alta |
| **RF-PX-07** | PNG, PDF, XLSX, CSV (e Print) respeitam RN-PX-06 nos dois contextos (dono e visitante). | Alta |
| **RF-PX-08** | i18n de seção, títulos de colunas/abas e labels de kinds em todas as culturas. | Alta |
| **RF-PX-09** | Specs: BE snapshot/opt-in; FE painel + shared section + export services. | Alta |

---

## 8. Requisitos Não-Funcionais e LGPD

| Código | Requisito |
| :--- | :--- |
| **RNF-PX-01** | Consentimento explícito (toggle) antes de expor preferências kink em link público. |
| **RNF-PX-02** | Zero-PII de conta na rota pública (RN-PX-10). |
| **RNF-PX-03** | Não logar conteúdo do snapshot em detalhe (mesmo padrão de AnswersJson). |
| **RNF-PX-04** | Cache L2 do share (se houver): invalidar / versionar payload quando `IncludeProfile` ou snapshot mudar. |
| **RNF-PX-05** | Acessibilidade: seção de perfil com heading próprio; exports textuais legíveis. |

---

## 9. Contratos de API

### 9.1. Generate / update share (autenticado)

```csharp
public sealed record GenerateChecklistShareRequestDto(
    bool Regenerate = false,
    string? ExpiresPreset = null,
    DateTime? ExpiresAtUtc = null,
    bool IncludeProfile = false); // novo
```

Resposta `ChecklistShareDto` ganha:

```csharp
bool IncludeProfile
```

(opcional: não devolver o snapshot completo ao dono no DTO de share — o dono já tem `/profile`; bastam flag + MessageKey.)

### 9.2. GET público

```csharp
public sealed record SharedChecklistPublicDto(
    string SchemaVersion,
    string Language,
    string AnswersJson,
    DateTime? CompletedAtUtc,
    DateTime UpdatedAt,
    SharedProfilePublicDto? Profile); // novo — null se não incluso
```

### 9.3. MessageKeys sugeridos

| Key | Uso |
| :--- | :--- |
| `Profile.RequiredForShareInclude` | Toggle true sem profile |
| `Checklist.ShareProfileIncluded` | Share gerado/atualizado com perfil |
| `Checklist.ShareProfileExcluded` | Share sem perfil |

---

## 10. Frontend

### 10.1. Painel de share (`export-share-panel`)

- Checkbox/toggle **Incluir interesses do perfil**.
- Se `GET /profile` → 404: toggle `disabled` + texto de CTA para `/profile`.
- Valor enviado em `generateShareToken(..., { includeProfile })`.
- Ao carregar share existente, refletir `includeProfile` do DTO.

### 10.2. Página compartilhada

- Após `<app-full-grid-preview>`, renderizar componente novo (ex.: `SharedProfileSectionComponent` / `ProfileInterestsPreviewComponent`) quando `dto.profile` existir.
- Layout: heading + lista de campos (roles chips, selects resolvidos via i18n, multi `{kind, customText}`).
- Toolbar de export já existente passa a receber o `profile` opcional.

### 10.3. Export autenticado

- Toggle local na export page (estado de UI, não precisa persistir no servidor nesta onda).
- Antes de PNG/PDF/XLSX/CSV: se toggle on → `ProfileApiService.getProfile()`; se null, feedback e abort ou export só checklist (preferência: abort com mensagem).

### 10.4. i18n

- Reusar `profile.*` (painTolerance, experienceLevels, relationshipTypes, locations, interestCategories).
- Novas chaves UI: `exportIncludeProfile`, `sharedProfileSectionTitle`, `exportProfileSheetName` (XLSX), etc. em `pages/export` + shared.

---

## 11. Exports (ordem e conteúdo)

| Formato | Comportamento com perfil incluso |
| :--- | :--- |
| **PDF** | Após as páginas/seções do checklist, nova seção/página com título localizado + campos do snapshot/profile. |
| **PNG / imagem** | Composição vertical (ou segunda “folha” na lógica atual de captura): checklist primeiro, perfil abaixo/depois. |
| **XLSX** | Aba/seção adicional **depois** da(s) aba(s) do checklist (ex.: sheet `Profile` / nome i18n), ou bloco de linhas após o último grupo — **preferência: nova aba** para não misturar colunas do grid. |
| **CSV** | Após todas as linhas do checklist, bloco separado (linhas em branco + cabeçalho `Profile` + pares campo/valor). |
| **Print** | Mesma ordem da preview compartilhada (checklist → perfil). |

Campos mínimos da seção perfil: DisplayName, Roles, PainTolerance, Theoretical/Practical (+ anos se custom), RelationshipTypes, Locations, InterestCategories (labels i18n; `customText` quando kind = custom).

---

## 12. Critérios de Aceite

| # | Given / When / Then |
| :--- | :--- |
| **CA-01** | Given share sem include, When GET público, Then `profile == null` e shared page sem seção perfil. |
| **CA-02** | Given profile existente e `includeProfile=true`, When POST share, Then snapshot gravado e GET público traz `profile`. |
| **CA-03** | Given share com perfil, When dono altera `/profile` sem regenerar share, Then GET público ainda mostra snapshot antigo. |
| **CA-04** | Given `includeProfile=true` sem profile, When POST share, Then 422. |
| **CA-05** | Given shared page com `profile`, When exporta PDF/PNG/XLSX/CSV, Then dados do perfil aparecem **após** o checklist. |
| **CA-06** | Given export autenticado com toggle off, When exporta, Then arquivo só com checklist. |
| **CA-07** | Given export autenticado com toggle on e profile, When exporta, Then perfil atual anexado após checklist. |
| **CA-08** | Given payload público, When inspeciona JSON, Then não há login/email/AccountKind/PlanTier/UserKinkId. |

---

## 13. Fora de Escopo

- Share **somente** de perfil (sem checklist).
- Profile público indexável / SEO / matching social.
- Edição do perfil pelo visitante.
- Sincronização automática live do snapshot a cada PUT `/profile`.
- Incluir `AccountKind` / `PlanTier` em qualquer surface pública.
- Alterar senha / apagar conta (trilha S do Perfil).
- Enforcement de plano pago para “poder incluir perfil” (qualquer conta com profile pode; billing futuro se necessário).

---

## 14. Ondas sugeridas (índice)

Detalhamento completo: [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) · progresso em [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

| Onda | Trabalho |
| :--- | :--- |
| **PX-B0** | DTOs + MessageKeys + modelo `SharedProfileSnapshot` |
| **PX-B1** | Migration `IncludeProfile` + `ProfileSnapshotJson` + Fluent conversion |
| **PX-B2** | Service share: snapshot no generate/regenerate/update; GET público mapeia `profile` |
| **PX-B3** | Testes unit/integration share+profile |
| **PX-F0** | Models TS + i18n export/shared |
| **PX-F1** | API FE (`includeProfile` no generate; `profile` no public DTO) |
| **PX-F2** | Toggle painel share + seção na shared page |
| **PX-F3** | Toggle export autenticado + PDF/PNG/XLSX/CSV/Print |
| **PX-F4** | QA: check:i18n, tsc, build, smoke share+export |

```mermaid
flowchart LR
  B0["PX-B0"] --> B1["PX-B1"] --> B2["PX-B2"] --> B3["PX-B3"]
  B0 --> F0["PX-F0"] --> F1["PX-F1"] --> F2["PX-F2"] --> F3["PX-F3"] --> F4["PX-F4"]
  B3 --> F1
```

---

## Referências rápidas

- Preferências e enums: [PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md](../PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md) §4–§5, §9  
- Share Zero-PII: [Feito/CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md](../Feito/CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md) RN-SH-09  
- Tabela de links: [Feito/LinksCompartilhamento/](../Feito/LinksCompartilhamento/)  
- Planos: [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)
