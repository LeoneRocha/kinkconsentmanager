# Plano de Implementação Backend — Proteção no Compartilhamento do Checklist (Controle de Exportação pelo Parceiro)

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Documento:** Plano técnico Backend — ondas PCE-B0 a PCE-B3, arquivos-alvo e testes  
**Versão:** 0.1 (inicial)  
**Data:** 18/12/2026  
**Status:** Planejado — **nada implementado**; este documento é somente documentação  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend Vinculado:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> **Escopo deste plano:** apenas o **Requisito 1** (controle de exportação pelo parceiro) tem trabalho de backend. Os Requisitos 2 (impressão/seleção) são só frontend. Os Requisitos 3 (captura de tela no celular) e 4 (criptografia ponta a ponta) ficam na fase futura (seção 9).

---

## 0. Padrões assumidos (decisões D1–D12 ainda não respondidas)

As decisões em aberto D1–D12 do levantamento ainda não foram respondidas pelo usuário. Para deixar o plano implementável, foram adotados padrões conservadores e retrocompatíveis. **Todos podem ser revistos antes da implementação.**

| Decisão | Padrão assumido | Marca |
|---|---|---|
| **D1** Links antigos | Links existentes recebem `AllowPartnerExport = true` (comportamento atual preservado) | [Padrão assumido — revisável antes da implementação] |
| **D2** Padrão em links novos | `true` (permitido); o dono escolhe desmarcar na ativação | [Padrão assumido — revisável antes da implementação] |
| **D3** Escopo | A restrição vale só para a visão do parceiro (`/checklist/shared/:token`); o checklist do próprio dono nunca é bloqueado | [Padrão assumido — revisável antes da implementação] |
| **D4 / D5** Impressão, seleção e botão Imprimir | Seguem a mesma opção `AllowPartnerExport`: com `false`, esconder e bloquear PNG, PDF, CSV, Excel **e Imprimir**, e ativar as proteções de impressão/seleção | [Padrão assumido — revisável antes da implementação] |
| **D6** Alterar depois de ativar | Permitir alterar **sem regenerar o link**, pelo mesmo mecanismo já usado por `IncludeProfile`: `POST /api/v1/checklists/current/share` com `Regenerate = false` e o novo valor. **Não** usar o `PATCH /api/v1/checklists/current/share`, que hoje é restrito ao plano pago e só altera `Label`/`ExpiresPreset`/`ExpiresAtUtc` (ver seção 3.3) | [Padrão assumido — revisável antes da implementação] |
| **D7** Planos | Disponível para todos os planos (free e pago), como `IncludeProfile` | [Padrão assumido — revisável antes da implementação] |
| **D8** Aviso ao parceiro | Mostrar aviso discreto quando bloqueado (frontend) | [Padrão assumido — revisável antes da implementação] |
| **D9** Marca d'água | Fora desta entrega; ideia futura | [Padrão assumido — revisável antes da implementação] |
| **D10** Captura de tela no celular | Fase futura / roadmap (seção 9) | [Padrão assumido — revisável antes da implementação] |
| **D11** Criptografia ponta a ponta | Fase futura / roadmap (seção 9) | [Padrão assumido — revisável antes da implementação] |
| **D12** Idiomas | Somente `pt-BR`, `en-US` e `es-ES` | [Padrão assumido — revisável antes da implementação] |

> **Diferença em relação a uma sugestão anterior:** foi sugerido alterar a opção via `PATCH /api/v1/checklists/current/share`. A leitura do código mostrou que esse `PATCH` (`UpdateShareMetadataAsync` em `UserKinkChecklistService`) recusa com **403** usuários do plano free quando `Label` é enviado e não invalida o cache público do token. Por isso o padrão assumido segue o caminho do `IncludeProfile`, que já alterna uma opção do link ativo pelo `POST` sem regenerar e já invalida o cache.

---

## 1. Diretrizes

