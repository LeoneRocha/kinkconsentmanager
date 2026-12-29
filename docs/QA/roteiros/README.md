# Roteiros de QA

Os roteiros desta pasta descrevem cenários de teste de interface. O agente `qa` os executa como usuário real: navegador automatizado (Playwright ou equivalente), com frontend e API no ar, clicando, digitando e navegando pelas telas. Os scripts de automação ficam só no scratchpad indicado no brief, nunca no repositório.

## Padrão de nome

`ROTEIRO_<AREA>_<TEMA>.md`, em maiúsculas, com `AREA` e `TEMA` separados por underline. Exemplo: `ROTEIRO_CHECKLIST_PREENCHIMENTO_IMPORT_EXPORT.md`.

## Modelo de estrutura de um roteiro

1. **Objetivo:** o que o cenário valida.
2. **Quando executar:** mudanças que obrigam ou recomendam a execução.
3. **Pré-condições e massa de dados:** ambiente, usuário de seed (sem exibir credenciais) e arquivos de entrada, sempre com dados fictícios.
4. **Passos:** tabela com `#`, ação e resultado esperado.
5. **Verificações transversais:** console do navegador, rede e logs da API.
6. **Evidências:** screenshots das telas principais no scratchpad e relatório por fluxo e passo (ação, esperado, obtido, `APROVADO` ou `REPROVADO`).
7. **Limpeza:** containers derrubados, processos encerrados pelo PID, portas livres e credenciais temporárias apagadas.
8. **Dados gerados e limpeza:** dados criados só para o teste (compartilhamentos, registros temporários), checklist reaproveitado da conta de seed e o que ficou no banco após o teste.

## Roteiros existentes

| Roteiro | Área | Quando executar |
| ------- | ---- | --------------- |
| `ROTEIRO_CHECKLIST_PREENCHIMENTO_IMPORT_EXPORT.md` | Checklist: preenchimento, persistência, import e export | Obrigatório em mudanças do checklist, formato, import/export ou persistência |
| `ROTEIRO_PERFIL_CONTAS_VINCULADAS.md` | Perfil: contas vinculadas, MSAL e exclusão pelo último vínculo; checklist: "Próximo" bloqueado; texto das respostas padrão | Obrigatório em mudanças de contas vinculadas, reautenticação externa, `external-logins` ou do botão "Próximo" do checklist |
| `ROTEIRO_CHECKLIST_EDICAO_SIMPLIFICADA.md` | Checklist: edição Simplificada (Não, Talvez e Sim), Pular nos quatro modos, troca de edição, conflito 0/4, import/export e link com respostas pré-preenchidas | Obrigatório em mudanças do painel de edição, da escala da Simplificada, do Pular, da troca de edição, do link compartilhado ou das exportações da Simplificada |

**Relatórios:** [QA_2026-12-15_SIMPLIFICACAO_FORMATO.md](../relatorios/QA_2026-12-15_SIMPLIFICACAO_FORMATO.md) · [QA_2026-12-15_PEND01_TELA_PRETA.md](../relatorios/QA_2026-12-15_PEND01_TELA_PRETA.md) · [QA_2026-12-16_CONTAS_VINCULADAS_E_PROXIMO_BLOQUEADO.md](../relatorios/QA_2026-12-16_CONTAS_VINCULADAS_E_PROXIMO_BLOQUEADO.md)

## Regras gerais

- Não registrar credenciais, tokens nem respostas sensíveis do checklist; usar só contagens e IDs técnicos.
- Para um cenário novo, o `qa` propõe o roteiro no relatório e o orquestrador manda o `auxiliar` criar o arquivo.
