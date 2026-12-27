# Vitrine / Loja de Acessórios — Levantamento Inicial Funcional e Técnico

> **Feature:** Área de Loja / Vitrine de Acessórios com links de afiliado (comissão) e patrocinados, com busca de produtos. Fase 1 é somente vitrine (catálogo estático); fases seguintes trazem cadastro de produtos, painel administrativo e backend.
> **Status:** Levantamento inicial (para discussão com o PO; nenhuma implementação iniciada)
> **Data:** 26/12/2026
> **Pasta da Feature:** `docs/Features/VitrineLojaAcessorios/`
> **Pedido do PO:** *"um levantamento inicial de ter uma area de loja onde vou por acessorios e links patrocinados ou com comissao assim a pessoa busca um produto por enquanto so uma vitrine depois vou ter cadastro de produtos etc"* — referência: `https://app.kinkchecklist.com/` (seção "Recommended Gear").

---

## 1. Visão Geral e Estratégia em Fases

O KCM passa a ter uma **vitrine pública de acessórios** (itens de bondage, sensorial, impacto, livros/educação, aftercare, segurança/higiene e vestuário), em que cada produto leva a uma loja externa por meio de um **link de afiliado (com comissão)** ou **patrocinado**. O KCM **não vende, não processa pagamento e não guarda dados de compra**: a compra acontece inteiramente na loja de destino.

A evolução é planejada em fases para entregar valor rápido, com custo zero de API/banco na primeira versão, sem precisar reescrever a interface quando o cadastro de produtos chegar.

### 1.1 Fase 1 — MVP: Vitrine Estática com Busca

| Item | Proposta |
| --- | --- |
| Página | Pública, sem login. Rota principal `/store`, com aliases `/loja` (pt-BR) e `/tienda` (es-ES) redirecionando para a principal (mesmo padrão de `/privacidade` → `/privacy` e `/termos` → `/terms` em `app.routes.ts`). Rota canônica depende de **D4**. |
| Catálogo | JSON estático versionado `frontend/src/assets/store/store-catalog-v1.json`, lido pelo mesmo mecanismo já usado pelo catálogo do checklist (`assets/schemas/checklist-v1.json` via `HttpClient`). **Sem API e sem banco na Fase 1.** |
| Busca | Campo de busca por texto, instantânea (no cliente), sobre título, descrição curta, categoria e palavras-chave, ignorando maiúsculas e acentos. O termo buscado **não** vai para a URL nem para nenhum serviço. |
| Filtro por categoria | Enum no frontend `StoreCategory` com i18n: Bondage, Sensorial, Impacto, Educação/Livros, Aftercare, Segurança/Higiene, Vestuário/Fetiche, Outros. |
| Filtro por tipo de oferta | Todos / Curadoria (sem comissão) / Afiliado (com comissão) / Patrocinado. |
| Cards | Inspirados na referência: título, badge de categoria, descrição curta, nome da loja, CTA "Ver na loja ↗". **Sem preço fixo** e **sem imagem externa** (ver §4). |
| Ordenação | Patrocinados vigentes primeiro (se o PO aprovar em **D5**), depois `sortOrder` do catálogo, depois título. |
| Estados | Carregando, catálogo vazio, nenhum resultado para a busca/filtros (com botão "Limpar filtros"), erro ao ler o JSON. |
| Aviso legal | Texto visível de links afiliados/patrocinados no topo ou rodapé da vitrine, nos 3 idiomas. |
| Idiomas | `pt-BR`, `en-US` e `es-ES`, com paridade total de chaves i18n. |
| Temas | Compatível com os 4 presets (`sober`, `light`, `dark-mono`, `dark-red`) usando os tokens `--kcm-*`. |
| Ativação | Feature flag `store.enabled` em `environment` (mesmo padrão de `supportFeedback.enabled`), para publicar a vitrine só quando o PO liberar. |

