# Plano de Implementação Frontend: Formulário de Contato

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.3 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status:** implementado (v0.5).  
**Mudança PO v0.5 (prevalece sobre os trechos da v0.4):** a mensagem segue como **texto simples** (`MessageText`), sem Markdig no envio e sem codificação HTML no KCM (o SmartCoreHub codifica). **Imagens desativadas** por padrão e recusadas pela API: são funcionalidade futura, dependente de anexo no SmartCoreHub ([melhoria](./MELHORIA_SMARTCOREHUB_ANEXOS.md)). Descrição de 20 a 10.000 caracteres do texto aparado, igual na tela e na API; cada variável é limitada a 16.384 (`CONTACT_DESCRIPTION_TOO_LONG`).
**Escopo:** SPA Angular 22, i18n nos 3 idiomas, SEO, editor rico e testes Jest.
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Protótipo](./prototipo-contato.html)

> Campos, contratos, códigos de erro e critérios de aceite estão no Levantamento (seções 5, 8 e 11) e não são repetidos aqui. Caminhos relativos a `frontend/src/app/`, salvo indicação.

---

## 1. Arquitetura

```mermaid
flowchart TD
  P["ContactPageComponent (smart)"] --> F["ContactChallengeFacade"]
  P --> A["ContactApiService"]
  F --> A
  F --> W["Web Worker da prova de trabalho"]
  P --> C["ContactCategorySelect (dumb)"]
  P --> E["RichTextEditor (dumb)"]
  P --> S["ChallengeStatus (dumb)"]
```

**Correção da versão 0.1:** o `PowChallengeComponent` chamava `ContactApiService`. Componentes de `shared/` não podem injetar serviços de feature (diretriz 4.3). A busca e a solução do desafio ficam na facade da feature; o componente só mostra o estado.

| Peça | Local | Injeta serviço? |
|---|---|:---:|
| `ContactCategorySelectComponent` | `shared/components/contact-category-select/` | Não |
| `RichTextEditorComponent` (encapsula o Toast UI) | `shared/components/rich-text-editor/` | Só a factory do editor |
| `ChallengeStatusComponent` | `features/contact/components/challenge-status/` | Não |
| `ContactPageComponent` | `features/contact/pages/contact-page/` | Sim |
| `ContactApiService`, `ContactChallengeFacade` | `features/contact/services/` | Sim |
| Worker e factory | `core/workers/` | Não se aplica |

O nome `RichTextEditor` descreve a função, e não a biblioteca, para permitir a troca por `textarea` (**D13**).

Todo componente segue o 4+1: `.ts`, `.html`, `.scss`, `.spec.ts` e `index.ts`, com `OnPush` e sem template inline.

---

## 2. Ondas

### 2.0 FE-0: spike do editor

Feito em cópia descartável, sem entrar no diff. Responde antes de FE-2:

1. O `build:prod` aceita os pacotes com TypeScript 6? Quais precisam de `allowedCommonJsDependencies` e de tipos próprios?
2. O editor funciona com DOMPurify corrigido via `overrides`? O `npm audit` fica limpo?
3. Com `usageStatistics: false`, a aba de rede fica sem requisições externas em todos os plugins?
4. É possível impedir que o gráfico busque URL?
5. O editor tem nome acessível, e dá para sair dele com o teclado?
6. Funciona sob a CSP do `nginx.conf`, que não permite `eval`? Os arquivos CommonJS contêm `new Function('return this')`, com alternativa em caso de erro.
7. Quanto pesa cada chunk?
8. O editor exibe prévia com endereço `blob:` sem que a sanitização a remova, nos dois modos de edição?
9. É possível tirar a opção de imagem por endereço e limpar imagens externas do conteúdo colado **antes** de o navegador buscá-las?

**Saída:** resultado registrado no checklist e decisão D3/D13. Se 2 ou 3 falhar, segue o `textarea`.

### 2.1 FE-1: categoria e i18n

**`ContactCategorySelectComponent`**

