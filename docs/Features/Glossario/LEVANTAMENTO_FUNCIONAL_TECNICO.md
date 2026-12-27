# Glossário (Glossary) — Levantamento Funcional e Técnico

> **Feature:** Página pública de Glossário educativo de termos de BDSM, kink, consentimento e dinâmicas de poder, com busca instantânea, filtro por categoria e navegação alfabética. Fase 1 opera com catálogo estático em JSON + i18n (padrão análogo ao Checklist do KCM); Fase 2 evolui para cadastro/CRUD no backend sem quebrar o contrato do frontend.
> **Status:** Fase 1 implementada e validada ([progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md))
> **Conteúdo:** gerado por IA, não revisado; data de revisão em branco
> **Atualização (26/12/2026):** o texto abaixo é o levantamento original. O catálogo previsto com 245 termos foi entregue com **242** (ver seção 7.1)
> **Data:** 26/12/2026
> **Pasta da Feature:** `docs/Features/Glossario/`
> **Referência analisada:** `https://kinkchecklist.com/glossary` (79 termos em 9 categorias) + cruzamento integral com o checklist do KCM (`checklist-v1.json` e `checklist-v1-complete.json` — 185 itens em 14 grupos)
> **Idiomas suportados:** `pt-BR`, `en-US` e `es-ES`

---

## 1. Visão Geral e Objetivos

O **Glossário do KCM** oferece a casais e pessoas usuárias definições claras, respeitosas e sem jargão excessivo sobre termos de BDSM, kink, consentimento, segurança e práticas presentes no próprio checklist do KCM.

### 1.1 Objetivos de Produto
- **Educação e clareza no preenchimento:** ajudar quem está preenchendo o checklist a entender termos como *Cane*, *Safeword*, *Aftercare*, *Shibari*, *RACK*, *SSC*, *Edging*, *Hot wax*, entre outros, sem precisar sair do KCM para buscar em sites externos com rastreadores.
- **Alinhamento ao catálogo real do KCM:** cobrir não apenas os **79 termos** da referência externa (`kinkchecklist.com/glossary`), mas também os **166 itens do checklist do KCM** que ainda não existem na referência (todos catalogados em `TERMOS_EXTRAIDOS_E_TRADUCOES.md`).
- **Entrega incremental sem retrabalho:** lançar rápido na **Fase 1** com JSON estático + i18n (custo zero de API e banco) usando uma abstração de provedor (`GlossaryCatalogProvider`) para plugar a **Fase 2** (backend + cadastro administrativo) sem alterar a UI.
- **Privacidade estrita (zero-tracking):** busca 100% em memória no navegador, sem Google Analytics, sem Umami, sem cookies de terceiros e sem registro de termos pesquisados.

---

## 2. Rotas e Pontos de Entrada

| Rota | Comportamento | Observação |
|---|---|---|
| `/glossary` | Rota canônica da página de Glossário | Lazy-loaded; suporta `pt-BR`, `en-US` e `es-ES` |
| `/glossario` | Alias / redirect para `/glossary` | Facilita acesso em português |
| `/glosario` | Alias / redirect para `/glossary` | Facilita acesso em espanhol |

### Pontos de Entrada na Interface
1. **Header / Menu de navegação:** link "Glossário" / "Glossary" / "Glosario" (condicionado à decisão D4).
2. **Footer:** link permanente na coluna de recursos/informações ao lado de Privacidade e Termos.
3. **Link contextual a partir das questões do Checklist (evolução natural na Fase 1.5 / Fase 2):** quando um item do checklist possuir correspondência em `relatedChecklistUids`, exibir um botão/link discreto *"Ver no glossário"* que abre a definição (em drawer/modal ou nova aba `/glossary#term-<slug>`) sem perder o progresso do preenchimento.

---

## 3. Resumo da Análise de Conteúdo (Referência vs. Checklist KCM)

A análise completa e as traduções nos 3 idiomas constam em `TERMOS_EXTRAIDOS_E_TRADUCOES.md`.

