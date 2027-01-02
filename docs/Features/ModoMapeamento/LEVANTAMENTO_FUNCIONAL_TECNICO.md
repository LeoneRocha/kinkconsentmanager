# Levantamento Funcional e Técnico: Nova Edição — Modo Mapeamento (Inspiração Kinkverge)

> Kink Consent Manager (KCM) · 02/01/2027 · **Status:** levantamento concluído; decisões do PO registradas; aguardando aprovação para implementação. Nenhum código-fonte foi alterado.
> **Documentos desta feature:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend e Tokens Visuais](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)
> **Referências visuais e protótipos:** [Referências Kinkverge](./referencias/kinkverge/) · [Referências KCM (antes)](./referencias/kcm/) · [Protótipos PNG (desktop + mobile + 4 temas)](./prototipos/) · [Fontes HTML](./prototipos/html/)
> **Série inspirada no Kinkverge (ordem obrigatória):** [1. Novas Práticas e Grupos](../NovasPraticasEGrupos/LEVANTAMENTO_FUNCIONAL_TECNICO.md) → [2. Famílias e Níveis](../FamiliasENiveis/LEVANTAMENTO_FUNCIONAL_TECNICO.md) → **3. Modo Mapeamento (este documento)**

## 1. Objetivo

Criar uma nova edição e experiência de preenchimento no KCM — o **Modo Mapeamento** — inspirada na fluidez do Kinkverge (*Explorar por toques → Revelação progressiva de famílias → Refinar favoritos → Mapa de perfil → Comparação somente do que há em comum*), porém **100% adaptada à privacidade do KCM** (local-first, criptografia E2EE `KCM1`, zero telemetria de interação e fontes self-hosted) e à **identidade visual suave dos 4 temas do KCM**.

## 2. Pré-requisitos e dependências

- **Depende da [Feature 1 — Novas Práticas e Grupos](../NovasPraticasEGrupos/LEVANTAMENTO_FUNCIONAL_TECNICO.md):** catálogo expandido (331 práticas `scale_matrix`), metadados de risco (incluindo Findom) e glossário completo em `pt-BR`, `en-US` e `es-ES`.
- **Depende da [Feature 2 — Famílias e Níveis](../FamiliasENiveis/LEVANTAMENTO_FUNCIONAL_TECNICO.md):** hierarquia de 34 famílias com prática-pai global, `revealMinLevel = 2`, flags `isSexual` e `specialTaste`, e engine de Resultados Visuais (Áreas e Papéis).

## 3. Fluxo completo da experiência (5 etapas)

### Etapa 1 — Entrada e configuração rápida
- Tela limpa com explicação visual dos 3 passos (*Explorar → Refinar → Mapa e Match*), selo **100% local · Zero rastreio**, toggle **"Somente práticas não sexuais"** (oculta itens com `isSexual === true`, cerca de 1/4 do catálogo) e botão opcional **"Importar base da Edição Completa"** para quem já preencheu a Completa.
- Protótipos: [`01-inicio-dark-red-desktop.png`](./prototipos/01-inicio-dark-red-desktop.png) · [`01-inicio-dark-red-mobile.png`](./prototipos/01-inicio-dark-red-mobile.png).

### Etapa 2 — Explorar (toques rápidos + famílias + busca por sinônimos)
- **Cards temáticos:** abre com uma seção inicial *"Os Clássicos"* (práticas mais comuns) seguida pelos grupos do KCM, navegáveis por **chips coloridos em paleta suave** com ícone e contador de progresso por área.
- **Busca com sinônimos:** campo de busca instantânea que encontra práticas pelo nome em `pt-BR`/`en-US`/`es-ES` e por sinônimos (ex.: buscar *kinbaku* encontra *Shibari*, buscar *findom* encontra *Dominação financeira*).
- **Revelação progressiva (Feature 2):** exibe inicialmente apenas a prática-pai de cada família; ao atingir **nível 2 (*Curto muito*)** em qualquer lado do pai, as filhas aparecem com transição suave.
- **Ciclo de toques por lado:** práticas polares exibem dois botões com rótulos de ação específicos (ex.: *Amarrar* / *Ser amarrado(a)*; *Aplicar* / *Receber*); práticas neutras exibem um botão único. Cada toque alterna o estado:
  1. `Não marcado` → 2. `Curto` (nível 1) → 3. `Curto muito` (nível 2) → 4. `Super ★` (nível 3) → volta a `Não marcado`.
