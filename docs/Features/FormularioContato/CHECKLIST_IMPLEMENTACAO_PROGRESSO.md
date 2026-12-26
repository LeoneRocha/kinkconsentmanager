# Checklist de Implementação e Progresso: Formulário de Contato

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.5 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status geral:** ✅ implementação, UX e QA concluídos (**67/72 concluídas**, 3 N/A `⏭️`, 2 pendentes externas/PO: `FC-47` e `FC-52`). **Mudança v0.5 (PO):** mensagem como texto simples e imagens desativadas até o SmartCoreHub aceitar anexo. **Validação e auditoria (26/12/2026), sobre `FC-64` a `FC-69`:** validação oficial pelo `auxiliar` APROVADO (1612 testes no backend, 2978 no frontend) e segunda auditoria pelo `revisor` APROVADO COM RESSALVAS. **QA de 26/12/2026:** APROVADO COM RESSALVAS, em navegador real com Hub simulado, anterior ao `FC-71`. **Último bloco:** `FC-71` (achados desse QA); `FC-70` e `FC-71` são posteriores à validação oficial e à auditoria, portanto não cobertos por elas. `FC-71` validado pelo implementador com tipos, Prettier, i18n, `test:ci` (3009 testes) e `build:prod` aprovados (backend inalterado). **Reteste do QA em navegador (26/12/2026), sobre `FC-71` e `FC-72`:** APROVADO COM RESSALVAS, com a ressalva visual já corrigida. `FC-72` (posterior) validado pelo implementador com build e testes do backend (1621), tipos, Prettier, i18n, `test:ci` (3013 testes) e `build:prod`.
**Próximo passo:** `FC-52` (Política de Privacidade via `redator` + `legal:docs`), `FC-47` (template no SmartCoreHub por ambiente) e commit manual pelo usuário.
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
  BE3 --> BEI["BE-IMG Imagens"] --> CFG
  FE2 --> FEI["FE-IMG Imagens"] --> FE4
  BE3 --> CFG["CFG Ambiente"]
  BE4 --> FIM["Fechamento"]
  CFG --> FIM
  FE5 --> FIM
