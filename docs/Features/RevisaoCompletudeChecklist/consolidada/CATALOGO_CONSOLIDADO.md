# Catálogo consolidado — perguntas atuais + três fontes

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist` · **Etapa:** consolidação (antes da implementação)  
**Data:** 20/12/2026 · **Gerado por script** a partir de [fontes/](../fontes/), [MATRIZ_COBERTURA.md](../MATRIZ_COBERTURA.md), [PERGUNTAS_FALTANTES.md](../PERGUNTAS_FALTANTES.md) e do catálogo atual (`checklist-v1.json` + `i18n/questions/pt-BR.json`)

Uma linha por pergunta do produto. As 51 atuais (`Minimal`) vêm primeiro em cada grupo, seguidas das 140 novas (`Complete`). As três colunas da direita trazem os **termos originais** de cada fonte que a pergunta cobre (ID + termo, sem tradução). Itens de fonte que viraram opção estão na coluna "Opções"; os que pertencem ao perfil estão na seção final. Nenhum item de fonte fica de fora, exceto os 10 de [ITENS_EXCLUIDOS.md](../ITENS_EXCLUIDOS.md). A prova está em [RASTREABILIDADE_FONTES.md](./RASTREABILIDADE_FONTES.md).

**Colunas:** `versionType` = valor do enum `ChecklistVersionType` · Lote = ordem de implementação da Completa (lote 1 na Etapa 3, lote 2 na Etapa 5) · ⚠️ = redação de segurança obrigatória ([PERGUNTAS_FALTANTES.md, seção 1.3](../PERGUNTAS_FALTANTES.md#13-redação-de-segurança-dos-15-itens-com-alerta)).

## Sumário

| # | Grupo | Par de papéis | Atuais | Novas | Total |
|---|---|---|---|---|---|
| 1 | `grp_safety_health` — Segurança, Saúde e Aftercare | Geral | 4 | 4 | 8 |
| 2 | `grp_preferred_materials_tools` — Materiais e instrumentos preferidos | Geral | 2 | 0 | 2 |
| 3 | `grp_affection_general` — Afeto, Preliminares e Geral | Dar/Receber | 7 | 9 | 16 |
| 4 | `grp_bondage_restraint` — Bondage e Contenção | Dar/Receber | 8 | 11 | 19 |
| 5 | `grp_impact_play` — Impact Play | Dar/Receber | 6 | 7 | 13 |
| 6 | `grp_sensation_pain` — Sensação e Dor Consensual | Dar/Receber | 7 | 12 | 19 |
| 7 | `grp_domination_power` — Dominação, Submissão e Poder (D/s) | Dominante/Submisso | 7 | 18 | 25 |
| 8 | `grp_roleplay_gear` — Vestimenta, Fetiche e Brinquedos | Em mim/No parceiro | 6 | 15 | 21 |
| 9 | `grp_breath_edge` — Práticas de Borda e Alto Risco (RACK) | Dar/Receber | 4 | 9 | 13 |
| 10 | `grp_sexual_acts` — Atos sexuais (novo) | Dar/Receber | 0 | 15 | 15 |
| 11 | `grp_group_exhibition` — Grupo, exibição e voyeurismo (novo) | Geral | 0 | 8 | 8 |
| 12 | `grp_roleplay_scenes` — Cenas de roleplay (novo) | Dominante/Submisso | 0 | 14 | 14 |
| 13 | `grp_body_fluids` — Fluidos corporais (novo) | Dar/Receber | 0 | 9 | 9 |
| 14 | `grp_attraction_fantasy` — Atração física e fantasia (novo) | Geral | 0 | 9 | 9 |
| | **Total** | | **51** | **140** | **191** |

---

## 1. `grp_safety_health` — Segurança, Saúde e Aftercare

Par de papéis: Geral · Perguntas: 8

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_safeword_system` | Sistema de Safeword (Palavra de Segurança) | Única | `Minimal` (0) | — | Semáforo (Verde = continuar / Amarelo = desacelerar / Vermelho = parar); Palavra ou frase específica personalizada; Sinal não-verbal (ex.: bater duas vezes / soltar objeto); Check-ins verbais periódicos combinados | Própria do produto | — | — |
| 2 | `item_aftercare_preferences` | Preferências de Aftercare (Pós-cena) | Múltipla | `Minimal` (0) | — | Carinho, abraços e contato pele a pele; Água, hidratação e lanche leve; Cobertor e aquecimento corporal; Tempo em silêncio e espaço para descomprimir; Conversa acolhedora e reafirmação emocional; Cuidados com a pele, limpeza e primeiros socorros<br>🔀 das fontes: `KS-01.07` Sleepover | Própria do produto | — | — |
| 3 | `item_medical_allergies` | Restrições médicas, alergias e condições físicas | Texto | `Minimal` (0) | — | — | Própria do produto | — | — |
| 4 | `item_psychological_triggers` | Gatilhos psicológicos e limites emocionais | Texto | `Minimal` (0) | — | — | Própria do produto | — | — |
| 5 | `item_safer_sex_barriers` | Proteção e saúde sexual | Única | `Complete` (1) | Lote 1 | Sempre com preservativo ou barreira; Sem barreira só com parceria fixa e testagem em dia; Quero ver teste recente antes; Prefiro conversar caso a caso | — | `KS-05.03` Barebacking | — |
| 6 | `item_photos_videos` | Fotos e vídeos durante a cena | Escala | `Complete` (1) | Lote 1 | — | — | — | `KLBR-C-08.44` Fotos/Videos<br>`KLBR-S-08.15` Fotos/Videos |
| 7 | `item_visible_marks` | Marcas visíveis no corpo | Escala | `Complete` (1) | Lote 1 | — | — | `KS-16.03` Hickies<br>`KS-16.23` Bruising (short-lasting)<br>`KS-16.24` Markings (long-lasting) | `KLBR-C-05.07` Hematomas<br>`KLBR-S-05.05` Hematomas |
| 8 | `item_real_names` | Uso de nomes reais durante a cena | Escala | `Complete` (1) | Lote 2 | — | — | `KS-01.06` Using real names | — |

## 2. `grp_preferred_materials_tools` — Materiais e instrumentos preferidos