| Origem | Categorias / Grupos | Termos / Itens | Situação |
|---|---:|---:|---|
| `https://kinkchecklist.com/glossary` | 9 categorias | 79 termos | 100% extraídos e traduzidos para `pt-BR`, `en-US` e `es-ES` |
| `checklist-v1.json` (KCM) | 9 grupos | 51 itens | 100% contidos em `checklist-v1-complete.json` |
| `checklist-v1-complete.json` (KCM) | 14 grupos | 185 itens | 19 já cobertos pela referência; **166 ainda não existem** na referência |

**Observação importante sobre a referência:** o site `kinkchecklist.com/glossary` possui boa organização por 9 tópicos e barra A–Z, porém:
- Foca principalmente em vocabulário conceitual (papéis, dinâmicas, comunicação) e deixa de fora a maioria das práticas concretas do checklist do KCM (como *Hot wax*, *Ice & temperature play*, *Electro-stimulation*, *Play piercing*, *Knife play*, *Breathplay*, *Pet play*, *Chastity*, *Orgasm denial*, *Pegging*, *Sensory deprivation*, *Blindfold*, *Riding crop*, *Whip*, *Bastinado*, *Trampling*, *Nipple clamps*, *Watersports*, *Exhibitionism*, *Voyeurism*, *Latex*, *Leather*, etc.).
- Carrega scripts de terceiros (`umami.kinkchecklist.com`, `applause.kinkchecklist.com`, `supabase.co`) que **NÃO devem ser replicados** no KCM.

---

## 4. Contrato Otimizado do JSON (`glossary-v1.json`)

Seguindo exatamente a solicitação do PO — com `termId` (GUID), `categoryId` (GUID), `categoryName` (slug estável) e um array `languages` contendo o código do idioma, o nome e a descrição de forma otimizada (evitando campos soltos como `descriptionPTBR`, `descriptionENUS`, etc.) — o contrato único compartilhado entre **Fase 1 (JSON estático)** e **Fase 2 (API REST)** é:

### 4.1 Esquema TypeScript do Contrato

```ts
export type SupportedGlossaryLanguage = 'pt-BR' | 'en-US' | 'es-ES';

export interface GlossaryLocalizedText {
  readonly languageCode: SupportedGlossaryLanguage;
  readonly name: string;
  readonly description: string;
  readonly aliases?: readonly string[];
}

export interface GlossaryCategorySchema {
  readonly categoryId: string; // GUID RFC 4122 (ex.: "32d8e6a1-ba0d-4a6d-b93a-114b98536ad5")
  readonly categoryName: string; // slug estável (ex.: "impactplay")
  readonly sortOrder: number;
  readonly icon?: string; // opcional, compatível com app-icon do KCM
  readonly languages: readonly GlossaryLocalizedText[];
}

export interface GlossaryTermSchema {
  readonly termId: string; // GUID RFC 4122
  readonly slug: string; // identificador legível para âncora/URL (ex.: "cane")
  readonly categoryId: string; // GUID da categoria em categories[]
  readonly categoryName: string; // slug redundante útil para debug e leitura rápida
  readonly relatedChecklistUids?: readonly string[]; // questionUid(s) do checklist KCM
  readonly languages: readonly GlossaryLocalizedText[];
}

export interface GlossaryCatalogSchema {
  readonly schemaVersion: string; // ex.: "1.0.0"
  readonly updatedAt: string; // ISO-8601 UTC
  readonly defaultLanguage: SupportedGlossaryLanguage;
  readonly supportedLanguages: readonly SupportedGlossaryLanguage[];
  readonly categories: readonly GlossaryCategorySchema[];
  readonly terms: readonly GlossaryTermSchema[];
}
```

### 4.2 Exemplo Real Completo (incluindo `Cane` / `impactplay`)

