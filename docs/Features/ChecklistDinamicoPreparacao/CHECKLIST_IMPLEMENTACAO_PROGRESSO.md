# Checklist de Implementação e Progresso — Catálogo do checklist preparado para o editor dinâmico

**Projeto:** KinkConsentManager · **Tema:** UIDs, `languageStringKey`, orquestradores de catálogo e de textos, novo formato de respostas e perfil.  
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_BACKEND.md` (BE), `PLANO_IMPLEMENTACAO_FRONTEND.md` (FE).  
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado  
**Atualizado em:** 09/12/2026 (documentação revisada; nenhum item de código iniciado)

**Regras:**
- o **editor não faz parte** desta entrega (D-09);
- nenhuma coluna nova de checklist ou perfil (D-07);
- marque a caixa e troque o status ao concluir; registre a data em "Obs.";
- **fim de cada onda:** atualizar a documentação (CD-60) e executar o roteiro de `docs/CHECK.txt` (build e testes de BE e FE, `docker build`, `docker compose`, subir BE/FE, encerrar portas abertas, corrigir erros).

## Visão geral das ondas

| Onda | Tema | Depende de | Status |
|---|---|---|---|
| CD-W0 | Decisões | — | ✅ (CD-03 pendente) |
| CD-W1 | Catálogo (UIDs, `languageStringKey`, `order`), orquestradores de catálogo e de textos | W0 | ⬜ |
| CD-W2 | Novo formato de respostas (leitura v1 e v2) | W1 | ⬜ |
| CD-W3 | Gravação v2, conversão ao carregar, compatibilidade | W2 | ⬜ |
| CD-W4 | Perfil, pré-preenchimento e revisão | W1, W2 | ⬜ |
| CD-W5 | Endurecimento, backfill e limpeza | W3, W4 | ⬜ |

## Decisões (D-01 a D-25)

| ID | Decisão (resumo) | Escopo | Status |
|---|---|---|---|
| D-01 | Editor futuro; registro base versionado, clonado por usuário | Futuro (preparar) | ✅ |
| D-02 | Ordem de grupos e perguntas na exibição e no fluxo | Agora | ✅ |
| D-03 | UID = GUID com prefixo do tipo: `group_<guid>`, `question_<guid>`, `option_<guid>`; base × usuário por `origin` | Agora | ✅ |
| D-04 | `origin` `base`/`custom` | Agora (`base`) | ✅ |
| D-05 | IDs antigos e novos equivalentes 1:1 | Agora | ✅ |
| D-06 | Converter formato antigo ao carregar | Agora | ✅ |
| D-07 | Mesma coluna JSON; sem armazenamento duplicado | Agora | ✅ |
| D-08 | Respostas estáveis no perfil; pré-preenchida ≠ respondida; "Próximo" revisa; sem botão extra | Agora | ✅ |
| D-09 | Sem editor agora | Agora | ✅ |
| D-10 | Resposta com `questionUid` + ID legado; opções com `optionUid` + ID legado | Agora | ✅ |
| D-11 | UIDs (GUID com prefixo) gerados uma vez, gravados no catálogo e congelados (*golden*) | Agora | ✅ |
| D-12 | As 6 perguntas não-Dar/Receber vão ao perfil | Agora | ✅ |
| D-13 | Classic/full/quick-fill: revisada ao aparecer; stepper: "Próximo" | Agora | ✅ |
| D-14 | Mudar o perfil não afeta checklist em andamento | Agora | ✅ |
| D-15 | Conversão ao abrir (CAS, flag) **e** job em lote | Agora | ✅ |
| D-16 | Modo local/visitante sem pré-preenchimento | Agora | ✅ |
| D-17 | Aceitar `other` e `__other__` | Agora | ✅ |
| D-18 | Catálogo `1.1.0`; `1.0.0` aceito e convertido | Agora | ✅ |
| D-19 | Duas cópias do catálogo (FE/BE) + paridade ampliada | Agora | ✅ |
| D-20 | Rascunho exportado com UID e ID legado; importa antigo e novo | Agora | ✅ |
| D-21 | Link público sem `origin`/`reviewStatus` | Agora | ✅ |
| D-22 | `languageStringKey` em grupo, pergunta e opção = chave do i18n | Agora | ✅ |
| D-23 | `ChecklistCatalogService` orquestra adapters (estático, API, blob/SAS, CDN) | Agora (estático) | ✅ |
| D-24 | `QuestionTextService` orquestra providers (i18n, serviço de tradução) | Agora (i18n) | ✅ |
| D-25 | `groupUid` nos grupos e nos itens; `questionUid`; `optionUid` | Agora | ✅ |

## Onda CD-W0 — Decisões

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-01 | [x] | Decisões de catálogo e formato (D-10 a D-21) | Levantamento §1 | ✅ | 09/12/2026 |
| CD-02 | [x] | Decisões de UID, `languageStringKey` e orquestradores (D-03, D-22 a D-25) | Levantamento §1 | ✅ | 09/12/2026. UID = prefixo + GUID (Levantamento §3.2) |
| CD-03 | [ ] | Atualizar `docs/Features/ProtecaoDadosPerfilChecklistLogin/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` (código já está após a Onda 11) | Levantamento §4 | ⬜ | |

## Onda CD-W1 — Catálogo, orquestradores e ordenação

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-10 | [ ] | Script de manutenção que gera os UIDs (`group_<guid>`, `question_<guid>`, `option_<guid>`) **uma vez** e grava no catálogo; teste *golden* `id ↔ uid` | BE §2.1, D-03, D-11 | ⬜ | |
| CD-11 | [ ] | Catálogo `1.1.0` com `groupUid`/`questionUid`/`optionUid`, `groupUid` nos itens, `questionUid` nas opções, `languageStringKey` (= ID legado), `order` na pergunta, `origin`, `profileEligible` (as 6), `supersedes`; BE e FE idênticos | BE §2.1, D-19, D-22, D-25 | ⬜ | |
| CD-12 | [ ] | Tipos do BE ampliados (`ChecklistSchema*Definition` com UIDs e `LanguageStringKey`); visão `1.0.0` mapeada por `id` | BE §2.2 | ⬜ | |
| CD-13 | [ ] | BE: orquestrador `ChecklistSchemaCatalog` + `IChecklistCatalogProvider` + `EmbeddedChecklistCatalogProvider` (config `ChecklistCatalog:Source`); DI e `DependencyInjectionGraphTests` | BE §2.3, D-23 | ⬜ | |
| CD-14 | [ ] | `ChecklistSchemaParityTests` ampliado (UIDs, `languageStringKey`, `order`, pais, opções, `profileEligible`, prefixo coerente com o tipo, GUID válido) | BE §10, D-19 | ⬜ | |
| CD-15 | [ ] | FE: modelos TS com UIDs, `languageStringKey`, `order` da pergunta, `origin`, `profileEligible` | FE §2.1 | ⬜ | |
| CD-16 | [ ] | FE: `ChecklistCatalogService` + contrato `ChecklistCatalogAdapter` + `CHECKLIST_CATALOG_ADAPTERS` + `StaticJsonCatalogAdapter`; normalização, validação, ordenação, cache e *fallback* no orquestrador; `ISchemaRepository` vira fachada de compatibilidade | FE §2.2–2.3, D-23 | ⬜ | |
| CD-17 | [ ] | FE: migrar consumidores do `ISchemaRepository` para o orquestrador; remover ordenações isoladas (stepper, trilho, classic, full, quick-fill, exportações, página compartilhada) | FE §5 | ⬜ | |
| CD-18 | [ ] | FE: `QuestionTextService` + contrato `QuestionTextProvider` + `I18nQuestionTextProvider` (evolui `QuestionTranslationsService`); cadeia de fallback | FE §3, D-24 | ⬜ | |
| CD-19 | [ ] | FE: migrar componentes de checklist para `QuestionTextService` (usar `languageStringKey`); teste/lint que proíbe `TranslateService` para perguntas/opções/grupos | FE §3.3 | ⬜ | |
| CD-20 | [ ] | FE: persistir `activeGroupUid` (índice só como *fallback*) | FE §4 | ⬜ | |
| CD-21 | [ ] | `schema-integrity.spec.ts` e specs do orquestrador/adapters/textos (incluindo cruzamento `languageStringKey` × i18n nos 3 idiomas) | FE §9 | ⬜ | |
| CD-22 | [ ] | `AnswerKeyResolver` (FE) e `ChecklistAnswerKeyResolver` (BE): UID e ID legado; `normalizePair` | FE §2.4 / BE §4, D-10 | ⬜ | |

## Onda CD-W2 — Novo formato de respostas (leitura v1 e v2)

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-30 | [ ] | `ChecklistAnswersDocument` (parse v1/v2; `ToJson` v2 chaveado por `questionUid` com `legacyId`; `ToLegacyView`; `ToPublicView`) | BE §3, §4, D-10, D-21 | ⬜ | |
| CD-31 | [ ] | `ChecklistAnswersFormatMigrator` v1 → v2 (troca a chave por `questionUid`, acrescenta `legacyId`, `selectedOptionUid(s)`, `origin = base`; idempotente) | BE §4 | ⬜ | |
| CD-32 | [ ] | Completude usando o documento; `prefilled` = não respondida | BE §3.2 | ⬜ | |
| CD-33 | [ ] | `UpsertUserKinkChecklistRequestValidator` com regras v2 | BE §7 | ⬜ | |
| CD-34 | [ ] | Corrigir `OtherOptionValue` (`other` e `__other__`) | BE §3.2, D-17 | ⬜ | |
| CD-35 | [ ] | FE: `ItemResponseValue` com UIDs/`origin`/`reviewStatus`; `normalizeResponse` preserva; `parseAnswersJson` v1 e v2 | FE §2.5, §4 | ⬜ | |
| CD-36 | [ ] | Testes: documento, migrador (corpus legado), completude v1 × v2 | BE §10 | ⬜ | |

## Onda CD-W3 — Gravação v2, conversão e compatibilidade

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-40 | [ ] | `UpsertCurrentAsync` grava sempre v2 (aceita corpo v1) | BE §5.2 | ⬜ | |
| CD-41 | [ ] | `GetCurrentAsync` converte e persiste com CAS (`ChecklistFormat:PersistOnRead`), sem alterar `Version`; invalida cache de link | BE §5.1, D-15 | ⬜ | |
| CD-42 | [ ] | Cabeçalho `X-KCM-Answers-Format` e `ToLegacyView` | BE §5.3 | ⬜ | |
| CD-43 | [ ] | Link público sem `origin`/`reviewStatus` | BE §5.4, D-21 | ⬜ | |
| CD-44 | [ ] | FE: enviar cabeçalho; `{ formatVersion: 2, answers }` no autosave; autosave local lê v1 e regrava v2 | FE §8 | ⬜ | |
| CD-45 | [ ] | Ensaiar rollback por conversão reversa em homologação antes de ligar `PersistOnRead` | BE §6.4 | ⬜ | |
| CD-46 | [ ] | Testes de serviço e integração (v1 antigo → v2 → completar → compartilhar) | BE §10 | ⬜ | |
| CD-47 | [ ] | Rascunho JSON com `questionUid` + `legacyId`; importação aceita antigo e novo | FE §8, D-20 | ⬜ | |

## Onda CD-W4 — Perfil, pré-preenchimento e revisão

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-50 | [ ] | `UserKinkProfileMetadata.ChecklistDefaults` (dentro de `MetadataProtected`) para as 6 perguntas, chave `questionUid` | BE §6.1, D-12 | ⬜ | |
| CD-51 | [ ] | DTOs, validador e mensagens localizadas do perfil | BE §6.2 | ⬜ | |
| CD-52 | [ ] | Garantir que snapshot público, exportação do perfil e logs **não** contêm os defaults | BE §6.2 / FE §7 | ⬜ | |
| CD-53 | [ ] | `ChecklistProfilePrefillService` e `StartNewAsync` com respostas `prefilled` | BE §6.3 | ⬜ | |
| CD-54 | [ ] | FE: seção/painel "Respostas padrão do checklist" no perfil (ordem do catálogo, 6 elegíveis, textos via `QuestionTextService`) | FE §7 | ⬜ | |
| CD-55 | [ ] | FE: marca discreta de "pré-preenchida" em `dynamic-question-item` (i18n pt-BR/en-US/es-ES) | FE §6.2 | ⬜ | |
| CD-56 | [ ] | FE: portão do "Próximo" aceita pré-preenchidas; "Próximo" marca revisadas; trilho exige revisão; sem botão extra | FE §6.3 | ⬜ | |
| CD-57 | [ ] | FE: progresso e conclusão contam só respondidas/revisadas | FE §4 | ⬜ | |
| CD-58 | [ ] | FE: `appReviewOnVisible` em classic, full e quick-fill | FE §6.4, D-13 | ⬜ | |
| CD-59 | [ ] | Mudar o perfil não altera checklist em andamento; modo local sem pré-preenchimento | BE §6.3 / FE §6.1, D-14, D-16 | ⬜ | |
| CD-5A | [ ] | Testes de perfil, stepper e pergunta; layout mobile da nova seção | FE §9 | ⬜ | |

## Onda CD-W5 — Endurecimento e limpeza

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-60 | [ ] | **Atualizar documentação** (ver tabela abaixo) | Levantamento §9 | ⬜ | |
| CD-61 | [ ] | `ChecklistAnswersFormatBackfillJob` em lote (`DryRun`, retomada, verificação); v1 = 0 | BE §5.1, D-15 | ⬜ | |
| CD-62 | [ ] | Medir requisições sem cabeçalho; quando zeradas, v2 padrão | BE §5.3 | ⬜ | |
| CD-63 | [ ] | Remover `ToLegacyView`/`AcceptLegacyWrites` e a fachada `ISchemaRepository` (decisão futura) | BE §11 / FE §2.3 | ⬜ | |
| CD-64 | [ ] | Revisar logs: nenhuma resposta nem UID de pergunta sensível | BE §10 | ⬜ | |
| CD-65 | [ ] | Roteiro final de `docs/CHECK.txt` (build, testes, Docker, execução, encerrar portas) | CHECK.txt | ⬜ | |

### Documentação a atualizar (CD-60)

| Documento | Conteúdo |
|---|---|
| `docs/ARCHITECTURE.md` | UIDs, `languageStringKey`, `ChecklistCatalogService` + adapters, `QuestionTextService` + providers, diagrama |
| `docs/PROJECT_GUIDELINES.md` | §1.4 (padrão e congelamento de UIDs) e §4.2 (proibido `TranslateService` direto em perguntas) |
| `docs/README-TECNICO.md` | Catálogo `1.1.0`, formato v2, flags `ChecklistFormat:*`, `ChecklistCatalog:Source` |
| `docs/README.md` | Link para esta pasta |
| `docs/CHANGELOG.md` | Entrada por onda |
| `docs/CHECK.txt` | Roteiro de verificação |

## Futuro — fora de escopo (editor)

| ID | Item | Decisão | Status |
|---|---|---|---|
| CD-F01 | Tabela do registro base e clonagem por usuário (`DatabaseChecklistCatalogProvider`, `ApiCatalogAdapter`) | D-01 | ⬜ |
| CD-F02 | Grupos, perguntas e opções do usuário (UID `group_`/`question_`/`option_` + GUID, `origin = custom`) | D-03, D-25 | ⬜ |
| CD-F03 | `origin = custom` aceito pelo validador | D-04 | ⬜ |
| CD-F04 | Telas de edição, reordenação e criação | D-01, D-02 | ⬜ |
| CD-F05 | Adapters blob (SAS) e CDN; provider de serviço de tradução | D-23, D-24 | ⬜ |
| CD-F06 | Idiomas por checklist personalizado | `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` | ⬜ |