Par de papéis: Geral · Perguntas: 2

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_bondage_materials` | Materiais preferidos para bondage | Múltipla | `Minimal` (0) | — | Corda de algodão (macia); Corda de juta ou cânhamo; Couro (algemas e tiras); Neoprene ou nylon acolchoado; Silicone; Metal / aço inoxidável; Fita de bondage sem adesivo na pele<br>🔀 das fontes: `KLBR-C-09.01` Cintos/tiras de couro, `KLBR-C-09.02` Corda de cânhamo, `KLBR-C-09.03` Corda de nylon, `KLBR-C-09.04` Corda de algodão, `KLBR-C-09.05` Correntes, `KLBR-C-09.15` Cadeados, `KLBR-S-09.02` Corda | — | — | `KLBR-C-09.01` Cintos/tiras de couro<br>`KLBR-C-09.02` Corda de cânhamo<br>`KLBR-C-09.03` Corda de nylon<br>`KLBR-C-09.04` Corda de algodão<br>`KLBR-C-09.05` Correntes<br>`KLBR-S-09.02` Corda<br>`KLBR-S-09.01` Cintos/tiras de couro<br>`KLBR-S-09.03` Correntes |
| 2 | `item_impact_tools` | Instrumentos de impacto preferidos | Múltipla | `Minimal` (0) | — | Mão aberta; Paddle (palmatória) de couro ou madeira; Flogger de camurça ou couro macio; Crop / chibata curta; Vara de rattan (cane); Cinto ou tira de couro<br>🔀 das fontes: `KLBR-C-10.04` Batedores / Correias, `KLBR-C-10.07` Chicotes de cauda única, `KLBR-C-10.08` Chicotes de Nove Caudas, `KLBR-C-10.09` Chicote de Caudas de Dragão, `KLBR-C-10.10` Club medieval | — | `KS-16.12` Whips | `KLBR-C-10.02` Bengalas<br>`KLBR-C-10.03` Remos<br>`KLBR-C-10.04` Batedores / Correias<br>`KLBR-C-10.05` Chibata<br>`KLBR-C-10.06` Açoitadores<br>`KLBR-C-10.07` Chicotes de cauda única<br>`KLBR-C-10.08` Chicotes de Nove Caudas<br>`KLBR-C-10.09` Chicote de Caudas de Dragão<br>`KLBR-C-10.10` Club medieval<br>`KLBR-S-10.03` Chicotes<br>`KLBR-S-10.02` Bengalas |

## 3. `grp_affection_general` — Afeto, Preliminares e Geral

Par de papéis: Dar/Receber · Perguntas: 16

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_cuddling_affection` | Carinho, abraços e afeto físico | Escala | `Minimal` (0) | — | — | `GOC-04.01` Romance / Affection | `KS-01.01` Romance / Affection<br>`KS-01.02` Hugging | `KLBR-C-03.17` Acariciar / acariciar o cabelo<br>`KLBR-S-03.09` Acariciar / acariciar o cabelo |
| 2 | `item_oral_stimulation` | Estimulação oral | Escala | `Minimal` (0) | — | — | `GOC-04.03` Blowjob<br>`GOC-04.07` Cunnilingus | `KS-04.02` Blowjobs<br>`KS-04.06` Cunnilingus | `KLBR-C-03.03` Sexo Oral<br>`KLBR-S-03.03` Sexo Oral |
| 3 | `item_sensory_massage` | Massagem sensorial | Escala | `Minimal` (0) | — | — | — | — | `KLBR-C-03.16` Massagem<br>`KLBR-S-03.08` Massagem |
| 4 | `item_teasing_anticipation` | Teasing e provocação | Escala | `Minimal` (0) | — | — | `GOC-04.10` Teasing | `KS-04.09` Teasing | `KLBR-C-03.15` Provocações sexuais<br>`KLBR-S-03.07` Provocações sexuais |
| 5 | `item_edging` | Edging (Controle pré-clímax) | Escala | `Minimal` (0) | — | — | `GOC-04.09` Edging | `KS-04.08` Edging | — |
| 6 | `item_pace_control` | Controle de ritmo e intensidade | Escala | `Minimal` (0) | — | — | Própria do produto | — | — |
| 7 | `item_dirty_talk` | Dirty talk / Conversa erótica | Escala | `Minimal` (0) | — | — | — | — | `KLBR-C-06.17` Conversa Suja |
| 8 | `item_kissing` | Beijo na boca | Escala | `Complete` (1) | Lote 1 | — | — | `KS-01.04` Kissing (mouth) | `KLBR-C-03.09` Beijo<br>`KLBR-C-03.10` Beijo de lingua |
| 9 | `item_body_kissing_licking` | Beijos e lambidas pelo corpo | Escala | `Complete` (1) | Lote 1 | — | — | `KS-01.03` Kissing (body) | `KLBR-C-03.11` Lambidas<br>`KLBR-S-03.05` Lambidas |
| 10 | `item_stripping` | Striptease / despir a outra pessoa | Escala | `Complete` (1) | Lote 1 | — | — | `KS-04.10` Stripping / Disrobing | — |
| 11 | `item_mutual_masturbation` | Masturbação mútua | Escala | `Complete` (1) | Lote 1 | — | — | `KS-04.11` Mutual / shared masturbation | — |
| 12 | `item_erotic_dance` | Dança erótica | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.54` Dança Erótica<br>`KLBR-S-08.19` Dança Erótica |
| 13 | `item_sleepover_spooning` | Dormir junto / conchinha | Escala | `Complete` (1) | Lote 2 | — | — | `KS-01.05` Spooning<br>`KS-01.07` Sleepover | — |
| 14 | `item_clothed_sex` | Sexo de roupa | Escala | `Complete` (1) | Lote 2 | — | `GOC-02.01` Clothed sex | `KS-02.01` Clothed sex | — |
| 15 | `item_practical_sex_ed` | Ensinar e aprender na prática | Escala | `Complete` (1) | Lote 2 | — | — | `KS-11.18` Practical sex ed | — |
| 16 | `item_tantric` | Estímulo tântrico / yoni | Escala | `Complete` (1) | Lote 2 | — | — | `KS-05.04` Tantric/Yoni stimulation | — |

## 4. `grp_bondage_restraint` — Bondage e Contenção

Par de papéis: Dar/Receber · Perguntas: 19

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_cuffs_light` | Algemas e contenção leve | Escala | `Minimal` (0) | — | 🔀 das fontes: `KLBR-C-09.08` Punhos de couro, `KLBR-C-09.09` Algemas, `KLBR-C-09.10` Algemas Metálicas, `KLBR-C-09.11` Algemas de polegar, `KLBR-C-09.12` Algemas de dedão do pé | `GOC-06.05` Bondage (Light) | `KS-08.06` Cufflings | `KLBR-C-04.06` Equipamentos restritivos de couro<br>`KLBR-C-04.07` Equipamentos restritivos Metálicos<br>`KLBR-C-09.08` Punhos de couro<br>`KLBR-C-09.09` Algemas<br>`KLBR-C-09.10` Algemas Metálicas<br>`KLBR-C-09.11` Algemas de polegar<br>`KLBR-C-09.12` Algemas de dedão do pé<br>`KLBR-S-09.05` Algemas |
| 2 | `item_rope_shibari` | Bondage com cordas (Shibari / Kinbaku) | Escala | `Minimal` (0) | — | — | — | `KS-08.04` Rope bondage | `KLBR-C-04.08` Amarrações Simples<br>`KLBR-C-04.09` Amarrações Complexas / Shibari<br>`KLBR-C-08.53` Shibari<br>`KLBR-S-04.03` Amarrações Simples<br>`KLBR-S-04.04` Amarrações Complexas / Shibari<br>`KLBR-S-08.18` Shibari |
| 3 | `item_blindfold` | Venda nos olhos | Escala | `Minimal` (0) | — | — | — | `KS-08.11` Blindfolds | `KLBR-C-04.18` Privação de Visão<br>`KLBR-C-09.16` Vendas<br>`KLBR-S-04.08` Privação de Visão<br>`KLBR-S-09.06` Vendas |
| 4 | `item_gag` | Mordaça (Gag) | Escala | `Minimal` (0) | — | 🔀 das fontes: `KLBR-C-09.35` Gags - Mordaças de bola, `KLBR-C-09.36` Gags - Pano, `KLBR-C-09.37` Gags - Fita / Bandagem, `KLBR-C-09.38` Gags - Mordaças, `KLBR-C-09.39` Gags - Pênis, `KLBR-C-09.40` Gags - Boca Aberta / Anel, `KLBR-C-09.41` Gags - Infláveis, `KLBR-C-09.42` Gags - Vibrador, `KLBR-C-09.43` Gags - Focinheira | `GOC-06.01` Gag | `KS-08.01` Gag | `KLBR-C-04.17` Gags<br>`KLBR-C-04.20` Privação de Fala<br>`KLBR-C-09.35` Gags - Mordaças de bola<br>`KLBR-C-09.36` Gags - Pano<br>`KLBR-C-09.37` Gags - Fita / Bandagem<br>`KLBR-C-09.38` Gags - Mordaças<br>`KLBR-C-09.39` Gags - Pênis<br>`KLBR-C-09.40` Gags - Boca Aberta / Anel<br>`KLBR-C-09.41` Gags - Infláveis<br>`KLBR-C-09.42` Gags - Vibrador<br>`KLBR-C-09.43` Gags - Focinheira<br>`KLBR-S-04.07` Gags<br>`KLBR-S-04.10` Privação de Fala<br>`KLBR-S-09.13` Gags |
| 5 | `item_collar_leash` | Coleira e guia | Escala | `Minimal` (0) | — | — | `GOC-06.02` Collar<br>`GOC-06.03` Leash | `KS-08.02` Collar<br>`KS-08.03` Leash | `KLBR-C-06.16` Coleira e Guia<br>`KLBR-C-09.06` Coleiras<br>`KLBR-C-09.07` Coleiras de Postura<br>`KLBR-S-09.04` Coleiras |
| 6 | `item_suspension_bondage` | Suspensão (Bondage suspenso) | Escala | `Minimal` (0) | — | — | — | `KS-06.04` Rope/chain suspension | `KLBR-C-04.10` Amarrações com Suspensão - Vertical<br>`KLBR-C-04.11` Amarrações com Suspensão - Horizontal<br>`KLBR-C-04.12` Amarrações com Suspensão - Invertida |
| 7 | `item_sensory_deprivation` | Privação sensorial | Escala | `Minimal` (0) | — | 🔀 das fontes: `KLBR-C-04.18` Privação de Visão, `KLBR-C-04.19` Privação de Audição, `KLBR-C-04.20` Privação de Fala, `KLBR-C-04.21` Privação de Olfato, `KLBR-C-04.22` Privação de Tato, `KLBR-C-09.19` Protetores auriculares | — | `KS-08.12` Sensory deprivation | `KLBR-C-04.19` Privação de Audição<br>`KLBR-C-04.21` Privação de Olfato<br>`KLBR-C-04.22` Privação de Tato<br>`KLBR-C-09.19` Protetores auriculares<br>`KLBR-S-04.09` Privação de Audição<br>`KLBR-S-04.11` Privação de Olfato<br>`KLBR-S-04.12` Privação de Tato<br>`KLBR-S-09.08` Protetores auriculares |
| 8 | `item_cage_confinement` | Gaiola ou confinamento | Escala | `Minimal` (0) | — | — | — | — | `KLBR-C-04.15` Contenção (Celas / Gaiolas/ Jaulas)<br>`KLBR-C-09.34` Gaiolas / Jaulas |
| 9 | `item_full_body_bondage` | Bondage do corpo inteiro | Escala | `Complete` (1) | Lote 1 | — | `GOC-06.06` Bondage (Heavy) | — | `KLBR-C-04.01` Corpo todo<br>`KLBR-S-04.01` Corpo todo |
| 10 | `item_chastity` | Castidade | Escala | `Complete` (1) | Lote 1 | — | `GOC-06.04` Chastity | `KS-08.09` Chastity gear | `KLBR-C-04.13` Restrição Genital<br>`KLBR-C-04.23` Dispositivos de castidade<br>`KLBR-C-09.23` Cintos / Dispositivos de Castidade<br>`KLBR-S-04.05` Restrição Genital<br>`KLBR-S-09.10` Cintos / Dispositivos de Castidade |
| 11 | `item_mummification_encasement` | Mumificação / envolvimento total | Escala | `Complete` (1) | Lote 1 | — | `GOC-06.07` Encasement | `KS-08.10` Encasement | `KLBR-C-04.14` Mumificação<br>`KLBR-C-09.21` Sacos para corpos/sacos de dormir<br>`KLBR-C-09.22` Camas a vácuo<br>`KLBR-C-09.25` Plástico Filme<br>`KLBR-C-09.26` Bandagem / Ataduras<br>`KLBR-C-09.27` Gesso |
| 12 | `item_bondage_duration` | Tempo máximo de contenção | Única | `Complete` (1) | Lote 2 | Até 1 hora; De 1 a 3 horas; De 3 a 12 horas (com pausas)<br>🔀 das fontes: `KLBR-C-04.03` Restrição de movimentos 0-1 hora, `KLBR-C-04.04` Restrição de movimentos 1-3 horas, `KLBR-C-04.05` Restrição de movimentos 3-12 horas | — | — | `KLBR-C-04.03` Restrição de movimentos 0-1 hora<br>`KLBR-C-04.04` Restrição de movimentos 1-3 horas<br>`KLBR-C-04.05` Restrição de movimentos 3-12 horas |
| 13 | `item_stress_positions` | Posições desconfortáveis | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-04.16` Posições desconfortáveis<br>`KLBR-S-04.06` Posições desconfortáveis |
| 14 | `item_mental_bondage` | Bondage mental | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-04.02` Mental<br>`KLBR-S-04.02` Mental |
| 15 | `item_frames_spreaders` | Cruz, tronco e barras afastadoras | Escala | `Complete` (1) | Lote 2 | — | — | `KS-08.07` Wall/cross mounting<br>`KS-08.08` Stockades | `KLBR-C-09.14` Barras espaçadoras<br>`KLBR-C-09.15` Cadeados |
| 16 | `item_arm_restraints` | Luvas de restrição, armbinder e camisa de força | Escala | `Complete` (1) | Lote 2 | — | — | `KS-08.05` Mitts | `KLBR-C-09.28` Braçadeira única<br>`KLBR-C-09.29` Luvas de Ópera Bondage<br>`KLBR-C-09.33` Jaquetas de bondage |
| 17 | `item_hoods_masks` | Capuzes e máscaras | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-09.17` Capuzes<br>`KLBR-C-09.18` Máscaras<br>`KLBR-C-09.20` Máscaras de gás<br>`KLBR-S-09.07` Máscaras<br>`KLBR-S-09.09` Máscaras de gás |
| 18 | `item_nose_hooks` | Ganchos e guias de nariz | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-09.44` Trelas de nariz<br>`KLBR-C-09.45` Ganchos de nariz |
| 19 | `item_harness_body` | Harness / arreios de corpo | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-09.24` Harness<br>`KLBR-C-09.01` Cintos/tiras de couro<br>`KLBR-S-09.01` Cintos/tiras de couro<br>`KLBR-S-09.11` Harness |

## 5. `grp_impact_play` — Impact Play

Par de papéis: Dar/Receber · Perguntas: 13

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_spanking_manual` | Spanking manual (Mãos) | Escala | `Minimal` (0) | — | — | `GOC-16.08` Spanking | `KS-16.08` Spanking | `KLBR-C-05.01` Palmada<br>`KLBR-S-05.01` Palmada |
| 2 | `item_paddle` | Paddle / Palmatória | Escala | `Minimal` (0) | — | — | — | `KS-16.13` Paddles | `KLBR-C-10.03` Remos |
| 3 | `item_flogger` | Flogger (Chicote de tiras) | Escala | `Minimal` (0) | — | — | `GOC-16.06` Flogging | `KS-16.10` Flogging | `KLBR-C-10.06` Açoitadores |
| 4 | `item_cane` | Cane (Vara) | Escala | `Minimal` (0) | — | — | `GOC-16.05` Caning | `KS-16.09` Caning | `KLBR-C-10.02` Bengalas<br>`KLBR-S-10.02` Bengalas |
| 5 | `item_crop` | Crop (Chibata curta) | Escala | `Minimal` (0) | — | — | — | — | `KLBR-C-10.05` Chibata |
| 6 | `item_face_slapping` | Tapa no rosto | Escala | `Minimal` (0) | — | — | — | `KS-16.07` Facial slapping | `KLBR-C-05.02` Tapa na cara<br>`KLBR-S-05.02` Tapa na cara |
| 7 | `item_whip` | Chicote | Escala | `Complete` (1) | Lote 1 | — | — | `KS-16.12` Whips | `KLBR-C-10.07` Chicotes de cauda única<br>`KLBR-C-10.08` Chicotes de Nove Caudas<br>`KLBR-C-10.09` Chicote de Caudas de Dragão<br>`KLBR-S-10.03` Chicotes |
| 8 | `item_body_slapping` | Tapas no corpo | Escala | `Complete` (1) | Lote 1 | — | — | `KS-16.06` Body slapping | — |
| 9 | `item_genital_slapping` | Tapas na genitália | Escala | `Complete` (1) | Lote 2 | — | `GOC-16.09` Cock/Pussy slapping | `KS-16.14` Cock/Pussy slapping | — |
| 10 | `item_punching_beating` | Socos e surras | Escala | `Complete` (1) | Lote 2 | — | `GOC-16.07` Beating | `KS-16.11` Beatings | `KLBR-C-05.06` Socos / Espancamentos<br>`KLBR-C-10.10` Club medieval |
| 11 | `item_bastinado` | Bastinado | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.18` Bastinado (tortura de pés) |
| 12 | `item_trampling` | Pisoteio | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.16` Ser pisado<br>`KLBR-S-05.08` Ser pisado |
| 13 | `item_wrestling` | Luta livre consensual | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.29` Luta livre |

## 6. `grp_sensation_pain` — Sensação e Dor Consensual

Par de papéis: Dar/Receber · Perguntas: 19

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_hot_wax` | Cera quente | Escala | `Minimal` (0) | — | — | `GOC-16.11` Hot Wax | `KS-16.17` Hot Wax | `KLBR-C-05.27` Velas/Cera Quente<br>`KLBR-S-05.11` Velas/Cera Quente |
| 2 | `item_ice_play` | Gelo e contraste térmico | Escala | `Minimal` (0) | — | — | — | — | `KLBR-C-05.26` Frio/Quente<br>`KLBR-S-05.10` Frio/Quente |
| 3 | `item_nipple_clamps` | Prendedores e grampos de mamilo | Escala | `Minimal` (0) | — | 🔀 das fontes: `KLBR-C-10.13` Grampos para Mamilos - Ajustáveis, `KLBR-C-10.14` Pinças para Mamilos - Trevo, `KLBR-C-10.15` Pesos para mamilos | `GOC-16.03` Nipple clamps | `KS-16.04` Nipple clamps | `KLBR-C-05.04` Tortura de mamilo<br>`KLBR-C-10.13` Grampos para Mamilos - Ajustáveis<br>`KLBR-C-10.14` Pinças para Mamilos - Trevo<br>`KLBR-C-10.15` Pesos para mamilos<br>`KLBR-S-05.04` Práticas no mamilo<br>`KLBR-S-10.05` Grampos |
| 4 | `item_scratching` | Arranhões | Escala | `Minimal` (0) | — | — | `GOC-16.12` Scratching | `KS-16.18` Scratching | `KLBR-C-05.08` Coçar |
| 5 | `item_biting` | Mordidas | Escala | `Minimal` (0) | — | — | `GOC-16.13` Biting | `KS-16.19` Biting | `KLBR-C-05.03` Morder<br>`KLBR-S-05.03` Morder |
| 6 | `item_electro_stimulation` | Eletroestimulação (E-stim) | Escala | `Minimal` (0) | — | — | `GOC-14.06` Electro stimulation | `KS-15.06` Electro stimulation | `KLBR-C-05.25` Choque<br>`KLBR-C-10.11` Varinhas Violetas<br>`KLBR-C-10.12` Eletro Estimulação<br>`KLBR-S-05.09` Choque<br>`KLBR-S-10.04` Eletro Estimulação |
| 7 | `item_play_piercing` | Agulhas / Play piercing | Escala | `Minimal` (0) | — | — | — | — | `KLBR-C-05.21` Agulhas<br>`KLBR-C-05.22` Perfuração |
| 8 | `item_tickling` | Cócegas | Escala | `Complete` (1) | Lote 1 | — | `GOC-14.04` Tickling | `KS-15.04` Tickling | `KLBR-C-05.28` Cócegas<br>`KLBR-S-05.12` Cócegas |
| 9 | `item_sensation_play` | Jogo sensorial | Escala | `Complete` (1) | Lote 1 | — | `GOC-14.05` Sensation play | `KS-15.05` Sensation play | `KLBR-C-10.30` Cata-ventos de Wartenberg<br>`KLBR-C-10.33` Penas / Cócegas |
| 10 | `item_pinching_clothespins` | Beliscões e prendedores de roupa | Escala | `Complete` (1) | Lote 1 | — | `GOC-16.04` Clothes pins | `KS-16.05` Clothes pins / ZipStrips | `KLBR-C-05.10` Beliscar<br>`KLBR-C-10.01` Prendedores de roupa<br>`KLBR-S-10.01` Prendedores de roupa |
| 11 | `item_hair_pulling` | Puxões de cabelo | Escala | `Complete` (1) | Lote 1 | — | — | — | `KLBR-C-05.09` Puxões de cabelo<br>`KLBR-S-05.06` Puxões de cabelo |
| 12 | `item_gagging` | Engasgos | Escala | `Complete` (1) | Lote 1 | — | — | — | `KLBR-C-05.42` Engasgos (dedos ou objeto similares)<br>`KLBR-C-05.43` Engasgos Durante Oral<br>`KLBR-S-05.15` Engasgos Durante Oral |
| 13 | `item_genital_torture` | Tortura genital | Escala | `Complete` (1) | Lote 2 | — | `GOC-16.10` Cock/Pussy torture | `KS-16.15` Cock/Pussy torture | `KLBR-C-05.05` Tortura Genital<br>`KLBR-C-10.16` Pinças para lábios<br>`KLBR-C-10.17` Pesos Genitais<br>`KLBR-C-10.18` Esmagadores nas bolas<br>`KLBR-C-10.19` Pesos nas bolas |
| 14 | `item_breast_torture` | Tortura nos seios | Escala | `Complete` (1) | Lote 2 | — | — | `KS-16.16` Breast torture | — |
| 15 | `item_cupping` | Ventosas / sucção | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.20` Ventosaterapia / Sucção |
| 16 | `item_abrasion` | Abrasão | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.19` Abrasão |
| 17 | `item_knife_play` | Facas e garras sem corte | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.23` Facas (sem corte)<br>`KLBR-C-10.35` Facas<br>`KLBR-C-10.36` Garras |
| 18 | `item_stretching` | Dilatação | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.32` Dilatação - Vaginal<br>`KLBR-C-05.33` Dilatação - Anal<br>`KLBR-C-10.20` Gancho Anal<br>`KLBR-C-10.21` Gancho Vaginal<br>`KLBR-C-10.28` Espéculos |
| 19 | `item_enemas` | Enemas | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.40` Enemas |

## 7. `grp_domination_power` — Dominação, Submissão e Poder (D/s)

Par de papéis: Dominante/Submisso · Perguntas: 25

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_ds_dynamic` | Dinâmica D/s (Cena ou 24/7) | Escala | `Minimal` (0) | — | — | `GOC-08.01` Dominant / Submissive<br>`GOC-08.11` Power exchange | `KS-10.01` Dominant / Submissive | — |
| 2 | `item_domestic_servitude` | Serviço doméstico | Escala | `Minimal` (0) | — | — | `GOC-08.02` Domestic servitude | `KS-10.02` Domestic servitude | `KLBR-C-06.02` Tarefas domésticas<br>`KLBR-C-07.11` Servindo como empregada doméstica<br>`KLBR-S-06.03` Tarefas domésticas |
| 3 | `item_pet_play` | Pet play | Escala | `Minimal` (0) | — | — | `GOC-08.04` Pet play | `KS-11.06` Pet play (soft)<br>`KS-11.07` Pet play (hard) | `KLBR-C-07.17` Petplay - Cachorro<br>`KLBR-C-07.18` Petplay - Gato<br>`KLBR-C-07.19` Petplay - Cavalo<br>`KLBR-C-10.26` Plugues anais de cauda de animal<br>`KLBR-C-09.32` Trelas de cavalo |
| 4 | `item_consensual_discipline` | Disciplina e punição consensual | Escala | `Minimal` (0) | — | — | `GOC-08.06` Discipline | `KS-10.05` Discipline | `KLBR-C-06.03` Ser mandado<br>`KLBR-C-07.14` Cenas de punição<br>`KLBR-S-06.01` Ser mandado |
| 5 | `item_orgasm_control` | Controle e negação de orgasmo | Escala | `Minimal` (0) | — | — | `GOC-08.09` Orgasm control<br>`GOC-08.10` Orgasm denial | `KS-10.08` Orgasm control<br>`KS-10.09` Orgasm denial | `KLBR-C-06.23` Controle / Negação do Orgasmo<br>`KLBR-S-06.11` Controle / Negação do Orgasmo |
| 6 | `item_verbal_humiliation` | Humilhação verbal consensual | Escala | `Minimal` (0) | — | — | `GOC-13.02` Name calling<br>`GOC-13.03` Humiliation | `KS-11.02` Humiliation | `KLBR-C-05.30` Humilhação (privado)<br>`KLBR-C-05.34` Abuso Verbal<br>`KLBR-C-05.31` Humilhação publica<br>`KLBR-S-05.13` Humilhação (privado)<br>`KLBR-S-05.14` Humilhação publica |
| 7 | `item_body_worship` | Adoração corporal | Escala | `Minimal` (0) | — | — | `GOC-14.01` Cock/Pussy worship<br>`GOC-14.02` Ass worship | `KS-15.01` Cock/Pussy worship<br>`KS-15.02` Ass worship | `KLBR-C-06.25` Adoração de Pés / Pernas<br>`KLBR-C-06.26` Adoração Genital<br>`KLBR-S-06.13` Adoração de Pés / Pernas<br>`KLBR-S-06.14` Adoração Genital |
| 8 | `item_begging` | Implorar | Escala | `Complete` (1) | Lote 1 | — | `GOC-08.07` Begging | `KS-10.06` Begging | `KLBR-C-06.01` Implorar<br>`KLBR-S-06.02` Implorar |
| 9 | `item_protocols_rules` | Protocolos e regras | Escala | `Complete` (1) | Lote 1 | — | — | — | `KLBR-C-06.04` Protocolo de postura/posição corporal<br>`KLBR-C-06.05` Restrição de Comportamento<br>`KLBR-C-06.06` Restrição de contato visual<br>`KLBR-C-06.07` Restrição/protocolo de fala<br>`KLBR-S-06.04` Restrição de Comportamento<br>`KLBR-S-06.05` Restrição de contato visual |
| 10 | `item_forced_orgasm` | Orgasmos forçados | Escala | `Complete` (1) | Lote 1 | — | `GOC-08.08` Forced orgasm | `KS-10.07` Forced orgasm | `KLBR-C-06.11` Masturbação Forçada<br>`KLBR-C-06.12` Orgasmos Forçados<br>`KLBR-S-06.06` Masturbação Forçada<br>`KLBR-S-06.07` Orgasmos Forçados |
| 11 | `item_clothing_control` | Controle de roupas e nudez | Escala | `Complete` (1) | Lote 1 | — | — | — | `KLBR-C-06.13` Roupas escolhidas<br>`KLBR-C-06.14` Nudez Forçada<br>`KLBR-S-06.08` Roupas escolhidas<br>`KLBR-S-06.09` Nudez Forçada |
| 12 | `item_brat_resistance` | Resistência / brat | Escala | `Complete` (1) | Lote 1 | — | — | — | `KLBR-C-06.24` Resistência/Insurgência<br>`KLBR-S-06.12` Resistência/Insurgência |
| 13 | `item_symbolic_accessory` | Acessório simbólico de posse | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.35` Acessório simbólico<br>`KLBR-S-06.16` Acessório simbólico |
| 14 | `item_personal_service` | Serviços pessoais | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.20` Lustrar botas<br>`KLBR-C-06.37` Motorista |
| 15 | `item_lifestyle_control` | Controle de rotina ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.08` Controle de uso do banheiro<br>`KLBR-C-06.10` Exercício Forçado<br>`KLBR-C-06.15` Comida escolhida<br>`KLBR-C-06.29` Controle de peso corporal<br>`KLBR-C-06.36` Condições de sono |
| 16 | `item_crawling` | Rastejar / andar de quatro | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.09` Rastejar |
| 17 | `item_human_furniture` | Móvel ou objeto de arte humano | Escala | `Complete` (1) | Lote 2 | — | — | `KS-11.08` Human furniture | `KLBR-C-06.30` Servir como Móvel<br>`KLBR-C-06.31` Servir como Arte |
| 18 | `item_journaling` | Diário de submissão | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.28` Diário / blog |
| 19 | `item_lectures` | Sermões e correção verbal | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.18` Sermão |
| 20 | `item_hypnosis` | Hipnose erótica | Escala | `Complete` (1) | Lote 2 | — | — | `KS-11.15` Hypnotism | `KLBR-C-06.19` Hipnose |
| 21 | `item_competition` | Competições entre submissos(as) | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.27` Competição |
| 22 | `item_slave_training` | Treinamento de submissão / escravidão consensual | Escala | `Complete` (1) | Lote 2 | — | `GOC-08.03` Slavery | `KS-10.03` Slavery<br>`KS-11.10` Slave training | — |
| 23 | `item_public_discreet_play` | Jogo discreto em público ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | `KS-11.17` Fake public use<br>`KS-12.07` Real public use | `KLBR-C-06.22` Em Público de forma discreta<br>`KLBR-C-06.21` Em Público<br>`KLBR-S-06.10` Em Público de forma discreta |
| 24 | `item_forced_bisexuality` | Bissexualidade combinada ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.34` Bissexualidade forçada<br>`KLBR-S-06.15` Bissexualidade forçada |
| 25 | `item_caregiver_little` | Dinâmica cuidador(a)/little (DD/lg) ⚠️ | Escala | `Complete` (1) | Lote 2 | — | `GOC-08.05` DD/lg, MD/lb | `KS-10.04` DD/lg, MD/lb | — |

