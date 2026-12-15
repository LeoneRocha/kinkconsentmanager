# Plano de simplificação do formato de respostas do checklist

**Data:** 14/12/2026
**Escopo:** plano e registro da implementação dos Blocos 1 a 6, concluída em 14/12/2026 (SF-01 a SF-20).

## 1. Contexto

O checklist persiste sempre em v3 (`ChecklistAnswersDocument.ToJson()`, enumeradores numéricos). O `GET`, o `PUT` e o `start-new` ainda devolvem o formato que o cliente pede pelo cabeçalho `X-KCM-Answers-Format`.

| Cabeçalho | Resultado hoje | Onde |
|---|---|---|
| ausente ou inválido | `Legacy` (v1, via `ToLegacyView`) | `ChecklistAnswersFormatHeader.Parse` |
| `2` | `Current` (v2, strings) | idem |
| `3` | `Numeric` (v3); no link público é rebaixado para `Current` (`allowNumeric: false`) | idem |

O formato escolhido percorre 4 controllers, 4 records de command/query, 4 handlers, `IUserKinkChecklistService` e `UserKinkChecklistService`.

O serviço usa o formato em três pontos:
- `RenderAnswers`/`ToView` (`UserKinkChecklistService.cs:1427`);
- `TryBuildPublicAnswers`/`ToPublicView` (`:1406`);
- `BuildInitialAnswersAsync`, que só faz o pré-preenchimento do perfil quando `answersFormat.IsKeyed()` (`:1451`). `RenderEmptyAnswers` (`:1433`) acompanha o mesmo formato.

A leitura já é tolerante:
- Backend: `ChecklistAnswersDocument.DetectFormat` (`ChecklistAnswersDocument.cs:229`) lê o `formatVersion`. O valor ausente é v1, 2 é v2, 3 é v3 e qualquer outro lança `ChecklistAnswersFormatException`.
- Frontend: `checklist-answers-payload.service.ts` e `draft-import.processor.ts`.

Estado documentado:
- `CHANGELOG` (linha 23): CD-62 (medir requisições sem cabeçalho) e CD-63 (remover `ToLegacyView` e `AcceptLegacyWrites`) estão bloqueadas.
- `appsettings.json`: `ChecklistFormat:PersistOnRead=false`, `AcceptLegacyWrites=true`, `ChecklistAnswersBackfill` desligado e em `DryRun`.
- `README-TECNICO.md:135` e `CHANGELOG:20` descrevem o cabeçalho.

Pedido do usuário: (1) `CancellationToken` deve ser o último parâmetro; (2) reavaliar e simplificar o cabeçalho, pois basta ler o arquivo de resposta e comparar.

## 2. CancellationToken como último parâmetro

**Regra:** `docs/PROJECT_GUIDELINES.md` não tem regra sobre a posição do token. O que existe é `docs/Backend/COVERAGE AND TEST/Diretrizes-CodeSmell-Backend-KinkConsentManager.md:84`, que manda passar o `CancellationToken` em repositórios e serviços. Sugestão: registrar a regra "token é sempre o último parâmetro, sem opcionais depois dele" no `PROJECT_GUIDELINES.md` (SF-02).

Controllers, handlers CQRS, repositórios e jobs já têm o token por último. O desvio está só nos itens abaixo. Três deles têm parâmetro opcional depois do token.

