# Termos faltantes para complementar a Edição Completa

> Feature: **Modo Sim / Talvez / Não (Edição Simplificada)** · Kink Consent Manager (KCM)  
> Levantamento de 27/12/2026 (horário de Brasília). Somente documentação: nenhum arquivo de `frontend/` ou `backend/` foi alterado.

## 1. Como a varredura foi feita

- **Fonte principal:** `https://app.kinkchecklist.com/try` ("Try the checklist"). A página é uma SPA (React/Vite). O HTML inicial não traz as perguntas; elas vêm da API pública do próprio site (Supabase REST, tabela `activities` com `categories`).
- **Extração real:** foram baixados o bundle `index-Av2U_DgT.js` e os chunks `Try-Bs7Syozw.js`, `ActivityList-Cd2-IkJG.js` e `use-activities-gMZJsa45.js`. O código de `getActivitiesWithCategories()` mostra o filtro aplicado pela página: exclui nomes que começam com `[MERGED]` e exclui a lista fixa `Anal Toys`, `Body worship`, `Bondage - All day/multi day`, `Massage`, `Gor Slave Training (positions)`, `Chores (domestic service)`, `Age play (not pedophilia)`, `Bathroom Use Control` e `Dildos - Oral`.
- **Conferência visual:** a mesma página foi renderizada com Chrome headless (`--dump-dom`). Os contadores por categoria exibidos na tela batem exatamente com a extração (ex.: "Dominance and Submission · All (127)", "Sexual Practices · All (75)", "Bondage · All (91)"). O card mostra título, badge da categoria, descrição, botões **No / Maybe / Yes**, **Skip** e **More options**.
- **Complemento:** `https://kinkchecklist.com/yes-no-maybe-list` e `https://kinkchecklist.com/public-activities` (títulos "510+ Activities" / "510+ Kinks") repetem o mesmo catálogo: 508 dos 518 nomes aparecem literalmente no HTML e os outros 10 são variações de grafia ou o item sinalizado "Bestiality (sex with animals)"; `/list-of-kinks` responde 404. O site público não acrescenta termos relevantes.
- **KCM:** `frontend/src/assets/schemas/checklist-v1-complete.json` (idêntico ao catálogo embutido do backend) e `frontend/src/assets/i18n/questions/en-US.json` / `pt-BR.json`.
- **Critério de cruzamento:** título exato, sinônimos e equivalência semântica (incluindo variantes de material, tamanho ou intensidade da mesma prática, ex.: "Gags - Ball", "Gags - Tape" → `item_gag`). Quando a descrição do KCM já cita a variante (ex.: "penis rings" em `item_gear_toys_vibrators`), o termo foi considerado existente. Os casos limítrofes estão anotados na coluna "Tipo de correspondência" e na seção 6.

## 2. Resumo numérico

| Métrica | Valor |
|---|---:|
| Atividades na tabela pública do site | 527 |
| Excluídas pelo filtro da página (lista fixa de 9 nomes) | 9 |
| **Perguntas exibidas em "Try the checklist"** | **518** |
| Categorias do site | 15 |
| **Já existem no KCM** (exato, sinônimo ou equivalência semântica) | **452** |
| — mapeadas para perguntas de escala (`scale_matrix`) do KCM | 444 |
| — mapeadas para perguntas sem escala do KCM (escolha única) | 8 |
| Perguntas distintas do KCM alcançadas pelo cruzamento | 143 de 185 |
| **Faltam no KCM** (itens da fonte) | **66** |
| — conceitos distintos depois de juntar duplicatas da fonte | 59 |
| — recomendados para **não** incluir (bestialidade, sinalizada pela própria fonte) | 1 |

Distribuição por categoria da fonte:

| Categoria (app.kinkchecklist.com) | Total | Já existem | Faltam |
|---|---:|---:|---:|
| Bodily Fluids and Functions | 17 | 14 | 3 |
| Bondage | 91 | 84 | 7 |
| Dominance and Submission | 127 | 100 | 27 |
| Fetishes | 19 | 17 | 2 |
| Humiliation | 18 | 15 | 3 |
| Impact/Sensation Play | 61 | 57 | 4 |
| Marking | 4 | 3 | 1 |
| Non-monogamy | 7 | 5 | 2 |
| Role Play | 22 | 17 | 5 |
| Sado-Masochism | 38 | 38 | 0 |
| Sensation Play | 1 | 1 | 0 |
| Service & Restricted/Controlled Behavior | 26 | 23 | 3 |
| Sexual Practices | 75 | 68 | 7 |
| Uncategorized | 1 | 0 | 1 |
| Voyeurism/Exhibitionism | 11 | 10 | 1 |
| **Total** | **518** | **452** | **66** |

> Observação: o texto de SEO da página diz "Rate 130+ activities", mas o catálogo real carregado hoje tem **518** atividades. Os números acima vêm do catálogo real, não do texto de marketing.

## 3. Perguntas do KCM hoje

| Tipo | Edição Completa | Edição Mínima |
|---|---:|---:|
| `scale_matrix` (escala 0..5) | 166 | 45 |
| `multiple_choice` | 8 | 4 |
| `single_choice` | 9 | 0 |
| `restricted_text` | 2 | 2 |
| **Total** | **185** | **51** |

A Edição Simplificada proposta usa **somente as 166 perguntas `scale_matrix`** da Edição Completa (158 com papel duplo e 8 de papel único em "Grupo, Exibição & Voyeurismo").

## 4. Termos que já existem no KCM (tabela resumida)

