# Configuração de comportamento de UI (`core/config`)

Esta pasta guarda tempos, limites e modos da interface que **não são sensíveis**. Os arquivos JSON são importados no bundle durante o build, então não há `fetch` na inicialização. Isso evita qualquer espera extra antes de o app abrir, que foi a causa do bug de tela preta no mobile.

| Arquivo                   | Para que serve                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `ui-behavior.json`        | Valores ativos: loading, movimentos da landing, loading de workers, resiliência e aquecimento da API. |
| `ui-behavior.schema.json` | JSON Schema: autocomplete, descrição no hover e validação no editor.                                  |
| `ui-behavior.config.ts`   | Tipos e o token `UI_BEHAVIOR_CONFIG`, que é como o código lê o JSON.                                  |
| `loading-seasons.json`    | Datas comemorativas usadas só para escolher as frases do loading festivo.                             |
| `*.spec.ts`               | Testes: valores válidos, JSON conforme o schema e scripts de build.                                   |

**Não coloque aqui:** segredos, chaves, URLs de API ou do site, nem dados de deploy. Esses valores ficam em `src/environments/` e são injetados no build.

> JSON não aceita comentários (`//`). A documentação de cada chave fica no `ui-behavior.schema.json`. Passe o mouse sobre a chave no VS Code ou no Antigravity para ver a descrição, ou use `Ctrl+Espaço` para listar as opções.

---

## 1. `loading`: o loading do site

### 1.1 `mode`: sóbrio ou festivo

| Valor                            | O que o usuário vê                                                                          | Tempo mínimo                                                                                                                                     | Frase engraçada                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `"sober"` _(padrão recomendado)_ | Spinner neutro com "Carregando…", nas cores do tema do app (P&B, vermelho, alto contraste). | Nenhum: aparece só enquanto o site realmente carrega (primeiro acesso ou reload após erro de chunk).                                             | Não                                               |
| `"festive"`                      | Diabinho animado estalando o chicote.                                                       | `initialMinDisplayMs` em toda entrada e reload, **só fora das páginas públicas** (landing, about, help etc. continuam rápidas por causa do SEO). | Sim, sorteada, e temática nas datas comemorativas |

Vale para todos os modos:

- O **loading de navegação** (troca de página cujo código ainda está sendo baixado) só aparece depois de `navigationDelayMs`. No modo sóbrio ele só aparece com `soberNavigationLoading: true` (padrão `false`, sem spinner entre páginas); no festivo aparece sempre. Em qualquer modo ele é o spinner sóbrio; o diabinho fica só no loading inicial (inclusive após reload por erro de chunk) e no easter egg do modo festivo.
- O sorteio é um **"saco embaralhado"**: cada frase do pool aparece uma vez, em ordem aleatória, até todas terem saído; aí começa um novo ciclo, sem repetir a última mostrada na virada. O estado do ciclo fica em `localStorage` (`kcm:loading-tagline-bag` para o loading e o duplo clique; `kcm:mascot-message-bag` para o mascote) e vale entre recarregamentos. Se o pool mudar (dia, mês ou temporada nova), o ciclo se ajusta sozinho. Com uma só frase no pool, ela se repete; storage indisponível não gera erro.
- O **easter egg** (duplo clique na marca do cabeçalho) sempre mostra o diabinho com frase, por `easterEggDurationMs`, mesmo no modo sóbrio.
- Com **movimento reduzido** (configuração do sistema ou botão de acessibilidade do app), não há tempo mínimo e a animação fica parada.

**Splash do `index.html`:** é o que aparece antes do JavaScript carregar. É só HTML e CSS, **sem nenhum script**. O `scripts/boot-loader-mode-updater.js` grava no `<html>`, no build (`prebuild` e `prestart`), o atributo `data-kcm-loader="sober|festive"`, que escolhe a figura só por CSS. O Angular lê o mesmo `loading.mode`, então o splash e o app mostram sempre o mesmo modo.

Decisão do PO (2026-12-17): o modo é fixo por build; não existe alternância por recarregamento. No `festive`, nos dias festivos (`loading-seasons.json`) muda só a frase.

**`npm start` e `npm run build`:** o `prestart` e o `prebuild` rodam `scripts/environment-build-orchestrator.js`, que aplica o modo do JSON no `index.html`. Sem o `prestart`, o `ng serve` ficaria com o atributo antigo e o splash sairia no modo errado (sóbrio) antes de o app entrar com o diabinho. Depois de mudar `loading.mode`, reinicie o `npm start`.

- O splash sóbrio é sempre cinza neutro, porque antes do JS não dá para saber o tema salvo pelo usuário.

