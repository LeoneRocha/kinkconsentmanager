# Termos faltantes para complementar a Edição Completa

> Feature: **Modo Sim / Talvez / Não (Edição Simplificada)** · Kink Consent Manager (KCM)  
> Levantamento de 27/12/2026 (horário de Brasília), com o mapeamento final decidido pelo PO na mesma data. Somente documentação: nenhum arquivo de `frontend/` ou `backend/` foi alterado.
> **Atualização (29/12/2026):** `item_phone_sex_partner` foi unificada em `item_phone_sex_others` (título "Sexo por telefone") e `item_public_visible_bondage`, `item_name_change`, `item_small_penis_humiliation`, `item_sexual_inadequacy_humiliation`, `item_public_verbal_humiliation`, `item_emasculation` e `item_privacy_removal` foram retiradas do catálogo, sem transferir respostas; `item_erotic_humiliation` foi incluída. Na mesma data entraram `item_praise_kink`, `item_primal_play`, `item_sexting`, `item_grinding`, `item_co_topping` e `item_rape_play` ([levantamento de novas práticas](./LEVANTAMENTO_NOVAS_PRATICAS.md)). O estado atual está na entrada de 29/12/2026 do [CHANGELOG](../../CHANGELOG.md). O conteúdo abaixo é o levantamento original, mantido como histórico.

## 1. Como a varredura foi feita

- **Fonte principal:** `https://app.kinkchecklist.com/try` ("Try the checklist"). A página é uma SPA (React/Vite). O HTML inicial não traz as perguntas; elas vêm da API pública do próprio site (Supabase REST, tabela `activities` com `categories`).
- **Extração real:** foram baixados o bundle `index-Av2U_DgT.js` e os chunks `Try-Bs7Syozw.js`, `ActivityList-Cd2-IkJG.js` e `use-activities-gMZJsa45.js`. O código de `getActivitiesWithCategories()` mostra o filtro aplicado pela página: exclui nomes que começam com `[MERGED]` e exclui a lista fixa `Anal Toys`, `Body worship`, `Bondage - All day/multi day`, `Massage`, `Gor Slave Training (positions)`, `Chores (domestic service)`, `Age play (not pedophilia)`, `Bathroom Use Control` e `Dildos - Oral`.
- **Conferência visual:** a mesma página foi renderizada com Chrome headless (`--dump-dom`). Os contadores por categoria exibidos na tela batem exatamente com a extração (ex.: "Dominance and Submission · All (127)", "Sexual Practices · All (75)", "Bondage · All (91)"). O card mostra título, badge da categoria, descrição, botões **No / Maybe / Yes**, **Skip** e **More options**.
- **Complemento:** `https://kinkchecklist.com/yes-no-maybe-list` e `https://kinkchecklist.com/public-activities` (títulos "510+ Activities" / "510+ Kinks") repetem o mesmo catálogo: 508 dos 518 nomes aparecem literalmente no HTML e os outros 10 são variações de grafia ou o item sinalizado "Bestiality (sex with animals)"; `/list-of-kinks` responde 404. O site público não acrescenta termos relevantes.
- **KCM:** `frontend/src/assets/schemas/checklist-v1-complete.json` (idêntico ao catálogo embutido do backend) e `frontend/src/assets/i18n/questions/en-US.json` / `pt-BR.json`.
- **Critério de cruzamento:** título exato, sinônimos e equivalência semântica (incluindo variantes de material, tamanho ou intensidade da mesma prática, ex.: "Gags - Ball", "Gags - Tape" → `item_gag`). Quando a descrição do KCM já cita a variante (ex.: "penis rings" em `item_gear_toys_vibrators`), o termo foi considerado existente. Os casos limítrofes estão anotados na coluna "Correspondência" e na seção 7.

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
| — excluídos (animais) | 1 |
| — já cobertos por pergunta existente | 1 |
| **Perguntas novas a criar** | **57** |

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

São **66** itens da fonte sem equivalente no KCM. Cada um traz o texto original em inglês, exatamente como publicado, e o **destino** decidido. O original serve só de rastreabilidade: **não copiar** para o aplicativo. Os textos que valem estão na seção 6.

### 5.1 Chamber pot use

```text
Question : Chamber pot use
grupo Bodily Fluids and Functions
description Using a chamber pot as part of roleplay or humiliation scenarios. Short Explanation: For this activity, "Receiving" implies you are the one subjected to the humiliation involving a chamber pot, while "Giving" means you administer or enforce it. Choose based on your negotiated roles.
```

- **Destino:** `item_chamber_pot` em `grp_body_fluids` (textos na seção 6).

### 5.2 Human Toilet

```text
Question : Human Toilet
grupo Bodily Fluids and Functions
description She accepts what others would never imagine — and in doing so, proves her submission knows no limits. Human toilet play is extreme degradation that obliterates boundaries, reserved only for dynamics built on absolute trust.
```

- **Destino:** `item_human_toilet` em `grp_body_fluids`, unificado com 5.28 (textos na seção 6).

### 5.3 Swallowing urine

```text
Question : Swallowing urine
grupo Bodily Fluids and Functions
description Drinking urine as part of water sports play. Short Explanation: In a D/s dynamic, if you select "Receiving," you will be the partner who drinks urine, while "Giving" means you provide it. Typically, dominants receive and submissives give, but choose according to your negotiated roles.
```

- **Destino:** `item_urine_drinking` em `grp_body_fluids` (textos na seção 6).

### 5.4 Chains

```text
Question : Chains
grupo Bondage
description Metal restraints used for weight, restriction, and sound effects. Short Explanation: "Receiving" means you are restrained with chains, while "Giving" means you use chains to restrain your partner.
```

- **Destino:** `item_chains` em `grp_bondage_restraint` (textos na seção 6).

### 5.5 Hair

```text
Question : Hair
grupo Bondage
description Using the hair as a point of bondage, such as tying it to restraints or pulling it for control. Short Explanation: "Receiving" means you experience hair being used in restraint, while "Giving" means you use hair as part of your bondage technique.
```

- **Destino:** `item_hair_bondage` em `grp_bondage_restraint` (textos na seção 6).

### 5.6 Predicament

```text
Question : Predicament
grupo Bondage
description She can ease the strain on her wrists — but only by tightening the rope around her thighs. Every position is a choice, every moment a trade-off. That's predicament bondage: where you control which discomfort she embraces.
```

- **Destino:** `item_predicament_bondage` em `grp_bondage_restraint`, unificado com 5.7 (textos na seção 6).

### 5.7 Predicament Bondage

```text
Question : Predicament Bondage
grupo Bondage
description What if the ropes weren't just holding her still — but forcing her to make an impossible choice? That's predicament bondage: where every position is a trade-off, and you control which discomfort she embraces.
```

- **Destino:** `item_predicament_bondage` em `grp_bondage_restraint`, unificado com 5.6 (textos na seção 6).

### 5.8 Public bondage, visible

```text
Question : Public bondage, visible
grupo Bondage
description Bondage that is visible to others in a public or semi-public setting. Short Explanation: "Receiving" means you are visibly restrained, while "Giving" means you impose visible bondage on your partner.
```

- **Destino:** `item_public_visible_bondage` em `grp_bondage_restraint` (textos na seção 6).

### 5.9 Tape Bondage

```text
Question : Tape Bondage
grupo Bondage
description Using tape for restraint or to create sensations on the skin. Short Explanation: "Receiving" means you experience restraint with tape, while "Giving" means you use tape to bind your partner.
```

- **Destino:** `item_tape_bondage` em `grp_bondage_restraint` (textos na seção 6).

### 5.10 Zip ties

```text
Question : Zip ties
grupo Bondage
description Plastic cable ties used for quick and secure restraint. Short Explanation: "Receiving" means you are bound with zip ties, while "Giving" means you apply them to restrain your partner.
```

- **Destino:** `item_zip_ties` em `grp_bondage_restraint` (textos na seção 6).

### 5.11 Being used/treated as a sex toy