## 8. `grp_roleplay_gear` — Vestimenta, Fetiche e Brinquedos

Par de papéis: Em mim/No parceiro · Perguntas: 21

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_gear_leather` | Couro (Leather) | Escala | `Minimal` (0) | — | — | `GOC-02.05` Leather | `KS-02.05` Leather | `KLBR-C-08.19` Couro<br>`KLBR-S-08.03` Couro |
| 2 | `item_gear_latex` | Látex e borracha | Escala | `Minimal` (0) | — | — | `GOC-02.06` Latex | `KS-02.06` Latex | `KLBR-C-08.20` Látex<br>`KLBR-C-08.21` Borracha<br>`KLBR-C-08.22` PVC |
| 3 | `item_gear_lingerie_stockings` | Lingerie, meias e saltos | Escala | `Minimal` (0) | — | — | `GOC-02.02` Lingerie<br>`GOC-02.03` Stockings<br>`GOC-02.04` Heels | `KS-02.02` Lingerie<br>`KS-02.03` Stockings<br>`KS-02.04` Heels | `KLBR-C-08.23` Lingerie<br>`KLBR-C-09.13` Meia calça<br>`KLBR-S-08.04` Lingerie |
| 4 | `item_gear_uniforms_costumes` | Uniformes e fantasias | Escala | `Minimal` (0) | — | — | `GOC-02.07` Uniform / costume | `KS-02.07` Uniform<br>`KS-02.08` Cosplay | `KLBR-C-07.21` Cosplay<br>`KLBR-C-08.31` Uniformes<br>`KLBR-S-07.01` Cosplay |
| 5 | `item_gear_cross_dressing` | Cross-dressing (troca de roupa) | Escala | `Minimal` (0) | — | — | `GOC-02.08` Cross-dressing | `KS-02.09` Cross-dressing | `KLBR-C-08.35` Crossdressing<br>`KLBR-S-08.11` Crossdressing |
| 6 | `item_gear_toys_vibrators` | Brinquedos, plugs e vibradores | Escala | `Minimal` (0) | — | 🔀 das fontes: `KS-09.04` Magic wands, `KLBR-C-10.22` Vibradores - Inseríveis, `KLBR-C-10.23` Vibradores - Varinhas, `KLBR-C-09.30` Anéis penianos | `GOC-07.01` Dildos<br>`GOC-07.02` Plugs<br>`GOC-07.03` Vibrators | `KS-09.01` Dildos<br>`KS-09.02` Plugs<br>`KS-09.03` Vibrators<br>`KS-09.04` Magic wands | `KLBR-C-03.13` Brinquedos vaginais<br>`KLBR-C-10.22` Vibradores - Inseríveis<br>`KLBR-C-10.23` Vibradores - Varinhas<br>`KLBR-C-10.24` Vibradores<br>`KLBR-S-03.06` Brinquedos<br>`KLBR-S-10.06` Vibradores |
| 7 | `item_foot_fetish` | Pés (podolatria) | Escala | `Complete` (1) | Lote 1 | — | `GOC-14.03` Foot play | `KS-15.03` Foot play | `KLBR-C-08.27` Pés<br>`KLBR-S-08.05` Pés |
| 8 | `item_shoes_boots_gloves` | Sapatos, botas, saltos e luvas | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.24` Sapatos<br>`KLBR-C-08.25` Botas<br>`KLBR-C-08.26` Luvas |
| 9 | `item_corsets` | Espartilhos | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.33` Espartilhos<br>`KLBR-S-08.10` Espartilhos |
| 10 | `item_formal_clothing` | Roupa social / formal | Escala | `Complete` (1) | Lote 2 | — | — | `KS-02.10` Formal clothing | — |
| 11 | `item_zentai` | Zentai | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.60` Zentai |
| 12 | `item_fur` | Pelagem / peles | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.40` Pelagem animal |
| 13 | `item_feminization` | Feminização | Escala | `Complete` (1) | Lote 2 | — | `GOC-15.06` Feminization | — | `KLBR-C-08.36` Feminização Forçada<br>`KLBR-S-08.12` Feminização Forçada |
| 14 | `item_hands_fetish` | Mãos | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.28` Mãos<br>`KLBR-S-08.06` Mãos |
| 15 | `item_oral_fixation` | Fixação oral | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.29` Fixação Oral<br>`KLBR-S-08.07` Fixação Oral |
| 16 | `item_shaving` | Barbear / depilar a outra pessoa | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.52` Barbear |
| 17 | `item_food_play` | Brincadeiras com comida | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.42` Brincadeira de comida |
| 18 | `item_mirrors_bells` | Espelhos e sinos na cena | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-10.31` Sinos<br>`KLBR-C-10.37` Espelhos |
| 19 | `item_smoking` | Fumar (fetiche) ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.30` Fumar<br>`KLBR-S-08.08` Fumar |
| 20 | `item_prop_weapons` | Armas cenográficas ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-10.34` Armas |
| 21 | `item_diapers` | Fraldas (entre adultos) ⚠️ | Escala | `Complete` (1) | Lote 2 | — | `GOC-12.05` Diapers | — | `KLBR-C-08.61` Fraldas |

