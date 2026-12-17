# Checklist de Implementação e Progresso — Catálogo do checklist preparado para o editor dinâmico

> **Histórico:** este registro descreve o cabeçalho `X-KCM-Answers-Format`, removido em 14/12/2026 (a API responde sempre em v3, identificada pelo conteúdo). Veja `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

**Projeto:** KinkConsentManager · **Tema:** UIDs, `languageStringKey`, orquestradores de catálogo e de textos, novo formato de respostas e perfil.  
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_BACKEND.md` (BE), `PLANO_IMPLEMENTACAO_FRONTEND.md` (FE).  
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado  
Status das decisões = implementação, não aprovação; % = itens CD ligados concluídos ÷ itens ligados.  
**Atualizado em:** 15/12/2026 (CD-45 dispensado e CD-63 concluído; W3 100%; W5 100%; Total 100%; PEND-02 e PEND-03 concluídas; PEND-09 e PEND-10 registradas como melhoria futura; PEND 7/10 (70%); PEND-01 em andamento)

**Regras:**
- o **editor não faz parte** desta entrega (D-09);
- nenhuma coluna nova de checklist ou perfil (D-07);
- marque a caixa e troque o status ao concluir; registre a data em "Obs.";
- **fim de cada onda:** atualizar a documentação (CD-60) e executar o roteiro de `docs/CHECK.txt` (build e testes de BE e FE, `docker build`, `docker compose`, subir BE/FE, encerrar portas abertas, corrigir erros).

## Visão geral das ondas

| Onda | Tema | Depende de | Itens | % | Status |
|---|---|---|---|---|---|
| CD-W0 | Decisões | — | 3/3 | 100 | ✅ |
| CD-W1 | Catálogo (UIDs, `languageStringKey`, `order`), orquestradores de catálogo e de textos | W0 | 13/13 | 100 | ✅ |
| CD-W2 | Novo formato de respostas (leitura v1 e v2) | W1 | 7/7 | 100 | ✅ |
| CD-W3 | Gravação v2, conversão ao carregar, compatibilidade | W2 | 8/8 | 100 | ✅ (CD-47 antecipado) |
| CD-W4 | Perfil, pré-preenchimento e revisão | W1, W2 | 11/11 | 100 | ✅ |
| CD-W5 | Endurecimento, backfill e limpeza | W3, W4 | 6/6 | 100 | ✅ |
| Total (W0–W5) | — | — | 48/48 | 100 | ✅ |
| Pendências finais (PEND) | Pendências registradas ao final | — | 7/10 | 70 | 🟨 |

## Decisões (D-01 a D-25)

| ID | Decisão (resumo) | Escopo | Itens | % | Status |
|---|---|---|---|---|---|
| D-01 | Editor futuro; registro base versionado, clonado por usuário | Futuro (preparar) | CD-13, CD-16, CD-F01 | 67 | 🟨 |
| D-02 | Ordem de grupos e perguntas na exibição e no fluxo | Agora | CD-11, CD-17 | 100 | ✅ |
| D-03 | UID = GUID com prefixo do tipo: `group_<guid>`, `question_<guid>`, `option_<guid>`; base × usuário por `origin` | Agora | CD-10, CD-11 | 100 | ✅ |
| D-04 | `origin` `base`/`custom` | Agora (`base`) | CD-11 | 100 | ✅ |
| D-05 | IDs antigos e novos equivalentes 1:1 | Agora | CD-12, CD-22 | 100 | ✅ |
| D-06 | Converter formato antigo ao carregar | Agora | CD-31, CD-41, CD-47 | 100 | ✅ |
| D-07 | Mesma coluna JSON; sem armazenamento duplicado | Agora | CD-30, CD-40 | 100 | ✅ |
| D-08 | Respostas estáveis no perfil; pré-preenchida ≠ respondida; "Próximo" revisa; sem botão extra | Agora | CD-50, CD-53, CD-55, CD-56, CD-57 | 100 | ✅ |
| D-09 | Sem editor agora | Agora | — | 100 | ✅ |
| D-10 | Resposta com `questionUid` + ID legado; opções com `optionUid` + ID legado | Agora | CD-22, CD-30, CD-35, CD-47 | 100 | ✅ |
| D-11 | UIDs (GUID com prefixo) gerados uma vez, gravados no catálogo e congelados (*golden*) | Agora | CD-10 | 100 | ✅ |
| D-12 | As 6 perguntas não-Dar/Receber vão ao perfil | Agora | CD-11, CD-50, CD-54 | 100 | ✅ |
| D-13 | Classic/full/quick-fill: revisada ao aparecer; stepper: "Próximo" | Agora | CD-56, CD-58 | 100 | ✅ |
| D-14 | Mudar o perfil não afeta checklist em andamento | Agora | CD-59 | 100 | ✅ |
| D-15 | Conversão ao abrir (CAS, flag) **e** job em lote | Agora | CD-41, CD-61 | 100 | ✅ |
| D-16 | Modo local/visitante sem pré-preenchimento | Agora | CD-59 | 100 | ✅ |
| D-17 | Aceitar `other` e `__other__` | Agora | CD-34 | 100 | ✅ |
| D-18 | Catálogo `2.0` (planejado como `1.1.0`); `1.0.0` e `1.1.0` aceitos e convertidos | Agora | CD-11, CD-12 | 100 | ✅ |
| D-19 | Duas cópias do catálogo (FE/BE) + paridade ampliada | Agora | CD-11, CD-14 | 100 | ✅ |
| D-20 | Rascunho exportado com UID e ID legado; importa antigo e novo | Agora | CD-47 | 100 | ✅ |
| D-21 | Link público sem `origin`/`reviewStatus` | Agora | CD-43 | 100 | ✅ |
| D-22 | `languageStringKey` em grupo, pergunta e opção = chave do i18n | Agora | CD-11, CD-18, CD-19 | 100 | ✅ |
| D-23 | `ChecklistCatalogService` orquestra adapters (estático, API, blob/SAS, CDN) | Agora (estático) | CD-13, CD-16 | 100 | ✅ |
| D-24 | `QuestionTextService` orquestra providers (i18n, serviço de tradução) | Agora (i18n) | CD-18, CD-19 | 100 | ✅ |
| D-25 | `groupUid` nos grupos e nos itens; `questionUid`; `optionUid` | Agora | CD-10, CD-11 | 100 | ✅ |

