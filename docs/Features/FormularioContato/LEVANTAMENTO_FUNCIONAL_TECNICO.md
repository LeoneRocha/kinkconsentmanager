# Formulário de Contato: Levantamento Funcional e Técnico

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.4 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status:** implementado (v0.5).  
**Mudança PO v0.5 (prevalece sobre os trechos da v0.4):** a mensagem segue como **texto simples** (`MessageText`), sem Markdig no envio e sem codificação HTML no KCM (o SmartCoreHub codifica). **Imagens desativadas** por padrão e recusadas pela API: são funcionalidade futura, dependente de anexo no SmartCoreHub ([melhoria](./MELHORIA_SMARTCOREHUB_ANEXOS.md)). Descrição de 20 a 10.000 caracteres do texto aparado, igual na tela e na API; cada variável é limitada a 16.384 (`CONTACT_DESCRIPTION_TOO_LONG`).
**Documentos:** [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Protótipo](./prototipo-contato.html)

Este documento define **o que** a feature faz, as regras e os contratos. Os planos definem **como** implementar. Em divergência de contrato, vale a seção 8 deste documento.

**Como ler as afirmações:** sem marca, o fato foi conferido no código ou no pacote publicado. **[A confirmar]** indica inferência que precisa de teste antes de virar premissa.

---

## 1. Visão geral

Página pública de **Contato**, para visitantes e usuários autenticados, que envia uma mensagem estruturada por e-mail à equipe de suporte, sem formulário externo e sem rastreamento de terceiros.

### 1.1 Objetivos

1. Formulário nativo em `/contact` (alias `/contato`), nos 4 temas do KCM (`sober`, `light`, `dark-mono`, `dark-red`), no alto contraste e em `pt-BR`, `en-US` e `es-ES`.
2. Categoria de suporte em componente isolado e reutilizável, guiado por enum e i18n.
3. Descrição com texto rico (`@toast-ui/editor` e os 5 plugins solicitados), com telemetria desligada e sanitização no backend.
4. Envio pela infraestrutura existente (`AccountEmailDispatchService`, sobre o `INotificationDispatchClient` do SmartCoreHub).
5. Imagens do usuário no editor, **permitidas por padrão** e bloqueáveis pelo JSON de configuração do frontend, com barreiras contra código malicioso.
6. Proteção contra bots e envio repetido: **no máximo 3 envios do mesmo conteúdo, pela mesma origem, em 60 segundos**. O 4º é bloqueado.

### 1.2 Fora do escopo

- Tickets, CRM, histórico ou painel de mensagens.
- Anexos que não sejam imagem (PDF, vídeo, documentos), SVG, GIF e imagem por endereço externo.
- Cópia automática ao remetente, que permitiria usar o formulário para enviar e-mail a terceiros.
- Rascunho salvo no navegador: o texto pode conter dado íntimo.
- Substituir o `support-feedback-page` (ver 1.3).

### 1.3 Relação com a página de sugestões existente

`features/support/pages/support-feedback-page` (`/support/feedback`) é um embed do Tally protegido por senha, controlado por `environment.supportFeedback.enabled`. O Contato é um canal separado, público e nativo. Os dois ficam na coluna `support` do rodapé; os textos devem deixar clara a diferença (decisão **D4**).

---

## 2. Estado atual do código

| Área | Situação | Onde |
|---|---|---|
| Stack do frontend | Angular 22, Material 22, `@ngx-translate/core` 18, TypeScript 6.0, Jest 30 | `frontend/package.json` |
| Build | `@angular/build:application`; budget inicial de 1,5 MB (aviso) e 3 MB (erro); estilo de componente de 12 kB (aviso) e 24 kB (erro) | `frontend/angular.json` |
| Rotas | `APP_ROUTE_SEGMENTS`, `APP_ROUTE_URLS`, `APP_ROUTE_COMMANDS` e `APP_ROUTE_TITLES`. O alias em português é uma segunda entrada que carrega a mesma página, não um redirect | `frontend/src/app/core/routes/app-routes.config.ts`; `frontend/src/app/app.routes.ts` |
| SEO | Rotas públicas em JSON, com testes de paridade e gerador de sitemap | `frontend/src/app/core/seo/public-seo-routes.json` |
| Rodapé | `SHELL_FOOTER_COLUMNS`, coluna `support` com `about`, `help` e `feedback` | `frontend/src/app/layouts/shell-footer.config.ts` |
| i18n | Cada pasta de bundle precisa estar listada no loader; arquivo novo não é carregado sozinho | `frontend/src/app/core/services/composite-translate.loader.ts` |
| Temas | `ThemeService` expõe `theme`, `activePreset` e `isDark` como signals | `frontend/src/app/core/services/theme.service.ts` |
| Erros HTTP | O interceptor global transforma **qualquer** 429 em aviso de limite e **qualquer** 503 em aviso de manutenção do app inteiro | `frontend/src/app/core/interceptors/resilience.interceptor.ts` |
| Web Worker | Já há worker, factory por `InjectionToken` e mapeamento no Jest | `frontend/src/app/core/workers/`; `frontend/jest.config.js` |
| CSP | Existe no Nginx. A configuração do Azure Static Web Apps **não define CSP** | `frontend/nginx.conf`; `frontend/public/staticwebapp.config.json` |
| Envio de e-mail | HTTP síncrono dentro da requisição, com Polly. Não registra destinatário nem variáveis em log | `backend/Core/KinkConsentManager.Core/Service/Notifications/AccountEmailDispatchService.cs` |
| Retentativas | 3 retentativas com atraso linear de 15 s e timeout de 30 s por tentativa: **até cerca de 210 s no pior caso** | `backend/APIs/KinkConsentManager.API/appsettings.json` |
| Cache | `IResilientMultiTierCacheService` só tem `TryGetAsync`, `SetAsync` e `InvalidateAsync`: **sem operação atômica** e sem TTL por chamada | `backend/Core/KinkConsentManager.Core/Domain/Interfaces/Services/IResilientMultiTierCacheService.cs` |
| Rate limiting | Políticas `Auth` (10/60 s), `SharedPublic` (30/60 s) e `ExternalAuth`, mais um limite global de 100/60 s | `backend/Core/KinkConsentManager.Core/Domain/Options/ApiRateLimitingOptions.cs` |
| IP do cliente | `ForwardedHeaders` já é aplicado, mas os scripts de deploy do Container Apps não repassam a rede confiável | `ci-cd/azure-container-apps/deploy-containerapp.ps1` |
| Hash com chave | `IIdentifierHasher` do SDK: HMAC-SHA256 por finalidade e pepper versionado | `backend/Core/KinkConsentManager.Core/Service/API/DI/KcmCryptoExtensions.cs` |
| Resposta da API | Envelope `ServiceResponse<T>` com mensagem localizada por `MessageKey` | `backend/Core/KinkConsentManager.Core/Service/API/DI/` |
| Fluxo da API | Controller, `IApplicationDispatcher`, Command ou Query, Handler e FluentValidation | `backend/APIs/KinkConsentManager.API/Controllers/V1/AuthController.cs` |

