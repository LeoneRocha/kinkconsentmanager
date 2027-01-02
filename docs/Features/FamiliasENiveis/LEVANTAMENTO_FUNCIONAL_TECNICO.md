# Levantamento Funcional e Técnico: Criação de Famílias, Níveis e Resultados Visuais

> Kink Consent Manager (KCM) · 02/01/2027 · **Status:** levantamento concluído; decisões do PO registradas; aguardando aprovação para implementação. Nenhum código-fonte foi alterado.
> **Documentos desta feature:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)
> **Referências e protótipos:** [Prints Kinkverge](./referencias/kinkverge/) · [Protótipos Resultados Visuais (PNG)](./prototipos/) · [HTMLs](./prototipos/html/)
> **Série inspirada no Kinkverge (ordem recomendada):** [1. Novas Práticas e Grupos](../NovasPraticasEGrupos/LEVANTAMENTO_FUNCIONAL_TECNICO.md) → **2. Famílias e Níveis (este documento)** → [3. Modo Mapeamento](../ModoMapeamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md)

## 1. Objetivo

Hoje, no KCM, cada pergunta pertence a apenas um **grupo** (`groupUid`), em lista plana. Com a expansão do catálogo para **350 perguntas** (331 de escala) trazida pela [Feature 1](../NovasPraticasEGrupos/LEVANTAMENTO_FUNCIONAL_TECNICO.md), preencher tudo de uma vez aumenta a fadiga cognitiva.

Esta feature introduz a camada intermediária de **Famílias e Níveis** (inspirada na hierarquia *Área → Família → Prática → Variante* do Kinkverge):

1. **Família com prática-pai global:** práticas afins (ex.: *Spanking*, *Paddle*, *Caning*, *Flogging*, *Whips*) passam a pertencer à família **Impact Play**, encabeçada por uma **prática-pai** com definição geral.
2. **Revelação progressiva no nível ≥ 2:** nos modos que habilitam hierarquia (especialmente o [Modo Mapeamento](../ModoMapeamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md)), apenas a prática-pai aparece inicialmente; quando a pessoa marca interesse a partir do **nível 2** (*Curto muito* no Modo Mapeamento ou nível configurável), as **práticas filhas** daquela família são reveladas.
3. **Fase Posterior — Resultados Visuais:** painel visual gerado localmente com gráficos de **Minhas áreas** (rosca/donut), **Meus papéis** (barras horizontais com % por arquétipo) e visualizações complementares, com exportação em imagem local e zero telemetria.

## 2. Modelo de dados proposto (Schema v3.3 retrocompatível)

A hierarquia mantém os **Grupos** (`groups[]`) intactos (equivalentes às Áreas do Kinkverge) e adiciona uma coleção opcional `families[]` na raiz do catálogo, além de metadados opcionais por item:

```json
{
  "families": [
    {
      "familyUid": "family_9f3c2a1b-4d5e-4a7b-8c1d-2e3f4a5b6c7d",
      "id": "fam_impact_play",
      "groupUid": "group_ff3c0fdb-c5e4-4495-9c7f-6abdade5b7d0",
      "parentQuestionUid": "question_<uuid-da-pratica-pai-impact-play>",
      "languageStringKey": "fam_impact_play",
      "order": 1,
      "revealMinLevel": 2,
      "rolePairId": 1,
      "isSexual": false
    }
  ]
}
```

Em cada `ItemDefinition` (`frontend/src/app/core/models/checklist-schema.model.ts`):
- `familyUid?: string` — vínculo opcional à família;
- `hierarchyLevel?: 1 | 2 | 3` — `1` = prática-pai (global da família), `2` = prática filha padrão, `3` = sub-variante avançada (opcional);
- `parentQuestionUid?: string` — referência direta ao pai imediato (permite sub-árvores sem quebrar compatibilidade);
- `isSexual?: boolean` — usado pelo filtro *Somente práticas não sexuais* da Feature 3;
- `specialTaste?: boolean` — marca itens de nicho exibidos sob revelação opcional (*Gostos específicos*).