| Membro | Tipo | Padrão |
|---|---|---|
| `selectedCategory` | `input<ContactSupportCategory \| null>` | `null` |
| `excludedCategories` | `input<readonly ContactSupportCategory[]>` | `[]` |
| `disabled` | `input<boolean>` | `false` |
| `errorId` | `input<string \| null>` | `null` |
| `groupLabelId` | `input<string \| null>` | `null` |
| `required` | `input<boolean>` | `false` |
| `categoryChange` | `output<ContactSupportCategory>` | |
| `focus()` | método público (foca o campo) | |

- Enum e catálogo em `contact-support-category.enum.ts` e `contact-support-category.catalog.ts`, com chave de texto, descrição e ícone do `app-icon`.
- Campo fechado abre um painel com busca (ARIA `combobox` + `listbox`). Abre com `Enter`, `Espaço` ou setas; na busca, setas circulam sem escolher, `Home` e `End` ficam com o cursor do texto, `Enter` escolhe e `Esc` ou `Tab` fecham.

**i18n**
- Criar `src/assets/i18n/pages/contact/{pt-BR,en-US,es-ES}.json`.
- **Registrar o prefixo em `core/services/composite-translate.loader.ts`.** Sem isso, as chaves aparecem cruas na tela.
- Conferir `core/testing/i18n-bundles.fixtures.ts` e `scripts/check-i18n-keys.mjs`.
- Grupos de chaves: página, campos e ajudas, categorias, editor, verificação, erros por código, sucesso, bloqueio com `{{seconds}}`, sem conexão e descarte.
- Rodapé em `common/`; título e descrição de busca em `pages/seo/`; link em `pages/info/help/`.

### 2.2 FE-2: editor

**`RichTextEditorComponent`**

| Membro | Tipo | Observação |
|---|---|---|
| `value` | `input<string>` | Markdown; não reescrever quando for igual ao conteúdo atual, para não mover o cursor |
| `locale` | `input<string>` | `pt-BR`, `en-US` ou `es-ES` |
| `dark` | `input<boolean>` | Vem de `ThemeService.isDark` na página |
| `maxLength` | `input<number>` | 10.000 |
| `images` | `input<RichTextImageOptions \| null>` | `null` desliga imagens |
| `disabled`, `labelId`, `describedById`, `invalid` | `input` | Acessibilidade |
| `valueChange` | `output<string>` | |
| `imageRejected` | `output<RichTextImageRejection>` | Motivo: desligada, tipo, tamanho ou quantidade |
| `ready`, `loadFailed` | `output<void>` | Falha ativa o `textarea` |

**Criação**
- `afterNextRender`, com `import()` do núcleo e dos plugins por um `InjectionToken` (`RICH_TEXT_EDITOR_LOADER`), no padrão de `PDF_MAKER_LOADER`. Facilita o teste.
- Opções obrigatórias: `usageStatistics: false`, `hooks.addImageBlobHook` próprio (abaixo) e links com `rel="noopener noreferrer"`.
- `destroy()` no `DestroyRef`. Se o componente for destruído durante o carregamento, não criar a instância.
- Troca de idioma ou tema recria a instância preservando o Markdown, se o spike mostrar que não há troca ao vivo.

**Imagens**

Regras na seção 5.6 do Levantamento.

- **Configuração:** bloco `contactForm.images` no `ui-behavior.json`, com `enabled: false` por padrão (v0.5), lido por `UI_BEHAVIOR_CONFIG`. A página junta esse valor ao `imagesEnabled` da API e passa o resultado ao editor; o componente não lê configuração.
- Arquivos a alterar em `core/config/`: `ui-behavior.json`, `ui-behavior.schema.json` (bloco obrigatório, tipos, mínimos e máximos), `ui-behavior.config.ts`, `README.md` e os dois specs. Em `scripts/ui-behavior-config-updater.js`, incluir `KCM_CONTACT_IMAGES_ENABLED`. O script hoje trata bloco e campo em um nível; a chave aninhada exige adaptá-lo.
- **Bloqueado (`enabled: false`):** sem botão; o hook recusa colar e arrastar e emite `imageRejected`.
- **Permitido (futuro):** botão próprio que só abre arquivos, com `accept="image/png,image/jpeg,image/webp"`. A janela padrão do editor, que aceita endereço externo, não é usada.
- **Preparo:** conferir os primeiros bytes, decodificar com `createImageBitmap`, reduzir ao `maxDimensionPx`, recriar em `canvas` e baixar a qualidade até caber em `maxTotalBytes`. Se não couber, recusar com o limite na mensagem.
- **Prévia:** `URL.createObjectURL`, já permitida pelo `img-src` do Nginx. Revogar ao remover a imagem e ao destruir.
- **Envio:** trocar cada endereço `blob:` por `kcm-image:<n>`, na ordem do texto, e enviar só imagens ainda presentes nele. Contar os 10.000 caracteres após a troca.
- **Colagem de HTML:** remover imagens externas e base64 antes de inserir.
- **Acessibilidade:** pedir descrição da imagem, anunciar inclusão, recusa e remoção, e permitir remover pelo teclado.
- **Editor reserva (`textarea`):** sem imagens.

