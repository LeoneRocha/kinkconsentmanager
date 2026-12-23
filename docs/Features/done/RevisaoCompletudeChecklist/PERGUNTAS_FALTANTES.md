# Perguntas faltantes — lista para implementação, com traduções

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist`  
**Data:** 20/12/2026 · **Versão do documento:** 1.0  
**Origem:** [MATRIZ_COBERTURA.md](./MATRIZ_COBERTURA.md), seção 6 · **Decisões do PO (20/12/2026):** os 10 itens de [ITENS_EXCLUIDOS.md](./ITENS_EXCLUIDOS.md) saem do produto; os 15 itens ⚠️ seguem.

Este documento é a **lista pronta para as Etapas 3 (lote 1) e 5 (lote 2) da versão Completa** do [plano](./PLANO_IMPLEMENTACAO.md): cada pergunta faltante com ID, grupo, tipo, versão, rótulo e tooltip nas três culturas. Nada aqui foi implementado.

| Total | 🟦 Lote 1 — práticas comuns | 🟪 Lote 2 — nichos | Grupos novos |
|---|---|---|---|
| **135 perguntas, todas no arquivo da Completa (`checklist-v1-complete.json`)** | 37 | 98 (15 com redação de segurança) | 5 |

Com elas o catálogo passa a ter: **Mínima 51 · Completa 186** perguntas.

> **Duplicidade (decisão do PO, 22/12/2026):** aplicadas as 5 fusões e os 11 ajustes de [ANALISE_DUPLICIDADE.md](./consolidada/ANALISE_DUPLICIDADE.md). Saíram `item_personal_service`, `item_harness_body`, `item_erotic_dance`, `item_sleepover_spooning` e `item_lectures`; as fontes delas foram para as perguntas que ficaram.

---

> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. O campo aparece uma vez na raiz do arquivo e uma vez no checklist respondido, nunca repetido por pergunta.

## 1. Como usar esta lista

### 1.1 Onde cada texto entra

| Texto | Arquivo | Chave |
|---|---|---|
| Rótulo da pergunta | `frontend/src/assets/i18n/questions/{pt-BR,en-US,es-ES}.json` | `items.<id>.label` |
| Tooltip da pergunta | idem | `items.<id>.tooltip` |
| Opção de escolha | idem | `options.<opt_id>` |
| Título e descrição de grupo novo | `frontend/src/assets/i18n/questions/groups/{pt-BR,en-US,es-ES}.json` | `groups.<grp_id>.title` / `.description` |

No catálogo da Completa (`checklist-v1-complete.json`, `versionType: 1` só na raiz do arquivo), cada pergunta entra com `languageStringKey` igual ao ID, `type` da coluna **Tipo**, `origin: 0`, `profileEligible: false` e `participantRoles` de 0 a 10. UIDs (`group_*`, `question_*`, `option_*`) são gerados só por `npm.cmd run catalog:uids`. Os textos passam pela revisão do `redator` antes de entrar; ajuste de redação não muda o ID.

### 1.2 Colunas

- **V:** lote de implementação. 🟦 = lote 1 (Etapa 3) · 🟪 = lote 2 (Etapa 5). Os dois lotes entram no mesmo arquivo da Completa; a pergunta não tem campo de versão.
- **Tipo:** `E` = escala (`ScaleMatrix`, 3) · `U` = escolha única (`SingleChoice`, 0) · `M` = múltipla escolha (`MultipleChoice`, 1).
- **⚠️:** item aprovado pelo PO com redação de segurança obrigatória (seção 1.3). O texto do tooltip dessas perguntas não pode ser suavizado na revisão.
- Cada célula de idioma traz **o rótulo em negrito** e, abaixo, o tooltip.

### 1.3 Redação de segurança dos 15 itens com alerta

| Pergunta | Regra do texto |
|---|---|
| `item_rp_age_play`, `item_caregiver_little`, `item_diapers` | Dizer "entre adultos" e "sem qualquer referência a menores de idade". Nenhuma palavra que indique idade de criança ou adolescente |
| `item_public_discreet_play` | Dizer que ninguém de fora percebe nem participa e que não há exposição sexual a terceiros |
| `item_lifestyle_control` | Dizer que o controle nunca põe a saúde em risco (sono, comida, hidratação, banheiro) |
| `item_sleep_play`, `item_injections`, `item_human_ashtray`, `item_scat`, `item_vomit` | Prefixo `ALERTA RACK (Alto Risco):` / `RACK WARNING (High Risk):` / `ALERTA RACK (Alto Riesgo):`, como nas perguntas RACK atuais |
| `item_forced_bisexuality` | "Combinado antes"; a orientação de ninguém é imposta fora da cena |
| `item_prop_weapons` | "Só cenográficas, descarregadas ou réplicas" |
| `item_smoking` | Sem incentivo ao fumo; respeitar quem não fuma |
| `item_rp_raceplay` | Encenação combinada entre adultos; não autoriza ofensa fora da cena |
| `item_attraction_amputees` | Linguagem respeitosa ("pessoas com amputação") |

---

## 2. Grupos novos

| ID | Par de papéis | Lote | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `grp_sexual_acts` | `GivingReceiving` (1) | 🟦 | **Atos sexuais**<br>Formas de sexo e de estímulo genital, do toque com as mãos à penetração. | **Sexual acts**<br>Kinds of sex and genital stimulation, from touch to penetration. | **Actos sexuales**<br>Formas de sexo y estimulación genital, del contacto con las manos a la penetración. |
| `grp_group_exhibition` | `General` (0) | 🟦 | **Grupo, exibição e voyeurismo**<br>Práticas com mais pessoas, ser visto(a) e assistir. | **Groups, exhibition and voyeurism**<br>Play with more people, being watched and watching. | **Grupo, exhibición y voyeurismo**<br>Prácticas con más personas, que te vean y mirar. |
| `grp_roleplay_scenes` | `DominantSubmissive` (2) | 🟦 | **Cenas de roleplay**<br>Cenários e personagens combinados antes, com começo e fim claros. | **Roleplay scenes**<br>Scenarios and characters agreed in advance, with a clear start and end. | **Escenas de rol**<br>Escenarios y personajes acordados antes, con inicio y final claros. |
| `grp_body_fluids` | `GivingReceiving` (1) | 🟦 | **Fluidos corporais**<br>Contato com fluidos do corpo. Alguns têm risco à saúde: combine testagem e higiene. | **Body fluids**<br>Contact with body fluids. Some carry health risks: agree on testing and hygiene. | **Fluidos corporales**<br>Contacto con fluidos del cuerpo. Algunos tienen riesgos para la salud: acuerda pruebas e higiene. |
| `grp_attraction_fantasy` | `General` (0) | 🟪 | **Atração física e fantasia**<br>O que atrai você e fantasias fora da realidade. É gosto pessoal, não exigência. | **Physical attraction and fantasy**<br>What attracts you and fantasies beyond reality. Personal taste, not a requirement. | **Atracción física y fantasía**<br>Lo que te atrae y fantasías fuera de la realidad. Es gusto personal, no una exigencia. |

---

## 3. Perguntas

### 3.1 `grp_safety_health` — Segurança, Saúde e Aftercare (4)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_safer_sex_barriers` | 🟦 | U | **Proteção e saúde sexual**<br>Como você quer lidar com preservativo, barreiras e testes de ISTs (infecções sexualmente transmissíveis). | **Safer sex and sexual health**<br>How you want to handle condoms, barriers and testing for STIs (sexually transmitted infections). | **Protección y salud sexual**<br>Cómo quieres manejar el preservativo, las barreras y las pruebas de ITS (infecciones de transmisión sexual). |
| `item_photos_videos` | 🟦 | E | **Fotos e vídeos durante a cena**<br>Registrar a cena exige acordo sobre quem guarda, onde e se pode mostrar o rosto. | **Photos and videos during the scene**<br>Recording requires agreement on who keeps it, where, and whether faces can be shown. | **Fotos y vídeos durante la escena**<br>Grabar requiere acordar quién lo guarda, dónde y si se puede mostrar la cara. |
| `item_visible_marks` | 🟦 | E | **Marcas visíveis no corpo**<br>Hematomas, chupões ou vergões que podem aparecer no dia seguinte, inclusive em lugares visíveis. | **Visible marks on the body**<br>Bruises, hickeys or welts that may show the next day, including in visible places. | **Marcas visibles en el cuerpo**<br>Moretones, chupetones o verdugones que pueden verse al día siguiente, también en zonas visibles. |
| `item_real_names` | 🟪 | E | **Uso de nomes reais durante a cena**<br>Chamar a pessoa pelo nome real em vez de apelido ou nome de cena. | **Using real names during the scene**<br>Calling each other by real names instead of nicknames or scene names. | **Usar nombres reales en la escena**<br>Llamarse por el nombre real en lugar de apodos o nombres de escena. |