```json
{
  "schemaVersion": "1.0.0",
  "updatedAt": "2026-12-26T19:00:00Z",
  "defaultLanguage": "pt-BR",
  "supportedLanguages": ["pt-BR", "en-US", "es-ES"],
  "categories": [
    {
      "categoryId": "32d8e6a1-ba0d-4a6d-b93a-114b98536ad5",
      "categoryName": "impactplay",
      "sortOrder": 1,
      "icon": "zap",
      "languages": [
        {
          "languageCode": "pt-BR",
          "name": "Impact Play",
          "description": "Práticas e instrumentos de impacto consensual aplicados ao corpo."
        },
        {
          "languageCode": "en-US",
          "name": "Impact Play",
          "description": "Consensual striking practices and impact implements applied to the body."
        },
        {
          "languageCode": "es-ES",
          "name": "Impact Play",
          "description": "Prácticas e instrumentos de impacto consensuado aplicados sobre el cuerpo."
        }
      ]
    },
    {
      "categoryId": "5a41f1e5-6540-4fcd-8879-e24301d77221",
      "categoryName": "limits-and-negotiation",
      "sortOrder": 2,
      "icon": "shield",
      "languages": [
        {
          "languageCode": "pt-BR",
          "name": "Limites e Negociação",
          "description": "Acordos prévios, limites rígidos/flexíveis e mecanismos de segurança."
        },
        {
          "languageCode": "en-US",
          "name": "Limits & Negotiation",
          "description": "Pre-scene agreements, hard/soft limits, and safety frameworks."
        },
        {
          "languageCode": "es-ES",
          "name": "Límites y Negociación",
          "description": "Acuerdos previos, límites duros/blandos y marcos de seguridad."
        }
      ]
    },
    {
      "categoryId": "fbeabb39-5fe2-46dc-af5c-65e1a95416fd",
      "categoryName": "sensation-pain",
      "sortOrder": 3,
      "icon": "flame",
      "languages": [
        {
          "languageCode": "pt-BR",
          "name": "Sensação e Dor Consensual",
          "description": "Estímulos térmicos, táteis, elétricos e sensoriais consensuais."
        },
        {
          "languageCode": "en-US",
          "name": "Sensation & Pain Play",
          "description": "Consensual thermal, tactile, electrical, and sensory stimulation."
        },
        {
          "languageCode": "es-ES",
          "name": "Sensación y Dolor Consensuado",
          "description": "Estímulos térmicos, táctiles, eléctricos y sensoriales consensuados."
        }
      ]
    }
  ],
  "terms": [
    {
      "termId": "dd646f2f-cf67-4165-89c6-508d1b0db199",
      "slug": "cane",
      "categoryId": "32d8e6a1-ba0d-4a6d-b93a-114b98536ad5",
      "categoryName": "impactplay",
      "relatedChecklistUids": ["question_cane_uid_do_checklist"],
      "languages": [
        {
          "languageCode": "pt-BR",
          "name": "Vara (Cane)",
          "description": "Vara fina e flexível — geralmente de rattan, bambu ou material sintético — usada no impact play consensual para produzir uma sensação aguda, concentrada e ardida em uma linha estreita de contato.",
          "aliases": ["Cane", "Caning", "Vara de rattan"]
        },
        {
          "languageCode": "en-US",
          "name": "Cane",
          "description": "A thin, flexible rod — typically rattan, bamboo, or synthetic — used in consensual impact play to deliver a sharp, concentrated, stinging sensation on a narrow contact line.",
          "aliases": ["Caning", "Impact cane"]
        },
        {
          "languageCode": "es-ES",
          "name": "Vara (Cane)",
          "description": "Vara fina y flexible —generalmente de ratán, bambú o material sintético— utilizada en el impact play consensuado para generar una sensación aguda, concentrada y punzante sobre una línea estrecha de contacto.",
          "aliases": ["Cane", "Caning"]
        }
      ]
    },
    {
      "termId": "6e1d43b9-ca55-46df-befd-f3df8d732a83",
      "slug": "safeword",
      "categoryId": "5a41f1e5-6540-4fcd-8879-e24301d77221",
      "categoryName": "limits-and-negotiation",
      "relatedChecklistUids": ["question_591cbd02-c955-4f49-a254-2b417284c1e3"],
      "languages": [
        {
          "languageCode": "pt-BR",
          "name": "Safeword (Palavra de segurança)",
          "description": "Palavra previamente combinada que interrompe ou pausa imediatamente uma cena de kink, independentemente do contexto, da intensidade ou do roleplay.",
          "aliases": ["Palavra de segurança", "Safe word"]
        },
        {
          "languageCode": "en-US",
          "name": "Safeword",
          "description": "An agreed-upon word that immediately stops or pauses a kink scene, regardless of context, intensity, or roleplay.",
          "aliases": ["Safe word", "Scene stop signal"]
        },
        {
          "languageCode": "es-ES",
          "name": "Safeword (Palabra de seguridad)",
          "description": "Palabra acordada de antemano que detiene o pausa de inmediato una escena de kink, sin importar el contexto, la intensidad o el roleplay.",
          "aliases": ["Palabra de seguridad"]
        }
      ]
    },
    {
      "termId": "14b03992-7364-4446-86f3-46303310778e",
      "slug": "hot-wax",
      "categoryId": "fbeabb39-5fe2-46dc-af5c-65e1a95416fd",
      "categoryName": "sensation-pain",
      "relatedChecklistUids": ["question_hot_wax_uid_do_checklist"],
      "languages": [
        {
          "languageCode": "pt-BR",
          "name": "Cera quente (Hot wax)",
          "description": "Aplicação consensual de cera derretida de velas próprias de baixo ponto de fusão sobre a pele para contraste térmico e estímulo sensorial.",
          "aliases": ["Wax play", "Cera de vela"]
        },
        {
          "languageCode": "en-US",
          "name": "Hot wax",
          "description": "Consensual dripping of melted low-temperature body-safe candle wax onto the skin for thermal contrast and sensory play.",
          "aliases": ["Wax play"]
        },
        {
          "languageCode": "es-ES",
          "name": "Cera caliente (Hot wax)",
          "description": "Aplicación consensuada de cera derretida de velas de bajo punto de fusión seguras para la piel con fines de contraste térmico y juego sensorial.",
          "aliases": ["Wax play"]
        }
      ]
    }
  ]
}
```

