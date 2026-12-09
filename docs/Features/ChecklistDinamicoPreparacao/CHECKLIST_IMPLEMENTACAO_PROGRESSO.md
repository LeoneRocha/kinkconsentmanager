# Checklist de Implementação e Progresso — Preparação para o checklist dinâmico

**Projeto:** KinkConsentManager · **Tema:** perguntas fixas prontas para o futuro editor de checklist dinâmico  
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_BACKEND.md` (BE), `PLANO_IMPLEMENTACAO_FRONTEND.md` (FE).  
**Legenda de status:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado  
**Atualizado em:** 09/12/2026 (documentação criada; nenhum item de código iniciado)

**Regras:**
- o **editor não faz parte** desta entrega (D-09); itens do editor só aparecem em "Futuro";
- nenhuma coluna nova de checklist ou de perfil (D-07);
- marque a caixa e troque o status ao concluir; registre a data em "Obs.".

## Visão geral das ondas

| Onda | Tema | Depende de | Status geral |
|---|---|---|---|
| CD-W0 | Decisões (todas respondidas em 09/12/2026) | — | ✅ (CD-01 e CD-02); CD-03 pendente |
| CD-W1 | Catálogo: `uid`, `order`, ordenação ponta a ponta | W0 | ⬜ |
| CD-W2 | Novo formato de `AnswersJson` (leitura v1 e v2) | W1 | ⬜ |
| CD-W3 | Gravação em v2, conversão ao carregar, compatibilidade | W2 | ⬜ |
| CD-W4 | Perfil (respostas estáveis), pré-preenchimento e revisão em "Próximo" | W1, W2 | ⬜ |
| CD-W5 | Endurecimento e limpeza da compatibilidade | W3, W4 | ⬜ |

## Decisões do dono do produto (D-01 a D-21)

| ID | Decisão (resumo) | Data | Escopo | Status |
|---|---|---|---|---|
| D-01 | Editor futuro; registro base versionado único, clonado por usuário | 09/12/2026 | Futuro (preparar) | ✅ Registrada |
| D-02 | Ordem de grupos e de perguntas, na exibição e no fluxo | 09/12/2026 | Agora | ✅ Registrada |
| D-03 | IDs `custom_question_one` etc. para perguntas personalizadas | 09/12/2026 | Futuro (reservar padrão) | ✅ Registrada |
| D-04 | Origem `base`/`custom` por pergunta/resposta | 09/12/2026 | Agora (`base`) | ✅ Registrada |
| D-05 | Compatibilidade: IDs antigos e novos equivalentes | 09/12/2026 | Agora | ✅ Registrada |
| D-06 | Converter o formato antigo ao carregar, com mapeamento | 09/12/2026 | Agora | ✅ Registrada |
| D-07 | Mesma coluna JSON, sem armazenamento duplicado | 09/12/2026 | Agora | ✅ Registrada |
| D-08 | Respostas estáveis no perfil; pré-preenchida, não respondida; "Próximo" marca revisada; sem botão extra | 09/12/2026 | Agora | ✅ Registrada |
| D-09 | Sem editor agora; só ordenar e dar IDs autogerados às perguntas fixas | 09/12/2026 | Agora | ✅ Registrada |
| D-10 | Cada resposta guarda o **ID legível legado e o `uid` juntos**; o resolver aceita qualquer um na leitura (Q-01) | 09/12/2026 | Agora | ✅ Registrada |
| D-11 | `uid` = GUID gerado uma vez e congelado no catálogo (teste *golden*) (Q-02) | 09/12/2026 | Agora | ✅ Registrada |
| D-12 | As **6** perguntas elegíveis vão para o perfil, incluindo `item_bondage_materials` e `item_impact_tools` (Q-03) | 09/12/2026 | Agora | ✅ Registrada |
| D-13 | Classic, full e quick-fill: pré-preenchida vira revisada **ao aparecer na tela**; stepper: no **"Próximo"** (Q-04) | 09/12/2026 | Agora | ✅ Registrada |
| D-14 | Mudar o perfil não afeta checklist em andamento (pré-preenchimento é cópia no início) (Q-05) | 09/12/2026 | Agora | ✅ Registrada |
| D-15 | Conversão ao abrir (GET com CAS, sem incrementar `Version`, atrás de flag) **e** job em lote para todos os legados (Q-06) | 09/12/2026 | Agora | ✅ Registrada |
| D-16 | Modo local/visitante sem pré-preenchimento (Q-07) | 09/12/2026 | Agora | ✅ Registrada |
| D-17 | Corrigir `other` × `__other__` nesta rodada, aceitando os dois na leitura (Q-08) | 09/12/2026 | Agora | ✅ Registrada |
| D-18 | Catálogo `1.1.0`; `1.0.0` aceito e convertido (Q-09) | 09/12/2026 | Agora | ✅ Registrada |
| D-19 | Manter as duas cópias do catálogo (FE e BE); ampliar o teste de paridade (Q-10) | 09/12/2026 | Agora | ✅ Registrada |
| D-20 | Rascunho JSON exportado com ID legível e `uid` juntos; importação aceita antigo e novo (Q-11) | 09/12/2026 | Agora | ✅ Registrada |
| D-21 | Remover `origin` e `reviewStatus` do JSON do link público (Q-12) | 09/12/2026 | Agora | ✅ Registrada |

## Perguntas Q-01 a Q-12 — decididas em 09/12/2026

| ID | Pergunta | Decisão (09/12/2026) | Nova decisão | Status |
|---|---|---|---|---|
| Q-01 | Chave das respostas: `uid` ou ID legível? | **Os dois juntos**, equivalentes; o resolver aceita qualquer um na leitura | D-10 | ✅ Decidida |
| Q-02 | Formato do `uid`: GUID congelado ou UUIDv5 derivado? | **GUID gerado uma vez e congelado** (compatibilidade pelo ID legado ao lado) | D-11 | ✅ Decidida |
| Q-03 | Quais perguntas vão para o perfil? | **As 6**, incluindo materiais e ferramentas | D-12 | ✅ Decidida |
| Q-04 | Revisão nos modos sem "Próximo" (classic, full, quick-fill)? | **Ao aparecer na tela**; no stepper, no "Próximo" | D-13 | ✅ Decidida |
| Q-05 | Mudar o perfil afeta checklist em andamento? | **Não** (cópia no início) | D-14 | ✅ Decidida |
| Q-06 | Gravar no GET (conversão ao carregar) com CAS? | **Sim**, ao abrir, com CAS, sem incrementar `Version`, atrás de flag, **e** job em lote | D-15 | ✅ Decidida |
| Q-07 | Modo local (sem conta) sem pré-preenchimento? | **Sem** pré-preenchimento | D-16 | ✅ Decidida |
| Q-08 | Corrigir `other` × `__other__` junto? | **Sim**, nesta rodada, aceitando os dois na leitura | D-17 | ✅ Decidida |
| Q-09 | Catálogo `1.1.0` com `1.0.0` aceito? | **Sim** | D-18 | ✅ Decidida |
| Q-10 | Fonte única do catálogo (FE/BE)? | **Duas cópias** + paridade ampliada | D-19 | ✅ Decidida |
| Q-11 | Rascunho JSON exportado com `uid`? | **Sim**, com os dois IDs juntos; importação aceita antigo e novo | D-20 | ✅ Decidida |
| Q-12 | Remover `origin`/`reviewStatus` do link público? | **Sim** | D-21 | ✅ Decidida |

## Onda CD-W0 — Decisões

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-01 | [x] | Responder Q-01, Q-02, Q-03 e Q-09 (bloqueiam a W1) | Levantamento §6 | ✅ | Respondidas em 09/12/2026 (D-10, D-11, D-12, D-18) |
| CD-02 | [x] | Responder Q-04 a Q-08 e Q-10 a Q-12 (bloqueiam W3/W4) | Levantamento §6 | ✅ | Respondidas em 09/12/2026 (D-13 a D-17, D-19 a D-21) |
| CD-03 | [ ] | Atualizar `docs/Features/ProtecaoDadosPerfilChecklistLogin/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` (o código já está após a Onda 11; documento mostra as ondas como pendentes) | Levantamento §3.6 | ⬜ | |

## Onda CD-W1 — Catálogo, `uid`, `order` e ordenação

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-10 | [ ] | Script de manutenção que gera os `uid` (GUID) **uma vez** e grava no catálogo; congelar o par `id ↔ uid` em teste *golden* | BE §2.1, D-11 | ⬜ | |
| CD-11 | [ ] | Catálogo `1.1.0` (D-18) com `uid`, `order` na pergunta, `origin`, `profileEligible` (**as 6**, D-12), `supersedes` (BE e FE idênticos: duas cópias, D-19) | BE §2.1 | ⬜ | |
| CD-12 | [ ] | `ChecklistSchemaDefinition`/`IChecklistSchemaCatalog` ampliados; `EmbeddedChecklistSchemaCatalog` aceita `1.0.0` (convertido) e `1.1.0` | BE §2.2, D-18 | ⬜ | |
| CD-13 | [ ] | `ChecklistSchemaParityTests` ampliado (uid, order, opções, `profileEligible`, prefixo `custom_question_`) | BE §10, D-19 | ⬜ | |
| CD-14 | [ ] | Modelos TS: `uid`, `order` da pergunta, `origin`, `profileEligible` | FE §2.1 | ⬜ | |
| CD-15 | [ ] | `StaticJsonSchemaRepository`: normalizar e ordenar grupos, itens e opções; validar duplicidade | FE §2.3 | ⬜ | |
| CD-16 | [ ] | Remover ordenações isoladas e usar o schema ordenado em stepper, trilho, classic, full, quick-fill, exportações e página compartilhada | FE §4 | ⬜ | |
| CD-17 | [ ] | Persistir `activeGroupUid` (índice só como *fallback*) | FE §3 | ⬜ | |
| CD-18 | [ ] | `schema-integrity.spec.ts` e specs do repositório atualizados | FE §8 | ⬜ | |
| CD-19 | [ ] | `AnswerKeyResolver` (FE) e `ChecklistAnswerKeyResolver` (BE): aceitam ID legível **e** `uid`; `normalizePair` completa/corrige o par | FE §2.4 / BE §4, D-10 | ⬜ | |

## Onda CD-W2 — Novo formato de `AnswersJson` (leitura v1 e v2)

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-20 | [ ] | `ChecklistAnswersDocument` (parse v1/v2, `ToJson` v2 com o par `id` + `uid`, `ToLegacyView`, `ToPublicView`) | BE §3.1, §4, D-10, D-21 | ⬜ | |
| CD-21 | [ ] | `ChecklistAnswersFormatMigrator` v1 → v2: **mantém** a chave legível e **acrescenta** `id`, `uid`, `selectedOptionUid(s)` e `origin = base`; idempotente | BE §4, D-10 | ⬜ | |
| CD-22 | [ ] | `ChecklistCompletionValidator`/`Service` usando o documento; regra `prefilled` = não respondida | BE §3.2 | ⬜ | |
| CD-23 | [ ] | `UpsertUserKinkChecklistRequestValidator`: regras v2 (`formatVersion`, `origin`, `reviewStatus`, opções) | BE §7 | ⬜ | |
| CD-24 | [ ] | Corrigir `OtherOptionValue` nesta rodada, aceitando `other` e `__other__` na leitura | BE §3.2, D-17 | ⬜ | |
| CD-25 | [ ] | FE: `ItemResponseValue` com `id`/`uid`, `selectedOptionUid(s)`, `origin`/`reviewStatus`; `normalizeResponse` preserva os campos; `parseAnswersJson` aceita v1 e v2 e resolve pelos dois IDs | FE §2.2, §3, D-10 | ⬜ | |
| CD-26 | [ ] | Testes: documento, migrador (corpus legado), completude v1 × v2 | BE §10 | ⬜ | |

## Onda CD-W3 — Gravação v2, conversão ao carregar e compatibilidade

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-30 | [ ] | `UpsertCurrentAsync` grava sempre v2 (aceita corpo v1 de cliente antigo) | BE §5.2 | ⬜ | |
| CD-31 | [ ] | `GetCurrentAsync` (ao abrir) converte e persiste com *compare-and-swap* (flag `ChecklistFormat:PersistOnRead`), sem alterar `Version`; invalida cache de link | BE §5.1, D-15 | ⬜ | |
| CD-32 | [ ] | Cabeçalho `X-KCM-Answers-Format` e `ToLegacyView` para clientes antigos | BE §5.3 | ⬜ | |
| CD-33 | [ ] | Link público sem `origin`/`reviewStatus` | BE §5.4, D-21 | ⬜ | |
| CD-34 | [ ] | FE: enviar o cabeçalho; montar `{ formatVersion: 2, answers }` no autosave; autosave local lê v1 e regrava v2 | FE §7 | ⬜ | |
| CD-35 | [ ] | Ensaiar o rollback por conversão reversa em homologação antes de ligar `PersistOnRead` em produção | BE §6.4 | ⬜ | |
| CD-36 | [ ] | Testes de serviço e integração (v1 antigo → leitura → v2 → completar → compartilhar) | BE §10 | ⬜ | |
| CD-37 | [ ] | Rascunho JSON exportado (`ChecklistDraft`) com ID legível e `uid` juntos; importação aceita antigo e novo | FE §7, D-20 | ⬜ | |

## Onda CD-W4 — Perfil, pré-preenchimento e revisão em "Próximo"

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-40 | [ ] | `UserKinkProfileMetadata.ChecklistDefaults` (dentro de `MetadataProtected`; sem coluna nova), com o par `id` + `uid` (D-10), para as **6** perguntas (D-12) | BE §6.1 | ⬜ | |
| CD-41 | [ ] | DTOs, validador e mensagens localizadas do perfil (elegibilidade, opções, `maxLength`) | BE §6.2 | ⬜ | |
| CD-42 | [ ] | Garantir que snapshot público, exportação do perfil e logs **não** contêm os defaults | BE §6.2 / FE §6.3 | ⬜ | |
| CD-43 | [ ] | `ChecklistProfilePrefillService` e `StartNewAsync` com respostas `prefilled` | BE §6.3 | ⬜ | |
| CD-44 | [ ] | FE: seção/painel "Respostas padrão do checklist" no perfil (ordem do catálogo, só as **6** elegíveis, D-12) | FE §6 | ⬜ | |
| CD-45 | [ ] | FE: marca visual discreta de "pré-preenchida" em `dynamic-question-item` (i18n pt-BR/en-US/es-ES) | FE §5.2 | ⬜ | |
| CD-46 | [ ] | FE: portão do "Próximo" aceita pré-preenchidas; "Próximo" marca revisadas as do passo atual; trilho exige revisão dos anteriores; sem botão extra | FE §5.3 | ⬜ | |
| CD-47 | [ ] | FE: progresso e conclusão contam só respondidas/revisadas | FE §3 | ⬜ | |
| CD-48 | [ ] | FE: diretiva `appReviewOnVisible` em classic, full e quick-fill: pré-preenchida vira revisada **ao aparecer na tela** (`IntersectionObserver`, limiar mínimo, aba visível, grupo recolhido não conta) | FE §5.4, D-13 | ⬜ | |
| CD-54 | [ ] | Garantir que mudar o perfil depois não altera checklist em andamento (cópia no início) e que o modo local/visitante não pré-preenche | BE §6.3 / FE §5.1, D-14, D-16 | ⬜ | |
| CD-49 | [ ] | Testes de perfil, stepper e pergunta; revisão do layout mobile da nova seção | FE §8 | ⬜ | |

## Onda CD-W5 — Endurecimento e limpeza

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| CD-50 | [ ] | `ChecklistAnswersFormatBackfillJob` **em lote** (obrigatório, D-15): converte todos os legados, com `DryRun`, retomada e verificação; contagem final de v1 = 0 | BE §5.1 | ⬜ | |
| CD-51 | [ ] | Medir requisições sem o cabeçalho (clientes v1); quando zeradas, tornar v2 o padrão | BE §5.3 | ⬜ | |
| CD-52 | [ ] | Remover `ToLegacyView`/`AcceptLegacyWrites` após o período de compatibilidade (decisão futura) | BE §11 | ⬜ | |
| CD-53 | [ ] | Revisar logs: nenhuma resposta nem `uid` de pergunta sensível registrados | BE §10 | ⬜ | |

## Futuro — fora de escopo desta entrega (editor)

| ID | Item | Decisão | Status |
|---|---|---|---|
| CD-F01 | Tabela do registro base versionado e clonagem por usuário | D-01 | ⬜ (futuro) |
| CD-F02 | IDs `custom_question_one`, `custom_question_two`… | D-03 | ⬜ (futuro) |
| CD-F03 | `origin = custom` aceito pelo validador | D-04 | ⬜ (futuro) |
| CD-F04 | Telas de edição, reordenação por arrastar e criação de perguntas | D-01, D-02 | ⬜ (futuro) |
| CD-F05 | Idiomas por checklist personalizado | `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` | ⬜ (futuro) |