> **Mudança de versão (13/12/2026, a pedido do usuário):** o catálogo passou de `1.1.0` para **`2.0`** (formato `major.minor`, `supersedes: ["1.0.0", "1.1.0"]`). Valores novos são gravados como `"2.0"`; `1.0.0` e `1.1.0` seguem aceitas na leitura (rascunho local, autosave cifrado, checklist salva no cadastro e importação JSON). Regex aceito em todo o sistema: `^\d+\.\d+(\.\d+)?$`. UIDs e golden não mudaram. Sem migration: `SchemaVersion` é `varchar(20)` sem default no banco. Upsert só aceita versões do catálogo (2.0, 1.0.0, 1.1.0; 1.0/1.1 normalizadas); demais retornam 400.

> **Decisões de 14/12/2026 (W2–W4):**
> - v2 estrito e v1 tolerante para chaves desconhecidas (E.1);
> - v2 armazenado e na API chaveado por `questionUid`; rascunho exportado e estado interno do FE chaveados pelo ID legado (E.2);
> - `PersistOnRead` desligado por padrão (E.3);
> - 'Outro' sem texto = não respondida (CD-34);
> - W4:
>   - pré-preenchimento em 'Iniciar novo' e no primeiro checklist de usuário logado, nunca em checklist existente nem no modo visitante;
>   - textos sugeridos aprovados;
>   - defaults do perfil só em memória, fora do cache `localStorage` (LGPD);
>   - exportação trata `prefilled` como resposta normal, sem mudar o layout classic.

## Onda CD-W0 — Decisões

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| CD-01 | [x] | 100 | Decisões de catálogo e formato (D-10 a D-21) | Levantamento §1 | ✅ | 09/12/2026 |
| CD-02 | [x] | 100 | Decisões de UID, `languageStringKey` e orquestradores (D-03, D-22 a D-25) | Levantamento §1 | ✅ | 09/12/2026. UID = prefixo + GUID (Levantamento §3.2) |
| CD-03 | [x] | 100 | Atualizar `docs/Features/Feito/ProtecaoDadosPerfilChecklistLogin/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` (código já está após a Onda 11) | Levantamento §4 | ✅ | 14/12/2026. Caminho corrigido para `docs/Features/Feito/`. Revisado para o código pós-Onda 11 |