**Override no deploy, sem mexer no JSON:** defina a variável `KCM_LOADING_MODE` (`sober` ou `festive`) no pipeline: GitHub Actions _Variables_, variable group do Azure DevOps, GitLab ou `--build-arg` do Docker. Valor inválido derruba o build de propósito.

### 1.2 Tempos do loading

| Chave                      | Padrão  | O que controla                                                                                                                                                                        | Faixa sugerida                                 |
| -------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `navigationDelayMs`        | `150`   | Espera antes de mostrar o loading ao trocar de página. Evita "piscar" em navegações rápidas.                                                                                          | 100–300                                        |
| `soberNavigationLoading`   | `false` | Só no modo sóbrio: `true` mostra o spinner ao trocar de página; `false` troca sem spinner. No festivo o spinner aparece sempre.                                                       | `false` ou `true`                              |
| `initialMinDisplayMs`      | `1600`  | Tempo mínimo do diabinho na entrada (**só no festivo**). 1600 ms equivale a um ciclo completo do chicote. Conta desde o início da página, então em conexão lenta não acrescenta nada. | 0 (desliga), 1600 (1 ciclo) ou 3200 (2 ciclos) |
| `easterEggDurationMs`      | `15000` | Quanto tempo o easter egg fica na tela (Esc ou clique fecham antes).                                                                                                                  | 5000–15000                                     |
| `brandDoubleClickWindowMs` | `250`   | Janela para distinguir clique simples (vai para a home) de duplo clique (easter egg) na marca.                                                                                        | 200–350                                        |

---

## 2. Configurações ideais por cenário

### 2.1 Dia a dia (recomendado): sóbrio e rápido

```json
"loading": {
  "mode": "sober",
  "navigationDelayMs": 150,
  "initialMinDisplayMs": 1600,
  "easterEggDurationMs": 15000,
  "brandDoubleClickWindowMs": 250
}
```

O `initialMinDisplayMs` pode ficar em 1600: o modo sóbrio ignora esse valor, e ele já fica pronto para quando o festivo for ligado.

### 2.2 Data festiva (Natal, Halloween, Dia do Fetiche…): festivo

```json
"loading": {
  "mode": "festive",
  "navigationDelayMs": 150,
  "initialMinDisplayMs": 1600,
  "easterEggDurationMs": 15000,
  "brandDoubleClickWindowMs": 250
}
```

Por que esses valores:

- **`initialMinDisplayMs: 1600`:** um ciclo do chicote basta para a pessoa ver a animação e a frase sem sentir que o site está lento. Evite passar de **3200** (dois ciclos), porque a espera começa a incomodar.
- **`navigationDelayMs: 150`:** mantenha. Aumentar não deixa o festivo mais visível; só atrasa o feedback quando a rede está lenta.
- **`easterEggDurationMs: 15000`:** é o suficiente para "descobrir" a brincadeira. Abaixo de 5000 ninguém lê a frase.

Lembre de **voltar para `sober`** depois da data.

### 2.3 Festivo fixo: a frase muda sozinha nos dias festivos

```json
"loading": { "mode": "festive", "navigationDelayMs": 150, "initialMinDisplayMs": 1600, "easterEggDurationMs": 15000, "brandDoubleClickWindowMs": 250 }
```

O diabinho aparece o ano todo (modo fixo por build, decisão do PO de 2026-12-17). Nos dias festivos de `loading-seasons.json`, muda só a frase; não precisa de deploy em data nenhuma.

### 2.4 Demonstração e testes do visual

Use `mode: "festive"` com `initialMinDisplayMs: 3200` para ter tempo de observar a animação. **Não suba isso para produção.**

---

## 3. `loading-seasons.json`: datas comemorativas

Elas escolhem **apenas as frases** do loading festivo (e do easter egg); não ligam nem desligam o modo.

