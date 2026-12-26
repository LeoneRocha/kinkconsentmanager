# Checklist de Implementação e Progresso: Formulário de Contato

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.2 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status geral:** ⬜ implementação não iniciada (0 de 55 tarefas). Documentos revisados contra o código em 26/12/2026.
**Próximo passo:** o PO responde às [decisões pendentes](#4-decisões-pendentes).
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Protótipo](./prototipo-contato.html)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar no início (🟨) e no término (✅, com data) de cada bloco. Os IDs da versão 0.1 foram mantidos; as tarefas novas começam em FC-39, por isso a numeração não é sequencial dentro das ondas.

---

## 1. Ondas

```mermaid
flowchart LR
  O0["0 Decisões e provas"] --> BE1["BE-1 Contratos"] --> BE2["BE-2 Proteção"] --> BE3["BE-3 Envio e API"] --> BE4["BE-4 Testes"]
  O0 --> FE1["FE-1 Categoria e i18n"] --> FE3["FE-3 Prova de trabalho"] --> FE4["FE-4 Página"] --> FE5["FE-5 Testes"]
  O0 --> FE2["FE-2 Editor"] --> FE4
  BE3 --> FE4
  BE3 --> CFG["CFG Ambiente"]
  BE4 --> FIM["Fechamento"]
  CFG --> FIM
  FE5 --> FIM
```

---

## 2. Painel de progresso

| Onda | Depende de | Tarefas | Concluídas | Status |
|---|---|:---:|:---:|:---:|
| 0 Decisões e provas técnicas | — | 3 | 0 | ⬜ |
| BE-1 Contratos, opções e localização | 0 | 7 | 0 | ⬜ |
| BE-2 Proteção e sanitização | BE-1, D9, D14 | 4 | 0 | ⬜ |
| BE-3 Envio, handlers e controller | BE-2, FC-40, D7, D8, D10 | 6 | 0 | ⬜ |
| BE-4 Testes do backend | BE-3 | 5 | 0 | ⬜ |
| CFG Ambiente e documentação | BE-3, D1 | 4 | 0 | ⬜ |
| FE-1 Categoria e i18n | 0 | 4 | 0 | ⬜ |
| FE-2 Editor | FC-41, D3, D13 | 5 | 0 | ⬜ |
| FE-3 Prova de trabalho | FE-1 | 4 | 0 | ⬜ |
| FE-4 Página, serviço e rotas | FE-2, FE-3, contrato de BE-3, D2 | 7 | 0 | ⬜ |
| FE-5 Testes do frontend | FE-4 | 3 | 0 | ⬜ |
| FIM Fechamento | BE-4, CFG, FE-5 | 3 | 0 | ⬜ |
| **Total** | | **55** | **0** | **⬜** |

---

## 3. Tarefas

### 0: Decisões e provas técnicas

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-39 | Obter do PO as decisões D1 a D14 | Lev. §12 | ⬜ | — |
| FC-40 | Confirmar com o SmartCoreHub: escape, tamanho máximo, idempotência e retenção; envio de homologação só com D12 | BE §3.0 | ⬜ | — |
| FC-41 | Spike do editor: build, DOMPurify, rede, CSP, acessibilidade e tamanho | FE §2.0 | ⬜ | — |

### BE-1: Contratos, opções e localização

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-01 | `ContactSupportOptions` com validação de faixas | BE §3.1 | ⬜ | — |
| FC-02 | Enum `ContactSupportCategory` com nomes JSON explícitos | BE §3.1 | ⬜ | — |
| FC-03 | DTOs de `Contact` | BE §3.1 | ⬜ | — |
| FC-42 | Validador FluentValidation do envio | BE §3.1 | ⬜ | — |
| FC-04 | Resx nos 3 idiomas, `ContactMessageKeys` e prefixo `Contact.` no `ValidationMessageService` | BE §3.1 | ⬜ | — |
| FC-05 | Políticas `contact-submit` e `contact-challenge` no código e no `appsettings.json` | BE §3.1 | ⬜ | — |
| FC-43 | Pacotes `Markdig` e `HtmlSanitizer` na gestão central, com licença e CVE conferidas | BE §3.1 | ⬜ | — |

### BE-2: Proteção e sanitização

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-06 | `ContactChallengeService` com assinatura de todos os campos | BE §3.2 | ⬜ | — |
| FC-07 | `ContactFingerprintService`: origem só por IP e conteúdo normalizado | BE §3.2 | ⬜ | — |
| FC-08 | `ContactSubmissionGuard`: reserva atômica 3/60 s, uso único do desafio e teto global | BE §3.2 | ⬜ | — |
| FC-09 | `ContactMarkdownRenderer`: pré-processamento, Markdig restrito e lista de permissão | BE §3.2 | ⬜ | — |

### BE-3: Envio, handlers e controller

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-11 | Envio de contato conforme D7, com 1 retentativa e 15 s no total | BE §3.3 | ⬜ | — |
| FC-12 | Query do desafio, Command de envio e handlers | BE §3.3 | ⬜ | — |
| FC-13 | `AddKcmContactSupport` na injeção de dependência | BE §3.3 | ⬜ | — |
| FC-14 | `ContactController` com limites, tamanho máximo e envelope padrão | BE §3.3 | ⬜ | — |
| FC-44 | Expor `Retry-After` no CORS e verificar o 429 do limitador | BE §3.3 | ⬜ | — |
| FC-15 | Template `kcm_ContactSupportMessage` e README dos templates | BE §3.3 | ⬜ | — |