### 1.2 Fase 2 — Evolução: Cadastro de Produtos, Painel Admin e Backend

- **Mesma UI**: a página e os cards não mudam. A troca de origem acontece atrás da interface `StoreCatalogProvider` (Angular):
  - Fase 1: `StaticJsonStoreCatalogProvider` lê `assets/store/store-catalog-v1.json`.
  - Fase 2: `ApiStoreCatalogProvider` consome `GET /api/v1/store/products`, com fallback para o JSON estático se a API falhar.
- **Backend .NET 10**: entidades persistidas no PostgreSQL (schema `kink_consent`), endpoint público somente leitura com cache multi-tier L1/L2 (`IResilientMultiTierCacheService`) e invalidação ao salvar no admin.
- **CRUD administrativo** protegido (criar, editar, ativar/desativar, ordenar produtos, links e parceiros).
- **Patrocinados com vigência** (`startsAt` / `endsAt`): fora da vigência, o produto deixa de aparecer como patrocinado automaticamente.
- **Verificação de links quebrados**: rotina administrativa (manual ou agendada) que testa os links e marca os que falham, sem expor nada ao usuário.
- **Possível Fase 3** (fora do escopo deste levantamento): bloco opcional "Acessórios relacionados" dentro do checklist, 100% no cliente (ver §4.4).

### 1.3 Fora do Escopo da Fase 1

Carrinho, checkout, pagamento, cadastro de produtos pela interface, login de parceiros, avaliações/comentários de usuários, preços, cupons, métricas de clique e qualquer integração com scripts de afiliados.

---

## 2. Estado Atual do Projeto (Análise do Repositório)

| Ponto | Situação encontrada | Impacto na vitrine |
| --- | --- | --- |
| Frontend | Angular `^22.3.4`, features em `frontend/src/app/features/` (`checklist`, `dashboard`, `download`, `export`, `info`, `landing`, `profile`, `status`, `support`). | Nova feature `features/store/` no padrão 4+1, `OnPush`, sem template inline. |
| Rotas | Segmentos centralizados em `core/routes/app-routes.config.ts` (`APP_ROUTE_SEGMENTS`); aliases `privacidade` e `termos` em `app.routes.ts`. | Adicionar `store` e os aliases `loja` / `tienda`. |
| Footer | `layouts/shell-footer.config.ts` (`SHELL_FOOTER_COLUMNS`) com colunas Produto, Conta, Suporte e Legal; links podem depender de flag (`isShellFooterLinkVisible`). | Ponto natural para o link "Loja" (ver **D4**). |
| Catálogo estático | `core/repositories/catalog-adapters/static-json-catalog.adapter.ts` lê JSON de `assets/schemas/`. | Modelo a seguir para o provider estático da loja. |
| i18n | `frontend/src/assets/i18n/` dividido por área (`common`, `pages/...`), idiomas `pt-BR`, `en-US`, `es-ES`. | Novo grupo `pages/store/`. |
| Privacidade | Política de Privacidade (`pages/info/privacy/pt-BR.json`) declara: *"Não usamos cookies de anúncios."* | A vitrine não pode introduzir cookies/pixels de anúncio; a política deve ganhar um parágrafo sobre links de afiliado/patrocinados. |
| CSP | `frontend/nginx.conf`: `img-src 'self' data: blob:`, `script-src 'self' https://accounts.google.com/gsi/client`, `connect-src` restrito. | Imagens hospedadas em lojas externas (ex.: CDN da Amazon) seriam **bloqueadas**; widgets/scripts de afiliados também. Reforça cards só texto ou imagens próprias. |
| Referrer | `staticwebapp.config.json`: `Referrer-Policy: strict-origin-when-cross-origin`. | A loja externa recebe só a origem (`https://kinkconsentmanager.com/`), não o caminho nem parâmetros. Ainda assim, nada sensível deve ir para a URL da vitrine. |
| Links externos | `PROJECT_GUIDELINES.md` §4.5: todo `<a target="_blank">` deve ter `rel="noopener noreferrer"`. | Links da vitrine usam `rel="noopener noreferrer sponsored"`. |
| SEO | `core/seo/public-seo-routes.json` + `public/sitemap.xml`; hoje só `pt-BR` é indexado. | Incluir `/store` se o PO quiser indexação (**D4**). |
| Backend | .NET 10, rotas `api/v1/...`, `IResilientMultiTierCacheService` (L1/L2) em `Core/Domain/Interfaces/Services`. Não foi encontrado papel de administrador nas entidades atuais. | Fase 2 precisa definir como proteger o CRUD admin (**D7**). |
| Hospedagem | Frontend servido como estático (Azure Static Web Apps / nginx). | JSON estático é servido junto com o app, sem custo adicional. |