### Relação entre Grupo, Família e Prática
- **Grupo (`groupUid`)** = grande área temática (ex.: *Impact Play*, *Bondage e Contenção*, *Dominação, Submissão e Poder*). Continua obrigatório para todas as perguntas.
- **Família (`familyUid`)** = agrupamento temático fino dentro de um grupo (ex.: dentro de *Bondage e Contenção*, existem as famílias *Cordas e Shibari*, *Algemas e Contenção Física*, *Privação Sensorial* e *Confinamento e Mummificação*).
- **Compatibilidade:** nas edições existentes (**Mínima**, **Completa** e **Simplificada** nos modos Clássico/Rápido/Guiado/Página Única), o campo `familyUid` é **100% opcional e não-destrutivo** — os modos atuais continuam exibindo todas as perguntas normalmente (com opção futura de agrupamento visual por família).

## 3. Regras de negócio de revelação progressiva (`RN-*`)

- **RN-01 (Gatilho de revelação — nível ≥ 2):** quando uma prática-pai recebe nível `>= revealMinLevel` (padrão `2` no Modo Mapeamento, equivalente a *Curto muito*; ou configurável para `>= 4` [*Gosto*] caso o modo hierárquico seja ativado na Completa), todas as filhas diretas (`parentQuestionUid === pai.questionUid`) tornam-se visíveis com transição suave.
- **RN-02 (Papel duplo — Dar/Receber ou Dominar/Ser dominado):** se a pessoa marcar `>= revealMinLevel` em **qualquer um dos lados** da prática-pai, as filhas da família são reveladas. O lado marcado no pai recebe destaque visual sutil nas filhas, mas ambos os lados permanecem acessíveis para marcação independente (permite perfis *switch* ou assimétricos).
- **RN-03 (Rebaixamento ou limpeza do pai):** se a pessoa já respondeu filhas e depois reduz o pai para nível `< revealMinLevel` (ou limpa o pai), as filhas são **recolhidas visualmente, mas suas respostas NÃO são apagadas silenciosamente**. Mantemos as respostas preservadas no estado local com um indicador discreto (ex.: *"3 variações salvas ocultas"*) e um botão opcional *"Limpar variações"*. Isso evita perda acidental de dados por toque errado.
- **RN-04 (Herança e defaults):** marcar a prática-pai **não preenche automaticamente** as filhas com a mesma nota (cada variação tem intensidade e consentimento próprios — gostar de *Impact Play* não implica gostar de *Caning* ou *Face Slapping*). Apenas revela as opções.
- **RN-05 (Compartilhamento, comparação e exportação):**
  - No link compartilhado (`UserKinkChecklistShare`), práticas filhas **respondidas** sempre aparecem (agrupadas sob o pai quando houver família); práticas filhas **não respondidas** ficam ocultas por padrão para manter o resumo limpo.
  - Na comparação entre parceiros, o match é calculado no nível de `questionUid` (tanto pai quanto filhas respondidas participam).
  - Na exportação/impressão, há opção de exibir em lista plana (padrão legado) ou indentada por família.

## 4. Proposta de mapeamento completo de Famílias (34 famílias para os 331 itens de escala)

Inspirado nas **46 famílias** do Kinkverge e adaptado à granularidade real dos **11 grupos de escala** do KCM (222 itens atuais + 109 novos = 331 itens; os 19 itens de segurança/preferência/texto permanecem fora de famílias por não serem práticas de escala):