| Arquivo:linha | Assinatura atual | Proposta |
|---|---|---|
| `Domain/Interfaces/Services/IUserKinkChecklistService.cs:20` (`GetCurrentAsync`) | `(long userKinkId, CancellationToken ct = default, ChecklistAnswersFormatType answersFormat = Legacy)` | Alternativa A: `(long userKinkId, CancellationToken ct = default)`. Alternativa D: `(long userKinkId, ChecklistAnswersFormatType answersFormat, CancellationToken ct = default)`. |
| idem `:33` (`UpsertCurrentAsync`) | `(userKinkId, request, ct = default, answersFormat = Legacy)` | `(userKinkId, request, ct = default)` |
| idem `:46` (`StartNewAsync`) | `(userKinkId, request, ct = default, answersFormat = Legacy)` | `(userKinkId, request, ct = default)` |
| idem `:83` (`GetSharedByTokenAsync`) | `(Guid shareToken, ct = default, answersFormat = Legacy)` | `(Guid shareToken, ct = default)` |
| `Service/Services/UserKinkChecklistService.cs:116` (impl. `GetCurrentAsync`) | igual à interface | igual à interface |
| idem `:151` (`UpsertCurrentAsync`) | idem | idem |
| idem `:360` (`StartNewAsync`) | idem | idem |
| idem `:1063` (`GetSharedByTokenAsync`) | idem | idem |
| idem `:1308` e `:1325` (`MapWithDecryptedAnswersAsync`, `ResolveAnswersForReadAsync`) | token é o último, mas `answersFormat` entra antes | o parâmetro de formato some na alternativa A |
| idem `:1729` (`BuildValidationErrorResponseAsync<T>`, privado) | `(failures, CancellationToken ct, string? messageKey = null, string? fallbackMessage = null, int statusCode = 400)` | `(failures, string? messageKey = null, string? fallbackMessage = null, int statusCode = 400, CancellationToken ct = default)`, atualizando os chamadores |
| `Service/Services/ExternalAuthenticationService.cs:162` (`SignInLinkedAccountAsync`, privado) | `(..., DateTime utcNow, CancellationToken ct, string? subjectForHashBackfill = null)` | `(..., utcNow, string? subjectForHashBackfill = null, CancellationToken ct = default)`, atualizando os chamadores. Fora do domínio checklist, mas é o mesmo desvio. |
| Handlers `StartNewUserKinkChecklistCommand.cs:45`, `UpsertUserKinkChecklistCommand.cs:43`, `GetCurrentUserKinkChecklistQuery.cs:42`, `GetSharedChecklistByTokenQuery.cs:40` | chamam o serviço com `..., cancellationToken, command.AnswersFormat` | A chamada passa a ser `..., cancellationToken` (o formato sai) |

Os testes `UserKinkChecklistServiceTests`, `ChecklistsControllerTests`, `SharedChecklistsControllerTests`, `ChecklistProfilePrefillServiceTests` e os mocks de `IUserKinkChecklistService` precisam acompanhar a mudança de assinatura.

**Observação:** o item de `CancellationToken` é independente da escolha entre A, B, C e D. Com A ou B, quatro dos desvios desaparecem junto com o parâmetro de formato. Restam os dois métodos privados (`:1729` e `ExternalAuthenticationService.cs:162`). Convém fazer o bloco de token primeiro, isolado, para reduzir o diff do bloco seguinte.

**Assinatura provisória:** enquanto o cabeçalho existir, a assinatura dos métodos de `IUserKinkChecklistService` que hoje recebem o formato fica `(userKinkId, answersFormat, ct = default)`, com o formato antes do token e sem opcional depois dele. Quando o cabeçalho sair (Bloco 3), a assinatura volta à forma `(userKinkId, ct = default)`.

## 3. O cabeçalho é necessário?

### 3.1 Consumidores

| Consumidor | Envia hoje | Espera | Se a API responder sempre v3 |
|---|---|---|---|
| Frontend atual, conta (`checklist-cloud-api.service.ts:159`) | `3` | v3 | Sem efeito. |
| Frontend atual, link público (`shared-checklist-api.service.ts:45`) | `2` | v2 | Passa a receber v3. Só funciona se o leitor do link público aceitar números. É a única verificação obrigatória (SF-01). |
| Frontend antigo em cache/PWA (sem cabeçalho) | nada | v1 (mapa por ID legado) | **Quebra.** Recebe v3 chaveado por UID e passa a receber pré-preenchimento. |
| Frontends intermediários que enviam `2` | `2` | v2 | Recebem v3. Só funciona se lerem pelo tipo do valor. |
| Testes | `ChecklistAnswersFormatHeaderTests`, `ChecklistAnswersFormatNegotiationIntegrationTests`, `ChecklistsApiIntegrationTests`, `ChecklistProfilePrefillApiIntegrationTests`, `*ControllerTests` | v1, v2 e v3 | Mudam ou saem (seção 6). |
| Outros (scripts, integrações) | nenhum encontrado em `docs/`, `frontend/` e `backend/APIs/**` | n/a | Confirmar nos logs de produção (CD-62). |