---

## 3. Análise da Referência (`app.kinkchecklist.com`) vs Diferenciais do KCM

A página é uma SPA (React) sem renderização no servidor. A análise abaixo usa a imagem enviada pelo PO e o código público da seção "Recommended Gear" (chunk `RecommendedGearSection`), consultado em 26/12/2026.

### 3.1 O que a referência faz

- Seção **"Recommended Gear"** com subtítulo *"Curated picks to help you explore your interests"* e ícone de sacola.
- Grade de **8 produtos fixos no código**, em 1 coluna (celular), 2 (tablet) e 3 (desktop).
- Cada card: **título**, **badge de categoria** colorido, **descrição curta** de uma linha, texto *"Check price on Amazon"* e botão *"View on Amazon ↗"*. **Sem imagem e sem preço.**
- Categorias usadas: **Bondage**, **Sensory Play**, **Impact Play**, **Education**, **Aftercare**.
- Links no formato `https://www.amazon.com/dp/{ASIN}?tag={id-de-afiliado}`, sempre para a Amazon dos EUA, com `target="_blank"` e `rel="sponsored nofollow noopener noreferrer"`.
- Aviso no rodapé: *"Affiliate links: as an Amazon Associate, we earn from qualifying purchases at no extra cost to you."*
- Reordenação por interesse: quando recebe categorias em destaque, mapeia categorias do checklist (ex.: "Bondage", "Sensation Play") para categorias de produtos e coloca os relacionados primeiro, mantendo Educação e Aftercare sempre em destaque.
- **Sem busca e sem filtros** visíveis.

### 3.2 Pontos de atenção de privacidade na referência (não replicar)

- O código da seção registra o clique em afiliado junto com o **id do usuário logado** (`affiliateClick(user.id, productId, productName, category)`).
- O HTML inicial da referência carrega scripts de analytics de terceiros (Google Tag Manager / Google Analytics, Umami e um script compatível com Plausible).
- O KCM **não** deve associar cliques a usuário nem carregar analytics de terceiros.

### 3.3 O que funciona bem e deve inspirar o KCM

- Cards limpos, leves e legíveis, sem poluição visual.
- Badges de categoria com cores distintas.
- CTA claro que leva à loja em nova aba.
- Disclaimer de afiliado transparente e discreto.
- Não exibir preço (evita divergência com a loja).

### 3.4 Onde o KCM agrega valor

| Aspecto | Referência | KCM (proposta) |
| --- | --- | --- |
| Busca | Não tem | Busca instantânea por texto, sem acento/maiúsculas. |
| Filtros | Não tem | Categoria + tipo de oferta, combináveis com a busca. |
| Idiomas | Inglês | `pt-BR`, `en-US`, `es-ES`, com textos do produto por idioma. |
| Lojas/região | Só Amazon EUA | Links por idioma/região: Amazon BR / US / ES, Mercado Livre, lojas especializadas e links patrocinados diretos (**D3**). |
| Tipos de oferta | Só afiliado Amazon | Curadoria, afiliado e patrocinado, com identificação visual do patrocinado (**D5**). |
| Catálogo | Fixo no código | JSON versionado (Fase 1) → API/admin (Fase 2), sem mudar a UI. |
| Temas | Claro/escuro | 4 presets de tema do KCM. |
| Privacidade | Analytics de terceiros e clique ligado ao usuário | Zero-tracking: nenhum clique é registrado pelo KCM, nenhum dado do checklist sai do navegador. |