- **Limite suave de Super:** recomendação visual de até **20 itens `Super` por lado** (aviso amigável, não bloqueante, preservando o valor do destaque).
- **Omissão positiva:** itens não tocados permanecem **sem resposta** (não há botões explícitos de "Não" ou "Talvez" no Explorar, reduzindo drasticamente o atrito cognitivo).
- **Gostos específicos:** práticas de nicho (`specialTaste === true`, ~60–95 itens) ficam recolhidas atrás de um cartão *"Mais itens para gostos específicos — Dar uma olhada"*, evitando sobrecarga visual para iniciantes.
- **Salvamento automático + Pausar:** todo toque salva localmente (e sincroniza cifrado em `KCM1` se logado), com botão explícito *"Pausar e continuar depois"*.
- Protótipos (4 temas + mobile): [`02-explorar-familias-dark-red-desktop.png`](./prototipos/02-explorar-familias-dark-red-desktop.png) · [`dark-mono`](./prototipos/02-explorar-familias-dark-mono-desktop.png) · [`light`](./prototipos/02-explorar-familias-light-desktop.png) · [`sober`](./prototipos/02-explorar-familias-sober-desktop.png) · [`mobile`](./prototipos/02-explorar-familias-dark-red-mobile.png).

### Etapa 3 — Detalhe do item (painel lateral no desktop / bottom sheet no mobile)
- Acionado pelo ícone `ⓘ` em qualquer prática: exibe definição autoral (integrada ao Glossário), chips de sinônimos, explicação dos dois lados, controles de 3 toques e **caixa de aviso de risco** quando houver `riskNoticeKey` (ex.: Findom, RACK).
- Protótipos: [`03-detalhe-item-dark-red-desktop.png`](./prototipos/03-detalhe-item-dark-red-desktop.png) · [`03-detalhe-item-dark-red-mobile.png`](./prototipos/03-detalhe-item-dark-red-mobile.png).

### Etapa 4 — Refinar (rodadas comparativas por lado)
- Etapa opcional (mas recomendada) executada separadamente para cada lado ativo (ex.: *Dominante / Dar* e *Submisso / Receber*).
- Apresenta **4 práticas por rodada** dentre as marcadas, perguntando *"Qual você curte mais?"* e *"E qual menos?"*, com opção *"Não consigo escolher"* e barra de progresso.
- Um algoritmo leve local (Elo / ordenação comparativa parcial em TypeScript puro) calcula a ordenação relativa das práticas, refinando o topo do mapa e a precisão dos papéis da Feature 2.
- Protótipos: [`04-refinar-dark-red-desktop.png`](./prototipos/04-refinar-dark-red-desktop.png) · [`04-refinar-dark-red-mobile.png`](./prototipos/04-refinar-dark-red-mobile.png).

### Etapa 5 — Mapa de perfil e Comparação somente em comum
- **Mapa de perfil:** destaca os itens `Super` por lado, distribuição por grupo, integração com os gráficos de *Minhas áreas* e *Meus papéis* (Feature 2) e exportação local em PNG.
- **Comparação entre parceiros (somente em comum):** cruza dois checklists no navegador do usuário e exibe **exclusivamente** interesses compatíveis: combinações complementares (`Você Dar ↔ Parceiro(a) Receber` e vice-versa) e interesses mútuos. Qualquer item marcado por apenas uma pessoa **nunca aparece na tela**.
- Protótipos: [`05-mapa-perfil-dark-red-desktop.png`](./prototipos/05-mapa-perfil-dark-red-desktop.png) · [`06-comparacao-parceiros-dark-red-desktop.png`](./prototipos/06-comparacao-parceiros-dark-red-desktop.png).