### 3.2 `grp_affection_general` — Afeto, Preliminares e Geral (7)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_kissing` | 🟦 | E | **Beijo na boca**<br>Beijos nos lábios, com ou sem língua. | **Kissing on the mouth**<br>Kissing on the lips, with or without tongue. | **Besos en la boca**<br>Besos en los labios, con o sin lengua. |
| `item_body_kissing_licking` | 🟦 | E | **Beijos e lambidas pelo corpo**<br>Beijar e lamber pescoço, orelhas, barriga, coxas e outras partes. | **Kissing and licking the body**<br>Kissing and licking the neck, ears, belly, thighs and other areas. | **Besos y lamidas por el cuerpo**<br>Besar y lamer cuello, orejas, vientre, muslos y otras zonas. |
| `item_stripping` | 🟦 | E | **Striptease e dança erótica**<br>Tirar a roupa devagar ou dançar para provocar, despir quem está com você ou assistir a uma dança sensual. | **Striptease and erotic dance**<br>Slowly undressing or dancing to tease, undressing your partner, or watching a sensual dance. | **Striptease y baile erótico**<br>Quitarse la ropa despacio o bailar para provocar, desvestir a quien está contigo o ver un baile sensual. |
| `item_mutual_masturbation` | 🟦 | E | **Masturbação mútua**<br>Cada pessoa se masturba ao mesmo tempo, vendo a outra. | **Mutual masturbation**<br>Each person masturbates at the same time, watching the other. | **Masturbación mutua**<br>Cada persona se masturba al mismo tiempo, mirando a la otra. |
| `item_clothed_sex` | 🟪 | E | **Sexo de roupa**<br>Transar total ou parcialmente vestido(a). | **Clothed sex**<br>Having sex fully or partly dressed. | **Sexo con ropa**<br>Tener sexo total o parcialmente vestidos. |
| `item_practical_sex_ed` | 🟪 | E | **Ensinar e aprender na prática**<br>Mostrar ou aprender, com calma, o que dá prazer ao corpo de cada um. | **Hands-on sex education**<br>Calmly showing or learning what feels good for each body. | **Enseñar y aprender en la práctica**<br>Mostrar o aprender, con calma, lo que da placer a cada cuerpo. |
| `item_tantric` | 🟪 | E | **Massagem tântrica genital (yoni / lingam)**<br>Toque lento e prolongado na genitália, com foco na respiração e na sensação, sem pressa pelo orgasmo. | **Tantric genital massage (yoni / lingam)**<br>Slow, prolonged genital touch focused on breath and sensation, with no rush to orgasm. | **Masaje tántrico genital (yoni / lingam)**<br>Contacto lento y prolongado en los genitales, centrado en la respiración y la sensación, sin prisa por el orgasmo. |

### 3.3 `grp_sexual_acts` — Atos sexuais (15, grupo novo)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_manual_stimulation` | 🟦 | E | **Estímulo com as mãos e dedos**<br>Masturbar a outra pessoa com as mãos, com ou sem penetração dos dedos. | **Hand and finger stimulation**<br>Pleasuring your partner by hand, with or without finger penetration. | **Estimulación con manos y dedos**<br>Masturbar a la otra persona con las manos, con o sin penetración de los dedos. |
| `item_vaginal_sex` | 🟦 | E | **Penetração vaginal**<br>Penetração da vagina com pênis ou brinquedo. | **Vaginal penetration**<br>Penetrating the vagina with a penis or toy. | **Penetración vaginal**<br>Penetración de la vagina con pene o juguete. |
| `item_anal_sex` | 🟦 | E | **Penetração anal**<br>Penetração do ânus com pênis ou brinquedo. Use lubrificante e vá devagar. | **Anal penetration**<br>Penetrating the anus with a penis or toy. Use lubricant and go slowly. | **Penetración anal**<br>Penetración del ano con pene o juguete. Usa lubricante y ve despacio. |
| `item_strap_on_pegging` | 🟦 | E | **Strap-on / pegging**<br>Penetração com um dildo (pênis de silicone) preso a uma cinta (harness). Pegging é quando a penetração é anal. | **Strap-on / pegging**<br>Penetration with a dildo worn in a harness. Pegging means it is anal. | **Strap-on / pegging**<br>Penetración con un dildo sujeto a un arnés. Pegging es cuando la penetración es anal. |
| `item_anal_play_toys` | 🟦 | E | **Brinquedos e estímulo anal**<br>Carícias, plugs (peças com base larga) e bolinhas anais, sem que haja sexo anal. Use só brinquedos com base larga e lubrificante. | **Anal play and toys**<br>Touching, plugs (toys with a wide base) and anal beads, not necessarily anal sex. Use only toys with a wide base, plus lubricant. | **Juego anal y juguetes**<br>Caricias, plugs (juguetes con base ancha) y bolas anales, sin que haya necesariamente sexo anal. Usa solo juguetes con base ancha y lubricante. |
| `item_deep_throat` | 🟦 | E | **Garganta profunda**<br>Sexo oral levando o pênis ou dildo até a garganta. Combine um sinal para parar. | **Deep throat**<br>Oral sex taking the penis or dildo into the throat. Agree on a stop signal. | **Garganta profunda**<br>Sexo oral llevando el pene o dildo hasta la garganta. Acuerda una señal para parar. |
| `item_face_sitting` | 🟦 | E | **Sentar no rosto (face-sitting)**<br>Sentar sobre o rosto da outra pessoa para receber sexo oral, deixando espaço para respirar. | **Face-sitting**<br>Sitting on your partner's face to receive oral sex, leaving room to breathe. | **Sentarse en la cara (face-sitting)**<br>Sentarse sobre la cara de la otra persona para recibir sexo oral, dejando espacio para respirar. |
| `item_rimming` | 🟪 | E | **Beijo grego (rimming)**<br>Estimular o ânus com a boca e a língua. | **Rimming**<br>Stimulating the anus with the mouth and tongue. | **Beso negro (rimming)**<br>Estimular el ano con la boca y la lengua. |
| `item_breast_sex` | 🟪 | E | **Sexo entre os seios**<br>Usar os seios para estimular o pênis. | **Breast sex**<br>Using the breasts to stimulate the penis. | **Sexo entre los pechos**<br>Usar los pechos para estimular el pene. |
| `item_double_penetration` | 🟪 | E | **Dupla penetração**<br>Duas penetrações ao mesmo tempo, com pessoas ou brinquedos. | **Double penetration**<br>Two penetrations at once, with people or toys. | **Doble penetración**<br>Dos penetraciones a la vez, con personas o juguetes. |
| `item_fisting` | 🟪 | E | **Fisting (vaginal ou anal)**<br>Inserir a mão inteira, com muito lubrificante, paciência e unhas curtas. | **Fisting (vaginal or anal)**<br>Inserting the whole hand, with plenty of lube, patience and short nails. | **Fisting (vaginal o anal)**<br>Introducir la mano entera, con mucho lubricante, paciencia y uñas cortas. |
| `item_object_insertion` | 🟪 | E | **Inserção de objetos**<br>Inserir objetos que não são brinquedos sexuais. Só materiais seguros, limpos e com base que impeça perda. | **Object insertion**<br>Inserting objects that aren't sex toys. Only safe, clean items with a base that prevents loss. | **Inserción de objetos**<br>Introducir objetos que no son juguetes sexuales. Solo materiales seguros, limpios y con base que evite pérdidas. |
| `item_sex_machines` | 🟪 | E | **Máquinas sexuais**<br>Aparelhos motorizados de penetração ou vibração, como a Sybian. | **Sex machines**<br>Motorized penetration or vibration devices, such as a Sybian. | **Máquinas sexuales**<br>Aparatos motorizados de penetración o vibración, como la Sybian. |
| `item_special_positions` | 🟪 | E | **Posições especiais**<br>Balanço sexual, contra a parede, 69 e outras posições fora do comum. | **Special positions**<br>Sex swing, against the wall, 69 and other unusual positions. | **Posiciones especiales**<br>Columpio sexual, contra la pared, 69 y otras posiciones poco habituales. |
| `item_masturbation_instructions` | 🟪 | E | **Instruções de masturbação (JOI)**<br>Uma pessoa diz como e quando a outra deve se masturbar. | **Masturbation instructions (JOI)**<br>One person tells the other how and when to masturbate. | **Instrucciones de masturbación (JOI)**<br>Una persona indica a la otra cómo y cuándo masturbarse. |