```text
Question : Being used/treated as a sex toy
grupo Dominance and Submission
description Being treated as a sex toy or object for a partner's pleasure. Short Explanation: "Receiving" means you are the object of pleasure; "Giving" means you treat your partner as such.
```

- **Destino:** `item_sex_toy_objectification` em `grp_domination_power` (textos na seção 6).

### 5.12 Bimbofication

```text
Question : Bimbofication
grupo Dominance and Submission
description Transforming a partner into a "bimbo" stereotype, often involving changes to their appearance, behavior, and intelligence. Short Explanation: "Receiving" means you are transformed through bimbofication; "Giving" means you orchestrate the transformation.
```

- **Destino:** `item_bimbofication` em `grp_roleplay_gear` (textos na seção 6).

### 5.13 Burping

```text
Question : Burping
grupo Dominance and Submission
description Controlling or shaming a partner for burping, often as a way to enforce etiquette or control bodily functions. Short Explanation: "Receiving" means you are shamed for burping; "Giving" means you enforce proper behavior.
```

- **Destino:** `item_burping_control` em `grp_domination_power` (textos na seção 6).

### 5.14 Emasculation

```text
Question : Emasculation
grupo Dominance and Submission
description Humiliating a male partner by attacking their masculinity or sexual prowess. Short Explanation: "Receiving" means you are humiliated regarding your masculinity; "Giving" means you enact the humiliation.
```

- **Destino:** `item_emasculation` em `grp_domination_power` (textos na seção 6).

### 5.15 Escaping Bondage

```text
Question : Escaping Bondage
grupo Dominance and Submission
description Attempting to escape from bondage, either as a challenge or as part of a pre-negotiated scenario. Short Explanation: "Receiving" means you are bound and attempting escape; "Giving" means you set up the challenge.
```

- **Destino:** `item_bondage_escape` em `grp_bondage_restraint` (textos na seção 6).

### 5.16 Forced Bedwetting

```text
Question : Forced Bedwetting
grupo Dominance and Submission
description Forcing or encouraging a partner to wet the bed, often as a form of regression or humiliation. Short Explanation: "Receiving" means you are induced to bedwet; "Giving" means you impose the act.
```

- **Destino:** `item_forced_bedwetting` em `grp_body_fluids` (textos na seção 6).

### 5.17 Forced Pants Wetting

```text
Question : Forced Pants Wetting
grupo Dominance and Submission
description Forcing or encouraging a partner to wet their pants, often as a form of humiliation or regression. Short Explanation: "Receiving" means you are compelled to wet your pants; "Giving" means you enforce the humiliation.
```

- **Destino:** `item_forced_pants_wetting` em `grp_body_fluids` (textos na seção 6).

### 5.18 Isolation

```text
Question : Isolation
grupo Dominance and Submission
description Controlled separation or confinement as part of power exchange dynamics.
```

- **Destino:** `item_isolation` em `grp_domination_power` (textos na seção 6).

### 5.19 Manicures

```text
Question : Manicures
grupo Dominance and Submission
description Performing manicures on a partner as a form of service or pampering. Short Explanation: "Receiving" means you receive the service; "Giving" means you provide it.
```

- **Destino:** `item_manicures` em `grp_affection_general` (textos na seção 6).

### 5.20 Mono/Poly Arrangement

```text
Question : Mono/Poly Arrangement
grupo Dominance and Submission
description Negotiating and establishing a relationship structure that allows for one or both partners to have other partners, often with specific rules and boundaries. Short Explanation: "Receiving" means you accept the arrangement; "Giving" means you set the rules and boundaries.
```

- **Destino:** `item_mono_poly_arrangement` em `grp_group_exhibition` (textos na seção 6).

### 5.21 Objectification

```text
Question : Objectification
grupo Dominance and Submission
description Treating a partner as an object, often for sexual gratification or to reinforce the power dynamic. Short Explanation: "Receiving" means you are objectified; "Giving" means you objectify your partner.
```

- **Destino:** `item_objectification` em `grp_domination_power` (textos na seção 6).

### 5.22 Playing together with other subs

```text
Question : Playing together with other subs
grupo Dominance and Submission
description Engaging in BDSM activities with other submissive partners, often under the control of a single dominant partner. Short Explanation: "Receiving" means you are one of the submissives involved; "Giving" means you direct the play as the dominant.
```

- **Destino:** `item_play_with_other_subs` em `grp_group_exhibition` (textos na seção 6).

### 5.23 Poses (Exposure, Embarrassing, etc)

```text
Question : Poses (Exposure, Embarrassing, etc)
grupo Dominance and Submission
description Requiring a partner to hold specific poses that are exposing, embarrassing, or uncomfortable. Short Explanation: "Receiving" means you are forced into such poses; "Giving" means you dictate them.
```

- **Destino:** `item_exposure_poses` em `grp_domination_power` (textos na seção 6).

### 5.24 Public Humiliation

```text
Question : Public Humiliation
grupo Dominance and Submission
description She feels their eyes on her as she follows your instructions — mortified, aroused, completely yours. Public humiliation takes your private dynamic into the world, turning everyday moments into tests of her devotion.
```

- **Destino:** `item_public_humiliation` em `grp_domination_power`, unificado com 5.40 (textos na seção 6).

### 5.25 Put on Display

```text
Question : Put on Display
grupo Dominance and Submission
description Putting a partner on display, either for private viewing or for an audience, often to show off their beauty or submission. Short Explanation: "Receiving" means you are displayed; "Giving" means you showcase your partner.
```

- **Destino:** `item_put_on_display` em `grp_group_exhibition` (textos na seção 6).

### 5.26 Removal of Privacy

```text
Question : Removal of Privacy
grupo Dominance and Submission
description Removing a partner's privacy, such as by monitoring their phone, email, or social media, or by installing cameras in their home. Short Explanation: "Receiving" means you lose your privacy; "Giving" means you strip your partner of theirs.
```

- **Destino:** `item_privacy_removal` em `grp_domination_power` (textos na seção 6).

### 5.27 Ruined Orgasms

```text
Question : Ruined Orgasms
grupo Dominance and Submission
description Intentionally interrupting or disrupting a partner's orgasm for power or control. Short Explanation: "Receiving" means your orgasm is interrupted; "Giving" means you control the interruption.
```

- **Destino:** `item_ruined_orgasms` em `grp_domination_power` (textos na seção 6).

### 5.28 Serving as Toilet

```text
Question : Serving as Toilet
grupo Dominance and Submission
description Being used as a toilet by a partner, a highly taboo and extreme form of humiliation. Short Explanation: "Receiving" means you accept being used as a toilet; "Giving" means you assign that role to your partner.
```

- **Destino:** `item_human_toilet` em `grp_body_fluids`, unificado com 5.2 (textos na seção 6).

### 5.29 Sexual Humiliation

```text
Question : Sexual Humiliation
grupo Dominance and Submission
description You see the flush creeping up her neck as your words land exactly where she's most vulnerable. Sexual humiliation isn't about cruelty — it's about knowing her secret shame so intimately that you can use it to set her free.
```

- **Destino:** `item_sexual_humiliation` em `grp_domination_power` (textos na seção 6).

### 5.30 Sexual Inadequacy Humiliation

```text
Question : Sexual Inadequacy Humiliation
grupo Dominance and Submission
description Humiliating a partner by criticizing their sexual performance or abilities. Short Explanation: "Receiving" means you are criticized for sexual inadequacy; "Giving" means you impose such criticism.
```

- **Destino:** `item_sexual_inadequacy_humiliation` em `grp_domination_power` (textos na seção 6).

### 5.31 Slut Training

```text
Question : Slut Training
grupo Dominance and Submission
description She hesitates at first — but with each task you assign, each boundary you help her dissolve, she discovers a side of herself she didn't know existed. Slut training isn't about degradation. It's about unlocking desires she's been too ashamed to admit.
```

- **Destino:** `item_slut_training` em `grp_domination_power` (textos na seção 6).

### 5.32 Slutty Clothing (Public)