**Plugins**

| Plugin | Configuração |
|---|---|
| Código | Versão sem `-all`; registrar JSON, JavaScript, HTML e shell |
| Cor | Paleta com contraste válido nos temas claro e escuro |
| Célula mesclada | Padrão |
| Gráfico | Só se o spike garantir que não há busca por URL |
| UML | Renderizador **não** registrado; botão insere bloco de código |

**Estilo**
- CSS do editor em bundle separado do `angular.json` (`inject: false`), carregado com o componente. Dentro do `.scss`, poderia estourar o limite de 24 kB.
- Ajustes com `--kcm-surface-card`, `--kcm-surface-elevated`, `--kcm-border-color`, `--kcm-text-primary` e `--kcm-accent-primary`.
- `.toastui-editor-dark` em `dark-mono` e `dark-red`. Verificar o alto contraste à parte.

**Dependências**
- Versões do Levantamento, seção 5.2, conferidas de novo na instalação e registradas no conjunto homologado de `docs/SonarAndUpdate/Frontend/UpdatePackages/`.

### 2.3 FE-3: prova de trabalho

- `core/workers/pow-solver.worker.ts`, já coberto pelo `tsconfig.worker.json`.
- `core/workers/pow-solver-worker.factory.ts` com `InjectionToken`, igual a `BACKGROUND_TASK_WORKER_FACTORY`. Incluir o mock no `moduleNameMapper` do `jest.config.js`, porque o Jest não executa `import.meta.url`.
- Função pura `solvePow(salt, challenge, maxNumber, signal)` testável fora do worker. Sem worker, roda em lotes, devolvendo o controle à tela.
- `crypto.subtle` só existe em HTTPS ou localhost, e chamá-lo milhares de vezes tem custo. Medir em celular simples; se passar de 3 s, reduzir `maxNumber`.

**`ContactChallengeFacade`** (provida na rota)

| Estado | Entra quando | Sai para |
|---|---|---|
| `idle` | Página aberta | `loading`, na primeira interação |
| `loading` | Buscando desafio | `solving` ou `error` |
| `solving` | Worker ativo | `verified` ou `error` |
| `verified` | Número encontrado | `loading`, 60 s antes de expirar ou após o uso |
| `error` | Rede, 429 ou worker | `loading`, por ação da pessoa |

- `getSolutionForSubmit()` espera o que faltar para 3 s de idade, medidos com `performance.now()` desde o recebimento.
- Cada solução é usada uma vez. Após **qualquer** resposta do POST, pedir outro desafio.
- Cancelar worker e temporizadores ao sair. Pausar a renovação com a aba oculta e retomar na volta.

### 2.4 FE-4: página, serviço e rotas

**`ContactApiService`**
- `getChallenge()` e `submit(payload, images)`, em `FormData`, sem definir `Content-Type` à mão, com `API_BASE_URL`, `ApiServiceResponse<T>` e `Accept-Language`, no padrão de `account-api.service.ts`.
- Converte o erro em tipo próprio: `validation`, `challenge`, `duplicate`, `rateLimited`, `tooLarge`, `unavailable` ou `offline`.
- Tempo de espera: `data.retryAfterSeconds`; depois `Retry-After`, com `parseRetryAfterMs`; por fim, 60 s.