| # | Termo na fonte | Categoria da fonte | `id` no KCM | Título no KCM (en-US) | Tipo no KCM | Correspondência |
|---:|---|---|---|---|---|---|
| 1 | Creampie | Bodily Fluids and Functions | `item_rp_breeding` | Breeding | `scale_matrix` | equivalente semântico (ejaculação dentro do corpo) |
| 2 | Cum - In ass | Bodily Fluids and Functions | `item_rp_breeding` | Breeding | `scale_matrix` | equivalente semântico (ejaculação interna) |
| 3 | Cum - In mouth | Bodily Fluids and Functions | `item_cum_play` | Cum play | `scale_matrix` | variante (na boca/engolir) |
| 4 | Cum - In vagina | Bodily Fluids and Functions | `item_rp_breeding` | Breeding | `scale_matrix` | equivalente semântico (ejaculação interna) |
| 5 | Cum - On body | Bodily Fluids and Functions | `item_cum_play` | Cum play | `scale_matrix` | variante (no corpo) |
| 6 | Cutting - Blood play | Bodily Fluids and Functions | `item_blood_cutting` | Bloodplay & cutting | `scale_matrix` | equivalente |
| 7 | Golden showers (urinate on) | Bodily Fluids and Functions | `item_watersports` | Watersports (urine) | `scale_matrix` | equivalente |
| 8 | Injections (Saline) | Bodily Fluids and Functions | `item_injections` | Injections | `scale_matrix` | equivalente |
| 9 | Milking (made to produce breast milk) | Bodily Fluids and Functions | `item_lactation` | Lactation | `scale_matrix` | equivalente (lactação induzida) |
| 10 | Pearl necklace (cum on chest/throat) | Bodily Fluids and Functions | `item_cum_play` | Cum play | `scale_matrix` | variante (no peito/pescoço) |
| 11 | Pearl shower (cum on face) | Bodily Fluids and Functions | `item_cum_play` | Cum play | `scale_matrix` | variante (no rosto) |
| 12 | Rimming (oral/anal play) | Bodily Fluids and Functions | `item_rimming` | Rimming | `scale_matrix` | equivalente |
| 13 | Scat (brown showers) | Bodily Fluids and Functions | `item_scat` | Scat (feces) | `scale_matrix` | equivalente |
| 14 | Swallowing semen | Bodily Fluids and Functions | `item_cum_play` | Cum play | `scale_matrix` | variante (engolir) |
| 15 | Arm & leg sleeves (armbinders) | Bondage | `item_arm_restraints` | Mitts, armbinders and straitjackets | `scale_matrix` | equivalente |
| 16 | Arms | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante (braços) |
| 17 | Arms Restraint | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante (braços) |
| 18 | Blindfolding | Bondage | `item_blindfold` | Blindfold | `scale_matrix` | equivalente |
| 19 | Blindfolds | Bondage | `item_blindfold` | Blindfold | `scale_matrix` | equivalente |
| 20 | Bondage - Heavy | Bondage | `item_full_body_bondage` | Full-body bondage | `scale_matrix` | equivalente (bondage pesado) |
| 21 | Bondage - Light | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | equivalente (bondage leve) |
| 22 | Bondage Opera Gloves | Bondage | `item_arm_restraints` | Mitts, armbinders and straitjackets | `scale_matrix` | variante (luvas de bondage) |
| 23 | Bondage Public, under clothing | Bondage | `item_public_discreet_play` | Discreet public play | `scale_matrix` | equivalente (bondage discreto sob a roupa) |
| 24 | Bondage Restraints | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | genérico de contenção |
| 25 | Bondage Sensory Deprivation | Bondage | `item_sensory_deprivation` | Sensory deprivation | `scale_matrix` | equivalente |
| 26 | Bondage Shibari | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | equivalente |
| 27 | Bondage With Soft Restraints | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante (contenção macia) |
| 28 | Bondage Wrist Cuffs | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante (punhos) |
| 29 | Breast bondage | Bondage | `item_breast_torture` | Breast torture | `scale_matrix` | equivalente (a descrição do KCM inclui amarrar os seios) |
| 30 | Cages/Cells/Closets - Locked inside | Bondage | `item_cage_confinement` | Cage or confinement | `scale_matrix` | equivalente |
| 31 | Chastity Devices | Bondage | `item_chastity` | Chastity | `scale_matrix` | equivalente |
| 32 | Chastity device/belts | Bondage | `item_chastity` | Chastity | `scale_matrix` | equivalente |
| 33 | Chest Harness | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante (arnês de peito) |
| 34 | Cockrings | Bondage | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | a descrição do KCM cita anéis penianos |
| 35 | Collar Locking | Bondage | `item_symbolic_accessory` | Symbolic ownership accessory | `scale_matrix` | equivalente (coleira com cadeado) |
| 36 | Collars - Worn in private | Bondage | `item_collar_leash` | Collar & leash | `scale_matrix` | variante (privado) |
| 37 | Collars - Worn in public | Bondage | `item_symbolic_accessory` | Symbolic ownership accessory | `scale_matrix` | variante (coleira em público) |
| 38 | Containment (Caging / Cells) | Bondage | `item_cage_confinement` | Cage or confinement | `scale_matrix` | equivalente |
| 39 | Cotton Rope | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante de material |
| 40 | Cuffs - Handcuff Style | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante |
| 41 | Cuffs - Leather | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante |
| 42 | Cuffs - Metal | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante |
| 43 | Duration | Bondage | `item_bondage_duration` | Maximum time in restraint | `single_choice` | equivalente (pergunta de escolha única no KCM) |
| 44 | Ear plugs (sound deprivation) | Bondage | `item_sensory_deprivation` | Sensory deprivation | `scale_matrix` | variante (audição) |
| 45 | Full Body | Bondage | `item_full_body_bondage` | Full-body bondage | `scale_matrix` | equivalente |
| 46 | Full head hoods | Bondage | `item_hoods_masks` | Hoods and masks | `scale_matrix` | equivalente |
| 47 | Gags - Ball | Bondage | `item_gag` | Gag | `scale_matrix` | variante citada na descrição do KCM |
| 48 | Gags - Bit | Bondage | `item_gag` | Gag | `scale_matrix` | variante citada na descrição do KCM |
| 49 | Gags - Cloth | Bondage | `item_gag` | Gag | `scale_matrix` | variante citada na descrição do KCM |
| 50 | Gags - Inflatable | Bondage | `item_gag` | Gag | `scale_matrix` | variante citada na descrição do KCM |
| 51 | Gags - Phallic | Bondage | `item_gag` | Gag | `scale_matrix` | variante |
| 52 | Gags - Ring | Bondage | `item_gag` | Gag | `scale_matrix` | variante citada na descrição do KCM |
| 53 | Gags - Rubber | Bondage | `item_gag` | Gag | `scale_matrix` | variante |
| 54 | Gags - Tape | Bondage | `item_gag` | Gag | `scale_matrix` | variante citada na descrição do KCM |
| 55 | Genital Bondage | Bondage | `item_genital_torture` | Genital torture | `scale_matrix` | equivalente semântico |
| 56 | Handcuffs | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante |
| 57 | Harnessing - Leather | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante (arnês de couro) |
| 58 | Harnessing - Rope | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante (arnês de corda) |
| 59 | Hemp Rope | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante de material |
| 60 | Immobilisation | Bondage | `item_full_body_bondage` | Full-body bondage | `scale_matrix` | equivalente (imobilização) |
| 61 | Intricate Rope / Shibari | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | equivalente |
| 62 | Leash | Bondage | `item_collar_leash` | Collar & leash | `scale_matrix` | equivalente |
| 63 | Leather restraints | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante de material |
| 64 | Legs | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante (pernas/tornozelos citados no KCM) |
| 65 | Manacles & Irons | Bondage | `item_cuffs_light` | Cuffs & light restraint | `scale_matrix` | variante (algemas/ferros) |
| 66 | Mental Bondage | Bondage | `item_mental_bondage` | Mental bondage | `scale_matrix` | título equivalente |
| 67 | Mouth bits | Bondage | `item_gag` | Gag | `scale_matrix` | variante (bridão) |
| 68 | Mummification | Bondage | `item_mummification_encasement` | Mummification / encasement | `scale_matrix` | equivalente |
| 69 | Muzzles | Bondage | `item_gag` | Gag | `scale_matrix` | a descrição do KCM cita focinheira |
| 70 | Nose Hooks | Bondage | `item_nose_hooks` | Nose hooks and leads | `scale_matrix` | equivalente |
| 71 | Nose Leashes | Bondage | `item_nose_hooks` | Nose hooks and leads | `scale_matrix` | equivalente |
| 72 | Nylon Rope | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante de material |
| 73 | Public bondage, under clothing | Bondage | `item_public_discreet_play` | Discreet public play | `scale_matrix` | equivalente |
| 74 | Restraint 0-1 hour | Bondage | `item_bondage_duration` | Maximum time in restraint | `single_choice` | variante de duração (escolha única no KCM) |
| 75 | Restraint 3+ hours | Bondage | `item_bondage_duration` | Maximum time in restraint | `single_choice` | variante de duração (escolha única no KCM) |
| 76 | Restraint full day or overnight | Bondage | `item_bondage_duration` | Maximum time in restraint | `single_choice` | variante de duração (escolha única no KCM) |
| 77 | Restraint multi-day | Bondage | `item_bondage_duration` | Maximum time in restraint | `single_choice` | variante de duração (escolha única no KCM) |
| 78 | Rope | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | equivalente |
| 79 | Rope Bondage | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | equivalente |
| 80 | Rope Play | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | equivalente |
| 81 | Rope body harness | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante |
| 82 | Rope bondage - Japanese Style | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | equivalente |
| 83 | Rope bondage - Simple | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | variante |
| 84 | Shibari | Bondage | `item_rope_shibari` | Rope bondage (Shibari / Kinbaku) | `scale_matrix` | equivalente |
| 85 | Sleep sacks | Bondage | `item_mummification_encasement` | Mummification / encasement | `scale_matrix` | a descrição do KCM inclui saco |
| 86 | Slings | Bondage | `item_suspension_bondage` | Suspension bondage | `scale_matrix` | equivalente semântico (tipoias/suportes) |
| 87 | Spreader Bars | Bondage | `item_frames_spreaders` | Crosses, stocks and spreader bars | `scale_matrix` | equivalente |
| 88 | Stocks (head & hands) | Bondage | `item_frames_spreaders` | Crosses, stocks and spreader bars | `scale_matrix` | equivalente |
| 89 | Straight jackets | Bondage | `item_arm_restraints` | Mitts, armbinders and straitjackets | `scale_matrix` | equivalente |
| 90 | Stress Positions | Bondage | `item_stress_positions` | Stress positions | `scale_matrix` | título equivalente |
| 91 | Suspension | Bondage | `item_suspension_bondage` | Suspension bondage | `scale_matrix` | equivalente |
| 92 | Suspension (Sex Swing) | Bondage | `item_special_positions` | Special positions | `scale_matrix` | a descrição do KCM cita sex swing |
| 93 | Suspension - Horizontal | Bondage | `item_suspension_bondage` | Suspension bondage | `scale_matrix` | variante |
| 94 | Suspension - Inverted | Bondage | `item_suspension_bondage` | Suspension bondage | `scale_matrix` | variante |
| 95 | Suspension - Upright | Bondage | `item_suspension_bondage` | Suspension bondage | `scale_matrix` | variante |
| 96 | Suspension Bondage | Bondage | `item_suspension_bondage` | Suspension bondage | `scale_matrix` | equivalente |
| 97 | multi-day | Bondage | `item_chastity` | Chastity | `scale_matrix` | a descrição da fonte fala em castidade prolongada |
| 98 | short term | Bondage | `item_chastity` | Chastity | `scale_matrix` | a descrição da fonte fala em castidade temporária |
| 99 | 24 Hours a Day/7 Days a Week | Dominance and Submission | `item_ds_dynamic` | D/s dynamic (Scene or 24/7) | `scale_matrix` | o título do KCM inclui 24/7 |
| 100 | Animal Play (pet, dog, horse, etc) | Dominance and Submission | `item_pet_play` | Pet play | `scale_matrix` | equivalente |
| 101 | Bedroom Only Control | Dominance and Submission | `item_ds_dynamic` | D/s dynamic (Scene or 24/7) | `scale_matrix` | a descrição do KCM inclui dinâmica limitada à cena |
| 102 | Begging | Dominance and Submission | `item_begging` | Begging | `scale_matrix` | título equivalente |
| 103 | Behavior Restriction | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | equivalente semântico |
| 104 | Being a sex slave | Dominance and Submission | `item_slave_training` | Master/slave (M/s) | `scale_matrix` | equivalente semântico (M/s) |
| 105 | Being prostituted | Dominance and Submission | `item_rp_paid_lent` | Prostitution / being lent out (roleplay) | `scale_matrix` | equivalente |
| 106 | Blackmail | Dominance and Submission | `item_rp_blackmail` | Staged blackmail | `scale_matrix` | equivalente |
| 107 | Body Modification | Dominance and Submission | `item_permanent_marks` | Permanent marks | `scale_matrix` | equivalente (tatuagem, piercing, escarificação) |
| 108 | Body Pose / Position Protocol | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | a descrição do KCM cita posturas |
| 109 | Body Weight Control | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita alimentação |
| 110 | Body control | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | equivalente semântico (controle do corpo) |
| 111 | Boot Blacking / shoe shining | Dominance and Submission | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | a descrição do KCM cita engraxar botas |
| 112 | Chastity | Dominance and Submission | `item_chastity` | Chastity | `scale_matrix` | título equivalente |
| 113 | Chauffeuring | Dominance and Submission | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | a descrição do KCM cita dirigir |
| 114 | Clothing Chosen | Dominance and Submission | `item_clothing_control` | Clothing and nudity control | `scale_matrix` | equivalente |
| 115 | Collar (private) | Dominance and Submission | `item_collar_leash` | Collar & leash | `scale_matrix` | variante |
| 116 | Collar (public) | Dominance and Submission | `item_symbolic_accessory` | Symbolic ownership accessory | `scale_matrix` | variante (coleira em público) |
| 117 | Collar (semi-private / events) | Dominance and Submission | `item_symbolic_accessory` | Symbolic ownership accessory | `scale_matrix` | variante |
| 118 | Collar and Leash | Dominance and Submission | `item_collar_leash` | Collar & leash | `scale_matrix` | título equivalente |
| 119 | Competition | Dominance and Submission | `item_competition` | Submissive competitions | `scale_matrix` | equivalente |
| 120 | Consensual Non-consent | Dominance and Submission | `item_cnc_roleplay` | Consensual Non-Con (CNC) | `scale_matrix` | equivalente |
| 121 | Corsets (trained waist reduction) | Dominance and Submission | `item_corsets` | Corsets | `scale_matrix` | a descrição do KCM inclui treino de cintura |
| 122 | Crawling | Dominance and Submission | `item_crawling` | Crawling | `scale_matrix` | título equivalente |
| 123 | Cuckold Scenes | Dominance and Submission | `item_cuckold_scenes` | Cuckold / cuckquean scenes | `scale_matrix` | equivalente |
| 124 | Cum Eating | Dominance and Submission | `item_cum_play` | Cum play | `scale_matrix` | variante (comer sêmen) |
| 125 | Day to Day Control | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | equivalente semântico (controle do dia a dia) |
| 126 | Discipline | Dominance and Submission | `item_consensual_discipline` | Consensual discipline & punishment | `scale_matrix` | equivalente |
| 127 | Discreet Public Play (less obvious to others) | Dominance and Submission | `item_public_discreet_play` | Discreet public play | `scale_matrix` | equivalente |
| 128 | Erotic Dance (Audience) | Dominance and Submission | `item_stripping` | Striptease and erotic dance | `scale_matrix` | variante (dança para plateia) |
| 129 | Erotic Dance (Private) | Dominance and Submission | `item_stripping` | Striptease and erotic dance | `scale_matrix` | equivalente |
| 130 | Exercise Requirements | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita exercício |
| 131 | Eye Contact Restriction | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | a descrição do KCM cita contato visual |
| 132 | Face Sitting | Dominance and Submission | `item_face_sitting` | Face-sitting | `scale_matrix` | título equivalente |
| 133 | Feet / Leg | Dominance and Submission | `item_foot_fetish` | Foot fetish | `scale_matrix` | equivalente |
| 134 | Food Chosen | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita alimentação |
| 135 | Forced Bi-Sexuality | Dominance and Submission | `item_forced_bisexuality` | Agreed bisexual play | `scale_matrix` | equivalente |
| 136 | Forced Crossdressing | Dominance and Submission | `item_gear_cross_dressing` | Cross-dressing | `scale_matrix` | equivalente |
| 137 | Forced Exercise | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita exercício |
| 138 | Forced Nudity | Dominance and Submission | `item_clothing_control` | Clothing and nudity control | `scale_matrix` | a descrição do KCM inclui quando fica nu |
| 139 | Forced Orgasms | Dominance and Submission | `item_forced_orgasm` | Forced orgasms | `scale_matrix` | equivalente |
| 140 | Genuflecting | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | postura de reverência coberta por protocolos |
| 141 | Honorifics | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | a descrição do KCM cita formas de falar |
| 142 | Humiliation | Dominance and Submission | `item_verbal_humiliation` | Consensual verbal humiliation | `scale_matrix` | equivalente genérico |
| 143 | Insults | Dominance and Submission | `item_verbal_humiliation` | Consensual verbal humiliation | `scale_matrix` | variante |
| 144 | Journal / Blogging Duty | Dominance and Submission | `item_journaling` | Submission journal | `scale_matrix` | equivalente |
| 145 | Kneeling | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | postura coberta por protocolos (crawling é separado) |
| 146 | Loaned to Others for Service | Dominance and Submission | `item_rp_paid_lent` | Prostitution / being lent out (roleplay) | `scale_matrix` | a descrição do KCM inclui "emprestar" a pessoa |
| 147 | Loaned to Others for Sex | Dominance and Submission | `item_rp_paid_lent` | Prostitution / being lent out (roleplay) | `scale_matrix` | equivalente |
| 148 | Marking | Dominance and Submission | `item_visible_marks` | Visible marks on the body | `single_choice` | equivalente (pergunta de escolha única no KCM) |
| 149 | Master/Mistress/slave | Dominance and Submission | `item_slave_training` | Master/slave (M/s) | `scale_matrix` | equivalente |
| 150 | Micromanaging | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | equivalente semântico |
| 151 | Micromanaging (Clothing) | Dominance and Submission | `item_clothing_control` | Clothing and nudity control | `scale_matrix` | equivalente |
| 152 | Micromanaging (Food) | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita alimentação |
| 153 | Obedience | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente semântico (obediência) |
| 154 | Orders | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente semântico (ordens) |
| 155 | Orgasm Control / Denial | Dominance and Submission | `item_orgasm_control` | Orgasm control & denial | `scale_matrix` | equivalente |
| 156 | Pegging | Dominance and Submission | `item_strap_on_pegging` | Strap-on / pegging | `scale_matrix` | equivalente |
| 157 | Pet Play | Dominance and Submission | `item_pet_play` | Pet play | `scale_matrix` | título equivalente |
| 158 | Power Exchange | Dominance and Submission | `item_ds_dynamic` | D/s dynamic (Scene or 24/7) | `scale_matrix` | equivalente |
| 159 | Power Exchange Protocols | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente |
| 160 | Power Exchange Roleplay | Dominance and Submission | `item_ds_dynamic` | D/s dynamic (Scene or 24/7) | `scale_matrix` | equivalente semântico |
| 161 | Power exchange / Protocol | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente |
| 162 | Protocols | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente |
| 163 | Protocols (High) | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | variante (protocolo alto) |
| 164 | Punishment Dynamic | Dominance and Submission | `item_consensual_discipline` | Consensual discipline & punishment | `scale_matrix` | equivalente |
| 165 | Ravishment Play (Group) | Dominance and Submission | `item_cnc_roleplay` | Consensual Non-Con (CNC) | `scale_matrix` | variante em grupo |
| 166 | Ravishment Play (Rape Play) | Dominance and Submission | `item_cnc_roleplay` | Consensual Non-Con (CNC) | `scale_matrix` | equivalente |
| 167 | Reprimands | Dominance and Submission | `item_consensual_discipline` | Consensual discipline & punishment | `scale_matrix` | equivalente |
| 168 | Ritual | Dominance and Submission | `item_rp_ritual` | Initiation / ritual | `scale_matrix` | equivalente |
| 169 | Ritual and Ceremony | Dominance and Submission | `item_rp_ritual` | Initiation / ritual | `scale_matrix` | equivalente |
| 170 | Rules | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente |
| 171 | Sensory deprivation | Dominance and Submission | `item_sensory_deprivation` | Sensory deprivation | `scale_matrix` | título equivalente |
| 172 | Service | Dominance and Submission | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | equivalente |
| 173 | Service Submission | Dominance and Submission | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | equivalente |
| 174 | Serving as Art | Dominance and Submission | `item_human_furniture` | Human furniture or art | `scale_matrix` | a descrição do KCM inclui peça decorativa |
| 175 | Serving as Ashtray | Dominance and Submission | `item_human_ashtray` | Human ashtray | `scale_matrix` | equivalente |
| 176 | Serving as Furniture | Dominance and Submission | `item_human_furniture` | Human furniture or art | `scale_matrix` | equivalente |
| 177 | Serving as a candleholder | Dominance and Submission | `item_human_furniture` | Human furniture or art | `scale_matrix` | variante (castiçal humano) |
| 178 | Serving others | Dominance and Submission | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | variante (servir outras pessoas) |
| 179 | Sexual deprivation (long term) | Dominance and Submission | `item_orgasm_control` | Orgasm control & denial | `scale_matrix` | equivalente semântico (abstinência imposta) |
| 180 | Sexual deprivation (short term) | Dominance and Submission | `item_orgasm_control` | Orgasm control & denial | `scale_matrix` | equivalente semântico |
| 181 | Slave Auctions | Dominance and Submission | `item_rp_auction` | Staged auction | `scale_matrix` | equivalente |
| 182 | Slave Positions | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | posturas cobertas por protocolos |
| 183 | Sleeping Conditions Chosen | Dominance and Submission | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita sono |
| 184 | Slutty Clothing (Private) | Dominance and Submission | `item_gear_lingerie_stockings` | Lingerie, stockings & heels | `scale_matrix` | equivalente semântico (roupa provocante) |
| 185 | Speech Restriction / Protocol | Dominance and Submission | `item_protocols_rules` | Protocols and rules | `scale_matrix` | a descrição do KCM cita formas de falar |
| 186 | Standing in corner | Dominance and Submission | `item_consensual_discipline` | Consensual discipline & punishment | `scale_matrix` | variante de punição |
| 187 | Struggling / Resistance | Dominance and Submission | `item_brat_resistance` | Resistance / bratting | `scale_matrix` | equivalente |
| 188 | Symbolic Jewellery | Dominance and Submission | `item_symbolic_accessory` | Symbolic ownership accessory | `scale_matrix` | equivalente |
| 189 | Tasks | Dominance and Submission | `item_consensual_discipline` | Consensual discipline & punishment | `scale_matrix` | a descrição do KCM cita tarefas |
| 190 | Tea Service | Dominance and Submission | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | a descrição do KCM cita servir bebidas |
| 191 | Total Power Exchange | Dominance and Submission | `item_ds_dynamic` | D/s dynamic (Scene or 24/7) | `scale_matrix` | equivalente semântico (TPE) |
| 192 | Training | Dominance and Submission | `item_slave_training` | Master/slave (M/s) | `scale_matrix` | a descrição do KCM cita treinamento de obediência |
| 193 | Verbal Humiliation (Private) | Dominance and Submission | `item_verbal_humiliation` | Consensual verbal humiliation | `scale_matrix` | variante (privado) |
| 194 | Worship | Dominance and Submission | `item_body_worship` | Body worship | `scale_matrix` | equivalente |
| 195 | pussy | Dominance and Submission | `item_body_worship` | Body worship | `scale_matrix` | a descrição da fonte: adoração da vulva |
| 196 | with other subs/slaves | Dominance and Submission | `item_competition` | Submissive competitions | `scale_matrix` | a descrição da fonte: competir com outras pessoas submissas |
| 197 | with others | Dominance and Submission | `item_competition` | Submissive competitions | `scale_matrix` | a descrição da fonte: competir com outras pessoas |
| 198 | with self | Dominance and Submission | `item_competition` | Submissive competitions | `scale_matrix` | a descrição da fonte: competir consigo |
| 199 | Boot worship | Fetishes | `item_shoes_boots_gloves` | Shoes, boots and gloves | `scale_matrix` | a descrição do KCM inclui adoração de calçados |
| 200 | Cock worship | Fetishes | `item_body_worship` | Body worship | `scale_matrix` | a descrição do KCM cita genitais |
| 201 | Corsets | Fetishes | `item_corsets` | Corsets | `scale_matrix` | título equivalente |
| 202 | Cross dressing | Fetishes | `item_gear_cross_dressing` | Cross-dressing | `scale_matrix` | equivalente |
| 203 | Diapers | Fetishes | `item_diapers` | Diapers (between adults) | `scale_matrix` | equivalente |
| 204 | Feet | Fetishes | `item_foot_fetish` | Foot fetish | `scale_matrix` | equivalente |
| 205 | Foot worship | Fetishes | `item_foot_fetish` | Foot fetish | `scale_matrix` | equivalente |
| 206 | Gas Masks | Fetishes | `item_hoods_masks` | Hoods and masks | `scale_matrix` | a descrição do KCM cita máscaras de gás |
| 207 | High heel worship | Fetishes | `item_shoes_boots_gloves` | Shoes, boots and gloves | `scale_matrix` | equivalente |
| 208 | High heels (wearing) | Fetishes | `item_gear_lingerie_stockings` | Lingerie, stockings & heels | `scale_matrix` | o título do KCM inclui saltos |
| 209 | Leather (wearing) | Fetishes | `item_gear_leather` | Leather gear | `scale_matrix` | equivalente |
| 210 | Leather clothing | Fetishes | `item_gear_leather` | Leather gear | `scale_matrix` | equivalente |
| 211 | Lingerie (wearing) | Fetishes | `item_gear_lingerie_stockings` | Lingerie, stockings & heels | `scale_matrix` | equivalente |
| 212 | Masks | Fetishes | `item_hoods_masks` | Hoods and masks | `scale_matrix` | equivalente |
| 213 | Pussy worship | Fetishes | `item_body_worship` | Body worship | `scale_matrix` | a descrição do KCM cita genitais |
| 214 | Rubber/latex clothing (wearing) | Fetishes | `item_gear_latex` | Latex & rubber | `scale_matrix` | equivalente |
| 215 | Slutty clothing | Fetishes | `item_gear_lingerie_stockings` | Lingerie, stockings & heels | `scale_matrix` | equivalente semântico |
| 216 | Forced dressing | Humiliation | `item_clothing_control` | Clothing and nudity control | `scale_matrix` | equivalente |
| 217 | Forced feminization | Humiliation | `item_feminization` | Feminization | `scale_matrix` | equivalente |
| 218 | Forced homosexuality | Humiliation | `item_forced_bisexuality` | Agreed bisexual play | `scale_matrix` | equivalente semântico |
| 219 | Forced servitude | Humiliation | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | equivalente |
| 220 | Humiliation in private | Humiliation | `item_verbal_humiliation` | Consensual verbal humiliation | `scale_matrix` | variante (privado) |
| 221 | Lecturing for misbehaviors | Humiliation | `item_consensual_discipline` | Consensual discipline & punishment | `scale_matrix` | a descrição do KCM cita sermão |
| 222 | Objectification (art, furniture...) | Humiliation | `item_human_furniture` | Human furniture or art | `scale_matrix` | equivalente |
| 223 | Public exposure | Humiliation | `item_exhibitionism` | Exhibitionism | `scale_matrix` | equivalente semântico |
| 224 | Sexy clothing (private) | Humiliation | `item_gear_lingerie_stockings` | Lingerie, stockings & heels | `scale_matrix` | equivalente semântico |
| 225 | Shaving (body hair) | Humiliation | `item_shaving` | Shaving your partner | `scale_matrix` | equivalente |
| 226 | Shaving head hair | Humiliation | `item_shaving` | Shaving your partner | `scale_matrix` | variante (cabeça) |
| 227 | Shaving or depilation of body hair | Humiliation | `item_shaving` | Shaving your partner | `scale_matrix` | equivalente |
| 228 | Spitting | Humiliation | `item_spit_saliva` | Spit / saliva | `scale_matrix` | equivalente |
| 229 | Standing in corner (punishment) | Humiliation | `item_consensual_discipline` | Consensual discipline & punishment | `scale_matrix` | variante de punição |
| 230 | Verbal humiliation | Humiliation | `item_verbal_humiliation` | Consensual verbal humiliation | `scale_matrix` | equivalente |
| 231 | Anal Beads / Balls | Impact/Sensation Play | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | a descrição do KCM cita bolas anais |
| 232 | Anal Hook | Impact/Sensation Play | `item_stretching` | Stretching | `scale_matrix` | a descrição do KCM cita ganchos |
| 233 | Anal Plugs | Impact/Sensation Play | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | equivalente |
| 234 | Ball Crushers | Impact/Sensation Play | `item_genital_torture` | Genital torture | `scale_matrix` | variante |
| 235 | Bells | Impact/Sensation Play | `item_mirrors_bells` | Mirrors and bells in the scene | `scale_matrix` | equivalente |
| 236 | Breast whipping | Impact/Sensation Play | `item_body_slapping` | Body slapping | `scale_matrix` | variante (chicotear seios) |
| 237 | Canes | Impact/Sensation Play | `item_cane` | Cane | `scale_matrix` | equivalente |
| 238 | Caning - English | Impact/Sensation Play | `item_cane` | Cane | `scale_matrix` | variante |
| 239 | Caning - Sensation | Impact/Sensation Play | `item_cane` | Cane | `scale_matrix` | variante |
| 240 | Cat-O-Nine-Tails | Impact/Sensation Play | `item_whip` | Whip | `scale_matrix` | a descrição do KCM cita chicotinho de nove tiras |
| 241 | Claws | Impact/Sensation Play | `item_knife_play` | Knife and claw play (no cutting) | `scale_matrix` | a descrição do KCM cita garras |
| 242 | Clothespins | Impact/Sensation Play | `item_pinching_clothespins` | Pinching and clothespins | `scale_matrix` | equivalente |
| 243 | Clubs | Impact/Sensation Play | `item_punching_beating` | Punching and beatings | `scale_matrix` | a descrição do KCM cita objetos pesados |
| 244 | Crops | Impact/Sensation Play | `item_crop` | Riding crop | `scale_matrix` | equivalente |
| 245 | Dildos | Impact/Sensation Play | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | a descrição do KCM cita dildos |
| 246 | Dragon Tails | Impact/Sensation Play | `item_whip` | Whip | `scale_matrix` | a descrição do KCM cita dragon tail |
| 247 | E-Stim Kits | Impact/Sensation Play | `item_electro_stimulation` | Electro-stimulation (E-stim) | `scale_matrix` | equivalente |
| 248 | Face Slapping | Impact/Sensation Play | `item_face_slapping` | Face slapping | `scale_matrix` | equivalente |
| 249 | Feathers / Ticklers | Impact/Sensation Play | `item_sensation_play` | Sensation play | `scale_matrix` | a descrição do KCM cita penas |
| 250 | Floggers | Impact/Sensation Play | `item_flogger` | Flogger | `scale_matrix` | equivalente |
| 251 | Genital Weights | Impact/Sensation Play | `item_genital_torture` | Genital torture | `scale_matrix` | a descrição do KCM cita pesos |
| 252 | Knives | Impact/Sensation Play | `item_knife_play` | Knife and claw play (no cutting) | `scale_matrix` | equivalente |
| 253 | Labia Clamps | Impact/Sensation Play | `item_genital_torture` | Genital torture | `scale_matrix` | a descrição do KCM cita grampos |
| 254 | Leather straps | Impact/Sensation Play | `item_paddle` | Paddle | `scale_matrix` | variante (tiras de couro) |
| 255 | Mirrors | Impact/Sensation Play | `item_mirrors_bells` | Mirrors and bells in the scene | `scale_matrix` | equivalente |
| 256 | Nipple Clamps – Adjustable | Impact/Sensation Play | `item_nipple_clamps` | Nipple clamps | `scale_matrix` | variante citada no KCM |
| 257 | Nipple Clamps – Clover | Impact/Sensation Play | `item_nipple_clamps` | Nipple clamps | `scale_matrix` | variante citada no KCM |
| 258 | Nipple Weights | Impact/Sensation Play | `item_nipple_clamps` | Nipple clamps | `scale_matrix` | variante citada no KCM |
| 259 | Nipple toys | Impact/Sensation Play | `item_nipple_clamps` | Nipple clamps | `scale_matrix` | equivalente |
| 260 | Paddles | Impact/Sensation Play | `item_paddle` | Paddle | `scale_matrix` | equivalente |
| 261 | Pussy kicking | Impact/Sensation Play | `item_genital_slapping` | Genital slapping | `scale_matrix` | variante |
| 262 | Pussy punching | Impact/Sensation Play | `item_genital_torture` | Genital torture | `scale_matrix` | variante |
| 263 | Pussy spanking | Impact/Sensation Play | `item_genital_slapping` | Genital slapping | `scale_matrix` | equivalente |
| 264 | Pussy whipping | Impact/Sensation Play | `item_genital_slapping` | Genital slapping | `scale_matrix` | variante |
| 265 | Riding crops | Impact/Sensation Play | `item_crop` | Riding crop | `scale_matrix` | equivalente |
| 266 | Scratching with nails | Impact/Sensation Play | `item_scratching` | Scratching | `scale_matrix` | equivalente |
| 267 | Scrotum Parachutes / Stretchers | Impact/Sensation Play | `item_genital_torture` | Genital torture | `scale_matrix` | variante (esticar escroto) |
| 268 | Single Tail Whips | Impact/Sensation Play | `item_whip` | Whip | `scale_matrix` | equivalente |
| 269 | Slappers / Straps | Impact/Sensation Play | `item_paddle` | Paddle | `scale_matrix` | variante |
| 270 | Spanking | Impact/Sensation Play | `item_spanking_manual` | Manual spanking (Open hand) | `scale_matrix` | equivalente |
| 271 | Spanking - Hairbrush | Impact/Sensation Play | `item_paddle` | Paddle | `scale_matrix` | variante (escova de cabelo) |
| 272 | Spanking - Hand | Impact/Sensation Play | `item_spanking_manual` | Manual spanking (Open hand) | `scale_matrix` | equivalente |
| 273 | Spanking - Leather slappers | Impact/Sensation Play | `item_paddle` | Paddle | `scale_matrix` | variante |
| 274 | Spanking - Over The Knee | Impact/Sensation Play | `item_spanking_manual` | Manual spanking (Open hand) | `scale_matrix` | variante (sobre o colo) |
| 275 | Spanking - Wooden paddles | Impact/Sensation Play | `item_paddle` | Paddle | `scale_matrix` | variante |
| 276 | Strap-On Harnesses | Impact/Sensation Play | `item_strap_on_pegging` | Strap-on / pegging | `scale_matrix` | equivalente |
| 277 | Strapping - Full body beating | Impact/Sensation Play | `item_punching_beating` | Punching and beatings | `scale_matrix` | equivalente |
| 278 | Stroking (lightly) | Impact/Sensation Play | `item_sensory_massage` | Sensory massage | `scale_matrix` | equivalente semântico (toque leve) |
| 279 | Urethral Sounds | Impact/Sensation Play | `item_sounding` | Urethral sounding | `scale_matrix` | equivalente |
| 280 | Vaginal Hook | Impact/Sensation Play | `item_stretching` | Stretching | `scale_matrix` | a descrição do KCM cita ganchos |
| 281 | Vibrators - Insertable | Impact/Sensation Play | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | variante citada no KCM |
| 282 | Vibrators – Wands | Impact/Sensation Play | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | variante citada no KCM |
| 283 | Violet Wands | Impact/Sensation Play | `item_electro_stimulation` | Electro-stimulation (E-stim) | `scale_matrix` | variante (violet wand) |
| 284 | Wartenberg Pinwheels | Impact/Sensation Play | `item_sensation_play` | Sensation play | `scale_matrix` | a descrição do KCM cita rodinhas de Wartenberg |
| 285 | Whipping - Cat o' 9 tails | Impact/Sensation Play | `item_whip` | Whip | `scale_matrix` | equivalente |
| 286 | Whipping - Flogger | Impact/Sensation Play | `item_flogger` | Flogger | `scale_matrix` | equivalente |
| 287 | Whipping - Single tail | Impact/Sensation Play | `item_whip` | Whip | `scale_matrix` | equivalente |
| 288 | Scarification (cutting, making scars) | Marking | `item_permanent_marks` | Permanent marks | `scale_matrix` | a descrição do KCM cita escarificação |
| 289 | Tattoo/Branding as Sign of Ownership | Marking | `item_permanent_marks` | Permanent marks | `scale_matrix` | equivalente |
| 290 | Tattooing (inking) | Marking | `item_permanent_marks` | Permanent marks | `scale_matrix` | a descrição do KCM cita tatuagem |
| 291 | Fantasy gang rape | Non-monogamy | `item_cnc_roleplay` | Consensual Non-Con (CNC) | `scale_matrix` | variante em grupo |
| 292 | Group play - Multiple men "gang bang" | Non-monogamy | `item_gangbang` | Gang bang | `scale_matrix` | equivalente |
| 293 | Group play - Multiple women & men | Non-monogamy | `item_orgy` | Orgy / group sex | `scale_matrix` | equivalente |
| 294 | Group play - Orgy | Non-monogamy | `item_orgy` | Orgy / group sex | `scale_matrix` | equivalente |
| 295 | Shared (given to another only temp) | Non-monogamy | `item_rp_paid_lent` | Prostitution / being lent out (roleplay) | `scale_matrix` | equivalente |
| 296 | Animal roleplay | Role Play | `item_pet_play` | Pet play | `scale_matrix` | equivalente |
| 297 | Fantasy abandonment | Role Play | `item_abandonment` | Temporary abandonment | `scale_matrix` | equivalente |
| 298 | Fear play | Role Play | `item_fear_play` | Fear play | `scale_matrix` | título equivalente |
| 299 | Gang bang | Role Play | `item_gangbang` | Gang bang | `scale_matrix` | equivalente |
| 300 | Human puppy-dog play | Role Play | `item_pet_play` | Pet play | `scale_matrix` | variante (puppy) |
| 301 | Infantilism (baby play) | Role Play | `item_rp_age_play` | Ageplay / regression between adults | `scale_matrix` | equivalente (entre adultos) |
| 302 | Initiation rites | Role Play | `item_rp_ritual` | Initiation / ritual | `scale_matrix` | equivalente |
| 303 | Interrogation | Role Play | `item_rp_interrogation_prison` | Interrogation and prison | `scale_matrix` | equivalente |
| 304 | Kidnapping | Role Play | `item_rp_kidnapping` | Staged kidnapping | `scale_matrix` | equivalente |
| 305 | Medical scenes | Role Play | `item_rp_medical` | Medical scene | `scale_matrix` | equivalente |
| 306 | Pony play | Role Play | `item_pet_play` | Pet play | `scale_matrix` | variante (pônei) |
| 307 | Prison scenes | Role Play | `item_rp_interrogation_prison` | Interrogation and prison | `scale_matrix` | equivalente |
| 308 | Prostitution fantasy | Role Play | `item_rp_paid_lent` | Prostitution / being lent out (roleplay) | `scale_matrix` | equivalente |
| 309 | Rape | Role Play | `item_cnc_roleplay` | Consensual Non-Con (CNC) | `scale_matrix` | equivalente |
| 310 | Religious scenes | Role Play | `item_rp_authority` | Authority figure | `scale_matrix` | a descrição do KCM inclui figura religiosa |
| 311 | Schoolroom scenes | Role Play | `item_rp_authority` | Authority figure | `scale_matrix` | a descrição do KCM inclui professor e aluno |
| 312 | Total Power Exchange (TPE) | Role Play | `item_ds_dynamic` | D/s dynamic (Scene or 24/7) | `scale_matrix` | equivalente semântico (TPE) |
| 313 | Abrasion | Sado-Masochism | `item_abrasion` | Abrasion | `scale_matrix` | título equivalente |
| 314 | Bastinado (feet torture) | Sado-Masochism | `item_bastinado` | Foot whipping | `scale_matrix` | equivalente |
| 315 | Biting | Sado-Masochism | `item_biting` | Biting | `scale_matrix` | título equivalente |
| 316 | Branding | Sado-Masochism | `item_permanent_marks` | Permanent marks | `scale_matrix` | a descrição do KCM cita branding |
| 317 | Breast torture w/pins-clips, etc. | Sado-Masochism | `item_breast_torture` | Breast torture | `scale_matrix` | equivalente |
| 318 | Breath Play | Sado-Masochism | `item_breathplay_choking` | Breathplay / Choking | `scale_matrix` | equivalente |
| 319 | Bruising | Sado-Masochism | `item_visible_marks` | Visible marks on the body | `single_choice` | equivalente semântico (hematomas; escolha única no KCM) |
| 320 | Choking | Sado-Masochism | `item_breathplay_choking` | Breathplay / Choking | `scale_matrix` | equivalente |
| 321 | Choking – Arterial | Sado-Masochism | `item_breathplay_choking` | Breathplay / Choking | `scale_matrix` | variante |
| 322 | Choking – Windpipe | Sado-Masochism | `item_breathplay_choking` | Breathplay / Choking | `scale_matrix` | variante |
| 323 | Cupping / Suction | Sado-Masochism | `item_cupping` | Cupping / suction | `scale_matrix` | equivalente |
| 324 | Cutting | Sado-Masochism | `item_blood_cutting` | Bloodplay & cutting | `scale_matrix` | equivalente |
| 325 | Dilation – Anal | Sado-Masochism | `item_stretching` | Stretching | `scale_matrix` | variante (anal) |
| 326 | Dilation – Vaginal | Sado-Masochism | `item_stretching` | Stretching | `scale_matrix` | variante (vaginal) |
| 327 | Electric Play | Sado-Masochism | `item_electro_stimulation` | Electro-stimulation (E-stim) | `scale_matrix` | equivalente |
| 328 | Enemas | Sado-Masochism | `item_enemas` | Enemas | `scale_matrix` | título equivalente |
| 329 | Fire Play | Sado-Masochism | `item_fire_play` | Fire play / burns | `scale_matrix` | equivalente |
| 330 | Gagging | Sado-Masochism | `item_gagging` | Gag reflex play | `scale_matrix` | equivalente |
| 331 | Gagging (fingers or similar means) | Sado-Masochism | `item_gagging` | Gag reflex play | `scale_matrix` | variante |
| 332 | Gagging During Oral | Sado-Masochism | `item_gagging` | Gag reflex play | `scale_matrix` | variante |
| 333 | Genital Torture | Sado-Masochism | `item_genital_torture` | Genital torture | `scale_matrix` | título equivalente |
| 334 | Hair Pulling | Sado-Masochism | `item_hair_pulling` | Hair pulling | `scale_matrix` | título equivalente |
| 335 | Hot Wax Play | Sado-Masochism | `item_hot_wax` | Hot wax | `scale_matrix` | equivalente |
| 336 | Ice / Cold Play | Sado-Masochism | `item_ice_play` | Ice & temperature play | `scale_matrix` | equivalente |
| 337 | Knife Play (non-cutting) | Sado-Masochism | `item_knife_play` | Knife and claw play (no cutting) | `scale_matrix` | equivalente |
| 338 | Nipple Torture | Sado-Masochism | `item_nipple_clamps` | Nipple clamps | `scale_matrix` | equivalente semântico |
| 339 | Piercing | Sado-Masochism | `item_play_piercing` | Needles / Play piercing | `scale_matrix` | equivalente |
| 340 | Pinching | Sado-Masochism | `item_pinching_clothespins` | Pinching and clothespins | `scale_matrix` | equivalente |
| 341 | Punching / Beating | Sado-Masochism | `item_punching_beating` | Punching and beatings | `scale_matrix` | equivalente |
| 342 | Pussy/cunt slapping / whipping | Sado-Masochism | `item_genital_slapping` | Genital slapping | `scale_matrix` | equivalente |
| 343 | Scratching | Sado-Masochism | `item_scratching` | Scratching | `scale_matrix` | título equivalente |
| 344 | Sexual Asphyxiation | Sado-Masochism | `item_breathplay_choking` | Breathplay / Choking | `scale_matrix` | variante |
| 345 | Smothering | Sado-Masochism | `item_breathplay_choking` | Breathplay / Choking | `scale_matrix` | variante (sufocamento) |
| 346 | Tickling | Sado-Masochism | `item_tickling` | Tickling | `scale_matrix` | título equivalente |
| 347 | Trampling | Sado-Masochism | `item_trampling` | Trampling | `scale_matrix` | título equivalente |
| 348 | Verbal Abuse | Sado-Masochism | `item_verbal_humiliation` | Consensual verbal humiliation | `scale_matrix` | equivalente |
| 349 | Water Torture | Sado-Masochism | `item_water_play` | Water play | `scale_matrix` | equivalente |
| 350 | Wrestling | Sado-Masochism | `item_wrestling` | Consensual wrestling | `scale_matrix` | equivalente |
| 351 | Sensory Play | Sensation Play | `item_sensation_play` | Sensation play | `scale_matrix` | equivalente |
| 352 | Auctioned for charity | Service & Restricted/Controlled Behavior | `item_rp_auction` | Staged auction | `scale_matrix` | equivalente |
| 353 | Bathroom use control (permission) | Service & Restricted/Controlled Behavior | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita uso do banheiro |
| 354 | Chauffeuring (driving) | Service & Restricted/Controlled Behavior | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | a descrição do KCM cita dirigir |
| 355 | Chores (domestic service/housework) | Service & Restricted/Controlled Behavior | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | equivalente |
| 356 | Chosen clothing for | Service & Restricted/Controlled Behavior | `item_clothing_control` | Clothing and nudity control | `scale_matrix` | equivalente |
| 357 | Chosen food for | Service & Restricted/Controlled Behavior | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita alimentação |
| 358 | Contract slave | Service & Restricted/Controlled Behavior | `item_slave_training` | Master/slave (M/s) | `scale_matrix` | equivalente semântico (contrato M/s) |
| 359 | Daily diary | Service & Restricted/Controlled Behavior | `item_journaling` | Submission journal | `scale_matrix` | equivalente |
| 360 | Erotic dancing | Service & Restricted/Controlled Behavior | `item_stripping` | Striptease and erotic dance | `scale_matrix` | equivalente |
| 361 | Exercise - Forced/required | Service & Restricted/Controlled Behavior | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita exercício |
| 362 | Following orders | Service & Restricted/Controlled Behavior | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente semântico |
| 363 | Hypnotism | Service & Restricted/Controlled Behavior | `item_hypnosis` | Erotic hypnosis | `scale_matrix` | equivalente |
| 364 | Learned postures | Service & Restricted/Controlled Behavior | `item_protocols_rules` | Protocols and rules | `scale_matrix` | a descrição do KCM cita posturas |
| 365 | Pedicures & foot massages | Service & Restricted/Controlled Behavior | `item_foot_fetish` | Foot fetish | `scale_matrix` | variante (cuidado dos pés) |
| 366 | Restrictive rules on behaviour | Service & Restricted/Controlled Behavior | `item_protocols_rules` | Protocols and rules | `scale_matrix` | equivalente |
| 367 | Rituals | Service & Restricted/Controlled Behavior | `item_rp_ritual` | Initiation / ritual | `scale_matrix` | equivalente |
| 368 | Serving as a maid | Service & Restricted/Controlled Behavior | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | variante (empregada) |
| 369 | Serving other Doms (supervised only) | Service & Restricted/Controlled Behavior | `item_domestic_servitude` | Domestic servitude | `scale_matrix` | variante (servir outros dominantes) |
| 370 | Speech restrictions (when, what, to whom) | Service & Restricted/Controlled Behavior | `item_protocols_rules` | Protocols and rules | `scale_matrix` | a descrição do KCM cita formas de falar |
| 371 | Uniform (wearing) | Service & Restricted/Controlled Behavior | `item_gear_uniforms_costumes` | Uniforms & costumes | `scale_matrix` | equivalente |
| 372 | Washroom restrictions | Service & Restricted/Controlled Behavior | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita uso do banheiro |
| 373 | Wearing symbolic jewelry | Service & Restricted/Controlled Behavior | `item_symbolic_accessory` | Symbolic ownership accessory | `scale_matrix` | equivalente |
| 374 | Weight control | Service & Restricted/Controlled Behavior | `item_lifestyle_control` | Lifestyle control | `scale_matrix` | a descrição do KCM cita alimentação |
| 375 | 69 Position | Sexual Practices | `item_special_positions` | Special positions | `scale_matrix` | a descrição do KCM cita 69 |
| 376 | Anal | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | equivalente semântico (atenção ao ânus) |
| 377 | Anal Plugs - Public (Under Clothes) | Sexual Practices | `item_public_discreet_play` | Discreet public play | `scale_matrix` | a descrição do KCM cita brinquedos discretos em público |
| 378 | Anal beads | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | equivalente |
| 379 | Anal play | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | equivalente |
| 380 | Anal plugs - Large | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | variante |
| 381 | Anal plugs - Medium | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | variante |
| 382 | Anal plugs - Small | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | variante |
| 383 | Anal sex | Sexual Practices | `item_anal_sex` | Anal penetration | `scale_matrix` | equivalente |
| 384 | Breast Sex | Sexual Practices | `item_breast_sex` | Breast sex | `scale_matrix` | equivalente |
| 385 | Breast fucking | Sexual Practices | `item_breast_sex` | Breast sex | `scale_matrix` | equivalente |
| 386 | Cumming on Partner | Sexual Practices | `item_cum_play` | Cum play | `scale_matrix` | equivalente |
| 387 | Deepthroating | Sexual Practices | `item_deep_throat` | Deep throat | `scale_matrix` | equivalente |
| 388 | Dildos - Anal | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | variante (dildo anal) |
| 389 | Dildos - Vaginal | Sexual Practices | `item_vaginal_sex` | Vaginal penetration | `scale_matrix` | a descrição do KCM inclui brinquedo |
| 390 | Dirty Talk | Sexual Practices | `item_dirty_talk` | Dirty talk | `scale_matrix` | título equivalente |
| 391 | Double Penetration – Human | Sexual Practices | `item_double_penetration` | Double penetration | `scale_matrix` | variante |
| 392 | Double Penetration – Toys | Sexual Practices | `item_double_penetration` | Double penetration | `scale_matrix` | variante |
| 393 | Double penetration (anal and vaginal) | Sexual Practices | `item_double_penetration` | Double penetration | `scale_matrix` | variante |
| 394 | Double penetration (oral and anal) | Sexual Practices | `item_double_penetration` | Double penetration | `scale_matrix` | variante (oral e anal) |
| 395 | Fantasy rape play | Sexual Practices | `item_cnc_roleplay` | Consensual Non-Con (CNC) | `scale_matrix` | equivalente |
| 396 | Fellatio/Cunnilingus | Sexual Practices | `item_oral_stimulation` | Oral stimulation | `scale_matrix` | equivalente |
| 397 | Fingering / Hand-jobs | Sexual Practices | `item_manual_stimulation` | Hand and finger stimulation | `scale_matrix` | equivalente |
| 398 | Fisting - Anal | Sexual Practices | `item_fisting` | Fisting (vaginal or anal) | `scale_matrix` | variante |
| 399 | Fisting - Vaginal | Sexual Practices | `item_fisting` | Fisting (vaginal or anal) | `scale_matrix` | variante |
| 400 | Forced masturbation | Sexual Practices | `item_masturbation_instructions` | Masturbation instructions (JOI) | `scale_matrix` | equivalente semântico |
| 401 | French kissing (with tongue) | Sexual Practices | `item_kissing` | Kissing on the mouth | `scale_matrix` | a descrição do KCM inclui com língua |
| 402 | Genital Stroking / Rubbing | Sexual Practices | `item_manual_stimulation` | Hand and finger stimulation | `scale_matrix` | equivalente |
| 403 | Genital sex | Sexual Practices | `item_vaginal_sex` | Vaginal penetration | `scale_matrix` | genérico de sexo genital |
| 404 | Group Sex | Sexual Practices | `item_orgy` | Orgy / group sex | `scale_matrix` | equivalente |
| 405 | Hand jobs | Sexual Practices | `item_manual_stimulation` | Hand and finger stimulation | `scale_matrix` | equivalente |
| 406 | Kissing mouth (on lips) | Sexual Practices | `item_kissing` | Kissing on the mouth | `scale_matrix` | equivalente |
| 407 | Kissing on body | Sexual Practices | `item_body_kissing_licking` | Kissing and licking the body | `scale_matrix` | equivalente |
| 408 | Licking (body) | Sexual Practices | `item_body_kissing_licking` | Kissing and licking the body | `scale_matrix` | equivalente |
| 409 | Massage Sensual | Sexual Practices | `item_sensory_massage` | Sensory massage | `scale_matrix` | equivalente |
| 410 | Masturbation being watched | Sexual Practices | `item_exhibitionism` | Exhibitionism | `scale_matrix` | variante (ser visto se masturbando) |
| 411 | Oral Sex | Sexual Practices | `item_oral_stimulation` | Oral stimulation | `scale_matrix` | equivalente |
| 412 | Oral/anal play (rimming) | Sexual Practices | `item_rimming` | Rimming | `scale_matrix` | equivalente |
| 413 | Orgasm control | Sexual Practices | `item_orgasm_control` | Orgasm control & denial | `scale_matrix` | equivalente |
| 414 | Orgasm denial | Sexual Practices | `item_orgasm_control` | Orgasm control & denial | `scale_matrix` | variante (negação) |
| 415 | Petting / Stroking Hair | Sexual Practices | `item_cuddling_affection` | Cuddling & physical affection | `scale_matrix` | variante (afago no cabelo) |
| 416 | Rimming | Sexual Practices | `item_rimming` | Rimming | `scale_matrix` | equivalente |
| 417 | Rimming / Anal Licking | Sexual Practices | `item_rimming` | Rimming | `scale_matrix` | equivalente |
| 418 | Sex Machines – Handheld | Sexual Practices | `item_sex_machines` | Sex machines | `scale_matrix` | variante |
| 419 | Sex Machines – Stationary | Sexual Practices | `item_sex_machines` | Sex machines | `scale_matrix` | variante |
| 420 | Sex Toys | Sexual Practices | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | equivalente |
| 421 | Sexual Body Fluids – Consuming | Sexual Practices | `item_cum_play` | Cum play | `scale_matrix` | variante (consumir fluidos) |
| 422 | Sexual Body Fluids – on body | Sexual Practices | `item_cum_play` | Cum play | `scale_matrix` | variante |
| 423 | Sexual deprivation | Sexual Practices | `item_orgasm_control` | Orgasm control & denial | `scale_matrix` | equivalente semântico |
| 424 | Sounding | Sexual Practices | `item_sounding` | Urethral sounding | `scale_matrix` | equivalente |
| 425 | Speculums | Sexual Practices | `item_stretching` | Stretching | `scale_matrix` | a descrição do KCM cita espéculos |
| 426 | Spitting - In mouth | Sexual Practices | `item_spit_saliva` | Spit / saliva | `scale_matrix` | variante |
| 427 | Spitting – external | Sexual Practices | `item_spit_saliva` | Spit / saliva | `scale_matrix` | variante |
| 428 | Squirting | Sexual Practices | `item_vaginal_fluids` | Vaginal fluids / squirting | `scale_matrix` | equivalente |
| 429 | Strap-on-dildos (penetrated by) | Sexual Practices | `item_strap_on_pegging` | Strap-on / pegging | `scale_matrix` | variante |
| 430 | Strap-on-dildos (sucking on) | Sexual Practices | `item_strap_on_pegging` | Strap-on / pegging | `scale_matrix` | variante (oral no strap-on) |
| 431 | Strap-on-dildos (wearing) | Sexual Practices | `item_strap_on_pegging` | Strap-on / pegging | `scale_matrix` | variante |
| 432 | Tantric sex | Sexual Practices | `item_tantric` | Tantric genital massage (yoni / lingam) | `scale_matrix` | equivalente |
| 433 | Tease and Denial | Sexual Practices | `item_orgasm_control` | Orgasm control & denial | `scale_matrix` | equivalente semântico (provocar e negar) |
| 434 | Teasing | Sexual Practices | `item_teasing_anticipation` | Teasing & anticipation | `scale_matrix` | equivalente |
| 435 | Threesome - All same Sex | Sexual Practices | `item_threesome` | Threesome | `scale_matrix` | variante |
| 436 | Threesome - M, F, F | Sexual Practices | `item_threesome` | Threesome | `scale_matrix` | variante |
| 437 | Threesome - M, M, F | Sexual Practices | `item_threesome` | Threesome | `scale_matrix` | variante |
| 438 | Vaginal Sex | Sexual Practices | `item_vaginal_sex` | Vaginal penetration | `scale_matrix` | equivalente |
| 439 | Vaginal Toys | Sexual Practices | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | equivalente |
| 440 | Vibrator - Anal | Sexual Practices | `item_anal_play_toys` | Anal play and toys | `scale_matrix` | variante (vibrador anal) |
| 441 | Vibrator - External genital | Sexual Practices | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | variante |
| 442 | Vibrator - Internal genital | Sexual Practices | `item_gear_toys_vibrators` | Toys & vibrators | `scale_matrix` | variante |
| 443 | Examinations | Voyeurism/Exhibitionism | `item_rp_medical` | Medical scene | `scale_matrix` | variante (exames) |
| 444 | Exhibitionism (friends) | Voyeurism/Exhibitionism | `item_exhibitionism` | Exhibitionism | `scale_matrix` | variante |
| 445 | Exhibitionism (strangers) | Voyeurism/Exhibitionism | `item_exhibitionism` | Exhibitionism | `scale_matrix` | variante |
| 446 | Forced nudity (around others) | Voyeurism/Exhibitionism | `item_clothing_control` | Clothing and nudity control | `scale_matrix` | variante (nudez forçada em público) |
| 447 | Forced nudity (private) | Voyeurism/Exhibitionism | `item_clothing_control` | Clothing and nudity control | `scale_matrix` | variante |
| 448 | Modeling for erotic photos | Voyeurism/Exhibitionism | `item_photos_videos` | Photos and videos during the scene | `single_choice` | equivalente (escolha única no KCM) |
| 449 | Video (recordings of you) | Voyeurism/Exhibitionism | `item_voyeurism` | Voyeurism | `scale_matrix` | variante |
| 450 | Video (watching others) | Voyeurism/Exhibitionism | `item_voyeurism` | Voyeurism | `scale_matrix` | equivalente |
| 451 | Voyeurism (watching others) | Voyeurism/Exhibitionism | `item_voyeurism` | Voyeurism | `scale_matrix` | equivalente |
| 452 | Voyeurism (your Dom w/others) | Voyeurism/Exhibitionism | `item_cuckold_scenes` | Cuckold / cuckquean scenes | `scale_matrix` | equivalente semântico |