```text
Question : Slutty Clothing (Public)
grupo Dominance and Submission
description Requiring a partner to wear revealing or provocative clothing in public spaces, adding an exhibitionist element to power exchange. Short Explanation: "Receiving" means you are exposed in public; "Giving" means you enforce public exposure.
```

- **Destino:** `item_revealing_clothing_public` em `grp_roleplay_gear`, unificado com 5.41 (textos na seção 6).

### 5.33 Small Penis Humiliation

```text
Question : Small Penis Humiliation
grupo Dominance and Submission
description He kneels before you, exposed and vulnerable. Your words cut to his deepest insecurity — and somehow, that's exactly what he craves. Small penis humiliation transforms shame into surrender, giving you both something unexpectedly powerful.
```

- **Destino:** `item_small_penis_humiliation` em `grp_domination_power` (textos na seção 6).

### 5.34 Subspace Exploration

```text
Question : Subspace Exploration
grupo Dominance and Submission
description Achieving and navigating the euphoric mental state during intense scenes.
```

- **Destino:** `item_subspace` em `grp_domination_power` (textos na seção 6).

### 5.35 Trust Building Exercises

```text
Question : Trust Building Exercises
grupo Dominance and Submission
description Activities designed to deepen trust and connection between partners.
```

- **Destino:** `item_trust_building` em `grp_affection_general` (textos na seção 6).

### 5.36 Verbal Humiliation (Public)

```text
Question : Verbal Humiliation (Public)
grupo Dominance and Submission
description Public verbal humiliation combines degrading language with the exposure of being witnessed by others, intensifying the power dynamic. Short Explanation: "Receiving" means you are publicly humiliated; "Giving" means you publicly humiliate your partner.
```

- **Destino:** `item_public_verbal_humiliation` em `grp_domination_power` (textos na seção 6).

### 5.37 Watching Bathroom Activities

```text
Question : Watching Bathroom Activities
grupo Dominance and Submission
description Watching a partner use the bathroom, either secretly or with their knowledge, often as a form of humiliation or control. Short Explanation: "Receiving" means you are watched during bathroom activities; "Giving" means you watch your partner.
```

- **Destino:** `item_watching_bathroom` em `grp_body_fluids` (textos na seção 6).

### 5.38 Spandex clothing

```text
Question : Spandex clothing
grupo Fetishes
description Wearing spandex for its tight fit and smooth texture. Short Explanation: "Receiving" means you wear spandex; "Giving" means you favor spandex attire for your partner.
```

- **Destino:** `item_spandex` em `grp_roleplay_gear` (textos na seção 6).

### 5.39 Underwear

```text
Question : Underwear
grupo Fetishes
description Fetishizing underwear, including wearing, sniffing, or collecting it. Short Explanation: "Receiving" means you are involved with underwear fetish; "Giving" means you dictate underwear preferences.
```

- **Destino:** `item_underwear_fetish` em `grp_roleplay_gear` (textos na seção 6).

### 5.40 Humiliation in public

```text
Question : Humiliation in public
grupo Humiliation
description Performing acts of embarrassment or degradation in a public or semi-public space. Short Explanation: "Receiving" means you are publicly humiliated; "Giving" means you publicly humiliate your partner.
```

- **Destino:** `item_public_humiliation` em `grp_domination_power`, unificado com 5.24 (textos na seção 6).

### 5.41 Sexy clothing (public)

```text
Question : Sexy clothing (public)
grupo Humiliation
description Wearing revealing or suggestive clothing in public. Short Explanation: "Receiving" means you display sexy clothing publicly; "Giving" means you dictate public attire.
```

- **Destino:** `item_revealing_clothing_public` em `grp_roleplay_gear`, unificado com 5.32 (textos na seção 6).

### 5.42 Washing mouth out with soap

```text
Question : Washing mouth out with soap
grupo Humiliation
description A discipline-based act mimicking childhood punishments. Short Explanation: "Receiving" means you are forced to wash your mouth; "Giving" means you impose the discipline.
```

- **Destino:** `item_soap_mouth_washing` em `grp_domination_power` (textos na seção 6).

### 5.43 Animal Tail Anal Plugs

```text
Question : Animal Tail Anal Plugs
grupo Impact/Sensation Play
description Anal plugs with an animal tail attached for aesthetic or role-play purposes. Short Explanation: "Receiving" means you wear the plug with tail; "Giving" means you provide it to your partner.
```

- **Destino:** `item_tail_plugs` em `grp_roleplay_scenes` (textos na seção 6).

### 5.44 Belts

```text
Question : Belts
grupo Impact/Sensation Play
description Using a belt for impact play, allowing for both broad and focused strikes. Short Explanation: "Receiving" means you are struck with a belt; "Giving" means you use the belt to strike your partner.
```

- **Destino:** `item_belt_impact` em `grp_impact_play`, unificado com 5.46 (textos na seção 6).

### 5.45 Guns

```text
Question : Guns
grupo Impact/Sensation Play
description Using firearms for intimidation or to create loud noises (requires extreme caution and safety measures). Short Explanation: "Receiving" means you are subject to intimidation; "Giving" means you use the firearm under strict safety protocols.
```

- **Destino:** coberto por `item_prop_weapons`, que já existe e só admite réplica cenográfica. Arma de fogo real não entra: contraria a regra do catálogo ("nunca use arma real").

### 5.46 Whipping - Belt

```text
Question : Whipping - Belt
grupo Impact/Sensation Play
description You slide the belt from your waist and her breath catches before leather even touches skin. Belt whipping carries psychological weight — the sound alone reminds her who's in charge.
```

- **Destino:** `item_belt_impact` em `grp_impact_play`, unificado com 5.44 (textos na seção 6).

### 5.47 Temporary (Pen or Lipstick)

```text
Question : Temporary (Pen or Lipstick)
grupo Marking
description Using temporary markers such as pens or lipstick to write, draw, or leave messages on the skin. These marks are non-permanent and often used for playful humiliation, ownership symbols, or artistic expression in BDSM scenes. Short Explanation: "Receiving" means you have temporary markings applied; "Giving" means you create the temporary marks on your partner.
```

- **Destino:** `item_temporary_marking` em `grp_sensation_pain` (textos na seção 6).

### 5.48 Swapping (with one other couple)

```text
Question : Swapping (with one other couple)
grupo Non-monogamy
description Couples exchanging partners for a mutual sexual experience. Short Explanation: "Receiving" means you experience partner swapping; "Giving" means you exchange partners in the swap.
```

- **Destino:** `item_partner_swapping` em `grp_group_exhibition` (textos na seção 6).

### 5.49 Swinging (multiple couples)

```text
Question : Swinging (multiple couples)
grupo Non-monogamy
description Multiple couples engaging in sexual activities with one another in a social and consensual setting. Short Explanation: "Receiving" means you participate as one of the couples; "Giving" means you engage in the swinging dynamic.
```

- **Destino:** `item_swinging` em `grp_group_exhibition` (textos na seção 6).

### 5.50 Name change

```text
Question : Name change
grupo Role Play
description Roleplay where a partner adopts a new name or persona, often used in power exchange dynamics. Short Explanation: "Receiving" means you accept a new identity; "Giving" means you assign the new name.
```

- **Destino:** `item_name_change` em `grp_roleplay_scenes` (textos na seção 6).

### 5.51 Other roleplaying

```text
Question : Other roleplaying
grupo Role Play
description Any other form of roleplaying that doesn't fit into a specific category, based on individual interests. Short Explanation: "Receiving" means you engage in diverse roleplay; "Giving" means you direct the scenario.
```

- **Destino:** `item_other_roleplay` em `grp_roleplay_scenes` (textos na seção 6).

### 5.52 Psych ward play

```text
Question : Psych ward play
grupo Role Play
description Roleplay that involves enacting scenes set in a psychiatric ward, focusing on control and psychological power dynamics. Short Explanation: "Receiving" means you experience the psych ward roleplay; "Giving" means you direct the scenario.
```

- **Destino:** `item_psych_ward_play` em `grp_roleplay_scenes` (textos na seção 6).