### 4.3 Por que este formato é ótimo para Fase 1 e Fase 2?
- **Normalização por idioma:** adicionar um novo idioma ou editar uma tradução não altera a estrutura das chaves nem gera propriedades duplicadas (`descriptionPTBR`, `descriptionENUS`, etc.).
- **GUIDs estáveis (`termId`, `categoryId`):** os mesmos GUIDs do JSON estático da Fase 1 viram diretamente as chaves primárias (`Guid`) no banco da Fase 2, preservando links, favoritos e integrações.
- **Compatibilidade direta com o Backend:** um `GET /api/v1/glossary` retorna exatamente `GlossaryCatalogSchema` (com filtro opcional `?lang=pt-BR` ou payload completo cacheado em L1/L2).

---

## 5. Estratégia em 2 Fases

### 5.1 Fase 1 — MVP (Frontend JSON + i18n, padrão Checklist)

| Componente | Local / Responsabilidade |
|---|---|
| Catálogo de termos | `frontend/src/assets/schemas/glossary-v1.json` (mesmo diretório de `checklist-v1.json`) |
| Textos de UI (títulos, filtros, botões, estados vazios, acessibilidade, SEO) | `frontend/src/assets/i18n/pages/glossary/{pt-BR,en-US,es-ES}.json` carregado via `CompositeTranslateLoader` |
| Abstração de dados | Interface `GlossaryCatalogProvider` + `GLOSSARY_CATALOG_PROVIDER` (`InjectionToken`) |
| Implementação Fase 1 | `StaticJsonGlossaryProvider` (carrega `./assets/schemas/glossary-v1.json` via `HttpClient` com `shareReplay(1)`) |
| Busca e filtros | 100% client-side em `GlossaryService` com `computed()` signals: normalização Unicode (`NFD` sem acentos, case-insensitive), busca em `name`, `description` e `aliases`, filtro por `categoryId`, e índice alfabético A–Z baseado no idioma ativo |
| Ordenação | `Intl.Collator(activeLang, { sensitivity: 'base' })` para ordenação alfabética correta em `pt-BR`, `en-US` e `es-ES` |
| Validação em build/CI | Script `frontend/scripts/check-glossary-catalog.mjs` garantindo GUIDs válidos/únicos, `categoryId` íntegros e paridade nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`) |

### 5.2 Fase 2 — Evolução para Backend e Cadastro (CRUD)

Quando o PO desejar cadastrar, editar ou publicar termos sem novo deploy do frontend:

1. **Troca transparente no frontend:** implementar `ApiGlossaryProvider` apontando para `GET /api/v1/glossary` e trocar apenas o provider no `GLOSSARY_CATALOG_PROVIDER` (com fallback opcional para `glossary-v1.json` em modo offline/erro).
2. **Cache Multi-Tier no Backend:** usar `IResilientMultiTierCacheService` (L1 memória + L2 distribuído) existente no KCM + `ETag` / `Cache-Control` para latência mínima e zero sobrecarga no banco.
3. **Modelagem EF Core sugerida (preservando os GUIDs da Fase 1):**
   - `GlossaryCategory` (`Id: Guid`, `Slug: string`, `SortOrder: int`, `Icon: string?`, `IsActive: bool`, `CreatedAtUtc`, `UpdatedAtUtc`)
   - `GlossaryCategoryTranslation` (`CategoryId: Guid`, `LanguageCode: string`, `Name: string`, `Description: string`) — PK composta `(CategoryId, LanguageCode)`
   - `GlossaryTerm` (`Id: Guid`, `Slug: string`, `CategoryId: Guid`, `IsPublished: bool`, `CreatedAtUtc`, `UpdatedAtUtc`)
   - `GlossaryTermTranslation` (`TermId: Guid`, `LanguageCode: string`, `Name: string`, `Description: string`, `AliasesJson: string?`) — PK composta `(TermId, LanguageCode)`
   - `GlossaryTermChecklistLink` (`TermId: Guid`, `QuestionUid: string`) — liga cada termo a uma ou mais questões do checklist
4. **Endpoints futuros:**
   - Público: `GET /api/v1/glossary` (catálogo completo publicado) e `GET /api/v1/glossary/terms/{slug}`
   - Administrativo (autenticado com role admin + auditoria): `POST/PUT/DELETE /api/v1/admin/glossary/categories` e `/terms`
5. **Seed inicial:** importação direta do `glossary-v1.json` da Fase 1 mantendo todos os `termId` e `categoryId`.

---

## 6. Requisitos Não Funcionais: SEO, Acessibilidade, Privacidade e Segurança

- **SEO:**
  - Meta tags dinâmicas por idioma via `SeoMetaService` e `SeoTitleStrategy` existentes no KCM.
  - Inclusão de `/glossary` em `frontend/scripts/seo-files-generator.js` (sitemap e rotas pré-renderizáveis).
  - Marcação semântica (`<main>`, `<section>`, `<article>`, `<nav aria-label="...">`, headings hierárquicos `h1` → `h2` → `h3`).
  - JSON-LD `DefinedTermSet` / `WebPage` gerado localmente sem scripts externos (opcional na Fase 1).
- **Acessibilidade (WCAG 2.1 AA):**
  - Barra de busca com `<label>` associado, botão de limpar acessível e `aria-live="polite"` anunciando a contagem de resultados filtrados.
  - Barra alfabética A–Z com letras sem termos claramente marcadas como `disabled` / `aria-disabled="true"`.
  - Contraste validado nos **4 temas** do `ThemeService` do KCM e compatível com o `AccessibilityService` (leitura em voz alta / foco visível).
- **Privacidade Estrita (Zero-Tracking):**
  - **Zero** Google Analytics, **zero** Umami, **zero** scripts externos.
  - Os termos digitados na busca permanecem exclusivamente em memória (`signal`) e **não são enviados** para logs, telemetria ou query strings persistidas em histórico externo (decisão D5 define se o filtro de categoria ou âncora `#slug` entra na URL).