---

## 4. Privacidade, Compliance, SEO e Segurança

### 4.1 Links externos

- Todo link de produto: `<a target="_blank" rel="noopener noreferrer sponsored">`. Para links sem remuneração (curadoria), usar `rel="noopener noreferrer"`.
- Aceitar somente URLs `https://`; validar o JSON ao carregar e descartar links inválidos.
- O CTA deve informar a loja de destino e que abre em nova aba (texto acessível, ex.: `aria-label` "Ver {produto} na {loja} (abre em nova aba)").
- Não acrescentar às URLs de saída nenhum parâmetro derivado do usuário, da busca, do idioma escolhido além do necessário, ou do checklist.

### 4.2 Preços e regras dos programas de afiliados

- **Não exibir preço fixo** de produtos Amazon: sem a PA-API, preços estáticos ficam desatualizados e contrariam as regras do Programa de Associados. Usar "Ver preço na loja" / "Ver na loja ↗".
- Imagens de produtos da Amazon também têm regras próprias de uso; mais um motivo para a Fase 1 ser só texto ou usar imagens próprias/autorizadas (**D2**).
- Cada programa (Amazon Associados BR/US/ES, Mercado Livre, lojas especializadas) tem termos próprios, inclusive sobre conteúdo adulto (**D6**). Confirmar antes de publicar.

### 4.3 Transparência obrigatória

- Aviso visível na própria vitrine, antes ou logo abaixo dos cards, nos 3 idiomas. Propostas de texto (revisar com o PO):
  - **pt-BR:** "Alguns links desta página são de afiliados ou patrocinados. Se você comprar por eles, o KCM pode receber uma comissão, sem custo extra para você. Isso não altera nossas recomendações de segurança e consentimento."
  - **en-US:** "Some links on this page are affiliate or sponsored links. If you buy through them, KCM may earn a commission at no extra cost to you. This does not change our safety and consent guidance."
  - **es-ES:** "Algunos enlaces de esta página son de afiliados o patrocinados. Si compras a través de ellos, KCM puede recibir una comisión, sin coste adicional para ti. Esto no cambia nuestras recomendaciones de seguridad y consentimiento."
- Cards patrocinados identificados com selo "Patrocinado" / "Sponsored" / "Patrocinado" (es-ES).
- Base: CONAR (publicidade identificada, Brasil), FTC (divulgação de relação comercial, EUA), regras de publicidade na Espanha/UE e LGPD (transparência).
- Atualizar a Política de Privacidade e, se necessário, os Termos, explicando que ao clicar o usuário sai do KCM e passa a valer a política da loja.

### 4.4 Zero-tracking (regra do PO)

- Sem Google Analytics, pixels, tags ou scripts de redes de afiliados (que costumam gravar cookies).
- Sem registro de cliques no KCM na Fase 1. Se o PO quiser métricas depois, avaliar apenas contagem agregada e anônima no próprio backend, sem identificar usuário (**D7**/futuro).
- A busca e os filtros ficam só em memória; não vão para query string, `localStorage` ou servidor.
- **Integração futura com o checklist** ("Acessórios relacionados a esta prática"): calculada **100% no cliente**, a partir das respostas já presentes no navegador, sem enviar respostas, sem colocar respostas na URL e sem registrar quais produtos foram sugeridos. A vitrine nunca lê respostas do checklist na Fase 1.

### 4.5 Imagens e CSP