### 5.53 Role Playing Light

```text
Question : Role Playing Light
grupo Role Play
description Beginner-friendly role play scenarios for couples to explore together.
```

- **Destino:** `item_light_roleplay` em `grp_roleplay_scenes` (textos na seção 6).

### 5.54 Switching roles (Top/bottom)

```text
Question : Switching roles (Top/bottom)
grupo Role Play
description Partners exchanging roles, where the dominant partner becomes submissive and vice versa. Short Explanation: "Receiving" means you experience the opposite role temporarily; "Giving" means you alternate the dominant role.
```

- **Destino:** `item_switching_roles` em `grp_roleplay_scenes` (textos na seção 6).

### 5.55 Harems (serving with other subs)

```text
Question : Harems (serving with other subs)
grupo Service & Restricted/Controlled Behavior
description Serving in a group of submissives for one or more dominants. Short Explanation: "Receiving" means you are one submissive in the group; "Giving" means you manage or select from the group.
```

- **Destino:** `item_harem_service` em `grp_domination_power` (textos na seção 6).

### 5.56 Mantra and meditation

```text
Question : Mantra and meditation
grupo Service & Restricted/Controlled Behavior
description Using mantras and meditation for focus, submission, or discipline.
```

- **Destino:** `item_mantra_meditation` em `grp_domination_power` (textos na seção 6).

### 5.57 Personality modification

```text
Question : Personality modification
grupo Service & Restricted/Controlled Behavior
description Being trained to change behaviors or personality traits. Short Explanation: "Receiving" means you undergo personality modification; "Giving" means you direct the modification.
```

- **Destino:** `item_personality_modification` em `grp_domination_power` (textos na seção 6).

### 5.58 Catheterization

```text
Question : Catheterization
grupo Sexual Practices
description Insertion of a catheter into the urethra, sometimes used in medical play. Short Explanation: "Receiving" means you undergo catheterization; "Giving" means you perform it on your partner.
```

- **Destino:** `item_catheterization` em `grp_breath_edge` (textos na seção 6).

### 5.59 Outdoor sex

```text
Question : Outdoor sex
grupo Sexual Practices
description The thrill of being caught, the rush of fresh air on bare skin — outdoor sex turns the whole world into your playground. There's something primal about taking what you want under open sky.
```

- **Destino:** `item_outdoor_sex` em `grp_group_exhibition`, unificado com 5.66 (textos na seção 6).

### 5.60 Phone sex (with others)

```text
Question : Phone sex (with others)
grupo Sexual Practices
description Engaging in explicit phone conversations with someone outside of a relationship. Short Explanation: "Receiving" means you listen to explicit phone sex; "Giving" means you engage in the conversation.
```

- **Destino:** `item_phone_sex_others` em `grp_sexual_acts` (textos na seção 6).

### 5.61 Phone sex (with partner)

```text
Question : Phone sex (with partner)
grupo Sexual Practices
description Engaging in explicit phone conversations with a partner. Short Explanation: "Receiving" means you participate in phone sex with your partner; "Giving" means you actively engage in the call.
```

- **Destino:** `item_phone_sex_partner` em `grp_sexual_acts` (textos na seção 6).

### 5.62 Prostrate stimulation

```text
Question : Prostrate stimulation
grupo Sexual Practices
description Stimulating the prostate gland in the male rectum for intense pleasure. Short Explanation: "Receiving" means you have your prostate stimulated; "Giving" means you stimulate your partner’s prostate.
```

- **Destino:** `item_prostate_stimulation` em `grp_sexual_acts` (textos na seção 6).

### 5.63 Triple Penetration – Toys

```text
Question : Triple Penetration – Toys
grupo Sexual Practices
description Simultaneous penetration of three orifices using sex toys. Short Explanation: "Receiving" means you are penetrated by toys in three places; "Giving" means you use toys for triple penetration.
```

- **Destino:** `item_triple_penetration` em `grp_sexual_acts`, unificado com 5.64 (textos na seção 6).

### 5.64 Triple penetration

```text
Question : Triple penetration
grupo Sexual Practices
description Simultaneous penetration of the anus, vagina, and mouth. Short Explanation: "Receiving" means you experience triple penetration; "Giving" means you facilitate it.
```

- **Destino:** `item_triple_penetration` em `grp_sexual_acts`, unificado com 5.63 (textos na seção 6).

### 5.65 Bestiality (sex with animals)

```text
Question : Bestiality (sex with animals)
grupo Uncategorized
description Engaging in sexual activity with animals. Short Explanation: Due to legal and ethical restrictions, this activity is not supported. (Content flagged)
```

- **Destino:** **excluído** por decisão do PO: envolve animais, que não podem consentir.

### 5.66 Outdoor scenes

```text
Question : Outdoor scenes
grupo Voyeurism/Exhibitionism
description Performing sexual or roleplay activities outdoors. Short Explanation: "Receiving" means you engage in outdoor play; "Giving" means you set up outdoor scenes.
```

- **Destino:** `item_outdoor_sex` em `grp_group_exhibition`, unificado com 5.59 (textos na seção 6).

## 6. Mapeamento final: 57 perguntas novas

Todas são `scale_matrix` (tipo 3), só da Edição Completa, e entram **no fim** do grupo indicado. O papel vem do grupo; nenhuma precisa de `dualRole` ou `rolePairId` próprio. Os títulos seguem `scale-question-english-term.spec.ts`: em pt-BR e es-ES terminam com o termo em inglês entre parênteses.

| Grupo | Perguntas hoje | Novas | Depois | Papéis |
|---|---:|---:|---:|---|
| `grp_body_fluids` | 9 | 6 | 15 | Dar / Receber |
| `grp_bondage_restraint` | 17 | 7 | 24 | Dar / Receber |
| `grp_domination_power` | 23 | 19 | 42 | Dominante / Submisso(a) |
| `grp_affection_general` | 14 | 2 | 16 | Dar / Receber |
| `grp_roleplay_gear` | 21 | 4 | 25 | Em mim / Na parceria |
| `grp_roleplay_scenes` | 14 | 6 | 20 | Dominante / Submisso(a) |
| `grp_group_exhibition` | 8 | 6 | 14 | papel único |
| `grp_impact_play` | 13 | 1 | 14 | Dar / Receber |
| `grp_sensation_pain` | 19 | 1 | 20 | Dar / Receber |
| `grp_breath_edge` | 13 | 1 | 14 | Dar / Receber |
| `grp_sexual_acts` | 15 | 4 | 19 | Dar / Receber |
| **Total de escala** | **166** | **57** | **223** | |

### 6.1 `grp_body_fluids`

#### `item_chamber_pot` · fonte 5.1

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Uso de penico (Chamber pot use) | Usar um penico em cena, com ou sem humilhação combinada. Lave bem o recipiente e as mãos. |
| en-US | Chamber pot use | Using a chamber pot in a scene, with or without agreed humiliation. Clean the pot and your hands well. |
| es-ES | Uso de orinal (Chamber pot use) | Usar un orinal en la escena, con o sin humillación acordada. Lava bien el recipiente y las manos. |

#### `item_human_toilet` · fonte 5.2, 5.28

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Banheiro humano (Human toilet) | ALERTA RACK (Alto Risco): ser usado como vaso sanitário, por prévio acordo. Combine o que pode ou não (urina, fezes); há risco de infecção. |
| en-US | Human toilet | RACK WARNING (High Risk): being used as a toilet, by prior agreement. Agree on what is and isn't okay (urine, feces); there is a risk of infection. |
| es-ES | Inodoro humano (Human toilet) | ALERTA RACK (Alto Riesgo): ser usado como inodoro, con acuerdo previo. Acuerden qué se permite y qué no (orina, heces); hay riesgo de infección. |