---

## 3. Rotas, entradas e jornadas

### 3.1 Rotas

- Canônica: `/contact`. Alias: `/contato`, com canonical apontando para `/contact`, como em `/privacidade`.
- Pública e indexável. Entra em `public-seo-routes.json` com título e descrição nos 3 idiomas.
- Lazy (`loadChildren`).

### 3.2 Pontos de entrada

| Local | Item | Visível para |
|---|---|---|
| Rodapé, coluna `support` | "Contato", logo após "Ajuda" | Todos |
| `/help` | "Não encontrou o que procurava? Fale conosco" | Todos |
| `/privacy`, seção de contato | Avaliar link, mantendo o e-mail já publicado | Todos |

### 3.3 Jornadas

**J1. Visitante envia mensagem**
1. Abre `/contact` e escolhe a categoria.
2. Preenche o assunto e a descrição. Nome e e-mail são opcionais.
3. A verificação anti-bot começa em segundo plano na primeira interação.
4. Envia. O botão mostra progresso e fica bloqueado contra clique duplo.
5. Vê a confirmação, que recebe o foco. O formulário é limpo e há a opção "Enviar outra mensagem".

**J2. Usuário autenticado.** Igual à J1. O campo de identificação começa **vazio**, com o botão "Usar meu login". Assim a pessoa não se identifica sem perceber (decisão **D2**).

**J3. Campo inválido.** O erro aparece junto ao campo, o foco vai ao primeiro inválido e nada é enviado.

**J4. Mesmo conteúdo pela 4ª vez em 60 s.** Aviso com contagem regressiva; o envio volta sozinho ao fim. O texto é preservado e continua editável.

**J5. Serviço de e-mail indisponível (503).** Aviso no formulário, texto preservado, nova verificação automática e, como alternativa, o endereço de `environment.supportEmail`. O app **não** pode mostrar o aviso global de manutenção.

**J6. Sem conexão.** Envio desabilitado com aviso; o texto permanece enquanto a página estiver aberta. Não há fila offline.

**J7. Verificação expirada.** Quem passa mais de 5 minutos escrevendo não percebe: o desafio é renovado em segundo plano.

**J8. Saída com texto digitado.** Confirmação antes de descartar, com o componente de diálogo existente.

---

## 4. Categoria de suporte

### 4.1 Valores

O valor em snake_case é o contrato entre frontend e backend.

| Código | `pt-BR` | `en-US` | `es-ES` | Descrição curta (`pt-BR`) |
|---|---|---|---|---|
| `suggestion` | Sugestão | Suggestion | Sugerencia | Ideias de melhorias ou novos recursos |
| `complaint` | Reclamação | Complaint | Reclamación | Insatisfação com o funcionamento ou o atendimento |
| `help` | Ajuda | Help | Ayuda | Apoio para resolver uma dificuldade |
| `usage_question` | Dúvida de uso | Usage question | Duda de uso | Checklists, compartilhamento e outros recursos |
| `technical_bug` | Erro técnico | Technical issue | Error técnico | Falhas, travamentos ou comportamento inesperado |
| `account_access` | Conta e acesso | Account and access | Cuenta y acceso | Login, ativação ou recuperação de senha |
| `privacy_lgpd` | Privacidade e dados | Privacy and data | Privacidad y datos | Direitos do titular ou exclusão de dados |
| `security_abuse` | Segurança ou abuso | Security or abuse | Seguridad o abuso | Vulnerabilidade ou uso indevido |
| `partnership_press` | Parceria e imprensa | Partnership and press | Alianzas y prensa | Comunidades, educadores, eventos e mídia |
| `other` | Outro | Other | Otro | Assunto fora das opções acima |

As três primeiras foram pedidas; as demais são propostas. Os textos finais passam pelo `redator`.

### 4.2 Regras

- Nenhuma categoria vem marcada. No backend, o campo ausente é erro; não pode virar `suggestion` por ser o valor 0 do enum.
- Valor numérico ou desconhecido é rejeitado com 400.
- `security_abuse` mostra o aviso: "Se houver risco imediato, procure as autoridades locais. Este canal não é de emergência."
- `privacy_lgpd` mostra o link da Política de Privacidade.
- Categoria nova exige: enum do frontend, enum do backend, catálogo, 3 idiomas no frontend e 3 resx. Um teste compara as duas listas.