### 3.4 `grp_bondage_restraint` — Bondage e Contenção (10)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_full_body_bondage` | 🟦 | E | **Bondage do corpo inteiro**<br>Imobilização intensa, com braços, pernas e tronco presos ao mesmo tempo. Combine um sinal de parada e não deixe a pessoa sozinha. | **Full-body bondage**<br>Heavy restraint with arms, legs and torso tied at the same time. Agree on a stop signal and never leave the person alone. | **Bondage de cuerpo entero**<br>Inmovilización intensa, con brazos, piernas y torso sujetos a la vez. Acuerda una señal para parar y no dejes sola a la persona. |
| `item_chastity` | 🟦 | E | **Castidade**<br>Dispositivo ou regra que impede de tocar os próprios genitais ou de ter orgasmo sem permissão. Combinem antes como e quando soltar. | **Chastity**<br>A device or rule that prevents touching your own genitals or having an orgasm without permission. Agree beforehand how and when to release. | **Castidad**<br>Dispositivo o norma que impide tocarse los genitales o tener un orgasmo sin permiso. Acuerda con tu pareja cómo y cuándo soltar. |
| `item_mummification_encasement` | 🟦 | E | **Mumificação / envolvimento total**<br>Envolver o corpo em filme, fita ou saco. Nunca cubra nariz e boca, não deixe a pessoa sozinha e tenha uma tesoura de segurança à mão. | **Mummification / encasement**<br>Wrapping the body in film, tape or a sack. Never cover the nose and mouth, never leave the person alone, and keep safety shears at hand. | **Momificación / envoltura total**<br>Envolver el cuerpo en film, cinta o saco. Nunca cubras nariz ni boca, no dejes sola a la persona y ten tijeras de seguridad a mano. |
| `item_bondage_duration` | 🟪 | U | **Tempo máximo de contenção**<br>Por quanto tempo você aceita ficar ou deixar alguém contido(a) numa mesma cena. | **Maximum time in restraint**<br>How long you accept being restrained, or restraining someone, in one scene. | **Tiempo máximo de inmovilización**<br>Cuánto tiempo aceptas estar o mantener a alguien inmovilizado(a) en una misma escena. |
| `item_stress_positions` | 🟪 | E | **Posições desconfortáveis**<br>Manter uma posição cansativa ou dolorosa por um tempo combinado. | **Stress positions**<br>Holding a tiring or painful position for an agreed time. | **Posiciones incómodas**<br>Mantener una posición cansada o dolorosa durante un tiempo acordado. |
| `item_mental_bondage` | 🟪 | E | **Bondage mental**<br>Ficar parado(a) só por ordem, sem nada que prenda o corpo. | **Mental bondage**<br>Staying still by command alone, with nothing physically holding you. | **Bondage mental**<br>Quedarse quieto(a) solo por orden, sin nada que sujete el cuerpo. |
| `item_frames_spreaders` | 🟪 | E | **Cruz, tronco e barras afastadoras**<br>Estruturas que prendem o corpo em pé ou mantêm braços e pernas afastados. | **Crosses, stocks and spreader bars**<br>Frames that hold the body upright or keep arms and legs apart. | **Cruz, cepo y barras separadoras**<br>Estructuras que sujetan el cuerpo de pie o mantienen brazos y piernas separados. |
| `item_arm_restraints` | 🟪 | E | **Luvas de restrição, armbinder e camisa de força**<br>Peças que prendem mãos e braços juntos ou fechados. | **Mitts, armbinders and straitjackets**<br>Gear that keeps hands and arms bound together or closed. | **Manoplas, armbinder y camisa de fuerza**<br>Piezas que sujetan manos y brazos juntos o cerrados. |
| `item_hoods_masks` | 🟪 | E | **Capuzes e máscaras**<br>Capuzes, máscaras e máscaras de gás pelo visual e pela sensação da peça. Respiração livre sempre garantida. Isolar os sentidos fica em privação sensorial. | **Hoods and masks**<br>Hoods, masks and gas masks for how they look and feel. Free breathing must always be ensured. Shutting off the senses is under sensory deprivation. | **Capuchas y máscaras**<br>Capuchas, máscaras y máscaras de gas por su aspecto y su sensación. La respiración libre siempre garantizada. Aislar los sentidos está en privación sensorial. |
| `item_nose_hooks` | 🟪 | E | **Ganchos e guias de nariz**<br>Gancho ou guia preso ao nariz para controle e humilhação leve. | **Nose hooks and leads**<br>A hook or lead attached to the nose for control and mild humiliation. | **Ganchos y correas de nariz**<br>Gancho o correa sujeto a la nariz para control y humillación leve. |

### 3.5 `grp_impact_play` — Impact Play (7)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_whip` | 🟦 | E | **Chicote**<br>Chicote de uma cauda, de nove caudas ou cauda de dragão, mais intenso que o flogger. Exige prática: pode cortar a pele e só deve acertar áreas seguras. | **Whip**<br>Single-tail, nine-tail (cat-o'-nine-tails) or dragon-tail whip, more intense than a flogger. Takes practice: it can cut skin and should only strike safe areas. | **Látigo**<br>Látigo de una cola, de nueve colas o de cola de dragón, más intenso que el flogger. Requiere práctica: puede cortar la piel y solo debe golpear zonas seguras. |
| `item_body_slapping` | 🟦 | E | **Tapas no corpo**<br>Tapas com a mão aberta em seios, costas ou barriga. Nádegas e coxas ficam no spanking. | **Body slapping**<br>Open-hand slaps on breasts, back or belly. Buttocks and thighs are under spanking. | **Cachetadas en el cuerpo**<br>Golpes con la mano abierta en pechos, espalda o vientre. Nalgas y muslos están en spanking. |
| `item_genital_slapping` | 🟪 | E | **Tapas na genitália**<br>Tapas leves ou moderados na vulva, no pênis ou nos testículos. | **Genital slapping**<br>Light or moderate slaps on the vulva, penis or testicles. | **Cachetadas en los genitales**<br>Golpes leves o moderados en la vulva, el pene o los testículos. |
| `item_punching_beating` | 🟪 | E | **Socos e surras**<br>Impacto forte com punho ou objeto pesado. Evite cabeça, coluna, rins e articulações. | **Punching and beatings**<br>Hard impact with fists or heavy objects. Avoid head, spine, kidneys and joints. | **Puñetazos y palizas**<br>Impacto fuerte con el puño u objetos pesados. Evita cabeza, columna, riñones y articulaciones. |
| `item_bastinado` | 🟪 | E | **Bastinado**<br>Golpes na sola dos pés com a mão ou um instrumento. | **Bastinado**<br>Strikes to the soles of the feet with the hand or an implement. | **Bastinado**<br>Golpes en las plantas de los pies con la mano o un instrumento. |
| `item_trampling` | 🟪 | E | **Pisoteio**<br>Pisar no corpo da outra pessoa, descalço(a) ou calçado(a), controlando o peso. | **Trampling**<br>Stepping on your partner's body, barefoot or in shoes, controlling the weight. | **Pisoteo**<br>Pisar el cuerpo de la otra persona, descalzo(a) o calzado(a), controlando el peso. |
| `item_wrestling` | 🟪 | E | **Luta livre consensual**<br>Disputa física combinada para dominar a outra pessoa. | **Consensual wrestling**<br>Agreed physical struggle to overpower your partner. | **Lucha consensuada**<br>Forcejeo físico acordado para dominar a la otra persona. |