#### `item_urine_drinking` · fonte 5.3

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Beber urina (Urine drinking) | Ingerir urina durante a cena. Há risco de infecção; combine testes de ISTs antes e evite se houver remédios ou doença renal. |
| en-US | Urine drinking | Swallowing urine during the scene. There is a risk of infection; agree on STI testing beforehand and avoid it with medication or kidney disease. |
| es-ES | Beber orina (Urine drinking) | Ingerir orina durante la escena. Hay riesgo de infección; acuerden pruebas de ITS antes y evítenlo con medicamentos o enfermedad renal. |

#### `item_forced_bedwetting` · fonte 5.16

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Urinar na cama por ordem (Agreed bedwetting) | Urinar na cama a pedido, como cena combinada entre adultos, sem nenhuma referência a menores. Proteja o colchão. |
| en-US | Agreed bedwetting | Wetting the bed on command, as an agreed scene between adults, with no reference whatsoever to minors. Protect the mattress. |
| es-ES | Orinarse en la cama por orden (Agreed bedwetting) | Orinarse en la cama por orden, como escena acordada entre adultos, sin ninguna referencia a menores. Protejan el colchón. |

#### `item_forced_pants_wetting` · fonte 5.17

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Urinar na roupa por ordem (Agreed pants wetting) | Urinar na roupa a pedido, como cena combinada entre adultos, em local privado. Não segure a urina até sentir dor. |
| en-US | Agreed pants wetting | Wetting your clothes on command, as an agreed scene between adults, in a private place. Don't hold urine until it hurts. |
| es-ES | Orinarse en la ropa por orden (Agreed pants wetting) | Orinarse en la ropa por orden, como escena acordada entre adultos, en un lugar privado. No aguanten la orina hasta sentir dolor. |

#### `item_watching_bathroom` · fonte 5.37

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Observar o uso do banheiro (Watching bathroom use) | Ver ou ser visto(a) usando o banheiro, sempre com conhecimento e acordo de quem é observado. Nunca às escondidas. |
| en-US | Watching bathroom use | Watching or being watched using the bathroom, always with the knowledge and agreement of the person observed. Never in secret. |
| es-ES | Observar el uso del baño (Watching bathroom use) | Ver o ser visto(a) usando el baño, siempre con conocimiento y acuerdo de quien es observado. Nunca a escondidas. |

### 6.2 `grp_bondage_restraint`

#### `item_chains` · fonte 5.4

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Correntes (Chains) | Contenção com correntes, pelo peso, som e aparência. Proteja a pele e as articulações e tenha como soltar rápido. |
| en-US | Chains | Restraint with chains, for their weight, sound and look. Protect skin and joints and have a way to release quickly. |
| es-ES | Cadenas (Chains) | Contención con cadenas, por su peso, sonido y aspecto. Protejan la piel y las articulaciones y tengan cómo soltar rápido. |

#### `item_hair_bondage` · fonte 5.5

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Bondage pelo cabelo (Hair bondage) | Prender o cabelo a uma corda ou ponto fixo para limitar a cabeça. Nunca sustente o peso do corpo nem dê trancos no pescoço. |
| en-US | Hair bondage | Tying the hair to a rope or fixed point to limit head movement. Never support body weight or jerk the neck. |
| es-ES | Bondage con el cabello (Hair bondage) | Atar el cabello a una cuerda o punto fijo para limitar la cabeza. Nunca sostengan el peso del cuerpo ni den tirones al cuello. |

#### `item_predicament_bondage` · fonte 5.6, 5.7

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Bondage de dilema (Predicament bondage) | Amarração em que aliviar um desconforto aumenta outro. Combine tempo máximo, pausas e sinal de parada. |
| en-US | Predicament bondage | A tie in which easing one discomfort increases another. Agree on a maximum time, breaks and a stop signal. |
| es-ES | Bondage de dilema (Predicament bondage) | Atadura en la que aliviar una molestia aumenta otra. Acuerden tiempo máximo, pausas y una señal para parar. |

#### `item_public_visible_bondage` · fonte 5.8

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Bondage visível para outras pessoas (Visible bondage in front of others) | Estar contido(a) à vista de outras pessoas em evento ou espaço onde todas concordam. Sem envolver quem não consentiu. |
| en-US | Visible bondage in front of others | Being restrained in view of others at an event or space where everyone agrees. Never involve people who haven't consented. |
| es-ES | Bondage visible ante otras personas (Visible bondage in front of others) | Estar contenido(a) a la vista de otras personas en un evento o espacio donde todas aceptan. Sin involucrar a quien no consintió. |

#### `item_tape_bondage` · fonte 5.9

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Bondage com fita (Tape bondage) | Prender com fita própria para bondage. Não cubra nariz e boca, evite cabelo e pele sensível e tenha tesoura de ponta romba. |
| en-US | Tape bondage | Restraining with bondage tape. Don't cover the nose and mouth, avoid hair and sensitive skin, and keep safety shears at hand. |
| es-ES | Bondage con cinta (Tape bondage) | Sujetar con cinta para bondage. No cubran nariz ni boca, eviten cabello y piel sensible y tengan tijeras de punta roma. |

#### `item_zip_ties` · fonte 5.10

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Abraçadeiras plásticas (Zip ties) | Contenção com abraçadeiras plásticas. Não afrouxam e podem cortar pele e circulação; tenha alicate de corte ao alcance. |
| en-US | Zip ties | Restraint with plastic cable ties. They don't loosen and can cut skin and circulation; keep cutters within reach. |
| es-ES | Bridas de plástico (Zip ties) | Contención con bridas de plástico. No se aflojan y pueden cortar la piel y la circulación; tengan un cortador al alcance. |

#### `item_bondage_escape` · fonte 5.15

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Desafio de escapar (Escape challenge) | Tentar se soltar da contenção como jogo, com tempo combinado. Pare se houver dormência, dor aguda ou falta de ar. |
| en-US | Escape challenge | Trying to get free from restraint as a game, with an agreed time. Stop if there is numbness, sharp pain or shortness of breath. |
| es-ES | Desafío de escapar (Escape challenge) | Intentar soltarse de la contención como juego, con un tiempo acordado. Paren si hay adormecimiento, dolor agudo o falta de aire. |

### 6.3 `grp_domination_power`

#### `item_sex_toy_objectification` · fonte 5.11

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Ser usado(a) como brinquedo sexual (Being used as a sex toy) | Uma pessoa é tratada como brinquedo para o prazer da outra, dentro do combinado. O safeword continua valendo o tempo todo. |
| en-US | Being used as a sex toy | One person is treated as a toy for the other's pleasure, within what was agreed. The safeword applies at all times. |
| es-ES | Ser usado(a) como juguete sexual (Being used as a sex toy) | Una persona es tratada como juguete para el placer de la otra, dentro de lo acordado. La palabra de seguridad vale en todo momento. |

#### `item_burping_control` · fonte 5.13

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Controle de arrotos (Burping control) | Regras de etiqueta sobre arrotar, com provocação ou correção combinada. |
| en-US | Burping control | Etiquette rules about burping, with agreed teasing or correction. |
| es-ES | Control de eructos (Burping control) | Reglas de etiqueta sobre eructar, con burla o corrección acordada. |

#### `item_emasculation` · fonte 5.14

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Emasculação (Emasculation) | Humilhação combinada sobre a masculinidade, só com palavras e encenação. Evite os gatilhos informados. |
| en-US | Emasculation | Agreed humiliation about masculinity, with words and roleplay only. Avoid the listed triggers. |
| es-ES | Emasculación (Emasculation) | Humillación acordada sobre la masculinidad, solo con palabras y actuación. Eviten los detonantes indicados. |

#### `item_isolation` · fonte 5.18

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Isolamento (Isolation) | Ficar separado(a) em um cômodo por tempo combinado. Defina o tempo máximo, um meio de pedir ajuda e a saída livre. |
| en-US | Isolation | Staying apart in a room for an agreed time. Set a maximum time, a way to call for help and a free exit. |
| es-ES | Aislamiento (Isolation) | Quedarse aparte en una habitación por un tiempo acordado. Definan tiempo máximo, un medio de pedir ayuda y la salida libre. |