### 4.3 Componente

`ContactCategorySelectComponent` em `shared/components/contact-category-select/`, sem estado de domínio. É um campo que abre uma lista com busca (ARIA `combobox` + `listbox`): a busca ignora acentos e maiúsculas e procura no título e na descrição do idioma atual. Setas movem a opção ativa sem escolher, `Enter` ou clique escolhe, e `Esc`, `Tab` ou clique fora fecham sem mudar a escolha. O erro é associado por `aria-describedby`. Interface no [Plano Frontend, FE-1](./PLANO_IMPLEMENTACAO_FRONTEND.md).

---

## 5. Campos e editor

### 5.1 Campos

| Campo | Obrigatório | Regra (igual nos dois lados) | Observação |
|---|:---:|---|---|
| Categoria | Sim | Um dos 10 códigos | Seção 4 |
| Assunto | Sim | 5 a 150 caracteres após `trim`; uma linha só | Quebra de linha é rejeitada para evitar injeção de cabeçalho |
| Nome, perfil ou login | Não | Até 120 caracteres, uma linha só | É texto declarado, **não** prova de identidade; o e-mail ao suporte deve dizer isso |
| E-mail para retorno | Não | Até 254 caracteres, formato válido | Sem ele não há resposta; a tela informa |
| Descrição | Sim | 20 a 10.000 caracteres do texto aparado (quebras de linha unificadas, sem caracteres de controle) | Mesma contagem na tela e na API; acima disso, `CONTACT_DESCRIPTION_TOO_LONG` |
| `website` (honeypot) | Oculto | Sempre vazio | Fora da ordem de Tab e do leitor de tela, com `autocomplete="off"` |

Abaixo da descrição há um aviso fixo: "Não envie senha, respostas íntimas nem links privados." É a mesma orientação que já existe na Política de Privacidade.

### 5.2 Pacotes do editor

Conferido nos pacotes publicados no npm em 26/12/2026.

| Pacote | Versão | Achado |
|---|---|---|
| `@toast-ui/editor` | 3.2.3 | Traz `pt-br` e `es-es`. Depende de `dompurify ^2.3.3` |
| `editor-plugin-chart` | 3.0.2 | Usa `@toast-ui/chart` 4.6.2 (614 kB minificado) e aceita **buscar dados em uma URL** escrita no texto |
| `editor-plugin-code-syntax-highlight` | 3.1.0 | O arquivo `-all` tem 742 kB; usar a versão sem `-all` e registrar poucas linguagens |
| `editor-plugin-color-syntax` | 3.1.0 | Grava `<span style="color: ...">` dentro do Markdown |
| `editor-plugin-table-merged-cell` | 3.1.0 | Usa sintaxe própria (`@cols=`, `@rows=`), fora do Markdown padrão |
| `editor-plugin-uml` | 3.0.1 | Envia o diagrama codificado ao `plantuml.com` por padrão |

Os plugins, exceto o de gráfico, não são atualizados desde 2022. Não há wrapper para Angular 22; o editor é usado direto, em componente próprio.

### 5.3 Riscos do editor e tratamento obrigatório

| # | Risco | Tratamento |
|---|---|---|
| E1 | **Telemetria ligada por padrão.** O editor, o gráfico e o seletor de cor enviam o nome do site ao Google Analytics | Criar o editor com `usageStatistics: false`. A opção é repassada aos plugins. Um teste falha se ela sumir |
| E2 | **Produção sem CSP** no Static Web Apps: nada bloquearia o envio de E1 ou do UML | Não contar com a CSP como única barreira. Avaliar CSP no Static Web Apps em demanda própria |
| E3 | **UML externo.** Trocar `rendererURL` por um endereço interno **não resolve**: o texto do diagrama continua na URL e iria para os logs do servidor | Não ativar o renderizador. UML aparece como bloco de código |
| E4 | **Gráfico com URL:** o navegador faria uma requisição a um site escolhido no texto | Aceitar só dados embutidos no bloco; se não for possível desligar a busca, não ativar o renderizador |
| E5 | **DOMPurify vulnerável.** O `npm audit` aponta gravidade alta até a 3.4.18, e a linha 2.x usada pelo editor está incluída | Avaliar `overrides` para uma versão corrigida ou `customHTMLSanitizer`. Sem solução testada, o editor não entra (**D13**) |
| E6 | Por padrão, imagem colada vira base64 dentro do texto e o editor aceita imagem por endereço externo | Interceptar toda imagem e tratá-la conforme a seção 5.6. Base64 e endereço externo nunca entram no texto |
| E7 | A diretriz 4.5 proíbe `innerHTML` com entrada do usuário, e o editor faz isso internamente | Registrar como exceção aprovada, restrita ao componente e condicionada a E5 |
| E8 | CSS do editor pode estourar o budget de estilo de componente | Bundle de estilo separado, carregado só na rota |
| E9 | Tamanho | Import dinâmico. Medir no `build:prod`; o valor de "450 a 650 KB" da versão 0.1 não tinha medição |

### 5.4 O que chega ao e-mail

O frontend envia Markdown, e o backend gera o HTML. Clientes de e-mail não executam scripts; por isso parte dos plugins só tem efeito no editor.

| Recurso | No editor | No e-mail |
|---|---|---|
| Títulos, listas, tarefas, citação, link, tabela simples | Sim | Sim |
| Código com destaque | Colorido | Bloco de código sem cor |
| Cor do texto | Sim | Texto mantido, cor removida |
| Célula mesclada | Sim | Tabela sem mesclagem; marcadores `@cols` e `@rows` removidos |
| Gráfico | Desenhado | Bloco de código com os dados |
| UML | Bloco de código | Bloco de código |
| Imagem do usuário | Desativada (v0.5) | Não é enviada; depende de anexo no SmartCoreHub |

