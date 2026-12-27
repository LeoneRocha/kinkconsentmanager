# Checklist de implementação e progresso — Modo Sim / Talvez / Não (Edição Simplificada)

> Kink Consent Manager (KCM) · 27/12/2026 (horário de Brasília). Somente documentação.  
> Requisito: a **Edição Simplificada (Sim / Talvez / Não — No / Maybe / Yes)** reutiliza **somente as questões de escala (`scale_matrix`)** da Edição Completa (hoje **166** de 185), excluindo texto livre, escolha única/múltipla e materiais, para que 100% das telas tenham o fluxo de 3 botões **Não / Talvez / Sim** + **Pular** / **Mais opções**. A projeção é dinâmica e cresce automaticamente quando termos faltantes forem incorporados à Edição Completa. O seletor passa a mostrar a Simplificada ao lado de Edição Mínima e Edição Completa.

Legenda: `[ ]` pendente · `[x]` concluído.

## Fase 0 — Decisões

- [ ] D1 — Identidade persistida: `Complete` + `answerMode` (recomendado) ou `versionType = 4`.
- [ ] D2 — Escala: mapeamento sobre 0..5 (recomendado) ou `scaleSet` dedicado.
- [ ] D3 — Papel duplo: um trio para os dois papéis (recomendado) ou dois trios.
- [ ] D4 — Nome do cartão: "Edição Simplificada".
- [ ] D5 — Notas por pergunta em "Mais opções": fora do escopo inicial.
- [ ] D6 — Termos faltantes a incluir.

## Fase 1 — Backend

- [ ] BE-1 — Criar `ChecklistAnswerModeType` (`Detailed = 0`, `YesMaybeNo = 1`).
- [ ] BE-1 — Definir `answerMode` + `answerModeUpdatedAt` na raiz do `answersJson`.
- [ ] BE-2 — Ler e regravar o par em `ChecklistAnswersDocument`.
- [ ] BE-2 — Resolver conflito por `updatedAt` no upsert; ausência preserva o salvo.
- [ ] BE-2 — Preservar `answerMode` no merge de app antigo.
- [ ] BE-2 — Ignorar `yes_maybe_no` quando a edição efetiva for Mínima.
- [ ] BE-3 — Confirmar que a escala continua 0..5 e que `answerMode` inválido é ignorado.
- [ ] BE-4 — Link compartilhado devolve `answerMode` quando presente.
- [ ] BE-5 — Confirmar que não há migração de banco.
- [ ] BE-6 — Testes xUnit de roundtrip, conflito, legado, compartilhamento e completude.

## Fase 2 — Frontend

- [ ] FE-1 — `ChecklistAnswerModeType` no frontend.
- [ ] FE-1 — Escolha de interface "Simplificada" = `Complete` + `yes_maybe_no`.
- [ ] FE-1 — `projectSimplifiedCatalog` filtrando `type === ScaleMatrix` (166 hoje, 11 grupos).
- [ ] FE-2 — Cartão **Edição Simplificada** no seletor, ao lado de Mínima e Completa.
- [ ] FE-2 — Contagem dinâmica de perguntas no cartão.
- [ ] FE-3 — Componente `simplified-answer-card` com Não / Talvez / Sim.
- [ ] FE-3 — **Pular** avança sem gravar.
- [ ] FE-3 — **Mais opções** com escala 0..5 por papel e "Não se aplica".
- [ ] FE-3 — Papel duplo: um trio para os dois papéis; valores diferentes exibidos por papel.
- [ ] FE-3 — Leitura de valores detalhados (2 e 5) sem reescrever.
- [ ] FE-3 — Fluxo em sequência e visão em lista; progresso.
- [ ] FE-4 — Persistir `answerMode` localmente, no rascunho e no `PUT current`.
- [ ] FE-4 — `shared-checklist-page` em modo simplificado quando `answerMode = yes_maybe_no`.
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
- [ ] QA manual: trocar entre Simplificada e Completa sem perder respostas.
- [ ] QA manual: abrir com cliente antigo um checklist salvo na Simplificada.
- [ ] QA manual: temas, teclado, leitor de tela e celular.
- [ ] QA manual: privacidade (sem telemetria de conteúdo de respostas).