## 9. `grp_breath_edge` — Práticas de Borda e Alto Risco (RACK)

Par de papéis: Dar/Receber · Perguntas: 13

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_breathplay_choking` | Controle de respiração (Breathplay / Choking) | Escala | `Minimal` (0) | — | — | `GOC-15.03` Breath play | `KS-15.07` Breath play | `KLBR-C-05.11` Asfixia - Traqueia<br>`KLBR-C-05.12` Asfixia - Arterial<br>`KLBR-C-05.13` Controle de respiração<br>`KLBR-C-05.15` Sufocar sentando no rosto<br>`KLBR-S-05.07` Controle de respiração |
| 2 | `item_fear_play` | Fear play | Escala | `Minimal` (0) | — | — | — | — | `KLBR-C-08.47` Medo / Ameaça |
| 3 | `item_cnc_roleplay` | CNC (Não-consentimento consensual) | Escala | `Minimal` (0) | — | — | `GOC-09.01` Non-con / rape | `KS-12.03` Non-con / rapeplay | `KLBR-C-07.16` Cenas de estupro |
| 4 | `item_blood_cutting` | Sangue e cutting (Bloodplay) | Escala | `Minimal` (0) | — | — | `GOC-12.01` Blood<br>`GOC-16.14` Cutting | `KS-14.01` Blood<br>`KS-16.21` Cutting | `KLBR-C-05.24` Corte<br>`KLBR-C-08.64` Sangue<br>`KLBR-S-08.26` Sangue |
| 5 | `item_fire_play` | Fire play / queimaduras | Escala | `Complete` (1) | Lote 2 | — | — | `KS-16.20` Burning | `KLBR-C-05.17` Fogo |
| 6 | `item_sounding` | Sondagem uretral | Escala | `Complete` (1) | Lote 2 | — | `GOC-07.04` Sounding | `KS-16.22` Sounding | `KLBR-C-05.41` Brincadeira uretral (inclui sondagem)<br>`KLBR-C-10.29` Sonda uretrais |
| 7 | `item_water_play` | Jogo com água | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.14` Tortura de Água |
| 8 | `item_permanent_marks` | Marcas permanentes | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.35` Marcas permanentes<br>`KLBR-C-05.36` Cell Popping / Micro Branding<br>`KLBR-C-05.38` Escarificação<br>`KLBR-C-05.39` Tatuagem |
| 9 | `item_crying_catharsis` | Choro e catarse | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.48` Chorando / sendo levado às lágrimas |
| 10 | `item_abandonment` | Abandono temporário | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.49` Abandono |
| 11 | `item_sleep_play` | Sleep play ⚠️ | Escala | `Complete` (1) | Lote 2 | — | `GOC-09.05` Sleep play | `KS-11.14` Sleep play | — |
| 12 | `item_injections` | Injeções ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-05.37` Injeções |
| 13 | `item_human_ashtray` | Servir de cinzeiro ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-06.32` Servir como cinzeiro |

## 10. `grp_sexual_acts` — Atos sexuais (grupo novo)

Par de papéis: Dar/Receber · Perguntas: 15

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_manual_stimulation` | Estímulo com as mãos e dedos | Escala | `Complete` (1) | Lote 1 | — | `GOC-04.02` Handjob / fingering | `KS-04.01` Handjobs / fingering<br>`KS-05.05` Fingering | `KLBR-C-03.05` Masturbação sem penetração dos dedos<br>`KLBR-C-03.06` Masturbação com penetração dos dedos<br>`KLBR-S-03.04` Masturbação |
| 2 | `item_vaginal_sex` | Penetração vaginal | Escala | `Complete` (1) | Lote 1 | — | — | `KS-05.01` Penetration | `KLBR-C-03.01` Sexo Vaginal<br>`KLBR-S-03.01` Sexo Vaginal |
| 3 | `item_anal_sex` | Penetração anal | Escala | `Complete` (1) | Lote 1 | — | `GOC-05.02` Anal sex, pegging | `KS-07.03` Anal sex, pegging | `KLBR-C-03.02` Sexo Anal<br>`KLBR-S-03.02` Sexo Anal |
| 4 | `item_strap_on_pegging` | Strap-on / pegging | Escala | `Complete` (1) | Lote 1 | — | — | `KS-05.02` Strap-on penetration | `KLBR-C-08.37` Strap-On<br>`KLBR-C-10.32` Harness com strap-on<br>`KLBR-S-08.13` Strap-On |
| 5 | `item_anal_play_toys` | Brinquedos e estímulo anal | Escala | `Complete` (1) | Lote 1 | — | `GOC-05.01` Anal toys | `KS-07.01` Anal teasing / threats<br>`KS-07.02` Anal toys / plugging | `KLBR-C-03.14` Brinquedos anais<br>`KLBR-C-10.25` Plugues anais<br>`KLBR-C-10.27` Bolinhas tailandesas<br>`KLBR-S-10.07` Plugues anais |
| 6 | `item_deep_throat` | Garganta profunda | Escala | `Complete` (1) | Lote 1 | — | `GOC-04.04` Deep throat | `KS-04.03` Deep throating | — |
| 7 | `item_face_sitting` | Sentar no rosto (face-sitting) | Escala | `Complete` (1) | Lote 1 | — | `GOC-04.08` Face-sitting | `KS-04.07` Face-sitting | — |
| 8 | `item_rimming` | Beijo grego (rimming) | Escala | `Complete` (1) | Lote 2 | — | `GOC-05.03` Rimming | `KS-07.04` Rimming | `KLBR-C-03.12` Rimming / Lambedura Anal |
| 9 | `item_breast_sex` | Sexo entre os seios | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-03.04` Sexo nos seios |
| 10 | `item_double_penetration` | Dupla penetração | Escala | `Complete` (1) | Lote 2 | — | `GOC-05.04` Double penetration | `KS-07.05` Double penetration | `KLBR-C-03.27` Dupla Penetração<br>`KLBR-C-03.28` Dupla Penetração Vaginal<br>`KLBR-C-03.29` Dupla Penetração - Brinquedos<br>`KLBR-C-03.30` Dupla Penetração Vaginal - Brinquedos<br>`KLBR-C-03.31` Penetração Tripla - Humana<br>`KLBR-C-03.32` Penetração Tripla - Brinquedos<br>`KLBR-S-03.13` Dupla Penetração |
| 11 | `item_fisting` | Fisting (vaginal ou anal) | Escala | `Complete` (1) | Lote 2 | — | `GOC-05.05` Anal fisting<br>`GOC-15.01` Fisting | `KS-05.07` Fisting<br>`KS-07.06` Anal fisting | `KLBR-C-03.07` Fisting vaginal<br>`KLBR-C-03.08` Fisting Anal |
| 12 | `item_object_insertion` | Inserção de objetos | Escala | `Complete` (1) | Lote 2 | — | — | `KS-05.06` Object insertion | — |
| 13 | `item_sex_machines` | Máquinas sexuais | Escala | `Complete` (1) | Lote 2 | — | — | `KS-09.05` Sybians<br>`KS-09.06` Sex Machines | `KLBR-C-10.38` Máquinas de sexo - portáteis<br>`KLBR-C-10.39` Máquinas de sexo - estacionárias |
| 14 | `item_special_positions` | Posições especiais | Escala | `Complete` (1) | Lote 2 | — | — | `KS-06.01` Free-hanging / loveswings<br>`KS-06.02` Up against walls<br>`KS-06.03` 69'ing | `KLBR-C-09.31` Balanço sexual |
| 15 | `item_masturbation_instructions` | Instruções de masturbação (JOI) | Escala | `Complete` (1) | Lote 2 | — | `GOC-04.11` JOI, SI | — | — |

## 11. `grp_group_exhibition` — Grupo, exibição e voyeurismo (grupo novo)

Par de papéis: Geral · Perguntas: 8

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_threesome` | Ménage (trio) | Escala | `Complete` (1) | Lote 1 | — | `GOC-03.05` You and 1 male, 1 female<br>`GOC-03.06` You and 2 males<br>`GOC-03.07` You and 2 females | `KS-03.03` You and 1 male, 1 female<br>`KS-03.04` You and 2 males<br>`KS-03.05` You and 2 females | `KLBR-C-03.33` Menáge - Homem - Mulher - Mulher (MFF)<br>`KLBR-C-03.34` Menáge - MHM (FMF)<br>`KLBR-C-03.35` Menáge - MHH (FMM)<br>`KLBR-C-03.36` Menáge - HMH (MFM)<br>`KLBR-C-03.37` Menáge - Todos do mesmo sexo<br>`KLBR-S-03.14` Sexo grupal |
| 2 | `item_exhibitionism` | Exibicionismo | Escala | `Complete` (1) | Lote 1 | — | `GOC-10.07` Exhibitionism | `KS-11.03` Exhibitionism | `KLBR-C-08.45` Exibicionismo Online<br>`KLBR-C-08.46` Exibicionismo Real<br>`KLBR-S-08.16` Exibicionismo Real |
| 3 | `item_voyeurism` | Voyeurismo | Escala | `Complete` (1) | Lote 1 | — | `GOC-10.08` Voyeurism | `KS-11.04` Voyeurism | `KLBR-C-08.32` Voyeurismo<br>`KLBR-S-08.09` Voyeurismo |
| 4 | `item_cuckold_scenes` | Cenas de cuckold / cuckquean | Escala | `Complete` (1) | Lote 1 | — | `GOC-15.07` Cuckold / Cuckquean<br>`GOC-10.06` Cheating | `KS-12.06` Cheating | `KLBR-C-07.23` Cenas de corno<br>`KLBR-S-07.03` Cenas de corno |
| 5 | `item_orgy` | Orgia / sexo em grupo | Escala | `Complete` (1) | Lote 2 | — | `GOC-03.08` Orgy | `KS-03.06` Orgy setting | `KLBR-C-03.38` Gang Bang |
| 6 | `item_gangbang` | Gang bang | Escala | `Complete` (1) | Lote 2 | — | `GOC-15.02` Gangbang | `KS-11.12` Gangbang | — |
| 7 | `item_glory_hole_anonymity` | Glory hole / parceiro(a) não visto(a) | Escala | `Complete` (1) | Lote 2 | — | `GOC-13.01` Glory hole | `KS-11.01` Glory hole<br>`KS-06.05` Unseen actor | — |
| 8 | `item_bukkake` | Bukkake | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.59` Bukkake |

## 12. `grp_roleplay_scenes` — Cenas de roleplay (grupo novo)

Par de papéis: Dominante/Submisso · Perguntas: 14

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_rp_authority` | Figura de autoridade | Escala | `Complete` (1) | Lote 1 | — | — | — | `KLBR-C-07.01` Chefe/Secretária - (Funcionário)<br>`KLBR-C-07.02` Professor/Estudante<br>`KLBR-C-07.15` Cenas Religiosas |
| 2 | `item_rp_medical` | Cenário médico | Escala | `Complete` (1) | Lote 1 | — | — | `KS-11.05` Medical | `KLBR-C-07.05` Médico - Enfermeiro / Paciente<br>`KLBR-C-08.34` Médico |
| 3 | `item_rp_interrogation_prison` | Interrogatório e prisão | Escala | `Complete` (1) | Lote 2 | — | — | `KS-11.11` Interrogation | `KLBR-C-07.07` Interrogatório<br>`KLBR-C-07.10` Cenas de prisão |
| 4 | `item_rp_kidnapping` | Sequestro encenado | Escala | `Complete` (1) | Lote 2 | — | `GOC-09.03` Kidnapping | `KS-11.13` Kidnapping | `KLBR-C-07.04` Sequestro |
| 5 | `item_rp_blackmail` | Chantagem encenada | Escala | `Complete` (1) | Lote 2 | — | `GOC-09.02` Blackmail / coercion | — | — |
| 6 | `item_rp_damsel` | Donzela em perigo / resgate | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-07.03` Donzela em perigo |
| 7 | `item_rp_auction` | Leilão encenado | Escala | `Complete` (1) | Lote 2 | — | — | `KS-11.09` Human auctioning / appraisal | `KLBR-C-07.24` Cenas de leilão |
| 8 | `item_rp_paid_lent` | Prostituição / ser cedido(a) (encenado) | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-07.12` Prostituição / Doado |
| 9 | `item_rp_ritual` | Iniciação / ritual | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-07.13` Iniciação / Ritual |
| 10 | `item_rp_living_doll` | Boneca viva | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-07.22` Boneca viva<br>`KLBR-S-07.02` Boneca viva |
| 11 | `item_rp_breeding` | Fantasia de engravidar | Escala | `Complete` (1) | Lote 2 | — | `GOC-15.04` Impregnation<br>`GOC-15.05` Pregnancy | — | `KLBR-C-07.25` Reprodução / Impregnação<br>`KLBR-S-07.04` Reprodução / Impregnação |
| 12 | `item_rp_free_use` | Free use | Escala | `Complete` (1) | Lote 2 | — | — | `KS-11.16` Unaware / Freeuse | — |
| 13 | `item_rp_age_play` | Ageplay / regressão entre adultos ⚠️ | Escala | `Complete` (1) | Lote 2 | — | `GOC-10.02` Ageplay | `KS-12.02` Ageplay | `KLBR-C-07.06` Diferença de idade (Ageplay)<br>`KLBR-C-07.08` Regressão etária<br>`KLBR-C-07.09` Bebê adulto |
| 14 | `item_rp_raceplay` | Raceplay ⚠️ | Escala | `Complete` (1) | Lote 2 | — | `GOC-10.03` Interracial / Raceplay | — | — |