### BE-4: Testes do backend

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-16 | Testes do guarda, inclusive 10 requisições simultâneas | BE §3.4 | ⬜ | — |
| FC-17 | Testes de desafio, origem e conteúdo, e Markdown | BE §3.4 | ⬜ | — |
| FC-18 | Testes de validador, handler, envio e controller | BE §3.4 | ⬜ | — |
| FC-45 | Testes de integração: limites, CORS, tamanho, logs e dependências | BE §3.4 | ⬜ | — |
| FC-19 | Build e testes em Release aprovados | BE §3.4 | ⬜ | — |

### CFG: Ambiente e documentação

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-10 | Repassar `ForwardedHeaders__KnownNetworks__0` nos scripts de deploy e conferir o IP em homologação | BE §3.5 | ⬜ | — |
| FC-46 | Variáveis de contato em compose, exemplo de ambiente, scripts e guias | BE §3.5 | ⬜ | — |
| FC-47 | Cadastrar o template no SmartCoreHub por ambiente | BE §3.5 | ⬜ | — |
| FC-48 | Atualizar `docs/README.md` e `docs/ARCHITECTURE.md` | BE §3.5 | ⬜ | — |

### FE-1: Categoria e i18n

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-20 | Enum e catálogo de categorias | FE §2.1 | ⬜ | — |
| FC-21 | `ContactCategorySelectComponent` (4+1) | FE §2.1 | ⬜ | — |
| FC-22 | Textos em `pages/contact/` nos 3 idiomas e registro no loader | FE §2.1 | ⬜ | — |
| FC-23 | Testes do componente | FE §2.1 | ⬜ | — |

### FE-2: Editor

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-24 | Dependências, `overrides`, CommonJS e bundle de estilo | FE §2.2 | ⬜ | — |
| FC-25 | `RichTextEditorComponent` (4+1) com carregamento dinâmico e `textarea` de reserva | FE §2.2 | ⬜ | — |
| FC-26 | Telemetria desligada, UML sem renderizador, gráfico sem URL e imagem bloqueada | FE §2.2 | ⬜ | — |
| FC-27 | Estilo nos 4 temas e no alto contraste | FE §2.2 | ⬜ | — |
| FC-28 | Tipos, factory e testes do editor | FE §2.2 | ⬜ | — |

### FE-3: Prova de trabalho

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-29 | Worker, factory, mapeamento no Jest e `solvePow` | FE §2.3 | ⬜ | — |
| FC-30 | `ContactChallengeFacade` com renovação e espera de 3 s | FE §2.3 | ⬜ | — |
| FC-49 | `ChallengeStatusComponent` (4+1) | FE §2.3 | ⬜ | — |
| FC-31 | Testes de `solvePow`, facade e componente | FE §2.3 | ⬜ | — |

### FE-4: Página, serviço e rotas

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-32 | `ContactApiService` com erros tipados | FE §2.4 | ⬜ | — |
| FC-50 | Interceptor: 429 e 503 tratados localmente sem aviso global | FE §2.4 | ⬜ | — |
| FC-33 | `ContactPageComponent` com as jornadas J1 a J8 | FE §2.4 | ⬜ | — |
| FC-34 | Rotas `/contact` e `/contato` | FE §2.4 | ⬜ | — |
| FC-51 | SEO: rota pública, canonical, título e descrição | FE §2.4 | ⬜ | — |
| FC-35 | Links no rodapé e na Ajuda | FE §2.4 | ⬜ | — |
| FC-52 | Política de Privacidade nos 3 idiomas (D11) | FE §2.4 | ⬜ | — |

### FE-5: Testes do frontend

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-36 | Testes de página, serviço e interceptor; ajuste dos specs afetados | FE §2.5 | ⬜ | — |
| FC-37 | Tipos, Prettier, i18n e documentos legais aprovados | FE §2.5 | ⬜ | — |
| FC-38 | `test:ci` e `build:prod` aprovados, com tamanho dos chunks registrado | FE §2.5 | ⬜ | — |

### FIM: Fechamento

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-53 | QA integrado com e-mail capturado: CA-01 a CA-19 e rede sem terceiros | Lev. §11 | ⬜ | — |
| FC-54 | Avaliação de UX nos 4 temas, desktop e celular (exige aprovação do PO) | Lev. §5.5 | ⬜ | — |
| FC-55 | Auditoria do `revisor` e commit manual do usuário | CLAUDE.md | ⬜ | — |

---

## 4. Decisões pendentes

Contexto e recomendação de cada uma no [Levantamento, seção 12](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-decisões-do-po).

| Código | Decisão | Bloqueia | Resposta |
|---|---|---|---|
| **D1** | Destinatário por ambiente | Publicação | Pendente |
| **D2** | E-mail de retorno e login sugerido | FE-4 | Pendente |
| **D3** | 5 plugins ou começar menor | FE-2 | Pendente |
| **D4** | Manter a página de sugestões do Tally | — | Pendente |
| **D5** | Dificuldade da prova de trabalho | — | Pendente |
| **D6** | Limite por IP | — | Pendente |
| **D7** | Serviço de e-mail atual ou separado | BE-3 | Pendente |
| **D8** | Tempo máximo de envio | BE-3 | Pendente |
| **D9** | Contadores em memória ou Redis | BE-2 | Pendente |
| **D10** | Idioma do e-mail e culturas do template | BE-3 | Pendente |
| **D11** | Política de Privacidade, aviso e retenção | Publicação | Pendente |
| **D12** | Envio de homologação | BE-3 | Pendente |
| **D13** | DOMPurify vulnerável no editor | FE-2 | Pendente |
| **D14** | Honeypot silencioso e teto global | BE-2 | Pendente |

---

## 5. Histórico

| Data | Versão | Registro |
|---|---|---|
| 26/12/2026 | 0.1 | Levantamento, planos e protótipo iniciais |
| 26/12/2026 | 0.2 | Revisão contra o código e os pacotes publicados; novas tarefas FC-39 a FC-55 e decisões D7 a D14 |