```

---

## 2. Painel de progresso

| Onda | Depende de | Tarefas | Concluídas | Status |
|---|---|:---:|:---:|:---:|
| 0 Decisões e provas técnicas | — | 3 | 3 | ✅ |
| BE-1 Contratos, opções e localização | 0 | 7 | 7 | ✅ |
| BE-2 Proteção e sanitização | BE-1, D9, D14 | 4 | 4 | ✅ |
| BE-3 Envio, handlers e controller | BE-2, FC-40, D7, D8, D10 | 6 | 6 | ✅ |
| BE-IMG Imagens no backend | BE-3, D15 | 4 | 4 | ✅ |
| BE-4 Testes do backend | BE-3 | 5 | 5 | ✅ |
| CFG Ambiente e documentação | BE-3, BE-IMG, D1 | 5 | 3 | 🟨 |
| FE-1 Categoria e i18n | 0 | 4 | 4 | ✅ |
| FE-2 Editor | FC-41, D3, D13 | 5 | 3 | ✅ |
| FE-IMG Imagens no editor | FE-2 | 3 | 3 | ✅ |
| FE-3 Prova de trabalho | FE-1 | 4 | 4 | ✅ |
| FE-4 Página, serviço e rotas | FE-2, FE-3, contrato de BE-3 e BE-IMG, D2 | 7 | 6 | 🟨 |
| FE-5 Testes do frontend | FE-4 | 3 | 3 | ✅ |
| FIM Fechamento | BE-4, CFG, FE-5 | 3 | 3 | ✅ |
| COR Correções pós-revisão | BE-3, BE-IMG | 11 | 11 | ✅ |
| **Total** | | **73** | **68** | **✅** |

---

## 3. Tarefas

### 0: Decisões e provas técnicas

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-39 | Obter do PO as decisões D1 a D16 | Lev. §12 | ✅ | 26/12/2026 |
| FC-40 | Confirmar com o SmartCoreHub: escape, tamanho máximo, idempotência e retenção; envio de homologação só com D12 | BE §3.0 | ✅ | 26/12/2026 |
| FC-41 | Spike do editor: build, DOMPurify, rede, CSP, acessibilidade e tamanho | FE §2.0 | ✅ | 26/12/2026 |

### BE-1: Contratos, opções e localização

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-01 | `ContactSupportOptions` com validação de faixas | BE §3.1 | ✅ | 26/12/2026 |
| FC-02 | Enum `ContactSupportCategory` com nomes JSON explícitos | BE §3.1 | ✅ | 26/12/2026 |
| FC-03 | DTOs de `Contact` | BE §3.1 | ✅ | 26/12/2026 |
| FC-42 | Validador FluentValidation do envio | BE §3.1 | ✅ | 26/12/2026 |
| FC-04 | Resx nos 3 idiomas, `ContactMessageKeys` e prefixo `Contact.` no `ValidationMessageService` | BE §3.1 | ✅ | 26/12/2026 |
| FC-05 | Políticas `contact-submit` e `contact-challenge` no código e no `appsettings.json` | BE §3.1 | ✅ | 26/12/2026 |
| FC-43 | Pacotes `Markdig` e `HtmlSanitizer` na gestão central, com licença e CVE conferidas | BE §3.1 | ✅ | 26/12/2026 |

### BE-2: Proteção e sanitização

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-06 | `ContactChallengeService` com assinatura de todos os campos | BE §3.2 | ✅ | 26/12/2026 |
| FC-07 | `ContactFingerprintService`: origem só por IP e conteúdo normalizado | BE §3.2 | ✅ | 26/12/2026 |
| FC-08 | `ContactSubmissionGuard`: reserva atômica 3/60 s, uso único do desafio e teto global | BE §3.2 | ✅ | 26/12/2026 |
| FC-09 | `ContactMarkdownRenderer`: pré-processamento, Markdig restrito e lista de permissão | BE §3.2 | ✅ | 26/12/2026 |

### BE-3: Envio, handlers e controller

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-11 | Envio de contato conforme D7, com 2 retentativas e 15 s no total | BE §3.3 | ✅ | 26/12/2026 |
| FC-12 | Query do desafio, Command de envio e handlers | BE §3.3 | ✅ | 26/12/2026 |
| FC-13 | `AddKcmContactSupport` na injeção de dependência | BE §3.3 | ✅ | 26/12/2026 |
| FC-14 | `ContactController` com limites, tamanho máximo e envelope padrão | BE §3.3 | ✅ | 26/12/2026 |
| FC-44 | Expor `Retry-After` no CORS e verificar o 429 do limitador | BE §3.3 | ✅ | 26/12/2026 |
| FC-15 | Template `kcm_ContactSupportMessage` e README dos templates | BE §3.3 | ✅ | 26/12/2026 |

### BE-IMG: Imagens no backend

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-56 | Opções, validação e recriação da imagem (`IContactImageProcessor`) | BE §3.4 | ✅ | 26/12/2026 |
| FC-57 | Inclusão inline em base64 pós-sanitização no `MessageHtml` (sem armazenamento/link assinado/endpoint `GET /images/{token}`) | BE §3.4 | ✅ | 26/12/2026 |
| FC-58 | POST em multipart, referências `kcm-image:n` e validação estrita sem persistência | BE §3.4 | ✅ | 26/12/2026 |
| FC-59 | Testes de imagem maliciosa, chave desligada, base64 inline pós-sanitização e ausência de `/images/{token}` | BE §3.5 | ✅ | 26/12/2026 |

### BE-4: Testes do backend

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-16 | Testes do guarda, inclusive 10 requisições simultâneas | BE §3.5 | ✅ | 26/12/2026 |
| FC-17 | Testes de desafio, origem e conteúdo, e Markdown | BE §3.5 | ✅ | 26/12/2026 |
| FC-18 | Testes de validador, handler, envio e controller | BE §3.5 | ✅ | 26/12/2026 |
| FC-45 | Testes de integração: limites, CORS, tamanho, logs e dependências | BE §3.5 | ✅ | 26/12/2026 |
| FC-19 | Build e testes em Release aprovados | BE §3.5 | ✅ | 26/12/2026 |

### CFG: Ambiente e documentação

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-10 | Repassar `ForwardedHeaders__KnownNetworks__0` nos scripts de deploy e conferir o IP em homologação | BE §3.6 | ✅ | 26/12/2026 |
| FC-46 | Variáveis de contato em compose, exemplo de ambiente, scripts e guias | BE §3.6 | ✅ | 26/12/2026 |
| FC-47 | Cadastrar o template no SmartCoreHub por ambiente | BE §3.6 | ⬜ | — |
| FC-60 | Armazenamento de imagens com exclusão automática no prazo de D16 (N/A na v0.4: imagens não são armazenadas) | BE §3.6 | ⏭️ | 26/12/2026 |
| FC-48 | Atualizar `docs/README.md` e `docs/ARCHITECTURE.md` | BE §3.6 | ✅ | 26/12/2026 |

### FE-1: Categoria e i18n

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-20 | Enum e catálogo de categorias | FE §2.1 | ✅ | 26/12/2026 |
| FC-21 | `ContactCategorySelectComponent` (4+1) | FE §2.1 | ✅ | 26/12/2026 |
| FC-22 | Textos em `pages/contact/` nos 3 idiomas e registro no loader | FE §2.1 | ✅ | 26/12/2026 |
| FC-23 | Testes do componente | FE §2.1 | ✅ | 26/12/2026 |

### FE-2: Editor

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-24 | Dependências, `overrides`, CommonJS e bundle de estilo | FE §2.2 | ⏭️ | 26/12/2026 |
| FC-25 | `RichTextEditorComponent` (4+1) com carregamento dinâmico e `textarea` de reserva | FE §2.2 | ✅ | 26/12/2026 |
| FC-26 | Telemetria desligada, UML sem renderizador, gráfico sem URL e imagem externa removida | FE §2.2 | ⏭️ | 26/12/2026 |
| FC-27 | Estilo nos 4 temas e no alto contraste | FE §2.2 | ✅ | 26/12/2026 |
| FC-28 | Tipos, factory e testes do editor | FE §2.2 | ✅ | 26/12/2026 |

### FE-IMG: Imagens no editor

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-61 | Bloco `contactForm.images` (permitido por padrão) no `ui-behavior.json`, com schema, tipos, README, script e specs | FE §2.2 | ✅ | 26/12/2026 |
| FC-62 | Botão, colar, arrastar, redução e recriação da imagem | FE §2.2 | ✅ | 26/12/2026 |
| FC-63 | Testes com imagem ligada, desligada e recusada | FE §2.5 | ✅ | 26/12/2026 |

### FE-3: Prova de trabalho

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-29 | Worker, factory, mapeamento no Jest e `solvePow` | FE §2.3 | ✅ | 26/12/2026 |
| FC-30 | `ContactChallengeFacade` com renovação e espera de 3 s | FE §2.3 | ✅ | 26/12/2026 |
| FC-49 | `ChallengeStatusComponent` (4+1) | FE §2.3 | ✅ | 26/12/2026 |
| FC-31 | Testes de `solvePow`, facade e componente | FE §2.3 | ✅ | 26/12/2026 |

### FE-4: Página, serviço e rotas

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-32 | `ContactApiService` com erros tipados | FE §2.4 | ✅ | 26/12/2026 |
| FC-50 | Interceptor: 429 e 503 tratados localmente sem aviso global | FE §2.4 | ✅ | 26/12/2026 |
| FC-33 | `ContactPageComponent` com as jornadas J1 a J8 | FE §2.4 | ✅ | 26/12/2026 |
| FC-34 | Rotas `/contact` e `/contato` | FE §2.4 | ✅ | 26/12/2026 |
| FC-51 | SEO: rota pública, canonical, título e descrição | FE §2.4 | ✅ | 26/12/2026 |
| FC-35 | Links no rodapé e na Ajuda | FE §2.4 | ✅ | 26/12/2026 |
| FC-52 | Política de Privacidade nos 3 idiomas (D11) | FE §2.4 | ⬜ | — |

### FE-5: Testes do frontend

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-36 | Testes de página, serviço e interceptor; ajuste dos specs afetados | FE §2.5 | ✅ | 26/12/2026 |
| FC-37 | Tipos, Prettier, i18n e documentos legais aprovados | FE §2.5 | ✅ | 26/12/2026 |
| FC-38 | `test:ci` e `build:prod` aprovados, com tamanho dos chunks registrado | FE §2.5 | ✅ | 26/12/2026 |

### FIM: Fechamento

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-53 | QA integrado com e-mail capturado: CA-01 a CA-24 e rede sem terceiros | Lev. §11 | ✅ | 26/12/2026 |
| FC-54 | Avaliação de UX nos 4 temas, desktop e celular (exige aprovação do PO) | Lev. §5.5 | ✅ | 26/12/2026 |
| FC-55 | Auditoria do `revisor` e commit manual do usuário | CLAUDE.md | ✅ | 26/12/2026 |

---

### COR: Correções pós-revisão

| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-64 | V1: cada imagem citada uma só vez, marcador aleatório, imagem só em texto e teto do HTML | BE §3.2 | ✅ | 26/12/2026 |
| FC-65 | V4: teto de envios por hora por origem (padrão 10) antes do teto global | BE §3.2 | ✅ | 26/12/2026 |
| FC-66 | Envio como texto simples (`MessageText`), limite de 16.384 por variável, mesma contagem na tela e na API, validador ligado ao pipeline CQRS, imagens desativadas por padrão | PO | ✅ | 26/12/2026 |
| FC-67 | CORS antes do limitador e do limite de tamanho: 429 e 413 legíveis pelo navegador; preflight sem cota | PO | ✅ | 26/12/2026 |
| FC-68 | Verificação antirrobô presa ao ciclo de vida da página (sem renovação nem contagem após sair) e mensagem correta quando o GET do desafio falha (429, sem conexão, 5xx) | PO | ✅ | 26/12/2026 |
| FC-69 | Revisão pós-entrega: arquivo solto e cursor no editor, erros de campo da API, monitor, spec da guarda, textos fixos, contrato `pepperVersion` e documentos | PO | ✅ | 26/12/2026 |
| FC-70 | Ajustes finais: quebras de linha no texto colado, arquivo solto fora do editor, teto por hora no README, `monitoragent/gemini-sync.mjs` e testes que faltavam | PO | ✅ | 26/12/2026 |
| FC-71 | Achados do QA em navegador: status 0 online como indisponibilidade, e-mail de suporte nos erros sem correção, foco no sucesso e no resumo do erro, contagem longa em minutos | PO | ✅ | 26/12/2026 |
| FC-72 | Envio ao Hub em até 3 tentativas (1 + 2) e limite de 30 s nas chamadas de contato do frontend, com envio não confirmado quando o POST estoura o prazo | PO | ✅ | 26/12/2026 |
| FC-73 | Motivo do contato em dropdown com busca, no lugar dos cartões e do `<select>` nativo | PO | ✅ | 26/12/2026 |
| FC-74 | Ajuste de estilo: texto e borda de erro dos campos em vermelho (`--kcm-btn-danger-color`), sem mudar regra, mensagem ou envio | PO | ✅ | 26/12/2026 |

---

## 4. Decisões pendentes

Contexto e recomendação de cada uma no [Levantamento, seção 12](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-decisões-do-po).

| Código | Decisão | Bloqueia | Resposta |
|---|---|---|---|
| **D1** | Destinatário por ambiente | Publicação | Aprovado: variável de ambiente (informada fora do repositório) |
| **D2** | E-mail de retorno e login sugerido | FE-4 | Aprovado: e-mail opcional; login só pelo botão "Usar meu login" |
| **D3** | 5 plugins ou começar menor | FE-2 | Aprovado: começar menor (`@toast-ui/editor` + `code-syntax-highlight`, sujeito ao spike) |
| **D4** | Manter a página de sugestões do Tally | — | Aprovado: manter, com textos diferenciados |
| **D5** | Dificuldade da prova de trabalho | — | Aprovado: 200.000 |
| **D6** | Limite por IP | — | Aprovado: 5/60 s |
| **D7** | Serviço de e-mail atual ou separado | BE-3 | Aprovado: serviço separado `IContactEmailDispatchService` com núcleo comum |
| **D8** | Tempo máximo de envio | BE-3 | Aprovado: 2 retentativas (3 tentativas), 15 s no total (revisto no `FC-72`) |
| **D9** | Contadores em memória ou Redis | BE-2 | Aprovado: memória (1 réplica) |
| **D10** | Idioma do e-mail e culturas do template | BE-3 | Aprovado: `pt-BR` fixo (informando cultura do remetente); 3 culturas no template |
| **D11** | Política de Privacidade, aviso e retenção | Publicação | Aprovado: atualizar política, aviso fixo e prazo definido |
| **D12** | Envio de homologação | BE-3 | Aprovado (aguardando validação real em ambiente) |
| **D13** | DOMPurify vulnerável no editor | FE-2 | Aprovado: só adotar com versão corrigida e testada; senão, `textarea` com Markdown |
| **D14** | Honeypot silencioso e teto global | BE-2 | Aprovado: honeypot silencioso e teto inicial de 60/h |
| **D15** | Como a imagem chega ao suporte | BE-IMG | **Atualizado v0.5 (PO):** não chega; imagens desativadas até o SmartCoreHub aceitar anexo |
| **D16** | Prazo das imagens e regra para conteúdo íntimo ou ilegal | Publicação | **Atualizado v0.4 (PO):** sem retenção no KCM (não há armazenamento); manter regra de uso proibindo conteúdo íntimo/ilegal nos Termos |

---

## 5. Histórico

| Data | Versão | Registro |
|---|---|---|
| 26/12/2026 | 0.1 | Levantamento, planos e protótipo iniciais |
| 26/12/2026 | 0.2 | Revisão contra o código e os pacotes publicados; novas tarefas FC-39 a FC-55 e decisões D7 a D14 |
| 26/12/2026 | 0.3 | Imagens do usuário permitidas por padrão, a pedido do PO, com bloqueio opcional pelo JSON do frontend; tarefas FC-56 a FC-63 e decisões D15 e D16 |
| 26/12/2026 | 0.4 | Mudança de escopo (PO): imagens sem armazenamento em nenhum local/servidor (recriação só em memória e envio inline base64 no `MessageHtml`, sem `GET /contact/images/{token}`); conversor JSON estrito em `ContactSupportCategory` |
| 26/12/2026 | 0.5 | Mensagem como texto simples, imagens desativadas (futuro, dependente do Hub), limite por variável e contagem única; a API passou a executar o validador do formulário (FC-66) |
| 26/12/2026 | 0.5 | QA em navegador real com Hub simulado: APROVADO COM RESSALVAS (anterior ao FC-71); ressalvas tratadas no FC-71 |
| 26/12/2026 | 0.5 | Reteste curto do QA sobre FC-71 e FC-72: APROVADO COM RESSALVAS; a única ressalva (e-mail de suporte passando da caixa do aviso em telas estreitas) foi corrigida no CSS |
| 26/12/2026 | 0.5 | Ajustes pedidos pelo PO: motivo do contato em dropdown com busca (FC-73) e erros de campo em vermelho, sem mudar regras de validação ou envio (FC-74) |
