# Etapa 2: textos aprovados das 51 perguntas atuais

**Feature:** `RevisaoCompletudeChecklist` · **Onda:** `RC-W2` · **Aprovação do PO:** 22/12/2026 ("aprovar tudo")  
**Origem:** proposta do `redator` com os ajustes do PO · **Referências:** [ANALISE_DUPLICIDADE.md](./consolidada/ANALISE_DUPLICIDADE.md) (A1–A5, D4) · [MATRIZ_COBERTURA.md](./MATRIZ_COBERTURA.md) (seções 5 e 7)

Regras: ID, UID e `type` das perguntas não mudam. Só mudam textos em `i18n/questions/{pt-BR,en-US,es-ES}.json`, e entram opções novas no fim das listas, com UID gerado por `npm.cmd run catalog:uids`. As opções existentes não mudam. Os tooltips RACK mantêm o prefixo.

## 1. Tooltips (A1–A5 e tipos 🔀)

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `item_cuddling_affection` | Toque afetuoso, abraços, conchinha e proximidade corporal antes, durante ou depois da interação. | Affectionate touch, hugging, spooning, and physical closeness before, during, or after the scene. | Contacto afectuoso, abrazos, cucharita y cercanía corporal antes, durante o después de la interacción. |
| `item_body_worship` | Devoção e atenção dirigidas a partes do corpo (como genitais, nádegas ou torso), com beijos e toques. | Devotion and attention given to body parts (such as genitals, buttocks, or torso), with kisses and touch. | Devoción y atención dirigidas a partes del cuerpo (como genitales, glúteos o torso), con besos y caricias. |
| `item_domestic_servitude` | Cuidar, organizar ou atender o(a) parceiro(a), como lustrar botas, servir bebidas ou dirigir, em um clima de brincadeira ou de regras combinadas. | Caring for, tidying up for, or serving a partner, such as polishing boots, serving drinks, or driving, in a playful or agreed-rules setting. | Cuidar, ordenar o atender a la pareja, como lustrar botas, servir bebidas o conducir, en un clima lúdico o de reglas acordadas. |
| `item_consensual_discipline` | Regras, tarefas e correções combinadas (como um sermão), dentro de limites claros. | Pre-agreed rules, tasks, and corrections (such as a lecture) within clear limits. | Reglas, tareas y correcciones acordadas (como un sermón), dentro de límites claros. |
| `item_gag` | Acessório que limita a fala, como bola, pano, fita, barra, anel, inflável ou focinheira. Cheque a respiração o tempo todo e combine um sinal de parada sem palavras. | Item that limits speech, such as a ball, cloth, tape, bar, ring, inflatable, or muzzle. Check breathing constantly and agree on a non-verbal stop signal. | Accesorio que limita el habla, como bola, tela, cinta, barra, anillo, inflable o bozal. Revisa la respiración todo el tiempo y acuerda una señal de parada sin palabras. |
| `item_cuffs_light` | Prender punhos ou tornozelos com algemas acolchoadas, de couro, de metal, de polegar ou de dedão do pé. Cuide da circulação e do conforto. | Restraining wrists or ankles with padded, leather, metal, thumb, or toe cuffs. Protect circulation and comfort. | Sujetar muñecas o tobillos con esposas acolchadas, de cuero, de metal, de pulgar o de dedo del pie. Cuida la circulación y la comodidad. |
| `item_nipple_clamps` | Pressão gradual nos mamilos, com grampos ajustáveis, em trevo ou com pesos. Solte de tempos em tempos para manter a circulação. | Gradual pressure on the nipples using adjustable clamps, clover clamps, or weights. Release them from time to time to keep blood flowing. | Presión gradual en los pezones con pinzas ajustables, de trébol o con pesas. Suéltalas de vez en cuando para mantener la circulación. |
| `item_gear_toys_vibrators` | Vibradores (como a varinha massageadora ou os de inserir), sugadores, anéis penianos, dildos (brinquedos em formato de pênis) e outros estimuladores, de materiais seguros e bem higienizados. | Vibrators (such as wand massagers or insertable ones), suction toys, penis rings, dildos, and other stimulators made of body-safe, well-cleaned materials. | Vibradores (como el masajeador de varita o los de inserción), succionadores, anillos para el pene, dildos y otros estimuladores de materiales seguros e higienizados. |
| `item_sensory_deprivation` | Reduzir um ou mais sentidos (visão, audição, fala, olfato ou tato), com venda, abafadores de som ou isolamento do tato. | Reducing one or more senses (sight, hearing, speech, smell, or touch) with a blindfold, ear protection, or touch isolation. | Reducir uno o más sentidos (vista, oído, habla, olfato o tacto) con venda, protección auditiva o aislamiento del tacto. |