> **Recomendação (D3):** entregar primeiro com editor e destaque de código. Cor, mesclagem, gráfico e UML aumentam o tamanho e a superfície de ataque, e o suporte não os recebe como foram feitos. Os planos cobrem os 5 plugins, como pedido, até o PO decidir.

### 5.5 Acessibilidade

- O editor precisa de nome acessível, ligação com rótulo, ajuda e erro, e saída por teclado sem prender o foco. **[A confirmar]** no spike.
- Se o editor não carregar, um `textarea` simples assume com as mesmas regras.
- A contagem regressiva é anunciada no início e no fim, não a cada segundo.
- Contraste mínimo de 4,5:1 para texto e de 3:1 para foco e bordas, nos 4 temas e no alto contraste.
- Respeitar `prefers-reduced-motion`.

### 5.6 Imagens do usuário

A pessoa pode colar, arrastar ou escolher imagens, por exemplo a captura de tela de um erro.

**Padrão v0.5: desativado** (funcionalidade futura). O restante desta seção descreve o desenho para quando o SmartCoreHub aceitar anexo. Bloco em `frontend/src/app/core/config/ui-behavior.json`:

```json
"contactForm": {
  "images": {
    "enabled": true,
    "maxCount": 3,
    "maxTotalBytes": 900000,
    "maxDimensionPx": 1600
  }
}
```

| Chave | Efeito |
|---|---|
| `enabled` | `true` (padrão) permite imagens. `false` bloqueia: remove o botão e recusa colar e arrastar, com mensagem. O restante do editor não muda |
| `maxCount` | Máximo de imagens por mensagem |
| `maxTotalBytes` | Soma das imagens já reduzidas. A API recusa corpo acima de 1 MB; não aumentar sem mudar esse limite |
| `maxDimensionPx` | Maior lado após a redução no navegador |

- Os **tipos aceitos não são configuráveis**: PNG, JPEG e WebP, fixos no código, para que uma edição do JSON não libere um formato perigoso.
- O JSON entra no bundle durante o build. **Mudar o valor exige novo build e deploy.** A variável `KCM_CONTACT_IMAGES_ENABLED` permite trocar no pipeline sem editar o arquivo.
- **O JSON do frontend controla a tela, não a segurança**: um atacante chama a API direto. Por isso a API tem a própria chave, `ContactSupport__Images__Enabled`, **também ligada por padrão**. No dia a dia, só o JSON do frontend precisa ser mexido.

| JSON do frontend | API | Resultado |
|:---:|:---:|---|
| Ligado | Ligada | **Padrão:** imagem permitida |
| Desligado | Qualquer | Botão some; colar e arrastar são recusados |
| Ligado | Desligada | Botão some, porque a API informa `imagesEnabled: false`; envio forçado recebe 400 |

A chave da API também serve para desligar imagens em emergência, sem novo build do frontend.

**Caminho da imagem**

1. O navegador confere tipo e tamanho, reduz e **recria** a imagem. Isso remove localização e demais metadados da foto.
2. O editor mostra uma prévia local. No texto fica só a referência `![descrição](kcm-image:1)`. Cada imagem só pode ser citada uma vez; repetição é recusada com `CONTACT_IMAGE_INVALID`.
3. A imagem segue junto com a mensagem, no mesmo POST. Não há endpoint de upload separado, que serviria de hospedagem gratuita e deixaria arquivos órfãos.
4. A API valida e recria a imagem **exclusivamente em memória** (removendo original/EXIF/metadados). **Nenhuma imagem é armazenada em disco, blob, banco ou servidor.**
5. Após a sanitização do Markdown, cada referência `kcm-image:<n>` é substituída por `<img src="data:{contentType};base64,{base64}" alt="{htmlEncodedAlt}" style="max-width:100%;height:auto;" />` no `MessageHtml` do e-mail. Qualquer `<img>` ou `data:` escrito pelo usuário permanece 100% bloqueado.

**Atenção (v0.4):** clientes de e-mail podem ocultar imagens `data:` em base64, e o base64 aumenta o tamanho do payload enviado ao SmartCoreHub em ~33% (por isso a soma das imagens é limitada a 900 KB).

---

## 6. Envio por e-mail

### 6.1 Reuso do serviço

O envio usa `AccountEmailDispatchService`, como pedido, em um método novo `SendContactSupportMessageAsync`. A alternativa é um `IContactEmailDispatchService` separado, pois a interface atual trata só de e-mails de conta (decisão **D7**). Em ambos os casos, o núcleo de envio é o mesmo.

### 6.2 Tempo de resposta

A política atual pode segurar a requisição por cerca de 210 segundos. O contato precisa de política própria: **2 retentativas (até 3 tentativas, com atraso de 2 s e 4 s) e orçamento total de 15 segundos** (decisão **D8**).

Timeout não prova que o e-mail deixou de sair: o SmartCoreHub pode ter aceitado o pedido. Por isso:

| Resultado | Resposta | Conta nos 3 envios? |
|---|---|:---:|
| Aceito | 202 | Sim |
| Recusa definitiva ou serviço não configurado | 503 | Não, a reserva é liberada |
| Timeout ou resultado incerto | 503 | Sim, a reserva é mantida |

### 6.3 Conteúdo do e-mail

