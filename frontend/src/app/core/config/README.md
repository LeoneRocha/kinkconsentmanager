# Configuração de comportamento de UI (`core/config`)

Esta pasta guarda tempos, limites e modos da interface que **não são sensíveis**. Os arquivos JSON são importados no bundle durante o build, então não há `fetch` na inicialização. Isso evita qualquer espera extra antes de o app abrir, que foi a causa do bug de tela preta no mobile.

| Arquivo | Para que serve |
|---|---|
| `ui-behavior.json` | Valores ativos: loading, movimentos da landing, loading de workers e resiliência. |
| `ui-behavior.schema.json` | JSON Schema: autocomplete, descrição no hover e validação no editor. |
| `ui-behavior.config.ts` | Tipos e o token `UI_BEHAVIOR_CONFIG`, que é como o código lê o JSON. |
| `loading-seasons.json` | Datas comemorativas usadas pelo modo `auto` e pelas frases do loading. |
| `*.spec.ts` | Testes: valores válidos, JSON conforme o schema e scripts de build. |

**Não coloque aqui:** segredos, chaves, URLs de API ou do site, nem dados de deploy. Esses valores ficam em `src/environments/` e são injetados no build.

> JSON não aceita comentários (`//`). A documentação de cada chave fica no `ui-behavior.schema.json`. Passe o mouse sobre a chave no VS Code ou no Antigravity para ver a descrição, ou use `Ctrl+Espaço` para listar as opções.

---

## 1. `loading`: o loading do site

### 1.1 `mode`: sóbrio, festivo ou automático

| Valor | O que o usuário vê | Tempo mínimo | Frase engraçada |
|---|---|---|---|
| `"sober"` *(padrão recomendado)* | Spinner neutro com "Carregando…", nas cores do tema do app (P&B, vermelho, alto contraste). | Nenhum: aparece só enquanto o site realmente carrega (primeiro acesso ou reload após erro de chunk). | Não |
| `"festive"` | Diabinho animado estalando o chicote. | `initialMinDisplayMs` no primeiro carregamento, **só fora das páginas públicas** (landing, about, help etc. continuam rápidas por causa do SEO). | Sim, sorteada, e temática nas datas comemorativas |
| `"auto"` | Festivo nas datas de `loading-seasons.json`, sóbrio no resto do ano. | Segue o modo em vigor. | Segue o modo em vigor |

Vale para todos os modos:

- O **loading de navegação** (troca de página cujo código ainda está sendo baixado) só aparece depois de `navigationDelayMs`. No sóbrio ele é o spinner; no festivo, o diabinho.
- O **easter egg** (duplo clique na marca do cabeçalho) sempre mostra o diabinho com frase, por `easterEggDurationMs`, mesmo no modo sóbrio.
- Com **movimento reduzido** (configuração do sistema ou botão de acessibilidade do app), não há tempo mínimo e a animação fica parada.

**Splash do `index.html`:** é o que aparece antes do JavaScript carregar. Ele segue o modo **no momento do build**: o script `scripts/boot-loader-mode-updater.js` grava `data-kcm-loader="sober|festive"` no `<html>`.

- No `auto`, vale a data do build. Perto das datas festivas, o `index.html` pode aparecer alterado no diff.
- O splash sóbrio é sempre cinza neutro, porque antes do JS não dá para saber o tema salvo pelo usuário.

**Override no deploy, sem mexer no JSON:** defina a variável `KCM_LOADING_MODE` (`sober`, `festive` ou `auto`) no pipeline: GitHub Actions *Variables*, variable group do Azure DevOps, GitLab ou `--build-arg` do Docker. Valor inválido derruba o build de propósito.

### 1.2 Tempos do loading

| Chave | Padrão | O que controla | Faixa sugerida |
|---|---|---|---|
| `navigationDelayMs` | `150` | Espera antes de mostrar o loading ao trocar de página. Evita "piscar" em navegações rápidas. | 100–300 |
| `initialMinDisplayMs` | `1600` | Tempo mínimo do diabinho na entrada (**só no festivo**). 1600 ms equivale a um ciclo completo do chicote. Conta desde o início da página, então em conexão lenta não acrescenta nada. | 0 (desliga), 1600 (1 ciclo) ou 3200 (2 ciclos) |
| `easterEggDurationMs` | `15000` | Quanto tempo o easter egg fica na tela (Esc ou clique fecham antes). | 5000–15000 |
| `brandDoubleClickWindowMs` | `250` | Janela para distinguir clique simples (vai para a home) de duplo clique (easter egg) na marca. | 200–350 |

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

Lembre de **voltar para `sober`** (ou deixar `auto`) depois da data.

### 2.3 "Liga e esquece": automático

```json
"loading": { "mode": "auto", "navigationDelayMs": 150, "initialMinDisplayMs": 1600, "easterEggDurationMs": 15000, "brandDoubleClickWindowMs": 250 }
```

Fica festivo sozinho nas datas abaixo e sóbrio no resto do ano. Como o splash é decidido no build, **faça um deploy no início e outro no fim de cada data**, ou agende builds, para o splash acompanhar. O app em si decide pela data do aparelho do usuário.

### 2.4 Demonstração e testes do visual

Use `mode: "festive"` com `initialMinDisplayMs: 3200` para ter tempo de observar a animação. **Não suba isso para produção.**

---

## 3. `loading-seasons.json`: datas comemorativas

| `id` | Período (MM-DD, inclusivo) |
|---|---|
| `christmas` | 12-20 a 12-26 |
| `new-year` | 12-30 a 01-02 (cruza o ano) |
| `valentine` | 02-14 e 06-12 (Valentine's Day e Dia dos Namorados no Brasil) |
| `halloween` | 10-29 a 10-31 |
| `fetish-day` | 01-15 |
| `bdsm-day` | 07-24 |

Para **adicionar uma data** (exemplo: Carnaval):

1. Inclua `{ "id": "carnival", "ranges": [{ "from": "02-28", "to": "03-04" }] }` em `loading-seasons.json`. Datas móveis precisam ser atualizadas a cada ano.
2. Em `core/services/loading-taglines.config.ts`, associe o `id` às chaves de frase no mapa `SEASON_TAGLINE_KEYS`, por exemplo `carnival: ['loadingTaglineCarnival1']`. Sem essa linha, a data usa as frases padrão.
3. Crie as chaves em `assets/i18n/common/{pt-BR,en-US,es-ES}.json`, com paridade nos três idiomas, e rode `npm.cmd run check:i18n`.
4. Rode os testes: `npx.cmd jest src/app/core`.

---

## 4. Demais blocos

| Bloco | Uso | Observações |
|---|---|---|
| `uiMotion` | Carrossel e animações de entrada da landing. | Valores em ms. Animações longas demais deixam a landing "lenta". |
| `workerLoading` | Overlay de importação e tarefas em worker (progresso virtual). | Aceita override no build por `WORKER_LOADING_DELAY_MS`, `WORKER_LOADING_START_DELAY_MS` e `WORKER_LOADING_COMPLETION_DELAY_MS`, aplicado por `scripts/ui-behavior-config-updater.js`. `virtualProgressCap` fica entre 1 e 99. |
| `resilience` | Limiares de erro grave, API fora, 429 e aviso de conexão restaurada. | Reservado para a feature StatusPages (pausada). Ainda não tem consumidor. `rateLimitMaxCooldownMs` precisa ser maior ou igual a `rateLimitDefaultCooldownMs`. |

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