- A CSP atual (`img-src 'self' data: blob:`) bloqueia imagens de domínios externos. Opções: cards só texto (recomendado para a Fase 1), imagens próprias em `assets/store/`, ou liberar domínios específicos na CSP (não recomendado: a requisição da imagem revela o IP do usuário à loja/CDN antes de qualquer clique).

### 4.6 SEO

- Título e descrição próprios em `pages/seo`; canonical `/store`.
- Links de saída com `sponsored` (diretriz do Google para links pagos/afiliados).
- Inclusão no sitemap e indexação dependem de **D4**. Conteúdo adulto pode afetar classificação de anúncios e indexação; manter descrições informativas e sóbrias.

### 4.7 Acessibilidade

- Busca com `<label>` associado; filtros como grupo de botões ou `select` com rótulo.
- Resultado da busca anunciado por região `aria-live="polite"` (ex.: "12 produtos encontrados").
- Badges com texto (não só cor); contraste adequado nos 4 temas; foco visível.

---

## 5. Esboço do Contrato do JSON da Fase 1 (`store-catalog-v1.json`)

O mesmo formato deve ser devolvido por `GET /api/v1/store/products` na Fase 2, para que a UI não perceba a troca de origem.

```json
{
  "schemaVersion": "1.0",
  "catalogVersion": "2026.12.1",
  "updatedAt": "2026-12-26T00:00:00Z",
  "categories": [
    { "id": "bondage", "labelKey": "storeCategoryBondage", "sortOrder": 1 },
    { "id": "sensory", "labelKey": "storeCategorySensory", "sortOrder": 2 },
    { "id": "impact", "labelKey": "storeCategoryImpact", "sortOrder": 3 },
    { "id": "education", "labelKey": "storeCategoryEducation", "sortOrder": 4 },
    { "id": "aftercare", "labelKey": "storeCategoryAftercare", "sortOrder": 5 },
    { "id": "safety_hygiene", "labelKey": "storeCategorySafetyHygiene", "sortOrder": 6 },
    { "id": "apparel_fetish", "labelKey": "storeCategoryApparelFetish", "sortOrder": 7 },
    { "id": "other", "labelKey": "storeCategoryOther", "sortOrder": 99 }
  ],
  "partners": [
    { "id": "amazon-br", "name": "Amazon Brasil", "kind": "affiliate" },
    { "id": "partner-example", "name": "Loja Parceira", "kind": "sponsored" }
  ],
  "products": [
    {
      "id": "satin-blindfold",
      "categoryId": "sensory",
      "offerType": "affiliate",
      "active": true,
      "sortOrder": 10,
      "image": null,
      "content": {
        "pt-BR": { "title": "Venda de cetim", "shortDescription": "Venda macia para privação sensorial leve." },
        "en-US": { "title": "Satin blindfold", "shortDescription": "Soft blindfold for gentle sensory play." },
        "es-ES": { "title": "Antifaz de satén", "shortDescription": "Antifaz suave para juego sensorial ligero." }
      },
      "keywords": ["venda", "blindfold", "antifaz", "sensorial"],
      "links": [
        { "partnerId": "amazon-br", "locale": "pt-BR", "region": "BR", "url": "https://www.amazon.com.br/dp/EXEMPLO", "isDefault": false },
        { "partnerId": "amazon-br", "locale": null, "region": null, "url": "https://www.amazon.com/dp/EXEMPLO", "isDefault": true }
      ],
      "sponsorship": null,
      "relatedChecklistTags": []
    }
  ]
}
```

Observações:

- Os produtos e URLs acima são **apenas exemplos de estrutura** (`EXEMPLO`); o catálogo real será definido pelo PO.
- `offerType`: `curated` | `affiliate` | `sponsored`.
- `sponsorship` (quando patrocinado): `{ "partnerId": "...", "startsAt": "...", "endsAt": "..." }`. Na Fase 1 a vigência pode ser avaliada no cliente pela data atual; na Fase 2, pelo backend.
- `image`: `null` ou caminho relativo dentro de `assets/store/` (nunca URL externa, por causa da CSP e da privacidade).
- Escolha do link: link do idioma atual → link da região → link `isDefault`. Se não houver link válido, o produto não é exibido.
- `relatedChecklistTags`: reservado para a integração futura no cliente (§4.4); vazio na Fase 1.
- Textos de produto ficam no próprio catálogo por idioma (conteúdo), enquanto rótulos da interface ficam nos arquivos i18n.

### 5.1 Enums no frontend

```ts
export enum StoreCategory {
  Bondage = 'bondage',
  Sensory = 'sensory',
  Impact = 'impact',
  Education = 'education',
  Aftercare = 'aftercare',
  SafetyHygiene = 'safety_hygiene',
  ApparelFetish = 'apparel_fetish',
  Other = 'other',
}

export enum StoreOfferType {
  Curated = 'curated',
  Affiliate = 'affiliate',
  Sponsored = 'sponsored',
}
```

| Categoria | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `bondage` | Bondage | Bondage | Bondage |
| `sensory` | Sensorial | Sensory | Sensorial |
| `impact` | Impacto | Impact | Impacto |
| `education` | Educação / Livros | Education / Books | Educación / Libros |
| `aftercare` | Aftercare | Aftercare | Aftercare |
| `safety_hygiene` | Segurança / Higiene | Safety / Hygiene | Seguridad / Higiene |
| `apparel_fetish` | Vestuário / Fetiche | Apparel / Fetish | Vestuario / Fetiche |
| `other` | Outros | Other | Otros |

| Tipo de oferta | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `curated` | Curadoria | Curated | Selección |
| `affiliate` | Afiliado | Affiliate | Afiliado |
| `sponsored` | Patrocinado | Sponsored | Patrocinado |

---

## 6. Esboço de Estrutura no Projeto

### 6.1 Frontend — Fase 1 (Angular 22, padrão 4+1)

```text
frontend/src/assets/store/
└── store-catalog-v1.json

frontend/src/assets/i18n/pages/store/
├── pt-BR.json
├── en-US.json
└── es-ES.json

frontend/src/app/features/store/
├── store.routes.ts
├── index.ts
├── models/
│   ├── store-catalog.model.ts
│   └── enums/ (store-category.enum.ts, store-offer-type.enum.ts)
├── providers/
│   ├── store-catalog.provider.ts              # interface StoreCatalogProvider (token de injeção)
│   └── static-json-store-catalog.provider.ts  # Fase 1
├── services/
│   └── store-catalog.service.ts               # carrega, valida, resolve idioma/link
├── utils/
│   ├── store-search.util.ts                   # normalização sem acento + filtro combinado
│   └── store-link.util.ts                     # valida https e escolhe link por idioma/região
├── components/
│   ├── store-search-bar/                      # 4+1
│   ├── store-category-filter/                 # 4+1 (componente isolado do enum)
│   ├── store-offer-type-filter/               # 4+1
│   ├── store-product-card/                    # 4+1 (dumb)
│   ├── store-affiliate-disclosure/            # 4+1 (aviso legal)
│   └── store-empty-state/                     # 4+1
└── pages/
    └── store-page/                            # 4+1 (smart page)
```

Alterações pontuais previstas (somente quando a implementação for aprovada): `core/routes/app-routes.config.ts`, `app.routes.ts` (lazy load + aliases), `layouts/shell-footer.config.ts` (se **D4** aprovar), `environments/*` (flag `store.enabled`), `core/seo/public-seo-routes.json` e `public/sitemap.xml` (se indexável).

### 6.2 Backend — Fase 2 (.NET 10, Clean Architecture)