1. **Retrocompatível** — coluna nova com `DEFAULT true`; clientes antigos que não enviam `allowPartnerExport` continuam funcionando.
2. **Espelhar `IncludeProfile`** — mesmo padrão de campo opcional `bool?` no `POST`, mesma semântica de "null = não alterar / aplicar padrão".
3. **Sem mudança de autorização** — endpoints continuam com a autenticação atual (`ChecklistsController` autenticado; `SharedChecklistsController` anônimo).
4. **Cache coerente** — toda alteração do valor em link ativo invalida o cache público do token com `ISharedChecklistCacheService.InvalidateAsync`.
5. **Limite honesto** — o backend informa a restrição ao frontend; como as exportações são geradas no navegador a partir do `AnswersJson` já entregue, não existe endpoint de exportação no servidor para recusar (levantamento, seção 3.3).
6. **Governança git** — não fazer commit/push autônomo.

---

## 2. Ondas Backend

```mermaid
flowchart TD
  B0["PCE-B0: Contratos (entidade, DTOs, MessageKeys)"]
  B1["PCE-B1: Persistência (configuração EF + migration)"]
  B2["PCE-B2: Domínio (generate/regenerate/toggle, GET público, cache)"]
  B3["PCE-B3: Testes BE"]
  B0 --> B1 --> B2 --> B3
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **PCE-B0** | `AllowPartnerExport` na entidade, DTOs e novas `MessageKey` | — |
| **PCE-B1** | Configuração EF e migration PostgreSQL com `defaultValue: true` | B0 |
| **PCE-B2** | Regras no `UserKinkChecklistService`, resposta pública e cache | B1 |
| **PCE-B3** | Testes unitários e de integração | B2 |

---

## 3. Arquivos-alvo

### 3.1. Arquivos existentes a alterar

| Arquivo | Alteração |
| :--- | :--- |
| `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkChecklistShare.cs` | Nova propriedade `public bool AllowPartnerExport { get; set; } = true;` |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs` | `entity.Property(s => s.AllowPartnerExport).IsRequired().HasDefaultValue(true);` |
| `backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/UserKinkChecklistDtos.cs` | `GenerateChecklistShareRequestDto` (+ `bool? AllowPartnerExport = null`); `ChecklistShareDto` (+ `bool AllowPartnerExport = true`); `SharedChecklistPublicDto` (+ `bool AllowPartnerExport = true`); `UserKinkChecklistDto` (+ `bool ShareAllowPartnerExport = true`, espelhando `ShareIncludeProfile`) |
| `backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs` | `GenerateShareTokenAsync` (criação, link ativo sem regenerar, `RegenerateExistingShareAsync`), `GetSharedByTokenAsync` (montar `SharedChecklistPublicDto`), `MapShareDto` e o retorno do checklist atual que informa `shareIncludeProfile` |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Novo campo `AllowPartnerExport` |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs` | Copiar `AllowPartnerExport` ao gravar (hoje copia `IncludeProfile = share.IncludeProfile`) e ao reconstruir o share a partir do cache |
| `backend/Core/KinkConsentManager.Core/Domain/Localization/MessageKeys/ChecklistMessageKeys.cs` | Novas chaves `Checklist.SharePartnerExportAllowed` e `Checklist.SharePartnerExportBlocked` (*proposta*) |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/ChecklistMessages.resx` | Texto `en-US` (arquivo padrão) |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/ChecklistMessages.pt-BR.resx` | Texto `pt-BR` |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/ChecklistMessages.es-ES.resx` | Texto `es-ES` |
| `backend/APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs` | Apenas comentários XML do `POST current/share`, se necessário (sem novo endpoint) |

### 3.2. Arquivos novos

| Arquivo | Conteúdo |
| :--- | :--- |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/<timestamp>_AddShareAllowPartnerExport.cs` (+ `.Designer.cs` gerado) | `AddColumn<bool>("AllowPartnerExport", schema: "kink_consent", table: "UserKinkChecklistShares", nullable: false, defaultValue: true)`; `Down` remove a coluna. Seguir o formato de `20261205221807_AddShareIncludeProfileSnapshot.cs` |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/KinkConsentManagerDbContextPostgreSqlModelSnapshot.cs` | Atualizado pelo `dotnet ef migrations add` |