## Onda CD-W1 — Catálogo, orquestradores e ordenação

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| CD-10 | [x] | 100 | Script de manutenção que gera os UIDs (`group_<guid>`, `question_<guid>`, `option_<guid>`) **uma vez** e grava no catálogo; teste *golden* `id ↔ uid` | BE §2.1, D-03, D-11 | ✅ | 13/12/2026. UID v4 aleatório e golden único em `frontend/src/app/core/models/__tests__/checklist-uid-golden.json`. Script: `npm run catalog:uids` (com `--check`) |
| CD-11 | [x] | 100 | Catálogo `1.1.0` com `groupUid`/`questionUid`/`optionUid`, `groupUid` nos itens, `questionUid` nas opções, `languageStringKey` (= ID legado), `order` na pergunta, `origin`, `profileEligible` (as 6), `supersedes`; BE e FE idênticos | BE §2.1, D-19, D-22, D-25 | ✅ | 13/12/2026. `order` da pergunta começa em 1; `supersedes: ["1.0.0"]`; `profileEligible` é `false` explícito nas demais perguntas |
| CD-12 | [x] | 100 | Tipos do BE ampliados (`ChecklistSchema*Definition` com UIDs e `LanguageStringKey`); visão `1.0.0` mapeada por `id` | BE §2.2 | ✅ | 13/12/2026. Alias `Id => LegacyId` mantido |
| CD-13 | [x] | 100 | BE: orquestrador `ChecklistSchemaCatalog` + `IChecklistCatalogProvider` + `EmbeddedChecklistCatalogProvider` (config `ChecklistCatalog:Source`); DI e `DependencyInjectionGraphTests` | BE §2.3, D-23 | ✅ | 13/12/2026. Orquestrador é `ChecklistSchemaCatalog` com `ChecklistCatalogParser`; interface do provider fica em `Domain/Interfaces/Services`; `EmbeddedChecklistSchemaCatalog` foi removido |
| CD-14 | [x] | 100 | `ChecklistSchemaParityTests` ampliado (UIDs, `languageStringKey`, `order`, pais, opções, `profileEligible`, prefixo coerente com o tipo, GUID válido) | BE §10, D-19 | ✅ | 13/12/2026 |
| CD-15 | [x] | 100 | FE: modelos TS com UIDs, `languageStringKey`, `order` da pergunta, `origin`, `profileEligible` | FE §2.1 | ✅ | 13/12/2026. Campos novos são obrigatórios nos tipos oficiais; o tipo cru `RawChecklistCatalog` aceita o legado |
| CD-16 | [x] | 100 | FE: `ChecklistCatalogService` + contrato `ChecklistCatalogAdapter` + `CHECKLIST_CATALOG_ADAPTERS` + `StaticJsonCatalogAdapter`; normalização, validação, ordenação, cache e *fallback* no orquestrador; `ISchemaRepository` vira fachada de compatibilidade | FE §2.2–2.3, D-23 | ✅ | 13/12/2026. Catálogo sem UID é rejeitado e nunca há geração de UID em runtime. `ISchemaRepository` mantido como fachada, hoje sem consumidores em produção |
| CD-17 | [x] | 100 | FE: migrar consumidores do `ISchemaRepository` para o orquestrador; remover ordenações isoladas (stepper, trilho, classic, full, quick-fill, exportações, página compartilhada) | FE §5 | ✅ | 13/12/2026 |
| CD-18 | [x] | 100 | FE: `QuestionTextService` + contrato `QuestionTextProvider` + `I18nQuestionTextProvider` (evolui `QuestionTranslationsService`); cadeia de fallback | FE §3, D-24 | ✅ | 13/12/2026. `QuestionTextService` síncrono e reativo. Aviso de fallback só em dev: **pendente** |
| CD-19 | [x] | 100 | FE: migrar componentes de checklist para `QuestionTextService` (usar `languageStringKey`); teste/lint que proíbe `TranslateService` para perguntas/opções/grupos | FE §3.3 | ✅ | 13/12/2026 |
| CD-20 | [x] | 100 | FE: persistir `activeGroupUid` (índice só como *fallback*) | FE §4 | ✅ | 13/12/2026 |
| CD-21 | [x] | 100 | `schema-integrity.spec.ts` e specs do orquestrador/adapters/textos (incluindo cruzamento `languageStringKey` × i18n nos 3 idiomas) | FE §9 | ✅ | 13/12/2026 |
| CD-22 | [x] | 100 | `AnswerKeyResolver` (FE) e `ChecklistAnswerKeyResolver` (BE): UID e ID legado; `normalizePair` | FE §2.4 / BE §4, D-10 | ✅ | 13/12/2026. `normalizePair` usa tipo estrutural local; extensão de `ItemResponseValue` fica para a W2 |

