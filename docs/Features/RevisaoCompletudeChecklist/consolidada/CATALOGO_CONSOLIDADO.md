# Catálogo consolidado — formato de implementação

`RevisaoCompletudeChecklist` · 20/12/2026 · gerado por script do catálogo atual + [PERGUNTAS_FALTANTES.md](../PERGUNTAS_FALTANTES.md) + [MATRIZ_COBERTURA.md](../MATRIZ_COBERTURA.md). Termos originais das fontes: [RASTREABILIDADE_FONTES.md](./RASTREABILIDADE_FONTES.md).

> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. A coluna `v` abaixo só diz em que arquivo a pergunta entra: não vira campo na pergunta.

> **Q6 decidida pelo PO (22/12/2026), só para `checklist-v1-complete.json`:** os grupos de múltipla escolha vêm primeiro, como hoje (`grp_safety_health` 1, `grp_preferred_materials_tools` 2). Os grupos de escala seguem em ordem alfabética pura do nome em pt-BR, convertida para `order` numérico fixo (não muda por idioma). `grp_attraction_fantasy` é misto (3 de múltipla escolha, 6 de escala) e entra como grupo de escala. A Mínima (`checklist-v1.json`) **não muda**. Só `order` muda; `id` e `groupUid` ficam iguais.

| `order` | Grupo (`id`) | Nome pt-BR |
|---|---|---|
| 1 | `grp_safety_health` | Segurança, Saúde e Aftercare |
| 2 | `grp_preferred_materials_tools` | Materiais e instrumentos preferidos |
| 3 | `grp_affection_general` | Afeto, Preliminares e Geral |
| 4 | `grp_sexual_acts` (novo) | Atos sexuais |
| 5 | `grp_attraction_fantasy` (novo) | Atração física e fantasia |
| 6 | `grp_bondage_restraint` | Bondage e Contenção |
| 7 | `grp_roleplay_scenes` (novo) | Cenas de roleplay |
| 8 | `grp_domination_power` | Dominação, Submissão e Poder (D/s) |
| 9 | `grp_body_fluids` (novo) | Fluidos corporais |
| 10 | `grp_group_exhibition` (novo) | Grupo, exibição e voyeurismo |
| 11 | `grp_impact_play` | Impact Play |
| 12 | `grp_breath_edge` | Práticas de Borda e Alto Risco (RACK) |
| 13 | `grp_sensation_pain` | Sensação e Dor Consensual |
| 14 | `grp_roleplay_gear` | Vestimenta, Fetiche e Brinquedos |

Os `order` dos grupos neste documento são os da Mínima (1–9) e os provisórios dos grupos novos (10–14); na Completa vale a tabela acima.
## Legenda

