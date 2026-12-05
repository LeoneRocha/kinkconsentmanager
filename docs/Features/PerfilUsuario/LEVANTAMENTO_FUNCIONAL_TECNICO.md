# Levantamento Funcional e Técnico — Perfil do Usuário (`UserKinkProfile`)

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação da página Perfil, tabela dedicada opcional 1:1 e enums de conta em `UserKink`  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** Pronto para implementação (documentação)  
**Documentos irmãos:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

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
| **Roles** | Multi-select (≥ 1 no save) com IDs de `participantRoles` |
| **Relacionamento / Locais / Subcategorias** | Multi-select de IDs canônicos (JSON array) |
| **Dor / Experiências** | Escalas single-choice fechadas |
| **API** | `GET` / `PUT /api/v1/profile` autenticado; dono-only |
| **Rota FE** | `/profile` (guard autenticado) |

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
| `RolesJson` | `jsonb` / `text` | Array JSON de role IDs (≥ 1) |
| `PainTolerance` | `varchar(32)` | ID da escala de dor |
| `TheoreticalExperience` | `varchar(32)` | ID da faixa teórica |
| `PracticalExperience` | `varchar(32)` | ID da faixa prática |
| `RelationshipTypesJson` | `jsonb` / `text` | Array de IDs (pode ser vazio) |
| `LocationsJson` | `jsonb` / `text` | Array de IDs (pode ser vazio) |
| `InterestCategoriesJson` | `jsonb` / `text` | Subcategorias / interesses (pode ser vazio) |
| `CreatedAt` / `UpdatedAt` / `IsActive` | padrão base | Auditoria |

Índices:

- único `IX_UserKinkProfiles_UserKinkId`;
- FK `UserKinkId` → `UserKinks.Id` ON DELETE CASCADE.

```text
UserKink 1 ── 0..1 UserKinkProfile
```

---

## 5. Catálogos Canônicos

IDs estáveis (inglês snake_case). Labels via i18n BE/FE.

### 5.1. Roles (`participantRoles`)

Reutilizar: `top`, `bottom`, `switch`, `dominant`, `submissive`, `sadist`, `masochist`, `fetishist`, `rigger`, `bunny`, `other`.

### 5.2. Tolerância à dor (`PainTolerance`)

| ID | Label PT (sugestão) |
| :--- | :--- |
| `very_low` | Muito baixa |
| `low` | Baixa |
| `medium` | Média |
| `high` | Alta |
| `very_high` | Muito alta |

### 5.3. Experiência teórica / prática

| ID | Label PT (sugestão) |
| :--- | :--- |
| `none` | Nenhuma / iniciante |
| `0_3` | 0–3 anos |
| `3_5` | 3–5 anos |
| `5_10` | 5–10 anos |
| `10_plus` | 10+ anos |

### 5.4. Tipo de relacionamento (multi)

| ID | Label PT |
| :--- | :--- |
| `casual_sessions` | Sessões avulsas |
| `monogamy` | Monogamia |
| `non_monogamy` | Não-monogamia |
| `cuckolding` | Cuckolding |
| `multiple_partners` | Múltiplos parceiros |
| `swing` | Swing (troca de casais) |
| `polyamory` | Poliamor |
| `tpe` | Troca de poder (TPE) |
| `epe` | Troca Erótica de Poder (EPE) |
| `ppe` | Troca Parcial de Poder (PPE) |
| `availability_24_7` | Disponibilidade 24/7 |

### 5.5. Locais (multi)

| ID | Label PT |
| :--- | :--- |
| `private` | Privado |
| `public_controlled` | Público (exibição controlada) |
| `clubs_meetings` | Clubes / Meetings |

### 5.6. Subcategorias / interesses (multi)

| ID | Label PT |
| :--- | :--- |
| `sexual_acts` | Atos sexuais |
| `bondage` | Bondage |
| `shibari_rope` | Shibari / Rope Play |
| `sadism_masochism` | Sadismo e Masoquismo |
| `domination_submission` | Dominação e Submissão |
| `humiliation_degradation` | Humilhação e Degradação |
| `role_play` | Role Play |
| `fetishes` | Fetiches |
| `people` | Pessoas |
| `clothing` | Vestimentas |
| `restraint_equipment` | Equipamentos de Contenção |
| `stimulation_equipment` | Equipamentos de Estimulação |
| `bodily_fluids` | Fluidos Corporais |