| `id`         | Período (MM-DD, inclusivo)                                    |
| ------------ | ------------------------------------------------------------- |
| `christmas`  | 12-20 a 12-26                                                 |
| `new-year`   | 12-30 a 01-02 (cruza o ano)                                   |
| `valentine`  | 02-14 e 06-12 (Valentine's Day e Dia dos Namorados no Brasil) |
| `halloween`  | 10-29 a 10-31                                                 |
| `fetish-day` | 01-15                                                         |
| `bdsm-day`   | 07-24                                                         |

Para **adicionar uma data** (exemplo: Carnaval):

1. Inclua `{ "id": "carnival", "ranges": [{ "from": "02-28", "to": "03-04" }] }` em `loading-seasons.json`. Datas móveis precisam ser atualizadas a cada ano.
2. Em `core/services/loading-taglines.config.ts`, associe o `id` às chaves de frase no mapa `SEASON_TAGLINE_KEYS`, por exemplo `carnival: ['loadingTaglineCarnival1']`. Sem essa linha, a data usa as frases padrão.
3. Crie as chaves em `assets/i18n/loading-mascot/{pt-BR,en-US,es-ES}.json` (namespace `ui`; as frases do loading e do mascote ficam nessa pasta, não em `common/`), com paridade nos três idiomas, e rode `npm.cmd run check:i18n`.
4. Rode os testes: `npx.cmd jest src/app/core`.

### 3.1 Frases por data específica (só no resource, sem código)

Para mostrar uma frase em uma data específica, acrescente a chave em `assets/i18n/loading-mascot/{pt-BR,en-US,es-ES}.json` (namespace `ui`). Não mexa em código nem em `loading-seasons.json`. As chaves são descobertas em runtime e seguem o regex `^loadingTaglineDate(\d{8}|\d{6})(?:_\d+)?$`:

| Chave                          | Vale                        |
| ------------------------------ | --------------------------- |
| `loadingTaglineDate20261225`   | só em 25/12/2026            |
| `loadingTaglineDate20261225_2` | 25/12/2026 (2ª frase)       |
| `loadingTaglineDate202612`     | dezembro de 2026 inteiro    |
| `loadingTaglineDate202612_3`   | dezembro de 2026 (3ª frase) |

Precedência do pool de frases (data local): **frases do dia, depois do mês, depois a temporada de `loading-seasons.json`, depois as padrão**. O easter egg do mascote usa o mesmo pool, somado às mensagens próprias dele.

- A chave precisa existir nos **3 idiomas** (o `check:i18n` acusa a falta de paridade). Data inválida (mês fora de 01 a 12, dia que não existe) é ignorada, e um teste lê o resource real e quebra o CI se alguma chave estiver mal escrita.
- Antes de as traduções carregarem (loading inicial) vale a temporada ou a padrão.

### 3.2 Campanhas no tooltip da marca (só no resource)

O `title` do ícone da marca (header e rodapé) usa as chaves `ui.brandCampaign*` de `assets/i18n/brand-campaigns/{pt-BR,en-US,es-ES}.json`, que **se repetem todo ano**: `brandCampaignMMDD` (dia), `brandCampaignMM` (mês inteiro) e sufixo `_N` para várias no mesmo dia (ex.: `brandCampaign1120_2`). O dia tem prioridade sobre o mês; várias campanhas viram linhas do `title`. Sem campanha, vale o título do app. Não mexe em código nem em `loading-seasons.json`.

- As chaves `loadingTaglineDate20261225`, `20261225_2`, `20270101`, `202702` (Carnaval) e `202706` (namorados e festa junina) que já estão no resource são **exemplos** e podem ser apagadas depois da data (nos 3 idiomas).

---

### 3.3 Versões da marca por data (`brand-versions.json`)

O desenho da marca (header e rodapé) muda nas datas comemorativas. A versão do dia vem de `resolveBrandVersionId` (`core/services/brand-version.config.ts`), que lê as **temporadas** de `loading-seasons.json` (o `id` da temporada é o `id` da versão) e as **campanhas** de `brand-versions.json`:

| Versão (`id`)         | Datas                         | Fonte                  |
| --------------------- | ----------------------------- | ---------------------- |
| `christmas`           | 12-20 a 12-26                 | `loading-seasons.json` |
| `new-year`            | 12-30 a 01-02                 | `loading-seasons.json` |
| `valentine`           | 02-14 e 06-12                 | `loading-seasons.json` |
| `halloween`           | 10-29 a 10-31                 | `loading-seasons.json` |
| `fetish-day`          | 01-15                         | `loading-seasons.json` |
| `bdsm-day`            | 07-24                         | `loading-seasons.json` |
| `black-consciousness` | 11-20                         | `brand-versions.json`  |
| `trans`               | 01-29, 03-31, 11-20           | `brand-versions.json`  |
| `pride`               | 05-17, 06-28 e o mês de junho | `brand-versions.json`  |
| `lesbian`             | 08-29                         | `brand-versions.json`  |
| `bisexual`            | 09-23                         | `brand-versions.json`  |
| `women`               | 03-08                         | `brand-versions.json`  |
| `violence-women`      | 11-25                         | `brand-versions.json`  |
| `aids`                | 12-01                         | `brand-versions.json`  |
| `sex-workers`         | 12-17                         | `brand-versions.json`  |

- **Precedência:** 1) dia exato (campanhas com `days` e temporadas de um dia só); 2) temporada com intervalo (`christmas`, `new-year`, `halloween`); 3) mês (`months`, hoje só junho = `pride`); 4) `default`. Assim, 06-12 mostra Namorados e o resto de junho mostra Orgulho.
- **11-20:** a Consciência Negra vence a Memória Trans porque vem antes em `brand-versions.json` (a ordem da lista decide empates no mesmo dia). O tooltip continua listando as duas campanhas.
- **Tooltip e versão são independentes:** o texto vem das chaves `brandCampaign*` (seção 3.2); o desenho vem deste JSON e das temporadas. Um teste de alinhamento lê `brand-campaigns/pt-BR.json` e quebra o CI se alguma data de tooltip não tiver versão.
- **Como adicionar uma versão:** 1) inclua o `id` em `BrandVersionId` (`brand-version.config.ts`); 2) acrescente `{ id, days, months }` em `brand-versions.json` (ou uma temporada em `loading-seasons.json`, ver seção 3); 3) crie a peça em `shared/components/brand-mark/pieces/` se precisar de um acessório novo; 4) registre o layout em `BRAND_MARK_LAYOUTS` (`brand-mark.config.ts`); 5) cubra as datas de borda nos specs.