### 3.3. Por que não o `PATCH`

`UpdateShareMetadataAsync` (chamado pelo `PATCH /api/v1/checklists/current/share`) hoje:
- retorna `403` (`Checklist.ShareMetadataPaidOnly`) para plano free quando `Label` é enviado;
- só trata `Label` e expiração;
- não chama `_sharedChecklistCache.InvalidateAsync`.

Já o `POST /api/v1/checklists/current/share` com `Regenerate = false` e `IncludeProfile` diferente do atual chama `UpdateExistingShareIncludeProfileAsync`, que atualiza o link ativo **sem trocar o token** e invalida o cache. Esse é o caminho proposto para alternar `AllowPartnerExport`.

---

## 4. Detalhamento por onda

### PCE-B0 — Contratos

- Entidade `UserKinkChecklistShare`: `AllowPartnerExport` com padrão `true`.
- `GenerateChecklistShareRequestDto(bool Regenerate = false, string? ExpiresPreset = null, DateTime? ExpiresAtUtc = null, bool? IncludeProfile = null, bool? AllowPartnerExport = null)` — novo parâmetro no fim, para não quebrar chamadas posicionais existentes.
- `ChecklistShareDto`: acrescentar `bool AllowPartnerExport = true` no fim.
- `SharedChecklistPublicDto`: acrescentar `bool AllowPartnerExport = true` no fim.
- `MessageKey` novas (*proposta*):
  - `Checklist.SharePartnerExportAllowed`
  - `Checklist.SharePartnerExportBlocked`

| Chave | en-US (`ChecklistMessages.resx`) | pt-BR | es-ES |
|---|---|---|---|
| `Checklist.SharePartnerExportAllowed` | Partner export allowed for this sharing link. | Exportação pelo parceiro permitida neste link de compartilhamento. | Exportación por el socio permitida en este enlace compartido. |
| `Checklist.SharePartnerExportBlocked` | Partner export blocked for this sharing link. | Exportação pelo parceiro bloqueada neste link de compartilhamento. | Exportación por el socio bloqueada en este enlace compartido. |

- Não é necessária validação FluentValidation nova: `bool?` só aceita `true`, `false` ou ausente.

### PCE-B1 — Persistência

- Configuração EF com `HasDefaultValue(true)`, para que linhas existentes fiquem `true` após a migration.
- Gerar a migration com `dotnet ef migrations add AddShareAllowPartnerExport` no contexto PostgreSQL e conferir `Up`/`Down`.
- Sem índice novo (a coluna não é usada em filtro).

### PCE-B2 — Domínio

Regras em `UserKinkChecklistService.GenerateShareTokenAsync`:

| Situação | `AllowPartnerExport` no request | Resultado |
|---|---|---|
| Criação de link novo | ausente | `true` (D2) |
| Criação de link novo | `true` / `false` | valor enviado |
| Link ativo, `Regenerate = false` | ausente ou igual ao atual | nada muda (resposta atual) |
| Link ativo, `Regenerate = false` | diferente do atual | atualiza o link **sem trocar o token** e invalida o cache (D6) |
| Link ativo, `Regenerate = true` | ausente | mantém o valor do link anterior |
| Link ativo, `Regenerate = true` | `true` / `false` | valor enviado no novo token |

- Se o mesmo `POST` alterar `IncludeProfile` e `AllowPartnerExport`, aplicar as duas mudanças e invalidar o cache uma vez.
- `GetSharedByTokenAsync`: preencher `SharedChecklistPublicDto.AllowPartnerExport` a partir do link ativo (inclusive quando vier do cache).
- Cache: incluir `AllowPartnerExport` em `SharedChecklistCacheEntry` e nas duas conversões de `SharedChecklistCacheService`. Entradas antigas em cache sem o campo devem ser tratadas como `true` (padrão da propriedade).
- `MapShareDto` e o DTO do checklist atual (`ShareIncludeProfile`, devolvido por `GET /api/v1/checklists/current`) devem devolver o valor para o painel do dono.
- Não registrar o token completo em log (manter o padrão atual de prefixo).