- `TemplateKey`: `kcm_ContactSupportMessage`, na convenção de `docs/others/tamplateemail/README.md`: pasta `kcm_ContactSupportMessage/` e arquivos `13-ContactSupportMessage.<cultura>.html`.
- Variáveis: `AppName`, `Year`, `CategoryCode`, `CategoryLabel`, `Subject`, `SenderIdentity`, `ReplyEmail`, `MessageText`, `SubmittedAtUtc`, `OriginFingerprintShort`, `CultureCode`. Todas seguem sem codificação HTML; `MessageText` é exibido em `<pre>` com `white-space: pre-wrap`.
- Campo opcional vazio vira texto localizado ("Não informado").
- O cliente de envio não tem `Reply-To`. O e-mail de retorno aparece no corpo.
- **D12 (resolvido em parte, v0.5):** o SmartCoreHub codifica todas as variáveis do corpo e recusa valor acima de 16.384 caracteres. O filtro de HTML de e-mail do Hub ainda pode remover do texto trechos como `data:`, `javascript:` e ` on...=`. Falta o envio de homologação.

---

## 7. Proteção contra abuso

### 7.1 Camadas

| Ordem | Camada | Barra | Resposta |
|:---:|---|---|---|
| 1 | Limite por IP (`contact-submit`, 5/60 s) | Volume, mesmo com conteúdo variado | 429 |
| 2 | Tamanho e validação | Corpo grande, campo inválido | 413 ou 400 |
| 3 | Honeypot | Bot simples | 202 sem envio (**D14**) |
| 4 | Prova de trabalho | Automação barata | 400 |
| 5 | Conteúdo + origem (3/60 s) | Repetição | 429 |
| 6 | Teto por origem por hora (padrão 10) | Um único IP esgotar o teto global com textos diferentes | 429 |
| 7 | Teto global por hora | Ataque distribuído contra a caixa de suporte (**D14**) | 503 |

As tentativas inválidas também contam na camada 1. Um usuário que erra 5 vezes em um minuto espera, mesmo sem ter enviado nada; por isso o frontend valida tudo antes. Pessoas na mesma rede dividem o IP e, portanto, o limite.

### 7.2 Prova de trabalho

Alternativas externas (reCAPTCHA, hCaptcha e Turnstile) foram descartadas porque carregam script de terceiros.

**Modelo único:** número secreto entre 1 e `maxNumber` (200.000). O modelo de "18 bits" da versão 0.1 foi removido por ser incompatível com este.

1. `GET /challenge` devolve `salt`, `challenge = SHA-256(salt + número)`, `maxNumber`, emissão, expiração, versão do pepper e assinatura.
2. O navegador procura o número em um Web Worker.
3. O backend confere, nesta ordem: assinatura (cobrindo **todos** os campos), expiração, idade mínima, solução e uso único.

**Tempo mínimo de 3 s.** Na versão 0.1, quem clicasse em verificar e enviasse logo em seguida seria recusado, assim como quem recebesse um desafio renovado. Regras novas:

- o desafio é pedido na primeira interação, não no clique de envio;
- é renovado em segundo plano cerca de 1 minuto antes de expirar;
- se tiver menos de 3 s no envio, o frontend espera o restante com o botão em progresso;
- o frontend mede a idade por tempo decorrido, sem depender do relógio do aparelho.

**Limite real:** a prova de trabalho é atrito, não barreira. Código nativo resolve 200 mil hashes em milissegundos. Quem protege a caixa são as camadas 1, 5 e 6. O tempo em celulares simples deve ser medido (**D5**).

### 7.3 Repetição: 3 envios em 60 segundos

**Origem.** HMAC do IP normalizado (IPv6 agregado em /64). `Origin`, `Referer` e `User-Agent` **não** entram: o cliente os controla, e trocar o cabeçalho zeraria o bloqueio. O login também não substitui o IP.

**Conteúdo.** HMAC de categoria, assunto e descrição, após normalização Unicode (NFKC), minúsculas, remoção de caracteres invisíveis e espaços unificados. Nome e e-mail ficam fora, para que mudá-los não burle a regra.

**Janela móvel.**

| Tentativa | Situação | Resultado |
|:---:|---|---|
| 1ª a 3ª | Menos de 3 reservas nos últimos 60 s | Reserva a vaga e envia |
| 4ª | 3 reservas nos últimos 60 s | 429, com o tempo até a mais antiga sair da janela |
| Após esse tempo | A mais antiga expirou | Volta a aceitar |

- Tentativa bloqueada **não** renova a janela.
- **A reserva é atômica e ocorre antes do envio.** Ler, enviar e só depois gravar, como na versão 0.1, deixaria dez requisições simultâneas passarem.
- O cache multi-tier não serve para isso: não tem operação atômica, herda TTL de outros perfis e, sem chave de criptografia, se desativa em silêncio.
- Solução: guarda em memória com lock por chave. É correta para **1 réplica**, que é o que os scripts de deploy fixam. Com mais réplicas, exige Redis com operação atômica (**D9**).
- Reiniciar a API zera a janela e os desafios usados. Risco aceito: a janela é de 60 s e o desafio expira em 5 min.

### 7.4 Código malicioso

Regra geral: o navegador ajuda a pessoa, e **a API decide**. Nada validado só no frontend é considerado seguro.

**No texto**

| Ataque | Barreira |
|---|---|
| `<script>`, `<iframe>`, `on*`, `style` | HTML bruto desativado no Markdown e lista de permissão na saída |
| Link `javascript:` ou `data:` | Só `https` e `mailto` |
| Atributo injetado por sintaxe Markdown | Extensão de atributos não é ativada |
| Imagem remota para rastrear o suporte | Só `kcm-image:<n>` é aceito, e apenas se a imagem `n` veio no envio |
| Código colado no editor | Sanitização na colagem, com DOMPurify corrigido (**D13**) |
| Texto feito para travar o processamento | Limite de tamanho e expressões com tempo máximo |