## 5. Termos e perguntas faltantes no KCM

São **66** itens da fonte sem equivalente no KCM. Cada item traz o texto original em inglês (título, grupo e descrição exatamente como publicados) e as traduções sugeridas em `pt-BR`, `en-US` e `es-ES`. Nas traduções, pronomes de gênero ("she", "her") foram adaptados para linguagem neutra; o campo `description` mantém o original intacto. O `id` sugerido é apenas uma proposta.

### 5.1 Chamber pot use

```text
Question : Chamber pot use
grupo Bodily Fluids and Functions
description Using a chamber pot as part of roleplay or humiliation scenarios. Short Explanation: For this activity, "Receiving" implies you are the one subjected to the humiliation involving a chamber pot, while "Giving" means you administer or enforce it. Choose based on your negotiated roles.
```

- **Grupo sugerido no KCM:** `grp_body_fluids`
- **`id` sugerido:** `item_chamber_pot`
- **Observação do cruzamento:** Uso de penico em roleplay/humilhação; não coberto por watersports.
- **pt-BR:** **Uso de penico** — Usar um penico como parte de roleplay ou de cenários de humilhação. "Receber" indica que você é a pessoa submetida à humilhação com o penico; "Dar" indica que você a conduz ou impõe.
- **en-US:** **Chamber pot use** — Using a chamber pot as part of roleplay or humiliation scenarios. "Receiving" means you are the one subjected to the humiliation involving a chamber pot; "Giving" means you direct or enforce it.
- **es-ES:** **Uso de orinal** — Usar un orinal como parte de juegos de rol o de escenas de humillación. "Recibir" indica que eres la persona sometida a la humillación con el orinal; "Dar" indica que la diriges o la impones.

