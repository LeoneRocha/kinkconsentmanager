# Checklist de Implementação e Progresso — Revisão e Completude do Checklist

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist`  
**Referências:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) · [MATRIZ_COBERTURA.md](./MATRIZ_COBERTURA.md)  
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado  
**Atualizado em:** 23/12/2026 (`versionType` uma vez por arquivo de catálogo: Mínima = `checklist-v1.json`, Completa = `checklist-v1-complete.json`; consolidação das três fontes com o catálogo atual em `consolidada/`; enum único `versionType` com `Minimal`/`Complete`/`UserCustom`/`TemplateCustom`; etapa final do painel "Checklists"; levantamento, fontes, traduções, matriz, lista de perguntas faltantes e decisões do PO sobre ⛔/⚠️)

**Regras de execução:**
- Marcar 🟨 ao começar cada bloco e ✅ ao terminar, com data em `Obs.`.
- Não violar as regras de `PROJECT_GUIDELINES.md`: enums base 0 e Regra do 0, `R-GOV-SCHEMA`, padrão 4+1 com `OnPush`, i18n em `pt-BR`/`en-US`/`es-ES` (`check:i18n`), `R-GOV-ACCOUNT-DELETION` e `R-GOV-GIT`.

> **Estado (23/12/2026):** Etapa 1 concluída e commitada pelo PO. Decisões do PO: `PUT` de app antigo **mescla** respostas (RC-61, antes da Etapa 3); análise de duplicidade **aplicada** (135 novas, Completa com 186). Etapa 2 concluída (stage parcial feito). Etapa 3: RC-60 + RC-61 concluídos (stage parcial feito). RC-25 (Q6) decidida. RC-26 aprovado. RC-26 e RC-62 concluídos (stage parcial). Etapa 3 concluída (Completa criada; no app ainda não preenchível até RC-35; stage parcial feito). RC-31 decidida; plano da Etapa 4 aprovado (blocos B1–B7 no plano). B1–B4 concluídos (Completa preenchível; subida, início e import com confirmação; stage parcial feito). B5 concluído (RC-33/RC-34). B6 concluído e validado (dotnet 1014+151, Jest 1806). RC-40 concluído (23/12/2026). B7 concluído; Etapa 4 fechada. RC-41 concluído (lote 2 na Completa: 14 grupos, 186 perguntas, 8 elegíveis ao perfil). RC-42 e RC-43 concluídos (catálogo Completo pronto e testado de ponta a ponta; Jest 1833, dotnet 1018 + 151). RC-W5 concluída. Etapa 6 concluída (ux e qa visitante aprovados). Etapa 7 concluída (RC-44 a RC-47). Feature concluída em 23/12/2026; pasta movida para docs/Features/done/.

---

## 1. Dependências

```mermaid
flowchart LR
    W0["RC-W0: Levantamento, fontes, traduções, matriz e consolidação"] --> W1["RC-W1: Versão Mínima (enum + contrato)"]
    W0 --> W2["RC-W2: Revisão das 51 perguntas"]
    W1 --> W3["RC-W3: Conteúdo Completa, lote 1"]
    W2 --> W3
    W3 --> W4["RC-W4: Versão no preenchimento, exportação e link"]
    W4 --> W5["RC-W5: Conteúdo Completa, lote 2"]
    W5 --> W6["RC-W6: Painel Checklists (Mínima/Completa)"]
    W6 --> W7["RC-W7: QA e documentação viva"]