### 3.6 `grp_sensation_pain` — Sensação e Dor Consensual (12)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_tickling` | 🟦 | E | **Cócegas**<br>Fazer cócegas, com ou sem a pessoa contida. Combine um sinal para parar, mesmo que ela esteja rindo. | **Tickling**<br>Tickling, with or without the person restrained. Agree on a stop signal, even if they are laughing. | **Cosquillas**<br>Hacer cosquillas, con o sin la persona inmovilizada. Acuerda una señal para parar, aunque se esté riendo. |
| `item_sensation_play` | 🟦 | E | **Jogo sensorial**<br>Penas, tecidos, roda de Wartenberg (roda com pontinhas) e outros estímulos na pele, sem dor intensa. | **Sensation play**<br>Feathers, fabrics, Wartenberg wheels (small pin wheels) and other skin sensations, without intense pain. | **Juego sensorial**<br>Plumas, telas, rueda de Wartenberg (rueda con puntitas) y otros estímulos en la piel, sin dolor intenso. |
| `item_pinching_clothespins` | 🟦 | E | **Beliscões e prendedores de roupa**<br>Beliscar ou prender a pele com prendedores de roupa, longe dos mamilos. Solte aos poucos: a dor pode aumentar ao soltar. | **Pinching and clothespins**<br>Pinching or clamping skin with clothespins, away from the nipples. Release gradually: it can hurt more on release. | **Pellizcos y pinzas de ropa**<br>Pellizcar o sujetar la piel con pinzas de ropa, lejos de los pezones. Suéltalas poco a poco: puede doler más al soltar. |
| `item_hair_pulling` | 🟦 | E | **Puxões de cabelo**<br>Puxar o cabelo pela raiz, perto do couro cabeludo, sem tranco no pescoço. | **Hair pulling**<br>Pulling hair from the roots, close to the scalp, without jerking the neck. | **Tirones de pelo**<br>Tirar del pelo desde la raíz, cerca del cuero cabelludo, sin tirones al cuello. |
| `item_gagging` | 🟦 | E | **Reflexo de engasgo (gag reflex)**<br>Provocar o reflexo de engasgo de propósito, com dedos, objeto ou durante o sexo oral. Combine um sinal para parar. | **Gag reflex play**<br>Deliberately triggering the gag reflex with fingers, an object or during oral sex. Agree on a stop signal. | **Reflejo nauseoso (arcadas)**<br>Provocar a propósito el reflejo nauseoso con los dedos, un objeto o durante el sexo oral. Acuerda una señal para parar. |
| `item_genital_torture` | 🟪 | E | **Tortura genital**<br>Dor na genitália com pinças, pesos ou pressão (inclui CBT). | **Genital torture**<br>Pain to the genitals with clamps, weights or pressure (includes CBT). | **Tortura genital**<br>Dolor en los genitales con pinzas, pesos o presión (incluye CBT). |
| `item_breast_torture` | 🟪 | E | **Tortura nos seios**<br>Apertos e amarrações nos seios. Grampos de mamilo e tapas têm pergunta própria. | **Breast torture**<br>Squeezing and binding the breasts. Nipple clamps and slapping have their own questions. | **Tortura de pechos**<br>Apretones y ataduras en los pechos. Las pinzas de pezón y las cachetadas tienen su propia pregunta. |
| `item_cupping` | 🟪 | E | **Ventosas / sucção**<br>Copos de sucção na pele ou nos mamilos, que deixam marcas arroxeadas. | **Cupping / suction**<br>Suction cups on the skin or nipples, which leave purple marks. | **Ventosas / succión**<br>Ventosas en la piel o los pezones, que dejan marcas moradas. |
| `item_abrasion` | 🟪 | E | **Abrasão**<br>Atrito na pele com material áspero, sem chegar a ferir. | **Abrasion**<br>Rubbing the skin with rough material, without breaking it. | **Abrasión**<br>Fricción en la piel con material áspero, sin llegar a herir. |
| `item_knife_play` | 🟪 | E | **Facas e garras sem corte**<br>Passar lâmina ou garras na pele pela sensação e pelo medo, sem cortar. | **Knife and claw play (no cutting)**<br>Running a blade or claws over the skin for sensation and fear, without cutting. | **Cuchillos y garras sin corte**<br>Pasar una hoja o garras por la piel por la sensación y el miedo, sin cortar. |
| `item_stretching` | 🟪 | E | **Dilatação**<br>Dilatar vagina ou ânus aos poucos, com espéculo, ganchos ou brinquedos progressivos. | **Stretching**<br>Gradually stretching the vagina or anus with speculums, hooks or graduated toys. | **Dilatación**<br>Dilatar vagina o ano poco a poco, con espéculo, ganchos o juguetes progresivos. |
| `item_enemas` | 🟪 | E | **Enemas**<br>Introduzir líquido no reto. Só água morna e volume pequeno. | **Enemas**<br>Introducing liquid into the rectum. Only lukewarm water and small amounts. | **Enemas**<br>Introducir líquido en el recto. Solo agua tibia y poca cantidad. |

### 3.7 `grp_domination_power` — Dominação, Submissão e Poder (16)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_begging` | 🟦 | E | **Implorar**<br>Pedir com insistência por toque, orgasmo ou permissão. | **Begging**<br>Pleading for touch, orgasm or permission. | **Suplicar**<br>Pedir con insistencia contacto, un orgasmo o permiso. |
| `item_protocols_rules` | 🟦 | E | **Protocolos e regras**<br>Posturas, formas de falar, olhar e regras de comportamento que a pessoa dominante define, de acordo com o que vocês combinaram. | **Protocols and rules**<br>Postures, ways of speaking, eye contact and behavior rules that the dominant sets, as agreed between you. | **Protocolos y reglas**<br>Posturas, formas de hablar, mirada y reglas de conducta que define la persona dominante, según lo acordado. |
| `item_forced_orgasm` | 🟦 | E | **Orgasmos forçados**<br>Provocar vários orgasmos seguidos, até além do que a pessoa pediria, só dentro do que foi combinado. Pare se ela usar a safeword. | **Forced orgasms**<br>Bringing on repeated orgasms beyond what the person would ask for, only within agreed limits. Stop if the person uses the safeword. | **Orgasmos forzados**<br>Provocar orgasmos seguidos más allá de lo que la persona pediría, solo dentro de lo acordado. Para si la persona usa la safeword. |
| `item_clothing_control` | 🟦 | E | **Controle de roupas e nudez**<br>A pessoa dominante escolhe o que a outra veste ou quando fica nua. | **Clothing and nudity control**<br>The dominant chooses what the other wears or when they are naked. | **Control de ropa y desnudez**<br>La persona dominante elige qué viste la otra o cuándo está desnuda. |
| `item_brat_resistance` | 🟦 | E | **Resistência / brat**<br>A pessoa submissa desafia e provoca de propósito, num jogo combinado, para ser "domada" (brat é quem faz essa provocação). | **Resistance / bratting**<br>The submissive defies and teases on purpose, as an agreed game, in order to be "tamed". | **Resistencia / brat**<br>La persona sumisa desafía y provoca a propósito, en un juego acordado, para ser "domada". |
| `item_symbolic_accessory` | 🟪 | E | **Acessório simbólico de posse**<br>Coleira discreta, pulseira ou anel usado no dia a dia como sinal da dinâmica. | **Symbolic ownership accessory**<br>A discreet collar, bracelet or ring worn daily as a sign of the dynamic. | **Accesorio simbólico de pertenencia**<br>Collar discreto, pulsera o anillo usado a diario como señal de la dinámica. |
| `item_lifestyle_control` | 🟪 | E ⚠️ | **Controle de rotina**<br>Regras sobre comida, sono, exercício ou uso do banheiro. O controle nunca pode pôr a saúde em risco. | **Lifestyle control**<br>Rules about food, sleep, exercise or bathroom use. Control must never put health at risk. | **Control de la rutina**<br>Reglas sobre comida, sueño, ejercicio o uso del baño. El control nunca puede poner en riesgo la salud. |
| `item_crawling` | 🟪 | E | **Rastejar / andar de quatro**<br>Deslocar-se de joelhos ou de quatro por ordem. Use joelheiras ou piso macio. | **Crawling**<br>Moving on knees or all fours on command. Use knee pads or soft flooring. | **Gatear**<br>Desplazarse de rodillas o a cuatro patas por orden. Usa rodilleras o suelo blando. |
| `item_human_furniture` | 🟪 | E | **Móvel ou objeto de arte humano**<br>Servir de mesa, apoio de pés ou peça decorativa, imóvel. | **Human furniture or art**<br>Serving as a table, footrest or decorative piece, holding still. | **Mueble u obra de arte humana**<br>Servir de mesa, reposapiés o pieza decorativa, sin moverse. |
| `item_journaling` | 🟪 | E | **Diário de submissão**<br>Escrever um diário ou relatório para a pessoa dominante. | **Submission journal**<br>Keeping a journal or reports for the dominant. | **Diario de sumisión**<br>Escribir un diario o informes para la persona dominante. |
| `item_hypnosis` | 🟪 | E | **Hipnose erótica**<br>Indução hipnótica ou de transe com gatilhos combinados antes. | **Erotic hypnosis**<br>Hypnotic or trance induction with triggers agreed in advance. | **Hipnosis erótica**<br>Inducción hipnótica o de trance con disparadores acordados antes. |
| `item_competition` | 🟪 | E | **Competições entre submissos(as)**<br>Disputas entre pessoas submissas, ou com a dominante, com prêmio ou castigo. | **Submissive competitions**<br>Contests between submissives, or with the dominant, with a reward or penalty. | **Competiciones entre sumisos(as)**<br>Retos entre personas sumisas, o con la dominante, con premio o castigo. |
| `item_slave_training` | 🟪 | E | **Mestre(a) e escravo(a) (M/s)**<br>Dinâmica Mestre(a)/escravo(a) entre adultos, com treino de obediência. Regras do dia a dia ficam em protocolos. | **Master/slave (M/s)**<br>A Master/slave dynamic between adults, with obedience training. Day-to-day rules are under protocols. | **Amo(a) y esclavo(a) (M/s)**<br>Dinámica Amo(a)/esclavo(a) entre adultos, con entrenamiento de obediencia. Las reglas del día a día están en protocolos. |
| `item_public_discreet_play` | 🟪 | E ⚠️ | **Jogo discreto em público**<br>Ordens ou brinquedos discretos em lugar público. Ninguém de fora percebe ou participa, e não há exposição sexual a terceiros. | **Discreet public play**<br>Discreet commands or toys in a public place. No outsider notices or takes part, and there is no sexual exposure to others. | **Juego discreto en público**<br>Órdenes o juguetes discretos en un lugar público. Nadie ajeno lo nota ni participa, y no hay exposición sexual a terceros. |
| `item_forced_bisexuality` | 🟪 | E ⚠️ | **Bissexualidade combinada**<br>Por ordem combinada antes, interagir com alguém do mesmo gênero. Fora da cena, a orientação de ninguém é imposta. | **Agreed bisexual play**<br>By prior agreement, being ordered to play with someone of the same gender. Outside the scene, no one's orientation is imposed. | **Bisexualidad acordada**<br>Por orden acordada antes, interactuar con alguien del mismo género. Fuera de la escena, no se impone la orientación de nadie. |
| `item_caregiver_little` | 🟪 | E ⚠️ | **Dinâmica cuidador(a)/little (DD/lg)**<br>Dinâmica de cuidado e acolhimento entre adultos, sem qualquer referência a menores de idade. | **Caregiver/little dynamic (DD/lg)**<br>A nurturing, caring dynamic between adults, with no reference whatsoever to minors. | **Dinámica cuidador(a)/little (DD/lg)**<br>Dinámica de cuidado y protección entre adultos, sin ninguna referencia a menores de edad. |