## 13. `grp_body_fluids` — Fluidos corporais (grupo novo)

Par de papéis: Dar/Receber · Perguntas: 9

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_cum_play` | Sêmen | Escala | `Complete` (1) | Lote 1 | — | `GOC-04.05` Swallowing<br>`GOC-04.06` Facials<br>`GOC-12.06` Cum play | `KS-04.04` Swallowing<br>`KS-04.05` Facials<br>`KS-14.04` Cum play | `KLBR-C-03.21` Fluidos Corporais - Esperma<br>`KLBR-C-03.23` Fluidos Corporais - No corpo<br>`KLBR-C-03.24` Fluidos Corporais - No rosto<br>`KLBR-C-03.25` Fluidos Corporais - Na boca<br>`KLBR-C-03.26` Fluidos Corporais - Ingerir<br>`KLBR-C-08.62` Chuva Prateada (esperma)<br>`KLBR-S-03.11` Fluidos Corporais - Esperma<br>`KLBR-S-08.23` Chuva Prateada (esperma) |
| 2 | `item_spit_saliva` | Saliva / cuspir | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-03.18` Fluidos Corporais - Saliva<br>`KLBR-S-08.25` Saliva<br>`KLBR-S-03.10` Fluidos Corporais - Saliva |
| 3 | `item_sweat_scent` | Suor e cheiros | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-03.19` Fluidos Corporais - Suor<br>`KLBR-C-08.51` Barosmia (cheiros)<br>`KLBR-S-08.17` Barosmia (cheiros) |
| 4 | `item_vaginal_fluids` | Lubrificação vaginal / squirt | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-03.22` Fluidos Corporais - Lubrificação Feminina<br>`KLBR-S-03.12` Fluidos Corporais - Lubrificação Feminina |
| 5 | `item_watersports` | Chuva dourada (urina) | Escala | `Complete` (1) | Lote 2 | — | `GOC-12.02` Watersports | `KS-14.02` Watersports | `KLBR-C-03.20` Fluidos Corporais - Urina<br>`KLBR-C-08.63` Chuva Dourada (urina)<br>`KLBR-C-06.33` Servir como banheiro<br>`KLBR-S-08.24` Chuva Dourada (urina) |
| 6 | `item_lactation` | Lactação | Escala | `Complete` (1) | Lote 2 | — | `GOC-12.04` Lactation | — | `KLBR-C-08.41` Lactação |
| 7 | `item_menstruation` | Menstruação | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.43` Menstruação |
| 8 | `item_scat` | Scat (fezes) ⚠️ | Escala | `Complete` (1) | Lote 2 | — | `GOC-12.03` Scat | `KS-14.03` Scat | `KLBR-C-08.66` Scat (Fezes)<br>`KLBR-S-08.28` Scat (Fezes) |
| 9 | `item_vomit` | Vômito ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.65` Vomitar<br>`KLBR-S-08.27` Vomitar |