### 5.2 Human Toilet

```text
Question : Human Toilet
grupo Bodily Fluids and Functions
description She accepts what others would never imagine — and in doing so, proves her submission knows no limits. Human toilet play is extreme degradation that obliterates boundaries, reserved only for dynamics built on absolute trust.
```

- **Grupo sugerido no KCM:** `grp_body_fluids`
- **`id` sugerido:** `item_human_toilet`
- **Observação do cruzamento:** "Human toilet": degradação extrema; sem pergunta equivalente.
- **pt-BR:** **Vaso sanitário humano** — Aceitar o que outras pessoas jamais imaginariam e, com isso, mostrar uma submissão sem limites. O uso como vaso sanitário humano é uma degradação extrema que rompe barreiras, reservada apenas a dinâmicas construídas sobre confiança absoluta.
- **en-US:** **Human toilet** — Accepting what others would never imagine and, in doing so, showing that submission knows no limits. Human toilet play is extreme degradation that breaks down boundaries, reserved only for dynamics built on absolute trust.
- **es-ES:** **Inodoro humano** — Aceptar lo que otras personas jamás imaginarían y, con ello, mostrar una sumisión sin límites. El uso como inodoro humano es una degradación extrema que rompe barreras, reservada solo a dinámicas construidas sobre confianza absoluta.

### 5.3 Swallowing urine

```text
Question : Swallowing urine
grupo Bodily Fluids and Functions
description Drinking urine as part of water sports play. Short Explanation: In a D/s dynamic, if you select "Receiving," you will be the partner who drinks urine, while "Giving" means you provide it. Typically, dominants receive and submissives give, but choose according to your negotiated roles.
```

- **Grupo sugerido no KCM:** `grp_body_fluids`
- **`id` sugerido:** `item_urine_drinking`
- **Observação do cruzamento:** Beber urina; o KCM descreve watersports como urinar sobre a pessoa, não ingestão.
- **pt-BR:** **Beber urina** — Beber urina como parte de práticas de chuva dourada. "Receber" indica que você é a pessoa que bebe a urina; "Dar" indica que você a fornece. Em geral quem domina recebe e quem se submete oferece, mas escolha conforme os papéis combinados.
- **en-US:** **Swallowing urine** — Drinking urine as part of water sports play. "Receiving" means you are the partner who drinks urine; "Giving" means you provide it. Typically, dominants receive and submissives give, but choose according to your negotiated roles.
- **es-ES:** **Beber orina** — Beber orina como parte de prácticas de lluvia dorada. "Recibir" indica que eres la persona que bebe la orina; "Dar" indica que la proporcionas. Por lo general, quien domina recibe y quien se somete la ofrece, pero elige según los roles acordados.

### 5.4 Chains

```text
Question : Chains
grupo Bondage
description Metal restraints used for weight, restriction, and sound effects. Short Explanation: "Receiving" means you are restrained with chains, while "Giving" means you use chains to restrain your partner.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_chains`
- **Observação do cruzamento:** Correntes como material de contenção; não citadas no KCM.
- **pt-BR:** **Correntes** — Contenções de metal usadas pelo peso, pela restrição e pelo som que produzem. "Receber" indica que você é contido com correntes; "Dar" indica que você usa correntes para conter a parceria.
- **en-US:** **Chains** — Metal restraints used for weight, restriction, and sound effects. "Receiving" means you are restrained with chains; "Giving" means you use chains to restrain your partner.
- **es-ES:** **Cadenas** — Sujeciones de metal usadas por su peso, por la restricción y por el sonido que producen. "Recibir" indica que te sujetan con cadenas; "Dar" indica que usas cadenas para sujetar a tu pareja.