### 3.8 `grp_roleplay_gear` — Vestimenta, Fetiche e Brinquedos (15)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_foot_fetish` | 🟦 | E | **Pés (podolatria)**<br>Admirar, massagear, beijar ou adorar pés. | **Feet (foot fetish)**<br>Admiring, massaging, kissing or worshipping feet. | **Pies (podolatría)**<br>Admirar, masajear, besar o adorar pies. |
| `item_shoes_boots_gloves` | 🟪 | E | **Sapatos, botas e luvas**<br>Atração por calçados e luvas, vestidos ou como objeto de adoração. | **Shoes, boots and gloves**<br>Attraction to footwear and gloves, worn or as objects of worship. | **Zapatos, botas y guantes**<br>Atracción por el calzado y los guantes, puestos o como objeto de adoración. |
| `item_corsets` | 🟪 | E | **Espartilhos**<br>Usar ou ver espartilhos, inclusive para afinar a cintura. | **Corsets**<br>Wearing or seeing corsets, including for waist training. | **Corsés**<br>Usar o ver corsés, también para afinar la cintura. |
| `item_formal_clothing` | 🟪 | E | **Roupa social / formal**<br>Terno, vestido de gala e roupas formais na cena. | **Formal clothing**<br>Suits, evening dresses and formal wear in the scene. | **Ropa formal**<br>Traje, vestido de gala y ropa formal en la escena. |
| `item_zentai` | 🟪 | E | **Zentai**<br>Macacão de tecido elástico que cobre o corpo inteiro, inclusive o rosto. | **Zentai**<br>Stretch-fabric suit covering the whole body, including the face. | **Zentai**<br>Mono de tela elástica que cubre todo el cuerpo, incluida la cara. |
| `item_fur` | 🟪 | E | **Pelagem / peles**<br>Toque e visual de pelúcia ou peles (preferir sintéticas). | **Fur**<br>The touch and look of plush or fur (synthetic preferred). | **Pelaje / pieles**<br>Tacto y estética de peluche o pieles (preferir sintéticas). |
| `item_feminization` | 🟪 | E | **Feminização**<br>Ser tratado(a) no feminino na cena: nome, maquiagem, postura. Vestir a roupa sozinho fica no cross-dressing. | **Feminization**<br>Being treated as feminine in the scene: name, makeup, posture. Just wearing the clothes is under cross-dressing. | **Feminización**<br>Ser tratado(a) en femenino en la escena: nombre, maquillaje, postura. Solo vestir la ropa está en cross-dressing. |
| `item_hands_fetish` | 🟪 | E | **Mãos**<br>Atração por mãos: ver, tocar, beijar ou adorar. | **Hands**<br>Attraction to hands: seeing, touching, kissing or worshipping them. | **Manos**<br>Atracción por las manos: ver, tocar, besar o adorar. |
| `item_oral_fixation` | 🟪 | E | **Fixação oral**<br>Ter a boca ocupada: chupar, morder ou segurar algo com a boca. | **Oral fixation**<br>Keeping the mouth busy: sucking, biting or holding something in it. | **Fijación oral**<br>Tener la boca ocupada: chupar, morder o sostener algo con la boca. |
| `item_shaving` | 🟪 | E | **Barbear / depilar a outra pessoa**<br>Raspar barba ou pelos de alguém como ritual de cuidado ou controle. | **Shaving your partner**<br>Shaving someone's beard or body hair as a ritual of care or control. | **Afeitar / depilar a la otra persona**<br>Rasurar la barba o el vello de alguien como ritual de cuidado o control. |
| `item_food_play` | 🟪 | E | **Brincadeiras com comida**<br>Usar comida no corpo, servir na boca ou comer de forma sensual. | **Food play**<br>Using food on the body, feeding each other or eating sensually. | **Juegos con comida**<br>Usar comida en el cuerpo, dar de comer o comer de forma sensual. |
| `item_mirrors_bells` | 🟪 | E | **Espelhos e sinos na cena**<br>Ver-se no espelho durante a cena ou usar sinos que denunciam o movimento. | **Mirrors and bells in the scene**<br>Watching yourself in a mirror or wearing bells that give away movement. | **Espejos y campanillas en la escena**<br>Verse en el espejo durante la escena o llevar campanillas que delatan el movimiento. |
| `item_smoking` | 🟪 | E ⚠️ | **Fumar (fetiche)**<br>Atração por ver alguém fumar. Sem incentivo ao fumo e respeitando quem não fuma. | **Smoking fetish**<br>Attraction to watching someone smoke. No encouragement to smoke; respect non-smokers. | **Fumar (fetiche)**<br>Atracción por ver fumar a alguien. Sin incentivar el tabaco y respetando a quien no fuma. |
| `item_prop_weapons` | 🟪 | E ⚠️ | **Armas cenográficas**<br>Réplicas ou armas descarregadas usadas como cenário. Nunca arma real carregada. | **Prop weapons**<br>Replicas or unloaded weapons used as props. Never a real loaded weapon. | **Armas de atrezo**<br>Réplicas o armas descargadas usadas como atrezo. Nunca un arma real cargada. |
| `item_diapers` | 🟪 | E ⚠️ | **Fraldas (entre adultos)**<br>Uso de fraldas como fetiche entre adultos, sem qualquer referência a menores de idade. | **Diapers (between adults)**<br>Wearing diapers as a fetish between adults, with no reference whatsoever to minors. | **Pañales (entre adultos)**<br>Uso de pañales como fetiche entre adultos, sin ninguna referencia a menores de edad. |