Código escrito como **texto** continua permitido: um relato de erro pode trazer um trecho com `<script>`. Ele aparece como texto e nunca é executado.

**Na imagem**

| Ataque | Barreira |
|---|---|
| Arquivo com extensão falsa | Tipo definido pelo conteúdo; extensão e `Content-Type` do cliente são ignorados |
| SVG com script | SVG não é aceito |
| Código escondido na imagem ou nos metadados | A API recria a imagem a partir dos pixels e descarta o original |
| Imagem pequena que ocupa muita memória ao abrir | Dimensões lidas do cabeçalho antes de decodificar; máximo de 4096 px por lado e 16 milhões de pixels |
| Imagem animada ou com várias páginas | Recusada |
| Nome de arquivo com caminho ou script | Nome do cliente descartado; o novo é aleatório |
| Abrir ou adivinhar imagem armazenada | Não aplicável na v0.4: **nenhuma imagem é armazenada** em disco, blob, banco ou servidor |

Qualquer imagem inválida recusa o envio inteiro com 400 e preserva o texto na tela.

**Limite real:** essas barreiras impedem código, não conteúdo impróprio. O formulário é anônimo e pode receber imagem íntima, de terceiros ou ilegal. Isso exige regra de uso e procedimento da equipe (**D16**).

---

## 8. Contratos da API (V1)

Base: `/api/v1/contact`, anônima. Envelope padrão `ServiceResponse<T>`.

### 8.1 `GET /api/v1/contact/challenge`