## Onda CD-W2 — Novo formato de respostas (leitura v1 e v2)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| CD-30 | [x] | 100 | `ChecklistAnswersDocument` (parse v1/v2; `ToJson` v2 chaveado por `questionUid` com `legacyId`; `ToLegacyView`; `ToPublicView`) | BE §3, §4, D-10, D-21 | ✅ | 14/12/2026. Estrito no v2 (chave ou opção desconhecida = `ChecklistAnswersFormatException`); tolerante no v1 (descarta e conta) |
| CD-31 | [x] | 100 | `ChecklistAnswersFormatMigrator` v1 → v2 (troca a chave por `questionUid`, acrescenta `legacyId`, `selectedOptionUid(s)`, `origin = base`; idempotente) | BE §4 | ✅ | 14/12/2026. Idempotente; v2 chaveado por `questionUid` com `legacyId` Refatoração de 14/12/2026: `ChecklistAnswersFormatMigrator`/`IChecklistAnswersFormatMigrator` removido por não ter consumidor; a conversão fica em `ChecklistAnswersDocument.Parse`/`ToJson`. |
| CD-32 | [x] | 100 | Completude usando o documento; `prefilled` = não respondida | BE §3.2 | ✅ | 14/12/2026. Completude calculada sobre o documento; `prefilled` não conta como respondida |
| CD-33 | [x] | 100 | `UpsertUserKinkChecklistRequestValidator` com regras v2 | BE §7 | ✅ | 14/12/2026. 7 chaves `Validation.Checklist.*` nos 3 `.resx`; `maxLength` não aplicado (decisão E.8) |
| CD-34 | [x] | 100 | Corrigir `OtherOptionValue` (`other` e `__other__`) | BE §3.2, D-17 | ✅ | 14/12/2026. `other` e `__other__` equivalentes, com `__other__` canônico; 'Outro' sem texto = não respondida (decisão do usuário) |
| CD-35 | [x] | 100 | FE: `ItemResponseValue` com UIDs/`origin`/`reviewStatus`; `normalizeResponse` preserva; `parseAnswersJson` v1 e v2 | FE §2.5, §4 | ✅ | 14/12/2026. `ChecklistAnswersPayloadService` único; duas cópias de `parseAnswersJson` removidas |
| CD-36 | [x] | 100 | Testes: documento, migrador (corpus legado), completude v1 × v2 | BE §10 | ✅ | 14/12/2026. Corpus de 51 perguntas em `Core.Tests/Fixtures/legacy-answers-v1.json` |

## Onda CD-W3 — Gravação v2, conversão e compatibilidade

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| CD-40 | [x] | 100 | `UpsertCurrentAsync` grava sempre v2 (aceita corpo v1) | BE §5.2 | ✅ | 14/12/2026. Grava sempre v2; StartNew grava `{"formatVersion":2,"answers":{}}`; `AcceptLegacyWrites` (default `true`; com `false`, v1 = 400 `Validation.Checklist.LegacyFormatNotAccepted`) |
| CD-41 | [x] | 100 | `GetCurrentAsync` converte e persiste com CAS (`ChecklistFormat:PersistOnRead`), sem alterar `Version`; invalida cache de link | BE §5.1, D-15 | ✅ | 14/12/2026. Conversão em memória; `ChecklistFormat:PersistOnRead` (default **false**) regrava v2 com CAS sem alterar `Version` nem `UpdatedAt` e invalida cache do link; JSON corrompido devolve o texto como está, sem 500 e sem log de conteúdo |
| CD-42 | [x] | 100 | Cabeçalho `X-KCM-Answers-Format` e `ToLegacyView` | BE §5.3 | ✅ | 14/12/2026. `X-KCM-Answers-Format` (`2` = v2; ausente ou inválido = v1 via `ToLegacyView`) em GET, PUT, start-new e link público |
| CD-43 | [x] | 100 | Link público sem `origin`/`reviewStatus` | BE §5.4, D-21 | ✅ | 14/12/2026. Link público com `ToPublicView`, sem `origin`/`reviewStatus`; nunca persiste; erro de formato = 404 uniforme |
| CD-44 | [x] | 100 | FE: enviar cabeçalho; `{ formatVersion: 2, answers }` no autosave; autosave local lê v1 e regrava v2 | FE §8 | ✅ | 14/12/2026. Envia o cabeçalho; PUT em v2 por UID; autosave local com `formatVersion: 2`; comparação canônica (sem conflito falso); sem catálogo, espera o load e cai em v1 |
| CD-45 | [x] | 100 | Ensaiar rollback por conversão reversa em homologação antes de ligar `PersistOnRead` | BE §6.4 | ✅ | 15/12/2026. Dispensado por decisão: com a remoção de `ToLegacyView` não há mais conversão reversa; a gravação é sempre v3 e os leitores aceitam v1/v2/v3 (`PLANO_SIMPLIFICACAO_FORMATO.md`) |
| CD-46 | [x] | 100 | Testes de serviço e integração (v1 antigo → v2 → completar → compartilhar) | BE §10 | ✅ | 14/12/2026. Testes de integração v1→v2→completar→compartilhar→revogar (4 testes) |
| CD-47 | [x] | 100 | Rascunho JSON com `questionUid` + `legacyId`; importação aceita antigo e novo | FE §8, D-20 | ✅ | 13/12/2026. Antecipado da onda original a pedido do usuário. Exporta `formatVersion: 2` com `questionUid`/`legacyId` e `selectedOptionUid(s)`; importa o formato antigo (1.0.0/1.1.0, sem `formatVersion`) e o novo; o UID prevalece na divergência. Spec com o arquivo real `examplejson/kink-consent-checklist-classic-2026-11-23.json` |