### 3.9 `grp_breath_edge` — Práticas de Borda e Alto Risco (RACK) (9)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_fire_play` | 🟪 | E | **Fire play / queimaduras**<br>ALERTA RACK (Alto Risco): chama rápida sobre a pele com álcool. Exige treino, extintor e toalha úmida. | **Fire play / burns**<br>RACK WARNING (High Risk): brief flame on the skin using alcohol. Requires training, an extinguisher and a damp towel. | **Fire play / quemaduras**<br>ALERTA RACK (Alto Riesgo): llama breve sobre la piel con alcohol. Requiere formación, extintor y toalla húmeda. |
| `item_sounding` | 🟪 | E | **Sondagem uretral**<br>ALERTA RACK (Alto Risco): inserir sondas esterilizadas na uretra. Risco de infecção e lesão. | **Urethral sounding**<br>RACK WARNING (High Risk): inserting sterile sounds into the urethra. Risk of infection and injury. | **Sondaje uretral**<br>ALERTA RACK (Alto Riesgo): introducir sondas esterilizadas en la uretra. Riesgo de infección y lesión. |
| `item_water_play` | 🟪 | E | **Jogo com água**<br>ALERTA RACK (Alto Risco): afogamento simulado ou contenção sob água. Risco real de aspiração e morte. | **Water play**<br>RACK WARNING (High Risk): simulated drowning or restraint under water. Real risk of aspiration and death. | **Juego con agua**<br>ALERTA RACK (Alto Riesgo): ahogamiento simulado o inmovilización bajo el agua. Riesgo real de aspiración y muerte. |
| `item_permanent_marks` | 🟪 | E | **Marcas permanentes**<br>ALERTA RACK (Alto Risco): branding, escarificação ou tatuagem. Deixa cicatriz para sempre; só com profissional. | **Permanent marks**<br>RACK WARNING (High Risk): branding, scarification or tattooing. Leaves lifelong scars; professionals only. | **Marcas permanentes**<br>ALERTA RACK (Alto Riesgo): branding, escarificación o tatuaje. Deja cicatriz para siempre; solo con profesionales. |
| `item_crying_catharsis` | 🟪 | E | **Choro e catarse**<br>Chegar ao choro durante a cena como alívio emocional. Combine o aftercare antes. | **Crying and catharsis**<br>Reaching tears during the scene as emotional release. Agree on aftercare beforehand. | **Llanto y catarsis**<br>Llegar al llanto durante la escena como liberación emocional. Acuerden el aftercare antes. |
| `item_abandonment` | 🟪 | E | **Abandono temporário**<br>Ficar sozinho(a) e contido(a) por alguns minutos. Nunca sem supervisão por perto. | **Temporary abandonment**<br>Being left alone and restrained for a few minutes. Never without supervision nearby. | **Abandono temporal**<br>Quedarse solo(a) e inmovilizado(a) unos minutos. Nunca sin supervisión cerca. |
| `item_sleep_play` | 🟪 | E ⚠️ | **Sleep play**<br>ALERTA RACK (Alto Risco): iniciar o toque enquanto a pessoa dorme, só com acordo prévio explícito, que pode ser retirado a qualquer momento. | **Sleep play**<br>RACK WARNING (High Risk): starting touch while the person sleeps, only with explicit prior agreement that can be withdrawn at any time. | **Sleep play**<br>ALERTA RACK (Alto Riesgo): iniciar el contacto mientras la persona duerme, solo con acuerdo previo explícito que puede retirarse en cualquier momento. |
| `item_injections` | 🟪 | E ⚠️ | **Injeções**<br>ALERTA RACK (Alto Risco): injeção de soro na pele. É procedimento de saúde: risco de infecção e embolia. | **Injections**<br>RACK WARNING (High Risk): injecting saline under the skin. A medical procedure with risk of infection and embolism. | **Inyecciones**<br>ALERTA RACK (Alto Riesgo): inyección de suero bajo la piel. Es un procedimiento sanitario: riesgo de infección y embolia. |
| `item_human_ashtray` | 🟪 | E ⚠️ | **Servir de cinzeiro**<br>ALERTA RACK (Alto Risco): receber cinzas, com risco real de queimadura. Nunca encostar a brasa na pele. | **Human ashtray**<br>RACK WARNING (High Risk): receiving ash, with real risk of burns. Never touch the ember to the skin. | **Servir de cenicero**<br>ALERTA RACK (Alto Riesgo): recibir ceniza, con riesgo real de quemadura. Nunca acercar la brasa a la piel. |

### 3.10 `grp_group_exhibition` — Grupo, exibição e voyeurismo (8, grupo novo)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_threesome` | 🟦 | E | **Trio (ménage)**<br>Sexo a três, com o acordo de todas as pessoas, em qualquer combinação de gêneros. | **Threesome**<br>Sex with three people, with everyone's agreement, in any gender combination. | **Trío**<br>Sexo entre tres personas, con el acuerdo de todas, en cualquier combinación de géneros. |
| `item_exhibitionism` | 🟦 | E | **Exibicionismo**<br>Ser visto(a) por outras pessoas que consentem, em clube, festa ou on-line. | **Exhibitionism**<br>Being watched by consenting others, at a club, party or online. | **Exhibicionismo**<br>Que otras personas que consienten te vean, en un club, una fiesta u online. |
| `item_voyeurism` | 🟦 | E | **Voyeurismo**<br>Assistir outras pessoas que consentem em ser vistas. | **Voyeurism**<br>Watching others who consent to being watched. | **Voyeurismo**<br>Mirar a otras personas que consienten ser vistas. |
| `item_cuckold_scenes` | 🟦 | E | **Cenas de cuckold / cuckquean**<br>Ver ou saber, com acordo prévio, que a pessoa parceira está com outra, com ou sem humilhação combinada. Cuckquean é a versão em que quem sente isso é uma mulher. | **Cuckold / cuckquean scenes**<br>Watching or knowing, by prior agreement, that your partner is with someone else, with or without agreed humiliation. Cuckquean is the version where the one watching is a woman. | **Escenas de cuckold / cuckquean**<br>Ver o saber, por acuerdo previo, que tu pareja está con otra persona, con o sin humillación pactada. Cuckquean es la versión en la que quien lo vive es una mujer. |
| `item_orgy` | 🟪 | E | **Orgia / sexo em grupo**<br>Sexo com várias pessoas ao mesmo tempo. | **Orgy / group sex**<br>Sex with several people at once. | **Orgía / sexo en grupo**<br>Sexo con varias personas a la vez. |
| `item_gangbang` | 🟪 | E | **Gang bang**<br>Uma pessoa é o foco sexual de três ou mais pessoas. | **Gang bang**<br>One person is the sexual focus of three or more people. | **Gang bang**<br>Una persona es el foco sexual de tres o más personas. |
| `item_glory_hole_anonymity` | 🟪 | E | **Glory hole / parceiro(a) não visto(a)**<br>Contato sexual através de uma barreira, sem ver quem está do outro lado. | **Glory hole / unseen partner**<br>Sexual contact through a barrier, without seeing who is on the other side. | **Glory hole / pareja que no se ve**<br>Contacto sexual a través de una barrera, sin ver quién está al otro lado. |
| `item_bukkake` | 🟪 | E | **Bukkake**<br>Várias pessoas ejaculam sobre uma só. | **Bukkake**<br>Several people ejaculate on one person. | **Bukkake**<br>Varias personas eyaculan sobre una sola. |