Limite `contact-challenge`: 30/60 s por IP. Resposta com `Cache-Control: no-store`.

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "algorithm": "SHA-256",
    "challenge": "<hex>",
    "salt": "<hex de 16 bytes>",
    "maxNumber": 200000,
    "issuedAtUtc": "2026-12-26T16:40:00Z",
    "expiresAtUtc": "2026-12-26T16:45:00Z",
    "pepperVersion": 1,
    "signature": "<hmac>",
    "imagesEnabled": true
  }
}
```

`imagesEnabled` é informativo e fica fora da assinatura do desafio.

### 8.2 `POST /api/v1/contact`

Limite `contact-submit`: 5/60 s por IP. `Accept-Language` define o idioma das mensagens.

Corpo em `multipart/form-data`, com até 1 MB no total:

| Parte | Conteúdo |
|---|---|
| `payload` | JSON abaixo, com até 64 KB |
| `images` | Zero a 3 arquivos. A ordem define `kcm-image:1`, `kcm-image:2` e `kcm-image:3` |

Cada imagem enviada precisa aparecer no texto, e cada referência precisa ter a sua imagem.

```json
{
  "category": "suggestion",
  "subject": "Atalho no checklist",
  "senderIdentity": "usuario_exemplo",
  "replyEmail": "pessoa@example.com",
  "descriptionMarkdown": "## Ideia\nTexto da mensagem com mais de vinte caracteres.",
  "website": "",
  "challenge": {
    "algorithm": "SHA-256",
    "challenge": "<hex>",
    "salt": "<hex>",
    "maxNumber": 200000,
    "number": 48291,
    "issuedAtUtc": "2026-12-26T16:40:00Z",
    "expiresAtUtc": "2026-12-26T16:45:00Z",
    "pepperVersion": 1,
    "signature": "<hmac>"
  }
}
```

**Sucesso (202):** `data` com `{ "accepted": true, "retryAfterSeconds": null }`. A mensagem é "Recebemos sua mensagem", e não "enviada", porque 202 só garante que o SmartCoreHub aceitou o pedido.

**Repetição (429):** cabeçalho `Retry-After` e o mesmo valor no corpo.

```json
{
  "success": false,
  "statusCode": 429,
  "messageKey": "Contact.DuplicateBlocked",
  "message": "Você já enviou esta mensagem 3 vezes. Tente de novo em 47 segundos.",
  "data": { "accepted": false, "retryAfterSeconds": 47 },
  "errors": [{ "errorCode": "CONTACT_DUPLICATE_BLOCKED" }]
}
```

### 8.3 Códigos de erro

| HTTP | `errorCode` | Quando | Ação do frontend |
|:---:|---|---|---|
| 400 | Código do validador, por campo | Campo inválido | Mostrar no campo e focar o primeiro |
| 400 | `CONTACT_CHALLENGE_INVALID` | Assinatura ou solução errada | Novo desafio, uma nova tentativa manual |
| 400 | `CONTACT_CHALLENGE_EXPIRED` | Passou de 5 min | Renovar em segundo plano |
| 400 | `CONTACT_CHALLENGE_TOO_FAST` | Menos de 3 s | Esperar e permitir reenvio |
| 400 | `CONTACT_CHALLENGE_ALREADY_USED` | Desafio repetido | Renovar |
| 400 | `CONTACT_IMAGES_DISABLED` | Arquivo ou referência `kcm-image` enviados (imagens desativadas) | Esconder o botão e pedir a remoção |
| 400 | `CONTACT_DESCRIPTION_TOO_LONG` | Descrição acima de 10.000 ou variável acima de 16.384 | Aviso "texto muito longo" no campo |
| 400 | `CONTACT_IMAGE_INVALID` | Tipo, conteúdo, dimensão ou referência inválida | Indicar a imagem e preservar o texto |
| 400 | `CONTACT_IMAGE_LIMIT` | Quantidade ou soma acima do limite | Mostrar o limite |
| 413 | Sem garantia de envelope | Corpo acima de 1 MB | "Mensagem muito grande" |
| 429 | `CONTACT_DUPLICATE_BLOCKED` | 4º envio igual em 60 s | Contagem regressiva |
| 429 | `CONTACT_ORIGIN_LIMIT` | Teto por hora da origem | Contagem regressiva |
| 429 | Sem garantia de envelope | Limite por IP | Usar `Retry-After`; sem ele, 60 s |
| 503 | `CONTACT_DISPATCH_FAILED` | E-mail indisponível, não configurado ou teto global | Preservar texto e oferecer o e-mail de suporte |

### 8.4 Imagens embutidas (sem endpoint `GET /images/{token}`)

Na versão 0.4, **não existe** endpoint `GET /api/v1/contact/images/{token}` nem armazenamento de imagens em servidor. As imagens válidas são recriadas apenas em memória e embutidas inline em base64 no `MessageHtml` do e-mail após a sanitização do Markdown.

O frontend e a API ficam em origens diferentes em produção. Sem `Retry-After` exposto no CORS, o navegador não deixa o código lê-lo; por isso o valor também vai no corpo.

---

## 9. Privacidade e LGPD

| Dado | Finalidade | Onde fica | Log |
|---|---|---|:---:|
| Assunto e descrição | Atender o pedido | SmartCoreHub e caixa de suporte | Nunca |
| Nome ou login | Contexto, se a pessoa quiser | Idem | Nunca |
| E-mail de retorno | Responder | Idem | Nunca |
| Imagens | Mostrar o problema | Processadas **apenas em memória** e embutidas inline no e-mail (zero armazenamento no KCM) | Nunca |
| IP | Limitar abuso | Memória, só como HMAC, por minutos | Nunca em claro |

- **Nenhuma imagem é guardada pelo KCM** (nem em disco, blob ou banco): a recriação ocorre em memória, remove localização/metadados e segue inline em base64 no corpo do e-mail.
- O aviso junto ao botão diz: "Não envie imagens íntimas, documentos ou fotos de outras pessoas."
- **"Não persistido" vale só para o texto e só para o banco do KCM.** O SmartCoreHub grava o pedido em outbox, e o e-mail fica na caixa de suporte. Falta definir a retenção nos dois (**D11**).
- O texto livre pode revelar vida sexual, que é dado sensível (LGPD, art. 11). Daí o aviso no formulário e a coleta mínima.
- A Política de Privacidade hoje cita o contato por e-mail e o formulário de sugestões. Precisa citar este canal, nos 3 idiomas, antes da publicação.
- **`R-GOV-ACCOUNT-DELETION`:** não há tabela, chave local nem cache ligado à conta, e as imagens não guardam o usuário; portanto, não há passo novo na exclusão. As mensagens e imagens já enviadas não são apagadas com a conta, e a política deve dizer isso e indicar como pedir a remoção.
- Protótipo, exemplos e testes usam só dados fictícios.

---

## 10. Configuração por ambiente

| Chave | Padrão | Observação |
|---|---|---|
| `ContactSupport__RecipientEmail` | `support@kinkconsentmanager.com` | Endereço público do suporte, versionado por decisão do PO. Pode ser trocado por ambiente. Vazio: aviso na inicialização e 503 no envio |
| `ContactSupport__TemplateKey` | `kcm_ContactSupportMessage` | Precisa estar cadastrado no SmartCoreHub em cada ambiente |
| `ContactSupport__MinSubmitElapsedSeconds` | 3 | |
| `ContactSupport__ChallengeMaxNumber` | 200000 | Ajustar após medir |
| `ContactSupport__ChallengeTtlSeconds` | 300 | |
| `ContactSupport__DuplicateWindowSeconds` | 60 | |
| `ContactSupport__MaxDuplicateSubmissionsPerWindow` | 3 | |
| `ContactSupport__DispatchTimeoutSeconds` | 15 | Orçamento total |
| `ContactSupport__OriginHourlyLimit` | 10 | Teto por hora por IP; negativa responde 429 `CONTACT_ORIGIN_LIMIT` |
| `ContactSupport__GlobalHourlyLimit` | A definir (**D14**) | |
| `ContactSupport__Images__Enabled` | `false` | Manter `false`; com `true` a API não inicia |
| `ContactSupport__Images__MaxCount` | 3 | Vale o menor limite entre frontend e API |
| `ContactSupport__Images__MaxTotalBytes` | 900000 | Limite antes da conversão base64 (~+33% no payload do e-mail) |
| `KCM_CONTACT_IMAGES_ENABLED` | Sem valor (JSON em `false`) | Build do frontend; não definir como `true` enquanto a API não entregar imagens |
| `ForwardedHeaders__KnownNetworks__0` | Por ambiente | Sem ela, todos os visitantes parecem ter o mesmo IP e **dividem os mesmos limites** |

---

## 11. Critérios de aceite

| ID | Critério |
|---|---|
| CA-01 | `/contact` e `/contato` abrem sem login, com canonical em `/contact` |
| CA-02 | Rodapé e Ajuda levam ao Contato |
| CA-03 | Textos, erros e leitura de tela completos nos 3 idiomas; trocar de idioma não apaga o que foi digitado |
| CA-04 | Sem categoria, o envio é recusado na tela e na API |
| CA-05 | Uma mensagem válida resulta em 202 e em **um** despacho com destinatário, template e variáveis corretos |
| CA-06 | Do mesmo conteúdo e origem, 3 envios passam e o 4º recebe 429 com tempo entre 1 e 60 s |
| CA-07 | Em 10 requisições iguais simultâneas, no máximo 3 são despachadas |
| CA-08 | Mudar maiúsculas, espaços, nome, `Origin` ou `User-Agent` não burla a CA-06 |
| CA-09 | Outra origem não é afetada; após a janela, o envio volta |
| CA-10 | Desafio adulterado, expirado, precoce ou repetido é recusado |
| CA-11 | Quem escreve por mais de 5 min envia sem erro |
| CA-12 | 503 preserva o texto e **não** mostra o aviso global de manutenção |
| CA-13 | A API responde em até 20 s sem imagem, ou 30 s com imagem, mesmo com serviços externos lentos |
| CA-14 | `<script>`, `on*`, `javascript:`, `data:`, imagem externa e atributos por sintaxe Markdown não chegam ao e-mail |
| CA-15 | Usar a página e todos os plugins **não gera requisição a terceiros**, conferido na aba de rede |
| CA-16 | Assunto, descrição, nome, e-mail e IP não aparecem em log |
| CA-17 | Fluxo completo só por teclado e com leitor de tela, nos 4 temas e no alto contraste |
| CA-18 | O bundle inicial não cresce por causa do editor |
| CA-19 | Nenhum teste automatizado envia e-mail real |
| CA-20 | Sem mexer na configuração, não há botão de imagem, e colar ou arrastar imagem é recusado com mensagem; o texto segue normal (v0.5) |
| CA-21 | Com a chave da API desligada, imagem enviada direto à API recebe 400, seja qual for o JSON do frontend |
| CA-22 | SVG, GIF, HTML renomeado para `.png`, imagem animada e imagem com dimensões abusivas são recusados |
| CA-23 | *(Futuro)* Uma imagem válida com localização e código nos metadados é recriada **sem** eles |
| CA-24 | Nenhum endpoint `GET /api/v1/contact/images/{token}` existe (404) e arquivo enviado recebe 400 sem ser decodificado (v0.5) |

---

## 12. Decisões do PO

"Bloqueia" indica a onda que não deve começar sem a resposta.

| Código | Decisão | Recomendação | Bloqueia |
|---|---|---|---|
| **D1** | Destinatário por ambiente | Variável de ambiente; informar fora do repositório | Publicação |
| **D2** | E-mail de retorno opcional e login sugerido? | Sim ao e-mail. Login só pelo botão "Usar meu login" | FE-4 |
| **D3** | 5 plugins ou começar menor? | Começar com editor e destaque de código | FE-2 |
| **D4** | Manter a página de sugestões do Tally? | Manter, com textos que diferenciem | Nada |
| **D5** | Dificuldade da prova de trabalho | 200.000, ajustada após medir em celular simples | Nada |
| **D6** | Limite por IP | 5/60 s | Nada |
| **D7** | Método no `AccountEmailDispatchService` ou serviço separado? | Separado, com núcleo de envio comum. O pedido original citava o serviço existente | BE-3 |
| **D8** | Tempo máximo de envio | 2 retentativas (3 tentativas), 15 s no total | BE-3 |
| **D9** | Contadores em memória ou Redis? | Memória, enquanto houver 1 réplica | BE-2 |
| **D10** | Idioma do e-mail ao suporte e culturas do template | Um idioma fixo (`pt-BR`), informando o do remetente; 3 culturas | BE-3 |
| **D11** | Política de Privacidade, aviso e retenção | Atualizar política, aviso fixo e prazo definido | Publicação |
| **D12** | Autorizar um envio de homologação para confirmar escape e tamanho? | Sim | BE-3 |
| **D13** | DOMPurify vulnerável no editor | Só adotar com versão corrigida e testada; senão, `textarea` com Markdown | FE-2 |
| **D14** | Honeypot silencioso e teto global por hora | Sim aos dois; teto inicial de 60/h | BE-2 |
| **D15** | Como a imagem chega ao suporte | **v0.4 (PO):** recriada em memória e embutida inline em base64 no `MessageHtml` (sem armazenamento) | BE-IMG |
| **D16** | Retenção das imagens e regra para conteúdo íntimo ou ilegal | **v0.4 (PO):** sem retenção no KCM (não há armazenamento); manter proibição nos Termos | Publicação |

---

## 13. Protótipo

[prototipo-contato.html](./prototipo-contato.html) serve para avaliar layout, categorias, idiomas e bloqueio. Não é referência técnica:

- o editor é uma imitação, e a prova de trabalho e o bloqueio são simulados no navegador;
- textos como `AccountEmailDispatchService`, "HTTP 429", "L1/L2 Cache", "SHA-256" e o medidor da janela são de demonstração e **não vão para o produto**;
- os ícones em emoji serão trocados pelo `app-icon`;
- não mostra o botão nem a prévia de imagem;
- faltam os temas `sober`, `light` e `dark-mono`, o alto contraste e os estados de erro por campo, 503 e sem conexão.

---

## 14. O que mudou na versão 0.2

| Antes | Agora |
|---|---|
| Só o UML tratado como risco de privacidade | Telemetria do editor, busca por URL do gráfico e DOMPurify vulnerável incluídos |
| UML neutralizado por URL interna | Renderizador desativado |
| Contagem no cache multi-tier, gravada após o envio | Reserva atômica antes do envio |
| Origem com cabeçalhos do cliente | Só IP |
| Dois modelos de prova de trabalho | Um só, com renovação e espera |
| "3 retentativas de 5 s" | Valor real de 15 s e política própria |
| "Configurar `UseForwardedHeaders`" | Já existe; falta a variável no deploy |
| Corpo de erro próprio | Envelope `ServiceResponse<T>` |
| "Nunca persistido" | Não persistido no banco do KCM |

**Versão 0.3:** imagens do usuário passaram de proibidas a **permitidas por padrão**, com bloqueio opcional no JSON do frontend, chave própria na API e barreiras contra código malicioso (seções 5.6, 7.4 e 8.4; decisões D15 e D16).