```

## 2. Visão geral das ondas

| Onda | Tema | Depende de | Itens | % | Status |
|---|---|---|---|---|---|
| RC-W0 | Levantamento, extração, traduções, matriz e consolidação | — | 12/12 | 100 | ✅ |
| RC-W1 | Versão Mínima: enum `ChecklistVersionType` e campo único `versionType` (na raiz do catálogo e no checklist; salvos = `Minimal`) | W0 | 12/12 | 100 | ✅ |
| RC-W2 | Revisão das 51 perguntas atuais | W0 | 5/5 | 100 | ✅ |
| RC-W3 | Conteúdo da Completa, lote 1 (37 práticas comuns, arquivo novo `checklist-v1-complete.json`) | W1, W2 | 10/10 | 100 | ✅ |
| RC-W4 | Versão no preenchimento, exportação e link; serviço de subida | W3 | 7/7 | 100 | ✅ |
| RC-W5 | Conteúdo da Completa, lote 2 (98 nichos, no arquivo da Completa) | W4 | 5/5 | 100 | ✅ |
| RC-W6 | **Etapa final:** painel "Checklists" com um cartão por edição (Mínimo e Completo) ([detalhe](./ETAPA_FINAL_PAINEL_CHECKLISTS.md)) | W4, W5 | 9/9 | 100 | ✅ |
| RC-W7 | QA e documentação viva | W6 | 4/4 | 100 | ✅ |
| **Total** | — | — | **64/64** | **100** | **✅** |

---

## 3. RC-W0 — Levantamento e análise

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-01 | [x] | Extração do KinkList (Goctionni) v1.0.2 no original (`fontes/FONTE_KINKLIST_GOCTIONNI_EN.md`, 115 itens) | ✅ | 20/12/2026, gerado por script do `<textarea id="Kinks">` |
| RC-02 | [x] | Extração do KinkSheet no original (`fontes/FONTE_KINKSHEET_EN.md`, 147 itens) | ✅ | 20/12/2026 |
| RC-03 | [x] | Extração do KinkList BR no original, listas simples e completa (`fontes/FONTE_KINKLIST_BR_PT.md`, 117 + 331 itens) | ✅ | 20/12/2026, de `Listas/*.md` |
| RC-04 | [x] | Traduções (`traducoes/`, 3 arquivos) com 100% dos IDs de fonte | ✅ | 20/12/2026, conferido por script; itens ⛔ não traduzidos |
| RC-05 | [x] | Matriz de cobertura (`MATRIZ_COBERTURA.md`): 593 IDs com destino | ✅ | 20/12/2026, 140 Completa (37 comuns + 103 nichos), 15 ⚠️, 10 ⛔ |
| RC-06 | [x] | Levantamento funcional e técnico (`RC-D01..16`, `RN-01..07`, Q1–Q6) | ✅ | 20/12/2026 |
| RC-07 | [x] | Plano de implementação por etapa | ✅ | 20/12/2026 |
| RC-48 | [x] | Lista das 140 perguntas faltantes com rótulo, tooltip e opções em 3 culturas (`PERGUNTAS_FALTANTES.md`) | ✅ | 20/12/2026, conferida por script contra a matriz |
| RC-49 | [x] | Registro dos 10 itens excluídos com termos originais (`ITENS_EXCLUIDOS.md`) | ✅ | 20/12/2026, decisão do PO |
| RC-57 | [x] | Catálogo consolidado em formato de implementação: 51 atuais + 140 novas, IDs, valores de enum, rótulo/tooltip/opções em 3 culturas e IDs das fontes (`consolidada/CATALOGO_CONSOLIDADO.md`) | ✅ | 20/12/2026, gerado por script |
| RC-58 | [x] | Rastreabilidade dos 710 itens das fontes (`consolidada/RASTREABILIDADE_FONTES.md`): 0 sem destino, só os 10 ⛔ fora | ✅ | 20/12/2026; achou `KS-12.07` e `KLBR-C-06.21` sem destino, incluídos em `item_public_discreet_play` (⚠️ aprovado) |
| RC-59 | [x] | Análise de duplicidade atuais × novas (`consolidada/ANALISE_DUPLICIDADE.md`): 0 duplicação exata, 5 fusões e 16 ajustes de texto propostos | ✅ | 20/12/2026; aplicar só após decisão do PO |

## 4. RC-W1 — Versão Mínima

> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. O campo aparece uma vez na raiz do arquivo e uma vez no checklist respondido, nunca repetido por pergunta.

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| RC-08 | [x] | Enum `ChecklistVersionType` (`Minimal` 0, `Complete` 1, `UserCustom` 2, `TemplateCustom` 3) em C# e TS, com teste de paridade | Plano 1.1.1, 1.2.1 | ✅ 20/12/2026 | Completo: enum C# + paridade FE x BE |
| RC-09 | [x] | `UserKinkCheclist.VersionType` + configuração EF + migration `AddChecklistVersionType` (`DEFAULT 0`) | 1.1.2–3 | ✅ 20/12/2026 | Migration `AddChecklistVersionType` (smallint NOT NULL DEFAULT 0) |
| RC-10 | [x] | DTOs, Mapperly e regras de `start-new`/`PUT` (ausente preserva; descida e valor inválido recusados) | 1.1.4–5 | ✅ 20/12/2026 | `versionType` numérico no JSON; PUT segue substituindo respostas (RC-12 com o PO) |
| RC-11 | [x] | Chaves `Validation.Checklist.VersionType.*` nos 3 `.resx` (invariante = en-US, pt-BR, es-ES) | 1.1.5 | ✅ 20/12/2026 | Chaves `.Invalid` e `.Downgrade` nos 3 `.resx` |
| RC-12 | [x] | Verificar se o `PUT` mescla ou substitui respostas e registrar aqui | 1.1.5 | ✅ | 20/12/2026: **substitui** (`UserKinkChecklistService.cs:306`, `ProtectAnswers` grava o JSON inteiro). Sem efeito na Etapa 1 (tudo Mínimo). PO decidiu em 22/12/2026: **mesclar** (ver RC-61) |
| RC-13 | [x] | `ChecklistSchemaCatalog` e conclusão por versão | 1.1.6 | ✅ 20/12/2026 | Registro versão → catálogo; só Minimal registrada |
| RC-14 | [x] | `SharedChecklistCacheEntry.VersionType` com leitura de entrada antiga | 1.1.7 | ✅ 20/12/2026 | Entrada antiga sem o campo = Minimal |
| RC-15 | [x] | Catálogo `3.1` com `versionType: 0` **na raiz** de `checklist-v1.json` (nenhuma pergunta com o campo); `catalog:uids` propaga e `--check` compara; golden inalterado | 1.2.2 | ✅ 20/12/2026 | Catálogo 3.1, versionType 0 na raiz; golden inalterado. |
| RC-16 | [x] | `versionType` na raiz do modelo de catálogo, adapters e `checklist-version.helper.ts` (registro versão → arquivo) | 1.2.3–4 | ✅ 20/12/2026 | Modelo, adapters, registro versão→arquivo e helper com spec. |
| RC-17 | [x] | `ChecklistDraft.versionType`, estado, autosave local/nuvem, payload, JSON e link | 1.2.5–7 | ✅ 20/12/2026 | Rascunho, estado, autosave local/nuvem, JSON; DTO de nuvem/link tipado (payload e página do link sem mudança). |
| RC-18 | [x] | Testes FE e BE da tabela 1.3 | 1.3 | ✅ 20/12/2026 | Ajustes do revisor com testes: Jest 1576, dotnet 975+151. |
| RC-19 | [x] | Validação do `auxiliar` e revisão do `revisor` | 1.4 | ✅ | Auxiliar 20/12/2026: APROVADO — tsc, prettier, i18n, uids, Jest 1559, build:prod, dotnet 972+151 e subida OK. Ajustes do revisor aplicados. Revisor 20/12/2026: APROVADO COM AJUSTES; ajustes aplicados (FE 1576, BE 975+151 verdes). |

## 5. RC-W2 — Revisão das 51 perguntas

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-20 | [x] | Proposta do `redator` para rótulos e tooltips (3 culturas) | ✅ | 22/12/2026, redator; textos em `ETAPA2_TEXTOS_APROVADOS.md` |
| RC-21 | [x] | Aprovação do PO | ✅ | 22/12/2026, "aprovar tudo" + decisões da seção 5 |
| RC-22 | [x] | Opções novas em perguntas de escolha (matriz §7), UIDs pelo `catalog:uids` | ✅ 22/12/2026 | 8 opções novas (prefixos reais opt_ac_, opt_mat_, opt_tool_), 91 UIDs |
| RC-23 | [x] | Tipos de equipamento nos tooltips das perguntas de escala | ✅ 22/12/2026 | Tooltips e rótulos da Etapa 2 nas 3 culturas |
| RC-24 | [x] | Testes (`schema-integrity`, `check:i18n`, `catalog:uids -- --check`) | ✅ 22/12/2026 | schema-integrity, golden FE/BE ajustados para 91. Auxiliar 22/12/2026: APROVADO — validação oficial completa sem falhas (FE e BE) e subida OK. |

## 6. RC-W3 — Conteúdo Completa, lote 1

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-60 | [x] | Pendência da revisão da Etapa 1: restaurar checklist com `versionType` desconhecido hoje vira Mínima em silêncio (`checklist-state.service.ts`). Antes de existir a Completa, preservar o valor e bloquear o `PUT`, para não gerar `Downgrade` 400 | ✅ | revisor 20/12/2026, achado 4. 22/12/2026: `versionType` desconhecido/sem catálogo é preservado no restore (`checklist-state.service.ts`), `isVersionSupported` bloqueia o `PUT` (`checklist-cloud-autosave.service.ts`) e avisa com `cloudVersionUnsupportedWarning` (3 idiomas) |
| RC-61 | [x] | Mescla no `PUT` (decisão do PO, 22/12/2026): `PUT` sem `versionType` em checklist `Complete` mantém as respostas salvas das perguntas fora da Mínima; com `versionType`, substitui. Testes NUnit | ✅ | Antes de registrar a Completa no backend. 22/12/2026: mescla em JSON v3 por `questionUid` (`ChecklistAnswersMerger`), lista da Mínima vem de `IChecklistSchemaCatalog.GetSchema(Minimal, ...)`; 3 testes NUnit Auxiliar 22/12/2026: APROVADO. Ajustes da revisão aplicados 22/12/2026 (salvo ilegível ou não v3 recusado com 400; testes diretos do merger; RC-60: rascunho local só é limpo se subiu, aviso uma vez por sessão) |
| RC-25 | [x] | PO decide Q6 (posição dos grupos novos) | ✅ | 22/12/2026: só na Completa; múltipla escolha primeiro (como hoje), escala em ordem alfabética pt-BR → `order` numérico. Mínima não muda. Tabela no plano, Etapa 3 |
| RC-62 | [x] | `orderLanguage` por grupo no i18n de grupos (3 culturas, Mínima e Completa): ordem = `orderLanguage` do idioma se definido, senão `order`; `UserCustom` só `order`. Aplicar no catálogo do app, no PDF e no XLSX; testes Jest (fallback, `UserCustom`, ordem alfabética por idioma) | ✅ | 22/12/2026: `orderLanguage` nos 9 grupos atuais das 3 culturas; regra num helper puro (`core/utils/group-order.helpers.ts`) usada no estado (tela, recalcula ao trocar de idioma), em `ChecklistFlattenService` e nos workers (PDF, XLSX, CSV) via `texts.groupOrders`. Os 5 grupos novos recebem o número junto com os textos (RC-27/28). Ajustes da revisão aplicados 22/12/2026 (prévia da grade do link compartilhado também ordena por idioma). Jest 239 suítes / 1694 testes verdes. Auxiliar 22/12/2026: APROVADO |
| RC-26 | [x] | Textos finais das 37 perguntas e grupos (revisão do `redator`) | ✅ | 22/12/2026: aprovados pelo PO ([ETAPA3_TEXTOS_APROVADOS.md](./ETAPA3_TEXTOS_APROVADOS.md)); es-ES neutro e com tú; termos explicados. Aplicado em 22/12/2026 em `PERGUNTAS_FALTANTES.md` (23 perguntas e 2 grupos) e no rótulo de `item_nipple_clamps`; consolidação regerada (186 / 135 novas / 0 sem fonte) |
| RC-27 | [x] | `checklist-v1-complete.json` (`versionType: 1` na raiz) com as 51 da Mínima (mesmos UIDs) + lote 1; `--check` compara os dois arquivos | ✅ | 22/12/2026: Mínima 9 grupos / 51 perguntas / 31 opções / 91 UIDs (inalterada); Completa 13 grupos / 88 perguntas / 35 opções / 136 UIDs; golden 136. Entraram 4 grupos novos (`grp_sexual_acts`, `grp_roleplay_scenes`, `grp_body_fluids`, `grp_group_exhibition`); `grp_attraction_fantasy` fica para o lote 2 (lacuna `order` 5). `catalog:uids` trata os dois arquivos; registrada em `CHECKLIST_CATALOG_BY_VERSION` (FE) e `ResourceByVersionType` + `.csproj` (BE). Ajustes da revisão aplicados 22/12/2026: a Completa tem arquivo de catálogo, mas no frontend NÃO é preenchível (`FILLABLE_CHECKLIST_VERSIONS = [Minimal]`, `isFillableVersion`) até o carregamento por edição da Etapa 4 (RC-35); `isVersionSupported` também exige o catálogo carregado da mesma edição; import e restore da Completa seguem recusados/bloqueados; chave de cache do catálogo normalizada (ausente = 0) |
| RC-28 | [x] | Chaves i18n nas 3 culturas | ✅ | 22/12/2026: 37 perguntas (label, tooltip) e 4 opções, mais 4 grupos novos (title, description, `orderLanguage`) em pt-BR, en-US e es-ES; `check:i18n` verde |
| RC-29 | [x] | Testes: checklist Mínimo não mostra nem conta as perguntas Completa | ✅ | 22/12/2026: Jest 240 suítes / 1713 testes (adapter e catálogo por `versionType`, golden e integridade dos dois arquivos); NUnit Core 993 + API 151 (provider, catálogo, completude 88 x 51, start e PUT com `Complete`) |
| RC-63 | [x] | Backend lê, valida e grava respostas pelo catálogo da edição (`versionType`), não pela Mínima fixa | ✅ | Achado do implementador em RC-27. 22/12/2026: `ChecklistAnswersDocument.Parse`/`FromEntries`, `ChecklistAnswerKeyResolver.ForVersion`, `IChecklistSchemaCatalog.TryResolveItem/TryResolveOption` por versão; usados no validador do `PUT`, `UserKinkChecklistService` (PUT, start-new, leitura, link público), completude e job de backfill. Mínima sem mudança. NUnit Core 1002 + API 151 (revisão 22/12/2026: backfill, link público e leitura do dono com Complete). Auxiliar 22/12/2026: APROVADO. Auxiliar final 22/12/2026: APROVADO |
| RC-30 | [x] | Validação e revisão | ✅ | 22/12/2026: auxiliar APROVADO (Jest 1719, dotnet 1002+151, build:prod, `--check` 91/136); revisor REPROVADO → ajustes (Completa não preenchível no app até RC-35, testes NUnit, cache) → reteste APROVADO COM AJUSTES, aplicado. Stage parcial feito |

## 7. RC-W4 — Versão no preenchimento, exportação e link

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-31 | [x] | PO decide Q1 (descer de versão) e Q2 (versão padrão) | ✅ | 22/12/2026: Q1 não descer. Q2 sem padrão único: continuar na Mínima, **migrar** para a Completa (mantém respostas; aviso "não poderá voltar") ou **iniciar na Completa** (aviso "progresso da Mínima será perdido"). Ver levantamento |
| RC-32 | [x] | Modos de preenchimento mostram só as perguntas da versão | ✅ | B1 e B2 implementados 22/12/2026; ajustes da revisão B1/B2 aplicados; B3 (Completa preenchível, recarga do schema por edição, 4 modos cobertos) 22/12/2026 |
| RC-33 | [x] | Progresso por versão nos 4 modos | ✅ | 22/12/2026: B5. Painel e barras usam `answered/total` do schema da edição do state (Mínima não conta a Completa); testes com a fixture Completa no painel |
| RC-34 | [x] | Exportações e link filtrados, com rótulo da versão | ✅ | 22/12/2026: B5. `editionLabel` (i18n `common`, 3 culturas) no payload de textos; aparece na prévia/PNG/impressão (Clássico e Moderno), PDF (Moderno e Classic), XLSX e CSV. JSON já leva `versionType`. Link compartilhado carrega o catálogo de `shared.versionType ?? Minimal` sem `activate` e lê as respostas por `parseForSchema`. Backend já devolvia `VersionType` (cache e banco); teste NUnit adicionado. Ajustes da revisão B5 aplicados. Auxiliar 22/12/2026 (B5): APROVADO |
| RC-35 | [x] | `startNew(versionType)` e `upgradeVersion` no `checklist-session.service` | ✅ | parte 2 (subida, início, import) 22/12/2026. Parte 1 (preenchível) 22/12/2026. Ao concluir o carregamento por edição (`catalog.load` com `versionType`, restore da nuvem e autosave), incluir a Completa em `FILLABLE_CHECKLIST_VERSIONS` (`checklist-version.helper.ts`) e reverter os testes que a recusam. Ajustes da revisão B3 aplicados 22/12/2026. Auxiliar 22/12/2026 (B1–B3): APROVADO. Ajustes da revisão B4 aplicados 22/12/2026. Auxiliar 22/12/2026 (B4): APROVADO |
| RC-36 | [x] | Testes com fixture Completa | ✅ | fixture Completa criada; state, stepper e ida e volta cobertos 22/12/2026 |
| RC-64 | [x] | Perfil: perguntas novas que **não** são de múltipla escolha nem de escala (escolha única) entram no perfil e são importadas no checklist se preenchidas, no mesmo padrão das 6 atuais. Entra `item_safer_sex_barriers`; as de atração (lote 2, múltipla escolha) **não** entram. Na migração Mínima → Completa, o perfil preenche só as novas vazias. `profileEligible: true`, defaults do perfil (FE/BE), validador e prefill | ✅ | Decisão do PO 22/12/2026. Concluído em 22/12/2026 (B6): `item_safer_sex_barriers` com `profileEligible: true` só na Completa (6 na Mínima, 7 na Completa; regra de elegibilidade no `catalog:uids --check`); padrões do perfil validados contra a Completa (`MetadataProtected`, sem mudança de banco); painel do perfil carrega a Completa sem ativar |

## 8. RC-W5 — Conteúdo Completa

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-39 | [x] | PO decide os 15 itens ⚠️ (Q4) | ✅ | 20/12/2026: aprovados; o que vira opção fica para a etapa |
| RC-40 | [x] | Textos finais e i18n | ✅ | 23/12/2026: revisão do redator e decisões do PO em [ETAPA5_TEXTOS_APROVADOS.md](./ETAPA5_TEXTOS_APROVADOS.md) (padrão, segurança e tooltips; rótulos mantidos; `opt_abt_fat` "Corpo curvilíneo"; abandono "sozinho(a) de verdade" com alerta RACK). Textos fechados; i18n entra no RC-41 |
| RC-41 | [x] | Lote 2 inserido em `checklist-v1-complete.json` | ✅ | 23/12/2026: 98 perguntas (94 de escala, 3 de múltipla escolha de atração com `allowOtherOption`/`maxLength` 120 e fora do perfil, 1 de escolha única `item_bondage_duration` com `profileEligible: true`) e o grupo novo `grp_attraction_fantasy` na posição 5 (`order` 5; a lacuna do lote 1 foi preenchida, sem reordenar os demais). Completa: 14 grupos, 186 perguntas, 60 opções, 260 UIDs (golden 260); Mínima inalterada (9/51/31, 91 UIDs). Textos finais de `ETAPA5_TEXTOS_APROVADOS.md` aplicados em `questions/{lang}.json` (98 itens e 25 opções) e `groups/{lang}.json` (grupo novo com `orderLanguage` pt-BR 5, en-US 11, es-ES 5). Elegíveis ao perfil: 8 na Completa (`PROFILE_ELIGIBLE_BY_CATALOG`, paridade FE/BE, testes). Jest 1810 e dotnet 1014 + 151 verdes |
| RC-42 | [x] | Catálogo Completo pronto para a Etapa 6 (sem exibição na tela) | ✅ | 23/12/2026: só testes novos, nenhuma quebra encontrada e nenhum código de produção mudou. FE (`checklist-catalog-complete.spec.ts`): load/activate da Completa pelo `ChecklistCatalogService` (14 grupos, 186 perguntas, 60 opções, `keyIndex` cobrindo tudo), `AnswerKeyResolver` resolvendo as 186 perguntas e 60 opções por UID e ID legado, ida e volta do payload v3 com as 186 respostas (inclui "outro" com texto e `item_bondage_duration`), chaves de i18n (rótulo, dica, título, descrição, opção) sem falta nos 3 idiomas e `orderLanguage` único de 1 a 14. BE (`ChecklistCompleteCatalogReadinessTests`, 4 testes): `ForVersion(Complete)` resolve as 186 perguntas e 60 opções por UID e ID legado (a Mínima não enxerga o `item_bondage_duration`); o validador do `PUT` (v2, `versionType` 1) aceita as 186 respostas (com "outro" na múltipla escolha e a escolha única de duração) e recusa "outro" na escolha única (assertando a chave `ChecklistOtherNotAllowed`). Exposição: guarda por varredura de fontes garante que `features/dashboard` e `checklist-start-page` não citam a Completa; `startNew`/dashboard usam `Minimal` e só o painel de padrões do perfil carrega o catálogo Completo (pré-existente, só leitura). Decisões (PO autorizou o recomendado): escolha única com "outro" fica rejeitada (comportamento já existente do validador); a máx. de 120 caracteres do "outro" segue sem aplicação no `PUT` (pendência E.8 já registrada, fora do escopo) |
| RC-43 | [x] | Teste de render e exportação com o catálogo inteiro | ✅ | 23/12/2026: fixture `core/testing/complete-catalog.fixtures.ts` (schema real, textos reais dos bundles, `groupOrders` do `orderLanguage`, 186 respostas). Specs: `full-grid-preview-complete.spec.ts` (modern e classic × 3 idiomas, 14 grupos e 186 perguntas na ordem do `orderLanguage`; ordem diferente em pt-BR e en-US; sem respostas), `full-view-container-complete.spec.ts` (grade de preenchimento, 3 idiomas, 186 `app-dynamic-question-item`) e `complete-catalog-export.spec.ts` (achatamento nos 3 idiomas; CSV, XLSX modern/classic, PDF modern/classic e rascunho JSON v3 sem perder nenhum rótulo/resposta, ida e volta do JSON). Medições (jsdom local, só informativas, orçamento de 15 s (preview), 20 s (preenchimento) e 20 s (exportação, soma dos formatos), com timeout do Jest explícito de 30 s/40 s/40 s para o orçamento disparar antes do corte padrão de 5 s; as medições não são mais impressas no log): preview 186 perguntas 90–480 ms por render (modern ~190–480 ms, classic ~90–140 ms); preenchimento 0,9–1,2 s; exportação (ms): achatamento 1, CSV 1, XLSX modern 6 e classic 4, PDF (definição) 1 e 1, JSON 4. PNG não coberto (depende de canvas, sem teste existente com catálogo grande) e a geração binária do PDF fica no worker/pdfmake (só a definição é testada). Backend: não há teste de desempenho de exportação ou link compartilhado (`ApiPerformanceIntegrationTests` cobre só rate limit), então nada a estender; a Completa já é coberta nos testes de catálogo, completude e validador |

## 9. RC-W6 — Etapa final: painel "Checklists"

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-50 | [x] | Especificação da etapa (`ETAPA_FINAL_PAINEL_CHECKLISTS.md`) | ✅ | 20/12/2026, pedido do PO |
| RC-51 | [x] | "Ferramentas" → "Checklists" (textos nas 3 culturas) | ✅ | 23/12/2026: `dashboardSectionTitle`/`dashboardSubtitle` nas 3 culturas; chaves do cartão antigo (título, descrição, "Disponível", "Abrir") removidas. Textos de ajuda e landing não falam em "ferramentas" (sem mudança) Correção 23/12/2026: "Ferramentas" trocado também em `frontend/README.md` e `docs/README.md`. |
| RC-52 | [x] | Componente `checklist-edition-card` (4+1, `OnPush`), um cartão por edição | ✅ | 23/12/2026: `features/dashboard/components/checklist-edition-card/` com um `input` (modelo já traduzido) e um `output` com a ação. Contagem por edição feita no painel pelo `catalog.load` (sem `totalItemsCountFor` no state) Correção 23/12/2026 (ux): principal primeiro; só "Continuar" preenchido; botões empilhados até 1024 px; token `--kcm-accent-emphasis` só no tema claro vermelho; progresso por extenso para leitor de tela; aviso de falha de carga e de recomeço na Mínima. Pendências não feitas (decisão): min-height global do `confirm-dialog` e spinner. |
| RC-53 | [x] | `checklistVersions.offered` em `ui-behavior.json` (padrão `[0, 1]`) | ✅ | 23/12/2026: `offered` `[0, 1]` no JSON, schema, tipo e `validateUiBehaviorConfig` (chamado no prebuild); sem override por variável de ambiente |
| RC-54 | [x] | Cartões sem `role="link"`; ações como `<button>` | ✅ | 23/12/2026: cartão é `<article aria-labelledby>`; ações são `<button>` com `aria-label` e edição |
| RC-55 | [x] | "Passar para a Completa" com confirmação e erro; "Iniciar novo na Mínima" com confirmação de substituição | ✅ | 23/12/2026: botão "Continuar e migrar" (decisão do PO); após migrar fica no painel (ETAPA_FINAL §3.1). Textos `dashboardChecklistUpgrade*` usados por `upgradeVersion`, com o aviso "não será possível voltar" somado à mensagem; chaves antigas `checklistUpgrade{ConfirmMessage,DoneNewCount,Error}` removidas. A confirmação de "Iniciar novo" em outra edição junta o aviso de substituição ao aviso de perda Correção 23/12/2026 (ux/revisor, decisões recomendadas autorizadas pelo PO): após migrar abre `/checklist` (substitui o "fica no painel"); chaves do serviço movidas para `common` (`checklistUpgrade*`, `checklistEdition*`); mensagem sem plural; uma só mensagem na troca de edição; na outra edição o botão é sempre "Iniciar novo na …"; botões não desabilitam durante a ação (foco volta); `announce` do painel removido. |
| RC-56 | [x] | "Começar"/"Iniciar novo" na edição do cartão; selo "Em uso" e progresso pela edição | ✅ | 23/12/2026: ações esperam a restauração; troca de edição por "Começar" é recusada se a restauração on-line falhou. "Iniciar novo" da escolha de modo passou a manter a edição em uso (antes fixava a Mínima). O guarda de RC-42 deixou de varrer o painel (coberto pelo spec do painel, `offered = [0]`). Com `offered = [0]` e checklist Completo, o painel só oferece "Iniciar novo na Mínima" Correção 23/12/2026: confirmação sempre que houver conteúdo além do pré-preenchimento; `startNew` só apaga o local após o sucesso, roda em `runExclusive`, mantém a edição pedida e é recusado com sincronização em erro; telemetria `checklist_started_new` com `versionType`, sem `previousAnsweredCount`. Re-revisão 23/12/2026 (B3): `checklistEditionMinimal/Complete` voltaram ao rótulo completo (prévia, exportações e link); frases usam `checklistEditionShort*`; recusa por sincronização em erro tem aviso próprio (`checklistStartNewSyncError`) no painel e na escolha de modo. |
| RC-37 | [x] | `ux` (se aprovado) | ✅ | 23/12/2026: aprovado pelo PO; 7 ajustes importantes e sugestões aplicados na rodada de correção (foco, ordem dos botões, textos, confirmação por conteúdo, contraste). Pendências: `min-height` global do confirm-dialog (40 px no celular) e spinner nas ações |
| RC-38 | [x] | `qa` E2E desktop, Android e iPhone/PWA | ✅ | 23/12/2026: APROVADO como visitante (Chromium 1280, 360x800, 390x844): começar, migrar (15/51 → 15/186), cancelar com foco, iniciar novo nas duas edições, exportações com "Edição Completa", en-US/es-ES, sem rolagem horizontal. Não testado: fluxo logado (sem credencial), PWA standalone real e Safari; link compartilhado só com resposta simulada. Ficam para o RC-44 |

## 10. RC-W7 — QA e documentação

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-44 | [x] | `qa` E2E com Mínima e Completa; `UserCustom`/`TemplateCustom` recusados no checklist base | ✅ | 23/12/2026: APROVADO logado (conta de seed comum): autosave on-line, migração com PUT `versionType` 1 persistindo após reload e novo login, erro simulado na subida e no start-new sem perda, link real "Edição Completa" com 14 grupos e 404 após revogar, `versionType` 2/3 → 400 `VersionType.Invalid`, descida → 400 `Downgrade`, PUT sem `versionType` mescla mantendo as 186. Não testado: prefill (conta sem perfil), 409, v1 antigo. Achados baixos: descida com corpo da Completa dá `UnknownQuestion` antes de `Downgrade`; sessão cai no reload em dev local (cookie `SameSite=Strict` com FE http e API https) |
| RC-45 | [x] | `README.md`, `ARCHITECTURE.md`, `PROJECT_GUIDELINES.md`, `README-TECNICO.md` | ✅ | 23/12/2026: documentação viva atualizada (painel "Checklists", edições, `ChecklistVersionType`, `checklistVersions.offered`) e `CHANGELOG.md` com a Etapa 6 e o fechamento |
| RC-46 | [x] | Baselines de testes atualizados | ✅ | 23/12/2026: Core 1018 e API 151; Jest 247 suítes / 1881 testes; cobertura statements 91,69%, branches 78,32%, functions 92,19%, lines 91,53%; i18n 882 chaves; Mínima 91 UIDs, Completa 260 (14/186/60) |
| RC-47 | [x] | Pasta movida para `docs/Features/done/` | ✅ | 23/12/2026: movida e links corrigidos. Pendências conhecidas, que não bloqueiam: ver abaixo |

**Pendências conhecidas no fechamento (23/12/2026), sem bloqueio:**

- Spinner nas ações.
- Cookie `SameSite=Strict` no dev local com frontend em http e API em https (a sessão cai no reload).
- ✅ PNG com o catálogo inteiro: aprovado em 24/12/2026 (186 perguntas, 14 grupos, Moderno e Clássico). Não verificado: o Moderno tem cerca de 31 milhões de pixels, e alguns iPhones podem limitar o canvas a menos que isso.
- ⬜ Prefill logado ainda não testado: a conta de teste não tem perfil, e a API não permite removê-lo depois do teste.
- Aplicar a migration `AddChecklistVersionType` com `dotnet ef database update` pela Direct Connection (5432).

**Resolvidas depois do fechamento (23/12/2026):**

- E.8: o `PUT` recusa texto de "outro" acima do `maxLength` da pergunta com `Validation.Checklist.OtherTextTooLong`; a visão completa passou a limitar o campo (o preenchimento rápido já limitava). O start-new não recebe respostas. Textos longos já gravados: decisão do PO, "encurtar ao carregar somente das respostas"; o rascunho local, a restauração da nuvem e a importação JSON cortam o `otherText` no `maxLength` da pergunta (padrão 120), sem aviso. Os padrões do perfil não mudam e a API segue recusando acima do limite.
- Descida com corpo da Completa agora responde `Validation.Checklist.VersionType.Downgrade` (checada antes da validação das perguntas).
- `min-height` dos botões do confirm-dialog passou de 40 px para 44 px (`v.$min-touch-target`).