### 3.11 `grp_roleplay_scenes` — Cenas de roleplay (14, grupo novo)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_rp_authority` | 🟦 | E | **Figura de autoridade**<br>Cenas entre adultos, como chefe e funcionário(a), professor(a) e aluno(a), ou figura religiosa e fiel. | **Authority figure**<br>Scenes between adults, such as boss and employee, teacher and student, or religious figure and follower. | **Figura de autoridad**<br>Relaciones entre adultos como jefe o jefa y empleado o empleada, profesor o profesora y alumno o alumna, o figura religiosa y fiel. |
| `item_rp_medical` | 🟦 | E | **Cenário médico**<br>Exame, consulta ou hospital encenados, com ou sem instrumentos. Use só objetos limpos, feitos para esse uso. | **Medical scene**<br>Staged exam, appointment or hospital, with or without instruments. Use only clean objects made for this purpose. | **Escenario médico**<br>Examen, consulta u hospital escenificados, con o sin instrumental. Usa solo objetos limpios y pensados para ello. |
| `item_rp_interrogation_prison` | 🟪 | E | **Interrogatório e prisão**<br>Encenação de interrogatório, cela ou carcereiro(a). | **Interrogation and prison**<br>Staged interrogation, cell or jailer. | **Interrogatorio y prisión**<br>Escenificación de interrogatorio, celda o carcelero(a). |
| `item_rp_kidnapping` | 🟪 | E | **Sequestro encenado**<br>Rapto combinado antes, com local, hora e sinal de parada definidos. | **Staged kidnapping**<br>An abduction agreed in advance, with place, time and stop signal defined. | **Secuestro escenificado**<br>Rapto acordado antes, con lugar, hora y señal de parada definidos. |
| `item_rp_blackmail` | 🟪 | E | **Chantagem encenada**<br>Ameaça fictícia como pretexto da cena, sem nenhum dado real envolvido. | **Staged blackmail**<br>A fictional threat as the scene's pretext, with no real information involved. | **Chantaje escenificado**<br>Amenaza ficticia como pretexto de la escena, sin ningún dato real implicado. |
| `item_rp_damsel` | 🟪 | E | **Donzela em perigo / resgate**<br>Uma pessoa é "salva" pela outra num enredo de fantasia. | **Damsel in distress / rescue**<br>One person is "rescued" by the other in a fantasy plot. | **Damisela en apuros / rescate**<br>Una persona es "rescatada" por la otra en una trama de fantasía. |
| `item_rp_auction` | 🟪 | E | **Leilão encenado**<br>A pessoa submissa é "leiloada" ou avaliada numa cena. | **Staged auction**<br>The submissive is "auctioned" or appraised in a scene. | **Subasta escenificada**<br>La persona sumisa es "subastada" o tasada en una escena. |
| `item_rp_paid_lent` | 🟪 | E | **Prostituição / ser cedido(a) (encenado)**<br>Fantasia de "pagar" ou "emprestar" a pessoa, sem dinheiro real nem terceiros sem consentimento. | **Prostitution / being lent out (roleplay)**<br>Fantasy of "paying for" or "lending" the person, with no real money and no unconsenting third parties. | **Prostitución / ser cedido(a) (escenificado)**<br>Fantasía de "pagar" o "prestar" a la persona, sin dinero real ni terceros sin consentimiento. |
| `item_rp_ritual` | 🟪 | E | **Iniciação / ritual**<br>Cerimônia encenada de iniciação ou oferenda. | **Initiation / ritual**<br>A staged initiation or offering ceremony. | **Iniciación / ritual**<br>Ceremonia escenificada de iniciación u ofrenda. |
| `item_rp_living_doll` | 🟪 | E | **Boneca viva**<br>Ficar imóvel e sem reação, sendo vestido(a), posado(a) e usado(a) como boneca. | **Living doll**<br>Staying still and unresponsive while being dressed, posed and used like a doll. | **Muñeca viviente**<br>Quedarse inmóvil y sin reacción, siendo vestido(a), colocado(a) y usado(a) como una muñeca. |
| `item_rp_breeding` | 🟪 | E | **Fantasia de engravidar**<br>Falar ou encenar a ideia de engravidar. Só fantasia: a contracepção real é outro acordo. | **Breeding fantasy**<br>Talking about or acting out getting pregnant. Fantasy only: real contraception is a separate agreement. | **Fantasía de embarazo**<br>Hablar o escenificar la idea de quedar embarazada. Solo fantasía: la anticoncepción real es otro acuerdo. |
| `item_rp_free_use` | 🟪 | E | **Free use**<br>Disponibilidade sexual combinada em momentos definidos, sem pedido prévio a cada vez. | **Free use**<br>Agreed sexual availability at set times, without asking each time. | **Free use**<br>Disponibilidad sexual acordada en momentos definidos, sin pedirlo cada vez. |
| `item_rp_age_play` | 🟪 | E ⚠️ | **Ageplay / regressão entre adultos**<br>Interpretar uma idade diferente da sua, entre adultos e sem qualquer referência a menores de idade. | **Ageplay / regression between adults**<br>Playing an age different from your own, between adults and with no reference whatsoever to minors. | **Ageplay / regresión entre adultos**<br>Interpretar una edad distinta de la propia, entre adultos y sin ninguna referencia a menores de edad. |
| `item_rp_raceplay` | 🟪 | E ⚠️ | **Raceplay**<br>Encenação entre adultos que usa diferenças de origem ou etnia, combinada em detalhe. Não autoriza ofensa fora da cena. | **Raceplay**<br>Roleplay between adults that uses differences in origin or ethnicity, agreed in detail. It does not permit offense outside the scene. | **Raceplay**<br>Escenificación entre adultos que usa diferencias de origen o etnia, acordada en detalle. No autoriza ofensas fuera de la escena. |

### 3.12 `grp_body_fluids` — Fluidos corporais (9, grupo novo)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_cum_play` | 🟦 | E | **Jogos com sêmen**<br>Ejaculação no corpo, no rosto ou na boca, e engolir. Combine testagem e barreiras antes: há risco de ISTs. | **Cum play**<br>Ejaculation on the body, face or in the mouth, and swallowing. Agree on testing and barriers beforehand: there is STI risk. | **Juegos con semen**<br>Eyaculación en el cuerpo, la cara o la boca, y tragar. Acuerda antes pruebas y barreras: hay riesgo de ITS. |
| `item_spit_saliva` | 🟪 | E | **Saliva / cuspir**<br>Cuspir na pessoa ou na boca dela, ou brincar com saliva. | **Spit / saliva**<br>Spitting on your partner or into their mouth, or playing with saliva. | **Saliva / escupir**<br>Escupir a la persona o en su boca, o jugar con saliva. |
| `item_sweat_scent` | 🟪 | E | **Suor e cheiros**<br>Atração pelo suor e pelos cheiros naturais do corpo. | **Sweat and scent**<br>Attraction to sweat and natural body odors. | **Sudor y olores**<br>Atracción por el sudor y los olores naturales del cuerpo. |
| `item_vaginal_fluids` | 🟪 | E | **Lubrificação vaginal / squirt**<br>Contato com a lubrificação vaginal e a ejaculação feminina. | **Vaginal fluids / squirting**<br>Contact with vaginal lubrication and female ejaculation. | **Fluidos vaginales / squirt**<br>Contacto con la lubricación vaginal y la eyaculación femenina. |
| `item_watersports` | 🟪 | E | **Chuva dourada (urina)**<br>Urinar sobre a outra pessoa ou receber. Evite rosto e feridas abertas. | **Watersports (urine)**<br>Urinating on your partner or receiving it. Avoid the face and open wounds. | **Lluvia dorada (orina)**<br>Orinar sobre la otra persona o recibirlo. Evita la cara y las heridas abiertas. |
| `item_lactation` | 🟪 | E | **Lactação**<br>Atração por seios lactantes e leite materno, entre adultos. | **Lactation**<br>Attraction to lactating breasts and breast milk, between adults. | **Lactancia**<br>Atracción por pechos lactantes y leche materna, entre adultos. |
| `item_menstruation` | 🟪 | E | **Menstruação**<br>Sexo ou contato durante a menstruação. Combine testagem de ISTs. | **Menstruation**<br>Sex or contact during menstruation. Agree on STI testing. | **Menstruación**<br>Sexo o contacto durante la menstruación. Acuerden pruebas de ITS. |
| `item_scat` | 🟪 | E ⚠️ | **Scat (fezes)**<br>ALERTA RACK (Alto Risco): contato com fezes. Alto risco de infecção; nunca ingerir nem levar a mucosas. | **Scat (feces)**<br>RACK WARNING (High Risk): contact with feces. High risk of infection; never ingest or bring near mucous membranes. | **Scat (heces)**<br>ALERTA RACK (Alto Riesgo): contacto con heces. Alto riesgo de infección; nunca ingerir ni llevar a mucosas. |
| `item_vomit` | 🟪 | E ⚠️ | **Vômito**<br>ALERTA RACK (Alto Risco): provocar ou ter contato com vômito. Risco de aspiração e de lesão no esôfago. | **Vomit**<br>RACK WARNING (High Risk): inducing or contact with vomit. Risk of aspiration and esophageal injury. | **Vómito**<br>ALERTA RACK (Alto Riesgo): provocar o tener contacto con vómito. Riesgo de aspiración y de lesión en el esófago. |