## Onda CD-W4 — Perfil, pré-preenchimento e revisão

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| CD-50 | [x] | 100 | `UserKinkProfileMetadata.ChecklistDefaults` (dentro de `MetadataProtected`) para as 6 perguntas, chave `questionUid` | BE §6.1, D-12 | ✅ | 14/12/2026. W4-1 backend: `UserKinkProfileMetadata.ChecklistDefaults` dentro de `MetadataProtected`, chave `questionUid`, 6 perguntas elegíveis |
| CD-51 | [x] | 100 | DTOs, validador e mensagens localizadas do perfil | BE §6.2 | ✅ | 14/12/2026. W4-1 backend: DTOs, validador e mensagens localizadas; chaves `Profile.ChecklistDefaults.*` nos três idiomas |
| CD-52 | [x] | 100 | Garantir que snapshot público, exportação do perfil e logs **não** contêm os defaults | BE §6.2 / FE §7 | ✅ | 14/12/2026. W4-1 backend: testes de vazamento e allowlist; snapshot público, exportação do perfil e logs sem os defaults |
| CD-53 | [x] | 100 | `ChecklistProfilePrefillService` e `StartNewAsync` com respostas `prefilled` | BE §6.3 | ✅ | 14/12/2026. `ChecklistProfilePrefillService`; `StartNewAsync` só com o cabeçalho `X-KCM-Answers-Format: 2`, `origin` `base` e `reviewStatus` `prefilled` |
| CD-54 | [x] | 100 | FE: seção/painel "Respostas padrão do checklist" no perfil (ordem do catálogo, 6 elegíveis, textos via `QuestionTextService`) | FE §7 | ✅ | 14/12/2026. Painel "Respostas padrão do checklist" no perfil; defaults só em memória |
| CD-55 | [x] | 100 | FE: marca discreta de "pré-preenchida" em `dynamic-question-item` (i18n pt-BR/en-US/es-ES) | FE §6.2 | ✅ | 14/12/2026. Badge discreto de pré-preenchida em `dynamic-question-item`, i18n nos três idiomas |
| CD-56 | [x] | 100 | FE: portão do "Próximo" aceita pré-preenchidas; "Próximo" marca revisadas; trilho exige revisão; sem botão extra | FE §6.3 | ✅ | 14/12/2026. Portão do Próximo aceita pré-preenchidas; Próximo marca revisadas; sem botão extra |
| CD-57 | [x] | 100 | FE: progresso e conclusão contam só respondidas/revisadas | FE §4 | ✅ | 14/12/2026. Progresso e conclusão contam só respondidas/revisadas; `prefilled` fora do progresso |
| CD-58 | [x] | 100 | FE: `appReviewOnVisible` em classic, full e quick-fill | FE §6.4, D-13 | ✅ | 14/12/2026. `appReviewOnVisible` em classic, full e quick-fill |
| CD-59 | [x] | 100 | Mudar o perfil não altera checklist em andamento; modo local sem pré-preenchimento | BE §6.3 / FE §6.1, D-14, D-16 | ✅ | 14/12/2026. Primeiro checklist logado e "Iniciar novo" logado chamam `POST /checklists` (cabeçalho v2) e aplicam `applyPrefill`; visitante/local sem POST (D-16); falha do POST segue vazio; checklist existente nunca pré-preenche; cópia independente do perfil (D-14); exportação trata `prefilled` como resposta normal |
| CD-5A | [x] | 100 | Testes de perfil, stepper e pergunta; layout mobile da nova seção | FE §9 | ✅ | 14/12/2026. Testes de perfil, stepper e pergunta já existiam desde a W4-3/W4-4 (Jest: 169 suítes / 853 testes aprovados). Mobile confirmado por screenshots do painel de respostas padrão em 320, 360 e 768 px, sem overflow horizontal (`scrollWidth <= clientWidth`) |