---

## 4. Demais blocos

| Bloco               | Uso                                                                                                             | Observações                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uiMotion`          | Carrossel e animações de entrada da landing, e o tooltip aberto por toque.                                      | Valores em ms. Animações longas demais deixam a landing "lenta". `tapTooltipDisplayMs` (padrão `5000`) é quanto tempo o tooltip do ícone da marca (header e rodapé) fica visível depois de um clique ou toque, para quem não tem hover (celular e PWA).                                                                                                                                  |
| `workerLoading`     | Overlay de importação e tarefas em worker (progresso virtual).                                                  | Aceita override no build por `WORKER_LOADING_DELAY_MS`, `WORKER_LOADING_START_DELAY_MS` e `WORKER_LOADING_COMPLETION_DELAY_MS`, aplicado por `scripts/ui-behavior-config-updater.js`. `virtualProgressCap` fica entre 1 e 99.                                                                                                                                                            |
| `resilience`        | Limiares de erro grave, API fora, 429 e aviso de conexão restaurada.                                            | Reservado para a feature StatusPages (pausada). Ainda não tem consumidor. `rateLimitMaxCooldownMs` precisa ser maior ou igual a `rateLimitDefaultCooldownMs`.                                                                                                                                                                                                                            |
| `checklistVersions` | Edições do checklist com cartão no painel.                                                                      | `offered` (padrão `[0, 1]`): 0 = Mínima, 1 = Completa. Outro valor, lista vazia ou repetida falha o build.                                                                                                                                                                                                                                                                               |
| `contactForm`       | Opções do formulário público de contato (`images`).                                                             | `images.enabled` liga/desliga imagens (padrão `false`: a API não aceita imagens até o SmartCoreHub aceitar anexo; override no build: `KCM_CONTACT_IMAGES_ENABLED`), `images.maxCount` (1–3, padrão `3`), `images.maxTotalBytes` (padrão `900000`) e `images.maxDimensionPx` (padrão `1600`). Os tipos aceitos (PNG, JPEG, WebP) são fixos no código.                                                                                                 |
| `apiWarmup`         | Aquecimento da API: `GET /health` em segundo plano na abertura ou reload, para acordar o App Service que dorme. | `enabled` liga/desliga (padrão `false`, para reduzir custo); `intervalMs` (padrão `1200000` = 20 min, o tempo em que o App Service Free dorme) é o tempo em que um `/health` com 200 vale. A data fica em `localStorage` (`kcm:api-warmup-last-success`); F5 antes do intervalo não chama. Overrides no build: `KCM_API_WARMUP_ENABLED` (`true`/`false`) e `KCM_API_WARMUP_INTERVAL_MS`. |

---

## 5. Como alterar com segurança

1. Edite `ui-behavior.json`. O editor avisa se o valor estiver fora do schema.
2. Se criar uma chave nova, atualize **também** `ui-behavior.schema.json` (com `description` em português) e a interface em `ui-behavior.config.ts`. O spec do schema falha se faltar algum dos dois.
3. Valide em `frontend/`:

   ```powershell
   npx.cmd jest src/app/core/config
   npm.cmd run build:prod
   ```

4. Depois do build, confira o atributo `data-kcm-loader` em `src/index.html`: ele deve corresponder ao modo esperado.

Referências: `docs/Melhorias/loading animado.md` (decisões do PO e histórico) e `docs/ARCHITECTURE.md`, seção "Configuração de comportamento de UI".