- **Segurança:**
  - Renderização exclusivamente via interpolação Angular (`{{ term.description }}`), **nunca** `[innerHTML]`, eliminando qualquer vetor de XSS mesmo quando os dados vierem de CRUD na Fase 2.
  - Nenhum relaxamento da CSP atual do KCM.

---

## 7. Decisões Pendentes para o PO (`D1`–`D7`)

| ID | Decisão | Opções | Recomendação inicial |
|---|---|---|---|
| **D1** | Escopo inicial de termos no `glossary-v1.json` da Fase 1 | (A) Apenas os 79 termos da referência; (B) Os 79 da referência + os 51 itens do `checklist-v1.json`; (C) Os 79 da referência + todos os 166 itens ausentes do `checklist-v1-complete.json` (245 termos totais) | **(C)** — aproveita os textos já validados do próprio i18n do KCM e cobre 100% do checklist completo |
| **D2** | Taxonomia de categorias | (A) Unificar categorias da referência (9) + grupos do KCM (14) em ~12 categorias limpas (ex.: `impactplay`, `bondage`, `sensation-pain`, `roles`, `dynamics`, `limits-and-negotiation`, etc.); (B) Manter os 9 buckets da referência e encaixar os 166 itens neles | **(A)** — mantém slugs curtos e intuitivos como `impactplay` (citado pelo PO) sem sobrecarregar uma única categoria |
| **D3** | Feature flag de lançamento | (A) Publicar direto em `/glossary`; (B) Proteger com flag `glossary.enabled` em `environment` | **(A)** ou **(B)** conforme cronograma de revisão editorial dos 245 termos |
| **D4** | Posição na navegação principal | (A) Header + Footer; (B) Apenas Footer + link contextual no Checklist | **(A)** — alta utilidade para visitantes novos e bom ganho de SEO orgânico |
| **D5** | Sincronização de filtros com a URL | (A) Apenas âncora de termo (`/glossary#cane`) sem query string de busca; (B) `?category=impactplay` na URL, mas nunca `?q=` | **(A)** ou **(B)** — nunca colocar o texto livre digitado (`?q=`) na URL para preservar privacidade |
| **D6** | Link contextual nas questões do Checklist | (A) Incluir já na Fase 1; (B) Deixar para Fase 1.5 após validar a página do Glossário | **(B)** — mantém o MVP enxuto e focado na página `/glossary` |
| **D7** | Nível de risco / selo educativo por termo | (A) Apenas nome, categoria e descrição na Fase 1; (B) Incluir selo opcional de atenção (ex.: *RACK / Alto Risco*) para práticas de borda | **(B)** como campo opcional `riskLevel?: 'standard' | 'elevated' | 'high'` já previsto no schema, sem obrigar preenchimento imediato |