| Coluna | Valores |
|---|---|
| `t` (`ChecklistQuestionType`) | `0` SingleChoice · `1` MultipleChoice · `2` RestrictedText · `3` ScaleMatrix |
| `v` | arquivo de catálogo: `0` = em `checklist-v1.json` (Mínima) e também em `checklist-v1-complete.json` · `1` = só em `checklist-v1-complete.json` (Completa). A pergunta não tem campo de versão |
| `L` | lote da Completa: `1` Etapa 3 · `2` Etapa 5 · `—` atual |
| `flags` | `other·N` = `allowOtherOption: true`, `maxLength: N` · `max·N` = `maxLength` do texto · `perfil` = `profileEligible: true` · ⚠️ = redação de segurança ([regras](../PERGUNTAS_FALTANTES.md#13-redação-de-segurança-dos-15-itens-com-alerta)) |
| `ord` | `order` dentro do grupo; novas continuam depois das atuais |
| `fontes` | IDs em [RASTREABILIDADE_FONTES.md](./RASTREABILIDADE_FONTES.md); `—` = própria do produto |

**Onde cada texto entra:** `i18n/questions/{lang}.json` → `items.<id>.label` / `items.<id>.tooltip` e `options.<opt_id>` · `i18n/questions/groups/{lang}.json` → `groups.<grp>.title` / `.description` · schema → `schemas/checklist-v1.json` (+ cópia no backend). Atuais mantêm UID e textos; novas recebem UID por `npm.cmd run catalog:uids`. Valores das novas para `other`/`perfil` seguem o padrão das atuais (RC-64: no perfil só as novas de escolha única ou texto; múltipla escolha e escala ficam fora).

## Sumário

| ord | grupo | `rolePairId` | `defaultDualRole` | atuais | novas | total |
|---|---|---|---|---|---|---|
| 1 | `grp_safety_health` | 0 | false | 4 | 4 | 8 |
| 2 | `grp_preferred_materials_tools` | 0 | false | 2 | 0 | 2 |
| 3 | `grp_affection_general` | 1 | true | 7 | 7 | 14 |
| 4 | `grp_bondage_restraint` | 1 | true | 8 | 10 | 18 |
| 5 | `grp_impact_play` | 1 | true | 6 | 7 | 13 |
| 6 | `grp_sensation_pain` | 1 | true | 7 | 12 | 19 |
| 7 | `grp_domination_power` | 2 | true | 7 | 16 | 23 |
| 8 | `grp_roleplay_gear` | 3 | true | 6 | 15 | 21 |
| 9 | `grp_breath_edge` | 1 | true | 4 | 9 | 13 |
| 10 | `grp_sexual_acts` (novo) | 1 | true | 0 | 15 | 15 |
| 11 | `grp_group_exhibition` (novo) | 0 | false | 0 | 8 | 8 |
| 12 | `grp_roleplay_scenes` (novo) | 2 | true | 0 | 14 | 14 |
| 13 | `grp_body_fluids` (novo) | 1 | true | 0 | 9 | 9 |
| 14 | `grp_attraction_fantasy` (novo) | 0 | false | 0 | 9 | 9 |
| | **total** | | | **51** | **135** | **186** |

---

## 1. `grp_safety_health`

`order: 1` · `rolePairId: 0` · `defaultDualRole: false`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Segurança, Saúde e Aftercare | Safety, Health & Aftercare | Seguridad, Salud y Aftercare |
| description | Acordos prévios essenciais de comunicação, safewords, cuidados pós-cena, alergias médicas e gatilhos emocionais. | Essential upfront agreements covering safewords, post-scene care, medical allergies, and emotional triggers. | Acuerdos previos esenciales de comunicación, safewords, cuidados posteriores a la escena, alergias médicas y detonantes emocionales. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_safeword_system` | 0 | 0 | — | other·120 perfil | **Sistema de Safeword (Palavra de Segurança)**<br>Escolha o mecanismo principal combinado para desacelerar, pausar ou encerrar imediatamente uma cena. | **Safeword System**<br>Select the primary pre-agreed mechanism to slow down, pause, or immediately stop a scene. | **Sistema de Safeword (Palabra de Seguridad)**<br>Elige el mecanismo principal acordado para reducir el ritmo, pausar o detener inmediatamente una escena. | — |
| 2 | `item_aftercare_preferences` | 1 | 0 | — | other·120 perfil | **Preferências de Aftercare (Pós-cena)**<br>Cuidados físicos e emocionais desejados logo após o encerramento da cena para regulação e acolhimento. | **Aftercare Preferences**<br>Physical and emotional care desired immediately after a scene ends to support grounding and recovery. | **Preferencias de Aftercare (Post-escena)**<br>Cuidados físicos y emocionales deseados justo después de cerrar la escena para contención y regulación. | KS-01.07 |
| 3 | `item_medical_allergies` | 2 | 0 | — | max·300 perfil | **Restrições médicas, alergias e condições físicas**<br>Informe alergias (ex.: látex, níquel, parafina), asma, lesões articulares, histórico circulatório ou medicações relevantes. | **Medical restrictions, allergies & physical conditions**<br>Note allergies (e.g., latex, nickel, paraffin), asthma, joint injuries, circulatory conditions, or relevant medications. | **Restricciones médicas, alergias y condiciones físicas**<br>Indica alergias (ej.: látex, níquel, parafina), asma, lesiones articulares, antecedentes circulatorios o medicación relevante. | — |
| 4 | `item_psychological_triggers` | 2 | 0 | — | max·300 perfil | **Gatilhos psicológicos e limites emocionais**<br>Temas, palavras, contextos ou memórias sensoriais que devem ser estritamente evitados para preservar o bem-estar emocional. | **Psychological triggers & emotional boundaries**<br>Topics, words, scenarios, or sensory cues that must be strictly avoided to protect emotional well-being. | **Detonantes psicológicos y límites emocionales**<br>Temas, palabras, contextos o recuerdos sensoriales que deben evitarse estrictamente para cuidar el bienestar emocional. | — |
| 5 | `item_safer_sex_barriers` | 0 | 1 | 1 | perfil | **Proteção e saúde sexual**<br>Como você quer lidar com preservativo, barreiras e testes de ISTs (infecções sexualmente transmissíveis). | **Safer sex and sexual health**<br>How you want to handle condoms, barriers and testing for STIs (sexually transmitted infections). | **Protección y salud sexual**<br>Cómo quieres manejar el preservativo, las barreras y las pruebas de ITS (infecciones de transmisión sexual). | KS-05.03 |
| 6 | `item_photos_videos` | 3 | 1 | 1 | — | **Fotos e vídeos durante a cena**<br>Registrar a cena exige acordo sobre quem guarda, onde e se pode mostrar o rosto. | **Photos and videos during the scene**<br>Recording requires agreement on who keeps it, where, and whether faces can be shown. | **Fotos y vídeos durante la escena**<br>Grabar requiere acordar quién lo guarda, dónde y si se puede mostrar la cara. | KLBR-C-08.44, KLBR-S-08.15 |
| 7 | `item_visible_marks` | 3 | 1 | 1 | — | **Marcas visíveis no corpo**<br>Hematomas, chupões ou vergões que podem aparecer no dia seguinte, inclusive em lugares visíveis. | **Visible marks on the body**<br>Bruises, hickeys or welts that may show the next day, including in visible places. | **Marcas visibles en el cuerpo**<br>Moretones, chupetones o verdugones que pueden verse al día siguiente, también en zonas visibles. | KLBR-C-05.07, KLBR-S-05.05, KS-16.03, KS-16.23–24 |
| 8 | `item_real_names` | 3 | 1 | 2 | — | **Uso de nomes reais durante a cena**<br>Chamar a pessoa pelo nome real em vez de apelido ou nome de cena. | **Using real names during the scene**<br>Calling each other by real names instead of nicknames or scene names. | **Usar nombres reales en la escena**<br>Llamarse por el nombre real en lugar de apodos o nombres de escena. | KS-01.06 |

**Opções `item_safeword_system`**

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_sw_traffic_light` | Semáforo (Verde = continuar / Amarelo = desacelerar / Vermelho = parar) | Traffic Light (Green = keep going / Yellow = slow down / Red = stop) | Semáforo (Verde = continuar / Amarillo = bajar el ritmo / Rojo = parar) |
| 2 | `opt_sw_custom_word` | Palavra ou frase específica personalizada | Specific custom safeword or phrase | Palabra o frase específica personalizada |
| 3 | `opt_sw_nonverbal` | Sinal não-verbal (ex.: bater duas vezes / soltar objeto) | Non-verbal signal (e.g., double tap / object drop) | Señal no verbal (ej.: dar dos golpecitos / soltar objeto) |
| 4 | `opt_sw_checkins` | Check-ins verbais periódicos combinados | Scheduled verbal check-ins | Chequeos verbales periódicos acordados |

**Opções `item_aftercare_preferences`**

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_ac_cuddling` | Carinho, abraços e contato pele a pele | Cuddling, holding & skin-to-skin contact | Cariño, abrazos y contacto piel con piel |
| 2 | `opt_ac_hydration_snacks` | Água, hidratação e lanche leve | Water, hydration & light snacks | Agua, hidratación y snack ligero |
| 3 | `opt_ac_blanket_warmth` | Cobertor e aquecimento corporal | Blanket & physical warmth | Manta y abrigo corporal |
| 4 | `opt_ac_quiet_space` | Tempo em silêncio e espaço para descomprimir | Quiet time & decompression space | Tiempo en silencio y espacio para descomprimir |
| 5 | `opt_ac_verbal_reassurance` | Conversa acolhedora e reafirmação emocional | Supportive talk & emotional reassurance | Charla afectuosa y reafirmación emocional |
| 6 | `opt_ac_wound_skin_care` | Cuidados com a pele, limpeza e primeiros socorros | Skin care, cleansing & first aid | Cuidados de la piel, limpieza y primeros auxilios |
| 7 | `opt_ac_sleepover` | Dormir junto / passar a noite | Sleeping over / spending the night | Dormir juntos / pasar la noche |

🔀 Etapa 2 — conferir se as opções cobrem: KS-01.07

**Opções `item_safer_sex_barriers`** (novas)

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_ssb_always_barriers` | Sempre com preservativo ou barreira | Always with condoms or barriers | Siempre con preservativo o barrera |
| 2 | `opt_ssb_fluid_bonded` | Sem barreira só com parceria fixa e testagem em dia | No barriers only with a steady partner and up-to-date testing | Sin barrera solo con pareja estable y pruebas al día |
| 3 | `opt_ssb_test_before` | Quero ver teste recente antes | I want to see a recent test first | Quiero ver una prueba reciente antes |
| 4 | `opt_ssb_talk_first` | Prefiro conversar caso a caso | I'd rather discuss case by case | Prefiero hablarlo en cada caso |

---

## 2. `grp_preferred_materials_tools`

`order: 2` · `rolePairId: 0` · `defaultDualRole: false`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Materiais e instrumentos preferidos | Preferred materials and tools | Materiales e instrumentos preferidos |
| description | Preferências de materiais para bondage e de instrumentos de impacto, sem escala de dar e receber. | Preferences for bondage materials and impact instruments, without a give and receive scale. | Preferencias de materiales para bondage e instrumentos de impacto, sin escala de dar y recibir. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_bondage_materials` | 1 | 0 | — | other·120 perfil | **Materiais preferidos para bondage**<br>Selecione os materiais com os quais você se sente confortável em termos de textura, segurança e higiene. | **Preferred bondage materials**<br>Select materials you feel comfortable with regarding skin texture, safety, and hygiene. | **Materiales preferidos para bondage**<br>Selecciona los materiales con los que te sientes a gusto en textura, seguridad e higiene. | KLBR-C-09.01–05, KLBR-S-09.01–03 |
| 2 | `item_impact_tools` | 1 | 0 | — | other·120 perfil | **Instrumentos de impacto preferidos**<br>Indique quais equipamentos ou superfícies são mais adequados ao seu conforto físico e sensorial. | **Preferred impact tools**<br>Indicate which implements or surfaces best fit your physical and sensory comfort. | **Instrumentos de impacto preferidos**<br>Indica qué implementos o superficies se adaptan mejor a tu comodidad física y sensorial. | KLBR-C-10.02–10, KLBR-S-10.02–03, KS-16.12 |

**Opções `item_bondage_materials`**

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_mat_cotton_rope` | Corda de algodão (macia) | Cotton rope (soft) | Cuerda de algodón (suave) |
| 2 | `opt_mat_jute_hemp` | Corda de juta ou cânhamo | Jute or hemp rope | Cuerda de yute o cáñamo |
| 3 | `opt_mat_leather` | Couro (algemas e tiras) | Leather cuffs & straps | Cuero (esposas y correas) |
| 4 | `opt_mat_neoprene_padded` | Neoprene ou nylon acolchoado | Neoprene or padded nylon | Neopreno o nailon acolchado |
| 5 | `opt_mat_silicone` | Silicone | Silicone | Silicona |
| 6 | `opt_mat_metal` | Metal / aço inoxidável | Metal / stainless steel | Metal / acero inoxidable |
| 7 | `opt_mat_bondage_tape` | Fita de bondage sem adesivo na pele | Self-adhering bondage tape (skin-safe) | Cinta de bondage sin adhesivo en la piel |
| 8 | `opt_mat_nylon_rope` | Corda de nylon | Nylon rope | Cuerda de nailon |
| 9 | `opt_mat_chains` | Correntes | Chains | Cadenas |
| 10 | `opt_mat_padlocks` | Cadeados | Padlocks | Candados |

🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-09.01–05, KLBR-C-09.15, KLBR-S-09.02

**Opções `item_impact_tools`**

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_tool_open_hand` | Mão aberta | Open hand | Mano abierta |
| 2 | `opt_tool_leather_paddle` | Paddle (palmatória) de couro ou madeira | Leather or wooden paddle | Paddle (paleta) de cuero o madera |
| 3 | `opt_tool_suede_flogger` | Flogger de camurça ou couro macio | Suede or soft leather flogger | Flogger de gamuza o cuero suave |
| 4 | `opt_tool_riding_crop` | Crop / chibata curta | Riding crop | Crop / fusta corta |
| 5 | `opt_tool_rattan_cane` | Vara de rattan (cane) | Rattan cane | Vara de ratán (cane) |
| 6 | `opt_tool_belt_strap` | Cinto ou tira de couro | Leather belt or strap | Cinturón o correa de cuero |
| 7 | `opt_tool_single_tail_whip` | Chicote de uma cauda (single tail) | Single-tail whip | Látigo de una cola (single tail) |
| 8 | `opt_tool_nine_tails` | Chicote de nove caudas | Nine-tail whip (cat-o'-nine-tails) | Látigo de nueve colas |
| 9 | `opt_tool_dragon_tail` | Cauda de dragão | Dragon-tail whip | Cola de dragón |
| 10 | `opt_tool_club` | Clava (club) | Club | Garrote (club) |

🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-10.04, KLBR-C-10.07–10

---

## 3. `grp_affection_general`

`order: 3` · `rolePairId: 1` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Afeto, Preliminares e Geral | Affection, Foreplay & General | Afecto, Preliminares y General |
| description | Práticas de conexão afetiva, intimidade sensorial, provocação e controle de ritmo durante a interação. | Physical affection, sensory intimacy, teasing, and pacing preferences during an encounter. | Prácticas de conexión afectiva, intimidad sensorial, provocación y control del ritmo durante la interacción. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_cuddling_affection` | 3 | 0 | — | — | **Carinho, abraços e afeto físico**<br>Toque afetuoso, abraços, conchinha e proximidade corporal antes, durante ou depois da interação. | **Cuddling & physical affection**<br>Affectionate touch, hugging, spooning, and physical closeness before, during, or after the scene. | **Cariño, abrazos y afecto físico**<br>Contacto afectuoso, abrazos, cucharita y cercanía corporal antes, durante o después de la interacción. | GOC-04.01, KLBR-C-03.17, KLBR-S-03.09, KS-01.01–02, KS-01.05 |
| 2 | `item_oral_stimulation` | 3 | 0 | — | — | **Estimulação oral**<br>Prática de sexo oral consensual como parte das preliminares ou da cena principal. | **Oral stimulation**<br>Consensual oral sex as part of foreplay or the main intimate interaction. | **Estimulación oral**<br>Práctica de sexo oral consensual como parte de los preliminares o de la escena principal. | GOC-04.03, GOC-04.07, KLBR-C-03.03, KLBR-S-03.03, KS-04.02, KS-04.06 |
| 3 | `item_sensory_massage` | 3 | 0 | — | — | **Massagem sensorial**<br>Uso intencional de toque lento, pressão variável, óleos ou texturas para aquecimento e consciência corporal. | **Sensory massage**<br>Intentional slow touch, varied pressure, oils, or textures for warm-up and body awareness. | **Masaje sensorial**<br>Uso intencional de tacto lento, presión variable, aceites o texturas para calentar y despertar la conciencia corporal. | KLBR-C-03.16, KLBR-S-03.08 |
| 4 | `item_teasing_anticipation` | 3 | 0 | — | — | **Teasing e provocação**<br>Construção gradual de desejo e expectativa por meio de toques leves, pausas e provocação verbal ou física. | **Teasing & anticipation**<br>Gradually building desire and suspense through light touch, pauses, and verbal or physical teasing. | **Teasing y provocación**<br>Construcción gradual del deseo y la expectativa mediante caricias suaves, pausas y provocación verbal o física. | GOC-04.10, KLBR-C-03.15, KLBR-S-03.07, KS-04.09 |
| 5 | `item_edging` | 3 | 0 | — | — | **Edging (Controle pré-clímax)**<br>Levar a pessoa repetidamente próximo ao orgasmo e interromper o estímulo para intensificar ou prolongar a resposta. | **Edging (Orgasm delay)**<br>Bringing a partner repeatedly close to climax and pausing stimulation to heighten or prolong the response. | **Edging (Control pre-clímax)**<br>Llevar a la persona repetidamente cerca del orgasmo e interrumpir el estímulo para intensificar o prolongar la respuesta. | GOC-04.09, KS-04.08 |
| 6 | `item_pace_control` | 3 | 0 | — | — | **Controle de ritmo e intensidade**<br>Direcionamento explícito da velocidade, respiração e progressão de intensidade ao longo do encontro. | **Pace & intensity control**<br>Explicitly guiding rhythm, breathing, and intensity progression throughout the encounter. | **Control de ritmo e intensidad**<br>Dirección explícita de la velocidad, la respiración y la progresión de intensidad durante el encuentro. | — |
| 7 | `item_dirty_talk` | 3 | 0 | — | — | **Dirty talk / Conversa erótica**<br>Comunicação verbal explícita, comandos eróticos ou narração consensual durante a interação. | **Dirty talk / Erotic communication**<br>Explicit verbal expression, consensual commands, or erotic narration during play. | **Dirty talk / Charla erótica**<br>Comunicación verbal explícita, órdenes eróticas o narración consensual durante la interacción. | KLBR-C-06.17 |
| 8 | `item_kissing` | 3 | 1 | 1 | — | **Beijo na boca**<br>Beijos nos lábios, com ou sem língua. | **Kissing on the mouth**<br>Kissing on the lips, with or without tongue. | **Besos en la boca**<br>Besos en los labios, con o sin lengua. | KLBR-C-03.09–10, KS-01.04 |
| 9 | `item_body_kissing_licking` | 3 | 1 | 1 | — | **Beijos e lambidas pelo corpo**<br>Beijar e lamber pescoço, orelhas, barriga, coxas e outras partes. | **Kissing and licking the body**<br>Kissing and licking the neck, ears, belly, thighs and other areas. | **Besos y lamidas por el cuerpo**<br>Besar y lamer cuello, orejas, vientre, muslos y otras zonas. | KLBR-C-03.11, KLBR-S-03.05, KS-01.03 |
| 10 | `item_stripping` | 3 | 1 | 1 | — | **Striptease e dança erótica**<br>Tirar a roupa devagar ou dançar para provocar, despir quem está com você ou assistir a uma dança sensual. | **Striptease and erotic dance**<br>Slowly undressing or dancing to tease, undressing your partner, or watching a sensual dance. | **Striptease y baile erótico**<br>Quitarse la ropa despacio o bailar para provocar, desvestir a quien está contigo o ver un baile sensual. | KLBR-C-08.54, KLBR-S-08.19, KS-04.10 |
| 11 | `item_mutual_masturbation` | 3 | 1 | 1 | — | **Masturbação mútua**<br>Cada pessoa se masturba ao mesmo tempo, vendo a outra. | **Mutual masturbation**<br>Each person masturbates at the same time, watching the other. | **Masturbación mutua**<br>Cada persona se masturba al mismo tiempo, mirando a la otra. | KS-04.11 |
| 12 | `item_clothed_sex` | 3 | 1 | 2 | — | **Sexo de roupa**<br>Transar total ou parcialmente vestido(a). | **Clothed sex**<br>Having sex fully or partly dressed. | **Sexo con ropa**<br>Tener sexo total o parcialmente vestidos. | GOC-02.01, KS-02.01 |
| 13 | `item_practical_sex_ed` | 3 | 1 | 2 | — | **Ensinar e aprender na prática**<br>Mostrar ou aprender, com calma, o que dá prazer ao corpo de cada um. | **Hands-on sex education**<br>Calmly showing or learning what feels good for each body. | **Enseñar y aprender en la práctica**<br>Mostrar o aprender, con calma, lo que da placer a cada cuerpo. | KS-11.18 |
| 14 | `item_tantric` | 3 | 1 | 2 | — | **Massagem tântrica genital (yoni / lingam)**<br>Toque lento e prolongado na genitália, com foco na respiração e na sensação, sem pressa pelo orgasmo. | **Tantric genital massage (yoni / lingam)**<br>Slow, prolonged genital touch focused on breath and sensation, with no rush to orgasm. | **Masaje tántrico genital (yoni / lingam)**<br>Contacto lento y prolongado en los genitales, centrado en la respiración y la sensación, sin prisa por el orgasmo. | KS-05.04 |

---

## 4. `grp_bondage_restraint`

`order: 4` · `rolePairId: 1` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Bondage e Contenção | Bondage & Restraint | Bondage y Contención |
| description | Técnicas, acessórios e materiais de imobilização física, privação sensorial ou restrição de movimento. | Techniques, equipment, and preferred materials for physical restraint, confinement, or sensory deprivation. | Técnicas, accesorios y materiales de inmovilización física, privación sensorial o restricción de movimiento. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_cuffs_light` | 3 | 0 | — | — | **Algemas e contenção leve**<br>Prender punhos ou tornozelos com algemas acolchoadas, de couro, de metal, de polegar ou de dedão do pé. Cuide da circulação e do conforto. | **Cuffs & light restraint**<br>Restraining wrists or ankles with padded, leather, metal, thumb, or toe cuffs. Protect circulation and comfort. | **Esposas y contención suave**<br>Sujetar muñecas o tobillos con esposas acolchadas, de cuero, de metal, de pulgar o de dedo del pie. Cuida la circulación y la comodidad. | GOC-06.05, KLBR-C-04.06–07, KLBR-C-09.08–12, KLBR-S-09.05, KS-08.06 |
| 2 | `item_rope_shibari` | 3 | 0 | — | — | **Bondage com cordas (Shibari / Kinbaku)**<br>Amarração artística ou funcional com cordas, respeitando pontos anatômicos seguros para evitar compressão nervosa. | **Rope bondage (Shibari / Kinbaku)**<br>Functional or artistic rope tying with attention to anatomical safety and nerve compression avoidance. | **Bondage con cuerdas (Shibari / Kinbaku)**<br>Atadura artística o funcional con cuerdas, respetando zonas anatómicas seguras para evitar compresión nerviosa. | KLBR-C-04.08–09, KLBR-C-08.53, KLBR-S-04.03–04, KLBR-S-08.18, KS-08.04 |
| 3 | `item_blindfold` | 3 | 0 | — | — | **Venda nos olhos**<br>Bloqueio temporário da visão para intensificar os demais sentidos e o elemento de surpresa consensual. | **Blindfold**<br>Temporarily blocking sight to heighten other senses and consensual anticipation. | **Antifaz o venda en los ojos**<br>Bloqueo temporal de la vista para intensificar los demás sentidos y el factor de sorpresa consensual. | KLBR-C-04.18, KLBR-C-09.16, KLBR-S-04.08, KLBR-S-09.06, KS-08.11 |
| 4 | `item_gag` | 3 | 0 | — | — | **Mordaça (Gag)**<br>Acessório que limita a fala, como bola, pano, fita, barra, anel, inflável ou focinheira. Cheque a respiração o tempo todo e combine um sinal de parada sem palavras. | **Gag**<br>Item that limits speech, such as a ball, cloth, tape, bar, ring, inflatable, or muzzle. Check breathing constantly and agree on a non-verbal stop signal. | **Mordaza (Gag)**<br>Accesorio que limita el habla, como bola, tela, cinta, barra, anillo, inflable o bozal. Revisa la respiración todo el tiempo y acuerda una señal de parada sin palabras. | GOC-06.01, KLBR-C-04.17, KLBR-C-04.20, KLBR-C-09.35–38, KLBR-C-09.40–41, KLBR-C-09.43, KLBR-S-04.07, KLBR-S-04.10, KLBR-S-09.13, KS-08.01 |
| 5 | `item_collar_leash` | 3 | 0 | — | — | **Coleira e guia**<br>Uso simbólico ou funcional de coleira e guia; nunca aplique tração que comprima a traqueia ou o pescoço. | **Collar & leash**<br>Symbolic or functional use of a collar and leash; never pull in ways that compress the trachea or neck. | **Collar y correa**<br>Uso simbólico o funcional de collar y correa; nunca apliques tracción que comprima la tráquea o el cuello. | GOC-06.02–03, KLBR-C-06.16, KLBR-C-09.06–07, KLBR-S-09.04, KS-08.02–03 |
| 6 | `item_suspension_bondage` | 3 | 0 | — | — | **Suspensão (Bondage suspenso)**<br>Elevação parcial ou total do corpo com cordas e pontos de ancoragem; exige conhecimento técnico avançado e monitoramento constante. | **Suspension bondage**<br>Partial or full body suspension using rope and load-rated rig points; requires advanced training and active monitoring. | **Suspensión (Bondage suspendido)**<br>Elevación parcial o total del cuerpo con cuerdas y puntos de anclaje; exige conocimiento técnico avanzado y supervisión constante. | KLBR-C-04.10–12, KS-06.04 |
| 7 | `item_sensory_deprivation` | 3 | 0 | — | — | **Privação sensorial**<br>Reduzir um ou mais sentidos (visão, audição, fala, olfato ou tato), com venda, abafadores de som ou isolamento do tato. | **Sensory deprivation**<br>Reducing one or more senses (sight, hearing, speech, smell, or touch) with a blindfold, ear protection, or touch isolation. | **Privación sensorial**<br>Reducir uno o más sentidos (vista, oído, habla, olfato o tacto) con venda, protección auditiva o aislamiento del tacto. | KLBR-C-04.19, KLBR-C-04.21–22, KLBR-C-09.19, KLBR-S-04.09, KLBR-S-04.11–12, KLBR-S-09.08, KS-08.12 |
| 8 | `item_cage_confinement` | 3 | 0 | — | — | **Gaiola ou confinamento**<br>Permanência consensual em gaiola ou espaço restrito sob supervisão contínua e possibilidade de saída imediata. | **Cage or confinement**<br>Consensual time inside a cage or enclosed space with continuous supervision and immediate release capability. | **Jaula o confinamiento**<br>Permanencia consensual en jaula o espacio reducido bajo supervisión continua y con salida inmediata disponible. | KLBR-C-04.15, KLBR-C-09.34 |
| 9 | `item_full_body_bondage` | 3 | 1 | 1 | — | **Bondage do corpo inteiro**<br>Imobilização intensa, com braços, pernas e tronco presos ao mesmo tempo. Combine um sinal de parada e não deixe a pessoa sozinha. | **Full-body bondage**<br>Heavy restraint with arms, legs and torso tied at the same time. Agree on a stop signal and never leave the person alone. | **Bondage de cuerpo entero**<br>Inmovilización intensa, con brazos, piernas y torso sujetos a la vez. Acuerda una señal para parar y no dejes sola a la persona. | GOC-06.06, KLBR-C-04.01, KLBR-S-04.01 |
| 10 | `item_chastity` | 3 | 1 | 1 | — | **Castidade**<br>Dispositivo ou regra que impede de tocar os próprios genitais ou de ter orgasmo sem permissão. Combinem antes como e quando soltar. | **Chastity**<br>A device or rule that prevents touching your own genitals or having an orgasm without permission. Agree beforehand how and when to release. | **Castidad**<br>Dispositivo o norma que impide tocarse los genitales o tener un orgasmo sin permiso. Acuerda con tu pareja cómo y cuándo soltar. | GOC-06.04, KLBR-C-04.13, KLBR-C-04.23, KLBR-C-09.23, KLBR-S-04.05, KLBR-S-09.10, KS-08.09 |
| 11 | `item_mummification_encasement` | 3 | 1 | 1 | — | **Mumificação / envolvimento total**<br>Envolver o corpo em filme, fita ou saco. Nunca cubra nariz e boca, não deixe a pessoa sozinha e tenha uma tesoura de segurança à mão. | **Mummification / encasement**<br>Wrapping the body in film, tape or a sack. Never cover the nose and mouth, never leave the person alone, and keep safety shears at hand. | **Momificación / envoltura total**<br>Envolver el cuerpo en film, cinta o saco. Nunca cubras nariz ni boca, no dejes sola a la persona y ten tijeras de seguridad a mano. | GOC-06.07, KLBR-C-04.14, KLBR-C-09.21–22, KLBR-C-09.25–27, KS-08.10 |
| 12 | `item_bondage_duration` | 0 | 1 | 2 | perfil | **Tempo máximo de contenção**<br>Por quanto tempo você aceita ficar ou deixar alguém contido(a) numa mesma cena. | **Maximum time in restraint**<br>How long you accept being restrained, or restraining someone, in one scene. | **Tiempo máximo de inmovilización**<br>Cuánto tiempo aceptas estar o mantener a alguien inmovilizado(a) en una misma escena. | KLBR-C-04.03–05 |
| 13 | `item_stress_positions` | 3 | 1 | 2 | — | **Posições desconfortáveis**<br>Manter uma posição cansativa ou dolorosa por um tempo combinado. | **Stress positions**<br>Holding a tiring or painful position for an agreed time. | **Posiciones incómodas**<br>Mantener una posición cansada o dolorosa durante un tiempo acordado. | KLBR-C-04.16, KLBR-S-04.06 |
| 14 | `item_mental_bondage` | 3 | 1 | 2 | — | **Bondage mental**<br>Ficar parado(a) só por ordem, sem nada que prenda o corpo. | **Mental bondage**<br>Staying still by command alone, with nothing physically holding you. | **Bondage mental**<br>Quedarse quieto(a) solo por orden, sin nada que sujete el cuerpo. | KLBR-C-04.02, KLBR-S-04.02 |
| 15 | `item_frames_spreaders` | 3 | 1 | 2 | — | **Cruz, tronco e barras afastadoras**<br>Estruturas que prendem o corpo em pé ou mantêm braços e pernas afastados. | **Crosses, stocks and spreader bars**<br>Frames that hold the body upright or keep arms and legs apart. | **Cruz, cepo y barras separadoras**<br>Estructuras que sujetan el cuerpo de pie o mantienen brazos y piernas separados. | KLBR-C-09.14–15, KS-08.07–08 |
| 16 | `item_arm_restraints` | 3 | 1 | 2 | — | **Luvas de restrição, armbinder e camisa de força**<br>Peças que prendem mãos e braços juntos ou fechados. | **Mitts, armbinders and straitjackets**<br>Gear that keeps hands and arms bound together or closed. | **Manoplas, armbinder y camisa de fuerza**<br>Piezas que sujetan manos y brazos juntos o cerrados. | KLBR-C-09.28–29, KLBR-C-09.33, KS-08.05 |
| 17 | `item_hoods_masks` | 3 | 1 | 2 | — | **Capuzes e máscaras**<br>Capuzes, máscaras e máscaras de gás pelo visual e pela sensação da peça. Respiração livre sempre garantida. Isolar os sentidos fica em privação sensorial. | **Hoods and masks**<br>Hoods, masks and gas masks for how they look and feel. Free breathing must always be ensured. Shutting off the senses is under sensory deprivation. | **Capuchas y máscaras**<br>Capuchas, máscaras y máscaras de gas por su aspecto y su sensación. La respiración libre siempre garantizada. Aislar los sentidos está en privación sensorial. | KLBR-C-09.17–18, KLBR-C-09.20, KLBR-S-09.07, KLBR-S-09.09 |
| 18 | `item_nose_hooks` | 3 | 1 | 2 | — | **Ganchos e guias de nariz**<br>Gancho ou guia preso ao nariz para controle e humilhação leve. | **Nose hooks and leads**<br>A hook or lead attached to the nose for control and mild humiliation. | **Ganchos y correas de nariz**<br>Gancho o correa sujeto a la nariz para control y humillación leve. | KLBR-C-09.44–45 |

**Opções `item_cuffs_light`**


🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-09.08–12

**Opções `item_gag`**


🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-09.35–38, KLBR-C-09.40–41, KLBR-C-09.43

**Opções `item_sensory_deprivation`**


🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-04.18–22, KLBR-C-09.19

**Opções `item_bondage_duration`** (novas)

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_bd_up_to_1h` | Até 1 hora | Up to 1 hour | Hasta 1 hora |
| 2 | `opt_bd_1h_3h` | De 1 a 3 horas | 1 to 3 hours | De 1 a 3 horas |
| 3 | `opt_bd_3h_12h` | De 3 a 12 horas (com pausas) | 3 to 12 hours (with breaks) | De 3 a 12 horas (con pausas) |

🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-04.03–05

---

## 5. `grp_impact_play`

`order: 5` · `rolePairId: 1` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Impact Play | Impact Play | Impact Play |
| description | Estímulos de impacto físico consensual aplicados com as mãos ou instrumentos específicos. | Consensual physical impact activities delivered by hand or with specialized impact tools. | Estímulos de impacto físico consensual aplicados con las manos o instrumentos específicos. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_spanking_manual` | 3 | 0 | — | — | **Spanking manual (Mãos)**<br>Palmadas com a mão aberta em áreas seguras como glúteos e parte posterior das coxas. | **Manual spanking (Open hand)**<br>Open-hand spanking focused on padded, anatomically safe areas such as buttocks and upper thighs. | **Spanking manual (Manos)**<br>Azotes con la mano abierta en zonas seguras como glúteos y parte posterior de los muslos. | GOC-16.08, KLBR-C-05.01, KLBR-S-05.01, KS-16.08 |
| 2 | `item_paddle` | 3 | 0 | — | — | **Paddle / Palmatória**<br>Impacto plano e distribuído com palmatória de couro, madeira ou silicone em zonas musculares seguras. | **Paddle**<br>Broad, flat impact using a leather, wood, or silicone paddle on safe muscular zones. | **Paddle / Paleta**<br>Impacto plano y distribuido con paleta de cuero, madera o silicona en zonas musculares seguras. | KLBR-C-10.03, KS-16.13 |
| 3 | `item_flogger` | 3 | 0 | — | — | **Flogger (Chicote de tiras)**<br>Instrumento de múltiplas tiras flexíveis que produz desde sensação suave de aquecimento até impacto intenso. | **Flogger**<br>Implement with many flexible strips, from a soft, warming feel to intense impact. | **Flogger (Látigo de tiras)**<br>Instrumento de múltiples tiras flexibles que genera desde una sensación suave de calor hasta un impacto intenso. | GOC-16.06, KLBR-C-10.06, KS-16.10 |
| 4 | `item_cane` | 3 | 0 | — | — | **Cane (Vara)**<br>Instrumento fino e rígido que gera impacto linear agudo (ardência intensa), exigindo alta precisão de mira. | **Cane**<br>Thin, rigid implement delivering sharp, stinging linear impact that requires precise aim. | **Cane (Vara)**<br>Instrumento fino y rígido que produce impacto lineal agudo (ardor intenso), exigiendo gran precisión. | GOC-16.05, KLBR-C-10.02, KLBR-S-10.02, KS-16.09 |
| 5 | `item_crop` | 3 | 0 | — | — | **Crop (Chibata curta)**<br>Haste flexível com ponta de couro usada para estalos pontuais, som e estímulo visual ou tátil. | **Riding crop**<br>Flexible shaft with a leather popper used for targeted stings, sound, and visual or tactile play. | **Crop (Fusta corta)**<br>Vara flexible con punta de cuero usada para chasquidos puntuales, sonido y estímulo visual o táctil. | KLBR-C-10.05 |
| 6 | `item_face_slapping` | 3 | 0 | — | — | **Tapa no rosto**<br>Impacto facial leve a moderado; exige alinhamento prévio rigoroso para evitar regiões sensíveis como ouvidos, nariz, olhos e mandíbula. | **Face slapping**<br>Light to moderate facial impact; requires strict prior alignment to avoid ears, nose, eyes, and jaw joints. | **Bofetada en el rostro**<br>Impacto facial suave a moderado; exige acuerdo previo estricto para evitar zonas sensibles como oídos, nariz, ojos y mandíbula. | KLBR-C-05.02, KLBR-S-05.02, KS-16.07 |
| 7 | `item_whip` | 3 | 1 | 1 | — | **Chicote**<br>Chicote de uma cauda, de nove caudas ou cauda de dragão, mais intenso que o flogger. Exige prática: pode cortar a pele e só deve acertar áreas seguras. | **Whip**<br>Single-tail, nine-tail (cat-o'-nine-tails) or dragon-tail whip, more intense than a flogger. Takes practice: it can cut skin and should only strike safe areas. | **Látigo**<br>Látigo de una cola, de nueve colas o de cola de dragón, más intenso que el flogger. Requiere práctica: puede cortar la piel y solo debe golpear zonas seguras. | KLBR-C-10.07–09, KLBR-S-10.03, KS-16.12 |
| 8 | `item_body_slapping` | 3 | 1 | 1 | — | **Tapas no corpo**<br>Tapas com a mão aberta em seios, costas ou barriga. Nádegas e coxas ficam no spanking. | **Body slapping**<br>Open-hand slaps on breasts, back or belly. Buttocks and thighs are under spanking. | **Cachetadas en el cuerpo**<br>Golpes con la mano abierta en pechos, espalda o vientre. Nalgas y muslos están en spanking. | KS-16.06 |
| 9 | `item_genital_slapping` | 3 | 1 | 2 | — | **Tapas na genitália**<br>Tapas leves ou moderados na vulva, no pênis ou nos testículos. | **Genital slapping**<br>Light or moderate slaps on the vulva, penis or testicles. | **Cachetadas en los genitales**<br>Golpes leves o moderados en la vulva, el pene o los testículos. | GOC-16.09, KS-16.14 |
| 10 | `item_punching_beating` | 3 | 1 | 2 | — | **Socos e surras**<br>Impacto forte com punho ou objeto pesado. Evite cabeça, coluna, rins e articulações. | **Punching and beatings**<br>Hard impact with fists or heavy objects. Avoid head, spine, kidneys and joints. | **Puñetazos y palizas**<br>Impacto fuerte con el puño u objetos pesados. Evita cabeza, columna, riñones y articulaciones. | GOC-16.07, KLBR-C-05.06, KLBR-C-10.10, KS-16.11 |
| 11 | `item_bastinado` | 3 | 1 | 2 | — | **Bastinado**<br>Golpes na sola dos pés com a mão ou um instrumento. | **Bastinado**<br>Strikes to the soles of the feet with the hand or an implement. | **Bastinado**<br>Golpes en las plantas de los pies con la mano o un instrumento. | KLBR-C-05.18 |
| 12 | `item_trampling` | 3 | 1 | 2 | — | **Pisoteio**<br>Pisar no corpo da outra pessoa, descalço(a) ou calçado(a), controlando o peso. | **Trampling**<br>Stepping on your partner's body, barefoot or in shoes, controlling the weight. | **Pisoteo**<br>Pisar el cuerpo de la otra persona, descalzo(a) o calzado(a), controlando el peso. | KLBR-C-05.16, KLBR-S-05.08 |
| 13 | `item_wrestling` | 3 | 1 | 2 | — | **Luta livre consensual**<br>Disputa física combinada para dominar a outra pessoa. | **Consensual wrestling**<br>Agreed physical struggle to overpower your partner. | **Lucha consensuada**<br>Forcejeo físico acordado para dominar a la otra persona. | KLBR-C-05.29 |

---

## 6. `grp_sensation_pain`

`order: 6` · `rolePairId: 1` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Sensação e Dor Consensual | Sensation & Pain Play | Sensación y Dolor Consensual |
| description | Jogos térmicos, pressão, estímulos cutâneos e práticas de sensação intensa ou dor erótica. | Thermal play, pressure, skin sensation, and consensual intense sensation or pain exploration. | Juegos térmicos, presión, estímulos cutáneos y prácticas de sensación intensa o dolor erótico. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_hot_wax` | 3 | 0 | — | — | **Cera quente**<br>Gotejamento de velas específicas de baixa temperatura (parafina/soja cosmética), testando distância e sensibilidade térmica. | **Hot wax**<br>Dripping low-temperature body-safe candles (cosmetic paraffin or soy), carefully controlling pour distance and heat. | **Cera caliente**<br>Goteo de velas específicas de baja temperatura (parafina/soja cosmética), probando distancia y sensibilidad térmica. | GOC-16.11, KLBR-C-05.27, KLBR-S-05.11, KS-16.17 |
| 2 | `item_ice_play` | 3 | 0 | — | — | **Gelo e contraste térmico**<br>Aplicação de cubos de gelo ou acessórios resfriados sobre a pele, isoladamente ou alternando com calor. | **Ice & temperature play**<br>Applying ice cubes or chilled implements to the skin, alone or alternated with warmth. | **Hielo y contraste térmico**<br>Aplicación de cubos de hielo o accesorios fríos sobre la piel, solos o alternados con calor. | KLBR-C-05.26, KLBR-S-05.10 |
| 3 | `item_nipple_clamps` | 3 | 0 | — | — | **Grampos de mamilo (nipple clamps)**<br>Pressão gradual nos mamilos, com grampos ajustáveis, em trevo ou com pesos. Solte de tempos em tempos para manter a circulação. | **Nipple clamps**<br>Gradual pressure on the nipples using adjustable clamps, clover clamps, or weights. Release them from time to time to keep blood flowing. | **Pinzas para pezones (nipple clamps)**<br>Presión gradual en los pezones con pinzas ajustables, de trébol o con pesas. Suéltalas de vez en cuando para mantener la circulación. | GOC-16.03, KLBR-C-05.04, KLBR-C-10.13–15, KLBR-S-05.04, KLBR-S-10.05, KS-16.04 |
| 4 | `item_scratching` | 3 | 0 | — | — | **Arranhões**<br>Marcas superficiais na pele com unhas ou acessórios pontiagudos sem furar a pele. | **Scratching**<br>Superficial skin scratching with nails or textured tools without breaking the skin. | **Arañazos**<br>Marcas superficiales en la piel con uñas o accesorios sin perforar la piel. | GOC-16.12, KLBR-C-05.08, KS-16.18 |
| 5 | `item_biting` | 3 | 0 | — | — | **Mordidas**<br>Pressão dental consensual em áreas acordadas previamente, controlando força e possíveis marcas visíveis. | **Biting**<br>Consensual biting on agreed body areas while managing pressure and visible marks. | **Mordiscos**<br>Presión dental consensual en zonas acordadas previamente, controlando la fuerza y posibles marcas visibles. | GOC-16.13, KLBR-C-05.03, KLBR-S-05.03, KS-16.19 |
| 6 | `item_electro_stimulation` | 3 | 0 | — | — | **Eletroestimulação (E-stim)**<br>Uso de equipamentos próprios para estímulo elétrico erótico abaixo da linha da cintura; contraindicado com marcapasso ou cardiopatias. | **Electro-stimulation (E-stim)**<br>Purpose-built erotic electro-play devices used strictly below the waist; unsafe with pacemakers or cardiac conditions. | **Electroestimulación (E-stim)**<br>Uso de equipos diseñados para estímulo eléctrico erótico por debajo de la cintura; contraindicado con marcapasos o cardiopatías. | GOC-14.06, KLBR-C-05.25, KLBR-C-10.11–12, KLBR-S-05.09, KLBR-S-10.04, KS-15.06 |
| 7 | `item_play_piercing` | 3 | 0 | — | — | **Agulhas / Play piercing**<br>Perfuração temporária com agulhas estéreis descartáveis; exige limpeza rigorosa, descarte seguro das agulhas e treinamento específico. | **Needles / Play piercing**<br>Temporary piercing using sterile single-use needles; requires strict sterile technique, safe needle disposal, and specialized skill. | **Agujas / Play piercing**<br>Perforación temporal con agujas estériles desechables; exige limpieza estricta, descarte seguro de las agujas y formación específica. | KLBR-C-05.21–22 |
| 8 | `item_tickling` | 3 | 1 | 1 | — | **Cócegas**<br>Fazer cócegas, com ou sem a pessoa contida. Combine um sinal para parar, mesmo que ela esteja rindo. | **Tickling**<br>Tickling, with or without the person restrained. Agree on a stop signal, even if they are laughing. | **Cosquillas**<br>Hacer cosquillas, con o sin la persona inmovilizada. Acuerda una señal para parar, aunque se esté riendo. | GOC-14.04, KLBR-C-05.28, KLBR-S-05.12, KS-15.04 |
| 9 | `item_sensation_play` | 3 | 1 | 1 | — | **Jogo sensorial**<br>Penas, tecidos, roda de Wartenberg (roda com pontinhas) e outros estímulos na pele, sem dor intensa. | **Sensation play**<br>Feathers, fabrics, Wartenberg wheels (small pin wheels) and other skin sensations, without intense pain. | **Juego sensorial**<br>Plumas, telas, rueda de Wartenberg (rueda con puntitas) y otros estímulos en la piel, sin dolor intenso. | GOC-14.05, KLBR-C-10.30, KLBR-C-10.33, KS-15.05 |
| 10 | `item_pinching_clothespins` | 3 | 1 | 1 | — | **Beliscões e prendedores de roupa**<br>Beliscar ou prender a pele com prendedores de roupa, longe dos mamilos. Solte aos poucos: a dor pode aumentar ao soltar. | **Pinching and clothespins**<br>Pinching or clamping skin with clothespins, away from the nipples. Release gradually: it can hurt more on release. | **Pellizcos y pinzas de ropa**<br>Pellizcar o sujetar la piel con pinzas de ropa, lejos de los pezones. Suéltalas poco a poco: puede doler más al soltar. | GOC-16.04, KLBR-C-05.10, KLBR-C-10.01, KLBR-S-10.01, KS-16.05 |
| 11 | `item_hair_pulling` | 3 | 1 | 1 | — | **Puxões de cabelo**<br>Puxar o cabelo pela raiz, perto do couro cabeludo, sem tranco no pescoço. | **Hair pulling**<br>Pulling hair from the roots, close to the scalp, without jerking the neck. | **Tirones de pelo**<br>Tirar del pelo desde la raíz, cerca del cuero cabelludo, sin tirones al cuello. | KLBR-C-05.09, KLBR-S-05.06 |
| 12 | `item_gagging` | 3 | 1 | 1 | — | **Reflexo de engasgo (gag reflex)**<br>Provocar o reflexo de engasgo de propósito, com dedos, objeto ou durante o sexo oral. Combine um sinal para parar. | **Gag reflex play**<br>Deliberately triggering the gag reflex with fingers, an object or during oral sex. Agree on a stop signal. | **Reflejo nauseoso (arcadas)**<br>Provocar a propósito el reflejo nauseoso con los dedos, un objeto o durante el sexo oral. Acuerda una señal para parar. | KLBR-C-05.42–43, KLBR-S-05.15 |
| 13 | `item_genital_torture` | 3 | 1 | 2 | — | **Tortura genital**<br>Dor na genitália com pinças, pesos ou pressão (inclui CBT). | **Genital torture**<br>Pain to the genitals with clamps, weights or pressure (includes CBT). | **Tortura genital**<br>Dolor en los genitales con pinzas, pesos o presión (incluye CBT). | GOC-16.10, KLBR-C-05.05, KLBR-C-10.16–19, KS-16.15 |
| 14 | `item_breast_torture` | 3 | 1 | 2 | — | **Tortura nos seios**<br>Apertos e amarrações nos seios. Grampos de mamilo e tapas têm pergunta própria. | **Breast torture**<br>Squeezing and binding the breasts. Nipple clamps and slapping have their own questions. | **Tortura de pechos**<br>Apretones y ataduras en los pechos. Las pinzas de pezón y las cachetadas tienen su propia pregunta. | KS-16.16 |
| 15 | `item_cupping` | 3 | 1 | 2 | — | **Ventosas / sucção**<br>Copos de sucção na pele ou nos mamilos, que deixam marcas arroxeadas. | **Cupping / suction**<br>Suction cups on the skin or nipples, which leave purple marks. | **Ventosas / succión**<br>Ventosas en la piel o los pezones, que dejan marcas moradas. | KLBR-C-05.20 |
| 16 | `item_abrasion` | 3 | 1 | 2 | — | **Abrasão**<br>Atrito na pele com material áspero, sem chegar a ferir. | **Abrasion**<br>Rubbing the skin with rough material, without breaking it. | **Abrasión**<br>Fricción en la piel con material áspero, sin llegar a herir. | KLBR-C-05.19 |
| 17 | `item_knife_play` | 3 | 1 | 2 | — | **Facas e garras sem corte**<br>Passar lâmina ou garras na pele pela sensação e pelo medo, sem cortar. | **Knife and claw play (no cutting)**<br>Running a blade or claws over the skin for sensation and fear, without cutting. | **Cuchillos y garras sin corte**<br>Pasar una hoja o garras por la piel por la sensación y el miedo, sin cortar. | KLBR-C-05.23, KLBR-C-10.35–36 |
| 18 | `item_stretching` | 3 | 1 | 2 | — | **Dilatação**<br>Dilatar vagina ou ânus aos poucos, com espéculo, ganchos ou brinquedos progressivos. | **Stretching**<br>Gradually stretching the vagina or anus with speculums, hooks or graduated toys. | **Dilatación**<br>Dilatar vagina o ano poco a poco, con espéculo, ganchos o juguetes progresivos. | KLBR-C-05.32–33, KLBR-C-10.20–21, KLBR-C-10.28 |
| 19 | `item_enemas` | 3 | 1 | 2 | — | **Enemas**<br>Introduzir líquido no reto. Só água morna e volume pequeno. | **Enemas**<br>Introducing liquid into the rectum. Only lukewarm water and small amounts. | **Enemas**<br>Introducir líquido en el recto. Solo agua tibia y poca cantidad. | KLBR-C-05.40 |

**Opções `item_nipple_clamps`**


🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-10.13–15

---

## 7. `grp_domination_power`

`order: 7` · `rolePairId: 2` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Dominação, Submissão e Poder (D/s) | Domination, Submission & Power Exchange | Dominación, Sumisión y Poder (D/s) |
| description | Dinâmicas de troca de poder consensual, protocolos, disciplina, controle e papéis D/s. | Consensual power dynamics, protocols, discipline, control, and D/s role agreements. | Dinámicas de intercambio de poder consensual, protocolos, disciplina, control y roles D/s. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_ds_dynamic` | 3 | 0 | — | — | **Dinâmica D/s (Cena ou 24/7)**<br>Troca consensual de autoridade e submissão delimitada ao momento da cena ou estendida a acordos contínuos. | **D/s dynamic (Scene or 24/7)**<br>Consensual authority exchange limited to scene time or structured as ongoing lifestyle agreements. | **Dinámica D/s (Escena o 24/7)**<br>Intercambio consensual de autoridad y sumisión delimitado a la escena o extendido a acuerdos continuos. | GOC-08.01, GOC-08.11, KS-10.01 |
| 2 | `item_domestic_servitude` | 3 | 0 | — | — | **Serviço doméstico**<br>Cuidar, organizar ou atender o(a) parceiro(a), como lustrar botas, servir bebidas ou dirigir, em um clima de brincadeira ou de regras combinadas. | **Domestic servitude**<br>Caring for, tidying up for, or serving a partner, such as polishing boots, serving drinks, or driving, in a playful or agreed-rules setting. | **Servicio doméstico**<br>Cuidar, ordenar o atender a la pareja, como lustrar botas, servir bebidas o conducir, en un clima lúdico o de reglas acordadas. | GOC-08.02, KLBR-C-06.02, KLBR-C-06.20, KLBR-C-06.37, KLBR-C-07.11, KLBR-S-06.03, KS-10.02 |
| 3 | `item_pet_play` | 3 | 0 | — | — | **Pet play**<br>Roleplay em que um participante assume características e postura de animal de estimação sob cuidado ou comando do(a) tutor(a). | **Pet play**<br>Roleplay in which one participant adopts pet-like mannerisms under the care or guidance of a handler. | **Pet play**<br>Roleplay en el que una persona adopta rasgos y postura de mascota bajo el cuidado o guía de quien cuida. | GOC-08.04, KLBR-C-07.17–19, KLBR-C-09.32, KLBR-C-10.26, KS-11.06–07 |
| 4 | `item_consensual_discipline` | 3 | 0 | — | — | **Disciplina e punição consensual**<br>Regras, tarefas e correções combinadas (como um sermão), dentro de limites claros. | **Consensual discipline & punishment**<br>Pre-agreed rules, tasks, and corrections (such as a lecture) within clear limits. | **Disciplina y castigo consensual**<br>Reglas, tareas y correcciones acordadas (como un sermón), dentro de límites claros. | GOC-08.06, KLBR-C-06.03, KLBR-C-06.18, KLBR-C-07.14, KLBR-S-06.01, KS-10.05 |
| 5 | `item_orgasm_control` | 3 | 0 | — | — | **Controle e negação de orgasmo**<br>Permissão, adiamento ou restrição temporária do clímax mediante regras previamente acordadas. | **Orgasm control & denial**<br>Granting, delaying, or restricting climax according to mutually agreed scene or dynamic rules. | **Control y negación del orgasmo**<br>Permiso, aplazamiento o restricción temporal del clímax mediante reglas previamente acordadas. | GOC-08.09–10, KLBR-C-06.23, KLBR-S-06.11, KS-10.08–09 |
| 6 | `item_verbal_humiliation` | 3 | 0 | — | — | **Humilhação verbal consensual**<br>Uso combinado de provocações ou termos depreciativos exclusivamente em cena, evitando gatilhos pessoais declarados. | **Consensual verbal humiliation**<br>Pre-agreed teasing or degrading language strictly confined to scene play, steering clear of listed personal triggers. | **Humillación verbal consensual**<br>Uso acordado de provocaciones o términos degradantes exclusivamente en escena, evitando detonantes personales declarados. | GOC-13.02–03, KLBR-C-05.30–31, KLBR-C-05.34, KLBR-S-05.13–14, KS-11.02 |
| 7 | `item_body_worship` | 3 | 0 | — | — | **Adoração corporal**<br>Devoção e atenção dirigidas a partes do corpo (como genitais, nádegas ou torso), com beijos e toques. | **Body worship**<br>Devotion and attention given to body parts (such as genitals, buttocks, or torso), with kisses and touch. | **Adoración corporal**<br>Devoción y atención dirigidas a partes del cuerpo (como genitales, glúteos o torso), con besos y caricias. | GOC-14.01–02, KLBR-C-06.25–26, KLBR-S-06.13–14, KS-15.01–02 |
| 8 | `item_begging` | 3 | 1 | 1 | — | **Implorar**<br>Pedir com insistência por toque, orgasmo ou permissão. | **Begging**<br>Pleading for touch, orgasm or permission. | **Suplicar**<br>Pedir con insistencia contacto, un orgasmo o permiso. | GOC-08.07, KLBR-C-06.01, KLBR-S-06.02, KS-10.06 |
| 9 | `item_protocols_rules` | 3 | 1 | 1 | — | **Protocolos e regras**<br>Posturas, formas de falar, olhar e regras de comportamento que a pessoa dominante define, de acordo com o que vocês combinaram. | **Protocols and rules**<br>Postures, ways of speaking, eye contact and behavior rules that the dominant sets, as agreed between you. | **Protocolos y reglas**<br>Posturas, formas de hablar, mirada y reglas de conducta que define la persona dominante, según lo acordado. | KLBR-C-06.04–07, KLBR-S-06.04–05 |
| 10 | `item_forced_orgasm` | 3 | 1 | 1 | — | **Orgasmos forçados**<br>Provocar vários orgasmos seguidos, até além do que a pessoa pediria, só dentro do que foi combinado. Pare se ela usar a safeword. | **Forced orgasms**<br>Bringing on repeated orgasms beyond what the person would ask for, only within agreed limits. Stop if the person uses the safeword. | **Orgasmos forzados**<br>Provocar orgasmos seguidos más allá de lo que la persona pediría, solo dentro de lo acordado. Para si la persona usa la safeword. | GOC-08.08, KLBR-C-06.11–12, KLBR-S-06.06–07, KS-10.07 |
| 11 | `item_clothing_control` | 3 | 1 | 1 | — | **Controle de roupas e nudez**<br>A pessoa dominante escolhe o que a outra veste ou quando fica nua. | **Clothing and nudity control**<br>The dominant chooses what the other wears or when they are naked. | **Control de ropa y desnudez**<br>La persona dominante elige qué viste la otra o cuándo está desnuda. | KLBR-C-06.13–14, KLBR-S-06.08–09 |
| 12 | `item_brat_resistance` | 3 | 1 | 1 | — | **Resistência / brat**<br>A pessoa submissa desafia e provoca de propósito, num jogo combinado, para ser "domada" (brat é quem faz essa provocação). | **Resistance / bratting**<br>The submissive defies and teases on purpose, as an agreed game, in order to be "tamed". | **Resistencia / brat**<br>La persona sumisa desafía y provoca a propósito, en un juego acordado, para ser "domada". | KLBR-C-06.24, KLBR-S-06.12 |
| 13 | `item_symbolic_accessory` | 3 | 1 | 2 | — | **Acessório simbólico de posse**<br>Coleira discreta, pulseira ou anel usado no dia a dia como sinal da dinâmica. | **Symbolic ownership accessory**<br>A discreet collar, bracelet or ring worn daily as a sign of the dynamic. | **Accesorio simbólico de pertenencia**<br>Collar discreto, pulsera o anillo usado a diario como señal de la dinámica. | KLBR-C-06.35, KLBR-S-06.16 |
| 14 | `item_lifestyle_control` | 3 | 1 | 2 | ⚠️ | **Controle de rotina**<br>Regras sobre comida, sono, exercício ou uso do banheiro. O controle nunca pode pôr a saúde em risco. | **Lifestyle control**<br>Rules about food, sleep, exercise or bathroom use. Control must never put health at risk. | **Control de la rutina**<br>Reglas sobre comida, sueño, ejercicio o uso del baño. El control nunca puede poner en riesgo la salud. | KLBR-C-06.08, KLBR-C-06.10, KLBR-C-06.15, KLBR-C-06.29, KLBR-C-06.36 |
| 15 | `item_crawling` | 3 | 1 | 2 | — | **Rastejar / andar de quatro**<br>Deslocar-se de joelhos ou de quatro por ordem. Use joelheiras ou piso macio. | **Crawling**<br>Moving on knees or all fours on command. Use knee pads or soft flooring. | **Gatear**<br>Desplazarse de rodillas o a cuatro patas por orden. Usa rodilleras o suelo blando. | KLBR-C-06.09 |
| 16 | `item_human_furniture` | 3 | 1 | 2 | — | **Móvel ou objeto de arte humano**<br>Servir de mesa, apoio de pés ou peça decorativa, imóvel. | **Human furniture or art**<br>Serving as a table, footrest or decorative piece, holding still. | **Mueble u obra de arte humana**<br>Servir de mesa, reposapiés o pieza decorativa, sin moverse. | KLBR-C-06.30–31, KS-11.08 |
| 17 | `item_journaling` | 3 | 1 | 2 | — | **Diário de submissão**<br>Escrever um diário ou relatório para a pessoa dominante. | **Submission journal**<br>Keeping a journal or reports for the dominant. | **Diario de sumisión**<br>Escribir un diario o informes para la persona dominante. | KLBR-C-06.28 |
| 18 | `item_hypnosis` | 3 | 1 | 2 | — | **Hipnose erótica**<br>Indução hipnótica ou de transe com gatilhos combinados antes. | **Erotic hypnosis**<br>Hypnotic or trance induction with triggers agreed in advance. | **Hipnosis erótica**<br>Inducción hipnótica o de trance con disparadores acordados antes. | KLBR-C-06.19, KS-11.15 |
| 19 | `item_competition` | 3 | 1 | 2 | — | **Competições entre submissos(as)**<br>Disputas entre pessoas submissas, ou com a dominante, com prêmio ou castigo. | **Submissive competitions**<br>Contests between submissives, or with the dominant, with a reward or penalty. | **Competiciones entre sumisos(as)**<br>Retos entre personas sumisas, o con la dominante, con premio o castigo. | KLBR-C-06.27 |
| 20 | `item_slave_training` | 3 | 1 | 2 | — | **Mestre(a) e escravo(a) (M/s)**<br>Dinâmica Mestre(a)/escravo(a) entre adultos, com treino de obediência. Regras do dia a dia ficam em protocolos. | **Master/slave (M/s)**<br>A Master/slave dynamic between adults, with obedience training. Day-to-day rules are under protocols. | **Amo(a) y esclavo(a) (M/s)**<br>Dinámica Amo(a)/esclavo(a) entre adultos, con entrenamiento de obediencia. Las reglas del día a día están en protocolos. | GOC-08.03, KS-10.03, KS-11.10 |
| 21 | `item_public_discreet_play` | 3 | 1 | 2 | ⚠️ | **Jogo discreto em público**<br>Ordens ou brinquedos discretos em lugar público. Ninguém de fora percebe ou participa, e não há exposição sexual a terceiros. | **Discreet public play**<br>Discreet commands or toys in a public place. No outsider notices or takes part, and there is no sexual exposure to others. | **Juego discreto en público**<br>Órdenes o juguetes discretos en un lugar público. Nadie ajeno lo nota ni participa, y no hay exposición sexual a terceros. | KLBR-C-06.21–22, KLBR-S-06.10, KS-11.17, KS-12.07 |
| 22 | `item_forced_bisexuality` | 3 | 1 | 2 | ⚠️ | **Bissexualidade combinada**<br>Por ordem combinada antes, interagir com alguém do mesmo gênero. Fora da cena, a orientação de ninguém é imposta. | **Agreed bisexual play**<br>By prior agreement, being ordered to play with someone of the same gender. Outside the scene, no one's orientation is imposed. | **Bisexualidad acordada**<br>Por orden acordada antes, interactuar con alguien del mismo género. Fuera de la escena, no se impone la orientación de nadie. | KLBR-C-06.34, KLBR-S-06.15 |
| 23 | `item_caregiver_little` | 3 | 1 | 2 | ⚠️ | **Dinâmica cuidador(a)/little (DD/lg)**<br>Dinâmica de cuidado e acolhimento entre adultos, sem qualquer referência a menores de idade. | **Caregiver/little dynamic (DD/lg)**<br>A nurturing, caring dynamic between adults, with no reference whatsoever to minors. | **Dinámica cuidador(a)/little (DD/lg)**<br>Dinámica de cuidado y protección entre adultos, sin ninguna referencia a menores de edad. | GOC-08.05, KS-10.04 |

---

## 8. `grp_roleplay_gear`

`order: 8` · `rolePairId: 3` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Vestimenta, Fetiche e Brinquedos | Gear, Fetishwear & Toys | Vestimenta, Fetiche y Juguetes |
| description | Preferências visuais, materiais fetiche, caracterização em roleplay e uso de acessórios íntimos. | Clothing aesthetics, fetish materials, costume roleplay, and intimate toys or accessories. | Preferencias visuales, materiales fetiche, caracterización en roleplay y uso de accesorios íntimos. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_gear_leather` | 3 | 0 | — | — | **Couro (Leather)**<br>Uso de peças, arreios (harnesses), jaquetas ou acessórios em couro como elemento estético ou sensorial. | **Leather gear**<br>Wearing leather garments, harnesses, jackets, or accessories for aesthetic or sensory play. | **Cuero (Leather)**<br>Uso de prendas, arneses (harnesses), chaquetas o accesorios de cuero como elemento estético o sensorial. | GOC-02.05, KLBR-C-08.19, KLBR-C-09.01, KLBR-C-09.24, KLBR-S-08.03, KLBR-S-09.01, KLBR-S-09.11, KS-02.05 |
| 2 | `item_gear_latex` | 3 | 0 | — | — | **Látex e borracha**<br>Vestuário ajustado em látex ou PVC; verifique sempre eventual alergia ao látex antes do uso. | **Latex & rubber**<br>Form-fitting latex or PVC wear; always verify potential latex allergies beforehand. | **Látex y goma**<br>Vestuario ceñido de látex o PVC; verifica siempre posibles alergias al látex antes de usarlo. | GOC-02.06, KLBR-C-08.20–22, KS-02.06 |
| 3 | `item_gear_lingerie_stockings` | 3 | 0 | — | — | **Lingerie, meias e saltos**<br>Uso de peças íntimas estilizadas, meias até a coxa (7/8), cintas-liga ou calçados específicos na composição visual. | **Lingerie, stockings & heels**<br>Incorporating stylized lingerie, thigh-high stockings, garters, or heels into visual presentation. | **Lencería, medias y tacones**<br>Uso de prendas íntimas estilizadas, medias hasta el muslo, ligueros o calzado específico en la composición visual. | GOC-02.02–04, KLBR-C-08.23, KLBR-C-09.13, KLBR-S-08.04, KS-02.02–04 |
| 4 | `item_gear_uniforms_costumes` | 3 | 0 | — | — | **Uniformes e fantasias**<br>Caracterização temática ou uso de uniformes para ambientação de roleplay consensual. | **Uniforms & costumes**<br>Themed attire or uniforms used to establish consensual roleplay atmosphere. | **Uniformes y disfraces**<br>Caracterización temática o uso de uniformes para ambientación de roleplay consensual. | GOC-02.07, KLBR-C-07.21, KLBR-C-08.31, KLBR-S-07.01, KS-02.07–08 |
| 5 | `item_gear_cross_dressing` | 3 | 0 | — | — | **Cross-dressing (troca de roupa)**<br>Uso de vestimentas associadas a outra expressão de gênero durante a intimidade ou encenação. | **Cross-dressing**<br>Wearing clothing associated with another gender expression during intimate play or roleplay. | **Cross-dressing (travestismo)**<br>Uso de prendas asociadas a otra expresión de género durante la intimidad o escenificación. | GOC-02.08, KLBR-C-08.35, KLBR-S-08.11, KS-02.09 |
| 6 | `item_gear_toys_vibrators` | 3 | 0 | — | — | **Brinquedos e vibradores**<br>Vibradores (como a varinha massageadora ou os de inserir), sugadores, anéis penianos, dildos (brinquedos em formato de pênis) e outros estimuladores, de materiais seguros e bem higienizados. | **Toys & vibrators**<br>Vibrators (such as wand massagers or insertable ones), suction toys, penis rings, dildos, and other stimulators made of body-safe, well-cleaned materials. | **Juguetes y vibradores**<br>Vibradores (como el masajeador de varita o los de inserción), succionadores, anillos para el pene, dildos y otros estimuladores de materiales seguros e higienizados. | GOC-07.01–03, KLBR-C-03.13, KLBR-C-09.39, KLBR-C-09.42, KLBR-C-10.22–24, KLBR-S-03.06, KLBR-S-10.06, KS-09.01–04 |
| 7 | `item_foot_fetish` | 3 | 1 | 1 | — | **Pés (podolatria)**<br>Admirar, massagear, beijar ou adorar pés. | **Feet (foot fetish)**<br>Admiring, massaging, kissing or worshipping feet. | **Pies (podolatría)**<br>Admirar, masajear, besar o adorar pies. | GOC-14.03, KLBR-C-08.27, KLBR-S-08.05, KS-15.03 |
| 8 | `item_shoes_boots_gloves` | 3 | 1 | 2 | — | **Sapatos, botas e luvas**<br>Atração por calçados e luvas, vestidos ou como objeto de adoração. | **Shoes, boots and gloves**<br>Attraction to footwear and gloves, worn or as objects of worship. | **Zapatos, botas y guantes**<br>Atracción por el calzado y los guantes, puestos o como objeto de adoración. | KLBR-C-08.24–26 |
| 9 | `item_corsets` | 3 | 1 | 2 | — | **Espartilhos**<br>Usar ou ver espartilhos, inclusive para afinar a cintura. | **Corsets**<br>Wearing or seeing corsets, including for waist training. | **Corsés**<br>Usar o ver corsés, también para afinar la cintura. | KLBR-C-08.33, KLBR-S-08.10 |
| 10 | `item_formal_clothing` | 3 | 1 | 2 | — | **Roupa social / formal**<br>Terno, vestido de gala e roupas formais na cena. | **Formal clothing**<br>Suits, evening dresses and formal wear in the scene. | **Ropa formal**<br>Traje, vestido de gala y ropa formal en la escena. | KS-02.10 |
| 11 | `item_zentai` | 3 | 1 | 2 | — | **Zentai**<br>Macacão de tecido elástico que cobre o corpo inteiro, inclusive o rosto. | **Zentai**<br>Stretch-fabric suit covering the whole body, including the face. | **Zentai**<br>Mono de tela elástica que cubre todo el cuerpo, incluida la cara. | KLBR-C-08.60 |
| 12 | `item_fur` | 3 | 1 | 2 | — | **Pelagem / peles**<br>Toque e visual de pelúcia ou peles (preferir sintéticas). | **Fur**<br>The touch and look of plush or fur (synthetic preferred). | **Pelaje / pieles**<br>Tacto y estética de peluche o pieles (preferir sintéticas). | KLBR-C-08.40 |
| 13 | `item_feminization` | 3 | 1 | 2 | — | **Feminização**<br>Ser tratado(a) no feminino na cena: nome, maquiagem, postura. Vestir a roupa sozinho fica no cross-dressing. | **Feminization**<br>Being treated as feminine in the scene: name, makeup, posture. Just wearing the clothes is under cross-dressing. | **Feminización**<br>Ser tratado(a) en femenino en la escena: nombre, maquillaje, postura. Solo vestir la ropa está en cross-dressing. | GOC-15.06, KLBR-C-08.36, KLBR-S-08.12 |
| 14 | `item_hands_fetish` | 3 | 1 | 2 | — | **Mãos**<br>Atração por mãos: ver, tocar, beijar ou adorar. | **Hands**<br>Attraction to hands: seeing, touching, kissing or worshipping them. | **Manos**<br>Atracción por las manos: ver, tocar, besar o adorar. | KLBR-C-08.28, KLBR-S-08.06 |
| 15 | `item_oral_fixation` | 3 | 1 | 2 | — | **Fixação oral**<br>Ter a boca ocupada: chupar, morder ou segurar algo com a boca. | **Oral fixation**<br>Keeping the mouth busy: sucking, biting or holding something in it. | **Fijación oral**<br>Tener la boca ocupada: chupar, morder o sostener algo con la boca. | KLBR-C-08.29, KLBR-S-08.07 |
| 16 | `item_shaving` | 3 | 1 | 2 | — | **Barbear / depilar a outra pessoa**<br>Raspar barba ou pelos de alguém como ritual de cuidado ou controle. | **Shaving your partner**<br>Shaving someone's beard or body hair as a ritual of care or control. | **Afeitar / depilar a la otra persona**<br>Rasurar la barba o el vello de alguien como ritual de cuidado o control. | KLBR-C-08.52 |
| 17 | `item_food_play` | 3 | 1 | 2 | — | **Brincadeiras com comida**<br>Usar comida no corpo, servir na boca ou comer de forma sensual. | **Food play**<br>Using food on the body, feeding each other or eating sensually. | **Juegos con comida**<br>Usar comida en el cuerpo, dar de comer o comer de forma sensual. | KLBR-C-08.42 |
| 18 | `item_mirrors_bells` | 3 | 1 | 2 | — | **Espelhos e sinos na cena**<br>Ver-se no espelho durante a cena ou usar sinos que denunciam o movimento. | **Mirrors and bells in the scene**<br>Watching yourself in a mirror or wearing bells that give away movement. | **Espejos y campanillas en la escena**<br>Verse en el espejo durante la escena o llevar campanillas que delatan el movimiento. | KLBR-C-10.31, KLBR-C-10.37 |
| 19 | `item_smoking` | 3 | 1 | 2 | ⚠️ | **Fumar (fetiche)**<br>Atração por ver alguém fumar. Sem incentivo ao fumo e respeitando quem não fuma. | **Smoking fetish**<br>Attraction to watching someone smoke. No encouragement to smoke; respect non-smokers. | **Fumar (fetiche)**<br>Atracción por ver fumar a alguien. Sin incentivar el tabaco y respetando a quien no fuma. | KLBR-C-08.30, KLBR-S-08.08 |
| 20 | `item_prop_weapons` | 3 | 1 | 2 | ⚠️ | **Armas cenográficas**<br>Réplicas ou armas descarregadas usadas como cenário. Nunca arma real carregada. | **Prop weapons**<br>Replicas or unloaded weapons used as props. Never a real loaded weapon. | **Armas de atrezo**<br>Réplicas o armas descargadas usadas como atrezo. Nunca un arma real cargada. | KLBR-C-10.34 |
| 21 | `item_diapers` | 3 | 1 | 2 | ⚠️ | **Fraldas (entre adultos)**<br>Uso de fraldas como fetiche entre adultos, sem qualquer referência a menores de idade. | **Diapers (between adults)**<br>Wearing diapers as a fetish between adults, with no reference whatsoever to minors. | **Pañales (entre adultos)**<br>Uso de pañales como fetiche entre adultos, sin ninguna referencia a menores de edad. | GOC-12.05, KLBR-C-08.61 |

**Opções `item_gear_toys_vibrators`**


🔀 Etapa 2 — conferir se as opções cobrem: KLBR-C-09.30, KLBR-C-10.22–23, KS-09.04

---

## 9. `grp_breath_edge`

`order: 9` · `rolePairId: 1` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Práticas de Borda e Alto Risco (RACK) | Edge Play & High-Risk Practices (RACK) | Prácticas Límite y de Alto Riesgo (RACK) |
| description | Atividades de risco elevado que exigem consentimento plenamente informado, pesquisa técnica e protocolos rigorosos de mitigação (RACK). | High-risk activities requiring fully informed consent, technical preparation, and strict risk mitigation (RACK). | Actividades de riesgo elevado que exigen consentimiento plenamente informado, investigación técnica y protocolos estrictos de mitigación (RACK). |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_breathplay_choking` | 3 | 0 | — | — | **Controle de respiração (Breathplay / Choking)**<br>ALERTA RACK (Alto Risco): Envolve risco real de hipóxia, lesão vascular, desmaio e parada cardiorrespiratória. Nunca pratique sem estudo aprofundado, sinal não-verbal ativo e consentimento explícito. | **Breathplay / Choking**<br>RACK WARNING (High Risk): Carries serious risks of hypoxia, vascular injury, fainting, and cardiac arrest. Never engage without deep safety education, an active non-verbal drop signal, and explicit informed consent. | **Control de respiración (Breathplay / Choking)**<br>ALERTA RACK (Alto Riesgo): Implica riesgo real de hipoxia, lesión vascular, desmayo y paro cardiorrespiratorio. Nunca lo practiques sin estudio profundo, señal no verbal activa y consentimiento explícito. | GOC-15.03, KLBR-C-05.11–13, KLBR-C-05.15, KLBR-S-05.07, KS-15.07 |
| 2 | `item_fear_play` | 3 | 0 | — | — | **Fear play**<br>ALERTA RACK (Alto Risco): Indução controlada de adrenalina e sobressalto. Pode desencadear crises de pânico ou dissociação; exige safewords inequívocos, checagens constantes e aftercare dedicado. | **Fear play**<br>RACK WARNING (High Risk): Controlled induction of adrenaline and startle responses. Can trigger panic or dissociation; requires unmistakable safewords, continuous check-ins, and dedicated aftercare. | **Fear play**<br>ALERTA RACK (Alto Riesgo): Inducción controlada de adrenalina y sobresalto. Puede desencadenar crisis de pánico o disociación; exige safewords inequívocos, chequeos constantes y aftercare dedicado. | KLBR-C-08.47 |
| 3 | `item_cnc_roleplay` | 3 | 0 | — | — | **CNC (Não-consentimento consensual)**<br>ALERTA RACK (Alto Risco): Encenação de não-consentimento baseada em consentimento prévio explícito e revogável a qualquer segundo. Requer roteiro claro, safeword de interrupção imediata e cuidados emocionais pós-cena. | **Consensual Non-Con (CNC)**<br>RACK WARNING (High Risk): Roleplay depicting non-consent built upon explicit, revocable prior agreement. Requires clear scripting, an unmistakable hard-stop safeword, and dedicated emotional aftercare. | **CNC (No-consentimiento consensual)**<br>ALERTA RACK (Alto Riesgo): Escenificación de no-consentimiento basada en consentimiento previo explícito y revocable en cualquier segundo. Requiere guion claro, safeword de detención inmediata y cuidado emocional posterior. | GOC-09.01, KLBR-C-07.16, KS-12.03 |
| 4 | `item_blood_cutting` | 3 | 0 | — | — | **Sangue e cutting (Bloodplay)**<br>ALERTA RACK (Alto Risco): Envolve risco de infecções, transmissão de patógenos sanguíneos, hemorragia e cicatrizes permanentes. Requer esterilização hospitalar, lâminas descartáveis e testagem prévia. | **Bloodplay & cutting**<br>RACK WARNING (High Risk): Carries risks of infection, bloodborne pathogen transmission, hemorrhage, and permanent scarring. Requires medical-grade sterilization, single-use blades, and prior STI/bloodborne testing. | **Sangre y cutting (Bloodplay)**<br>ALERTA RACK (Alto Riesgo): Conlleva riesgo de infecciones, transmisión de patógenos sanguíneos, hemorragia y cicatrices permanentes. Exige esterilización clínica, hojas desechables y pruebas previas. | GOC-12.01, GOC-16.14, KLBR-C-05.24, KLBR-C-08.64, KLBR-S-08.26, KS-14.01, KS-16.21 |
| 5 | `item_fire_play` | 3 | 1 | 2 | — | **Fire play / queimaduras**<br>ALERTA RACK (Alto Risco): chama rápida sobre a pele com álcool. Exige treino, extintor e toalha úmida. | **Fire play / burns**<br>RACK WARNING (High Risk): brief flame on the skin using alcohol. Requires training, an extinguisher and a damp towel. | **Fire play / quemaduras**<br>ALERTA RACK (Alto Riesgo): llama breve sobre la piel con alcohol. Requiere formación, extintor y toalla húmeda. | KLBR-C-05.17, KS-16.20 |
| 6 | `item_sounding` | 3 | 1 | 2 | — | **Sondagem uretral**<br>ALERTA RACK (Alto Risco): inserir sondas esterilizadas na uretra. Risco de infecção e lesão. | **Urethral sounding**<br>RACK WARNING (High Risk): inserting sterile sounds into the urethra. Risk of infection and injury. | **Sondaje uretral**<br>ALERTA RACK (Alto Riesgo): introducir sondas esterilizadas en la uretra. Riesgo de infección y lesión. | GOC-07.04, KLBR-C-05.41, KLBR-C-10.29, KS-16.22 |
| 7 | `item_water_play` | 3 | 1 | 2 | — | **Jogo com água**<br>ALERTA RACK (Alto Risco): afogamento simulado ou contenção sob água. Risco real de aspiração e morte. | **Water play**<br>RACK WARNING (High Risk): simulated drowning or restraint under water. Real risk of aspiration and death. | **Juego con agua**<br>ALERTA RACK (Alto Riesgo): ahogamiento simulado o inmovilización bajo el agua. Riesgo real de aspiración y muerte. | KLBR-C-05.14 |
| 8 | `item_permanent_marks` | 3 | 1 | 2 | — | **Marcas permanentes**<br>ALERTA RACK (Alto Risco): branding, escarificação ou tatuagem. Deixa cicatriz para sempre; só com profissional. | **Permanent marks**<br>RACK WARNING (High Risk): branding, scarification or tattooing. Leaves lifelong scars; professionals only. | **Marcas permanentes**<br>ALERTA RACK (Alto Riesgo): branding, escarificación o tatuaje. Deja cicatriz para siempre; solo con profesionales. | KLBR-C-05.35–36, KLBR-C-05.38–39 |
| 9 | `item_crying_catharsis` | 3 | 1 | 2 | — | **Choro e catarse**<br>Chegar ao choro durante a cena como alívio emocional. Combine o aftercare antes. | **Crying and catharsis**<br>Reaching tears during the scene as emotional release. Agree on aftercare beforehand. | **Llanto y catarsis**<br>Llegar al llanto durante la escena como liberación emocional. Acuerden el aftercare antes. | KLBR-C-08.48 |
| 10 | `item_abandonment` | 3 | 1 | 2 | — | **Abandono temporário**<br>Ficar sozinho(a) e contido(a) por alguns minutos. Nunca sem supervisão por perto. | **Temporary abandonment**<br>Being left alone and restrained for a few minutes. Never without supervision nearby. | **Abandono temporal**<br>Quedarse solo(a) e inmovilizado(a) unos minutos. Nunca sin supervisión cerca. | KLBR-C-08.49 |
| 11 | `item_sleep_play` | 3 | 1 | 2 | ⚠️ | **Sleep play**<br>ALERTA RACK (Alto Risco): iniciar o toque enquanto a pessoa dorme, só com acordo prévio explícito, que pode ser retirado a qualquer momento. | **Sleep play**<br>RACK WARNING (High Risk): starting touch while the person sleeps, only with explicit prior agreement that can be withdrawn at any time. | **Sleep play**<br>ALERTA RACK (Alto Riesgo): iniciar el contacto mientras la persona duerme, solo con acuerdo previo explícito que puede retirarse en cualquier momento. | GOC-09.05, KS-11.14 |
| 12 | `item_injections` | 3 | 1 | 2 | ⚠️ | **Injeções**<br>ALERTA RACK (Alto Risco): injeção de soro na pele. É procedimento de saúde: risco de infecção e embolia. | **Injections**<br>RACK WARNING (High Risk): injecting saline under the skin. A medical procedure with risk of infection and embolism. | **Inyecciones**<br>ALERTA RACK (Alto Riesgo): inyección de suero bajo la piel. Es un procedimiento sanitario: riesgo de infección y embolia. | KLBR-C-05.37 |
| 13 | `item_human_ashtray` | 3 | 1 | 2 | ⚠️ | **Servir de cinzeiro**<br>ALERTA RACK (Alto Risco): receber cinzas, com risco real de queimadura. Nunca encostar a brasa na pele. | **Human ashtray**<br>RACK WARNING (High Risk): receiving ash, with real risk of burns. Never touch the ember to the skin. | **Servir de cenicero**<br>ALERTA RACK (Alto Riesgo): recibir ceniza, con riesgo real de quemadura. Nunca acercar la brasa a la piel. | KLBR-C-06.32 |

---

## 10. `grp_sexual_acts` (novo)

`order: 10` · `rolePairId: 1` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Atos sexuais | Sexual acts | Actos sexuales |
| description | Formas de sexo e de estímulo genital, do toque com as mãos à penetração. | Kinds of sex and genital stimulation, from touch to penetration. | Formas de sexo y estimulación genital, del contacto con las manos a la penetración. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_manual_stimulation` | 3 | 1 | 1 | — | **Estímulo com as mãos e dedos**<br>Masturbar a outra pessoa com as mãos, com ou sem penetração dos dedos. | **Hand and finger stimulation**<br>Pleasuring your partner by hand, with or without finger penetration. | **Estimulación con manos y dedos**<br>Masturbar a la otra persona con las manos, con o sin penetración de los dedos. | GOC-04.02, KLBR-C-03.05–06, KLBR-S-03.04, KS-04.01, KS-05.05 |
| 2 | `item_vaginal_sex` | 3 | 1 | 1 | — | **Penetração vaginal**<br>Penetração da vagina com pênis ou brinquedo. | **Vaginal penetration**<br>Penetrating the vagina with a penis or toy. | **Penetración vaginal**<br>Penetración de la vagina con pene o juguete. | KLBR-C-03.01, KLBR-S-03.01, KS-05.01 |
| 3 | `item_anal_sex` | 3 | 1 | 1 | — | **Penetração anal**<br>Penetração do ânus com pênis ou brinquedo. Use lubrificante e vá devagar. | **Anal penetration**<br>Penetrating the anus with a penis or toy. Use lubricant and go slowly. | **Penetración anal**<br>Penetración del ano con pene o juguete. Usa lubricante y ve despacio. | GOC-05.02, KLBR-C-03.02, KLBR-S-03.02, KS-07.03 |
| 4 | `item_strap_on_pegging` | 3 | 1 | 1 | — | **Strap-on / pegging**<br>Penetração com um dildo (pênis de silicone) preso a uma cinta (harness). Pegging é quando a penetração é anal. | **Strap-on / pegging**<br>Penetration with a dildo worn in a harness. Pegging means it is anal. | **Strap-on / pegging**<br>Penetración con un dildo sujeto a un arnés. Pegging es cuando la penetración es anal. | KLBR-C-08.37, KLBR-C-10.32, KLBR-S-08.13, KS-05.02 |
| 5 | `item_anal_play_toys` | 3 | 1 | 1 | — | **Brinquedos e estímulo anal**<br>Carícias, plugs (peças com base larga) e bolinhas anais, sem que haja sexo anal. Use só brinquedos com base larga e lubrificante. | **Anal play and toys**<br>Touching, plugs (toys with a wide base) and anal beads, not necessarily anal sex. Use only toys with a wide base, plus lubricant. | **Juego anal y juguetes**<br>Caricias, plugs (juguetes con base ancha) y bolas anales, sin que haya necesariamente sexo anal. Usa solo juguetes con base ancha y lubricante. | GOC-05.01, KLBR-C-03.14, KLBR-C-10.25, KLBR-C-10.27, KLBR-S-10.07, KS-07.01–02 |
| 6 | `item_deep_throat` | 3 | 1 | 1 | — | **Garganta profunda**<br>Sexo oral levando o pênis ou dildo até a garganta. Combine um sinal para parar. | **Deep throat**<br>Oral sex taking the penis or dildo into the throat. Agree on a stop signal. | **Garganta profunda**<br>Sexo oral llevando el pene o dildo hasta la garganta. Acuerda una señal para parar. | GOC-04.04, KS-04.03 |
| 7 | `item_face_sitting` | 3 | 1 | 1 | — | **Sentar no rosto (face-sitting)**<br>Sentar sobre o rosto da outra pessoa para receber sexo oral, deixando espaço para respirar. | **Face-sitting**<br>Sitting on your partner's face to receive oral sex, leaving room to breathe. | **Sentarse en la cara (face-sitting)**<br>Sentarse sobre la cara de la otra persona para recibir sexo oral, dejando espacio para respirar. | GOC-04.08, KS-04.07 |
| 8 | `item_rimming` | 3 | 1 | 2 | — | **Beijo grego (rimming)**<br>Estimular o ânus com a boca e a língua. | **Rimming**<br>Stimulating the anus with the mouth and tongue. | **Beso negro (rimming)**<br>Estimular el ano con la boca y la lengua. | GOC-05.03, KLBR-C-03.12, KS-07.04 |
| 9 | `item_breast_sex` | 3 | 1 | 2 | — | **Sexo entre os seios**<br>Usar os seios para estimular o pênis. | **Breast sex**<br>Using the breasts to stimulate the penis. | **Sexo entre los pechos**<br>Usar los pechos para estimular el pene. | KLBR-C-03.04 |
| 10 | `item_double_penetration` | 3 | 1 | 2 | — | **Dupla penetração**<br>Duas penetrações ao mesmo tempo, com pessoas ou brinquedos. | **Double penetration**<br>Two penetrations at once, with people or toys. | **Doble penetración**<br>Dos penetraciones a la vez, con personas o juguetes. | GOC-05.04, KLBR-C-03.27–32, KLBR-S-03.13, KS-07.05 |
| 11 | `item_fisting` | 3 | 1 | 2 | — | **Fisting (vaginal ou anal)**<br>Inserir a mão inteira, com muito lubrificante, paciência e unhas curtas. | **Fisting (vaginal or anal)**<br>Inserting the whole hand, with plenty of lube, patience and short nails. | **Fisting (vaginal o anal)**<br>Introducir la mano entera, con mucho lubricante, paciencia y uñas cortas. | GOC-05.05, GOC-15.01, KLBR-C-03.07–08, KS-05.07, KS-07.06 |
| 12 | `item_object_insertion` | 3 | 1 | 2 | — | **Inserção de objetos**<br>Inserir objetos que não são brinquedos sexuais. Só materiais seguros, limpos e com base que impeça perda. | **Object insertion**<br>Inserting objects that aren't sex toys. Only safe, clean items with a base that prevents loss. | **Inserción de objetos**<br>Introducir objetos que no son juguetes sexuales. Solo materiales seguros, limpios y con base que evite pérdidas. | KS-05.06 |
| 13 | `item_sex_machines` | 3 | 1 | 2 | — | **Máquinas sexuais**<br>Aparelhos motorizados de penetração ou vibração, como a Sybian. | **Sex machines**<br>Motorized penetration or vibration devices, such as a Sybian. | **Máquinas sexuales**<br>Aparatos motorizados de penetración o vibración, como la Sybian. | KLBR-C-10.38–39, KS-09.05–06 |
| 14 | `item_special_positions` | 3 | 1 | 2 | — | **Posições especiais**<br>Balanço sexual, contra a parede, 69 e outras posições fora do comum. | **Special positions**<br>Sex swing, against the wall, 69 and other unusual positions. | **Posiciones especiales**<br>Columpio sexual, contra la pared, 69 y otras posiciones poco habituales. | KLBR-C-09.31, KS-06.01–03 |
| 15 | `item_masturbation_instructions` | 3 | 1 | 2 | — | **Instruções de masturbação (JOI)**<br>Uma pessoa diz como e quando a outra deve se masturbar. | **Masturbation instructions (JOI)**<br>One person tells the other how and when to masturbate. | **Instrucciones de masturbación (JOI)**<br>Una persona indica a la otra cómo y cuándo masturbarse. | GOC-04.11 |

---

## 11. `grp_group_exhibition` (novo)

`order: 11` · `rolePairId: 0` · `defaultDualRole: false`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Grupo, exibição e voyeurismo | Groups, exhibition and voyeurism | Grupo, exhibición y voyeurismo |
| description | Práticas com mais pessoas, ser visto(a) e assistir. | Play with more people, being watched and watching. | Prácticas con más personas, que te vean y mirar. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_threesome` | 3 | 1 | 1 | — | **Trio (ménage)**<br>Sexo a três, com o acordo de todas as pessoas, em qualquer combinação de gêneros. | **Threesome**<br>Sex with three people, with everyone's agreement, in any gender combination. | **Trío**<br>Sexo entre tres personas, con el acuerdo de todas, en cualquier combinación de géneros. | GOC-03.05–07, KLBR-C-03.33–37, KLBR-S-03.14, KS-03.03–05 |
| 2 | `item_exhibitionism` | 3 | 1 | 1 | — | **Exibicionismo**<br>Ser visto(a) por outras pessoas que consentem, em clube, festa ou on-line. | **Exhibitionism**<br>Being watched by consenting others, at a club, party or online. | **Exhibicionismo**<br>Que otras personas que consienten te vean, en un club, una fiesta u online. | GOC-10.07, KLBR-C-08.45–46, KLBR-S-08.16, KS-11.03 |
| 3 | `item_voyeurism` | 3 | 1 | 1 | — | **Voyeurismo**<br>Assistir outras pessoas que consentem em ser vistas. | **Voyeurism**<br>Watching others who consent to being watched. | **Voyeurismo**<br>Mirar a otras personas que consienten ser vistas. | GOC-10.08, KLBR-C-08.32, KLBR-S-08.09, KS-11.04 |
| 4 | `item_cuckold_scenes` | 3 | 1 | 1 | — | **Cenas de cuckold / cuckquean**<br>Ver ou saber, com acordo prévio, que a pessoa parceira está com outra, com ou sem humilhação combinada. Cuckquean é a versão em que quem sente isso é uma mulher. | **Cuckold / cuckquean scenes**<br>Watching or knowing, by prior agreement, that your partner is with someone else, with or without agreed humiliation. Cuckquean is the version where the one watching is a woman. | **Escenas de cuckold / cuckquean**<br>Ver o saber, por acuerdo previo, que tu pareja está con otra persona, con o sin humillación pactada. Cuckquean es la versión en la que quien lo vive es una mujer. | GOC-10.06, GOC-15.07, KLBR-C-07.23, KLBR-S-07.03, KS-12.06 |
| 5 | `item_orgy` | 3 | 1 | 2 | — | **Orgia / sexo em grupo**<br>Sexo com várias pessoas ao mesmo tempo. | **Orgy / group sex**<br>Sex with several people at once. | **Orgía / sexo en grupo**<br>Sexo con varias personas a la vez. | GOC-03.08, KLBR-C-03.38, KS-03.06 |
| 6 | `item_gangbang` | 3 | 1 | 2 | — | **Gang bang**<br>Uma pessoa é o foco sexual de três ou mais pessoas. | **Gang bang**<br>One person is the sexual focus of three or more people. | **Gang bang**<br>Una persona es el foco sexual de tres o más personas. | GOC-15.02, KS-11.12 |
| 7 | `item_glory_hole_anonymity` | 3 | 1 | 2 | — | **Glory hole / parceiro(a) não visto(a)**<br>Contato sexual através de uma barreira, sem ver quem está do outro lado. | **Glory hole / unseen partner**<br>Sexual contact through a barrier, without seeing who is on the other side. | **Glory hole / pareja que no se ve**<br>Contacto sexual a través de una barrera, sin ver quién está al otro lado. | GOC-13.01, KS-06.05, KS-11.01 |
| 8 | `item_bukkake` | 3 | 1 | 2 | — | **Bukkake**<br>Várias pessoas ejaculam sobre uma só. | **Bukkake**<br>Several people ejaculate on one person. | **Bukkake**<br>Varias personas eyaculan sobre una sola. | KLBR-C-08.59 |

---

## 12. `grp_roleplay_scenes` (novo)

`order: 12` · `rolePairId: 2` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Cenas de roleplay | Roleplay scenes | Escenas de rol |
| description | Cenários e personagens combinados antes, com começo e fim claros. | Scenarios and characters agreed in advance, with a clear start and end. | Escenarios y personajes acordados antes, con inicio y final claros. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_rp_authority` | 3 | 1 | 1 | — | **Figura de autoridade**<br>Cenas entre adultos, como chefe e funcionário(a), professor(a) e aluno(a), ou figura religiosa e fiel. | **Authority figure**<br>Scenes between adults, such as boss and employee, teacher and student, or religious figure and follower. | **Figura de autoridad**<br>Relaciones entre adultos como jefe o jefa y empleado o empleada, profesor o profesora y alumno o alumna, o figura religiosa y fiel. | KLBR-C-07.01–02, KLBR-C-07.15 |
| 2 | `item_rp_medical` | 3 | 1 | 1 | — | **Cenário médico**<br>Exame, consulta ou hospital encenados, com ou sem instrumentos. Use só objetos limpos, feitos para esse uso. | **Medical scene**<br>Staged exam, appointment or hospital, with or without instruments. Use only clean objects made for this purpose. | **Escenario médico**<br>Examen, consulta u hospital escenificados, con o sin instrumental. Usa solo objetos limpios y pensados para ello. | KLBR-C-07.05, KLBR-C-08.34, KS-11.05 |
| 3 | `item_rp_interrogation_prison` | 3 | 1 | 2 | — | **Interrogatório e prisão**<br>Encenação de interrogatório, cela ou carcereiro(a). | **Interrogation and prison**<br>Staged interrogation, cell or jailer. | **Interrogatorio y prisión**<br>Escenificación de interrogatorio, celda o carcelero(a). | KLBR-C-07.07, KLBR-C-07.10, KS-11.11 |
| 4 | `item_rp_kidnapping` | 3 | 1 | 2 | — | **Sequestro encenado**<br>Rapto combinado antes, com local, hora e sinal de parada definidos. | **Staged kidnapping**<br>An abduction agreed in advance, with place, time and stop signal defined. | **Secuestro escenificado**<br>Rapto acordado antes, con lugar, hora y señal de parada definidos. | GOC-09.03, KLBR-C-07.04, KS-11.13 |
| 5 | `item_rp_blackmail` | 3 | 1 | 2 | — | **Chantagem encenada**<br>Ameaça fictícia como pretexto da cena, sem nenhum dado real envolvido. | **Staged blackmail**<br>A fictional threat as the scene's pretext, with no real information involved. | **Chantaje escenificado**<br>Amenaza ficticia como pretexto de la escena, sin ningún dato real implicado. | GOC-09.02 |
| 6 | `item_rp_damsel` | 3 | 1 | 2 | — | **Donzela em perigo / resgate**<br>Uma pessoa é "salva" pela outra num enredo de fantasia. | **Damsel in distress / rescue**<br>One person is "rescued" by the other in a fantasy plot. | **Damisela en apuros / rescate**<br>Una persona es "rescatada" por la otra en una trama de fantasía. | KLBR-C-07.03 |
| 7 | `item_rp_auction` | 3 | 1 | 2 | — | **Leilão encenado**<br>A pessoa submissa é "leiloada" ou avaliada numa cena. | **Staged auction**<br>The submissive is "auctioned" or appraised in a scene. | **Subasta escenificada**<br>La persona sumisa es "subastada" o tasada en una escena. | KLBR-C-07.24, KS-11.09 |
| 8 | `item_rp_paid_lent` | 3 | 1 | 2 | — | **Prostituição / ser cedido(a) (encenado)**<br>Fantasia de "pagar" ou "emprestar" a pessoa, sem dinheiro real nem terceiros sem consentimento. | **Prostitution / being lent out (roleplay)**<br>Fantasy of "paying for" or "lending" the person, with no real money and no unconsenting third parties. | **Prostitución / ser cedido(a) (escenificado)**<br>Fantasía de "pagar" o "prestar" a la persona, sin dinero real ni terceros sin consentimiento. | KLBR-C-07.12 |
| 9 | `item_rp_ritual` | 3 | 1 | 2 | — | **Iniciação / ritual**<br>Cerimônia encenada de iniciação ou oferenda. | **Initiation / ritual**<br>A staged initiation or offering ceremony. | **Iniciación / ritual**<br>Ceremonia escenificada de iniciación u ofrenda. | KLBR-C-07.13 |
| 10 | `item_rp_living_doll` | 3 | 1 | 2 | — | **Boneca viva**<br>Ficar imóvel e sem reação, sendo vestido(a), posado(a) e usado(a) como boneca. | **Living doll**<br>Staying still and unresponsive while being dressed, posed and used like a doll. | **Muñeca viviente**<br>Quedarse inmóvil y sin reacción, siendo vestido(a), colocado(a) y usado(a) como una muñeca. | KLBR-C-07.22, KLBR-S-07.02 |
| 11 | `item_rp_breeding` | 3 | 1 | 2 | — | **Fantasia de engravidar**<br>Falar ou encenar a ideia de engravidar. Só fantasia: a contracepção real é outro acordo. | **Breeding fantasy**<br>Talking about or acting out getting pregnant. Fantasy only: real contraception is a separate agreement. | **Fantasía de embarazo**<br>Hablar o escenificar la idea de quedar embarazada. Solo fantasía: la anticoncepción real es otro acuerdo. | GOC-15.04–05, KLBR-C-07.25, KLBR-S-07.04 |
| 12 | `item_rp_free_use` | 3 | 1 | 2 | — | **Free use**<br>Disponibilidade sexual combinada em momentos definidos, sem pedido prévio a cada vez. | **Free use**<br>Agreed sexual availability at set times, without asking each time. | **Free use**<br>Disponibilidad sexual acordada en momentos definidos, sin pedirlo cada vez. | KS-11.16 |
| 13 | `item_rp_age_play` | 3 | 1 | 2 | ⚠️ | **Ageplay / regressão entre adultos**<br>Interpretar uma idade diferente da sua, entre adultos e sem qualquer referência a menores de idade. | **Ageplay / regression between adults**<br>Playing an age different from your own, between adults and with no reference whatsoever to minors. | **Ageplay / regresión entre adultos**<br>Interpretar una edad distinta de la propia, entre adultos y sin ninguna referencia a menores de edad. | GOC-10.02, KLBR-C-07.06, KLBR-C-07.08–09, KS-12.02 |
| 14 | `item_rp_raceplay` | 3 | 1 | 2 | ⚠️ | **Raceplay**<br>Encenação entre adultos que usa diferenças de origem ou etnia, combinada em detalhe. Não autoriza ofensa fora da cena. | **Raceplay**<br>Roleplay between adults that uses differences in origin or ethnicity, agreed in detail. It does not permit offense outside the scene. | **Raceplay**<br>Escenificación entre adultos que usa diferencias de origen o etnia, acordada en detalle. No autoriza ofensas fuera de la escena. | GOC-10.03 |

---

## 13. `grp_body_fluids` (novo)

`order: 13` · `rolePairId: 1` · `defaultDualRole: true`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Fluidos corporais | Body fluids | Fluidos corporales |
| description | Contato com fluidos do corpo. Alguns têm risco à saúde: combine testagem e higiene. | Contact with body fluids. Some carry health risks: agree on testing and hygiene. | Contacto con fluidos del cuerpo. Algunos tienen riesgos para la salud: acuerda pruebas e higiene. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_cum_play` | 3 | 1 | 1 | — | **Jogos com sêmen**<br>Ejaculação no corpo, no rosto ou na boca, e engolir. Combine testagem e barreiras antes: há risco de ISTs. | **Cum play**<br>Ejaculation on the body, face or in the mouth, and swallowing. Agree on testing and barriers beforehand: there is STI risk. | **Juegos con semen**<br>Eyaculación en el cuerpo, la cara o la boca, y tragar. Acuerda antes pruebas y barreras: hay riesgo de ITS. | GOC-04.05–06, GOC-12.06, KLBR-C-03.21, KLBR-C-03.23–26, KLBR-C-08.62, KLBR-S-03.11, KLBR-S-08.23, KS-04.04–05, KS-14.04 |
| 2 | `item_spit_saliva` | 3 | 1 | 2 | — | **Saliva / cuspir**<br>Cuspir na pessoa ou na boca dela, ou brincar com saliva. | **Spit / saliva**<br>Spitting on your partner or into their mouth, or playing with saliva. | **Saliva / escupir**<br>Escupir a la persona o en su boca, o jugar con saliva. | KLBR-C-03.18, KLBR-S-03.10, KLBR-S-08.25 |
| 3 | `item_sweat_scent` | 3 | 1 | 2 | — | **Suor e cheiros**<br>Atração pelo suor e pelos cheiros naturais do corpo. | **Sweat and scent**<br>Attraction to sweat and natural body odors. | **Sudor y olores**<br>Atracción por el sudor y los olores naturales del cuerpo. | KLBR-C-03.19, KLBR-C-08.51, KLBR-S-08.17 |
| 4 | `item_vaginal_fluids` | 3 | 1 | 2 | — | **Lubrificação vaginal / squirt**<br>Contato com a lubrificação vaginal e a ejaculação feminina. | **Vaginal fluids / squirting**<br>Contact with vaginal lubrication and female ejaculation. | **Fluidos vaginales / squirt**<br>Contacto con la lubricación vaginal y la eyaculación femenina. | KLBR-C-03.22, KLBR-S-03.12 |
| 5 | `item_watersports` | 3 | 1 | 2 | — | **Chuva dourada (urina)**<br>Urinar sobre a outra pessoa ou receber. Evite rosto e feridas abertas. | **Watersports (urine)**<br>Urinating on your partner or receiving it. Avoid the face and open wounds. | **Lluvia dorada (orina)**<br>Orinar sobre la otra persona o recibirlo. Evita la cara y las heridas abiertas. | GOC-12.02, KLBR-C-03.20, KLBR-C-06.33, KLBR-C-08.63, KLBR-S-08.24, KS-14.02 |
| 6 | `item_lactation` | 3 | 1 | 2 | — | **Lactação**<br>Atração por seios lactantes e leite materno, entre adultos. | **Lactation**<br>Attraction to lactating breasts and breast milk, between adults. | **Lactancia**<br>Atracción por pechos lactantes y leche materna, entre adultos. | GOC-12.04, KLBR-C-08.41 |
| 7 | `item_menstruation` | 3 | 1 | 2 | — | **Menstruação**<br>Sexo ou contato durante a menstruação. Combine testagem de ISTs. | **Menstruation**<br>Sex or contact during menstruation. Agree on STI testing. | **Menstruación**<br>Sexo o contacto durante la menstruación. Acuerden pruebas de ITS. | KLBR-C-08.43 |
| 8 | `item_scat` | 3 | 1 | 2 | ⚠️ | **Scat (fezes)**<br>ALERTA RACK (Alto Risco): contato com fezes. Alto risco de infecção; nunca ingerir nem levar a mucosas. | **Scat (feces)**<br>RACK WARNING (High Risk): contact with feces. High risk of infection; never ingest or bring near mucous membranes. | **Scat (heces)**<br>ALERTA RACK (Alto Riesgo): contacto con heces. Alto riesgo de infección; nunca ingerir ni llevar a mucosas. | GOC-12.03, KLBR-C-08.66, KLBR-S-08.28, KS-14.03 |
| 9 | `item_vomit` | 3 | 1 | 2 | ⚠️ | **Vômito**<br>ALERTA RACK (Alto Risco): provocar ou ter contato com vômito. Risco de aspiração e de lesão no esôfago. | **Vomit**<br>RACK WARNING (High Risk): inducing or contact with vomit. Risk of aspiration and esophageal injury. | **Vómito**<br>ALERTA RACK (Alto Riesgo): provocar o tener contacto con vómito. Riesgo de aspiración y de lesión en el esófago. | KLBR-C-08.65, KLBR-S-08.27 |

---

## 14. `grp_attraction_fantasy` (novo)

`order: 14` · `rolePairId: 0` · `defaultDualRole: false`

| | pt-BR | en-US | es-ES |
|---|---|---|---|
| title | Atração física e fantasia | Physical attraction and fantasy | Atracción física y fantasía |
| description | O que atrai você e fantasias fora da realidade. É gosto pessoal, não exigência. | What attracts you and fantasies beyond reality. Personal taste, not a requirement. | Lo que te atrae y fantasías fuera de la realidad. Es gusto personal, no una exigencia. |

| ord | id | t | v | L | flags | pt-BR | en-US | es-ES | fontes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `item_attraction_body_types` | 1 | 1 | 2 | other·120 | **Tipos de corpo que atraem você**<br>Marque os que atraem. Não é exigência nem filtro sobre ninguém. | **Body types that attract you**<br>Check the ones you find attractive. Not a requirement or a filter on anyone. | **Tipos de cuerpo que te atraen**<br>Marca los que te atraen. No es una exigencia ni un filtro sobre nadie. | GOC-01.01–02, KLBR-C-08.01–05, KLBR-C-08.58, KLBR-S-08.22 |
| 2 | `item_attraction_body_features` | 1 | 1 | 2 | other·120 | **Características físicas que atraem você**<br>Marque as que atraem. | **Physical features that attract you**<br>Check the ones you find attractive. | **Rasgos físicos que te atraen**<br>Marca los que te atraen. | GOC-01.03–06, KLBR-C-08.06–09, KLBR-C-08.17–18, KLBR-C-08.55–57, KLBR-S-08.01–02, KLBR-S-08.20–21 |
| 3 | `item_attraction_hair` | 1 | 1 | 2 | other·120 | **Cabelo e barba que atraem você**<br>Marque os que atraem. | **Hair and beards that attract you**<br>Check the ones you find attractive. | **Pelo y barba que te atraen**<br>Marca los que te atraen. | KLBR-C-08.10–16 |
| 4 | `item_attraction_older_partners` | 3 | 1 | 2 | — | **Pessoas mais velhas**<br>Atração por parceiros(as) com bem mais idade que você. | **Older partners**<br>Attraction to partners much older than you. | **Personas mayores**<br>Atracción por parejas con bastante más edad que tú. | KLBR-C-08.39, KLBR-S-08.14 |
| 5 | `item_attraction_amputees` | 3 | 1 | 2 | ⚠️ | **Pessoas com amputação**<br>Atração por pessoas com amputação, sempre com respeito à pessoa por inteiro. | **People with amputations**<br>Attraction to people with amputations, always respecting the whole person. | **Personas con amputación**<br>Atracción por personas con amputación, siempre con respeto a la persona en su totalidad. | KLBR-C-08.50 |
| 6 | `item_fantasy_creatures` | 3 | 1 | 2 | — | **Fantasia não humana**<br>Furry, monstros, alienígenas e tentáculos, na imaginação, em desenho ou em cosplay. | **Non-human fantasy**<br>Furries, monsters, aliens and tentacles, as fantasy, art or costume. | **Fantasía no humana**<br>Furry, monstruos, alienígenas y tentáculos, en fantasía, dibujo o disfraz. | GOC-11.02, GOC-11.05–06, KLBR-C-07.20, KS-13.02, KS-13.04–06 |
| 7 | `item_fantasy_transformation` | 3 | 1 | 2 | — | **Fantasia de transformação**<br>Personagem que vira outra pessoa ou criatura; inclui troca de corpos. | **Transformation fantasy**<br>A character becoming another person or creature; includes body swapping. | **Fantasía de transformación**<br>Personaje que se convierte en otra persona o criatura; incluye intercambio de cuerpos. | GOC-11.04, KS-13.03 |
| 8 | `item_fantasy_futanari` | 3 | 1 | 2 | — | **Futanari**<br>Personagens femininas com genitália masculina, em fantasia ou arte. | **Futanari**<br>Female characters with male genitals, in fantasy or art. | **Futanari**<br>Personajes femeninos con genitales masculinos, en fantasía o arte. | GOC-11.01, KS-13.01 |
| 9 | `item_fantasy_vore` | 3 | 1 | 2 | — | **Vore**<br>Fantasia de engolir ou ser engolido(a) por um ser. Só ficção. | **Vore**<br>Fantasy of swallowing or being swallowed by a creature. Fiction only. | **Vore**<br>Fantasía de tragar o ser tragado(a) por un ser. Solo ficción. | GOC-11.03 |

**Opções `item_attraction_body_types`** (novas)

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_abt_slim` | Corpo magro | Slim | Delgado |
| 2 | `opt_abt_toned` | Corpo malhado / musculoso | Toned / muscular | Musculado |
| 3 | `opt_abt_fat` | Corpo gordo | Fat | Gordo |
| 4 | `opt_abt_tall` | Pessoa alta | Tall | Alta |
| 5 | `opt_abt_short` | Pessoa baixa | Short | Baja |
| 6 | `opt_abt_any` | Todos os corpos | All bodies | Todos los cuerpos |

🔀 Etapa 2 — conferir se as opções cobrem: GOC-01.01–06, KLBR-C-08.01–18, KLBR-C-08.55–57

**Opções `item_attraction_body_features`** (novas)

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_abf_small_breasts` | Seios pequenos | Small breasts | Pechos pequeños |
| 2 | `opt_abf_large_breasts` | Seios grandes | Large breasts | Pechos grandes |
| 3 | `opt_abf_small_penis` | Pênis pequeno | Small penis | Pene pequeño |
| 4 | `opt_abf_large_penis` | Pênis grande | Large penis | Pene grande |
| 5 | `opt_abf_body_hair` | Pelos no corpo | Body hair | Vello corporal |
| 6 | `opt_abf_pubic_hair` | Pelos pubianos | Pubic hair | Vello púbico |
| 7 | `opt_abf_tattoos` | Tatuagens | Tattoos | Tatuajes |
| 8 | `opt_abf_piercings` | Piercings | Piercings | Piercings |
| 9 | `opt_abf_body_mods` | Outras modificações corporais | Other body modifications | Otras modificaciones corporales |

**Opções `item_attraction_hair`** (novas)

| ord | id | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| 1 | `opt_ah_long_hair` | Cabelo longo | Long hair | Pelo largo |
| 2 | `opt_ah_short_hair` | Cabelo curto | Short hair | Pelo corto |
| 3 | `opt_ah_shaved_head` | Cabeça raspada | Shaved head | Cabeza rapada |
| 4 | `opt_ah_colored_hair` | Cabelo colorido | Colored hair | Pelo de colores |
| 5 | `opt_ah_clean_shaven` | Sem barba | Clean-shaven | Sin barba |
| 6 | `opt_ah_short_beard` | Barba curta | Short beard | Barba corta |
| 7 | `opt_ah_long_beard` | Barba longa | Long beard | Barba larga |

---

## Fora do checklist

| destino | itens das fontes |
|---|---|
| 👤 perfil — Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) (existe: Sim (`ProfileRelationshipTypeKindType`)) | KLBR-C-01.01–04, KLBR-C-01.06–10 |
| 👤 perfil — Stag/Vixen, FLR, disponibilidade 24/7 (existe: Não — sugerir novos valores no fim do enum (fora do escopo desta feature)) | KLBR-C-01.05, KLBR-C-01.11–12 |
| 👤 perfil — Locais (privado, público controlado, clubes) (existe: Sim (`ProfileLocationKindType`)) | KLBR-C-02.01–03 |
| 👤 perfil — Intensidade de dor (leve, intensa) (existe: Sim (`ProfilePainToleranceType`)) | GOC-16.01–02, KS-16.01–02 |
| 👤 perfil — Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) (existe: Não — decisão do PO: perfil ou fora do produto) | GOC-03.01–04, GOC-03.06–07, KS-03.01–02, KS-03.04–05 |
| ⛔ [excluídos](../ITENS_EXCLUIDOS.md) | GOC-09.04, GOC-10.01, GOC-10.04, GOC-10.05, KLBR-C-08.38, KS-04.12, KS-06.06, KS-12.01, KS-12.04, KS-12.05 |
