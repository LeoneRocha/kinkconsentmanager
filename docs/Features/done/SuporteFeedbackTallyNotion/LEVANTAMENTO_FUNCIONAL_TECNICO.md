# Levantamento Funcional e Técnico — Suporte: Sugestões e Reportes (Tally + Notion)

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação de página de suporte para **sugerir melhorias** e **reportar erros**, com acesso exclusivo a **convidados** (senha de convite) e integração **[Tally.so](https://tally.so/)** + **Notion**  
**Versão:** 1.1  
**Data:** 7 de Dezembro de 2026  
**Status:** 📝 Levantamento aprovado para planejamento — **código ainda não implementado**  
**Planos:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) · [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Referências externas:**  
- [Integração nativa Tally ↔ Notion](https://tally.so/help/notion-integration)  
- [Embed de formulários Tally](https://tally.so/help/how-to-embed-a-tally-form-on-notion)  
- [Webhooks Tally](https://tally.so/help/webhooks) (opcional / fora do MVP se a sync nativa bastar)

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Estado Atual](#2-estado-atual)
3. [Decisões de Produto](#3-decisões-de-produto)
4. [Jornada do Convidado](#4-jornada-do-convidado)
5. [Gate de Acesso (Senha de Convite)](#5-gate-de-acesso-senha-de-convite)
6. [Formulários Tally](#6-formulários-tally)
7. [Integração Notion](#7-integração-notion)
8. [Frontend / UX](#8-frontend--ux)
9. [Backend](#9-backend)
10. [Segurança, Privacidade e LGPD](#10-segurança-privacidade-e-lgpd)
11. [Configuração e Operação](#11-configuração-e-operação)
12. [Requisitos Funcionais](#12-requisitos-funcionais)
13. [Requisitos Não-Funcionais](#13-requisitos-não-funcionais)
14. [Critérios de Aceite](#14-critérios-de-aceite)
15. [Fora de Escopo](#15-fora-de-escopo)
16. [Riscos e Pontos em Aberto](#16-riscos-e-pontos-em-aberto)
17. [Próximos Documentos](#17-próximos-documentos)

---

## 1. Visão Geral e Motivação

Hoje a coluna **Suporte** do rodapé aponta apenas para **Sobre** e **Ajuda** (conteúdo estático). Não existe canal estruturado no produto para:

- **sugerir melhorias** (idéias de UX, features, copy, acessibilidade);
- **reportar erros** (bugs, regressões, falhas de i18n/tema/export).

Abrir um canal público sem filtro atrairia spam e vazaria a fila de trabalho. A proposta é uma **página dedicada de suporte/feedback**, visível no rodapé (Suporte), porém **bloqueada para o público geral**: só **convidados** que digitam uma **senha de convite** liberam o conteúdo.

Após o unlock, os formulários são hospedados no **Tally.so** (embed). As respostas sincronizam automaticamente para um **banco Notion** via integração nativa gratuita Tally → Notion — a equipe tria e acompanha o backlog no Notion, sem inventar CRM interno nesta fase.

```mermaid
flowchart TD
  footer["Footer · coluna Suporte"]
  page["FE /support/feedback"]
  gate["Gate: senha de convite"]
  tally["Embed Tally<br/>Sugestão | Reporte"]
  notion["Notion Database<br/>Feedback KCM"]

  footer --> page
  page --> gate
  gate -->|"senha válida"| tally
  tally -->|"integração nativa"| notion
```

**Valor:**

| Para o produto | Para a operação |
| :--- | :--- |
| Canal claro e profissional no app | Fila única no Notion (filtro, status, prioridade) |
| Acesso só a quem foi convidado | Zero storage de respostas no Neon/API nesta fase |
| Formulários editáveis no Tally sem redeploy | Copy/campos ajustáveis sem release |

---

## 2. Estado Atual

| Peça | Situação |
| :--- | :--- |
| Footer · Suporte | Links `Sobre` (`/about`) e `Ajuda` (`/help`) — [shell-footer.config.ts](../../../frontend/src/app/layouts/shell-footer.config.ts) |
| Página de feedback / sugestões / bugs | **Inexistente** |
| Tally / Notion | **Não integrados** ao produto |
| Conta autenticada | Não é pré-requisito do canal (o gate é **senha de convite**, não login) |
| `environment.supportEmail` | Existe (`support@kinkconsentmanager.com`) — permanece como contato paralelo; **não** substitui o formulário |

---

## 3. Decisões de Produto

| Decisão | Escolha fechada (F0) |
| :--- | :--- |
| **Onde na navegação** | Novo link na coluna **Suporte** do footer (ex.: “Sugestões e reportes” / “Feedback”) |
| **Rota FE** | `/support/feedback` (segmento `support/feedback`; título i18n) |
| **Quem acessa o formulário** | Apenas **convidados** após digitar a **senha de convite** correta |
| **Login de conta** | **Não exigido**. Usuário autenticado ou anônimo passam pelo **mesmo** gate de senha |
| **O que libera a senha** | Visualização do(s) embed(s) Tally nesta sessão (ver §5) |
| **Canal de captura** | **Tally.so** (formulário(s) publicados + embed na página) |
| **Destino das respostas** | **Notion** via integração nativa Tally → database (tempo real) |
| **Quantidade de formulários** | **Dois** formulários Tally distintos: (A) Sugestão de melhoria · (B) Reporte de erro — abas ou seções na mesma página após unlock |
| **Persistência no backend KCM** | **Nenhuma** das respostas do formulário |
| **Gate de senha (F0)** | Validação **no frontend** contra `environment.supportFeedback.invitePassword` |
| **Feature flags (F0)** | `environment.supportFeedback.enabled` + `suggestion.enabled` / `bugReport.enabled` (+ `embedUrl` por form) |
| **Backend unlock API** | **Fora do F0** (evolução opcional pós-F0) |
| **Idiomas da página shell** | `pt-BR` / `en-US` / `es-ES` (i18n da página e do gate). O formulário Tally pode começar em **pt-BR** e evoluir depois (ver §16) |
| **Tema do embed** | Preferir embed Tally compatível com tema escuro/claro do app quando as opções do Tally permitirem; se houver conflito visual, aceitar iframe padrão no F0 |
| **Webhooks Tally → API KCM** | **Fora do F0** (a sync nativa Notion basta) |

---

## 4. Jornada do Convidado

```mermaid
sequenceDiagram
  actor Guest as Convidado
  participant FE as Página /support/feedback
  participant Env as environment.supportFeedback
  participant Tally as Tally embed
  participant Notion as Notion DB

  Guest->>FE: Abre link do footer / URL compartilhada
  FE->>Env: enabled?
  FE-->>Guest: Tela de senha (formulários ocultos)
  Guest->>FE: Digita senha de convite
  FE->>Env: compara com invitePassword
  alt Senha inválida
    FE-->>Guest: Mensagem genérica
  else Senha válida
    FE-->>Guest: Mostra abas Sugestão / Reporte + embeds
    Guest->>Tally: Preenche e envia formulário
    Tally->>Notion: Sync nativa (nova linha)
  end
```

1. Convidado recebe a senha por canal privado (e-mail, mensagem, beta).
2. Acessa `/support/feedback` pelo footer ou URL direta.
3. Vê apenas o **gate** (título, breve contexto privacy-first, campo senha, CTA).
4. Senha correta → página revela conteúdo + embeds Tally.
5. Escolhe **Sugerir melhoria** ou **Reportar erro**, preenche e envia.
6. Equipe vê a linha nova no Notion e atualiza status/prioridade.

---

## 5. Gate de Acesso (Senha de Convite)

### 5.1. Modelo (F0 fechado)

| Aspecto | Definição |
| :--- | :--- |
| **Tipo** | Senha **compartilhada de convite** (não é senha de conta `UserKink`) |
| **Quem conhece** | Equipe + convidados autorizados |
| **Onde configura** | `environment.supportFeedback` — `invitePassword`, `enabled`, flags/URLs por formulário |
| **Onde valida** | **Frontend** (comparação local com `invitePassword`) |
| **O que NÃO é** | Login OAuth, conta, JWT de usuário; **não** há API de unlock no F0 |

> **Trade-off aceito:** a senha entra no bundle Angular e é inspecionável. O gate serve para reduzir uso casual/spam, não como segredo forte. Pós-F0 pode migrar para API + hash se necessário — ver [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md).

### 5.2. Comportamento

| Código | Regra |
| :--- | :--- |
| **RN-SF-01** | Sem unlock válido, a página **não** renderiza iframes/URLs dos formulários Tally (nem em HTML oculto). |
| **RN-SF-02** | Senha errada → mensagem genérica i18n (“Não foi possível liberar o acesso.”). |
| **RN-SF-03** | Unlock bem-sucedido pode persistir flag em `sessionStorage` (mesma aba) para não repetir a senha a cada refresh. |
| **RN-SF-04** | Fechar a aba / “Bloquear novamente” / senha do environment alterada no rebuild → volta ao gate. |
| **RN-SF-05** | `enabled !== true` ⇒ feature off (sem link no footer; rota inerte). |
| **RN-SF-06** | `invitePassword` vazio ⇒ unlock **nunca** sucede (fail-closed). |
| **RN-SF-07** | Não logar senha digitada nem `invitePassword` em telemetry/console de produção. |

### 5.3. Alternativas

| Alternativa | Status F0 |
| :--- | :--- |
| Senha + flags no `environment` (FE) | **Escolhida** |
| Unlock via API + hash no Key Vault | Pós-F0 (opcional) |
| Exigir login de conta | Descartada (barreira alta para beta externo) |

---

## 6. Formulários Tally

### 6.1. Organização

| Formulário | Objetivo | Embed |
| :--- | :--- | :--- |
| **A — Sugestão de melhoria** | Ideias, copy, UX, features, acessibilidade | `tally.so/embed/...` (ID A) |
| **B — Reporte de erro** | Bug, regressão, falha reproduzível | `tally.so/embed/...` (ID B) |

Dois formulários mantêm campos e bases Notion limpos (tipos e status distintos). Na UI, abas ou dois cards após o unlock.

### 6.2. Campos sugeridos (Tally)

**A — Sugestão**

| Campo Tally | Tipo sugerido | Obrigatório | Notion (proposta) |
| :--- | :--- | :--- | :--- |
| Título da sugestão | Short answer | Sim | Title |
| Descrição | Long answer | Sim | Text / page content |
| Área do produto | Dropdown (Landing, Checklist, Export, Conta, Perfil, Outro) | Sim | Select |
| Impacto percebido | Dropdown (Baixo / Médio / Alto) | Não | Select |
| Contato opcional | Email ou Short answer | Não | Email / Text |
| Consentimento de contato | Checkbox | Se houver contato | Checkbox |
| Idioma da UI no momento | Hidden / Dropdown | Não | Select |
| Data envio | Automático Tally | — | Date (Created) |

**B — Reporte de erro**

| Campo Tally | Tipo sugerido | Obrigatório | Notion (proposta) |
| :--- | :--- | :--- | :--- |
| Título do erro | Short answer | Sim | Title |
| O que aconteceu | Long answer | Sim | Text / page content |
| Passos para reproduzir | Long answer | Sim | Text |
| Resultado esperado | Long answer | Não | Text |
| Severidade | Dropdown (Bloqueante / Alto / Médio / Baixo) | Sim | Select |
| Página / rota | Short answer ou Dropdown | Não | Text / Select |
| Navegador / aparelho | Short answer | Não | Text |
| Contato opcional | Email | Não | Email |
| Consentimento de contato | Checkbox | Se houver contato | Checkbox |
| Idioma / tema | Short answer ou Hidden | Não | Text |

> **Zero-PII por padrão:** contato é **opcional**. Copy do formulário e da página devem deixar claro que não é necessário identificar-se e que respostas vão para a ferramenta de triagem da equipe (Notion), não para o checklist do usuário.

### 6.3. Embed no produto

| Aspecto | Definição F0 |
| :--- | :--- |
| Modo | **Standard embed** (iframe) após unlock |
| Origem da URL | `environment` / config (IDs ou URLs de embed A e B) — **não** hardcode em template |
| CSP | Ajustar `frame-src` / `child-src` do nginx/CSP para `https://tally.so` (e hosts de assets do Tally se necessário) |
| Fallback | Se Tally indisponível: mensagem i18n + link opcional “abrir formulário em nova aba” (só após unlock) |

---

## 7. Integração Notion

### 7.1. Fluxo operacional (sem código KCM)

1. Criar no Notion **um ou dois** databases (recomendado: **dois** — `KCM · Sugestões` e `KCM · Reportes` — ou um único com propriedade `Tipo`).
2. Publicar os formulários no Tally.
3. Em cada formulário: **Integrations → Connect → Notion** → selecionar database → mapear campos → ativar ([guia oficial](https://tally.so/help/notion-integration)).
4. Submissões novas criam/atualizam linhas em tempo real.

### 7.2. Propriedades Notion recomendadas (além do mapa Tally)

| Propriedade | Tipo | Uso interno |
| :--- | :--- | :--- |
| Status | Status / Select | `Novo` · `Triagem` · `Aceito` · `Em andamento` · `Feito` · `Recusado` |
| Prioridade | Select | P0–P3 |
| Owner | Person | Responsável na equipe |
| Release / milestone | Text ou Select | Opcional |
| Notas internas | Text | Não vem do Tally |

### 7.3. Papel do KCM vs Notion

| Responsabilidade | Sistema |
| :--- | :--- |
| Gate de senha + página + embed | **KinkConsentManager** |
| UI do formulário e validação de campos | **Tally** |
| Armazenamento e triagem das respostas | **Notion** |
| Sync Tally → Notion | **Integração nativa Tally** (sem Zapier no F0) |

---

## 8. Frontend / UX

### 8.1. Página

| Elemento | Comportamento |
| :--- | :--- |
| Shell | Mesmo app shell (header/footer); link novo só no footer Suporte |
| Estado bloqueado | Headline + texto curto (propósito + “acesso por convite”) + campo senha + botão Liberar |
| Estado liberado | Mesmo chrome + abas/cards **Sugestão** / **Reporte** + embeds |
| i18n | Chaves em `frontend/src/assets/i18n/pages/...` (módulo novo `pages/support` ou `pages/feedback`) |
| A11y | `title` / `aria-label` via i18n; foco no campo senha; anúncio de erro no unlock |
| TestIds | `support-feedback-page`, `support-feedback-gate`, `support-feedback-password`, `support-feedback-unlock-btn`, `support-feedback-tab-suggestion`, `support-feedback-tab-bug`, `support-feedback-tally-suggestion`, `support-feedback-tally-bug` |

### 8.2. Wireflow textual

```text
[/support/feedback]
┌─────────────────────────────────────────┐
│  Sugestões e reportes                   │
│  Canal para convidados. Sem senha,      │
│  os formulários permanecem bloqueados.  │
│                                         │
│  [••••••••••]  [ Liberar acesso ]       │
└─────────────────────────────────────────┘

          │ senha OK
          ▼
┌─────────────────────────────────────────┐
│  [ Sugestão de melhoria ] [ Reportar ]  │
│  ┌───────────────────────────────────┐  │
│  │     iframe Tally (formulário)     │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

### 8.3. Feature Angular (proposta)

| Peça | Nota |
| :--- | :--- |
| Feature lazy | `features/support/` (ou `features/feedback/`) no padrão 4+1 |
| Rotas | Registrar em `APP_ROUTE_SEGMENTS` / `URLS` / `COMMANDS` / `TITLES` |
| Guard | Desnecessário no F0; a própria página controla locked/unlocked via serviço + `sessionStorage` |
| Footer | Novo item em `SHELL_FOOTER_COLUMNS` → coluna `support` (só se `enabled`) |

---

## 9. Backend

**F0: sem trabalho de backend.** Gate, flags e embeds são 100% frontend/`environment` (ver [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)).

Pós-F0 (opcional): endpoint de unlock com senha hasheada, rate-limit e cookie HttpOnly — só se o trade-off do bundle deixar de ser aceitável.

---

## 10. Segurança, Privacidade e LGPD

| Tema | Diretriz |
| :--- | :--- |
| Minimização | Contato opcional; formulários não pedem login/checklist/respostas kink |
| Transparência | Texto curto na página: para que serve o canal, quem lê (equipe), destino (Notion via Tally) |
| Base legal | Interesse legítimo / consentimento quando houver e-mail de retorno |
| Gate | Senha e flags no `environment`; sessionStorage opcional; fail-closed se senha vazia |
| CSP | Allowlist explícita para `tally.so` |
| Vazamento de embed / senha | Bundle FE é inspecionável; tratar senha e IDs Tally como **semi-públicos** (reduz abuso casual, não é controle forte) |
| Retenção | Política de retenção/triagem vive no Notion (responsável da equipe); KCM não guarda cópia |
| Menores | Mesma política do produto; canal não é voltado a menores |

---

## 11. Configuração e Operação

### 11.1. Checklist operacional (pré-go-live)

- [ ] Conta Tally do projeto criada; formulários A e B publicados
- [ ] Databases Notion criados com propriedades §7.2
- [ ] Integração Tally → Notion conectada e mapeada; teste de envio real
- [ ] URLs/IDs de embed colocados em config FE (dev/prod)
- [ ] `supportFeedback` preenchido no environment / pipeline (`enabled`, `invitePassword`, embed URLs)
- [ ] CSP/nginx atualizado
- [ ] Link no footer visível apenas quando `supportFeedback.enabled === true`

### 11.2. Operação contínua

| Tarefa | Frequência |
| :--- | :--- |
| Triagem Notion (Status / Prioridade / Owner) | Contínua |
| Rotação da senha de convite | Quando houver vazamento ou fim de rodada de beta |
| Ajuste de campos Tally | Sob demanda (sem deploy KCM, desde que o mapa Notion seja atualizado) |

---

## 12. Requisitos Funcionais

| ID | Requisito |
| :--- | :--- |
| **RF-SF-01** | Existir página `/support/feedback` acessível pelo footer (Suporte). |
| **RF-SF-02** | Sem unlock, apenas o gate de senha é exibido. |
| **RF-SF-03** | Unlock com senha válida revela formulários Tally de sugestão e de reporte. |
| **RF-SF-04** | Senha inválida não libera embeds e mostra erro genérico. |
| **RF-SF-05** | Envios Tally aparecem no Notion mapeado (verificação operacional). |
| **RF-SF-06** | Textos da página/gate em `pt-BR`, `en-US`, `es-ES`. |
| **RF-SF-07** | Feature desligável por `environment.supportFeedback.enabled` sem quebrar o restante do app. |
| **RF-SF-08** | Contato nos formulários permanece opcional. |
| **RF-SF-09** | Senha esperada e URLs Tally configuráveis via `environment` (e inject de build). |

---

## 13. Requisitos Não-Funcionais

| ID | Requisito |
| :--- | :--- |
| **RNF-SF-01** | Unlock local &lt; 1 s no caminho feliz (sem round-trip de API no F0). |
| **RNF-SF-02** | Página OnPush / lazy load; embeds só montados após unlock. |
| **RNF-SF-03** | Cobertura de testes do gate (FE + API) no padrão do projeto. |
| **RNF-SF-04** | Sem regressão de CSP para o restante do site. |
| **RNF-SF-05** | Zero strings hardcoded de UI (i18n + `check:i18n`). |

---

## 14. Critérios de Aceite

| ID | Critério |
| :--- | :--- |
| **CA-SF-01** | Visitante sem senha **não** vê iframe Tally nem URL de formulário no DOM. |
| **CA-SF-02** | Com senha correta, consegue abrir sugestão e reporte e enviar com sucesso. |
| **CA-SF-03** | Cada envio gera linha correspondente no Notion com campos mapeados. |
| **CA-SF-04** | Link “Feedback” / equivalente aparece na coluna Suporte do footer quando `enabled: true`. |
| **CA-SF-05** | Feature off: rota inerte / redirect amigável; link some do footer. |
| **CA-SF-06** | `invitePassword` vazio ⇒ unlock nunca sucede. |
| **CA-SF-07** | Forms com `enabled: false` ou `embedUrl` vazio não aparecem após unlock. |

---

## 15. Fora de Escopo

| Item | Motivo |
| :--- | :--- |
| CRUD de feedback na API/Neon | Notion é a fonte de verdade no F0 |
| API de unlock / rate-limit server-side | Fora do F0 (senha no `environment`) |
| Chat ao vivo / Intercom / e-mail transacional de ticket | Complexidade; Tally já confirma envio |
| Login obrigatório para feedback | Gate é senha de convite |
| Upload de screenshots no KCM | Se necessário, usar bloco File do Tally (plano Tally) — avaliar depois |
| Webhook Tally → API KCM | Opcional pós-F0 |
| Tradução completa dos formulários Tally em 3 idiomas | Pode começar pt-BR |
| SLA público de resposta | Operacional, não produto F0 |
| Admin UI no KCM para ler sugestões | Notion cobre |

---

## 16. Riscos e Pontos em Aberto

| # | Ponto | Opções / nota | Dono |
| :---: | :--- | :--- | :--- |
| 1 | Um database Notion vs dois | Dois deixam filtros mais limpos; um simplifica operação | Produto |
| 2 | Persistência do unlock | Só memória vs `sessionStorage` (aba) | Produto / FE |
| 3 | Formulário Tally multilíngue | pt-BR only no F0 vs 3 forms vs lógica condicional Tally | Produto |
| 4 | Senha única global vs senhas por campanha | F0 = uma senha; N senhas = tabela futura | Produto |
| 5 | Visibilidade do link no footer | Sempre visível (gate atrás) vs só com feature flag | Produto |
| 6 | Tema escuro do iframe Tally | Limitações do embed; aceitar mismatch visual no F0? | UX |
| 7 | Nome do link no footer | “Feedback” · “Sugestões e reportes” · “Fale com o suporte” | Produto / i18n |

---

## 17. Próximos Documentos

| Documento | Status |
| :--- | :--- |
| [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) | ✅ Criado (índice F0 FE-only) |
| [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md) | ✅ Criado (`environment.supportFeedback`) |
| `PLANO_IMPLEMENTACAO_BACKEND.md` | Não aplicável no F0 |
| `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` | Pendente ao iniciar a implementação |
| Guia CI variáveis `KCM_SUPPORT_FEEDBACK_*` | Pendente na onda SF-F3 |

---

## Histórico

| Versão | Data | Nota |
| :--- | :--- | :--- |
| 1.0 | 2026-12-07 | Levantamento inicial: página de suporte convidado-only, Tally embed, sync Notion nativa, gate por senha de convite |
| 1.1 | 2026-12-07 | F0 fechado: senha + flags + embed URLs no `environment`; sem API de unlock; planos FE publicados |
`)