## Onda CD-W5 — Endurecimento e limpeza

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| CD-60 | [x] | 100 | **Atualizar documentação** (ver tabela abaixo) | Levantamento §9 | ✅ | 14/12/2026. Atualizados ARCHITECTURE, PROJECT_GUIDELINES (§1.4 e §4.2), README-TECNICO, README e CHANGELOG (entrada das ondas W2 a W5). `CHECK.txt` fica para a CD-65 |
| CD-61 | [x] | 100 | `ChecklistAnswersFormatBackfillJob` em lote (`DryRun`, retomada, verificação); v1 = 0 | BE §5.1, D-15 | ✅ | 14/12/2026. Job desligado (`ChecklistAnswersBackfill:Enabled` = false) e em `DryRun` por padrão; 6 testes em `ChecklistAnswersFormatBackfillJobTests`. A execução real em produção (e a contagem v1 = 0) depende de decisão operacional |
| CD-62 | [x] | 100 | Medir requisições sem cabeçalho; quando zeradas, v2 padrão | BE §5.3 | ✅ | 15/12/2026. Dispensado por decisão: o cabeçalho `X-KCM-Answers-Format` foi removido e a API identifica o formato pelo conteúdo (`docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`). Não há mais medição a fazer |
| CD-63 | [x] | 100 | Remover `ToLegacyView`/`AcceptLegacyWrites` e a fachada `ISchemaRepository` (decisão futura) | BE §11 / FE §2.3 | ✅ | 15/12/2026. Concluído: `ToLegacyView` e `ISchemaRepository` removidos; `AcceptLegacyWrites` mantido por decisão D5 |
| CD-64 | [x] | 100 | Revisar logs: nenhuma resposta nem UID de pergunta sensível | BE §10 | ✅ | 14/12/2026. Revisão feita: nenhum log com conteúdo de resposta ou UID sensível; redator (`SensitiveDataRedactionEnricher`) ampliado com `Answers`, `AnswersJson`, `ChecklistDefaults`, `OtherText`, `CustomText` e `QuestionUid` |
| CD-65 | [x] | 100 | Roteiro final de `docs/CHECK.txt` (build, testes, Docker, execução, encerrar portas) | CHECK.txt | ✅ | 14/12/2026. `tsc` (app e spec), Prettier, `check:i18n` (752 chaves), `catalog:uids --check` (82 UIDs), Jest 169 suítes / 853 testes, cobertura, `build:prod`, BE 683 Core + 130 API aprovados, `docker build`/`compose` de BE e FE. E2E com Postgres descartável e FE do Docker redirecionado por CDP: importação anônima e exportação `formatVersion: 2`; respostas padrão do perfil, "Iniciar novo" com badge sem contar no progresso, "Próximo Passo" do stepper vira `reviewed`, estado mantido após recarga e novo login; link compartilhado sem `origin`/`reviewStatus`; zero ocorrências do conteúdo dos defaults nos logs da API. Containers e portas encerrados |

### Documentação a atualizar (CD-60)

| Documento | Conteúdo |
|---|---|
| `docs/ARCHITECTURE.md` | UIDs, `languageStringKey`, `ChecklistCatalogService` + adapters, `QuestionTextService` + providers, diagrama |
| `docs/PROJECT_GUIDELINES.md` | §1.4 (padrão e congelamento de UIDs) e §4.2 (proibido `TranslateService` direto em perguntas) |
| `docs/README-TECNICO.md` | Catálogo `2.0`, formato v2, flags `ChecklistFormat:*`, `ChecklistCatalog:Source` |
| `docs/README.md` | Link para esta pasta |
| `docs/CHANGELOG.md` | Entrada por onda |
| `docs/CHECK.txt` | Roteiro de verificação |

## Futuro — fora de escopo (editor)

| ID | Item | Decisão | % | Status |
|---|---|---|---|---|
| CD-F01 | Tabela do registro base e clonagem por usuário (`DatabaseChecklistCatalogProvider`, `ApiCatalogAdapter`) | D-01 | 0 | ⬜ |
| CD-F02 | Grupos, perguntas e opções do usuário (UID `group_`/`question_`/`option_` + GUID, `origin = custom`) | D-03, D-25 | 0 | ⬜ |
| CD-F03 | `origin = custom` aceito pelo validador | D-04 | 0 | ⬜ |
| CD-F04 | Telas de edição, reordenação e criação | D-01, D-02 | 0 | ⬜ |
| CD-F05 | Adapters blob (SAS) e CDN; provider de serviço de tradução | D-23, D-24 | 0 | ⬜ |
| CD-F06 | Idiomas por checklist personalizado | `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` | 0 | ⬜ |

## Pendências registradas para tratar ao final

