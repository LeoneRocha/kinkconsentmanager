# Guia: cadastrar o site no Google Search Console e acompanhar a indexação

**Status:** 📘 guia operacional (17/12/2026). Nenhuma mudança de código é necessária no caminho recomendado.
**Origem:** pergunta do PO em 17/12/2026: "onde coloco o código do Google no `frontend/src/index.html` para indexar e monitorar?"
**Relacionado:** [SeoIndexacao: levantamento](../Features/done/SeoIndexacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (seção 4, verificações do PO) e [plano](../Features/done/SeoIndexacao/PLANO_IMPLEMENTACAO.md).

## 1. Resposta curta

O "portal de SEO do Google" é o **Google Search Console** (<https://search.google.com/search-console>). Ele não pede script nem tag de rastreamento no site. Ele só pede uma **prova de que você é dono do domínio**, feita uma vez.

O caminho recomendado (e já decidido no levantamento de SEO) é a propriedade do tipo **Domínio**, verificada por um registro **TXT no DNS**. Por isso não existe lugar no `index.html` para isso: a verificação fica no provedor de DNS do `kinkconsentmanager.com`, não no código.

Só use a meta tag no `index.html` (seção 4) se não tiver acesso ao DNS.

## 2. O que o projeto já entrega para o Google

Nada disso precisa ser feito à mão. Tudo é gerado no build.

| Item | Onde | Observação |
|---|---|---|
| `robots.txt` com `Sitemap:` | `frontend/public/robots.txt` | `Allow: /` e aponta para `https://kinkconsentmanager.com/sitemap.xml` |
| `sitemap.xml` | `frontend/public/sitemap.xml` | Gerado no prebuild por `scripts/seo-files-generator.js` a partir de `core/seo/public-seo-routes.json`, com a URL de `KCM_SITE_URL` |
| `title`, `description`, `canonical`, Open Graph e `robots` por rota | `SeoMetaService`, `SeoRouteListener`, `SeoTitleStrategy` | Páginas sem conteúdo indexável (status, perfil, link compartilhado) saem com `noindex` |
| `<meta name="rating" content="adult">` | `index.html` | Decisão do PO: fica. Com SafeSearch ligado o site pode não aparecer |

Para colocar uma página nova no sitemap, inclua a rota em `public-seo-routes.json` e rode o build.

## 3. Passo a passo (propriedade de Domínio, recomendado)

### 3.1 Criar a propriedade

1. Entre em <https://search.google.com/search-console> com a conta Google que vai administrar o site. Use uma conta do projeto, não pessoal, se possível.
2. Clique em **Adicionar propriedade** e escolha **Domínio** (à esquerda), não "Prefixo do URL".
3. Digite só o domínio, sem `https://` e sem barra: `kinkconsentmanager.com`.
4. O Google mostra um registro TXT parecido com `google-site-verification=AbCdEf...`. Copie o valor inteiro.

### 3.2 Criar o registro TXT no DNS

No painel de quem administra o DNS do domínio (Cloudflare, Azure DNS, Registro.br, GoDaddy etc.):

| Campo | Valor |
|---|---|
| Tipo | `TXT` |
| Nome / Host | `@` (raiz do domínio; em alguns painéis, deixar vazio ou `kinkconsentmanager.com`) |
| Valor / Conteúdo | o `google-site-verification=...` copiado |
| TTL | automático ou 3600 |

- Na **Cloudflare**, registro TXT não tem proxy (nuvem laranja), então não há nada a desligar.
- Não apague outros TXT existentes (SPF, verificação da Microsoft, do Azure etc.). Pode haver vários TXT na raiz.

### 3.3 Verificar

1. Volte ao Search Console e clique em **Verificar**.
2. Se falhar, espere alguns minutos e tente de novo. A propagação do DNS pode levar até algumas horas.
3. Para conferir se o TXT já está publicado (PowerShell):

   ```powershell
   Resolve-DnsName kinkconsentmanager.com -Type TXT | Select-Object -ExpandProperty Strings
   ```

4. **Nunca apague o registro TXT** depois de verificado. Sem ele, o Google tira o acesso à propriedade.

A propriedade de Domínio cobre `https://`, `http://`, `www.` e qualquer subdomínio de uma vez.

## 4. Alternativas, só se não houver acesso ao DNS

Nesses casos a propriedade é do tipo **Prefixo do URL** (`https://kinkconsentmanager.com/`), que cobre só esse endereço exato.

### 4.1 Meta tag no `index.html`

O Google entrega uma linha assim:

```html
<meta name="google-site-verification" content="AbCdEf..." />
```

Coloque em `frontend/src/index.html`, dentro do `<head>`, no bloco `<!-- SEO Primário -->`, logo depois de `<meta name="robots" content="index, follow" />`. Depois:

1. Rode o deploy de produção (o Google lê o HTML publicado, não o do repositório).
2. Clique em **Verificar** no Search Console.
3. Mantenha a tag para sempre. Removê-la desfaz a verificação.

O código não é segredo (é público no HTML de qualquer site), então pode ser versionado.

### 4.2 Arquivo HTML em `public/`

O Google entrega um arquivo como `google1234abcd.html`. Coloque-o em `frontend/public/` sem mudar nome nem conteúdo e faça o deploy. Ele fica em `https://kinkconsentmanager.com/google1234abcd.html`. O Static Web Apps serve arquivos existentes antes do `navigationFallback`, então não precisa mexer no `staticwebapp.config.json`. Antes de clicar em **Verificar**, confira no navegador se o endereço abre o texto do arquivo e não a SPA.

## 5. Depois de verificar: o que fazer no primeiro dia

1. **Enviar o sitemap:** menu **Sitemaps** → digite `sitemap.xml` → **Enviar**. Status esperado: "Sucesso", com o número de URLs do `public-seo-routes.json`.
2. **Pedir indexação da home:** menu **Inspeção de URL** → cole `https://kinkconsentmanager.com/` → **Solicitar indexação**. Repita para `/checklist`, `/about` e `/help`. Há um limite diário de pedidos, então priorize as páginas principais.
3. **Testar como o Google vê a página:** na mesma inspeção, **Testar URL publicado** → **Ver página testada**. Compare o **HTML** e a **Captura de tela** com o site. O conteúdo é renderizado pelo Angular; se a captura vier vazia ou só com o loading, há problema de renderização.
4. **Conferir bloqueios:** **Segurança e ações manuais** → **Ações manuais** e **Problemas de segurança** devem estar vazios. Em **Remoções**, confira se não há remoção ativa.

A indexação não é imediata: costuma levar de alguns dias a algumas semanas.

## 6. Monitoramento contínuo

| Onde no Search Console | O que olhar | Frequência sugerida |
|---|---|---|
| **Desempenho** → Resultados da pesquisa | Cliques, impressões, CTR e posição média por consulta ("checklist bdsm", "lista de kinks" etc.) e por página | Semanal |
| **Indexação** → Páginas | Páginas indexadas vs. não indexadas e o motivo ("Soft 404", "Cópia sem canônica", "Rastreada, mas não indexada", "Excluída pela tag noindex") | Semanal e depois de cada deploy grande |
| **Indexação** → Sitemaps | Status "Sucesso" e data da última leitura | Depois de mudar rotas públicas |
| **Experiência** → Core Web Vitals | LCP, INP e CLS no celular e no desktop | Mensal |
| **Segurança e ações manuais** | Deve continuar vazio | Mensal (o Google também avisa por e-mail) |

Em **Configurações → Usuários e permissões**, adicione outras pessoas do projeto, para o acesso não depender de uma única conta.

O que é esperado no relatório **Páginas** e não é erro:

- Rotas com `noindex` (status, perfil, link compartilhado `/checklist/shared/...`, auth) aparecem como "Excluída pela tag noindex".
- Endereços inexistentes podem aparecer como **Soft 404**: o host ainda responde 200 para rota que não existe. O 404 real é uma etapa futura da StatusPages (ver levantamento de SEO, decisão 3).

## 7. Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| "Não foi possível verificar" (DNS) | TXT ainda não propagou ou foi criado no host errado | Conferir com `Resolve-DnsName` (seção 3.3); o nome deve ser a raiz (`@`) |
| "Não foi possível verificar" (meta tag) | Deploy ainda não publicado ou cache | Abrir o site, ver o código-fonte (Ctrl+U) e procurar `google-site-verification`; purgar o cache da CDN, se houver |
| Sitemap com "Não foi possível buscar" | Cloudflare bloqueando o Googlebot ou sitemap servido como HTML | Abrir `https://kinkconsentmanager.com/sitemap.xml` no navegador (deve ser XML); na Cloudflare, Bot Fight Mode desligado e bots verificados liberados |
| `robots.txt` diferente do repositório | Cloudflare "managed robots.txt" ou "Block AI bots" alterando o arquivo | Desligar essas opções ou aceitar as regras extras conscientemente |
| Conteúdo duplicado com o domínio `*.azurestaticapps.net` | Host padrão do Azure também é rastreado | Usar o domínio customizado como padrão no Azure; o `canonical` de cada página já aponta para `kinkconsentmanager.com` |
| Site some com SafeSearch | `rating: adult` | Esperado (decisão do PO) |

## 8. Bônus: Bing e outros buscadores

O **Bing Webmaster Tools** (<https://www.bing.com/webmasters>) tem a opção **Importar do Google Search Console**, que traz a propriedade e o sitemap sem verificar de novo. O Bing também abastece DuckDuckGo e Yahoo.