### 3.2 O que quebra se o cabeçalho sumir
1. O cliente antigo sem cabeçalho passa a receber v3 em vez de v1. É o único risco real. Depende de quantos clientes antigos ainda existem, o que a CD-62 (medição) deveria responder.
2. O pré-preenchimento deixa de depender do cabeçalho: todo `start-new` e todo `PUT` do primeiro checklist recebem o perfil. Isso é desejável, mas muda o comportamento para o cliente antigo e deve constar no changelog.
3. A entrada (PUT) não muda: continua aceitando v1, v2 e v3 pelo `formatVersion`. `AcceptLegacyWrites` é independente do cabeçalho.
4. O link público passa de v2 para v3. O contrato de privacidade (sem `origin` e `reviewStatus`) não muda.

### 3.3 Conclusão
O cabeçalho é compatibilidade com clientes antigos, não necessidade técnica do cliente atual. O leitor (backend e frontend) já se adapta ao que recebe. A complexidade pode sair. A única dúvida é o prazo para os clientes antigos em cache.

## 4. Alternativas

| | Descrição | Prós | Contras | Risco | Esforço |
|---|---|---|---|---|---|
| A | Remove o cabeçalho. A API devolve sempre v3, inclusive no link público. | Simplificação máxima: sai o `ChecklistAnswersFormatHeader`, o parâmetro de formato (4 commands/queries, 4 handlers, 4 métodos de serviço), `ToLegacyView`, `ToStringsView`, `ToPublicView(format)`, `RenderEmptyAnswers` e as constantes do frontend. Resolve 4 dos 6 desvios de token. | Quebra o cliente antigo sem cabeçalho (v1). O link público muda de v2 para v3. | Médio | Médio |
| B | Remove o cabeçalho, mas mantém a saída pública em strings (v2). | Link público idêntico ao de hoje. | Mantém `ToStringsView` e uma bifurcação só para o público. | Baixo | Médio |
| C | Mantém o cabeçalho só até a medição mostrar uso próximo de zero e depois aplica A. | Menor risco para clientes antigos. Dá uso à CD-62. | Adia a simplificação. Exige um contador. | Baixo | Baixo agora e médio depois |
| D | Mantém como está. | Zero risco. | Mantém a complexidade. | Nenhum | Zero |

### Decisão do usuário: **A**

**Decisão do usuário: A** — remover `X-KCM-Answers-Format`. A API devolve sempre o formato atual e todo leitor (BE e FE) identifica a versão pelo conteúdo (`formatVersion`/`schemaVersion`). A medição (C) fica só como cuidado opcional antes do deploy.

- Em A, o link público passa a v3 junto. B só entra se o SF-01 mostrar que o leitor público não aceita números.
- O frontend atual já lê v1, v2 e v3.
- A medição da CD-62 (contar, por dia, em log sem conteúdo, as requisições por valor do cabeçalho: ausente, 2, 3) não é mais pré-requisito. Pode ser feita antes do deploy como cuidado opcional.

### 4.1 Identificação pela versão do conteúdo