### 5.5 Hair

```text
Question : Hair
grupo Bondage
description Using the hair as a point of bondage, such as tying it to restraints or pulling it for control. Short Explanation: "Receiving" means you experience hair being used in restraint, while "Giving" means you use hair as part of your bondage technique.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_hair_bondage`
- **Observação do cruzamento:** Bondage pelo cabelo; distinto de puxar cabelo.
- **pt-BR:** **Bondage pelo cabelo** — Usar o cabelo como ponto de bondage, por exemplo prendendo-o a contenções ou puxando-o para controlar. "Receber" indica que seu cabelo é usado na contenção; "Dar" indica que você usa o cabelo como parte da técnica de bondage.
- **en-US:** **Hair bondage** — Using the hair as a point of bondage, such as tying it to restraints or pulling it for control. "Receiving" means you experience your hair being used in restraint; "Giving" means you use hair as part of your bondage technique.
- **es-ES:** **Bondage por el cabello** — Usar el cabello como punto de bondage, por ejemplo atándolo a sujeciones o tirando de él para controlar. "Recibir" indica que tu cabello se usa en la sujeción; "Dar" indica que usas el cabello como parte de tu técnica de bondage.

### 5.6 Predicament

```text
Question : Predicament
grupo Bondage
description She can ease the strain on her wrists — but only by tightening the rope around her thighs. Every position is a choice, every moment a trade-off. That's predicament bondage: where you control which discomfort she embraces.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_predicament_bondage`
- **Observação do cruzamento:** Bondage de dilema (predicament).
- **pt-BR:** **Bondage de dilema (predicament)** — Dá para aliviar a tensão nos pulsos, mas só apertando a corda nas coxas. Cada posição é uma escolha, cada momento uma troca. É o bondage de dilema: você controla qual desconforto a outra pessoa aceita.
- **en-US:** **Predicament bondage** — The strain on the wrists can be eased, but only by tightening the rope around the thighs. Every position is a choice, every moment a trade-off. That is predicament bondage: where you control which discomfort your partner embraces.
- **es-ES:** **Bondage de dilema (predicament)** — Se puede aliviar la tensión en las muñecas, pero solo apretando la cuerda en los muslos. Cada posición es una elección, cada momento un intercambio. Es el bondage de dilema: tú controlas qué incomodidad acepta la otra persona.

### 5.7 Predicament Bondage

```text
Question : Predicament Bondage
grupo Bondage
description What if the ropes weren't just holding her still — but forcing her to make an impossible choice? That's predicament bondage: where every position is a trade-off, and you control which discomfort she embraces.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_predicament_bondage`
- **Observação do cruzamento:** Bondage de dilema (predicament), duplicata de "Predicament".
- **pt-BR:** **Bondage de dilema (predicament)** — E se as cordas não estivessem apenas mantendo a pessoa imóvel, mas obrigando-a a fazer uma escolha impossível? É o bondage de dilema: cada posição é uma troca, e você controla qual desconforto a outra pessoa aceita.
- **en-US:** **Predicament bondage** — What if the ropes were not just holding someone still, but forcing them to make an impossible choice? That is predicament bondage: where every position is a trade-off, and you control which discomfort your partner embraces.
- **es-ES:** **Bondage de dilema (predicament)** — ¿Y si las cuerdas no solo mantuvieran a la persona inmóvil, sino que la obligaran a tomar una decisión imposible? Es el bondage de dilema: cada posición es un intercambio, y tú controlas qué incomodidad acepta la otra persona.

### 5.8 Public bondage, visible

```text
Question : Public bondage, visible
grupo Bondage
description Bondage that is visible to others in a public or semi-public setting. Short Explanation: "Receiving" means you are visibly restrained, while "Giving" means you impose visible bondage on your partner.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_public_visible_bondage`
- **Observação do cruzamento:** Bondage visível em público; o KCM só tem prática pública discreta.
- **pt-BR:** **Bondage visível em público** — Bondage visível para outras pessoas em um ambiente público ou semipúblico. "Receber" indica que você fica contido de forma visível; "Dar" indica que você impõe contenção visível à parceria.
- **en-US:** **Public bondage, visible** — Bondage that is visible to others in a public or semi-public setting. "Receiving" means you are visibly restrained; "Giving" means you impose visible bondage on your partner.
- **es-ES:** **Bondage visible en público** — Bondage visible para otras personas en un entorno público o semipúblico. "Recibir" indica que quedas sujetado de forma visible; "Dar" indica que impones una sujeción visible a tu pareja.

### 5.9 Tape Bondage

```text
Question : Tape Bondage
grupo Bondage
description Using tape for restraint or to create sensations on the skin. Short Explanation: "Receiving" means you experience restraint with tape, while "Giving" means you use tape to bind your partner.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_tape_bondage`
- **Observação do cruzamento:** Bondage com fita adesiva como contenção (mummification cobre envolver o corpo).
- **pt-BR:** **Bondage com fita** — Usar fita adesiva para conter ou para criar sensações na pele. "Receber" indica que você é contido com fita; "Dar" indica que você usa fita para amarrar a parceria.
- **en-US:** **Tape bondage** — Using tape for restraint or to create sensations on the skin. "Receiving" means you experience restraint with tape; "Giving" means you use tape to bind your partner.
- **es-ES:** **Bondage con cinta** — Usar cinta adhesiva para sujetar o para crear sensaciones en la piel. "Recibir" indica que te sujetan con cinta; "Dar" indica que usas cinta para atar a tu pareja.

### 5.10 Zip ties

```text
Question : Zip ties
grupo Bondage
description Plastic cable ties used for quick and secure restraint. Short Explanation: "Receiving" means you are bound with zip ties, while "Giving" means you apply them to restrain your partner.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_zip_ties`
- **Observação do cruzamento:** Abraçadeiras plásticas como contenção.
- **pt-BR:** **Abraçadeiras plásticas** — Abraçadeiras plásticas usadas para uma contenção rápida e firme. "Receber" indica que você é contido com abraçadeiras; "Dar" indica que você as aplica para conter a parceria.
- **en-US:** **Zip ties** — Plastic cable ties used for quick and secure restraint. "Receiving" means you are bound with zip ties; "Giving" means you apply them to restrain your partner.
- **es-ES:** **Bridas de plástico** — Bridas de plástico usadas para una sujeción rápida y firme. "Recibir" indica que te atan con bridas; "Dar" indica que las aplicas para sujetar a tu pareja.

### 5.11 Being used/treated as a sex toy

```text
Question : Being used/treated as a sex toy
grupo Dominance and Submission
description Being treated as a sex toy or object for a partner's pleasure. Short Explanation: "Receiving" means you are the object of pleasure; "Giving" means you treat your partner as such.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_sex_toy_objectification`
- **Observação do cruzamento:** Ser usado como objeto/brinquedo sexual; objetificação sem pergunta própria.
- **pt-BR:** **Ser usado/tratado como brinquedo sexual** — Ser tratado como brinquedo sexual ou objeto para o prazer da parceria. "Receber" indica que você é o objeto de prazer; "Dar" indica que você trata a parceria dessa forma.
- **en-US:** **Being used/treated as a sex toy** — Being treated as a sex toy or object for a partner's pleasure. "Receiving" means you are the object of pleasure; "Giving" means you treat your partner as such.
- **es-ES:** **Ser usado/tratado como juguete sexual** — Ser tratado como juguete sexual u objeto para el placer de la pareja. "Recibir" indica que eres el objeto de placer; "Dar" indica que tratas así a tu pareja.

### 5.12 Bimbofication

```text
Question : Bimbofication
grupo Dominance and Submission
description Transforming a partner into a "bimbo" stereotype, often involving changes to their appearance, behavior, and intelligence. Short Explanation: "Receiving" means you are transformed through bimbofication; "Giving" means you orchestrate the transformation.
```

- **Grupo sugerido no KCM:** `grp_roleplay_gear`
- **`id` sugerido:** `item_bimbofication`
- **Observação do cruzamento:** Bimboficação; distinta de feminização.
- **pt-BR:** **Bimboficação** — Transformar a parceria em um estereótipo "bimbo", muitas vezes com mudanças de aparência, comportamento e postura intelectual. "Receber" indica que você passa pela transformação; "Dar" indica que você conduz a transformação.
- **en-US:** **Bimbofication** — Transforming a partner into a "bimbo" stereotype, often involving changes to their appearance, behavior, and intelligence. "Receiving" means you are transformed through bimbofication; "Giving" means you orchestrate the transformation.
- **es-ES:** **Bimboficación** — Transformar a la pareja en un estereotipo "bimbo", a menudo con cambios de apariencia, comportamiento y actitud intelectual. "Recibir" indica que pasas por la transformación; "Dar" indica que diriges la transformación.

### 5.13 Burping

```text
Question : Burping
grupo Dominance and Submission
description Controlling or shaming a partner for burping, often as a way to enforce etiquette or control bodily functions. Short Explanation: "Receiving" means you are shamed for burping; "Giving" means you enforce proper behavior.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_burping_control`
- **Observação do cruzamento:** Controle/vergonha por arrotar (etiqueta corporal).
- **pt-BR:** **Controle sobre arrotos** — Controlar ou envergonhar a parceria por arrotar, muitas vezes para impor etiqueta ou controlar funções do corpo. "Receber" indica que você é envergonhado por arrotar; "Dar" indica que você impõe o comportamento adequado.
- **en-US:** **Burping** — Controlling or shaming a partner for burping, often as a way to enforce etiquette or control bodily functions. "Receiving" means you are shamed for burping; "Giving" means you enforce proper behavior.
- **es-ES:** **Control sobre los eructos** — Controlar o avergonzar a la pareja por eructar, a menudo para imponer etiqueta o controlar funciones corporales. "Recibir" indica que te avergüenzan por eructar; "Dar" indica que impones el comportamiento adecuado.

### 5.14 Emasculation

```text
Question : Emasculation
grupo Dominance and Submission
description Humiliating a male partner by attacking their masculinity or sexual prowess. Short Explanation: "Receiving" means you are humiliated regarding your masculinity; "Giving" means you enact the humiliation.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_emasculation`
- **Observação do cruzamento:** Emasculação/humilhação da masculinidade; sem pergunta própria.
- **pt-BR:** **Emasculação** — Humilhar a parceria atacando sua masculinidade ou seu desempenho sexual. "Receber" indica que você é humilhado em relação à sua masculinidade; "Dar" indica que você conduz a humilhação.
- **en-US:** **Emasculation** — Humiliating a partner by attacking their masculinity or sexual prowess. "Receiving" means you are humiliated regarding your masculinity; "Giving" means you enact the humiliation.
- **es-ES:** **Emasculación** — Humillar a la pareja atacando su masculinidad o su desempeño sexual. "Recibir" indica que te humillan respecto a tu masculinidad; "Dar" indica que llevas a cabo la humillación.

### 5.15 Escaping Bondage

```text
Question : Escaping Bondage
grupo Dominance and Submission
description Attempting to escape from bondage, either as a challenge or as part of a pre-negotiated scenario. Short Explanation: "Receiving" means you are bound and attempting escape; "Giving" means you set up the challenge.
```

- **Grupo sugerido no KCM:** `grp_bondage_restraint`
- **`id` sugerido:** `item_bondage_escape`
- **Observação do cruzamento:** Tentar escapar do bondage como desafio/cenário.
- **pt-BR:** **Escapar do bondage** — Tentar escapar do bondage, seja como desafio ou como parte de um cenário combinado antes. "Receber" indica que você está contido e tenta escapar; "Dar" indica que você prepara o desafio.
- **en-US:** **Escaping bondage** — Attempting to escape from bondage, either as a challenge or as part of a pre-negotiated scenario. "Receiving" means you are bound and attempting escape; "Giving" means you set up the challenge.
- **es-ES:** **Escapar del bondage** — Intentar escapar del bondage, ya sea como desafío o como parte de una escena acordada de antemano. "Recibir" indica que estás sujetado e intentas escapar; "Dar" indica que preparas el desafío.

### 5.16 Forced Bedwetting

```text
Question : Forced Bedwetting
grupo Dominance and Submission
description Forcing or encouraging a partner to wet the bed, often as a form of regression or humiliation. Short Explanation: "Receiving" means you are induced to bedwet; "Giving" means you impose the act.
```

- **Grupo sugerido no KCM:** `grp_body_fluids`
- **`id` sugerido:** `item_forced_bedwetting`
- **Observação do cruzamento:** Fazer/induzir a pessoa a urinar na cama (regressão/humilhação).
- **pt-BR:** **Urinar na cama (induzido)** — Induzir ou incentivar a parceria a urinar na cama, muitas vezes como forma de regressão ou humilhação. "Receber" indica que você é levado a urinar na cama; "Dar" indica que você impõe o ato.
- **en-US:** **Forced bedwetting** — Inducing or encouraging a partner to wet the bed, often as a form of regression or humiliation. "Receiving" means you are induced to wet the bed; "Giving" means you impose the act.
- **es-ES:** **Orinarse en la cama (inducido)** — Inducir o animar a la pareja a orinarse en la cama, a menudo como forma de regresión o humillación. "Recibir" indica que te llevan a orinarte en la cama; "Dar" indica que impones el acto.

### 5.17 Forced Pants Wetting

```text
Question : Forced Pants Wetting
grupo Dominance and Submission
description Forcing or encouraging a partner to wet their pants, often as a form of humiliation or regression. Short Explanation: "Receiving" means you are compelled to wet your pants; "Giving" means you enforce the humiliation.
```

- **Grupo sugerido no KCM:** `grp_body_fluids`
- **`id` sugerido:** `item_forced_pants_wetting`
- **Observação do cruzamento:** Fazer a pessoa urinar nas calças (humilhação/regressão).
- **pt-BR:** **Urinar nas calças (induzido)** — Induzir ou incentivar a parceria a urinar nas calças, muitas vezes como forma de humilhação ou regressão. "Receber" indica que você é levado a urinar nas calças; "Dar" indica que você impõe a humilhação.
- **en-US:** **Forced pants wetting** — Inducing or encouraging a partner to wet their pants, often as a form of humiliation or regression. "Receiving" means you are compelled to wet your pants; "Giving" means you enforce the humiliation.
- **es-ES:** **Orinarse en los pantalones (inducido)** — Inducir o animar a la pareja a orinarse en los pantalones, a menudo como forma de humillación o regresión. "Recibir" indica que te llevan a orinarte en los pantalones; "Dar" indica que impones la humillación.

### 5.18 Isolation

```text
Question : Isolation
grupo Dominance and Submission
description Controlled separation or confinement as part of power exchange dynamics.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_isolation`
- **Observação do cruzamento:** Isolamento controlado; distinto de abandono temporário e confinamento.
- **pt-BR:** **Isolamento** — Separação ou confinamento controlado como parte de dinâmicas de troca de poder.
- **en-US:** **Isolation** — Controlled separation or confinement as part of power exchange dynamics.
- **es-ES:** **Aislamiento** — Separación o confinamiento controlado como parte de dinámicas de intercambio de poder.

### 5.19 Manicures

```text
Question : Manicures
grupo Dominance and Submission
description Performing manicures on a partner as a form of service or pampering. Short Explanation: "Receiving" means you receive the service; "Giving" means you provide it.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_manicures`
- **Observação do cruzamento:** Manicure como serviço/mimo.
- **pt-BR:** **Manicure** — Fazer as unhas da parceria como forma de serviço ou mimo. "Receber" indica que você recebe o serviço; "Dar" indica que você o oferece.
- **en-US:** **Manicures** — Performing manicures on a partner as a form of service or pampering. "Receiving" means you receive the service; "Giving" means you provide it.
- **es-ES:** **Manicura** — Hacer la manicura a la pareja como forma de servicio o mimo. "Recibir" indica que recibes el servicio; "Dar" indica que lo ofreces.

### 5.20 Mono/Poly Arrangement

```text
Question : Mono/Poly Arrangement
grupo Dominance and Submission
description Negotiating and establishing a relationship structure that allows for one or both partners to have other partners, often with specific rules and boundaries. Short Explanation: "Receiving" means you accept the arrangement; "Giving" means you set the rules and boundaries.
```

- **Grupo sugerido no KCM:** `grp_group_exhibition`
- **`id` sugerido:** `item_mono_poly_arrangement`
- **Observação do cruzamento:** Arranjo mono/poli; estrutura de relacionamento não monogâmico.
- **pt-BR:** **Arranjo mono/poli** — Negociar e estabelecer uma estrutura de relacionamento que permite que uma ou ambas as pessoas tenham outras parcerias, muitas vezes com regras e limites específicos. "Receber" indica que você aceita o arranjo; "Dar" indica que você define as regras e os limites.
- **en-US:** **Mono/poly arrangement** — Negotiating and establishing a relationship structure that allows one or both partners to have other partners, often with specific rules and boundaries. "Receiving" means you accept the arrangement; "Giving" means you set the rules and boundaries.
- **es-ES:** **Acuerdo mono/poli** — Negociar y establecer una estructura de relación que permite que una o ambas personas tengan otras parejas, a menudo con reglas y límites específicos. "Recibir" indica que aceptas el acuerdo; "Dar" indica que defines las reglas y los límites.

### 5.21 Objectification