## 4. Mapeamento de escala para o contrato do KCM (`ChecklistScaleLevelType`)

Os valores de `ChecklistScaleLevelType` (`0..5`) são congelados em C# e TypeScript (`frontend/src/app/core/models/enums/checklist-scale-level-type.ts`). Para manter **100% de compatibilidade** com links compartilhados, exportações e migração entre edições:

| Estado no Modo Mapeamento | Valor gravado em `ChecklistScaleLevelType` | Metadado adicional (`mappingMeta`) | Justificativa |
|---|---|---|---|
| Não tocado | *(ausente / não respondido)* | — | O Explorar não pergunta "não"; ausência significa não marcado |
| `Curto` (nível 1) | `Enjoy (4)` | — | Interesse positivo claro, alinhado ao "Sim" da Simplificada |
| `Curto muito` (nível 2) | `Favorite (5)` | — | Interesse forte que também destrava as filhas da família |
| `Super ★` (nível 3) | `Favorite (5)` | `superKeys: ["<questionUid>:<side>"]` | Preserva a escala congelada `0..5` sem criar enum novo e destaca o topo (até 20 por lado) |

### Identidade da nova edição e modo de visualização
- `ChecklistVersionType.Mapping = 5` (em C# e TS; projeção da Completa v3.3 só com itens `ScaleMatrix`, análoga à `Simplified = 4`).
- `ChecklistViewModeType.Mapping = 4` (em C# e TS).
- **Troca de edição:** quem sair do Modo Mapeamento (`5`) para a Completa (`1`) preserva todas as respostas positivas (`4` e `5`); quem vier da Completa (`1`) para o Modo Mapeamento (`5`) pode importar seus itens `Enjoy (4)` como `Curto` e `Favorite (5)` como `Curto muito`.

## 5. Melhorias visuais gerais e Privacidade

- **Do e-mail de análise visual (01/01/2027):** cores suaves diferenciadas por categoria (abandonando cabeçalhos uniformemente vermelho-saturados), chips de categoria com indicador colorido e contagem, menos blocos introdutórios antes da primeira prática no celular, painel/bottom sheet de detalhe com sinônimos e animações leves respeitando `prefers-reduced-motion`.
- **O que NÃO copiar do Kinkverge:**
  - **Zero telemetria de interação:** o KCM não registra toques, telas visitadas nem eventos em serviços de terceiros (inclusive recomenda-se auditar e confirmar que `telemetry.service.ts` não envia dados de visitantes).
  - **Sem catálogo monolítico de 604 itens de uma vez:** o uso das famílias da Feature 2 e da seção recolhida *Gostos específicos* mantém a tela respirável.
  - **Sem fontes externas ou CDNs:** apenas fontes do sistema / self-hosted em `frontend/src/styles/_fonts.scss`.

## 6. Decisões pendentes

| ID | Questão em aberto | Opções | Recomendação |
|---|---|---|---|
| DP-01 | Como compartilhar para Comparação somente em comum? | (A) Cruzar dois links compartilhados/tokens já existentes 100% no navegador; (B) Criar sessão temporária de pareamento na API | **Opção A primeiro** (zero novo estado no backend, máxima privacidade local-first) |
| DP-02 | Limite de `Super` por lado (20) | (A) Aviso suave não-bloqueante ao passar de 20; (B) Bloqueio rígido em 20 | **Opção A** (guia sem frustrar o usuário) |
| DP-03 | Quantidade de rodadas no *Refinar* | (A) Adaptativo conforme nº de práticas marcadas (ex.: 8–15 rodadas, podendo encerrar antes); (B) Fixo em 10 rodadas | **Opção A** (permite encerrar a qualquer momento mantendo o ranking parcial) |
| DP-04 | Escopo das melhorias visuais (chips por categoria, painel de detalhe, busca com sinônimos) | (A) Nascer no Modo Mapeamento e depois estender a Completa/Simplificada; (B) Aplicar em todas de uma vez | **Opção A** (entrega incremental e sem risco de regressão nas edições atuais) |