- O documento de respostas já carrega `formatVersion` (ausente → v1; `2` → v2; `3` → v3). É o campo lido por `ChecklistAnswersDocument.DetectFormat`.
- O rascunho e a exportação carregam `schemaVersion` (ex.: `"schemaVersion": "1.0.0"`), e o catálogo também.
- O leitor escolhe o parser por esses campos, nunca pelo cabeçalho HTTP.
- **D9, decidido: manter `formatVersion` e `schemaVersion` separados.** Um versiona as respostas e o outro o catálogo, o rascunho e a exportação.
- **Regra decidida:** o frontend NÃO pode adicionar cabeçalhos HTTP customizados nas requisições de checklist. O backend identifica e trata o formato sempre pelo conteúdo JSON da requisição (`formatVersion`/`schemaVersion` no corpo), nunca por cabeçalho.

### O que vira o pré-preenchimento
Hoje ele depende de `IsKeyed()`, ou seja, do cabeçalho `2` ou `3`. Sem cabeçalho passa a valer sempre: o `if (!answersFormat.IsKeyed())` em `BuildInitialAnswersAsync` some e `RenderEmptyAnswers` vira só `EmptyAnswersJson`.

## 5. O que dá para simplificar além do cabeçalho

| Item | Veredito em A | Observação |
|---|---|---|
| `ChecklistAnswersFormatType` (`Legacy/Current/Numeric`) | **Mantém**, só como "formato detectado na leitura" (`SourceFormat`) | Usado por `DetectFormat`, `HasUnmappedValues`, `PersistOnRead`, backfill e `AcceptLegacyWrites`. Sai o papel de "formato pedido". |
| `IsKeyed()` | **Remove** do serviço; fica só se o `Write` interno ainda precisar | |
| `ChecklistAnswersFormatHeader` | **Remove** | Mais os testes dele. |
| `ToJson` (v3) | **Mantém** | Formato persistido e de saída. |
| `ToView(format)` | **Remove**; a saída do dono = `ToJson()` | |
| `ToPublicView(format)` | **Troca** por `ToPublicJson()` (v3, sem `origin` e `reviewStatus`) | O contrato de privacidade segue. |
| `ToStringsView` | **Remove** (mantém só em B) | |
| `ToLegacyView` | **Remove** (CD-63) | Só após a medição. |
| `Write(format, includeInternalFields)` | **Simplifica** para v3 com ou sem campos internos | |
| `RenderAnswers`, `RenderEmptyAnswers`, `EmptyStringsAnswersJson`, `EmptyLegacyAnswersJson` | **Removem** (sobra `EmptyAnswersJson`) | |
| `PersistOnRead` e backfill | **Mantêm iguais** | Já olham `SourceFormat`, não o cabeçalho. |
| `AcceptLegacyWrites` | **Mantém** por ora | Governa a entrada (PUT); segue a CD-63 em outra etapa. |
| Frontend: `ANSWERS_FORMAT_HEADER_NAME`, `_VALUE`, `_PUBLIC_VALUE` (`cloud-checklist.model.ts:11-15`) e os dois `headers` nos serviços | **Removem** | |
| Frontend: `AnswersFormatVersion = 1 \| 2 \| 3` e leitores v1/v2 | **Mantêm** | Rascunhos locais e importação ainda podem ser v1/v2. |

## 6. Plano em blocos

### Bloco 0: pré-requisitos (verificação, sem mudar contrato)
- Teste provando que o leitor do link público aceita v3 numérico. Se não aceitar, usar B ou corrigir o leitor.
- Contador por valor do cabeçalho (CD-62), sem conteúdo no log.
- **Pronto quando:** o teste Jest do leitor público com v3 passa e o contador aparece no log.

### Bloco 1: `CancellationToken` por último (independente)
- Arquivos: `IUserKinkChecklistService.cs`, `UserKinkChecklistService.cs`, `ExternalAuthenticationService.cs`, mais os handlers e testes chamadores.
- Enquanto o cabeçalho existir, a assinatura fica `(userKinkId, answersFormat, ct = default)`, com o formato antes do token. A alternativa A elimina o formato no Bloco 3.
- **Pronto quando:** nenhuma assinatura tem parâmetro depois do `CancellationToken`; build e testes verdes.