Itens registrados após a validação E2E em Docker. Não bloqueiam as ondas atuais e serão tratados no final. Marcar `[x]` e trocar para ✅ ao concluir.

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| PEND-01 | [ ] | 80 | **Tela preta no carregamento (mobile e desktop).** Causa: `AuthService.initializeSession()` faz `POST /auth/refresh` sem timeout dentro de `provideAppInitializer`, e isso bloqueia o bootstrap. Ordem sugerida de correção: 1) F3 loader inline no `index.html`; 2) F1 + F2 refresh fora do caminho crítico, com timeout e `sessionReady`, e guards das rotas privadas aguardando com timeout; 3) F4/F9 i18n não bloqueante e timeouts no boot; 4) F5 dica de sessão; 5) F6/F7/F8 recuperação de chunk, cache e preflight max-age; 6) F10/F11 redução do bundle e prerender | `docs/bug/ANALISE_TELA_PRETA_CARREGAMENTO_MOBILE.md`; evidências em `docs/bug/evidencias/tela-preta/` | 🟨 | 13/12/2026. Prioridade **P0** para F1 a F3. Origem: relato do usuário + análise de 13/12/2026. Em andamento em 15/12/2026: prioridade máxima. **F1, F2, F3, F4, F5 e F9 corrigidos em 15/12/2026**: loader inline no `index.html`; refresh fora do caminho crítico (8 s, `sessionReady`, guards privados aguardam com timeout); i18n e telemetria do boot não bloqueiam (4 s); sem dica de sessão não há `/auth/refresh` no boot. **Revisão do especialista corrigida em 15/12/2026:** refresh com timeout e cancelamento antes do `shareReplay` (`refreshInFlight` zera), `sessionEpoch` (login, login externo e logout invalidam refresh atrasado), dica apagada só em 400/401/403, redirecionamento aos Termos na autenticação tardia, F6 (reload único em falha de chunk, também no `main.ts`), fontes Nunito/Fraunces locais (sem Google Fonts) e loader de i18n com timeout e fallback por arquivo. **Pendente:** F7 (cache), F8 (preflight max-age), F10 (bundle), F11 (prerender) e validação real em celular. QA E2E aprovado em 15/12/2026 ([relatório](../../QA/relatorios/QA_2026-12-15_PEND01_TELA_PRETA.md)); F6 corrigido após reteste; pendentes: F7, F8, F10, F11 e validação em celular real |
| PEND-02 | [ ] | 0 | **Seed `user.kink` inutilizável.** `SeedUserKinkPasswordHash` não confere com a senha documentada no comentário. O hash do admin confere | `backend/Core/KinkConsentManager.Core/Infrastructure/DataSeed/UserKinkMockData.cs` | ✅ | 15/12/2026. Hash corrigido em `UserKinkMockData` + migração `UpdateUserKinkSeedPasswordHash` (só `UpdateData`); testes sem `Ignore` |
| PEND-03 | [ ] | 0 | **Usuários do seed sem `LoginBlindIndex` e `EmailHashPeppered`.** O login pelo nome de login não funciona para os usuários do seed; só o e-mail funciona, pelo fallback de `EmailHash` legado (`UserKinkRepository.GetByEmailHashesAsync`). A `DataMigration` com `RunOnStartup` rodou com Scanned=0 e não popula essas linhas | `UserKinkRepository.GetByEmailHashesAsync`; roteiro `docs/CHECK.txt` | ✅ | 15/12/2026. Mantido por decisão; login por e-mail validado por teste `SeedUsersLoginIntegrationTests` (admin OK) |
| PEND-04 | [x] | 100 | **Imagem Docker do frontend não conversa com a API local.** `environment.prod.ts` fixa a API do Azure; o CSP `connect-src` em `frontend/nginx.conf` não lista o host da API. Também não há Postgres local documentado para o roteiro `CHECK.txt` com login (o E2E usou container `postgres:17-alpine` descartável e `DATABASE_SKIP_INITIALIZATION=false`) | `frontend/nginx.conf`; `environment.prod.ts`; seção 5.6 de `docs/bug/ANALISE_TELA_PRETA_CARREGAMENTO_MOBILE.md` (CSP divergente) | ✅ | 13/12/2026. Origem: E2E do Bloco 9. Dispensado por decisão em 15/12/2026: limitação só do Docker local. O QA contorna no navegador de teste (bypass de CSP e redirecionamento para `:8081`). Sem alteração em `nginx.conf`/`environment.prod.ts` |
| PEND-05 | [x] | 100 | **Aviso de fallback de texto só em dev.** Já anotado no CD-18 (pendente); apenas referenciado aqui | CD-18 | ✅ | 13/12/2026. Origem: Onda CD-W1. Dispensado por decisão: aviso de fallback só em dev, sem impacto em produção. Obs.: o CD-18 ainda registra o aviso como pendente. |
| PEND-06 | [x] | 100 | **Snapshots de autosave (local e nuvem) ainda sem o par de UIDs.** Só o rascunho JSON exportado usa `formatVersion: 2`; os snapshots continuam chaveados pelo ID legado. Fica para a onda do CD-44 | FE §4 (`PLANO_IMPLEMENTACAO_FRONTEND.md`); CD-44; CD-47 | ✅ | 13/12/2026. Origem: revisão da Onda CD-W1 e do CD-47. Fechada em 14/12/2026 pelo CD-44 |
| PEND-07 | [x] | 100 | **Registro de fora de escopo: login com Google e Microsoft.** Não funciona localmente; em produção funciona. Por orientação do usuário, essas integrações não são testadas nem investigadas localmente | — | ✅ | 13/12/2026. Origem: orientação do usuário, E2E do Bloco 9. Dispensado em 15/12/2026: só registro de fora de escopo (login Google/Microsoft funciona em produção) |
| PEND-08 | [x] | 100 | **`StartNewUserKinkChecklistRequestDto` sem validador.** Aceita qualquer `SchemaVersion` e sem limite de tamanho (coluna `varchar(20)`). Isso já existia, mas destoa da regra do upsert (`IsSupportedVersion`). Criar validador com a mesma regra | `backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/UserKinkChecklistDtos.cs`; `UpsertUserKinkChecklistRequestValidator` | ✅ | 13/12/2026. Origem: revisão final. Fechada em 14/12/2026: `StartNewUserKinkChecklistRequestValidator` valida a versão (`IsSupportedVersion`) e o idioma; testes de serviço (`StartNewUserKinkChecklistRequestValidatorTests`) e de integração (`StartNew_WhenSchemaVersionIsNotSupported_ShouldReturn400AndNotPersist`) |
| PEND-09 | [ ] | 0 | **Aceite de termos validado só no frontend; melhoria futura no backend** | [MELHORIA_ACEITE_TERMOS_BACKEND.md](../../Melhorias/MELHORIA_ACEITE_TERMOS_BACKEND.md) | ⬜ | Melhoria futura por decisão do usuário (15/12/2026); fora do escopo atual |
| PEND-10 | [ ] | 0 | **Senhas de seed em texto no repositório; risco aceito pelo usuário.** | [MELHORIA_SENHA_SEED_USUARIOS_TESTE.md](../../Melhorias/MELHORIA_SENHA_SEED_USUARIOS_TESTE.md) | ⬜ | Melhoria futura por decisão do usuário (15/12/2026) |