#### `item_objectification` · fonte 5.21

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Objetificação (Objectification) | Ser tratado(a) como objeto ou posse na cena, sem foco sexual obrigatório. Servir de móvel tem pergunta própria. |
| en-US | Objectification | Being treated as an object or possession in the scene, not necessarily sexual. Serving as furniture has its own question. |
| es-ES | Cosificación (Objectification) | Ser tratado(a) como objeto o posesión en la escena, sin foco sexual obligatorio. Servir de mueble tiene su propia pregunta. |

#### `item_exposure_poses` · fonte 5.23

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Poses de exposição ou constrangimento (Exposing or embarrassing poses) | Manter poses reveladoras ou embaraçosas a pedido. Fotos e vídeos exigem acordo à parte. |
| en-US | Exposing or embarrassing poses | Holding revealing or embarrassing poses on command. Photos and videos need a separate agreement. |
| es-ES | Poses de exposición o vergüenza (Exposing or embarrassing poses) | Mantener poses reveladoras o vergonzosas por orden. Las fotos y los videos requieren un acuerdo aparte. |

#### `item_public_humiliation` · fonte 5.24, 5.40

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Humilhação em público (Public humiliation) | Tarefas embaraçosas diante de outras pessoas, sem nudez nem ato sexual à vista de quem não consentiu. |
| en-US | Public humiliation | Embarrassing tasks in front of others, with no nudity or sexual acts in view of people who haven't consented. |
| es-ES | Humillación en público (Public humiliation) | Tareas vergonzosas ante otras personas, sin desnudez ni actos sexuales a la vista de quien no consintió. |

#### `item_privacy_removal` · fonte 5.26

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Abrir mão da privacidade (Giving up privacy) | Permitir acesso combinado a celular, localização ou rotina. O acordo é revogável a qualquer momento e nunca inclui dados de terceiros. |
| en-US | Giving up privacy | Allowing agreed access to your phone, location or routine. The agreement can be withdrawn at any time and never includes other people's data. |
| es-ES | Renunciar a la privacidad (Giving up privacy) | Permitir acceso acordado al celular, la ubicación o la rutina. El acuerdo es revocable en cualquier momento y nunca incluye datos de terceros. |

#### `item_ruined_orgasms` · fonte 5.27

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Orgasmo arruinado (Ruined orgasms) | Interromper o estímulo no momento do orgasmo, para reduzir o prazer. Combine antes e cheque como a pessoa fica depois. |
| en-US | Ruined orgasms | Stopping stimulation at the moment of orgasm to lessen the pleasure. Agree beforehand and check in afterward. |
| es-ES | Orgasmo arruinado (Ruined orgasms) | Interrumpir el estímulo en el momento del orgasmo para reducir el placer. Acuérdenlo antes y revisen cómo queda la persona. |

#### `item_sexual_humiliation` · fonte 5.29

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Humilhação sexual (Sexual humiliation) | Humilhação combinada sobre desejos, corpo ou atos sexuais. Defina os temas proibidos e cuide do pós-cena. |
| en-US | Sexual humiliation | Agreed humiliation about desires, body or sexual acts. Set off-limits topics and plan aftercare. |
| es-ES | Humillación sexual (Sexual humiliation) | Humillación acordada sobre deseos, cuerpo o actos sexuales. Definan los temas prohibidos y cuiden el después de la escena. |

#### `item_sexual_inadequacy_humiliation` · fonte 5.30

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Humilhação por desempenho sexual (Sexual inadequacy humiliation) | Provocações combinadas sobre desempenho ou habilidade sexual. Só na cena; não vale como opinião real. |
| en-US | Sexual inadequacy humiliation | Agreed taunts about sexual performance or skill. Scene only; not a real opinion. |
| es-ES | Humillación por desempeño sexual (Sexual inadequacy humiliation) | Burlas acordadas sobre el desempeño o la habilidad sexual. Solo en la escena; no es una opinión real. |

#### `item_slut_training` · fonte 5.31

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Treino de ousadia sexual (Slut training) | Tarefas graduais, entre adultos, para explorar uma postura sexual mais ousada. Cada tarefa precisa de acordo e pode ser recusada. |
| en-US | Slut training | Gradual tasks, between adults, to explore a bolder sexual attitude. Each task needs agreement and can be refused. |
| es-ES | Entrenamiento de atrevimiento sexual (Slut training) | Tareas graduales, entre adultos, para explorar una actitud sexual más atrevida. Cada tarea requiere acuerdo y puede rechazarse. |

#### `item_small_penis_humiliation` · fonte 5.33

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Humilhação sobre o tamanho do pênis (Small penis humiliation, SPH) | Provocações combinadas sobre o tamanho do pênis. Pode tocar inseguranças reais: combine palavras e limites antes. |
| en-US | Small penis humiliation (SPH) | Agreed taunts about penis size. It can touch real insecurities: agree on words and limits beforehand. |
| es-ES | Humillación sobre el tamaño del pene (Small penis humiliation, SPH) | Burlas acordadas sobre el tamaño del pene. Puede tocar inseguridades reales: acuerden palabras y límites antes. |

#### `item_subspace` · fonte 5.34

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Exploração do subspace (Subspace exploration) | Buscar o estado alterado de entrega durante a cena. A pessoa pode não perceber dor ou limites: não negocie nada novo e faça checagens. |
| en-US | Subspace exploration | Seeking the altered state of surrender during a scene. The person may not notice pain or limits: negotiate nothing new and check in often. |
| es-ES | Exploración del subspace (Subspace exploration) | Buscar el estado alterado de entrega durante la escena. La persona puede no notar dolor ni límites: no negocien nada nuevo y revisen a menudo. |

#### `item_public_verbal_humiliation` · fonte 5.36

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Humilhação verbal diante de outras pessoas (Verbal humiliation in front of others) | Palavras degradantes combinadas, ouvidas por pessoas que concordam em presenciar. |
| en-US | Verbal humiliation in front of others | Agreed degrading words, heard by people who agree to witness it. |
| es-ES | Humillación verbal ante otras personas (Verbal humiliation in front of others) | Palabras degradantes acordadas, oídas por personas que aceptan presenciarlo. |

#### `item_soap_mouth_washing` · fonte 5.42

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Sabão na boca (Mouth soaping) | Punição combinada entre adultos com sabão na boca. Use pouca quantidade de sabão suave, não engula e enxágue logo. |
| en-US | Mouth soaping | Agreed punishment between adults using soap in the mouth. Use a little mild soap, don't swallow and rinse right away. |
| es-ES | Jabón en la boca (Mouth soaping) | Castigo acordado entre adultos con jabón en la boca. Usen poco jabón suave, no lo traguen y enjuaguen enseguida. |

#### `item_harem_service` · fonte 5.55

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Servir em harém (Harem service) | Várias pessoas submissas servem a mesma pessoa dominante, com acordo de todas. |
| en-US | Harem service | Several submissives serve the same dominant, with everyone's agreement. |
| es-ES | Servir en un harén (Harem service) | Varias personas sumisas sirven a la misma persona dominante, con el acuerdo de todas. |

#### `item_mantra_meditation` · fonte 5.56

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Mantras e meditação (Mantras and meditation) | Repetir frases ou meditar para foco, calma ou entrega na dinâmica. |
| en-US | Mantras and meditation | Repeating phrases or meditating for focus, calm or surrender in the dynamic. |
| es-ES | Mantras y meditación (Mantras and meditation) | Repetir frases o meditar para lograr foco, calma o entrega en la dinámica. |

#### `item_personality_modification` · fonte 5.57

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Mudança de comportamento (Behavior shaping) | Treinar hábitos ou modos de agir escolhidos em comum. O acordo é revogável e não pode afastar a pessoa de amigos, família ou trabalho. |
| en-US | Behavior shaping | Training habits or ways of acting chosen together. The agreement can be withdrawn and must not cut the person off from friends, family or work. |
| es-ES | Cambio de comportamiento (Behavior shaping) | Entrenar hábitos o formas de actuar elegidos en común. El acuerdo es revocable y no puede alejar a la persona de amigos, familia o trabajo. |