### Bloco 2: janela de medição (opcional)
- Apenas o contador em produção, como cuidado opcional antes do deploy. Sem mudança de comportamento.
- **Pronto quando:** o usuário aprova o limite e o prazo e a medição os atende.

### Bloco 3: backend, aplicação de A
- Remove `ChecklistAnswersFormatHeader` e o argumento de formato dos 4 commands/queries, dos handlers, dos controllers e do serviço.
- `ChecklistAnswersDocument`: remove `ToView`, `ToStringsView` e `ToLegacyView`; troca `ToPublicView(format)` por `ToPublicJson()`.
- `UserKinkChecklistService`: o pré-preenchimento passa a ser sempre tentado; `RenderEmptyAnswers` e `RenderAnswers` saem.
- Swagger: atualizar as descrições, se mencionarem o cabeçalho.
- **Pronto quando:** `dotnet build` e `dotnet test` verdes; `GET`, `PUT`, `start-new` e o link público sempre em v3, e o link público sem `origin` e `reviewStatus`.

### Bloco 4: frontend
- `cloud-checklist.model.ts`: remove as 3 constantes do cabeçalho.
- `checklist-cloud-api.service.ts` e `shared-checklist-api.service.ts`: removem o `headers`.
- Specs (`checklist-cloud-api.service.spec.ts`, `shared-checklist-api.service.spec.ts`, `checklist-cloud-autosave.service.spec.ts`, `checklist-session.service.spec.ts`) deixam de afirmar o cabeçalho.
- **Pronto quando:** `tsc`, `prettier`, `test:ci`, `check:i18n` e `build:prod` verdes.

### Bloco 5: testes do backend
| Arquivo | Ação |
|---|---|
| `Controllers/ChecklistAnswersFormatHeaderTests.cs` | **Remover** |
| `Integration/ChecklistAnswersFormatNegotiationIntegrationTests.cs` | **Remover** ou reduzir a "resposta sempre v3 com e sem cabeçalho" |
| `Controllers/ChecklistsControllerTests.cs`, `SharedChecklistsControllerTests.cs` | Ajustar construtores e asserções |
| `Integration/ChecklistsApiIntegrationTests.cs`, `ChecklistProfilePrefillApiIntegrationTests.cs` | Remover o envio do cabeçalho; afirmar o pré-preenchimento sem cabeçalho |
| `UserKinkChecklistServiceTests.cs`, `ChecklistProfilePrefillServiceTests.cs` | Ajustar assinaturas e remover cenários de saída v1/v2 |
| `ChecklistAnswersDocumentTests.cs` | Remover testes das views v1/v2; manter leitura v1/v2/v3 e `ToJson` |
| `ChecklistAnswersFormatBackfillJobTests.cs`, `ChecklistCompletionValidatorTests.cs` | Verificar; devem permanecer |
- **Pronto quando:** cobertura mantida e `dotnet test` verde.

### Bloco 6: docs
- `docs/ARCHITECTURE.md:228`: trocar a negociação por "API sempre v3; cliente detecta pelo `formatVersion`".
- `docs/README-TECNICO.md:135`: reescrever o parágrafo do cabeçalho.
- `docs/CHANGELOG.md`: nova entrada (CD-62/CD-63, quebra para cliente antigo, pré-preenchimento sempre ativo).
- Docs da feature em `docs/Features/EnumeradoresChecklist/` e menções em `docs/Features/ChecklistDinamicoPreparacao/`.
- `docs/PROJECT_GUIDELINES.md`: regra do `CancellationToken` por último.
- **Pronto quando:** a busca por `X-KCM-Answers-Format` em `docs/` e `frontend/src` só retorna registros históricos do changelog.

### Ordem de deploy e rollback