```text
Question : Objectification
grupo Dominance and Submission
description Treating a partner as an object, often for sexual gratification or to reinforce the power dynamic. Short Explanation: "Receiving" means you are objectified; "Giving" means you objectify your partner.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_objectification`
- **Observação do cruzamento:** Objetificação; sem pergunta própria.
- **pt-BR:** **Objetificação** — Tratar a parceria como um objeto, muitas vezes para gratificação sexual ou para reforçar a dinâmica de poder. "Receber" indica que você é objetificado; "Dar" indica que você objetifica a parceria.
- **en-US:** **Objectification** — Treating a partner as an object, often for sexual gratification or to reinforce the power dynamic. "Receiving" means you are objectified; "Giving" means you objectify your partner.
- **es-ES:** **Cosificación** — Tratar a la pareja como un objeto, a menudo para gratificación sexual o para reforzar la dinámica de poder. "Recibir" indica que te cosifican; "Dar" indica que cosificas a tu pareja.

### 5.22 Playing together with other subs

```text
Question : Playing together with other subs
grupo Dominance and Submission
description Engaging in BDSM activities with other submissive partners, often under the control of a single dominant partner. Short Explanation: "Receiving" means you are one of the submissives involved; "Giving" means you direct the play as the dominant.
```

- **Grupo sugerido no KCM:** `grp_group_exhibition`
- **`id` sugerido:** `item_play_with_other_subs`
- **Observação do cruzamento:** Brincar junto com outras pessoas submissas sob um dominante.
- **pt-BR:** **Brincar junto com outras pessoas submissas** — Participar de atividades BDSM com outras pessoas submissas, muitas vezes sob o controle de um único dominante. "Receber" indica que você é uma das pessoas submissas envolvidas; "Dar" indica que você dirige a brincadeira como dominante.
- **en-US:** **Playing together with other subs** — Engaging in BDSM activities with other submissive partners, often under the control of a single dominant partner. "Receiving" means you are one of the submissives involved; "Giving" means you direct the play as the dominant.
- **es-ES:** **Jugar junto con otras personas sumisas** — Participar en actividades BDSM con otras personas sumisas, a menudo bajo el control de una sola persona dominante. "Recibir" indica que eres una de las personas sumisas implicadas; "Dar" indica que diriges el juego como dominante.

### 5.23 Poses (Exposure, Embarrassing, etc)

```text
Question : Poses (Exposure, Embarrassing, etc)
grupo Dominance and Submission
description Requiring a partner to hold specific poses that are exposing, embarrassing, or uncomfortable. Short Explanation: "Receiving" means you are forced into such poses; "Giving" means you dictate them.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_exposure_poses`
- **Observação do cruzamento:** Poses expositivas/constrangedoras impostas.
- **pt-BR:** **Poses (exposição, constrangimento etc.)** — Exigir que a parceria mantenha poses específicas que sejam expositivas, constrangedoras ou desconfortáveis. "Receber" indica que você é colocado nessas poses; "Dar" indica que você as determina.
- **en-US:** **Poses (exposure, embarrassing, etc.)** — Requiring a partner to hold specific poses that are exposing, embarrassing, or uncomfortable. "Receiving" means you are placed into such poses; "Giving" means you dictate them.
- **es-ES:** **Poses (exposición, vergüenza, etc.)** — Exigir que la pareja mantenga poses específicas que sean exhibicionistas, vergonzosas o incómodas. "Recibir" indica que te colocan en esas poses; "Dar" indica que las dictas.

### 5.24 Public Humiliation

```text
Question : Public Humiliation
grupo Dominance and Submission
description She feels their eyes on her as she follows your instructions — mortified, aroused, completely yours. Public humiliation takes your private dynamic into the world, turning everyday moments into tests of her devotion.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_public_humiliation`
- **Observação do cruzamento:** Humilhação pública; o KCM só tem humilhação verbal e prática pública discreta.
- **pt-BR:** **Humilhação pública** — Sentir os olhares enquanto segue suas instruções: mortificação, excitação, entrega total. A humilhação pública leva a dinâmica privada para o mundo, transformando momentos cotidianos em provas de devoção.
- **en-US:** **Public humiliation** — Feeling eyes on you as you follow instructions: mortified, aroused, completely surrendered. Public humiliation takes a private dynamic into the world, turning everyday moments into tests of devotion.
- **es-ES:** **Humillación pública** — Sentir las miradas mientras sigues las instrucciones: mortificación, excitación, entrega total. La humillación pública lleva la dinámica privada al mundo, convirtiendo momentos cotidianos en pruebas de devoción.

### 5.25 Put on Display

```text
Question : Put on Display
grupo Dominance and Submission
description Putting a partner on display, either for private viewing or for an audience, often to show off their beauty or submission. Short Explanation: "Receiving" means you are displayed; "Giving" means you showcase your partner.
```

- **Grupo sugerido no KCM:** `grp_group_exhibition`
- **`id` sugerido:** `item_put_on_display`
- **Observação do cruzamento:** Exibir a pessoa (para a parceria ou plateia).
- **pt-BR:** **Ser colocado em exibição** — Colocar a parceria em exibição, para apreciação privada ou para uma plateia, muitas vezes para mostrar sua beleza ou submissão. "Receber" indica que você é exibido; "Dar" indica que você exibe a parceria.
- **en-US:** **Put on display** — Putting a partner on display, either for private viewing or for an audience, often to show off their beauty or submission. "Receiving" means you are displayed; "Giving" means you showcase your partner.
- **es-ES:** **Poner en exhibición** — Poner a la pareja en exhibición, para contemplación privada o ante un público, a menudo para mostrar su belleza o sumisión. "Recibir" indica que te exhiben; "Dar" indica que exhibes a tu pareja.

### 5.26 Removal of Privacy

```text
Question : Removal of Privacy
grupo Dominance and Submission
description Removing a partner's privacy, such as by monitoring their phone, email, or social media, or by installing cameras in their home. Short Explanation: "Receiving" means you lose your privacy; "Giving" means you strip your partner of theirs.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_privacy_removal`
- **Observação do cruzamento:** Remoção de privacidade (monitorar celular, e-mail, câmeras).
- **pt-BR:** **Remoção de privacidade** — Retirar a privacidade da parceria, por exemplo monitorando celular, e-mail ou redes sociais, ou instalando câmeras em casa. "Receber" indica que você perde a privacidade; "Dar" indica que você a retira. Exige acordo explícito e reversível.
- **en-US:** **Removal of privacy** — Removing a partner's privacy, such as by monitoring their phone, email, or social media, or by installing cameras in their home. "Receiving" means you lose your privacy; "Giving" means you take it away. Requires explicit, revocable agreement.
- **es-ES:** **Eliminación de la privacidad** — Quitar la privacidad a la pareja, por ejemplo vigilando el móvil, el correo o las redes sociales, o instalando cámaras en casa. "Recibir" indica que pierdes tu privacidad; "Dar" indica que la retiras. Requiere un acuerdo explícito y revocable.

### 5.27 Ruined Orgasms

```text
Question : Ruined Orgasms
grupo Dominance and Submission
description Intentionally interrupting or disrupting a partner's orgasm for power or control. Short Explanation: "Receiving" means your orgasm is interrupted; "Giving" means you control the interruption.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_ruined_orgasms`
- **Observação do cruzamento:** Orgasmos arruinados; distinto de controle/negação e edging.
- **pt-BR:** **Orgasmos arruinados** — Interromper ou atrapalhar de propósito o orgasmo da parceria por poder ou controle. "Receber" indica que seu orgasmo é interrompido; "Dar" indica que você controla a interrupção.
- **en-US:** **Ruined orgasms** — Intentionally interrupting or disrupting a partner's orgasm for power or control. "Receiving" means your orgasm is interrupted; "Giving" means you control the interruption.
- **es-ES:** **Orgasmos arruinados** — Interrumpir o alterar a propósito el orgasmo de la pareja por poder o control. "Recibir" indica que tu orgasmo es interrumpido; "Dar" indica que controlas la interrupción.

### 5.28 Serving as Toilet

```text
Question : Serving as Toilet
grupo Dominance and Submission
description Being used as a toilet by a partner, a highly taboo and extreme form of humiliation. Short Explanation: "Receiving" means you accept being used as a toilet; "Giving" means you assign that role to your partner.
```

- **Grupo sugerido no KCM:** `grp_body_fluids`
- **`id` sugerido:** `item_human_toilet`
- **Observação do cruzamento:** "Serving as Toilet": duplicata semântica de Human Toilet.
- **pt-BR:** **Servir como vaso sanitário** — Uso da pessoa como vaso sanitário em dinâmicas de degradação extrema, baseado em confiança absoluta. "Receber" indica que você serve como vaso sanitário; "Dar" indica que você usa a parceria dessa forma.
- **en-US:** **Serving as toilet** — Using a person as a toilet in extreme degradation dynamics, built on absolute trust. "Receiving" means you serve as the toilet; "Giving" means you use your partner that way.
- **es-ES:** **Servir como inodoro** — Uso de la persona como inodoro en dinámicas de degradación extrema, basado en confianza absoluta. "Recibir" indica que sirves como inodoro; "Dar" indica que usas así a tu pareja.

### 5.29 Sexual Humiliation

```text
Question : Sexual Humiliation
grupo Dominance and Submission
description You see the flush creeping up her neck as your words land exactly where she's most vulnerable. Sexual humiliation isn't about cruelty — it's about knowing her secret shame so intimately that you can use it to set her free.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_sexual_humiliation`
- **Observação do cruzamento:** Humilhação sexual; distinta da humilhação verbal.
- **pt-BR:** **Humilhação sexual** — Ver o rubor subir pelo pescoço quando as palavras acertam exatamente onde a pessoa é mais vulnerável. A humilhação sexual não é sobre crueldade: é sobre conhecer tão intimamente a vergonha secreta da outra pessoa que ela pode ser usada para libertá-la.
- **en-US:** **Sexual humiliation** — Seeing the flush creep up someone's neck as the words land exactly where they are most vulnerable. Sexual humiliation is not about cruelty; it is about knowing someone's secret shame so intimately that it can be used to set them free.
- **es-ES:** **Humillación sexual** — Ver cómo el rubor sube por el cuello cuando las palabras dan justo donde la persona es más vulnerable. La humillación sexual no trata de crueldad: trata de conocer tan íntimamente la vergüenza secreta de la otra persona que pueda usarse para liberarla.

### 5.30 Sexual Inadequacy Humiliation

```text
Question : Sexual Inadequacy Humiliation
grupo Dominance and Submission
description Humiliating a partner by criticizing their sexual performance or abilities. Short Explanation: "Receiving" means you are criticized for sexual inadequacy; "Giving" means you impose such criticism.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_sexual_inadequacy_humiliation`
- **Observação do cruzamento:** Humilhação por suposta inadequação sexual.
- **pt-BR:** **Humilhação por inadequação sexual** — Humilhar a parceria criticando seu desempenho ou suas habilidades sexuais. "Receber" indica que você é criticado por inadequação sexual; "Dar" indica que você faz essa crítica.
- **en-US:** **Sexual inadequacy humiliation** — Humiliating a partner by criticizing their sexual performance or abilities. "Receiving" means you are criticized for sexual inadequacy; "Giving" means you impose such criticism.
- **es-ES:** **Humillación por inadecuación sexual** — Humillar a la pareja criticando su desempeño o sus habilidades sexuales. "Recibir" indica que te critican por inadecuación sexual; "Dar" indica que haces esa crítica.

### 5.31 Slut Training

```text
Question : Slut Training
grupo Dominance and Submission
description She hesitates at first — but with each task you assign, each boundary you help her dissolve, she discovers a side of herself she didn't know existed. Slut training isn't about degradation. It's about unlocking desires she's been too ashamed to admit.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_slut_training`
- **Observação do cruzamento:** "Slut training": treinamento para explorar desejos; sem equivalente direto.
- **pt-BR:** **Treinamento de devassidão (slut training)** — No começo há hesitação, mas a cada tarefa proposta e a cada limite dissolvido junto, a pessoa descobre um lado de si que não sabia existir. O treinamento de devassidão não é sobre degradação: é sobre liberar desejos que a pessoa tinha vergonha de admitir.
- **en-US:** **Slut training** — There is hesitation at first, but with each assigned task and each boundary dissolved together, the person discovers a side of themselves they did not know existed. Slut training is not about degradation; it is about unlocking desires they had been too ashamed to admit.
- **es-ES:** **Entrenamiento de promiscuidad (slut training)** — Al principio hay dudas, pero con cada tarea asignada y cada límite disuelto en conjunto, la persona descubre una parte de sí que no sabía que existía. El entrenamiento de promiscuidad no trata de degradación: trata de liberar deseos que daba vergüenza admitir.

### 5.32 Slutty Clothing (Public)

```text
Question : Slutty Clothing (Public)
grupo Dominance and Submission
description Requiring a partner to wear revealing or provocative clothing in public spaces, adding an exhibitionist element to power exchange. Short Explanation: "Receiving" means you are exposed in public; "Giving" means you enforce public exposure.
```

- **Grupo sugerido no KCM:** `grp_roleplay_gear`
- **`id` sugerido:** `item_revealing_clothing_public`
- **Observação do cruzamento:** Roupa provocante usada em público (elemento exibicionista).
- **pt-BR:** **Roupa provocante (em público)** — Fazer a parceria usar roupa reveladora ou provocante em espaços públicos, acrescentando um elemento exibicionista à troca de poder. "Receber" indica que você fica exposto em público; "Dar" indica que você impõe a exposição pública.
- **en-US:** **Revealing clothing (public)** — Requiring a partner to wear revealing or provocative clothing in public spaces, adding an exhibitionist element to power exchange. "Receiving" means you are exposed in public; "Giving" means you enforce public exposure.
- **es-ES:** **Ropa provocativa (en público)** — Hacer que la pareja use ropa reveladora o provocativa en espacios públicos, añadiendo un elemento exhibicionista al intercambio de poder. "Recibir" indica que quedas expuesto en público; "Dar" indica que impones la exposición pública.

### 5.33 Small Penis Humiliation

```text
Question : Small Penis Humiliation
grupo Dominance and Submission
description He kneels before you, exposed and vulnerable. Your words cut to his deepest insecurity — and somehow, that's exactly what he craves. Small penis humiliation transforms shame into surrender, giving you both something unexpectedly powerful.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_small_penis_humiliation`
- **Observação do cruzamento:** Humilhação sobre o tamanho do pênis.
- **pt-BR:** **Humilhação sobre o tamanho do pênis** — A pessoa se ajoelha diante de você, exposta e vulnerável. Suas palavras atingem a insegurança mais profunda dela e, de algum modo, é exatamente isso que ela deseja. Essa humilhação transforma vergonha em entrega, dando a ambos algo inesperadamente poderoso.
- **en-US:** **Small penis humiliation** — The person kneels before you, exposed and vulnerable. Your words cut to their deepest insecurity, and somehow that is exactly what they crave. Small penis humiliation transforms shame into surrender, giving you both something unexpectedly powerful.
- **es-ES:** **Humillación sobre el tamaño del pene** — La persona se arrodilla ante ti, expuesta y vulnerable. Tus palabras llegan a su inseguridad más profunda y, de algún modo, es exactamente lo que desea. Esta humillación transforma la vergüenza en entrega, dando a ambos algo inesperadamente poderoso.

### 5.34 Subspace Exploration

```text
Question : Subspace Exploration
grupo Dominance and Submission
description Achieving and navigating the euphoric mental state during intense scenes.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_subspace`
- **Observação do cruzamento:** Exploração do subspace (estado mental eufórico).
- **pt-BR:** **Exploração do subspace** — Alcançar e navegar o estado mental eufórico que surge durante cenas intensas.
- **en-US:** **Subspace exploration** — Achieving and navigating the euphoric mental state during intense scenes.
- **es-ES:** **Exploración del subspace** — Alcanzar y transitar el estado mental eufórico que surge durante escenas intensas.

### 5.35 Trust Building Exercises

```text
Question : Trust Building Exercises
grupo Dominance and Submission
description Activities designed to deepen trust and connection between partners.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_trust_building`
- **Observação do cruzamento:** Exercícios de construção de confiança.
- **pt-BR:** **Exercícios de construção de confiança** — Atividades pensadas para aprofundar a confiança e a conexão entre as pessoas envolvidas.
- **en-US:** **Trust building exercises** — Activities designed to deepen trust and connection between partners.
- **es-ES:** **Ejercicios de construcción de confianza** — Actividades pensadas para profundizar la confianza y la conexión entre las personas implicadas.

### 5.36 Verbal Humiliation (Public)

```text
Question : Verbal Humiliation (Public)
grupo Dominance and Submission
description Public verbal humiliation combines degrading language with the exposure of being witnessed by others, intensifying the power dynamic. Short Explanation: "Receiving" means you are publicly humiliated; "Giving" means you publicly humiliate your partner.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_public_verbal_humiliation`
- **Observação do cruzamento:** Humilhação verbal em público.
- **pt-BR:** **Humilhação verbal (em público)** — A humilhação verbal pública combina linguagem degradante com a exposição de ser visto por outras pessoas, intensificando a dinâmica de poder. "Receber" indica que você é humilhado em público; "Dar" indica que você humilha a parceria em público.
- **en-US:** **Verbal humiliation (public)** — Public verbal humiliation combines degrading language with the exposure of being witnessed by others, intensifying the power dynamic. "Receiving" means you are publicly humiliated; "Giving" means you publicly humiliate your partner.
- **es-ES:** **Humillación verbal (en público)** — La humillación verbal pública combina lenguaje degradante con la exposición de ser visto por otras personas, intensificando la dinámica de poder. "Recibir" indica que te humillan en público; "Dar" indica que humillas a tu pareja en público.

### 5.37 Watching Bathroom Activities

```text
Question : Watching Bathroom Activities
grupo Dominance and Submission
description Watching a partner use the bathroom, either secretly or with their knowledge, often as a form of humiliation or control. Short Explanation: "Receiving" means you are watched during bathroom activities; "Giving" means you watch your partner.
```