### 6.4 `grp_affection_general`

#### `item_manicures` · fonte 5.19

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Manicure e cuidado das unhas (Manicure and nail care) | Cuidar das unhas da outra pessoa, como mimo ou serviço. Use instrumentos limpos. |
| en-US | Manicure and nail care | Caring for the other person's nails, as pampering or service. Use clean tools. |
| es-ES | Manicura y cuidado de las uñas (Manicure and nail care) | Cuidar las uñas de la otra persona, como mimo o servicio. Usen instrumentos limpios. |

#### `item_trust_building` · fonte 5.35

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Exercícios de confiança (Trust-building exercises) | Atividades para fortalecer a confiança e a conexão, com ou sem conteúdo sexual. |
| en-US | Trust-building exercises | Activities to strengthen trust and connection, with or without sexual content. |
| es-ES | Ejercicios de confianza (Trust-building exercises) | Actividades para fortalecer la confianza y la conexión, con o sin contenido sexual. |

### 6.5 `grp_roleplay_gear`

#### `item_bimbofication` · fonte 5.12

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Bimboficação (Bimbofication) | Adotar visual e comportamento do estereótipo "bimbo", como fantasia entre adultos. Combine o que é só da cena. |
| en-US | Bimbofication | Taking on the look and behavior of the "bimbo" stereotype, as a fantasy between adults. Agree on what stays in the scene. |
| es-ES | Bimboficación (Bimbofication) | Adoptar el aspecto y el comportamiento del estereotipo "bimbo", como fantasía entre adultos. Acuerden qué es solo de la escena. |

#### `item_revealing_clothing_public` · fonte 5.32, 5.41

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Roupa provocante em público (Revealing clothing in public) | Usar roupa sensual fora de casa, dentro do que o local permite e sem expor partes íntimas. |
| en-US | Revealing clothing in public | Wearing sexy clothes outside the home, within what the place allows and without exposing private parts. |
| es-ES | Ropa provocativa en público (Revealing clothing in public) | Usar ropa sensual fuera de casa, dentro de lo que el lugar permite y sin exponer partes íntimas. |

#### `item_spandex` · fonte 5.38

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Roupas de lycra (Spandex) | Atração por roupas justas e lisas de elastano. O traje que cobre o rosto está em zentai. |
| en-US | Spandex | Attraction to tight, smooth stretch clothing. The suit that covers the face is under zentai. |
| es-ES | Ropa de licra (Spandex) | Atracción por la ropa ajustada y lisa de elastano. El traje que cubre el rostro está en zentai. |

#### `item_underwear_fetish` · fonte 5.39

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Fetiche por roupa íntima (Underwear fetish) | Atração por usar, ver, tocar, cheirar ou guardar roupa íntima, sempre com acordo de quem a usou. |
| en-US | Underwear fetish | Attraction to wearing, seeing, touching, smelling or keeping underwear, always with the agreement of whoever wore it. |
| es-ES | Fetiche por la ropa interior (Underwear fetish) | Atracción por usar, ver, tocar, oler o guardar ropa interior, siempre con el acuerdo de quien la usó. |

### 6.6 `grp_roleplay_scenes`

#### `item_tail_plugs` · fonte 5.43

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Plug com cauda (Tail plugs) | Plug anal com cauda decorativa, comum no pet play entre pessoas. Só com base larga, lubrificante e pausas. |
| en-US | Tail plugs | Anal plug with a decorative tail, common in pet play between people. Only with a wide base, lubricant and breaks. |
| es-ES | Plug con cola (Tail plugs) | Plug anal con cola decorativa, común en el pet play entre personas. Solo con base ancha, lubricante y pausas. |

#### `item_name_change` · fonte 5.50

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Nome ou persona de cena (Scene name or persona) | Receber ou dar outro nome ou persona durante a cena. O uso do nome real tem pergunta própria. |
| en-US | Scene name or persona | Taking or giving another name or persona during the scene. Use of real names has its own question. |
| es-ES | Nombre o personaje de escena (Scene name or persona) | Recibir o dar otro nombre o personaje durante la escena. El uso del nombre real tiene su propia pregunta. |

#### `item_other_roleplay` · fonte 5.51

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Outras encenações (Other roleplay) | Abertura para cenas que não estão nesta lista. Marcar aqui não autoriza nenhuma: cada uma precisa de acordo próprio. |
| en-US | Other roleplay | Openness to scenes not on this list. Marking it doesn't authorize any: each one needs its own agreement. |
| es-ES | Otros juegos de rol (Other roleplay) | Apertura a escenas que no están en esta lista. Marcarla no autoriza ninguna: cada una necesita su propio acuerdo. |

#### `item_psych_ward_play` · fonte 5.52

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Cena em ala psiquiátrica (Psychiatric ward scene) | Encenação de internação, com controle e jogo psicológico. Pode reviver experiências reais: confira os gatilhos antes. |
| en-US | Psychiatric ward scene | Staged hospitalization, with control and mind games. It can bring back real experiences: check triggers beforehand. |
| es-ES | Escena en un pabellón psiquiátrico (Psychiatric ward scene) | Internación escenificada, con control y juego psicológico. Puede revivir experiencias reales: revisen los detonantes antes. |

#### `item_light_roleplay` · fonte 5.53

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Encenação leve (Light roleplay) | Personagens e situações simples, sem dor nem humilhação, bons para começar. |
| en-US | Light roleplay | Simple characters and situations, with no pain or humiliation, good for beginners. |
| es-ES | Juego de rol ligero (Light roleplay) | Personajes y situaciones simples, sin dolor ni humillación, buenos para empezar. |

#### `item_switching_roles` · fonte 5.54

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Troca de papéis (Switching roles) | Inverter quem domina e quem se submete, na mesma cena ou em outra. Combine quando e como trocar. |
| en-US | Switching roles | Swapping who dominates and who submits, in the same scene or another. Agree on when and how to switch. |
| es-ES | Cambio de roles (Switching roles) | Invertir quién domina y quién se somete, en la misma escena o en otra. Acuerden cuándo y cómo cambiar. |

### 6.7 `grp_group_exhibition`

#### `item_mono_poly_arrangement` · fonte 5.20

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Acordo mono/poli (Mono/poly arrangement) | Relação em que uma ou mais pessoas podem ter outros vínculos, com regras claras e acordo de todas. |
| en-US | Mono/poly arrangement | A relationship in which one or more people may have other partners, with clear rules and everyone's agreement. |
| es-ES | Acuerdo mono/poli (Mono/poly arrangement) | Relación en la que una o más personas pueden tener otros vínculos, con reglas claras y el acuerdo de todas. |

#### `item_play_with_other_subs` · fonte 5.22

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Cena com outras pessoas submissas (Playing with other submissives) | Participar de uma cena com mais de uma pessoa submissa. Combine contato, limites e proteção entre todas. |
| en-US | Playing with other submissives | Taking part in a scene with more than one submissive. Agree on contact, limits and protection among everyone. |
| es-ES | Escena con otras personas sumisas (Playing with other submissives) | Participar en una escena con más de una persona sumisa. Acuerden contacto, límites y protección entre todas. |

#### `item_put_on_display` · fonte 5.25

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Ser colocado(a) em exibição (Being put on display) | Ser exibido(a) por outra pessoa, em particular ou para quem concorda em ver. Fotos exigem acordo à parte. |
| en-US | Being put on display | Being shown off by someone else, in private or to people who agree to watch. Photos need a separate agreement. |
| es-ES | Ser puesto(a) en exhibición (Being put on display) | Ser exhibido(a) por otra persona, en privado o ante quien acepta ver. Las fotos requieren un acuerdo aparte. |

#### `item_partner_swapping` · fonte 5.48

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Troca de casais (Partner swapping) | Dois casais trocam de parceiros, com acordo das quatro pessoas. Combinem proteção e testes antes. |
| en-US | Partner swapping | Two couples swap partners, with the agreement of all four people. Agree on protection and testing beforehand. |
| es-ES | Intercambio de parejas (Partner swapping) | Dos parejas intercambian integrantes, con el acuerdo de las cuatro personas. Acuerden protección y pruebas antes. |