| # | Grupo KCM | Família proposta (`id`) | Prática-pai (global) | Exemplos de filhas (existentes + novas) | Qtd. est. |
|---:|---|---|---|---|---:|
| 1 | Afeto, Preliminares e Geral | `fam_affection_intimacy` | Carinho e intimidade | Abraços, beijos, banho juntos, contato visual, massagem, elogios | 12 |
| 2 | Afeto, Preliminares e Geral | `fam_tease_sensory_soft` | Provocação e preliminares | ASMR, provocação verbal, beijos no pescoço, striptease, dirty talk leve | 12 |
| 3 | Atos sexuais | `fam_manual_oral` | Estímulo manual e oral | Masturbação mútua, sexo oral, garganta profunda, rimming, ATM, teabagging | 15 |
| 4 | Atos sexuais | `fam_penetration_positions` | Penetração e variações | Vaginal, anal, pegging, dupla penetração, fisting, sexo bruto, cock warming | 16 |
| 5 | Atos sexuais | `fam_orgasm_control` | Controle de orgasmo | Edging, negação, orgasmo forçado, orgasmo arruinado, JOI | 8 |
| 6 | Bondage e Contenção | `fam_rope_shibari` | Bondage com cordas (Shibari) | Shibari, suspensão, bondage de cabelo, performance com cordas | 9 |
| 7 | Bondage e Contenção | `fam_restraints_cuffs` | Algemas e contenção física | Algemas, barra separadora, grilhões, cama de amarração, bondage oculto | 8 |
| 8 | Bondage e Contenção | `fam_sensory_deprivation` | Privação sensorial | Venda nos olhos, mordaças, fones/isolamento, capuz | 5 |
| 9 | Bondage e Contenção | `fam_confinement_immob` | Confinamento e imobilização | Gaiola, mummificação, vacuum bed, bondage prolongado | 3 |
| 10 | Impact Play | `fam_impact_hand` | Impacto com as mãos | Spanking, tapas no rosto, tapas corporais | 5 |
| 11 | Impact Play | `fam_impact_implements` | Impacto com instrumentos | Paddle, flogger, crop, cinto, chinelo, escova | 6 |
| 12 | Impact Play | `fam_impact_intense` | Impacto intenso / linear | Caning, chicote de cauda única, bullwhip, bastinado | 4 |
| 13 | Sensação e Dor Consensual | `fam_temperature_play` | Jogos de temperatura | Cera quente, gelo, contraste térmico | 5 |
| 14 | Sensação e Dor Consensual | `fam_pinch_clamps_bite` | Pressão, mordidas e grampos | Mordidas, arranhões, grampos de mamilo, CBT, puxar cabelo, rasgar roupas | 11 |
| 15 | Sensação e Dor Consensual | `fam_electro_intense_sens` | Eletroestimulação e estímulos intensos | Violet wand, TENS, figging, roda de Wartenberg, cócegas | 11 |
| 16 | Dominação, Submissão e Poder (D/s) | `fam_power_dynamics` | Troca de poder e comandos | Dominação geral, comandos, 24/7, posse, levantar e carregar, possessividade | 15 |
| 17 | Dominação, Submissão e Poder (D/s) | `fam_protocols_service` | Protocolos, serviço e tarefas | Submissão de serviço, tarefas/lições, exercício imposto, coleira, castidade | 14 |
| 18 | Dominação, Submissão e Poder (D/s) | `fam_humiliation_degrad` | Humilhação e degradação consensual | Humilhação verbal, SPH, objetificação, cuspe, adoração de pés/botas | 14 |
| 19 | Dominação, Submissão e Poder (D/s) | `fam_primal_brat` | Dinâmica Primal e Brat | Jogo primal (caçador/presa), brat/brat tamer, luta erótica | 7 |
| 20 | Dominação, Submissão e Poder (D/s) | `fam_financial_dom` | Dominação financeira (Findom) | Findom (com alerta de risco financeiro), presentes/tributos | 2 |
| 21 | Dominação, Submissão e Poder (D/s) | `fam_discipline_punish` | Disciplina e punição consensual | Regras de cena, cantinho, linhas escritas, punição simbólica | 4 |
| 22 | Cenas de roleplay | `fam_rp_authority_inst` | Roleplay de autoridade | Professor/aluno, chefe/secretária, médico/paciente, policial/suspeito | 10 |
| 23 | Cenas de roleplay | `fam_rp_fantasy_age` | Fantasia, pet play e ageplay | Pet play (puppy/kitten), ageplay (DDL/little), fantasia/corrupção, religioso | 11 |
| 24 | Cenas de roleplay | `fam_rp_cnc_edge_scenes` | Cenas intensas e CNC | CNC (não-consentimento consensual), sequestro/assalto encenado, stuckage, paquera simulada | 10 |
| 25 | Fluidos corporais | `fam_fluids_saliva_cum` | Saliva, suor e fluidos sexuais | Cuspe, facial, creampie, engolir, squirting | 11 |
| 26 | Fluidos corporais | `fam_fluids_watersports` | Urina e práticas extremas de fluidos | Golden shower, omorashi, scat (quando habilitado), lactação | 10 |
| 27 | Grupo, exibição e voyeurismo | `fam_group_play` | Práticas em grupo | Ménage (MMF/FFM), orgia, swing, cuckold/hotwife, múltiplas pessoas dominantes | 12 |
| 28 | Grupo, exibição e voyeurismo | `fam_exhibition_voyeur` | Exibicionismo e voyeurismo | Sexo ao ar livre, sexo no carro, ser observado(a), assistir, fotos/vídeos consensuais | 14 |
| 29 | Práticas de Borda e Alto Risco (RACK) | `fam_breath_play` | Controle de respiração | Choking, smothering, privação de ar (alto risco RACK) | 6 |
| 30 | Práticas de Borda e Alto Risco (RACK) | `fam_sharps_blood_fire` | Lâminas, agulhas, sangue e fogo | Knife play, needle play, blood play, fire play, sadismo emocional | 10 |
| 31 | Vestimenta, Fetiche e Brinquedos | `fam_fetishwear_materials` | Materiais e vestimentas fetiche | Couro, látex, lingerie, salto alto, uniformes, wetlook, maquiagem | 18 |
| 32 | Vestimenta, Fetiche e Brinquedos | `fam_toys_furniture` | Brinquedos e mobiliário erótico | Vibradores, dildos, plugs, balanço/sling sexual, bombas de vácuo, máquinas sexuais | 17 |
| 33 | Vestimenta, Fetiche e Brinquedos | `fam_body_fetishes` | Fetiches corporais e sensoriais | Pés, mãos, bundas, pescoço, cheiros, balões (looner), inflação | 15 |
| 34 | Vestimenta, Fetiche e Brinquedos | `fam_gender_expression` | Expressão de gênero e caracterização | Crossdressing, feminização, sissificação, cosplay | 6 |