### 3.13 `grp_attraction_fantasy` — Atração física e fantasia (9, grupo novo)

| ID | V | Tipo | pt-BR | en-US | es-ES |
|---|---|---|---|---|---|
| `item_attraction_body_types` | 🟪 | M | **Tipos de corpo que atraem você**<br>Marque os que atraem. Não é exigência nem filtro sobre ninguém. | **Body types that attract you**<br>Check the ones you find attractive. Not a requirement or a filter on anyone. | **Tipos de cuerpo que te atraen**<br>Marca los que te atraen. No es una exigencia ni un filtro sobre nadie. |
| `item_attraction_body_features` | 🟪 | M | **Características físicas que atraem você**<br>Marque as que atraem. | **Physical features that attract you**<br>Check the ones you find attractive. | **Rasgos físicos que te atraen**<br>Marca los que te atraen. |
| `item_attraction_hair` | 🟪 | M | **Cabelo e barba que atraem você**<br>Marque os que atraem. | **Hair and beards that attract you**<br>Check the ones you find attractive. | **Pelo y barba que te atraen**<br>Marca los que te atraen. |
| `item_attraction_older_partners` | 🟪 | E | **Pessoas mais velhas**<br>Atração por parceiros(as) com bem mais idade que você. | **Older partners**<br>Attraction to partners much older than you. | **Personas mayores**<br>Atracción por parejas con bastante más edad que tú. |
| `item_attraction_amputees` | 🟪 | E ⚠️ | **Pessoas com amputação**<br>Atração por pessoas com amputação, sempre com respeito à pessoa por inteiro. | **People with amputations**<br>Attraction to people with amputations, always respecting the whole person. | **Personas con amputación**<br>Atracción por personas con amputación, siempre con respeto a la persona en su totalidad. |
| `item_fantasy_creatures` | 🟪 | E | **Fantasia não humana**<br>Furry, monstros, alienígenas e tentáculos, na imaginação, em desenho ou em cosplay. | **Non-human fantasy**<br>Furries, monsters, aliens and tentacles, as fantasy, art or costume. | **Fantasía no humana**<br>Furry, monstruos, alienígenas y tentáculos, en fantasía, dibujo o disfraz. |
| `item_fantasy_transformation` | 🟪 | E | **Fantasia de transformação**<br>Personagem que vira outra pessoa ou criatura; inclui troca de corpos. | **Transformation fantasy**<br>A character becoming another person or creature; includes body swapping. | **Fantasía de transformación**<br>Personaje que se convierte en otra persona o criatura; incluye intercambio de cuerpos. |
| `item_fantasy_futanari` | 🟪 | E | **Futanari**<br>Personagens femininas com genitália masculina, em fantasia ou arte. | **Futanari**<br>Female characters with male genitals, in fantasy or art. | **Futanari**<br>Personajes femeninos con genitales masculinos, en fantasía o arte. |
| `item_fantasy_vore` | 🟪 | E | **Vore**<br>Fantasia de engolir ou ser engolido(a) por um ser. Só ficção. | **Vore**<br>Fantasy of swallowing or being swallowed by a creature. Fiction only. | **Vore**<br>Fantasía de tragar o ser tragado(a) por un ser. Solo ficción. |

---

## 4. Opções das perguntas de escolha

Chave i18n em `options.<opt_id>` nas três culturas. Nenhuma opção tem "Outro" livre, exceto onde indicado (`allowOtherOption: true`).

### 4.1 `item_safer_sex_barriers` (U, `allowOtherOption: false`)

| ID | pt-BR | en-US | es-ES |
|---|---|---|---|
| `opt_ssb_always_barriers` | Sempre com preservativo ou barreira | Always with condoms or barriers | Siempre con preservativo o barrera |
| `opt_ssb_fluid_bonded` | Sem barreira só com parceria fixa e testagem em dia | No barriers only with a steady partner and up-to-date testing | Sin barrera solo con pareja estable y pruebas al día |
| `opt_ssb_test_before` | Quero ver teste recente antes | I want to see a recent test first | Quiero ver una prueba reciente antes |
| `opt_ssb_talk_first` | Prefiro conversar caso a caso | I'd rather discuss case by case | Prefiero hablarlo en cada caso |

### 4.2 `item_bondage_duration` (U, `allowOtherOption: false`)

| ID | pt-BR | en-US | es-ES |
|---|---|---|---|
| `opt_bd_up_to_1h` | Até 1 hora | Up to 1 hour | Hasta 1 hora |
| `opt_bd_1h_3h` | De 1 a 3 horas | 1 to 3 hours | De 1 a 3 horas |
| `opt_bd_3h_12h` | De 3 a 12 horas (com pausas) | 3 to 12 hours (with breaks) | De 3 a 12 horas (con pausas) |

### 4.3 `item_attraction_body_types` (M, `allowOtherOption: true`)

| ID | pt-BR | en-US | es-ES |
|---|---|---|---|
| `opt_abt_slim` | Corpo magro | Slim | Delgado |
| `opt_abt_toned` | Corpo malhado / musculoso | Toned / muscular | Musculado |
| `opt_abt_fat` | Corpo gordo | Fat | Gordo |
| `opt_abt_tall` | Pessoa alta | Tall | Alta |
| `opt_abt_short` | Pessoa baixa | Short | Baja |
| `opt_abt_any` | Todos os corpos | All bodies | Todos los cuerpos |

### 4.4 `item_attraction_body_features` (M, `allowOtherOption: true`)

| ID | pt-BR | en-US | es-ES |
|---|---|---|---|
| `opt_abf_small_breasts` | Seios pequenos | Small breasts | Pechos pequeños |
| `opt_abf_large_breasts` | Seios grandes | Large breasts | Pechos grandes |
| `opt_abf_small_penis` | Pênis pequeno | Small penis | Pene pequeño |
| `opt_abf_large_penis` | Pênis grande | Large penis | Pene grande |
| `opt_abf_body_hair` | Pelos no corpo | Body hair | Vello corporal |
| `opt_abf_pubic_hair` | Pelos pubianos | Pubic hair | Vello púbico |
| `opt_abf_tattoos` | Tatuagens | Tattoos | Tatuajes |
| `opt_abf_piercings` | Piercings | Piercings | Piercings |
| `opt_abf_body_mods` | Outras modificações corporais | Other body modifications | Otras modificaciones corporales |

### 4.5 `item_attraction_hair` (M, `allowOtherOption: true`)

| ID | pt-BR | en-US | es-ES |
|---|---|---|---|
| `opt_ah_long_hair` | Cabelo longo | Long hair | Pelo largo |
| `opt_ah_short_hair` | Cabelo curto | Short hair | Pelo corto |
| `opt_ah_shaved_head` | Cabeça raspada | Shaved head | Cabeza rapada |
| `opt_ah_colored_hair` | Cabelo colorido | Colored hair | Pelo de colores |
| `opt_ah_clean_shaven` | Sem barba | Clean-shaven | Sin barba |
| `opt_ah_short_beard` | Barba curta | Short beard | Barba corta |
| `opt_ah_long_beard` | Barba longa | Long beard | Barba larga |

---

## 5. Conferência

| Grupo | 🟦 | 🟪 | ⚠️ | Total |
|---|---|---|---|---|
| `grp_safety_health` | 3 | 1 | 0 | 4 |
| `grp_affection_general` | 4 | 3 | 0 | 7 |
| `grp_sexual_acts` | 7 | 8 | 0 | 15 |
| `grp_bondage_restraint` | 3 | 7 | 0 | 10 |
| `grp_impact_play` | 2 | 5 | 0 | 7 |
| `grp_sensation_pain` | 5 | 7 | 0 | 12 |
| `grp_domination_power` | 5 | 11 | 4 | 16 |
| `grp_roleplay_gear` | 1 | 14 | 3 | 15 |
| `grp_breath_edge` | 0 | 9 | 3 | 9 |
| `grp_group_exhibition` | 4 | 4 | 0 | 8 |
| `grp_roleplay_scenes` | 2 | 12 | 2 | 14 |
| `grp_body_fluids` | 1 | 8 | 2 | 9 |
| `grp_attraction_fantasy` | 0 | 9 | 1 | 9 |
| **Total** | **37** | **98** | **15** | **135** |

Opções novas: 4 + 3 + 6 + 9 + 7 = **29**. Chaves i18n novas por cultura: 135 rótulos + 135 tooltips + 29 opções + 5 títulos + 5 descrições de grupo = **309**.