**Interceptor global.** `resilience.interceptor.ts` mostraria "manutenção" para o app inteiro quando só o e-mail falhar. Criar um `HttpContextToken` que marca a requisição como tratada localmente. Com ele, 429 e 503 não acionam o aviso global; status 0 e sucesso continuam registrados. Atualizar o spec e garantir que as outras chamadas não mudem.

**`ContactPageComponent`**
- Reactive Forms, como nos formulários de `features/dashboard/components/auth-*`.
- Estado com signals: `status` (`editing`, `submitting`, `success`, `blocked`, `failed`) e `secondsLeft`.
- Um envio por vez.
- Erros aparecem ao sair do campo ou ao enviar.
- "Usar meu login" só para autenticados, preenchendo por ação da pessoa.
- Contagem calculada pelo horário final, para continuar correta com a aba em segundo plano.
- Guard `canDeactivate` se houver texto não enviado.
- Aviso de privacidade fixo, com link para `/privacy`.
- Uma coluna no celular; em telas largas, nome e e-mail lado a lado. Botão de envio visível com o teclado virtual aberto.

**Rotas e navegação**

| Arquivo | Alteração |
|---|---|
| `core/routes/app-routes.config.ts` | `contact` em `SEGMENTS`, `URLS`, `COMMANDS` e `TITLES` |
| `app.routes.ts` | `/contact` e `/contato`, lazy, antes do curinga |
| `core/seo/public-seo-routes.json` | Entrada `/contact`, indexável |
| `core/seo/seo-routes.config.ts` | Alias `/contato` com canonical em `/contact` |
| `layouts/shell-footer.config.ts` | Item `contact` após `help`, com `testId` |
| `features/info/pages/help-page/` | Link para o contato |
| `src/assets/i18n/pages/info/privacy/` | Citar o canal (texto do `redator`, com `legal:docs:check`) |

**Specs afetados:** rotas, SEO (gerador, configuração e paridade), rodapé, ajuda, privacidade e interceptor.

### 2.5 FE-5: testes e validação

| Spec | Casos principais |
|---|---|
| Categoria | Abrir e fechar, 10 opções, clique, teclado, busca com e sem acento e sem resultado, exclusão, desabilitado, ARIA |
| Editor | **`usageStatistics: false`**, plugin UML sem renderizador, imagem ligada e desligada, tipo falso, limite, colagem com imagem externa, `revokeObjectURL`, falha aciona `textarea`, destruição durante o carregamento |
| Configuração | Imagem permitida no JSON padrão, JSON conforme o schema, valor inválido falha, variável de ambiente sobrescreve |
| `solvePow` | Encontra, não encontra e cancela |
| Facade | Renovação, espera de 3 s, uso único, limpeza ao sair |
| API | Cada código da seção 8.3 do Levantamento, inclusive 429 sem corpo |
| Interceptor | Requisição marcada não aciona aviso; as demais, sim |
| Página | Jornadas J1 a J8, clique duplo, foco no erro e no sucesso, idioma sem perda de texto |

Usar `HttpTestingController`, temporizadores falsos e `fixture.componentRef.setInput(...)`. O editor real não roda no `jsdom`; o que só ele mostra fica para o `qa` no navegador: rede sem terceiros, teclado, temas e leitor de tela.

```powershell
# em frontend/
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run legal:docs:check
npm.cmd run test:ci
npm.cmd run build:prod
```

---

## 3. Riscos

| Risco | Mitigação |
|---|---|
| Biblioteca com pouca manutenção e dependência vulnerável | Spike antes, componente trocável e `textarea` pronto |
| Produção no Static Web Apps sem CSP | Teste de `usageStatistics` e conferência de rede; CSP em demanda própria |
| `connect-src` do Nginx não inclui o endereço de API usado em produção | Se o Nginx for usado com API em outra origem, testar o envio ali |
| Autocompletar preenche o honeypot e a mensagem some em silêncio | `autocomplete="off"`, campo fora da tela e teste com gerenciador de senhas |

**Reversão:** remover rotas, item do rodapé e entrada de SEO. Nada fica salvo no navegador.