| Etapa | Ordem | Motivo |
|---|---|---|
| 1 | Bloco 1 (token) | Refactor puro, sem mudança de contrato. |
| 2 | Blocos 0 e 2 (medição, opcional) | Cuidado opcional antes do deploy. |
| 3 | **Backend (Bloco 3) primeiro** | O backend sem cabeçalho ignora quem ainda o envia e responde v3, que o frontend atual lê. |
| 4 | Frontend (Bloco 4) depois | Se o frontend sem cabeçalho subisse antes, o backend ainda trataria "ausente" como v1 e o pré-preenchimento se perderia. |
| 5 | Docs (Bloco 6) junto com o backend | |

**Rollback:**
- Bloco 3: reverter o backend. O frontend novo receberia v1 (o leitor aceita), mas sem pré-preenchimento; por isso, reverter também o frontend ou manter os dois no mesmo ciclo.
- Dados: sem migração e sem mudança de schema. A persistência já é v3, e `PersistOnRead` e o backfill não mudam. O rollback não perde dados.

## 7. Decisões pendentes do usuário

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| D1 | Caminho | A, B, C ou D | **Decidido: A, por conteúdo** (remover `X-KCM-Answers-Format`; identificação por `formatVersion`/`schemaVersion`) |
| D2 | Prazo e limite da medição | 7 dias, 14 dias ou aplicar A já | Medição opcional antes do deploy; a decisão do usuário dispensa o prazo como pré-requisito |
| D3 | Link público | v3 (A) ou manter v2 (B) | **v3**, condicionado ao SF-01 |
| D4 | Cliente antigo sem cabeçalho | aceitar quebra ou manter fallback v1 por mais um ciclo | **Aceitar após a medição**; o PWA se atualiza |
| D5 | `AcceptLegacyWrites` | remover agora ou manter | **Manter**; é entrada (PUT) e vai com a CD-63 |
| D6 | `ToLegacyView`/`ToStringsView` | remover junto ou depois | **Remover junto com o Bloco 3** |
| D7 | Regra do token no `PROJECT_GUIDELINES.md` | registrar ou não | **Registrar** |
| D8 | Bloco 1 (token) | entrega separada ou junto do Bloco 3 | **Separado** |
| D9 | `formatVersion` e `schemaVersion` | separados ou unificados | **Decidido: manter separados** (respostas e catálogo versionam coisas diferentes) |
| D10 | Cabeçalhos customizados no checklist | permitir ou proibir | **Decidido: proibir.** O frontend não envia cabeçalho customizado no checklist; o backend identifica o formato só pelo conteúdo JSON (`formatVersion`/`schemaVersion` no corpo) |

## 8. Checklist de itens