#### `item_swinging` · fonte 5.49

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Swing com vários casais (Swinging) | Encontros sexuais entre vários casais, em festa ou clube. Combinem limites, proteção e testes antes. |
| en-US | Swinging | Sexual encounters among several couples, at a party or club. Agree on limits, protection and testing beforehand. |
| es-ES | Swinging con varias parejas (Swinging) | Encuentros sexuales entre varias parejas, en una fiesta o club. Acuerden límites, protección y pruebas antes. |

#### `item_outdoor_sex` · fonte 5.59, 5.66

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Sexo e cenas ao ar livre (Outdoor sex and scenes) | Práticas ao ar livre em local privado ou permitido, sem ninguém que não tenha consentido por perto. |
| en-US | Outdoor sex and scenes | Outdoor play in a private or permitted place, with no one nearby who hasn't consented. |
| es-ES | Sexo y escenas al aire libre (Outdoor sex and scenes) | Prácticas al aire libre en un lugar privado o permitido, sin nadie cerca que no haya consentido. |

### 6.8 `grp_impact_play`

#### `item_belt_impact` · fonte 5.44, 5.46

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Cinto (Belt) | Golpes com cinto em áreas musculosas, como nádegas e coxas. Dobre o cinto, mantenha a fivela na mão e evite rins e coluna. |
| en-US | Belt | Strikes with a belt on fleshy areas such as buttocks and thighs. Fold the belt, keep the buckle in your hand and avoid kidneys and spine. |
| es-ES | Cinturón (Belt) | Golpes con cinturón en zonas musculosas, como nalgas y muslos. Doblen el cinturón, mantengan la hebilla en la mano y eviten riñones y columna. |

### 6.9 `grp_sensation_pain`

#### `item_temporary_marking` · fonte 5.47

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Marcas temporárias (Temporary marking) | Escrever ou desenhar na pele com batom ou caneta própria para a pele. Combine o que escrever e onde. |
| en-US | Temporary marking | Writing or drawing on the skin with lipstick or a skin-safe pen. Agree on what to write and where. |
| es-ES | Marcas temporales (Temporary marking) | Escribir o dibujar en la piel con labial o un rotulador apto para la piel. Acuerden qué escribir y dónde. |

### 6.10 `grp_breath_edge`

#### `item_catheterization` · fonte 5.58

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Cateterismo uretral (Catheterization) | ALERTA RACK (Alto Risco): inserir cateter na uretra. Procedimento médico com risco de infecção e lesão; exige treino e material estéril de uso único. |
| en-US | Catheterization | RACK WARNING (High Risk): inserting a catheter into the urethra. A medical procedure with risk of infection and injury; requires training and sterile single-use supplies. |
| es-ES | Cateterismo uretral (Catheterization) | ALERTA RACK (Alto Riesgo): insertar un catéter en la uretra. Procedimiento médico con riesgo de infección y lesión; exige formación y material estéril de un solo uso. |

### 6.11 `grp_sexual_acts`

#### `item_phone_sex_others` · fonte 5.60

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Sexo por telefone com outras pessoas (Phone sex with others) | Conversa erótica por telefone ou vídeo com pessoas adultas de fora da relação, com acordo de todas. Não grave sem permissão. |
| en-US | Phone sex with others | Erotic phone or video talk with adults outside the relationship, with everyone's agreement. Don't record without permission. |
| es-ES | Sexo telefónico con otras personas (Phone sex with others) | Conversación erótica por teléfono o video con personas adultas de fuera de la relación, con el acuerdo de todas. No graben sin permiso. |

#### `item_phone_sex_partner` · fonte 5.61

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Sexo por telefone na parceria (Phone sex with your partner) | Conversa erótica por telefone ou vídeo com sua parceria. Não grave sem permissão. |
| en-US | Phone sex with your partner | Erotic phone or video talk with your partner. Don't record without permission. |
| es-ES | Sexo telefónico en pareja (Phone sex with your partner) | Conversación erótica por teléfono o video con tu pareja. No graben sin permiso. |

#### `item_prostate_stimulation` · fonte 5.62

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Estimulação da próstata (Prostate stimulation) | Estimular a próstata com dedo ou brinquedo de base larga. Use lubrificante e vá devagar. |
| en-US | Prostate stimulation | Stimulating the prostate with a finger or a wide-base toy. Use lubricant and go slowly. |
| es-ES | Estimulación de la próstata (Prostate stimulation) | Estimular la próstata con un dedo o un juguete de base ancha. Usen lubricante y vayan despacio. |

#### `item_triple_penetration` · fonte 5.63, 5.64

| Idioma | Título | Dica (`tooltip`) |
|---|---|---|
| pt-BR | Tripla penetração (Triple penetration) | Três penetrações ao mesmo tempo, com pessoas ou brinquedos. Use lubrificante, vá devagar e combine sinal de parada sem fala. |
| en-US | Triple penetration | Three penetrations at once, with people or toys. Use lubricant, go slowly and agree on a nonverbal stop signal. |
| es-ES | Triple penetración (Triple penetration) | Tres penetraciones a la vez, con personas o juguetes. Usen lubricante, vayan despacio y acuerden una señal no verbal para parar. |

## 7. Decisões aplicadas

Regra do PO: entram todos os termos, menos o que fuja de consentimento, envolva menor de idade ou animais. Fezes e urina podem ficar.

| Situação | Itens da fonte | Decisão |
|---|---|---|
| Excluído | 5.65 Bestiality | Envolve animais. Não entra em nenhuma edição. |
| Já coberto | 5.45 Guns | Fica em `item_prop_weapons` (réplica cenográfica). Se o PO quiser pergunta própria, ela também só pode tratar de réplica, e os totais sobem 1. |
| Duplicados unificados | 5.2 + 5.28; 5.6 + 5.7; 5.24 + 5.40; 5.32 + 5.41; 5.44 + 5.46; 5.59 + 5.66; 5.63 + 5.64 | Uma pergunta por par, 7 no total. |
| Genéricos incluídos | 5.51 Other roleplaying; 5.53 Role Playing Light; 5.54 Switching roles | Entram, porque a regra do PO só abre três exceções. O texto de "Outras encenações" avisa que marcar não autoriza nenhuma cena. |
| Reescritos por consentimento | 5.26, 5.37, 5.57 | Sem "às escondidas" nem vigilância imposta: acordo revogável e sem dados de terceiros. |
| Reescritos para afastar menores | 5.16, 5.17, 5.42 | "Entre adultos"; sem regressão nem castigo da infância. |
| Reescritos por terceiros | 5.8, 5.24, 5.32, 5.36, 5.40, 5.41, 5.59, 5.66 | Ninguém que não consentiu pode ser envolvido ou exposto. |
| Alerta de alto risco | 5.2/5.28, 5.58 | Dica começa com "ALERTA RACK (Alto Risco)", como nas demais do catálogo. |
| Mudança de grupo | 5.19 Manicures; 5.35 Trust Building | `grp_affection_general`: "Dar / Receber" descreve melhor que "Dominante / Submisso(a)". |

Conta: 66 itens − 1 excluído − 1 já coberto = 64; menos 7 repetidos = **57 perguntas novas**.

## 8. Impacto nas edições

| Edição | Hoje | Depois |
|---|---:|---:|
| Mínima | 51 | 51 |
| Completa | 185 | 242 |
| Simplificada (só escala) | 166 | 223 |

- A Completa segue com 14 grupos e a Simplificada com 11.
- Na Simplificada, as perguntas novas aparecem sozinhas, porque ela é uma projeção da Completa.
- Quem já concluiu a Completa fica com 57 perguntas a responder. O link compartilhado continua abrindo e mostra "não respondido" nelas (RN-10 e RN-11 do levantamento).
- Implementação: bloco C1 do `PLANO_IMPLEMENTACAO_FRONTEND.md`.