---

## 5. Fase Posterior: Resultados Visuais (Áreas, Papéis e Gráficos)

Inspirada diretamente nos dois prints de referência enviados pelo PO ([`01-kinkverge-my-kink-areas.png`](./referencias/kinkverge/01-kinkverge-my-kink-areas.png) e [`02-kinkverge-my-roles.png`](./referencias/kinkverge/02-kinkverge-my-roles.png)) e prototipada nas 4 paletas suaves do KCM em [`prototipos/`](./prototipos/), esta fase entra **depois que as famílias estiverem consolidadas** e oferece uma leitura visual rica e imediata do perfil da pessoa.

### 5.1 Decisão arquitetural: Áreas no gráfico de rosca = Grupos ou Famílias?

**Recomendação fundamentada: mapear "Minhas áreas" para os GRUPOS do KCM (não para as 34 famílias).**

| Critério | Grupos do KCM (11–13 grupos de escala) | Famílias (34 famílias) |
|---|---|---|
| Legibilidade no gráfico de rosca (donut) | **Excelente:** 6 a 8 fatias principais + fatia "Outros" (< 4%), idêntico em clareza ao print do Kinkverge | **Ruim:** 34 fatias tornam rótulos ilegíveis em desktop e inutilizáveis no celular |
| Alinhamento com a decisão do PO | Coerente com D2 da Feature 1 (*"as Áreas do Kinkverge são os grupos"*) | Confundiria dois níveis da hierarquia |
| Papel das Famílias nos gráficos | **Drill-down perfeito:** ao clicar/tocar numa fatia de grupo (ex.: *Dominação e Poder*), abre a distribuição por família daquele grupo | Sem nível superior para agrupar |

### 5.2 Catálogo de arquétipos / papéis do KCM (16 papéis, 3 idiomas)

Abaixo a definição proposta de **16 papéis/arquétipos** (inspirados no `ruoliTest` do Kinkverge, adaptados ao vocabulário inclusivo do KCM):