> Catálogo **estático** (constantes + i18n). Sem tabela de lookup nesta fase.

---

## 6. Regras de Negócio

| Código | Regra |
| :--- | :--- |
| **RN-PF-01** | Profile é opcional. Conta ativa sem profile é válida. |
| **RN-PF-02** | No máximo um profile por `UserKinkId` (unique). |
| **RN-PF-03** | Primeiro `PUT` bem-sucedido **cria** o profile; seguintes **atualizam**. |
| **RN-PF-04** | `GET` sem profile → `404` com MessageKey `Profile.NotFound` (ou envelope 200 com `data: null` — **fechado: 404** para alinhar a `Checklist.NotFound`). |
| **RN-PF-05** | `DisplayName` obrigatório (trim, 1–80). |
| **RN-PF-06** | `RolesJson` ≥ 1 ID válido do catálogo de roles. |
| **RN-PF-07** | `PainTolerance`, `TheoreticalExperience`, `PracticalExperience` obrigatórios e ∈ catálogo. |
| **RN-PF-08** | Arrays de relacionamento/locais/interesses: 0..N; cada ID ∈ catálogo; sem duplicatas. |
| **RN-PF-09** | Somente o dono autenticado lê/grava o próprio profile. |
| **RN-PF-10** | `AccountKind` / `PlanTier` não são editáveis pelo cliente nesta fase (defaults no register/migration). |
| **RN-PF-11** | Apagar conta/cascade remove o profile. |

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
| **RNF-PF-03** | i18n BE (`ProfileMessages*.resx`) + FE (`pages/profile` ou `common`) em todas as culturas suportadas. |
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

```csharp
public sealed record UpsertUserKinkProfileRequestDto(
    string DisplayName,
    IReadOnlyList<string> Roles,
    string PainTolerance,
    string TheoreticalExperience,
    string PracticalExperience,
    IReadOnlyList<string> RelationshipTypes,
    IReadOnlyList<string> Locations,
    IReadOnlyList<string> InterestCategories);

public sealed record UserKinkProfileDto(
    long Id,
    string DisplayName,
    IReadOnlyList<string> Roles,
    string PainTolerance,
    string TheoreticalExperience,
    string PracticalExperience,
    IReadOnlyList<string> RelationshipTypes,
    IReadOnlyList<string> Locations,
    IReadOnlyList<string> InterestCategories,
    AccountKind AccountKind,
    PlanTier PlanTier,
    DateTime CreatedAt,
    DateTime UpdatedAt);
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

export interface UserProfileDto {
  readonly id: number;
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: string;
  readonly theoreticalExperience: string;
  readonly practicalExperience: string;
  readonly relationshipTypes: readonly string[];
  readonly locations: readonly string[];
  readonly interestCategories: readonly string[];
  readonly accountKind: AccountKind;
  readonly planTier: PlanTier;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UpsertUserProfileRequest {
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: string;
  readonly theoreticalExperience: string;
  readonly practicalExperience: string;
  readonly relationshipTypes: readonly string[];
  readonly locations: readonly string[];
  readonly interestCategories: readonly string[];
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
3. Tolerância à dor (radio / select)
4. Experiência teórica e prática (selects)
5. Tipo de relacionamento (multi)
6. Locais (multi)
7. Subcategorias / interesses (multi, agrupáveis visualmente)
8. CTA **Salvar perfil**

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

## 12. Fora de Escopo F0

- Billing / gateway / mudança de `PlanTier` pelo usuário.
- Painel admin ou gates baseados em `AccountKind`.
- Profile público / share de perfil.
- Upload de avatar.
- Enforcement automático de `PlanTier` nos services de checklist/share (pode consumir a coluna numa onda posterior).
- Tabela de lookup normalizada para catálogos (permanecem estáticos).