## 14. `grp_attraction_fantasy` — Atração física e fantasia (grupo novo)

Par de papéis: Geral · Perguntas: 9

| # | ID | Pergunta (pt-BR) | Tipo | `versionType` | Lote | Opções | KinkList (Goctionni) | KinkSheet | KinkList BR |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_attraction_body_types` | Tipos de corpo que atraem você | Múltipla | `Complete` (1) | Lote 2 | Corpo magro; Corpo malhado / musculoso; Corpo gordo; Pessoa alta; Pessoa baixa; Todos os corpos<br>🔀 das fontes: `GOC-01.01` Skinny, `GOC-01.02` Chubby, `GOC-01.03` Small breasts, `GOC-01.04` Large breasts, `GOC-01.05` Small cocks, `GOC-01.06` Large cocks, `KLBR-C-08.01` Corpo magro, `KLBR-C-08.02` Corpo malhado, `KLBR-C-08.03` Corpo gordo, `KLBR-C-08.04` Corpo alto, `KLBR-C-08.05` Corpo baixo, `KLBR-C-08.06` Seios pequenos, `KLBR-C-08.07` Seios grandes, `KLBR-C-08.08` Pênis pequenos, `KLBR-C-08.09` Pênis grandes, `KLBR-C-08.10` Cabelo longo, `KLBR-C-08.11` Cabelo curto, `KLBR-C-08.12` Cabelo raspado, `KLBR-C-08.13` Cabelo colorido, `KLBR-C-08.14` Barba raspada, `KLBR-C-08.15` Barba curta, `KLBR-C-08.16` Barba comprida, `KLBR-C-08.17` Pelos corporais, `KLBR-C-08.18` Pelos pubianos, `KLBR-C-08.55` Piercings, `KLBR-C-08.56` Tatuagens, `KLBR-C-08.57` Modificação corporal | `GOC-01.01` Skinny<br>`GOC-01.02` Chubby | — | `KLBR-C-08.01` Corpo magro<br>`KLBR-C-08.02` Corpo malhado<br>`KLBR-C-08.03` Corpo gordo<br>`KLBR-C-08.04` Corpo alto<br>`KLBR-C-08.05` Corpo baixo<br>`KLBR-C-08.58` Musculação<br>`KLBR-S-08.22` Musculação |
| 2 | `item_attraction_body_features` | Características físicas que atraem você | Múltipla | `Complete` (1) | Lote 2 | Seios pequenos; Seios grandes; Pênis pequeno; Pênis grande; Pelos no corpo; Pelos pubianos; Tatuagens; Piercings; Outras modificações corporais | `GOC-01.03` Small breasts<br>`GOC-01.04` Large breasts<br>`GOC-01.05` Small cocks<br>`GOC-01.06` Large cocks | — | `KLBR-C-08.06` Seios pequenos<br>`KLBR-C-08.07` Seios grandes<br>`KLBR-C-08.08` Pênis pequenos<br>`KLBR-C-08.09` Pênis grandes<br>`KLBR-C-08.17` Pelos corporais<br>`KLBR-C-08.18` Pelos pubianos<br>`KLBR-C-08.55` Piercings<br>`KLBR-C-08.56` Tatuagens<br>`KLBR-C-08.57` Modificação corporal<br>`KLBR-S-08.01` Pelos corporais<br>`KLBR-S-08.02` Pelos pubianos<br>`KLBR-S-08.20` Piercings<br>`KLBR-S-08.21` Tatuagens |
| 3 | `item_attraction_hair` | Cabelo e barba que atraem você | Múltipla | `Complete` (1) | Lote 2 | Cabelo longo; Cabelo curto; Cabeça raspada; Cabelo colorido; Sem barba; Barba curta; Barba longa | — | — | `KLBR-C-08.10` Cabelo longo<br>`KLBR-C-08.11` Cabelo curto<br>`KLBR-C-08.12` Cabelo raspado<br>`KLBR-C-08.13` Cabelo colorido<br>`KLBR-C-08.14` Barba raspada<br>`KLBR-C-08.15` Barba curta<br>`KLBR-C-08.16` Barba comprida |
| 4 | `item_attraction_older_partners` | Pessoas mais velhas | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.39` Pessoas mais velhas<br>`KLBR-S-08.14` Pessoas mais velhas |
| 5 | `item_attraction_amputees` | Pessoas com amputação ⚠️ | Escala | `Complete` (1) | Lote 2 | — | — | — | `KLBR-C-08.50` Acrotomofilia (amputados) |
| 6 | `item_fantasy_creatures` | Fantasia não humana | Escala | `Complete` (1) | Lote 2 | — | `GOC-11.02` Furry<br>`GOC-11.05` Tentacles<br>`GOC-11.06` Monster or Alien | `KS-13.02` Furry<br>`KS-13.04` Tentacles<br>`KS-13.05` Monster/Beast<br>`KS-13.06` Alien | `KLBR-C-07.20` Furries |
| 7 | `item_fantasy_transformation` | Fantasia de transformação | Escala | `Complete` (1) | Lote 2 | — | `GOC-11.04` Transformation | `KS-13.03` Transformation | — |
| 8 | `item_fantasy_futanari` | Futanari | Escala | `Complete` (1) | Lote 2 | — | `GOC-11.01` Futanari | `KS-13.01` Futanari | — |
| 9 | `item_fantasy_vore` | Vore | Escala | `Complete` (1) | Lote 2 | — | `GOC-11.03` Vore | — | — |

---

## 15. Itens das fontes que vão para o perfil (👤)

Não viram pergunta do checklist: são dados do perfil. Continuam rastreados aqui para nada se perder.

| Item | Já existe no perfil | Termos originais |
|---|---|---|
| Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) | Sim (`ProfileRelationshipTypeKindType`) | `KLBR-C-01.01` Sessões Avulsas<br>`KLBR-C-01.02` Monogamia<br>`KLBR-C-01.03` Não-monogamia<br>`KLBR-C-01.04` Cuckolding<br>`KLBR-C-01.06` Múltiplos parceiros<br>`KLBR-C-01.07` Swing (troca de casais)<br>`KLBR-C-01.08` Troca Total de Poder (TPE)<br>`KLBR-C-01.09` Troca Erótica de Poder (EPE)<br>`KLBR-C-01.10` Troca Parcial de Poder (PPE) |
| Stag/Vixen, FLR, disponibilidade 24/7 | Não — sugerir novos valores no fim do enum (fora do escopo desta feature) | `KLBR-C-01.05` Stag/Vixen<br>`KLBR-C-01.11` Relacionamento liderado pela mulher (FLR)<br>`KLBR-C-01.12` Disponibilidade 24/7 |
| Locais (privado, público controlado, clubes) | Sim (`ProfileLocationKindType`) | `KLBR-C-02.01` Privado<br>`KLBR-C-02.02` Público (exibição controlada)<br>`KLBR-C-02.03` Clubes/Meetings |
| Intensidade de dor (leve, intensa) | Sim (`ProfilePainToleranceType`) | `GOC-16.01` Light pain<br>`GOC-16.02` Heavy pain<br>`KS-16.01` Light pain<br>`KS-16.02` Heavy pain |
| Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) | Não — decisão do PO: perfil ou fora do produto | `GOC-03.01` You and 1 male<br>`GOC-03.02` You and 1 female<br>`GOC-03.03` You and MtF trans<br>`GOC-03.04` You and FtM trans<br>`GOC-03.06` You and 2 males<br>`GOC-03.07` You and 2 females<br>`KS-03.01` You and 1 male<br>`KS-03.02` You and 1 female<br>`KS-03.04` You and 2 males<br>`KS-03.05` You and 2 females |

## 16. Itens excluídos (⛔)

Os 10 itens abaixo são os únicos fora da consolidação. Termos e motivos em [ITENS_EXCLUIDOS.md](../ITENS_EXCLUIDOS.md).

`GOC-09.04`, `GOC-10.01`, `GOC-10.04`, `GOC-10.05`, `KLBR-C-08.38`, `KS-04.12`, `KS-06.06`, `KS-12.01`, `KS-12.04`, `KS-12.05`
