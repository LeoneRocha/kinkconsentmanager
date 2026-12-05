# Levantamento Funcional e Técnico — Perfil do Usuário (`UserKinkProfile`)

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação da página Perfil, tabela dedicada opcional 1:1 e enums de conta em `UserKink`  
**Versão:** 2.1  
**Data:** 5 de Dezembro de 2026  
**Status:** ✅ Implementado (perfil B/F) — Metadata JSON tipado; multi-selects Kind + CustomText; senha/exclusão e share/export em pastas dedicadas  
**Documentos irmãos:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) ([Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Senha + exclusão LGPD](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO.md)) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Estado Atual](#2-estado-atual)
3. [Decisões de Produto](#3-decisões-de-produto)
4. [Modelo de Dados](#4-modelo-de-dados)
5. [Catálogos Canônicos](#5-catálogos-canônicos)
6. [Regras de Negócio](#6-regras-de-negócio)
7. [Requisitos Funcionais](#7-requisitos-funcionais)
8. [Requisitos Não-Funcionais e LGPD](#8-requisitos-não-funcionais-e-lgpd)
9. [Contratos de API](#9-contratos-de-api)
10. [Frontend](#10-frontend)
11. [Critérios de Aceite](#11-critérios-de-aceite)
12. [Fora de Escopo F0](#12-fora-de-escopo-f0)

---

## 1. Visão Geral e Motivação

Hoje `UserKink` guarda apenas credenciais e estado de autenticação (login, hashes, tokens). Ampliar a mesma tabela com preferências kink, papéis, tolerância à dor e interesses deixaria a entidade de conta grande demais e misturaria dados de segurança com dados de perfil.

A feature **Perfil** introduz:

| Peça | Papel |
| :--- | :--- |
| Página `/profile` | Usuário autenticado completa (ou edita) o restante do cadastro |
| Tabela `UserKinkProfiles` | 0..1 profile por conta; **só existe após o primeiro save** |
| Colunas em `UserKinks` | `AccountKind` e `PlanTier` (enums; defaults; **ainda sem enforcement**) |

```mermaid
flowchart LR
  userKink[UserKink]
  profile[UserKinkProfile]
  page["FE /profile"]
  api["GET/PUT /api/v1/profile"]

  userKink -->|"0..1 opcional"| profile
  page --> api
  api --> userKink
  api --> profile
```

---

## 2. Estado Atual

| Peça | Situação |
| :--- | :--- |
| `UserKink` | Login, NormalizedLogin, EmailHash, PasswordHash, ativação/recuperação, refresh tokens, checklists |
| Página Perfil | Inexistente |
| Planos free/pago | Stubs em `ChecklistPlanLimitService` / `ChecklistSharePlanLimitService` (max = 1); **sem coluna** `PlanTier` ainda |
| Roles de participante | Catálogo `participantRoles` em `checklist-v1.json` (reutilizar no perfil) |

---

## 3. Decisões de Produto

| Decisão | Escolha fechada |
| :--- | :--- |
| **Onde vive o perfil** | Tabela dedicada `kink_consent.UserKinkProfiles` |
| **Cardinalidade** | `UserKink` **0..1** `UserKinkProfile` (unique em `UserKinkId`) |
| **Obrigatoriedade** | Profile **não** é criado no register/activate. Só na 1ª gravação bem-sucedida do perfil |
| **Nick/Nome** | `DisplayName` no profile (independente do `Login` da conta) |
| **AccountKind / PlanTier** | Colunas em **`UserKinks`** (conta), não no profile |
| **Defaults de conta** | `AccountKind = General`, `PlanTier = Free` (migration backfill + register) |
| **Uso dos enums nesta fase** | Persistidos apenas; **sem** gates de UI/API admin nem billing |
| **Preferências do perfil** | Uma coluna `Metadata` (`jsonb`/`text`) com **objeto tipado** no domínio/EF (`UserKinkProfileMetadata`) |
| **Roles** | Multi-select (≥ 1 no save) com IDs de `participantRoles` (strings reutilizadas do checklist) — dentro de `Metadata` |
| **Relacionamento** | Multi 0..N de **objetos** `ProfileRelationshipType` (`Kind` + `CustomText?`) — dentro de `Metadata` |
| **Interesses em locais** | Multi 0..N de **objetos** `ProfileLocation` (`Kind` + `CustomText?`) — dentro de `Metadata` |
| **Interesses** | Multi 0..N de **objetos** `ProfileInterestCategory` (`Kind` + `CustomText?`) — dentro de `Metadata` |
| **Dor** | `PainTolerance` = enum tipado `ProfilePainTolerance` + labels via i18n — dentro de `Metadata` |
| **Experiências** | Enum `ProfileExperienceLevel` (incl. `Custom`) + anos opcionais `*ExperienceYears` quando custom — dentro de `Metadata` |
| **API** | `GET` / `PUT /api/v1/profile` autenticado; dono-only |
| **Rota FE** | `/profile` (guard autenticado) |
| **Conta na página Perfil** | Seções **Alterar senha** e **Apagar conta** (LGPD) — [../ALTERAR_SENHA_E_EXCLUSAO_CONTA/](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/) |

---

## 4. Modelo de Dados

### 4.1. Extensão de `UserKinks`

| Coluna | Tipo | Default | Notas |
| :--- | :--- | :--- | :--- |
| `AccountKind` | `smallint` / enum | `General` (0) | `General` \| `Admin` — reservado para melhorias futuras |
| `PlanTier` | `smallint` / enum | `Free` (0) | `Free` \| `Paid` — prepara limites de checklist/share |

```csharp
public enum AccountKind : short
{
    General = 0,
    Admin = 1
}

public enum PlanTier : short
{
    Free = 0,
    Paid = 1
}
```

### 4.2. Entidade `UserKinkProfile`

| Coluna | Tipo | Notas |
| :--- | :--- | :--- |
| `Id` | `bigint` PK | `LongEntityBase` |
| `UserKinkId` | `bigint` FK unique | Dono; cascade delete com usuário |
| `DisplayName` | `varchar(80)` | Nick/Nome de exibição (obrigatório no save) |
| `Metadata` | `jsonb` (PostgreSQL) / serializado como texto JSON | Preferências tipadas — ver §4.3 |
| `CreatedAt` / `UpdatedAt` / `IsActive` | padrão base | Auditoria |

Índices:

- único `IX_UserKinkProfiles_UserKinkId`;
- FK `UserKinkId` → `UserKinks.Id` ON DELETE CASCADE.

```text
UserKink 1 ── 0..1 UserKinkProfile
```

### 4.3. Objeto tipado `UserKinkProfileMetadata` (coluna `Metadata`)

No domínio/EF a propriedade é um **objeto tipado**. Na migration/banco a coluna é **JSON** (`jsonb` no PostgreSQL). Mapeamento via `HasConversion` (serialize/deserialize `System.Text.Json`), **não** várias colunas soltas.

```csharp
/// <summary>Payload tipado persistido na coluna Metadata (jsonb).</summary>
public sealed class UserKinkProfileMetadata
{
    /// <summary>Role IDs (≥ 1 no save válido).</summary>
    public List<string> Roles { get; set; } = new();

    /// <summary>Tolerância à dor (enum tipado; JSON como string snake_case).</summary>
    public ProfilePainTolerance PainTolerance { get; set; }

    /// <summary>Faixa de experiência teórica (enum tipado; JSON como string snake_case).</summary>
    public ProfileExperienceLevel TheoreticalExperience { get; set; }

    /// <summary>Anos informados quando TheoreticalExperience = Custom; null nos demais.</summary>
    public int? TheoreticalExperienceYears { get; set; }

    /// <summary>Faixa de experiência prática (mesmo enum; JSON como string snake_case).</summary>
    public ProfileExperienceLevel PracticalExperience { get; set; }

    /// <summary>Anos informados quando PracticalExperience = Custom; null nos demais.</summary>
    public int? PracticalExperienceYears { get; set; }

    /// <summary>Tipos de relacionamento (0..N; objetos com Kind + CustomText).</summary>
    public List<ProfileRelationshipType> RelationshipTypes { get; set; } = new();

    /// <summary>Interesses em locais (0..N; objetos com Kind + CustomText).</summary>
    public List<ProfileLocation> Locations { get; set; } = new();

    /// <summary>Subcategorias / interesses (0..N; objetos com Kind + CustomText).</summary>
    public List<ProfileInterestCategory> InterestCategories { get; set; } = new();
}

/// <summary>Item de relacionamento. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileRelationshipType
{
    public ProfileRelationshipTypeKind Kind { get; set; }
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse em local. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileLocation
{
    public ProfileLocationKind Kind { get; set; }
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse/categoria. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileInterestCategory
{
    public ProfileInterestCategoryKind Kind { get; set; }
    public string? CustomText { get; set; }
}
```

Fluent API (referência):

```csharp
// Options compartilhadas: JsonStringEnumConverter com IDs snake_case
// ProfilePainTolerance, ProfileExperienceLevel, *Kind enums nos itens.
entity.Property(p => p.Metadata)
    .HasColumnType("jsonb")
    .HasConversion(
        v => JsonSerializer.Serialize(v, ProfileMetadataJsonOptions.Default),
        v => JsonSerializer.Deserialize<UserKinkProfileMetadata>(v, ProfileMetadataJsonOptions.Default)
             ?? new UserKinkProfileMetadata())
    .IsRequired();
```

> **API HTTP** (§9): single-choice e scalars achatados; listas multi são arrays de objetos `{ kind, customText }` (mesmo shape do Metadata).

---

## 5. Catálogos Canônicos

IDs estáveis (inglês snake_case). Labels via i18n BE/FE.

### 5.1. Roles (`participantRoles`)

Reutilizar: `top`, `bottom`, `switch`, `dominant`, `submissive`, `sadist`, `masochist`, `fetishist`, `rigger`, `bunny`, `other`.

### 5.2. Tolerância à dor (`ProfilePainTolerance`)

Single-choice. Persistência JSON usa o **ID string** (`EnumMember` / `JsonStringEnumConverter` com naming snake_case). Labels **somente** via recursos de tradução (não hardcodar na UI).

```csharp
public enum ProfilePainTolerance : short
{
    /// <summary>JSON: "dont_know" — opção inicial do select.</summary>
    DontKnow = 0,

    /// <summary>JSON: "very_low"</summary>
    VeryLow = 1,

    /// <summary>JSON: "low"</summary>
    Low = 2,

    /// <summary>JSON: "medium"</summary>
    Medium = 3,

    /// <summary>JSON: "high"</summary>
    High = 4,

    /// <summary>JSON: "very_high"</summary>
    VeryHigh = 5
}
```

| Membro | ID JSON | MessageKey BE (sugestão) | Chave FE i18n (sugestão) | Label PT (referência) |
| :--- | :--- | :--- | :--- | :--- |
| `DontKnow` | `dont_know` | `Profile.PainTolerance.DontKnow` | `profile.painTolerance.dont_know` | Não sei dizer |
| `VeryLow` | `very_low` | `Profile.PainTolerance.VeryLow` | `profile.painTolerance.very_low` | Muito baixa |
| `Low` | `low` | `Profile.PainTolerance.Low` | `profile.painTolerance.low` | Baixa |
| `Medium` | `medium` | `Profile.PainTolerance.Medium` | `profile.painTolerance.medium` | Média |
| `High` | `high` | `Profile.PainTolerance.High` | `profile.painTolerance.high` | Alta |
| `VeryHigh` | `very_high` | `Profile.PainTolerance.VeryHigh` | `profile.painTolerance.very_high` | Muito alta |

- **BE:** enum em `Domain/Enums/ProfilePainTolerance.cs`; labels em `ProfileMessages*.resx` (todas as culturas).
- **FE:** union/`as const` espelhando os IDs JSON; labels em `assets/i18n/pages/profile/{lang}.json` (helper tipo `getPainToleranceLabel(id)`).
- **Validação:** valor obrigatório e ∈ enum (`IsInEnum` / `IsDefined`).

### 5.3. Experiência teórica / prática (`ProfileExperienceLevel`)

Mesma escala para **teoria** e **prática** (dois campos de nível + dois campos de anos custom). Persistência JSON usa o **ID string** do enum (`JsonStringEnumConverter` snake_case). Labels **somente** via i18n.

```csharp
public enum ProfileExperienceLevel : short
{
    /// <summary>JSON: "none"</summary>
    None = 0,

    /// <summary>JSON: "0_3"</summary>
    Years0To3 = 1,

    /// <summary>JSON: "3_5"</summary>
    Years3To5 = 2,

    /// <summary>JSON: "5_10"</summary>
    Years5To10 = 3,

    /// <summary>JSON: "10_plus"</summary>
    Years10Plus = 4,

    /// <summary>JSON: "custom" — usuário informa os anos em *ExperienceYears.</summary>
    Custom = 5
}
```

| Membro | ID JSON | MessageKey BE (sugestão) | Chave FE i18n (sugestão) | Label PT (referência) |
| :--- | :--- | :--- | :--- | :--- |
| `None` | `none` | `Profile.Experience.None` | `profile.experienceLevels.none` | Nenhuma / iniciante |
| `Years0To3` | `0_3` | `Profile.Experience.Years0To3` | `profile.experienceLevels.0_3` | 0–3 anos |
| `Years3To5` | `3_5` | `Profile.Experience.Years3To5` | `profile.experienceLevels.3_5` | 3–5 anos |
| `Years5To10` | `5_10` | `Profile.Experience.Years5To10` | `profile.experienceLevels.5_10` | 5–10 anos |
| `Years10Plus` | `10_plus` | `Profile.Experience.Years10Plus` | `profile.experienceLevels.10_plus` | 10+ anos |
| `Custom` | `custom` | `Profile.Experience.Custom` | `profile.experienceLevels.custom` | Personalizado (informar anos) |

Campos companheiros em `Metadata` / DTO:

| Campo | Tipo | Regra |
| :--- | :--- | :--- |
| `TheoreticalExperienceYears` | `int?` | Obrigatório (0–99) se `TheoreticalExperience == Custom`; **null** caso contrário (service zera no save) |
| `PracticalExperienceYears` | `int?` | Obrigatório (0–99) se `PracticalExperience == Custom`; **null** caso contrário |

- **BE:** enum + validação condicional no FluentValidation; labels em `ProfileMessages*.resx`.
- **FE:** select do enum; se `custom`, exibe input numérico de anos (label i18n `profile.experienceYears` / `profile.experienceLevels.customYearsHint`).
- **Validação:** nível ∈ enum; se `custom` → anos presentes e ∈ 0..99; se não `custom` → anos ausentes/null.

### 5.4. Tipo de relacionamento (objeto `ProfileRelationshipType`, multi 0..N)

Cada item da lista é um **objeto** (não um enum solto). O discriminador vive em `Kind`; o texto livre em `CustomText` **no mesmo objeto**.

```csharp
public enum ProfileRelationshipTypeKind : short
{
    NotInformed = 0,       // not_informed — opção inicial; exclusiva
    CasualSessions = 1,    // casual_sessions
    Monogamy = 2,          // monogamy
    NonMonogamy = 3,       // non_monogamy
    Cuckolding = 4,        // cuckolding
    MultiplePartners = 5,  // multiple_partners
    Swing = 6,             // swing
    Polyamory = 7,         // polyamory
    Tpe = 8,               // tpe
    Epe = 9,               // epe
    Ppe = 10,              // ppe
    Availability247 = 11,  // availability_24_7
    Custom = 12            // custom — CustomText no item
}

// objeto por item — ver §4.3
```

| Kind | ID JSON | MessageKey BE | Chave FE i18n | Label PT (referência) |
| :--- | :--- | :--- | :--- | :--- |
| `NotInformed` | `not_informed` | `Profile.RelationshipType.NotInformed` | `profile.relationshipTypes.not_informed` | Não informado |
| `CasualSessions` | `casual_sessions` | `Profile.RelationshipType.CasualSessions` | `profile.relationshipTypes.casual_sessions` | Sessões avulsas |
| `Monogamy` | `monogamy` | `Profile.RelationshipType.Monogamy` | `profile.relationshipTypes.monogamy` | Monogamia |
| `NonMonogamy` | `non_monogamy` | `Profile.RelationshipType.NonMonogamy` | `profile.relationshipTypes.non_monogamy` | Não-monogamia |
| `Cuckolding` | `cuckolding` | `Profile.RelationshipType.Cuckolding` | `profile.relationshipTypes.cuckolding` | Cuckolding |
| `MultiplePartners` | `multiple_partners` | `Profile.RelationshipType.MultiplePartners` | `profile.relationshipTypes.multiple_partners` | Múltiplos parceiros |
| `Swing` | `swing` | `Profile.RelationshipType.Swing` | `profile.relationshipTypes.swing` | Swing (troca de casais) |
| `Polyamory` | `polyamory` | `Profile.RelationshipType.Polyamory` | `profile.relationshipTypes.polyamory` | Poliamor |
| `Tpe` | `tpe` | `Profile.RelationshipType.Tpe` | `profile.relationshipTypes.tpe` | Troca de poder (TPE) |
| `Epe` | `epe` | `Profile.RelationshipType.Epe` | `profile.relationshipTypes.epe` | Troca Erótica de Poder (EPE) |
| `Ppe` | `ppe` | `Profile.RelationshipType.Ppe` | `profile.relationshipTypes.ppe` | Troca Parcial de Poder (PPE) |
| `Availability247` | `availability_24_7` | `Profile.RelationshipType.Availability247` | `profile.relationshipTypes.availability_24_7` | Disponibilidade 24/7 |
| `Custom` | `custom` | `Profile.RelationshipType.Custom` | `profile.relationshipTypes.custom` | Personalizado (digitar) |

| Prop no objeto | Regra |
| :--- | :--- |
| `Kind` | Obrigatório; ∈ `ProfileRelationshipTypeKind`; `Kind` únicos na lista |
| `CustomText` | Obrigatório (trim, 1–80) se `Kind == Custom`; **null** nos demais |

> **Exclusividade `NotInformed`:** se algum item tem `Kind = NotInformed`, a lista deve ter exatamente esse item (com `CustomText = null`).
>
> Exemplo JSON: `[{ "kind": "monogamy" }, { "kind": "custom", "customText": "DSN" }]`

### 5.5. Interesses em locais (objeto `ProfileLocation`, multi 0..N)

Preferências de **onde** a pessoa tem interesse em praticar / se encontrar (não geolocalização).

```csharp
public enum ProfileLocationKind : short
{
    Private = 0,           // private
    PublicControlled = 1,  // public_controlled
    ClubsMeetings = 2,     // clubs_meetings
    Custom = 3             // custom — CustomText no item
}
```

| Kind | ID JSON | MessageKey BE | Chave FE i18n | Label PT (referência) |
| :--- | :--- | :--- | :--- | :--- |
| `Private` | `private` | `Profile.Location.Private` | `profile.locations.private` | Privado |
| `PublicControlled` | `public_controlled` | `Profile.Location.PublicControlled` | `profile.locations.public_controlled` | Público (exibição controlada) |
| `ClubsMeetings` | `clubs_meetings` | `Profile.Location.ClubsMeetings` | `profile.locations.clubs_meetings` | Clubes / Meetings |
| `Custom` | `custom` | `Profile.Location.Custom` | `profile.locations.custom` | Personalizado (digitar) |

| Prop no objeto | Regra |
| :--- | :--- |
| `Kind` | Obrigatório; ∈ `ProfileLocationKind`; `Kind` únicos na lista |
| `CustomText` | Obrigatório (trim, 1–80) se `Kind == Custom`; **null** nos demais |

> Label de seção FE: **Interesses em locais**. Ex.: `[{ "kind": "private" }, { "kind": "custom", "customText": "hotel" }]`

### 5.6. Subcategorias / interesses (objeto `ProfileInterestCategory`, multi 0..N)

Mesmo padrão: objeto por item com `Kind` + `CustomText`.

```csharp
public enum ProfileInterestCategoryKind : short
{
    SexualActs = 0,              // sexual_acts
    Bondage = 1,                 // bondage
    ShibariRope = 2,             // shibari_rope
    SadismMasochism = 3,         // sadism_masochism
    DominationSubmission = 4,    // domination_submission
    HumiliationDegradation = 5,  // humiliation_degradation
    RolePlay = 6,                // role_play
    Fetishes = 7,                // fetishes
    People = 8,                  // people
    Clothing = 9,                // clothing
    RestraintEquipment = 10,     // restraint_equipment
    StimulationEquipment = 11,   // stimulation_equipment
    BodilyFluids = 12,           // bodily_fluids
    Custom = 13                  // custom — CustomText no item
}
```

| Kind | ID JSON | MessageKey BE | Chave FE i18n | Label PT (referência) |
| :--- | :--- | :--- | :--- | :--- |
| `SexualActs` | `sexual_acts` | `Profile.InterestCategory.SexualActs` | `profile.interestCategories.sexual_acts` | Atos sexuais |
| `Bondage` | `bondage` | `Profile.InterestCategory.Bondage` | `profile.interestCategories.bondage` | Bondage |
| `ShibariRope` | `shibari_rope` | `Profile.InterestCategory.ShibariRope` | `profile.interestCategories.shibari_rope` | Shibari / Rope Play |
| `SadismMasochism` | `sadism_masochism` | `Profile.InterestCategory.SadismMasochism` | `profile.interestCategories.sadism_masochism` | Sadismo e Masoquismo |
| `DominationSubmission` | `domination_submission` | `Profile.InterestCategory.DominationSubmission` | `profile.interestCategories.domination_submission` | Dominação e Submissão |
| `HumiliationDegradation` | `humiliation_degradation` | `Profile.InterestCategory.HumiliationDegradation` | `profile.interestCategories.humiliation_degradation` | Humilhação e Degradação |
| `RolePlay` | `role_play` | `Profile.InterestCategory.RolePlay` | `profile.interestCategories.role_play` | Role Play |
| `Fetishes` | `fetishes` | `Profile.InterestCategory.Fetishes` | `profile.interestCategories.fetishes` | Fetiches |
| `People` | `people` | `Profile.InterestCategory.People` | `profile.interestCategories.people` | Pessoas |
| `Clothing` | `clothing` | `Profile.InterestCategory.Clothing` | `profile.interestCategories.clothing` | Vestimentas |
| `RestraintEquipment` | `restraint_equipment` | `Profile.InterestCategory.RestraintEquipment` | `profile.interestCategories.restraint_equipment` | Equipamentos de Contenção |
| `StimulationEquipment` | `stimulation_equipment` | `Profile.InterestCategory.StimulationEquipment` | `profile.interestCategories.stimulation_equipment` | Equipamentos de Estimulação |
| `BodilyFluids` | `bodily_fluids` | `Profile.InterestCategory.BodilyFluids` | `profile.interestCategories.bodily_fluids` | Fluidos Corporais |
| `Custom` | `custom` | `Profile.InterestCategory.Custom` | `profile.interestCategories.custom` | Personalizado (digitar) |

| Prop no objeto | Regra |
| :--- | :--- |
| `Kind` | Obrigatório; ∈ `ProfileInterestCategoryKind`; `Kind` únicos na lista |
| `CustomText` | Obrigatório (trim, 1–80) se `Kind == Custom`; **null** nos demais |

> Kinds **estáticos** + i18n. Sem tabela de lookup. **Roles** permanecem strings de `participantRoles`.

---

## 6. Regras de Negócio

| Código | Regra |
| :--- | :--- |
| **RN-PF-01** | Profile é opcional. Conta ativa sem profile é válida. |
| **RN-PF-02** | No máximo um profile por `UserKinkId` (unique). |
| **RN-PF-03** | Primeiro `PUT` bem-sucedido **cria** o profile; seguintes **atualizam**. |
| **RN-PF-04** | `GET` sem profile → `404` com MessageKey `Profile.NotFound` (ou envelope 200 com `data: null` — **fechado: 404** para alinhar a `Checklist.NotFound`). |
| **RN-PF-05** | `DisplayName` obrigatório (trim, 1–80). |
| **RN-PF-06** | `Metadata.Roles` ≥ 1 ID válido do catálogo de roles. |
| **RN-PF-07** | `Metadata.PainTolerance` obrigatório e ∈ enum `ProfilePainTolerance`; `TheoreticalExperience` / `PracticalExperience` obrigatórios e ∈ enum `ProfileExperienceLevel`. Se nível = `Custom`, `*ExperienceYears` obrigatório (0–99); senão `*ExperienceYears` deve ser null. |
| **RN-PF-08** | Arrays de objetos `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory`: 0..N; `Kind` ∈ enum `*Kind`; `Kind` únicos; se `Kind == Custom` → `CustomText` 1–80 no **mesmo item**; senão `CustomText` null. Em relacionamento: `NotInformed` exclusivo. |
| **RN-PF-09** | Preferências de perfil vivem **somente** em `Metadata` (objeto tipado ↔ coluna JSON única). |
| **RN-PF-10** | Somente o dono autenticado lê/grava o próprio profile. |
| **RN-PF-11** | `AccountKind` / `PlanTier` não são editáveis pelo cliente nesta fase (defaults no register/migration). |
| **RN-PF-12** | Apagar conta (trilha dedicada): hard delete de `UserKink` com cascade de profile, checklists, shares e tokens — ver plano de exclusão LGPD. |

---

## 7. Requisitos Funcionais

| Código | Requisito |
| :--- | :--- |
| **RF-PF-01** | Página Perfil autenticada com formulário completo das seções do §5. |
| **RF-PF-02** | Carregar profile existente e preencher o formulário. |
| **RF-PF-03** | Estado “sem profile”: formulário vazio / placeholders; primeiro save cria. |
| **RF-PF-04** | Validação client + server (FluentValidation). |
| **RF-PF-05** | Feedback de sucesso/erro via MessageKey localizado. |
| **RF-PF-06** | Link de navegação para Perfil no shell autenticado (header/menu). |
| **RF-PF-07** | Expor `accountKind` / `planTier` no DTO de auth/me ou profile envelope **somente leitura** (preparação; UI não age sobre isso nesta fase). |

---

## 8. Requisitos Não-Funcionais e LGPD

| Código | Requisito |
| :--- | :--- |
| **RNF-PF-01** | Dados de preferências kink são sensíveis: dono-only; sem endpoints públicos. |
| **RNF-PF-02** | Não logar conteúdo de roles/interesses em plain text detalhado. |
| **RNF-PF-03** | i18n BE (`ProfileMessages*.resx`, labels de todos os enums de perfil) + FE (`pages/profile`: `painTolerance.*`, `experienceLevels.*`, `relationshipTypes.*`, `locations.*`, `interestCategories.*`) em todas as culturas suportadas. |
| **RNF-PF-04** | Paridade `check:i18n` e testes de validator/service/API. |
| **RNF-PF-05** | Migration com backfill `AccountKind=General`, `PlanTier=Free` para linhas existentes. |

---

## 9. Contratos de API

### 9.1. Rotas

| Método | Rota | Auth | Comportamento |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/profile` | Sim | Profile do usuário; 404 se inexistente |
| `PUT` | `/api/v1/profile` | Sim | Upsert (cria ou atualiza) |

### 9.2. DTOs (C#)

Single-choice/scalars achatados; listas multi espelham os **objetos** do Metadata (`Kind` + `CustomText`).

```csharp
public sealed record UpsertUserKinkProfileRequestDto(
    string DisplayName,
    IReadOnlyList<string> Roles,
    ProfilePainTolerance PainTolerance,
    ProfileExperienceLevel TheoreticalExperience,
    int? TheoreticalExperienceYears,
    ProfileExperienceLevel PracticalExperience,
    int? PracticalExperienceYears,
    IReadOnlyList<ProfileRelationshipType> RelationshipTypes,
    IReadOnlyList<ProfileLocation> Locations,
    IReadOnlyList<ProfileInterestCategory> InterestCategories);

public sealed record UserKinkProfileDto(
    long Id,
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
    AccountKind AccountKind,
    PlanTier PlanTier,
    DateTime CreatedAt,
    DateTime UpdatedAt);

// Mapeamento service (conceitual):
// Metadata = new UserKinkProfileMetadata {
//   Roles = request.Roles.ToList(),
//   PainTolerance = request.PainTolerance,
//   ...
// };
```

### 9.3. MessageKeys sugeridos

| Key | Uso |
| :--- | :--- |
| `Profile.Retrieved` | GET 200 |
| `Profile.Saved` | PUT 200 |
| `Profile.NotFound` | GET 404 |
| `Profile.ValidationFailed` | PUT 400/422 |

### 9.4. TypeScript (espelho)

```ts
export type AccountKind = 'General' | 'Admin';
export type PlanTier = 'Free' | 'Paid';

/** IDs JSON do enum ProfilePainTolerance (wire format). */
export type ProfilePainToleranceId =
  | 'dont_know'
  | 'very_low'
  | 'low'
  | 'medium'
  | 'high'
  | 'very_high';

export const PROFILE_PAIN_TOLERANCES = [
  'dont_know',
  'very_low',
  'low',
  'medium',
  'high',
  'very_high',
] as const satisfies readonly ProfilePainToleranceId[];

/** IDs JSON do enum ProfileExperienceLevel (wire format). */
export type ProfileExperienceLevelId =
  | 'none'
  | '0_3'
  | '3_5'
  | '5_10'
  | '10_plus'
  | 'custom';

export const PROFILE_EXPERIENCE_LEVELS = [
  'none',
  '0_3',
  '3_5',
  '5_10',
  '10_plus',
  'custom',
] as const satisfies readonly ProfileExperienceLevelId[];

/** Kind IDs — ProfileRelationshipTypeKind */
export type ProfileRelationshipTypeKindId =
  | 'not_informed'
  | 'casual_sessions'
  | 'monogamy'
  | 'non_monogamy'
  | 'cuckolding'
  | 'multiple_partners'
  | 'swing'
  | 'polyamory'
  | 'tpe'
  | 'epe'
  | 'ppe'
  | 'availability_24_7'
  | 'custom';

export const PROFILE_RELATIONSHIP_TYPE_KINDS = [
  'not_informed',
  'casual_sessions',
  'monogamy',
  'non_monogamy',
  'cuckolding',
  'multiple_partners',
  'swing',
  'polyamory',
  'tpe',
  'epe',
  'ppe',
  'availability_24_7',
  'custom',
] as const satisfies readonly ProfileRelationshipTypeKindId[];

/** Kind IDs — ProfileLocationKind */
export type ProfileLocationKindId =
  | 'private'
  | 'public_controlled'
  | 'clubs_meetings'
  | 'custom';

export const PROFILE_LOCATION_KINDS = [
  'private',
  'public_controlled',
  'clubs_meetings',
  'custom',
] as const satisfies readonly ProfileLocationKindId[];

/** Kind IDs — ProfileInterestCategoryKind */
export type ProfileInterestCategoryKindId =
  | 'sexual_acts'
  | 'bondage'
  | 'shibari_rope'
  | 'sadism_masochism'
  | 'domination_submission'
  | 'humiliation_degradation'
  | 'role_play'
  | 'fetishes'
  | 'people'
  | 'clothing'
  | 'restraint_equipment'
  | 'stimulation_equipment'
  | 'bodily_fluids'
  | 'custom';

export const PROFILE_INTEREST_CATEGORY_KINDS = [
  'sexual_acts',
  'bondage',
  'shibari_rope',
  'sadism_masochism',
  'domination_submission',
  'humiliation_degradation',
  'role_play',
  'fetishes',
  'people',
  'clothing',
  'restraint_equipment',
  'stimulation_equipment',
  'bodily_fluids',
  'custom',
] as const satisfies readonly ProfileInterestCategoryKindId[];

/** Objeto por item (wire = Metadata). */
export interface ProfileRelationshipType {
  readonly kind: ProfileRelationshipTypeKindId;
  readonly customText: string | null;
}

export interface ProfileLocation {
  readonly kind: ProfileLocationKindId;
  readonly customText: string | null;
}

export interface ProfileInterestCategory {
  readonly kind: ProfileInterestCategoryKindId;
  readonly customText: string | null;
}

export interface UserProfileDto {
  readonly id: number;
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
  readonly accountKind: AccountKind;
  readonly planTier: PlanTier;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UpsertUserProfileRequest {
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
}
```

---

## 10. Frontend

### 10.1. Rota e shell

- `APP_ROUTE_*`: `/profile`.
- Guard de autenticação (mesmo padrão de `/checklist/fill` / export autenticado).
- Entrada no menu/header quando logado: **Perfil**.

### 10.2. UX do formulário (seções)

1. Nick / Nome (`DisplayName`)
2. Roles (chips / multi-select, ≥ 1)
3. Tolerância à dor (select alimentado pelo enum `ProfilePainTolerance` + i18n)
4. Experiência teórica e prática (selects `ProfileExperienceLevel` + i18n; se `custom`, input numérico de anos)
5. Tipo de relacionamento (multi de objetos `{ kind, customText }`; `not_informed` exclusivo)
6. Interesses em locais (multi de objetos `{ kind, customText }`)
7. Subcategorias / interesses (multi de objetos `{ kind, customText }`)
8. CTA **Salvar perfil**
9. **Alterar senha** (seção Conta / Segurança — plano dedicado)
10. **Apagar conta** (zona de perigo LGPD — plano dedicado)

Estado sem profile: não bloquear navegação; copy “Complete seu perfil quando quiser”.

---

## 11. Critérios de Aceite

| # | Given / When / Then |
| :--- | :--- |
| **CA-01** | Given conta nova sem profile, When GET `/profile`, Then 404 `Profile.NotFound`. |
| **CA-02** | Given payload válido, When PUT `/profile` pela 1ª vez, Then 200, 1 linha em `UserKinkProfiles`, GET seguinte 200. |
| **CA-03** | Given profile existente, When PUT com DisplayName novo, Then atualiza a mesma linha (mesmo `Id`). |
| **CA-04** | Given roles vazio ou DisplayName em branco, When PUT, Then 422 e MessageKey de validação. |
| **CA-05** | Given ID de catálogo inválido, When PUT, Then 422. |
| **CA-06** | Given migration, When usuários legados, Then `AccountKind=General` e `PlanTier=Free`. |
| **CA-07** | Given FE autenticado, When abre `/profile` sem profile, Then formulário vazio editável; após salvar, recarrega dados. |
| **CA-08** | Given usuário B, When tenta acessar profile de A, Then impossível (sem id na rota — sempre “meu” profile). |

---

## 12. Fora de Escopo F0 (preferências)

- Billing / gateway / mudança de `PlanTier` pelo usuário.
- Painel admin ou gates baseados em `AccountKind`.
- Profile público isolado / share só de perfil (sem checklist). Inclusão **opt-in** do perfil no share/export do checklist: [../PerfilNoShareExport/LEVANTAMENTO_FUNCIONAL_TECNICO.md](../PerfilNoShareExport/LEVANTAMENTO_FUNCIONAL_TECNICO.md).
- Upload de avatar.
- Enforcement automático de `PlanTier` nos services de checklist/share (pode consumir a coluna numa onda posterior).
- Tabela de lookup normalizada para catálogos (permanecem estáticos).
- Detalhamento de endpoints/UX de **alterar senha** e **apagar conta** — coberto em [../ALTERAR_SENHA_E_EXCLUSAO_CONTA/LEVANTAMENTO_FUNCIONAL_TECNICO.md](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (não “fora de produto”; só fora deste F0 de preferências).