## 2. Rótulos

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `item_gear_toys_vibrators` | Brinquedos e vibradores | Toys & vibrators | Juguetes y vibradores |
| `item_nipple_clamps` | (sem mudança) | Nipple clamps | (sem mudança) |

## 3. Melhorias de linguagem (só o trecho indicado muda)

| Chave | Cultura | Mudança |
|---|---|---|
| `item_face_slapping` | pt-BR, es-ES | Lista de regiões a evitar passa a citar a mandíbula, como o en-US: pt "...evitar ouvidos, nariz, olhos e mandíbula."; es "...oídos, nariz, ojos y mandíbula." |
| `item_play_piercing` | 3 | pt "...agulhas estéreis descartáveis; exige limpeza rigorosa, descarte seguro das agulhas e treinamento específico."; en "...strict sterile technique, safe needle disposal, and specialized skill."; es "...limpieza estricta, descarte seguro de las agujas y formación específica." |
| `item_scratching` | pt-BR, es-ES | "derme"/"dermis" vira pt "...sem furar a pele."; es "...sin perforar la piel." |
| `item_gear_lingerie_stockings` | pt-BR, es-ES | "7/8" vira pt "meias até a coxa (7/8)"; es "medias hasta el muslo" |
| `item_flogger` | en-US | "Implement with many flexible strips, from a soft, warming feel to intense impact." |
| `item_bondage_materials` | es-ES | "...con los que te sientes a gusto en textura, seguridad e higiene." |

## 4. Opções novas (no fim da lista, UID pelo `catalog:uids`)

| Pergunta | `opt_id` | pt-BR | en-US | es-ES |
|---|---|---|---|---|
| `item_aftercare_preferences` | `opt_ac_sleepover` | Dormir junto / passar a noite | Sleeping over / spending the night | Dormir juntos / pasar la noche |
| `item_bondage_materials` | `opt_mat_nylon_rope` | Corda de nylon | Nylon rope | Cuerda de nailon |
| `item_bondage_materials` | `opt_mat_chains` | Correntes | Chains | Cadenas |
| `item_bondage_materials` | `opt_mat_padlocks` | Cadeados | Padlocks | Candados |
| `item_impact_tools` | `opt_tool_single_tail_whip` | Chicote de uma cauda (single tail) | Single-tail whip | Látigo de una cola (single tail) |
| `item_impact_tools` | `opt_tool_nine_tails` | Chicote de nove caudas | Nine-tail whip (cat-o'-nine-tails) | Látigo de nueve colas |
| `item_impact_tools` | `opt_tool_dragon_tail` | Cauda de dragão | Dragon-tail whip | Cola de dragón |
| `item_impact_tools` | `opt_tool_club` | Clava (club) | Club | Garrote (club) |

O prefixo de cada `opt_id` segue o das opções existentes da mesma pergunta. Se o prefixo real for outro, use o real e registre no progresso.

## 5. Decisões do PO nesta etapa (22/12/2026)

- **Chicote:** as 3 opções ficam em "Instrumentos de impacto preferidos" (instrumento preferido) e também existe a pergunta de escala `item_whip` (quanto gosta da prática). A escala já está na lista de faltantes, no lote 1 da Completa.
- **Cadeados e clava (correção do PO, 22/12/2026):** cadeados fazem parte do bondage e entram em `item_bondage_materials`. A maça da fonte (*club medieval*, em inglês *club*) é instrumento de impacto e entra em `item_impact_tools` como "Clava (club)". Total: 8 opções novas.
- **Mordaça:** "Pênis" e "vibrador" não são tipos de mordaça, são brinquedos sexuais: as fontes `KLBR-C-09.39` e `KLBR-C-09.42` foram para `item_gear_toys_vibrators`.
- "De dedão" (`KLBR-C-09.12`) é algema de dedão do pé (*toe cuffs*) e entrou no tooltip de algemas.
- Termos e Política não citam o número de perguntas: nada muda nos textos legais.

## 6. Nota de 22/12/2026: rótulo de `item_nipple_clamps`

Na revisão da Etapa 3 (RC-26, [ETAPA3_TEXTOS_APROVADOS.md](./ETAPA3_TEXTOS_APROVADOS.md)), o PO aprovou trocar só o **rótulo** de `item_nipple_clamps`, para separar "grampo de mamilo" de "prendedor de roupa": pt-BR passa a "Grampos de mamilo (nipple clamps)" e es-ES a "Pinzas para pezones (nipple clamps)". en-US não muda. Tooltips, `id` e UID não mudam.
