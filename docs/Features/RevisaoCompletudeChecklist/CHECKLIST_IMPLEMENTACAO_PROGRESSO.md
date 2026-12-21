# Checklist de Implementação e Progresso — Revisão e Completude do Checklist

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist`  
**Referências:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) · [MATRIZ_COBERTURA.md](./MATRIZ_COBERTURA.md)  
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado  
**Atualizado em:** 20/12/2026 (`versionType` uma vez por arquivo de catálogo: Mínima = `checklist-v1.json`, Completa = `checklist-v1-complete.json`; consolidação das três fontes com o catálogo atual em `consolidada/`; enum único `versionType` com `Minimal`/`Complete`/`UserCustom`/`TemplateCustom`; etapa final do painel "Checklists"; levantamento, fontes, traduções, matriz, lista de perguntas faltantes e decisões do PO sobre ⛔/⚠️)

**Regras de execução:**
- Marcar 🟨 ao começar cada bloco e ✅ ao terminar, com data em `Obs.`.
- Não violar as regras de `PROJECT_GUIDELINES.md`: enums base 0 e Regra do 0, `R-GOV-SCHEMA`, padrão 4+1 com `OnPush`, i18n em `pt-BR`/`en-US`/`es-ES` (`check:i18n`), `R-GOV-ACCOUNT-DELETION` e `R-GOV-GIT`.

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
| RC-W1 | Versão Mínima: enum `ChecklistVersionType` e campo único `versionType` (na raiz do catálogo e no checklist; salvos = `Minimal`) | W0 | 0/12 | 0 | 🟨 |
| RC-W2 | Revisão das 51 perguntas atuais | W0 | 0/5 | 0 | ⬜ |
| RC-W3 | Conteúdo da Completa, lote 1 (37 práticas comuns, arquivo novo `checklist-v1-complete.json`) | W1, W2 | 0/6 | 0 | ⬜ |
| RC-W4 | Versão no preenchimento, exportação e link; serviço de subida | W3 | 0/6 | 0 | ⬜ |
| RC-W5 | Conteúdo da Completa, lote 2 (103 nichos, no arquivo da Completa) | W4 | 1/5 | 20 | 🟨 |
| RC-W6 | **Etapa final:** painel "Checklists" com escolha Mínima/Completa ([detalhe](./ETAPA_FINAL_PAINEL_CHECKLISTS.md)) | W4, W5 | 1/9 | 11 | 🟨 |
| RC-W7 | QA e documentação viva | W6 | 0/4 | 0 | ⬜ |
| **Total** | — | — | **14/59** | **24** | **🟨** |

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
| RC-08 | [ ] | Enum `ChecklistVersionType` (`Minimal` 0, `Complete` 1, `UserCustom` 2, `TemplateCustom` 3) em C# e TS, com teste de paridade | Plano 1.1.1, 1.2.1 | ⬜ | |
| RC-09 | [ ] | `UserKinkCheclist.VersionType` + configuração EF + migration `AddChecklistVersionType` (`DEFAULT 0`) | 1.1.2–3 | ⬜ | |
| RC-10 | [ ] | DTOs, Mapperly e regras de `start-new`/`PUT` (ausente preserva; descida e valor inválido recusados) | 1.1.4–5 | ⬜ | |
| RC-11 | [ ] | Chaves `Validation.Checklist.VersionType.*` nos 3 `.resx` (invariante = en-US, pt-BR, es-ES) | 1.1.5 | ⬜ | |
| RC-12 | [x] | Verificar se o `PUT` mescla ou substitui respostas e registrar aqui | 1.1.5 | ✅ | 20/12/2026: **substitui** (`UserKinkChecklistService.cs:306`, `ProtectAnswers` grava o JSON inteiro). Sem efeito na Etapa 1 (tudo Mínimo). Antes da Etapa 3, o PO decide a mitigação: mesclar respostas fora da versão enviada ou exigir `versionType` no `PUT` de checklist `Complete` |
| RC-13 | [ ] | `ChecklistSchemaCatalog` e conclusão por versão | 1.1.6 | ⬜ | |
| RC-14 | [ ] | `SharedChecklistCacheEntry.VersionType` com leitura de entrada antiga | 1.1.7 | ⬜ | |
| RC-15 | [ ] | Catálogo `3.1` com `versionType: 0` **na raiz** de `checklist-v1.json` (nenhuma pergunta com o campo); `catalog:uids` propaga e `--check` compara; golden inalterado | 1.2.2 | 🟨 | |
| RC-16 | [ ] | `versionType` na raiz do modelo de catálogo, adapters e `checklist-version.helper.ts` (registro versão → arquivo) | 1.2.3–4 | 🟨 | |
| RC-17 | [ ] | `ChecklistDraft.versionType`, estado, autosave local/nuvem, payload, JSON e link | 1.2.5–7 | 🟨 | |
| RC-18 | [ ] | Testes FE e BE da tabela 1.3 | 1.3 | ⬜ | |
| RC-19 | [ ] | Validação do `auxiliar` e revisão do `revisor` | 1.4 | ⬜ | |

## 5. RC-W2 — Revisão das 51 perguntas

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-20 | [ ] | Proposta do `redator` para rótulos e tooltips (3 culturas) | ⬜ | |
| RC-21 | [ ] | Aprovação do PO | ⬜ | |
| RC-22 | [ ] | Opções novas em perguntas de escolha (matriz §7), UIDs pelo `catalog:uids` | ⬜ | |
| RC-23 | [ ] | Tipos de equipamento nos tooltips das perguntas de escala | ⬜ | |
| RC-24 | [ ] | Testes (`schema-integrity`, `check:i18n`, `catalog:uids -- --check`) | ⬜ | |

## 6. RC-W3 — Conteúdo Completa, lote 1

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-25 | [ ] | PO decide Q6 (posição dos grupos novos) | ⬜ | |
| RC-26 | [ ] | Textos finais das 37 perguntas e grupos (revisão do `redator`) | ⬜ | |
| RC-27 | [ ] | `checklist-v1-complete.json` (`versionType: 1` na raiz) com as 51 da Mínima (mesmos UIDs) + lote 1; `--check` compara os dois arquivos | ⬜ | |
| RC-28 | [ ] | Chaves i18n nas 3 culturas | ⬜ | |
| RC-29 | [ ] | Testes: checklist Mínimo não mostra nem conta as perguntas Completa | ⬜ | |
| RC-30 | [ ] | Validação e revisão | ⬜ | |

## 7. RC-W4 — Versão no preenchimento, exportação e link

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-31 | [ ] | PO decide Q1 (descer de versão) e Q2 (versão padrão) | ⬜ | Proposta: não descer; padrão Mínima |
| RC-32 | [ ] | Modos de preenchimento mostram só as perguntas da versão | ⬜ | |
| RC-33 | [ ] | Progresso por versão nos 4 modos | ⬜ | |
| RC-34 | [ ] | Exportações e link filtrados, com rótulo da versão | ⬜ | |
| RC-35 | [ ] | `startNew(versionType)` e `upgradeVersion` no `checklist-session.service` | ⬜ | |
| RC-36 | [ ] | Testes com fixture Completa | ⬜ | |

## 8. RC-W5 — Conteúdo Completa

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-39 | [x] | PO decide os 15 itens ⚠️ (Q4) | ✅ | 20/12/2026: aprovados; o que vira opção fica para a etapa |
| RC-40 | [ ] | Textos finais e i18n | ⬜ | |
| RC-41 | [ ] | Lote 2 inserido em `checklist-v1-complete.json` | ⬜ | |
| RC-42 | [ ] | Catálogo Completo pronto para a Etapa 6 (sem exibição na tela) | ⬜ | |
| RC-43 | [ ] | Teste de render e exportação com o catálogo inteiro | ⬜ | |

## 9. RC-W6 — Etapa final: painel "Checklists"

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-50 | [x] | Especificação da etapa (`ETAPA_FINAL_PAINEL_CHECKLISTS.md`) | ✅ | 20/12/2026, pedido do PO |
| RC-51 | [ ] | "Ferramentas" → "Checklists" (textos nas 3 culturas) | ⬜ | |
| RC-52 | [ ] | Componente `checklist-version-selector` (4+1, `OnPush`) | ⬜ | |
| RC-53 | [ ] | `checklistVersions.offered` em `ui-behavior.json` (padrão `[0, 1]`) | ⬜ | |
| RC-54 | [ ] | Cartão sem `role="link"`; CTA como `<button>` | ⬜ | |
| RC-55 | [ ] | Subida com confirmação, erro e bloqueio de descida | ⬜ | |
| RC-56 | [ ] | "Iniciar novo" com a versão marcada; selo de progresso pela versão | ⬜ | |
| RC-37 | [ ] | `ux` (se aprovado) | ⬜ | |
| RC-38 | [ ] | `qa` E2E desktop, Android e iPhone/PWA | ⬜ | |

## 10. RC-W7 — QA e documentação

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| RC-44 | [ ] | `qa` E2E com Mínima e Completa; `UserCustom`/`TemplateCustom` recusados no checklist base | ⬜ | |
| RC-45 | [ ] | `README.md`, `ARCHITECTURE.md`, `PROJECT_GUIDELINES.md`, `README-TECNICO.md` | ⬜ | |
| RC-46 | [ ] | Baselines de testes atualizados | ⬜ | |
| RC-47 | [ ] | Pasta movida para `docs/Features/done/` | ⬜ | |