### PCE-B3 — Testes

Ver seção 5.

---

## 5. Testes mínimos

Arquivos de teste existentes para tomar como base:
- `backend/Core/KinkConsentManager.Core.Tests/Service/UserKinkChecklistShareProfileTests.cs`
- `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs`
- `backend/APIs/KinkConsentManager.API.Tests/Integration/ShareProfileApiIntegrationTests.cs`
- `backend/APIs/KinkConsentManager.API.Tests/Controllers/SharedChecklistsControllerTests.cs`

| # | Caso | Esperado |
|---|---|---|
| BE-T01 | Criar link sem `allowPartnerExport` | `ChecklistShareDto.AllowPartnerExport = true` |
| BE-T02 | Criar link com `allowPartnerExport = false` | DTO e banco com `false` |
| BE-T03 | Link ativo, `POST` com `regenerate = false` e valor diferente | Mesmo `shareToken`, valor atualizado, cache invalidado |
| BE-T04 | Link ativo, `POST` com `regenerate = false` e valor igual/ausente | Sem alteração |
| BE-T05 | Regenerar sem enviar o campo | Novo token mantém o valor anterior |
| BE-T06 | Regenerar enviando `false` | Novo token com `false` |
| BE-T07 | `GET /api/v1/shared-checklists/{token}` | `allowPartnerExport` presente e correto, inclusive após cache (`SetAsync`/`TryGetAsync`) |
| BE-T08 | Cache com entrada antiga sem o campo | Tratado como `true` |
| BE-T09 | Alterar `IncludeProfile` e `AllowPartnerExport` no mesmo `POST` | As duas mudanças aplicadas |
| BE-T10 | Plano free alterna a opção | Permitido (D7), sem 403 |
| BE-T11 | Migration em banco com links existentes | Todos com `AllowPartnerExport = true` |
| BE-T12 | Mensagens localizadas | `pt-BR`, `en-US`, `es-ES` presentes nos três `.resx` |

Comandos de verificação: `dotnet test` nos projetos `KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests`.

---

## 6. Riscos e mitigações (Backend)

| Risco | Mitigação |
|---|---|
| Links antigos ficarem bloqueados por engano | `defaultValue: true` na migration e padrão `true` na entidade e nos DTOs |
| Cache servir valor antigo após alternar | Invalidar o token em toda alteração, como `UpdateExistingShareIncludeProfileAsync` já faz |
| Quebra de clientes por parâmetro novo em record posicional | Novo parâmetro sempre no fim e com valor padrão |
| Expectativa de bloqueio absoluto | Documentar e comunicar que é dissuasão; o `AnswersJson` continua sendo entregue para exibir o checklist |

---

## 7. Sequência sugerida

1. PCE-B0 → 2. PCE-B1 → 3. PCE-B2 → 4. PCE-B3 → 5. liberar contrato para o frontend (PCE-F1).

---

## 8. Fora de escopo deste plano

- Qualquer alteração no frontend (ver plano frontend).
- Endpoint de exportação no servidor.
- Marca d'água (D9).

---

## 9. Fase futura / roadmap (fora da implementação imediata)

| Item | Situação |
|---|---|
| **Requisito 3 — bloqueio de captura de tela no celular** | Sem trabalho de backend. Navegadores móveis não permitem bloquear captura do sistema; `FLAG_SECURE` só existe em app nativo Android; iOS só permite detectar. Ver levantamento, seção 5 |
| **Requisito 4 — criptografia ponta a ponta** | Futuro. Antes de desenhar, decidir o modelo de ameaça (chave enviada pela mesma API × chave no fragmento `#` da URL × chave derivada no cliente). Ver levantamento, seção 6 |