## QA E2E — simplificação do formato (14–15/12/2026)

Relatório: [QA_2026-12-15_SIMPLIFICACAO_FORMATO.md](../../QA/relatorios/QA_2026-12-15_SIMPLIFICACAO_FORMATO.md). Plano: [PLANO_SIMPLIFICACAO_FORMATO.md](../EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md). Status geral: APROVADO, com ressalvas (impressão não validada no modo headless; PEND-04 segue aberto).

| ID | Feito | % | Cenário | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| QA-API1 | [x] | 100 | API 1: `GET /checklists/current` sem cabeçalho e com `X-KCM-Answers-Format: 2` | Relatório QA | ✅ | 15/12/2026. `formatVersion` 3 nos dois, escalas numéricas, 51 entradas; cabeçalho ignorado |
| QA-API2 | [x] | 100 | API 2: `PUT` com corpo v1, v2 e v3 | Relatório QA | ✅ | 15/12/2026. 200 nos três; `GET` seguinte sempre em v3 |
| QA-API3 | [ ] | 50 | API 3: `start-new` (`POST /checklists`) sem cabeçalho | Relatório QA | 🟨 | 15/12/2026. 200, 0 respostas. Pré-preenchimento pelo perfil não exercitado ao vivo (conta sem perfil); coberto por `ChecklistProfilePrefillApiIntegrationTests` (1/1) |
| QA-API4 | [x] | 100 | API 4: link público | Relatório QA | ✅ | 15/12/2026. 200, v3 numérico, sem `origin` e sem `reviewStatus`; compartilhamento de teste criado e removido |
| QA-A | [x] | 100 | Fluxo A, com login, pela interface: preenchimento, persistência, recarga e exports | `ROTEIRO_CHECKLIST_PREENCHIMENTO_IMPORT_EXPORT.md` | ✅ | 15/12/2026. 51/51 no modo clássico; API em v3; após recarga 51/51; exports JSON v3, CSV, XLSX, PDF e PNG |
| QA-B | [x] | 100 | Fluxo B, sem login: rascunho local e exports | `ROTEIRO_CHECKLIST_PREENCHIMENTO_IMPORT_EXPORT.md` | ✅ | 15/12/2026. Rascunho mantido após recarga (51/51); mesmos exports |
| QA-C | [x] | 100 | Fluxo C: importação de `examplejson/kink-consent-checklist-classic-2026-11-23.json` com e sem login | `ROTEIRO_CHECKLIST_PREENCHIMENTO_IMPORT_EXPORT.md` | ✅ | 15/12/2026. 51/51, sem pergunta faltante; distribuição igual à do arquivo; com login, persistiu em v3 após recarga |
| QA-REDE | [x] | 100 | Rede: nenhuma requisição do frontend ao checklist com `X-KCM-Answers-Format` | Relatório QA | ✅ | 15/12/2026 |
| QA-LOGS | [x] | 100 | Logs da API e do Nginx, e console do navegador | Relatório QA | ✅ | 15/12/2026. API sem `Exception`, `[ERR]` nem `Fatal`; Nginx sem erros; console vazio |