| ID | pt-BR | en-US | es-ES | Definição curta (pt-BR) | Famílias / práticas e lado que alimentam |
|---|---|---|---|---|---|
| `role_dominant` | Dominante | Dominant | Dominante | Conduz o ritmo, comandos e direção da cena | `fam_power_dynamics`, `fam_protocols_service`, `fam_discipline_punish` (lado **Dom/Dar**) |
| `role_submissive` | Submisso(a) | Submissive | Sumiso(a) | Entrega o controle consensual e segue a condução | `fam_power_dynamics`, `fam_protocols_service`, `fam_discipline_punish` (lado **Sub/Receber**) |
| `role_switch` | Switch | Switch | Switch | Alterna com conforto entre conduzir e ser conduzido(a) | Calculado pelo equilíbrio entre pontuações **Dom/Dar** e **Sub/Receber** (`min(dom,sub)/max(dom,sub)`) |
| `role_rigger` | Rigger (Amarrador) | Rigger | Rigger | Aplica cordas, amarrações e suspensão | `fam_rope_shibari` (lado **Dar**) |
| `role_rope_bunny` | Rope Bunny | Rope Bunny | Rope Bunny | Curte ser amarrado(a) com cordas e suspensão | `fam_rope_shibari` (lado **Receber**) |
| `role_restrainer` | Restrainer (Contenção) | Restrainer | Restrainer | Imobiliza e aplica algemas, privação sensorial ou confinamento | `fam_restraints_cuffs`, `fam_sensory_deprivation`, `fam_confinement_immob` (lado **Dar**) |
| `role_sadist` | Sádico(a) | Sadist | Sádico(a) | Sente prazer ao aplicar impacto, dor ou sensações intensas | `fam_impact_*`, `fam_pinch_clamps_bite`, `fam_electro_intense_sens`, `fam_sharps_blood_fire` (lado **Dar**) |
| `role_masochist` | Masoquista | Masochist | Masoquista | Sente prazer ao receber impacto, dor ou sensações intensas | `fam_impact_*`, `fam_pinch_clamps_bite`, `fam_electro_intense_sens`, `fam_sharps_blood_fire` (lado **Receber**) |
| `role_degrader` | Degradador(a) | Degrader | Degradador(a) | Aplica humilhação erótica e objetificação consensual | `fam_humiliation_degrad` (lado **Dom/Dar**) |
| `role_degradee` | Degradado(a) | Degradee | Degradado(a) | Curte receber humilhação erótica consensual | `fam_humiliation_degrad` (lado **Sub/Receber**) |
| `role_owner` | Dono(a) / Owner | Owner | Dueño(a) / Owner | Assume papel de posse simbólica, coleira e protocolos contínuos | `fam_protocols_service`, `fam_financial_dom`, itens de posse/coleira/pet (lado **Dom**) |
| `role_brat_tamer` | Brat Tamer | Brat Tamer | Brat Tamer | Curte lidar com provocação rebelde e disciplina lúdica | `fam_primal_brat`, `fam_discipline_punish` (lado **Dom**) |
| `role_primal` | Primal (Caçador/Presa) | Primal (Hunter/Prey) | Primal (Cazador/Presa) | Dinâmica instintiva de caça, luta erótica e mordidas | `fam_primal_brat`, mordidas/arranhões (exibe sub-rótulo Caçador ou Presa pelo lado dominante) |
| `role_voyeur` | Voyeur | Voyeur | Voyeur | Sente prazer em observar outras pessoas consensualmente | `fam_exhibition_voyeur` (itens de assistir/observar) |
| `role_exhibitionist` | Exibicionista | Exhibitionist | Exhibicionista | Sente prazer em ser visto(a) ou se expor consensualmente | `fam_exhibition_voyeur` (itens de ser observado/ao ar livre) |
| `role_little` | Little / Ageplayer | Little / Ageplayer | Little / Ageplayer | Curte regressão lúdica consensual e dinâmica de cuidado | `fam_rp_fantasy_age` (itens de ageplay/little, lado **Sub/Receber**) |
| `role_vanilla` | Vanilla | Vanilla | Vanilla | Forte apreço por carinho, afeto e preliminares clássicas | `fam_affection_intimacy`, `fam_tease_sensory_soft` (ambos os lados) |

### 5.3 Fórmula de cálculo e normalização para `%`

