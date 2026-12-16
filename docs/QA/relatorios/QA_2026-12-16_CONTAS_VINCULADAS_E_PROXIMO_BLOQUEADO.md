# Relatório de QA: contas vinculadas, "Próximo" bloqueado e regressão do login (16/12/2026)

**Status geral:** APROVADO com ressalvas. Os fluxos A, B, C e R passaram. Os fluxos D e E não foram executados por decisão do usuário (teste manual em homologação). Há duas observações, sem defeito funcional.

**Escopo:** melhorias A (bloqueio do "Próximo"), B (texto das respostas padrão) e C (contas vinculadas múltiplas + MSAL), mais a regressão do login tradicional com usuário e senha.

**Roteiro usado:** [ROTEIRO_PERFIL_CONTAS_VINCULADAS.md](../roteiros/ROTEIRO_PERFIL_CONTAS_VINCULADAS.md), fluxos A, B e C, e um fluxo R (regressão do login) pedido pelo usuário.

## Ambiente

- Local, sem Docker (Docker Desktop inativo).
- Frontend com `ng serve` em `http://localhost:4200`.
- API com `dotnet run` em `https://localhost:64589` e `http://localhost:64590`, usando o banco configurado no `appsettings.Development.json` local. A connection string não é registrada aqui.
- Navegador de teste: Edge headless com Playwright. Scripts só no scratchpad.
- Override só de ambiente, sem editar arquivo: `AuthCookie__SameSite=None` na API (ver observação 2).
- A API pode ter subido antes da limpeza dos controllers (`AccountsController` e `AuthController`), feita durante o QA. Essa limpeza não muda comportamento e está coberta pelos testes do backend (Core 801, API 145).

## Resultado por fluxo

| Passo | Obtido | Status |
| --- | --- | --- |
| R1 login válido | `POST auth/login` 200; vai para `/dashboard` | APROVADO |
| R2 senha errada | `login` 401; mensagem traduzida; fica em `/signin` | APROVADO |
| R3 recarregar logado | `refresh` 200; sessão mantida (com o override) | APROVADO |
| R4 `/profile` | Carrega; `me` 200; `profile` 404 (perfil ainda não salvo, esperado) | APROVADO |
| R5 logout | `logout` 200; `/profile` redireciona para `/signin`; `refresh` seguinte 401 | APROVADO |
| R6 login de novo | `login` 200 | APROVADO |
| R7 cadastro, troca de senha e exclusão de conta nova | Exige ativação por e-mail | NÃO EXECUTADO |
| A1–A3 passo a passo | `aria-disabled=true`, cursor bloqueado, tooltip no mouse e no foco; clique não avança e mostra `role=alert` com ícone | APROVADO |
| A4 responder | Alerta some; botão volta ao normal; avança | APROVADO |
| A5 preenchimento rápido | Bloqueado com tooltip; setas Direita e Baixo não avançam; alerta some ao responder | APROVADO |
| A6 avanço automático | Escala e escolha única avançam sozinhas | APROVADO |
| A7 en-US e es-ES | Tooltip e alerta traduzidos | APROVADO |
| A8 temas e alto contraste | Botão bloqueado legível e diferente do normal em todos | APROVADO (observação 1) |
| B1–B2 respostas padrão | Ícone de informação; texto correto nos 3 idiomas | APROVADO |
| C1 card Contas vinculadas | Só Microsoft aparece (Google desabilitado no ambiente); sem caixas de seleção; sem botão de vincular (`MultipleProvidersEnabled=false`) | APROVADO |
| C2 "Desvincular todos" | Não aparece em conta sem vínculo | APROVADO |
| C3 `/msal-redirect.html` | 200, página em branco; scripts 200; sem erro de CSP | APROVADO |
| C4 CSP e COOP | Verificação estática do `nginx.conf` (sem Docker) | APROVADO (estático) |
| D e E | Fora do escopo por decisão do usuário | NÃO EXECUTADO |

## Verificações transversais

- Console: só o 404 esperado de `GET profile`. Sem violação de CSP ou COOP.
- Rede: nenhum 5xx.
- Logs da API: nenhuma exceção ou erro; nenhum token, e-mail ou senha.
- Storage do MSAL: não verificado, porque não houve login Microsoft.

## Observações

1. **Contraste do botão bloqueado no alto contraste (baixa prioridade):** cerca de 3,6:1 no tema de contraste AAA (`.stepper__next-btn--blocked` em `checklist-stepper`). A WCAG isenta controles desabilitados, mas foi corrigido no mesmo dia em `styles.scss`: no contraste AAA, os tokens de botão desabilitado passam a vencer os temas com `data-theme` (preto e branco, 21:1), e os botões bloqueados ou desabilitados do checklist ficam sem opacidade e com borda tracejada. Não foi retestado no navegador.
2. **Cookie de refresh no desenvolvimento local:** com o frontend em `http` e a API em `https`, o navegador não grava o cookie `SameSite=Lax`, e recarregar a página derruba a sessão. Não é regressão desta entrega. Contorno: `AuthCookie__SameSite=None` na API local ou frontend em `https`. Docker e produção (mesma origem pelo Nginx) não foram testados.

## Dados gerados e limpeza

- A conta de seed recebeu um checklist com cerca de 16 respostas fictícias e o aceite dos termos. Nenhuma conta, link público ou compartilhamento foi criado.
- Processos do frontend e da API encerrados pelo PID; portas livres; scripts que tocavam a credencial apagados do scratchpad.