- **Grupo sugerido no KCM:** `grp_body_fluids`
- **`id` sugerido:** `item_watching_bathroom`
- **Observação do cruzamento:** Observar a pessoa usando o banheiro.
- **pt-BR:** **Observar atividades no banheiro** — Observar a parceria usando o banheiro, às escondidas ou com o conhecimento dela, muitas vezes como forma de humilhação ou controle. "Receber" indica que você é observado durante o uso do banheiro; "Dar" indica que você observa a parceria.
- **en-US:** **Watching bathroom activities** — Watching a partner use the bathroom, either secretly or with their knowledge, often as a form of humiliation or control. "Receiving" means you are watched during bathroom activities; "Giving" means you watch your partner.
- **es-ES:** **Observar actividades en el baño** — Observar a la pareja usando el baño, a escondidas o con su conocimiento, a menudo como forma de humillación o control. "Recibir" indica que te observan mientras usas el baño; "Dar" indica que observas a tu pareja.

### 5.38 Spandex clothing

```text
Question : Spandex clothing
grupo Fetishes
description Wearing spandex for its tight fit and smooth texture. Short Explanation: "Receiving" means you wear spandex; "Giving" means you favor spandex attire for your partner.
```

- **Grupo sugerido no KCM:** `grp_roleplay_gear`
- **`id` sugerido:** `item_spandex`
- **Observação do cruzamento:** Roupa de spandex/lycra como fetiche.
- **pt-BR:** **Roupa de spandex** — Usar spandex pelo caimento justo e pela textura lisa. "Receber" indica que você usa spandex; "Dar" indica que você prefere que a parceria use spandex.
- **en-US:** **Spandex clothing** — Wearing spandex for its tight fit and smooth texture. "Receiving" means you wear spandex; "Giving" means you favor spandex attire for your partner.
- **es-ES:** **Ropa de spandex** — Usar spandex por su ajuste ceñido y su textura lisa. "Recibir" indica que usas spandex; "Dar" indica que prefieres que tu pareja use spandex.

### 5.39 Underwear

```text
Question : Underwear
grupo Fetishes
description Fetishizing underwear, including wearing, sniffing, or collecting it. Short Explanation: "Receiving" means you are involved with underwear fetish; "Giving" means you dictate underwear preferences.
```

- **Grupo sugerido no KCM:** `grp_roleplay_gear`
- **`id` sugerido:** `item_underwear_fetish`
- **Observação do cruzamento:** Fetiche por roupa íntima (usar, cheirar, colecionar).
- **pt-BR:** **Roupa íntima** — Fetichizar roupa íntima, incluindo usá-la, cheirá-la ou colecioná-la. "Receber" indica que você participa do fetiche por roupa íntima; "Dar" indica que você define as preferências de roupa íntima.
- **en-US:** **Underwear** — Fetishizing underwear, including wearing, sniffing, or collecting it. "Receiving" means you are involved with underwear fetish; "Giving" means you dictate underwear preferences.
- **es-ES:** **Ropa interior** — Fetichizar la ropa interior, incluido usarla, olerla o coleccionarla. "Recibir" indica que participas del fetiche por la ropa interior; "Dar" indica que defines las preferencias de ropa interior.

### 5.40 Humiliation in public

```text
Question : Humiliation in public
grupo Humiliation
description Performing acts of embarrassment or degradation in a public or semi-public space. Short Explanation: "Receiving" means you are publicly humiliated; "Giving" means you publicly humiliate your partner.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_public_humiliation`
- **Observação do cruzamento:** Humilhação em público.
- **pt-BR:** **Humilhação em público** — Realizar atos de constrangimento ou degradação em um espaço público ou semipúblico. "Receber" indica que você é humilhado em público; "Dar" indica que você humilha a parceria em público.
- **en-US:** **Humiliation in public** — Performing acts of embarrassment or degradation in a public or semi-public space. "Receiving" means you are publicly humiliated; "Giving" means you publicly humiliate your partner.
- **es-ES:** **Humillación en público** — Realizar actos de vergüenza o degradación en un espacio público o semipúblico. "Recibir" indica que te humillan en público; "Dar" indica que humillas a tu pareja en público.

### 5.41 Sexy clothing (public)

```text
Question : Sexy clothing (public)
grupo Humiliation
description Wearing revealing or suggestive clothing in public. Short Explanation: "Receiving" means you display sexy clothing publicly; "Giving" means you dictate public attire.
```

- **Grupo sugerido no KCM:** `grp_roleplay_gear`
- **`id` sugerido:** `item_revealing_clothing_public`
- **Observação do cruzamento:** Roupa sensual em público.
- **pt-BR:** **Roupa sensual (em público)** — Usar roupa reveladora ou sugestiva em público. "Receber" indica que você exibe roupa sensual em público; "Dar" indica que você determina a roupa usada em público.
- **en-US:** **Sexy clothing (public)** — Wearing revealing or suggestive clothing in public. "Receiving" means you display sexy clothing publicly; "Giving" means you dictate public attire.
- **es-ES:** **Ropa sensual (en público)** — Usar ropa reveladora o sugerente en público. "Recibir" indica que muestras ropa sensual en público; "Dar" indica que determinas la ropa usada en público.

### 5.42 Washing mouth out with soap

```text
Question : Washing mouth out with soap
grupo Humiliation
description A discipline-based act mimicking childhood punishments. Short Explanation: "Receiving" means you are forced to wash your mouth; "Giving" means you impose the discipline.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_soap_mouth_washing`
- **Observação do cruzamento:** Lavar a boca com sabão (punição disciplinar).
- **pt-BR:** **Lavar a boca com sabão** — Ato disciplinar que imita castigos da infância. "Receber" indica que você é obrigado a lavar a boca; "Dar" indica que você impõe a disciplina.
- **en-US:** **Washing mouth out with soap** — A discipline-based act mimicking childhood punishments. "Receiving" means you are forced to wash your mouth; "Giving" means you impose the discipline.
- **es-ES:** **Lavar la boca con jabón** — Acto disciplinario que imita castigos de la infancia. "Recibir" indica que te obligan a lavarte la boca; "Dar" indica que impones la disciplina.

### 5.43 Animal Tail Anal Plugs

```text
Question : Animal Tail Anal Plugs
grupo Impact/Sensation Play
description Anal plugs with an animal tail attached for aesthetic or role-play purposes. Short Explanation: "Receiving" means you wear the plug with tail; "Giving" means you provide it to your partner.
```

- **Grupo sugerido no KCM:** `grp_roleplay_scenes`
- **`id` sugerido:** `item_tail_plugs`
- **Observação do cruzamento:** Plug anal com cauda de animal (pet play).
- **pt-BR:** **Plugs anais com cauda de animal** — Plugs anais com uma cauda de animal presa, para fins estéticos ou de roleplay. "Receber" indica que você usa o plug com cauda; "Dar" indica que você o coloca na parceria.
- **en-US:** **Animal tail anal plugs** — Anal plugs with an animal tail attached for aesthetic or role-play purposes. "Receiving" means you wear the plug with tail; "Giving" means you provide it to your partner.
- **es-ES:** **Plugs anales con cola de animal** — Plugs anales con una cola de animal sujeta, con fines estéticos o de juego de rol. "Recibir" indica que usas el plug con cola; "Dar" indica que se lo pones a tu pareja.

### 5.44 Belts

```text
Question : Belts
grupo Impact/Sensation Play
description Using a belt for impact play, allowing for both broad and focused strikes. Short Explanation: "Receiving" means you are struck with a belt; "Giving" means you use the belt to strike your partner.
```

- **Grupo sugerido no KCM:** `grp_impact_play`
- **`id` sugerido:** `item_belt_impact`
- **Observação do cruzamento:** Cinto como instrumento de impacto.
- **pt-BR:** **Cinto** — Usar um cinto em práticas de impacto, permitindo golpes amplos e também focados. "Receber" indica que você é golpeado com um cinto; "Dar" indica que você usa o cinto para golpear a parceria.
- **en-US:** **Belts** — Using a belt for impact play, allowing for both broad and focused strikes. "Receiving" means you are struck with a belt; "Giving" means you use the belt to strike your partner.
- **es-ES:** **Cinturón** — Usar un cinturón en prácticas de impacto, lo que permite golpes amplios y también focalizados. "Recibir" indica que te golpean con un cinturón; "Dar" indica que usas el cinturón para golpear a tu pareja.

### 5.45 Guns

```text
Question : Guns
grupo Impact/Sensation Play
description Using firearms for intimidation or to create loud noises (requires extreme caution and safety measures). Short Explanation: "Receiving" means you are subject to intimidation; "Giving" means you use the firearm under strict safety protocols.
```

- **Grupo sugerido no KCM:** `grp_breath_edge`
- **`id` sugerido:** `item_firearms_intimidation`
- **Observação do cruzamento:** Armas de fogo reais para intimidação; o KCM só aceita armas cenográficas (item_prop_weapons) — avaliar se deve entrar.
- **pt-BR:** **Armas de fogo** — Usar armas de fogo para intimidar ou produzir ruídos altos (exige extremo cuidado e medidas de segurança). "Receber" indica que você é alvo da intimidação; "Dar" indica que você usa a arma seguindo protocolos rígidos de segurança.
- **en-US:** **Guns** — Using firearms for intimidation or to create loud noises (requires extreme caution and safety measures). "Receiving" means you are subject to intimidation; "Giving" means you use the firearm under strict safety protocols.
- **es-ES:** **Armas de fuego** — Usar armas de fuego para intimidar o producir ruidos fuertes (requiere extremo cuidado y medidas de seguridad). "Recibir" indica que eres objeto de la intimidación; "Dar" indica que usas el arma siguiendo protocolos estrictos de seguridad.

### 5.46 Whipping - Belt

```text
Question : Whipping - Belt
grupo Impact/Sensation Play
description You slide the belt from your waist and her breath catches before leather even touches skin. Belt whipping carries psychological weight — the sound alone reminds her who's in charge.
```

- **Grupo sugerido no KCM:** `grp_impact_play`
- **`id` sugerido:** `item_belt_impact`
- **Observação do cruzamento:** Chicotadas com cinto (duplicata semântica de "Belts").
- **pt-BR:** **Chicotadas com cinto** — Você tira o cinto da cintura e a respiração da outra pessoa falha antes mesmo de o couro tocar a pele. As chicotadas com cinto têm peso psicológico: só o som já lembra quem está no comando.
- **en-US:** **Belt whipping** — You slide the belt from your waist and your partner's breath catches before leather even touches skin. Belt whipping carries psychological weight: the sound alone is a reminder of who is in charge.
- **es-ES:** **Latigazos con cinturón** — Sacas el cinturón de la cintura y a la otra persona se le corta la respiración antes de que el cuero toque la piel. Los latigazos con cinturón tienen peso psicológico: solo el sonido ya recuerda quién está al mando.

### 5.47 Temporary (Pen or Lipstick)

```text
Question : Temporary (Pen or Lipstick)
grupo Marking
description Using temporary markers such as pens or lipstick to write, draw, or leave messages on the skin. These marks are non-permanent and often used for playful humiliation, ownership symbols, or artistic expression in BDSM scenes. Short Explanation: "Receiving" means you have temporary markings applied; "Giving" means you create the temporary marks on your partner.
```

- **Grupo sugerido no KCM:** `grp_sensation_pain`
- **`id` sugerido:** `item_temporary_marking`
- **Observação do cruzamento:** Marcas temporárias com caneta ou batom (escrever no corpo).
- **pt-BR:** **Marcas temporárias (caneta ou batom)** — Usar marcadores temporários, como canetas ou batom, para escrever, desenhar ou deixar mensagens na pele. Essas marcas não são permanentes e costumam ser usadas para humilhação lúdica, símbolos de posse ou expressão artística em cenas BDSM. "Receber" indica que você recebe as marcas temporárias; "Dar" indica que você as faz na parceria.
- **en-US:** **Temporary marking (pen or lipstick)** — Using temporary markers such as pens or lipstick to write, draw, or leave messages on the skin. These marks are non-permanent and often used for playful humiliation, ownership symbols, or artistic expression in BDSM scenes. "Receiving" means you have temporary markings applied; "Giving" means you create the temporary marks on your partner.
- **es-ES:** **Marcas temporales (bolígrafo o pintalabios)** — Usar marcadores temporales, como bolígrafos o pintalabios, para escribir, dibujar o dejar mensajes en la piel. Estas marcas no son permanentes y suelen usarse para humillación lúdica, símbolos de posesión o expresión artística en escenas BDSM. "Recibir" indica que recibes las marcas temporales; "Dar" indica que las haces en tu pareja.

### 5.48 Swapping (with one other couple)

```text
Question : Swapping (with one other couple)
grupo Non-monogamy
description Couples exchanging partners for a mutual sexual experience. Short Explanation: "Receiving" means you experience partner swapping; "Giving" means you exchange partners in the swap.
```

- **Grupo sugerido no KCM:** `grp_group_exhibition`
- **`id` sugerido:** `item_partner_swapping`
- **Observação do cruzamento:** Troca de casais (um casal).
- **pt-BR:** **Troca de casais (com outro casal)** — Casais que trocam de parceria para uma experiência sexual mútua. "Receber" indica que você vivencia a troca de parcerias; "Dar" indica que você troca de parceria na dinâmica.
- **en-US:** **Swapping (with one other couple)** — Couples exchanging partners for a mutual sexual experience. "Receiving" means you experience partner swapping; "Giving" means you exchange partners in the swap.
- **es-ES:** **Intercambio de parejas (con otra pareja)** — Parejas que intercambian a sus miembros para una experiencia sexual mutua. "Recibir" indica que vives el intercambio de parejas; "Dar" indica que intercambias de pareja en la dinámica.

### 5.49 Swinging (multiple couples)

```text
Question : Swinging (multiple couples)
grupo Non-monogamy
description Multiple couples engaging in sexual activities with one another in a social and consensual setting. Short Explanation: "Receiving" means you participate as one of the couples; "Giving" means you engage in the swinging dynamic.
```

- **Grupo sugerido no KCM:** `grp_group_exhibition`
- **`id` sugerido:** `item_swinging`
- **Observação do cruzamento:** Swing (vários casais).
- **pt-BR:** **Swing (vários casais)** — Vários casais praticando atividades sexuais entre si em um ambiente social e consensual. "Receber" indica que você participa como um dos casais; "Dar" indica que você participa da dinâmica de swing.
- **en-US:** **Swinging (multiple couples)** — Multiple couples engaging in sexual activities with one another in a social and consensual setting. "Receiving" means you participate as one of the couples; "Giving" means you engage in the swinging dynamic.
- **es-ES:** **Swinger (varias parejas)** — Varias parejas que mantienen actividades sexuales entre sí en un entorno social y consensuado. "Recibir" indica que participas como una de las parejas; "Dar" indica que participas en la dinámica swinger.

### 5.50 Name change

```text
Question : Name change
grupo Role Play
description Roleplay where a partner adopts a new name or persona, often used in power exchange dynamics. Short Explanation: "Receiving" means you accept a new identity; "Giving" means you assign the new name.
```

- **Grupo sugerido no KCM:** `grp_roleplay_scenes`
- **`id` sugerido:** `item_name_change`
- **Observação do cruzamento:** Troca de nome/persona no roleplay.
- **pt-BR:** **Troca de nome** — Roleplay em que a parceria adota um novo nome ou uma nova persona, muitas vezes usado em dinâmicas de troca de poder. "Receber" indica que você aceita uma nova identidade; "Dar" indica que você atribui o novo nome.
- **en-US:** **Name change** — Roleplay where a partner adopts a new name or persona, often used in power exchange dynamics. "Receiving" means you accept a new identity; "Giving" means you assign the new name.
- **es-ES:** **Cambio de nombre** — Juego de rol en el que la pareja adopta un nuevo nombre o una nueva personalidad, a menudo usado en dinámicas de intercambio de poder. "Recibir" indica que aceptas una nueva identidad; "Dar" indica que asignas el nuevo nombre.

### 5.51 Other roleplaying

```text
Question : Other roleplaying
grupo Role Play
description Any other form of roleplaying that doesn't fit into a specific category, based on individual interests. Short Explanation: "Receiving" means you engage in diverse roleplay; "Giving" means you direct the scenario.
```

- **Grupo sugerido no KCM:** `grp_roleplay_scenes`
- **`id` sugerido:** `item_other_roleplay`
- **Observação do cruzamento:** "Outro roleplay" genérico — não recomendado como pergunta.
- **pt-BR:** **Outros roleplays** — Qualquer outra forma de roleplay que não se encaixe em uma categoria específica, conforme os interesses individuais. "Receber" indica que você participa de roleplays diversos; "Dar" indica que você dirige o cenário.
- **en-US:** **Other roleplaying** — Any other form of roleplaying that does not fit into a specific category, based on individual interests. "Receiving" means you engage in diverse roleplay; "Giving" means you direct the scenario.
- **es-ES:** **Otros juegos de rol** — Cualquier otra forma de juego de rol que no encaje en una categoría específica, según los intereses individuales. "Recibir" indica que participas en juegos de rol diversos; "Dar" indica que diriges la escena.

### 5.52 Psych ward play

```text
Question : Psych ward play
grupo Role Play
description Roleplay that involves enacting scenes set in a psychiatric ward, focusing on control and psychological power dynamics. Short Explanation: "Receiving" means you experience the psych ward roleplay; "Giving" means you direct the scenario.
```