Cada papel `R` possui uma tabela de mapeamento estática `(familyUid ou questionUid, side, weight)` versionada no frontend (`role-archetypes.config.ts`). O cálculo roda **100% no cliente (local-first)** a partir das respostas atuais:

1. **Peso por intensidade de resposta (`score(answer)`):**
   - No **Modo Mapeamento**: `Curto` = `1.0`, `Curto muito` = `2.0`, `Super` = `3.0` (com bônus de até `+0.8` quando ordenado no topo pelo *Refinar*);
   - Na **Edição Completa**: `Curioso (3)` = `0.5`, `Gosto (4)` = `1.5`, `Favorito (5)` = `3.0`; `HardLimit/SoftLimit/N/A` = `0`;
   - Na **Edição Simplificada**: `Talvez (3)` = `0.5`, `Sim (4)` = `1.5`.
2. **Pontuação bruta do papel:** `raw(R) = Σ (score(item, side) * weight(R, item))`.
3. **Normalização para `0%–100%` (modelo híbrido legível):**
   - `pct(R) = round(100 * raw(R) / max(maxRoleRaw, minFloor))`, onde `maxRoleRaw` é a maior pontuação bruta entre os papéis ativos do usuário e `minFloor` evita que 1 única resposta gere 100% artificial. O papel predominante chega a 100% (exatamente como no print do Kinkverge: *Degrader 100%, Rigger 93%, Sadist 83%...*) e papéis com `pct === 0` são ocultados.
4. **Selo de precisão:** quando o perfil ainda não passou pela etapa *Refinar* do Modo Mapeamento (ou veio apenas da Simplificada), exibir no rodapé a nota discreta: *"Estimativa calculada localmente: refinar no Modo Mapeamento deixa o perfil mais preciso."*

### 5.4 Visualizações incluídas e exportação privacy-safe

1. **Card "Minhas áreas" (Donut radial com glow suave):** contagem total de práticas que curte + contagem de itens no topo (`Super` / `Favorito`) + rosca com fatia dominante em leve destaque radial e chips de legenda por grupo.
2. **Card "Meus papéis" (Barras horizontais suaves):** lista ordenada decrescente dos arquétipos com `%` e preenchimento em gradiente suave do tema ativo.
3. **Visualizações complementares (Fase 2B):**
   - *Intensidade por família (drill-down)* ao tocar numa fatia de grupo;
   - *Equilíbrio Dar × Receber* (barra polarizada mostrando tendência Dom/Dar, Switch ou Sub/Receber);
   - *Sobreposição com parceiro(a)* (overlap por grupo na tela de comparação).
4. **Exportação / Compartilhamento privacy-safe:** botão *"Exportar card PNG"* renderiza o gráfico em `<canvas>` **100% no navegador do usuário** (usando fontes do sistema/self-hosted, sem enviar dados para servidor nem serviço externo, e sem incluir nome/e-mail a menos que o usuário habilite explicitamente).

## 6. Decisões pendentes

| ID | Questão em aberto | Opções | Recomendação |
|---|---|---|---|
| DP-01 | Habilitar revelação progressiva por família apenas no Modo Mapeamento ou também como toggle opcional na Edição Completa? | (A) Apenas Modo Mapeamento inicialmente; (B) Também na Completa | **Opção A primeiro** (zero risco de regressão na Completa; toggle na Completa como evolução) |
| DP-02 | Nível mínimo de revelação (`revealMinLevel`) no Modo Mapeamento | (A) Nível 2 (*Curto muito*, conforme pedido do PO); (B) Nível 1 (*Curto*) | **Nível 2 (`revealMinLevel = 2`)**, parametrizado no JSON por família |
| DP-03 | Ao rebaixar o pai abaixo do nível 2 com filhas já respondidas | (A) Preservar ocultas + aviso; (B) Perguntar se quer limpar | **Opção A** (preserva trabalho do usuário e oferece ação explícita para limpar) |
| DP-04 | Quantidade inicial de papéis no card "Meus papéis" | (A) Exibir todos com > 0% (até 16); (B) Top 10 + botão "Ver todos" | **Opção A** (ocultando apenas os com 0%, mantendo leitura direta) |