```text
backend/Core/KinkConsentManager.Core/
├── Domain/Entities/Store/        StoreProduct, StoreCategory, StoreOfferLink, StorePartner
├── Domain/Enums/Store/           StoreOfferType
├── Domain/Interfaces/            IStoreCatalogRepository, IStoreCatalogService
├── Service/Store/                StoreCatalogService (monta o contrato, aplica vigência)
└── Infrastructure/               mapeamento EF Core + migration (schema kink_consent), cache L1/L2

backend/APIs/KinkConsentManager.API/Controllers/
├── StoreController.cs            GET /api/v1/store/products (público, cache)
└── Admin/StoreAdminController.cs CRUD protegido (proteção a definir em D7)
```

Modelagem inicial:

| Entidade | Campos principais |
| --- | --- |
| `StoreProduct` | `Id`, `Slug`, `CategoryId`, `OfferType`, `Active`, `SortOrder`, `ImagePath`, textos por idioma (tabela de tradução ou JSON), `Keywords`, `SponsoredPartnerId`, `SponsoredStartsAt`, `SponsoredEndsAt`, `CreatedAt`, `UpdatedAt` |
| `StoreCategory` | `Id`, `Code` (igual ao enum do frontend), `LabelKey`, `SortOrder`, `Active` |
| `StoreOfferLink` | `Id`, `ProductId`, `PartnerId`, `Locale` (nulo = todos), `Region` (nulo = todas), `Url`, `IsDefault`, `LastCheckedAt`, `LastCheckStatus` |
| `StorePartner` | `Id`, `Name`, `Kind` (affiliate/sponsored/curated), `WebsiteUrl`, `Active` |

Cache: chave por versão do catálogo/idioma, invalidada em qualquer escrita do admin. O endpoint público devolve apenas produtos ativos e links válidos.

---

## 7. Decisões Pendentes do PO (D1 a D7)

| # | Decisão | Opções | Sugestão inicial |
| --- | --- | --- | --- |
| **D1** | Programas de afiliados/patrocinadores iniciais | Amazon Associados (BR/US/ES), Mercado Livre, lojas especializadas, patrocínio direto de marcas | Começar com 1 ou 2 programas já aprovados; catálogo pequeno e curado. |
| **D2** | Imagens ou cards só texto na Fase 1 | Só texto (como a referência) / imagens próprias em `assets/store/` / imagens externas (bloqueadas pela CSP) | Cards só texto na Fase 1. |
| **D3** | Política de links por idioma/país | Um link único para todos / link por idioma / link por região | Link por idioma com fallback para um link padrão. |
| **D4** | Entrada, rota e indexação | Link no footer e/ou menu; rota canônica `/store` ou `/loja`; incluir no sitemap | Footer (coluna Produto), canônica `/store` com aliases `/loja` e `/tienda`, indexar após revisão. |
| **D5** | Destaque visual de patrocinados | Selo apenas / selo + posição no topo / seção separada "Patrocinados" | Selo "Patrocinado" + posição no topo, sempre identificado. |
| **D6** | Moderação de categorias +18 frente às políticas das lojas | Quais categorias/produtos podem ser divulgados; restrições de cada programa | Revisão manual de cada produto e link antes de publicar; descrições sóbrias. |
| **D7** | Administração e métricas na Fase 2 | Como proteger o CRUD admin (não há papel de administrador identificado hoje); se haverá contagem de cliques e de que forma anônima | Definir antes da Fase 2; Fase 1 não depende disso. |

---

## 8. Próximos Passos Sugeridos

1. PO responde D1 a D6 (D7 pode ficar para a Fase 2).
2. Gerar `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` e `PLANO_IMPLEMENTACAO_FRONTEND.md` da Fase 1, seguindo o padrão de `docs/Features/done/FormularioContato/`.
3. Opcional: protótipo visual da vitrine (cards, busca, filtros, aviso legal) nos 3 idiomas e 4 temas.
4. Definir o catálogo inicial (produtos, categorias, links e parceiros) com o PO.