- **Grupo sugerido no KCM:** `grp_roleplay_scenes`
- **`id` sugerido:** `item_psych_ward_play`
- **Observação do cruzamento:** Roleplay de ala psiquiátrica.
- **pt-BR:** **Roleplay de ala psiquiátrica** — Roleplay que encena cenas ambientadas em uma ala psiquiátrica, com foco em controle e dinâmicas de poder psicológico. "Receber" indica que você vivencia o roleplay de ala psiquiátrica; "Dar" indica que você dirige o cenário.
- **en-US:** **Psych ward play** — Roleplay that involves enacting scenes set in a psychiatric ward, focusing on control and psychological power dynamics. "Receiving" means you experience the psych ward roleplay; "Giving" means you direct the scenario.
- **es-ES:** **Juego de rol de pabellón psiquiátrico** — Juego de rol que representa escenas ambientadas en un pabellón psiquiátrico, centrado en el control y en dinámicas de poder psicológico. "Recibir" indica que vives el juego de rol de pabellón psiquiátrico; "Dar" indica que diriges la escena.

### 5.53 Role Playing Light

```text
Question : Role Playing Light
grupo Role Play
description Beginner-friendly role play scenarios for couples to explore together.
```

- **Grupo sugerido no KCM:** `grp_roleplay_scenes`
- **`id` sugerido:** `item_light_roleplay`
- **Observação do cruzamento:** "Roleplay leve" genérico — não recomendado como pergunta.
- **pt-BR:** **Roleplay leve** — Cenários de roleplay para iniciantes que casais podem explorar juntos.
- **en-US:** **Light roleplay** — Beginner-friendly role play scenarios for couples to explore together.
- **es-ES:** **Juego de rol ligero** — Escenas de juego de rol para principiantes que las parejas pueden explorar juntas.

### 5.54 Switching roles (Top/bottom)

```text
Question : Switching roles (Top/bottom)
grupo Role Play
description Partners exchanging roles, where the dominant partner becomes submissive and vice versa. Short Explanation: "Receiving" means you experience the opposite role temporarily; "Giving" means you alternate the dominant role.
```

- **Grupo sugerido no KCM:** `grp_roleplay_scenes`
- **`id` sugerido:** `item_switching_roles`
- **Observação do cruzamento:** Troca de papéis (top/bottom) — característica de perfil, não prática.
- **pt-BR:** **Troca de papéis (ativo/passivo)** — Pessoas trocando de papéis, em que quem domina passa a se submeter e vice-versa. "Receber" indica que você vivencia temporariamente o papel oposto; "Dar" indica que você alterna o papel dominante.
- **en-US:** **Switching roles (top/bottom)** — Partners exchanging roles, where the dominant partner becomes submissive and vice versa. "Receiving" means you experience the opposite role temporarily; "Giving" means you alternate the dominant role.
- **es-ES:** **Cambio de roles (activo/pasivo)** — Personas que intercambian roles, donde quien domina pasa a someterse y viceversa. "Recibir" indica que vives temporalmente el rol opuesto; "Dar" indica que alternas el rol dominante.

### 5.55 Harems (serving with other subs)

```text
Question : Harems (serving with other subs)
grupo Service & Restricted/Controlled Behavior
description Serving in a group of submissives for one or more dominants. Short Explanation: "Receiving" means you are one submissive in the group; "Giving" means you manage or select from the group.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_harem_service`
- **Observação do cruzamento:** Harém: servir em grupo de pessoas submissas.
- **pt-BR:** **Harém (servir com outras pessoas submissas)** — Servir em um grupo de pessoas submissas para um ou mais dominantes. "Receber" indica que você é uma das pessoas submissas do grupo; "Dar" indica que você gerencia ou escolhe dentro do grupo.
- **en-US:** **Harem (serving with other subs)** — Serving in a group of submissives for one or more dominants. "Receiving" means you are one submissive in the group; "Giving" means you manage or select from the group.
- **es-ES:** **Harén (servir con otras personas sumisas)** — Servir en un grupo de personas sumisas para una o más personas dominantes. "Recibir" indica que eres una de las personas sumisas del grupo; "Dar" indica que gestionas o eliges dentro del grupo.

### 5.56 Mantra and meditation

```text
Question : Mantra and meditation
grupo Service & Restricted/Controlled Behavior
description Using mantras and meditation for focus, submission, or discipline.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_mantra_meditation`
- **Observação do cruzamento:** Mantras e meditação para foco/submissão.
- **pt-BR:** **Mantras e meditação** — Usar mantras e meditação para foco, submissão ou disciplina.
- **en-US:** **Mantra and meditation** — Using mantras and meditation for focus, submission, or discipline.
- **es-ES:** **Mantras y meditación** — Usar mantras y meditación para la concentración, la sumisión o la disciplina.

### 5.57 Personality modification

```text
Question : Personality modification
grupo Service & Restricted/Controlled Behavior
description Being trained to change behaviors or personality traits. Short Explanation: "Receiving" means you undergo personality modification; "Giving" means you direct the modification.
```

- **Grupo sugerido no KCM:** `grp_domination_power`
- **`id` sugerido:** `item_personality_modification`
- **Observação do cruzamento:** Modificação de personalidade/comportamento.
- **pt-BR:** **Modificação de personalidade** — Ser treinado para mudar comportamentos ou traços de personalidade. "Receber" indica que você passa pela modificação de personalidade; "Dar" indica que você dirige a modificação.
- **en-US:** **Personality modification** — Being trained to change behaviors or personality traits. "Receiving" means you undergo personality modification; "Giving" means you direct the modification.
- **es-ES:** **Modificación de la personalidad** — Ser entrenado para cambiar comportamientos o rasgos de personalidad. "Recibir" indica que pasas por la modificación de personalidad; "Dar" indica que diriges la modificación.

### 5.58 Catheterization

```text
Question : Catheterization
grupo Sexual Practices
description Insertion of a catheter into the urethra, sometimes used in medical play. Short Explanation: "Receiving" means you undergo catheterization; "Giving" means you perform it on your partner.
```

- **Grupo sugerido no KCM:** `grp_breath_edge`
- **`id` sugerido:** `item_catheterization`
- **Observação do cruzamento:** Cateterismo uretral; próximo de sounding, mas é procedimento distinto.
- **pt-BR:** **Cateterismo** — Inserção de um cateter na uretra, às vezes usada em roleplay médico. "Receber" indica que você passa pelo cateterismo; "Dar" indica que você o realiza na parceria.
- **en-US:** **Catheterization** — Insertion of a catheter into the urethra, sometimes used in medical play. "Receiving" means you undergo catheterization; "Giving" means you perform it on your partner.
- **es-ES:** **Cateterismo** — Inserción de un catéter en la uretra, a veces usada en juegos de rol médicos. "Recibir" indica que pasas por el cateterismo; "Dar" indica que lo realizas en tu pareja.

### 5.59 Outdoor sex

```text
Question : Outdoor sex
grupo Sexual Practices
description The thrill of being caught, the rush of fresh air on bare skin — outdoor sex turns the whole world into your playground. There's something primal about taking what you want under open sky.
```

- **Grupo sugerido no KCM:** `grp_group_exhibition`
- **`id` sugerido:** `item_outdoor_sex`
- **Observação do cruzamento:** Sexo ao ar livre.
- **pt-BR:** **Sexo ao ar livre** — A emoção de poder ser pego, o ar fresco na pele: o sexo ao ar livre transforma o mundo inteiro em playground. Há algo de primal em fazer o que se deseja sob o céu aberto.
- **en-US:** **Outdoor sex** — The thrill of possibly being caught, the rush of fresh air on bare skin: outdoor sex turns the whole world into a playground. There is something primal about doing what you want under the open sky.
- **es-ES:** **Sexo al aire libre** — La emoción de poder ser descubierto, el aire fresco sobre la piel: el sexo al aire libre convierte el mundo entero en un patio de juegos. Hay algo primitivo en hacer lo que se desea bajo el cielo abierto.

### 5.60 Phone sex (with others)

```text
Question : Phone sex (with others)
grupo Sexual Practices
description Engaging in explicit phone conversations with someone outside of a relationship. Short Explanation: "Receiving" means you listen to explicit phone sex; "Giving" means you engage in the conversation.
```

- **Grupo sugerido no KCM:** `grp_sexual_acts`
- **`id` sugerido:** `item_phone_sex_others`
- **Observação do cruzamento:** Sexo por telefone com outras pessoas.
- **pt-BR:** **Sexo por telefone (com outras pessoas)** — Ter conversas telefônicas explícitas com alguém fora do relacionamento. "Receber" indica que você ouve o sexo por telefone; "Dar" indica que você conduz a conversa.
- **en-US:** **Phone sex (with others)** — Engaging in explicit phone conversations with someone outside of a relationship. "Receiving" means you listen to explicit phone sex; "Giving" means you engage in the conversation.
- **es-ES:** **Sexo telefónico (con otras personas)** — Mantener conversaciones telefónicas explícitas con alguien fuera de la relación. "Recibir" indica que escuchas el sexo telefónico; "Dar" indica que llevas la conversación.

### 5.61 Phone sex (with partner)

```text
Question : Phone sex (with partner)
grupo Sexual Practices
description Engaging in explicit phone conversations with a partner. Short Explanation: "Receiving" means you participate in phone sex with your partner; "Giving" means you actively engage in the call.
```

- **Grupo sugerido no KCM:** `grp_sexual_acts`
- **`id` sugerido:** `item_phone_sex_partner`
- **Observação do cruzamento:** Sexo por telefone com a parceria.
- **pt-BR:** **Sexo por telefone (com a parceria)** — Ter conversas telefônicas explícitas com a parceria. "Receber" indica que você participa do sexo por telefone com a parceria; "Dar" indica que você conduz a ligação.
- **en-US:** **Phone sex (with partner)** — Engaging in explicit phone conversations with a partner. "Receiving" means you participate in phone sex with your partner; "Giving" means you actively engage in the call.
- **es-ES:** **Sexo telefónico (con la pareja)** — Mantener conversaciones telefónicas explícitas con la pareja. "Recibir" indica que participas en el sexo telefónico con tu pareja; "Dar" indica que llevas la llamada.

### 5.62 Prostrate stimulation

```text
Question : Prostrate stimulation
grupo Sexual Practices
description Stimulating the prostate gland in the male rectum for intense pleasure. Short Explanation: "Receiving" means you have your prostate stimulated; "Giving" means you stimulate your partner’s prostate.
```

- **Grupo sugerido no KCM:** `grp_sexual_acts`
- **`id` sugerido:** `item_prostate_stimulation`
- **Observação do cruzamento:** Estimulação da próstata.
- **pt-BR:** **Estimulação da próstata** — Estimular a próstata, no reto, para um prazer intenso. "Receber" indica que sua próstata é estimulada; "Dar" indica que você estimula a próstata da parceria.
- **en-US:** **Prostate stimulation** — Stimulating the prostate gland in the rectum for intense pleasure. "Receiving" means you have your prostate stimulated; "Giving" means you stimulate your partner's prostate.
- **es-ES:** **Estimulación de la próstata** — Estimular la próstata, en el recto, para un placer intenso. "Recibir" indica que estimulan tu próstata; "Dar" indica que estimulas la próstata de tu pareja.

### 5.63 Triple Penetration – Toys

```text
Question : Triple Penetration – Toys
grupo Sexual Practices
description Simultaneous penetration of three orifices using sex toys. Short Explanation: "Receiving" means you are penetrated by toys in three places; "Giving" means you use toys for triple penetration.
```

- **Grupo sugerido no KCM:** `grp_sexual_acts`
- **`id` sugerido:** `item_triple_penetration`
- **Observação do cruzamento:** Penetração tripla com brinquedos.
- **pt-BR:** **Penetração tripla (com brinquedos)** — Penetração simultânea de três orifícios usando brinquedos sexuais. "Receber" indica que você é penetrado por brinquedos em três lugares; "Dar" indica que você usa brinquedos para a penetração tripla.
- **en-US:** **Triple penetration (toys)** — Simultaneous penetration of three orifices using sex toys. "Receiving" means you are penetrated by toys in three places; "Giving" means you use toys for triple penetration.
- **es-ES:** **Triple penetración (con juguetes)** — Penetración simultánea de tres orificios usando juguetes sexuales. "Recibir" indica que te penetran con juguetes en tres lugares; "Dar" indica que usas juguetes para la triple penetración.

### 5.64 Triple penetration

```text
Question : Triple penetration
grupo Sexual Practices
description Simultaneous penetration of the anus, vagina, and mouth. Short Explanation: "Receiving" means you experience triple penetration; "Giving" means you facilitate it.
```

- **Grupo sugerido no KCM:** `grp_sexual_acts`
- **`id` sugerido:** `item_triple_penetration`
- **Observação do cruzamento:** Penetração tripla.
- **pt-BR:** **Penetração tripla** — Penetração simultânea do ânus, da vagina e da boca. "Receber" indica que você vivencia a penetração tripla; "Dar" indica que você conduz a penetração tripla.
- **en-US:** **Triple penetration** — Simultaneous penetration of the anus, vagina, and mouth. "Receiving" means you experience triple penetration; "Giving" means you facilitate it.
- **es-ES:** **Triple penetración** — Penetración simultánea del ano, la vagina y la boca. "Recibir" indica que vives la triple penetración; "Dar" indica que facilitas la triple penetración.

### 5.65 Bestiality (sex with animals)

```text
Question : Bestiality (sex with animals)
grupo Uncategorized
description Engaging in sexual activity with animals. Short Explanation: Due to legal and ethical restrictions, this activity is not supported. (Content flagged)
```

- **Grupo sugerido no KCM:** `grp_sexual_acts`
- **`id` sugerido:** `item_bestiality_do_not_add`
- **Observação do cruzamento:** Bestialidade — a própria fonte marca como não suportada ("not supported", conteúdo sinalizado); recomendação: NÃO incluir.
- **pt-BR:** **Bestialidade (sexo com animais)** — Praticar atividade sexual com animais. A própria fonte informa que, por restrições legais e éticas, esta atividade não é suportada (conteúdo sinalizado). Recomendação: não incluir no KCM.
- **en-US:** **Bestiality (sex with animals)** — Engaging in sexual activity with animals. The source itself states that, due to legal and ethical restrictions, this activity is not supported (content flagged). Recommendation: do not add it to KCM.
- **es-ES:** **Bestialismo (sexo con animales)** — Mantener actividad sexual con animales. La propia fuente indica que, por restricciones legales y éticas, esta actividad no está admitida (contenido señalado). Recomendación: no incluirla en KCM.

### 5.66 Outdoor scenes

```text
Question : Outdoor scenes
grupo Voyeurism/Exhibitionism
description Performing sexual or roleplay activities outdoors. Short Explanation: "Receiving" means you engage in outdoor play; "Giving" means you set up outdoor scenes.
```

- **Grupo sugerido no KCM:** `grp_group_exhibition`
- **`id` sugerido:** `item_outdoor_sex`
- **Observação do cruzamento:** Cenas/práticas ao ar livre; duplicata semântica de "Outdoor sex".
- **pt-BR:** **Cenas ao ar livre** — Realizar atividades sexuais ou de roleplay ao ar livre. "Receber" indica que você participa da prática ao ar livre; "Dar" indica que você prepara as cenas ao ar livre.
- **en-US:** **Outdoor scenes** — Performing sexual or roleplay activities outdoors. "Receiving" means you engage in outdoor play; "Giving" means you set up outdoor scenes.
- **es-ES:** **Escenas al aire libre** — Realizar actividades sexuales o de juego de rol al aire libre. "Recibir" indica que participas en la práctica al aire libre; "Dar" indica que preparas las escenas al aire libre.

## 6. Duplicatas e itens que pedem decisão

| Situação | Itens da fonte | Sugestão |
|---|---|---|
| Duplicata semântica | Human Toilet; Serving as Toilet | Criar uma única pergunta `item_human_toilet` |
| Duplicata semântica | Predicament; Predicament Bondage | Criar uma única pergunta `item_predicament_bondage` |
| Duplicata semântica | Public Humiliation; Humiliation in public | Criar uma única pergunta `item_public_humiliation` |
| Duplicata semântica | Slutty Clothing (Public); Sexy clothing (public) | Criar uma única pergunta `item_revealing_clothing_public` |
| Duplicata semântica | Belts; Whipping - Belt | Criar uma única pergunta `item_belt_impact` |
| Duplicata semântica | Outdoor sex; Outdoor scenes | Criar uma única pergunta `item_outdoor_sex` |
| Duplicata semântica | Triple Penetration – Toys; Triple penetration | Criar uma única pergunta `item_triple_penetration` |
| Não incluir | Bestiality (sex with animals) | A própria fonte marca como não suportada por restrições legais e éticas |
| Genérico / não é prática | Other roleplaying; Role Playing Light; Switching roles (Top/bottom) | Não criar pergunta; "Switching" é característica de perfil |
| Sensível | Guns | O KCM só trata armas cenográficas (`item_prop_weapons`, "nunca use arma real"); decidir se entra com aviso de risco |
| Já existe como pergunta sem escala | Duration e variantes de tempo de contenção → `item_bondage_duration`; Marking/Bruising → `item_visible_marks`; fotos/vídeos → `item_photos_videos` | Considerados existentes; se desejado, podem virar perguntas de escala |

## 7. Impacto na Edição Simplificada

- Cada termo faltante incorporado à Edição Completa como pergunta `scale_matrix` passa a aparecer **automaticamente** na Edição Simplificada, porque ela é uma projeção dinâmica (`type === scale_matrix`) do catálogo da Completa.
- Se todos os conceitos distintos recomendados forem adicionados como escala, a Edição Completa passaria de 185 para até 240 perguntas e a Simplificada de 166 para até 221 (descontando bestialidade e os 3 itens genéricos). O número final depende das decisões da seção 6.
