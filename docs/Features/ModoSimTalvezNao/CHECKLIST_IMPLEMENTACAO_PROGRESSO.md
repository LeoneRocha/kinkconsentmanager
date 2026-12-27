# Checklist de implementação e progresso — Modo Sim / Talvez / Não (Edição Simplificada)

> Kink Consent Manager (KCM) · 27/12/2026 (horário de Brasília). Somente documentação.  
> Requisito: a **Edição Simplificada (Sim / Talvez / Não — No / Maybe / Yes)** reutiliza **somente as questões de escala (`scale_matrix`)** da Edição Completa (hoje **166** de 185), excluindo texto livre, escolha única/múltipla e materiais, para que 100% das telas tenham o fluxo de 3 botões **Não / Talvez / Sim** + **Pular** / **Mais opções**. A projeção é dinâmica e cresce automaticamente quando termos faltantes forem incorporados à Edição Completa. O seletor passa a mostrar a Simplificada ao lado de Edição Mínima e Edição Completa.

Legenda: `[ ]` pendente · `[x]` concluído.

## Fase 0 — Decisões

- [x] D1 — Identidade persistida: **novo id `ChecklistVersionType.Simplified = 4`**, semelhante à Completa (`Complete = 1`). Quem começar com ela pode **migrar apenas para a Completa (`1`)**. (Alternativa `answerMode` desconsiderada.)
- [x] D2 — Escala: **Opção 2 aprovada** — mapeamento compatível sobre `0..5` (Não = `1`, Talvez = `3`, Sim = `4`, Pular = não respondido, Mais opções = `0..5`). Opção 1 (`scaleSet` dedicado `yes_maybe_no`) **DESCONSIDERADA** — não implementar e não perguntar novamente.
- [ ] D3 — Papel duplo: um trio para os dois papéis (recomendado) ou dois trios.
- [ ] D4 — Nome do cartão: "Edição Simplificada".
- [ ] D5 — Notas por pergunta em "Mais opções": fora do escopo inicial.
- [ ] D6 — Termos faltantes a incluir.

## Fase 1 — Backend

- [ ] BE-1 — Adicionar `Simplified = 4` em `ChecklistVersionType` (C#), sem criar `ChecklistAnswerModeType` / `answerMode`.
- [ ] BE-2 — Registrar `Simplified (4)` no catálogo como projeção dinâmica da Completa (`type == ScaleMatrix`, 166 hoje, 11 grupos).
- [ ] BE-3 — Confirmar que a escala continua `0..5` (sem `scaleSet` dedicado).
- [ ] BE-3 — Regras de migração: permitir `Simplified (4) -> Complete (1)` e recusar `Simplified (4) -> Minimal (0)`.
- [ ] BE-3 — Preservar `Simplified (4)` e respostas fora da Mínima no merge de PUT legado sem `versionType`.
- [ ] BE-3 — Completude de `Simplified (4)` usando o catálogo projetado (só `ScaleMatrix`).
- [ ] BE-4 — Link compartilhado devolve `versionType = 4` (`Simplified`).
- [ ] BE-5 — Confirmar que não há migração de banco (`smallint` sem `CHECK constraint`).
- [ ] BE-6 — Testes xUnit de catálogo projetado, upsert, migração (`-> Complete` permitida / `-> Minimal` recusada), legado, compartilhamento e completude.

## Fase 2 — Frontend

- [ ] FE-1 — Adicionar `Simplified = 4` em `ChecklistVersionType` (TS) e incluir em `FILLABLE_CHECKLIST_VERSIONS`.
- [ ] FE-1 — `projectSimplifiedCatalog` filtrando `type === ScaleMatrix` (166 hoje, 11 grupos, `versionType: Simplified`).
- [ ] FE-2 — Cartão **Edição Simplificada** no seletor, ao lado de Mínima e Completa.
- [ ] FE-2 — Contagem dinâmica de perguntas no cartão.
- [ ] FE-2 — Permitir migração de `Simplified (4)` **apenas para `Complete (1)`** (sem opção para `Minimal`).
- [ ] FE-3 — Componente `simplified-answer-card` com Não / Talvez / Sim.
- [ ] FE-3 — **Pular** avança sem gravar.
- [ ] FE-3 — **Mais opções** com escala 0..5 por papel e "Não se aplica".
- [ ] FE-3 — Papel duplo: um trio para os dois papéis; valores diferentes exibidos por papel.
- [ ] FE-3 — Leitura de valores detalhados (2 e 5) sem reescrever.
- [ ] FE-3 — Fluxo em sequência e visão em lista; progresso.
- [ ] FE-4 — Persistir `versionType = 4` localmente, no rascunho e no `PUT current` (sem `answerMode`).
- [ ] FE-4 — `shared-checklist-page` em modo simplificado quando `versionType = 4`.
- [ ] FE-4 — Exportações e impressão sem regressão.

## Fase 3 — Catálogo e termos faltantes

- [ ] Revisar `TERMOS_FALTANTES_EDICAO_COMPLETA.md` (518 na fonte, 452 existentes, 66 faltantes, 59 conceitos distintos).
- [ ] Decidir duplicatas (7 pares/grupos) e itens genéricos.
- [ ] Não incluir bestialidade (sinalizada pela própria fonte).
- [ ] Decidir sobre "Guns" (o KCM só aceita armas cenográficas).
- [ ] Incluir os termos aprovados na Edição Completa como `scale_matrix`, com `questionUid` novo e traduções.
- [ ] Confirmar que a Simplificada passa a exibir os novos termos automaticamente.

## Fase 4 — i18n (3 idiomas)

- [ ] `pt-BR`: cartão, botões, Pular, Mais opções, progresso, indicações de limite flexível/favorito.
- [ ] `en-US`: idem.
- [ ] `es-ES`: idem.
- [ ] Traduções dos termos faltantes aprovados nos 3 idiomas.

## Fase 5 — Testes e QA

- [ ] Jest: projeção, mapeamento, papel duplo, Pular, Mais opções.
- [ ] Jest: seletor com 3 cartões.
- [ ] Jest: compartilhamento simplificado e detalhado.
- [ ] Jest: exportações PDF/PNG/CSV/XLSX e impressão com rótulos 0..5.
- [ ] xUnit: backend conforme BE-6.
- [ ] QA manual: migrar de Simplificada (`4`) para Completa (`1`) sem perder respostas e validar bloqueio para Mínima (`0`).
- [ ] QA manual: validar compatibilidade de clientes antigos com `versionType = 4`.
- [ ] QA manual: temas, teclado, leitor de tela e celular.
- [ ] QA manual: privacidade (sem telemetria de conteúdo de respostas).