| [ ] | % | Item | Referência | Status | Observação |
|---|---|---|---|---|---|
| [x] | 100% | SF-01 Teste de que o leitor do link público aceita v3 numérico | `shared-checklist-api.service.ts`, `checklist-answers-payload.service.ts` | ✅ | Define A ou B Spec em `checklist-answers-payload.service.spec.ts` (v3 público sem origin/reviewStatus). Concluído em 14/12/2026. |
| [x] | 100% | SF-02 Registrar a regra "CancellationToken por último" | `docs/PROJECT_GUIDELINES.md` | ✅ | Hoje sem regra Concluído em 14/12/2026. |
| [x] | 100% | SF-03 Mover o token para o fim: interface e serviço de checklist | `IUserKinkChecklistService.cs:20,33,46,83`; `UserKinkChecklistService.cs:116,151,360,1063` | ✅ | Em C, o formato fica antes do token até o Bloco 3 Concluído em 14/12/2026. |
| [x] | 100% | SF-04 Mover o token para o fim: método privado | `UserKinkChecklistService.cs:1729` | ✅ | Atualizar chamadores Concluído em 14/12/2026. |
| [x] | 100% | SF-05 Mover o token para o fim: autenticação externa | `ExternalAuthenticationService.cs:162` | ✅ | Atualizar chamadores Concluído em 14/12/2026. |
| [x] | 100% | SF-06 Ajustar testes e mocks das assinaturas | `UserKinkChecklistServiceTests`, `*ControllerTests` | ✅ | Concluído em 14/12/2026. |
| [x] | 100% | SF-07 Contador de uso do cabeçalho (CD-62) | `ChecklistAnswersFormatHeader.cs` | ✅ | Log sem conteúdo; cuidado opcional Dispensado pela decisão do usuário (sem contador). 14/12/2026. |
| [x] | 100% | SF-08 Medição e decisão do prazo | CD-62 | ✅ | Opcional; depende do SF-07 Dispensado pela decisão do usuário. 14/12/2026. |
| [x] | 100% | SF-09 Remover `ChecklistAnswersFormatHeader` e o parâmetro de formato de controllers, commands, queries e handlers | `Controllers/Support`, `Service/Cqrs/Checklists/**` | ✅ | Concluído em 14/12/2026. |
| [x] | 100% | SF-10 Remover o formato do serviço; pré-preenchimento sempre ativo | `UserKinkChecklistService.cs:1427-1475` | ✅ | Muda comportamento para cliente antigo Concluído em 14/12/2026. |
| [x] | 100% | SF-11 Remover `ToView`, `ToStringsView`, `ToLegacyView`; criar `ToPublicJson()` | `ChecklistAnswersDocument.cs:195-226` | ✅ | CD-63 Concluído em 14/12/2026. |
| [x] | 100% | SF-12 Reduzir o enum a "formato detectado" e ajustar docs XML | `ChecklistAnswersFormatType.cs` | ✅ | Concluído em 14/12/2026. |
| [x] | 100% | SF-13 Frontend: remover constantes e `headers` | `cloud-checklist.model.ts:11-15`, dois serviços de API | ✅ | Depois do backend Concluído em 14/12/2026. |
| [x] | 100% | SF-14 Decidir `AcceptLegacyWrites` | `appsettings.json` | ✅ | Fora deste plano se mantido Decidido: manter `AcceptLegacyWrites` (entrada). 14/12/2026. |
| [x] | 100% | SF-15 Remover/ajustar testes backend | `ChecklistAnswersFormatHeaderTests`, `ChecklistAnswersFormatNegotiationIntegrationTests` etc. | ✅ | Concluído em 14/12/2026. |
| [x] | 100% | SF-16 Ajustar specs Jest | `checklist-cloud-api.service.spec.ts`, `shared-checklist-api.service.spec.ts` etc. | ✅ | Concluído em 14/12/2026. |
| [x] | 100% | SF-17 Atualizar docs | `ARCHITECTURE.md`, `README-TECNICO.md`, `CHANGELOG.md`, docs da feature | ✅ | Concluído em 14/12/2026. |
| [x] | 100% | SF-18 Validação completa e rollback registrado | comandos oficiais de backend e frontend | ✅ | Alteração cruza camadas Backend 123 + 770 testes verdes; frontend tsc, prettier, check:i18n, test:ci (1020), test:coverage e build:prod verdes. 14/12/2026. |
| [x] | 100% | SF-19 Renomear todos os enums para terminar em `Type` (BE e FE), sem mudar valores numéricos | `Domain/Enums/*`, `core/models/enums/*` | ✅ | Nomes apenas; valores congelados Concluído em 14/12/2026. |
| [x] | 100% | SF-20 Atualizar os nomes dos enums nos docs da feature | `docs/Features/EnumeradoresChecklist/` | ✅ | Depois do SF-19 Concluído em 14/12/2026. |

## 9. Fora de escopo

**Aprovação:** o usuário aprovou a remoção do cabeçalho (Blocos 3 e 4); os Blocos 3 a 6 seguem a regra da seção 7 (D10).
- Mudança de schema, do `checklist-v1.json`, de i18n e de exclusão de conta.
- Remoção de `PersistOnRead`, do backfill e de `AcceptLegacyWrites` (entrada).
- Remoção dos leitores v1/v2 do frontend (rascunhos locais e importação ainda os usam).
- Qualquer operação Git.