### 7.1 Situação das decisões (26/12/2026)

| ID | Situação | Origem |
|---|---|---|
| **D1** | Retiradas 3 perguntas de preferência (`attraction-body-types`, `attraction-body-features`, `attraction-hair`): de 245 para **242** termos | Confirmado pelo PO em 26/12/2026 |
| **D2** | Mantidas as 23 categorias por ora; `cane`, `flogger` e `paddle` em `impact-play` | Confirmado pelo PO em 26/12/2026 |
| **D3** | Opção (A): publicado direto em `/glossary`, sem feature flag | Conforme implementado, sem confirmação registrada do PO |
| **D4** | Opção (A): link no menu do topo e no rodapé | Conforme implementado, sem confirmação registrada do PO |
| **D5** | Opção (A): só a âncora `#slug` na URL; busca, categoria e letra ficam em memória | Conforme implementado, sem confirmação registrada do PO |
| **D6** | Opção (B): sem link nas perguntas do checklist; `relatedChecklistUids` e `findByChecklistUid` já preparados | Conforme implementado, sem confirmação registrada do PO |
| **D7** | Selo `high` em `scat` e `vomit`; `elevated` em `play-piercing`, `electro-stimulation`, `semenawa` e `edge-play` (os termos que já tinham `high` seguem) | Confirmado pelo PO em 26/12/2026 |
