# Rastreabilidade — todo item das fontes tem destino

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist` · **Etapa:** consolidação (antes da implementação)  
**Data:** 20/12/2026 · **Gerado por script** a partir de [fontes/](../fontes/), [MATRIZ_COBERTURA.md](../MATRIZ_COBERTURA.md), [PERGUNTAS_FALTANTES.md](../PERGUNTAS_FALTANTES.md) e do catálogo atual (`checklist-v1.json` + `i18n/questions/pt-BR.json`)

Lista **cada item** das três fontes e onde ele fica no produto. Serve de prova de que nenhuma pergunta foi perdida: o único destino "fora" é ⛔, e só os 10 itens de [ITENS_EXCLUIDOS.md](../ITENS_EXCLUIDOS.md) o têm.

Um item pode ter mais de um destino (ex.: vira pergunta e também opção dela). Os itens da lista simples do KinkList BR (`KLBR-S-`) herdam o destino da equivalente na lista completa; os 8 que só existem na simples foram mapeados diretamente.

## Conferência

| Fonte | Itens | Pergunta | Só opção | Só perfil | ⛔ | Sem destino |
|---|---|---|---|---|---|---|
| KinkList (Goctionni) | 115 | 105 | 0 | 6 | 4 | **0** |
| KinkSheet | 147 | 138 | 0 | 4 | 5 | **0** |
| KinkList BR — completa | 331 | 314 | 1 | 15 | 1 | **0** |
| KinkList BR — simples | 117 | 108 | 1 | 8 | 0 | **0** |
| **Total** | **710** | **665** | **2** | **33** | **10** | **0** |

## KinkList (Goctionni) v1.0.2

### GOC-01 — Bodies

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-01.01` | Skinny | pergunta `item_attraction_body_types` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `GOC-01.02` | Chubby | pergunta `item_attraction_body_types` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `GOC-01.03` | Small breasts | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `GOC-01.04` | Large breasts | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `GOC-01.05` | Small cocks | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `GOC-01.06` | Large cocks | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |

### GOC-02 — Clothing

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-02.01` | Clothed sex | pergunta `item_clothed_sex` (Completa, lote 2) |
| `GOC-02.02` | Lingerie | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `GOC-02.03` | Stockings | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `GOC-02.04` | Heels | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `GOC-02.05` | Leather | pergunta `item_gear_leather` (Mínima) |
| `GOC-02.06` | Latex | pergunta `item_gear_latex` (Mínima) |
| `GOC-02.07` | Uniform / costume | pergunta `item_gear_uniforms_costumes` (Mínima) |
| `GOC-02.08` | Cross-dressing | pergunta `item_gear_cross_dressing` (Mínima) |

### GOC-03 — Groupings

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-03.01` | You and 1 male | 👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `GOC-03.02` | You and 1 female | 👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `GOC-03.03` | You and MtF trans | 👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `GOC-03.04` | You and FtM trans | 👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `GOC-03.05` | You and 1 male, 1 female | pergunta `item_threesome` (Completa, lote 1) |
| `GOC-03.06` | You and 2 males | pergunta `item_threesome` (Completa, lote 1)<br>👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `GOC-03.07` | You and 2 females | pergunta `item_threesome` (Completa, lote 1)<br>👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `GOC-03.08` | Orgy | pergunta `item_orgy` (Completa, lote 2) |

### GOC-04 — General

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-04.01` | Romance / Affection | pergunta `item_cuddling_affection` (Mínima) |
| `GOC-04.02` | Handjob / fingering | pergunta `item_manual_stimulation` (Completa, lote 1) |
| `GOC-04.03` | Blowjob | pergunta `item_oral_stimulation` (Mínima) |
| `GOC-04.04` | Deep throat | pergunta `item_deep_throat` (Completa, lote 1) |
| `GOC-04.05` | Swallowing | pergunta `item_cum_play` (Completa, lote 1) |
| `GOC-04.06` | Facials | pergunta `item_cum_play` (Completa, lote 1) |
| `GOC-04.07` | Cunnilingus | pergunta `item_oral_stimulation` (Mínima) |
| `GOC-04.08` | Face-sitting | pergunta `item_face_sitting` (Completa, lote 1) |
| `GOC-04.09` | Edging | pergunta `item_edging` (Mínima) |
| `GOC-04.10` | Teasing | pergunta `item_teasing_anticipation` (Mínima) |
| `GOC-04.11` | JOI, SI | pergunta `item_masturbation_instructions` (Completa, lote 2) |

### GOC-05 — Ass play

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-05.01` | Anal toys | pergunta `item_anal_play_toys` (Completa, lote 1) |
| `GOC-05.02` | Anal sex, pegging | pergunta `item_anal_sex` (Completa, lote 1) |
| `GOC-05.03` | Rimming | pergunta `item_rimming` (Completa, lote 2) |
| `GOC-05.04` | Double penetration | pergunta `item_double_penetration` (Completa, lote 2) |
| `GOC-05.05` | Anal fisting | pergunta `item_fisting` (Completa, lote 2) |

### GOC-06 — Restrictive

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-06.01` | Gag | pergunta `item_gag` (Mínima) |
| `GOC-06.02` | Collar | pergunta `item_collar_leash` (Mínima) |
| `GOC-06.03` | Leash | pergunta `item_collar_leash` (Mínima) |
| `GOC-06.04` | Chastity | pergunta `item_chastity` (Completa, lote 1) |
| `GOC-06.05` | Bondage (Light) | pergunta `item_cuffs_light` (Mínima) |
| `GOC-06.06` | Bondage (Heavy) | pergunta `item_full_body_bondage` (Completa, lote 1) |
| `GOC-06.07` | Encasement | pergunta `item_mummification_encasement` (Completa, lote 1) |

### GOC-07 — Toys

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-07.01` | Dildos | pergunta `item_gear_toys_vibrators` (Mínima) |
| `GOC-07.02` | Plugs | pergunta `item_gear_toys_vibrators` (Mínima) |
| `GOC-07.03` | Vibrators | pergunta `item_gear_toys_vibrators` (Mínima) |
| `GOC-07.04` | Sounding | pergunta `item_sounding` (Completa, lote 2) |

### GOC-08 — Domination

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-08.01` | Dominant / Submissive | pergunta `item_ds_dynamic` (Mínima) |
| `GOC-08.02` | Domestic servitude | pergunta `item_domestic_servitude` (Mínima) |
| `GOC-08.03` | Slavery | pergunta `item_slave_training` (Completa, lote 2) |
| `GOC-08.04` | Pet play | pergunta `item_pet_play` (Mínima) |
| `GOC-08.05` | DD/lg, MD/lb | pergunta `item_caregiver_little` (Completa, lote 2) |
| `GOC-08.06` | Discipline | pergunta `item_consensual_discipline` (Mínima) |
| `GOC-08.07` | Begging | pergunta `item_begging` (Completa, lote 1) |
| `GOC-08.08` | Forced orgasm | pergunta `item_forced_orgasm` (Completa, lote 1) |
| `GOC-08.09` | Orgasm control | pergunta `item_orgasm_control` (Mínima) |
| `GOC-08.10` | Orgasm denial | pergunta `item_orgasm_control` (Mínima) |
| `GOC-08.11` | Power exchange | pergunta `item_ds_dynamic` (Mínima) |

### GOC-09 — No consent

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-09.01` | Non-con / rape | pergunta `item_cnc_roleplay` (Mínima) |
| `GOC-09.02` | Blackmail / coercion | pergunta `item_rp_blackmail` (Completa, lote 2) |
| `GOC-09.03` | Kidnapping | pergunta `item_rp_kidnapping` (Completa, lote 2) |
| `GOC-09.04` | Drugs / alcohol | ⛔ excluído |
| `GOC-09.05` | Sleep play | pergunta `item_sleep_play` (Completa, lote 2) |

### GOC-10 — Taboo

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-10.01` | Incest | ⛔ excluído |
| `GOC-10.02` | Ageplay | pergunta `item_rp_age_play` (Completa, lote 2) |
| `GOC-10.03` | Interracial / Raceplay | pergunta `item_rp_raceplay` (Completa, lote 2) |
| `GOC-10.04` | Bestiality | ⛔ excluído |
| `GOC-10.05` | Necrophilia | ⛔ excluído |
| `GOC-10.06` | Cheating | pergunta `item_cuckold_scenes` (Completa, lote 1) |
| `GOC-10.07` | Exhibitionism | pergunta `item_exhibitionism` (Completa, lote 1) |
| `GOC-10.08` | Voyeurism | pergunta `item_voyeurism` (Completa, lote 1) |

### GOC-11 — Surrealism

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-11.01` | Futanari | pergunta `item_fantasy_futanari` (Completa, lote 2) |
| `GOC-11.02` | Furry | pergunta `item_fantasy_creatures` (Completa, lote 2) |
| `GOC-11.03` | Vore | pergunta `item_fantasy_vore` (Completa, lote 2) |
| `GOC-11.04` | Transformation | pergunta `item_fantasy_transformation` (Completa, lote 2) |
| `GOC-11.05` | Tentacles | pergunta `item_fantasy_creatures` (Completa, lote 2) |
| `GOC-11.06` | Monster or Alien | pergunta `item_fantasy_creatures` (Completa, lote 2) |

### GOC-12 — Fluids

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-12.01` | Blood | pergunta `item_blood_cutting` (Mínima) |
| `GOC-12.02` | Watersports | pergunta `item_watersports` (Completa, lote 2) |
| `GOC-12.03` | Scat | pergunta `item_scat` (Completa, lote 2) |
| `GOC-12.04` | Lactation | pergunta `item_lactation` (Completa, lote 2) |
| `GOC-12.05` | Diapers | pergunta `item_diapers` (Completa, lote 2) |
| `GOC-12.06` | Cum play | pergunta `item_cum_play` (Completa, lote 1) |

### GOC-13 — Degradation

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-13.01` | Glory hole | pergunta `item_glory_hole_anonymity` (Completa, lote 2) |
| `GOC-13.02` | Name calling | pergunta `item_verbal_humiliation` (Mínima) |
| `GOC-13.03` | Humiliation | pergunta `item_verbal_humiliation` (Mínima) |

### GOC-14 — Touch & Stimulation

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-14.01` | Cock/Pussy worship | pergunta `item_body_worship` (Mínima) |
| `GOC-14.02` | Ass worship | pergunta `item_body_worship` (Mínima) |
| `GOC-14.03` | Foot play | pergunta `item_foot_fetish` (Completa, lote 1) |
| `GOC-14.04` | Tickling | pergunta `item_tickling` (Completa, lote 1) |
| `GOC-14.05` | Sensation play | pergunta `item_sensation_play` (Completa, lote 1) |
| `GOC-14.06` | Electro stimulation | pergunta `item_electro_stimulation` (Mínima) |

### GOC-15 — Misc. Fetish

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-15.01` | Fisting | pergunta `item_fisting` (Completa, lote 2) |
| `GOC-15.02` | Gangbang | pergunta `item_gangbang` (Completa, lote 2) |
| `GOC-15.03` | Breath play | pergunta `item_breathplay_choking` (Mínima) |
| `GOC-15.04` | Impregnation | pergunta `item_rp_breeding` (Completa, lote 2) |
| `GOC-15.05` | Pregnancy | pergunta `item_rp_breeding` (Completa, lote 2) |
| `GOC-15.06` | Feminization | pergunta `item_feminization` (Completa, lote 2) |
| `GOC-15.07` | Cuckold / Cuckquean | pergunta `item_cuckold_scenes` (Completa, lote 1) |

### GOC-16 — Pain

| ID | Termo original | Destino no produto |
|---|---|---|
| `GOC-16.01` | Light pain | 👤 perfil: Intensidade de dor (leve, intensa) |
| `GOC-16.02` | Heavy pain | 👤 perfil: Intensidade de dor (leve, intensa) |
| `GOC-16.03` | Nipple clamps | pergunta `item_nipple_clamps` (Mínima) |
| `GOC-16.04` | Clothes pins | pergunta `item_pinching_clothespins` (Completa, lote 1) |
| `GOC-16.05` | Caning | pergunta `item_cane` (Mínima) |
| `GOC-16.06` | Flogging | pergunta `item_flogger` (Mínima) |
| `GOC-16.07` | Beating | pergunta `item_punching_beating` (Completa, lote 2) |
| `GOC-16.08` | Spanking | pergunta `item_spanking_manual` (Mínima) |
| `GOC-16.09` | Cock/Pussy slapping | pergunta `item_genital_slapping` (Completa, lote 2) |
| `GOC-16.10` | Cock/Pussy torture | pergunta `item_genital_torture` (Completa, lote 2) |
| `GOC-16.11` | Hot Wax | pergunta `item_hot_wax` (Mínima) |
| `GOC-16.12` | Scratching | pergunta `item_scratching` (Mínima) |
| `GOC-16.13` | Biting | pergunta `item_biting` (Mínima) |
| `GOC-16.14` | Cutting | pergunta `item_blood_cutting` (Mínima) |

## KinkSheet

### KS-01 — Intimacy

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-01.01` | Romance / Affection | pergunta `item_cuddling_affection` (Mínima) |
| `KS-01.02` | Hugging | pergunta `item_cuddling_affection` (Mínima) |
| `KS-01.03` | Kissing (body) | pergunta `item_body_kissing_licking` (Completa, lote 1) |
| `KS-01.04` | Kissing (mouth) | pergunta `item_kissing` (Completa, lote 1) |
| `KS-01.05` | Spooning | pergunta `item_sleepover_spooning` (Completa, lote 2) |
| `KS-01.06` | Using real names | pergunta `item_real_names` (Completa, lote 2) |
| `KS-01.07` | Sleepover | pergunta `item_sleepover_spooning` (Completa, lote 2)<br>🔀 opção de `item_aftercare_preferences` |

### KS-02 — Clothing

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-02.01` | Clothed sex | pergunta `item_clothed_sex` (Completa, lote 2) |
| `KS-02.02` | Lingerie | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `KS-02.03` | Stockings | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `KS-02.04` | Heels | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `KS-02.05` | Leather | pergunta `item_gear_leather` (Mínima) |
| `KS-02.06` | Latex | pergunta `item_gear_latex` (Mínima) |
| `KS-02.07` | Uniform | pergunta `item_gear_uniforms_costumes` (Mínima) |
| `KS-02.08` | Cosplay | pergunta `item_gear_uniforms_costumes` (Mínima) |
| `KS-02.09` | Cross-dressing | pergunta `item_gear_cross_dressing` (Mínima) |
| `KS-02.10` | Formal clothing | pergunta `item_formal_clothing` (Completa, lote 2) |

### KS-03 — Groupings

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-03.01` | You and 1 male | 👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `KS-03.02` | You and 1 female | 👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `KS-03.03` | You and 1 male, 1 female | pergunta `item_threesome` (Completa, lote 1) |
| `KS-03.04` | You and 2 males | pergunta `item_threesome` (Completa, lote 1)<br>👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `KS-03.05` | You and 2 females | pergunta `item_threesome` (Completa, lote 1)<br>👤 perfil: Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) |
| `KS-03.06` | Orgy setting | pergunta `item_orgy` (Completa, lote 2) |

### KS-04 — General

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-04.01` | Handjobs / fingering | pergunta `item_manual_stimulation` (Completa, lote 1) |
| `KS-04.02` | Blowjobs | pergunta `item_oral_stimulation` (Mínima) |
| `KS-04.03` | Deep throating | pergunta `item_deep_throat` (Completa, lote 1) |
| `KS-04.04` | Swallowing | pergunta `item_cum_play` (Completa, lote 1) |
| `KS-04.05` | Facials | pergunta `item_cum_play` (Completa, lote 1) |
| `KS-04.06` | Cunnilingus | pergunta `item_oral_stimulation` (Mínima) |
| `KS-04.07` | Face-sitting | pergunta `item_face_sitting` (Completa, lote 1) |
| `KS-04.08` | Edging | pergunta `item_edging` (Mínima) |
| `KS-04.09` | Teasing | pergunta `item_teasing_anticipation` (Mínima) |
| `KS-04.10` | Stripping / Disrobing | pergunta `item_stripping` (Completa, lote 1) |
| `KS-04.11` | Mutual / shared masturbation | pergunta `item_mutual_masturbation` (Completa, lote 1) |
| `KS-04.12` | Self-injury / Self-humiliation | ⛔ excluído |

### KS-05 — Penetration

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-05.01` | Penetration | pergunta `item_vaginal_sex` (Completa, lote 1) |
| `KS-05.02` | Strap-on penetration | pergunta `item_strap_on_pegging` (Completa, lote 1) |
| `KS-05.03` | Barebacking | pergunta `item_safer_sex_barriers` (Completa, lote 1) |
| `KS-05.04` | Tantric/Yoni stimulation | pergunta `item_tantric` (Completa, lote 2) |
| `KS-05.05` | Fingering | pergunta `item_manual_stimulation` (Completa, lote 1) |
| `KS-05.06` | Object insertion | pergunta `item_object_insertion` (Completa, lote 2) |
| `KS-05.07` | Fisting | pergunta `item_fisting` (Completa, lote 2) |

### KS-06 — Special Positions

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-06.01` | Free-hanging / loveswings | pergunta `item_special_positions` (Completa, lote 2) |
| `KS-06.02` | Up against walls | pergunta `item_special_positions` (Completa, lote 2) |
| `KS-06.03` | 69'ing | pergunta `item_special_positions` (Completa, lote 2) |
| `KS-06.04` | Rope/chain suspension | pergunta `item_suspension_bondage` (Mínima) |
| `KS-06.05` | Unseen actor | pergunta `item_glory_hole_anonymity` (Completa, lote 2) |
| `KS-06.06` | Stealth penetration | ⛔ excluído |

### KS-07 — Butt stuff

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-07.01` | Anal teasing / threats | pergunta `item_anal_play_toys` (Completa, lote 1) |
| `KS-07.02` | Anal toys / plugging | pergunta `item_anal_play_toys` (Completa, lote 1) |
| `KS-07.03` | Anal sex, pegging | pergunta `item_anal_sex` (Completa, lote 1) |
| `KS-07.04` | Rimming | pergunta `item_rimming` (Completa, lote 2) |
| `KS-07.05` | Double penetration | pergunta `item_double_penetration` (Completa, lote 2) |
| `KS-07.06` | Anal fisting | pergunta `item_fisting` (Completa, lote 2) |

### KS-08 — Restrictive

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-08.01` | Gag | pergunta `item_gag` (Mínima) |
| `KS-08.02` | Collar | pergunta `item_collar_leash` (Mínima) |
| `KS-08.03` | Leash | pergunta `item_collar_leash` (Mínima) |
| `KS-08.04` | Rope bondage | pergunta `item_rope_shibari` (Mínima) |
| `KS-08.05` | Mitts | pergunta `item_arm_restraints` (Completa, lote 2) |
| `KS-08.06` | Cufflings | pergunta `item_cuffs_light` (Mínima) |
| `KS-08.07` | Wall/cross mounting | pergunta `item_frames_spreaders` (Completa, lote 2) |
| `KS-08.08` | Stockades | pergunta `item_frames_spreaders` (Completa, lote 2) |
| `KS-08.09` | Chastity gear | pergunta `item_chastity` (Completa, lote 1) |
| `KS-08.10` | Encasement | pergunta `item_mummification_encasement` (Completa, lote 1) |
| `KS-08.11` | Blindfolds | pergunta `item_blindfold` (Mínima) |
| `KS-08.12` | Sensory deprivation | pergunta `item_sensory_deprivation` (Mínima) |

### KS-09 — Toys

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-09.01` | Dildos | pergunta `item_gear_toys_vibrators` (Mínima) |
| `KS-09.02` | Plugs | pergunta `item_gear_toys_vibrators` (Mínima) |
| `KS-09.03` | Vibrators | pergunta `item_gear_toys_vibrators` (Mínima) |
| `KS-09.04` | Magic wands | pergunta `item_gear_toys_vibrators` (Mínima)<br>🔀 opção de `item_gear_toys_vibrators` |
| `KS-09.05` | Sybians | pergunta `item_sex_machines` (Completa, lote 2) |
| `KS-09.06` | Sex Machines | pergunta `item_sex_machines` (Completa, lote 2) |

### KS-10 — Domination

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-10.01` | Dominant / Submissive | pergunta `item_ds_dynamic` (Mínima) |
| `KS-10.02` | Domestic servitude | pergunta `item_domestic_servitude` (Mínima) |
| `KS-10.03` | Slavery | pergunta `item_slave_training` (Completa, lote 2) |
| `KS-10.04` | DD/lg, MD/lb | pergunta `item_caregiver_little` (Completa, lote 2) |
| `KS-10.05` | Discipline | pergunta `item_consensual_discipline` (Mínima) |
| `KS-10.06` | Begging | pergunta `item_begging` (Completa, lote 1) |
| `KS-10.07` | Forced orgasm | pergunta `item_forced_orgasm` (Completa, lote 1) |
| `KS-10.08` | Orgasm control | pergunta `item_orgasm_control` (Mínima) |
| `KS-10.09` | Orgasm denial | pergunta `item_orgasm_control` (Mínima) |

### KS-11 — Scenarios

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-11.01` | Glory hole | pergunta `item_glory_hole_anonymity` (Completa, lote 2) |
| `KS-11.02` | Humiliation | pergunta `item_verbal_humiliation` (Mínima) |
| `KS-11.03` | Exhibitionism | pergunta `item_exhibitionism` (Completa, lote 1) |
| `KS-11.04` | Voyeurism | pergunta `item_voyeurism` (Completa, lote 1) |
| `KS-11.05` | Medical | pergunta `item_rp_medical` (Completa, lote 1) |
| `KS-11.06` | Pet play (soft) | pergunta `item_pet_play` (Mínima) |
| `KS-11.07` | Pet play (hard) | pergunta `item_pet_play` (Mínima) |
| `KS-11.08` | Human furniture | pergunta `item_human_furniture` (Completa, lote 2) |
| `KS-11.09` | Human auctioning / appraisal | pergunta `item_rp_auction` (Completa, lote 2) |
| `KS-11.10` | Slave training | pergunta `item_slave_training` (Completa, lote 2) |
| `KS-11.11` | Interrogation | pergunta `item_rp_interrogation_prison` (Completa, lote 2) |
| `KS-11.12` | Gangbang | pergunta `item_gangbang` (Completa, lote 2) |
| `KS-11.13` | Kidnapping | pergunta `item_rp_kidnapping` (Completa, lote 2) |
| `KS-11.14` | Sleep play | pergunta `item_sleep_play` (Completa, lote 2) |
| `KS-11.15` | Hypnotism | pergunta `item_hypnosis` (Completa, lote 2) |
| `KS-11.16` | Unaware / Freeuse | pergunta `item_rp_free_use` (Completa, lote 2) |
| `KS-11.17` | Fake public use | pergunta `item_public_discreet_play` (Completa, lote 2) |
| `KS-11.18` | Practical sex ed | pergunta `item_practical_sex_ed` (Completa, lote 2) |

### KS-12 — Taboo Scenarios

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-12.01` | Incest | ⛔ excluído |
| `KS-12.02` | Ageplay | pergunta `item_rp_age_play` (Completa, lote 2) |
| `KS-12.03` | Non-con / rapeplay | pergunta `item_cnc_roleplay` (Mínima) |
| `KS-12.04` | Necrophilia | ⛔ excluído |
| `KS-12.05` | Nazi/War symbolism | ⛔ excluído |
| `KS-12.06` | Cheating | pergunta `item_cuckold_scenes` (Completa, lote 1) |
| `KS-12.07` | Real public use | pergunta `item_public_discreet_play` (Completa, lote 2) |

### KS-13 — Surrealism

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-13.01` | Futanari | pergunta `item_fantasy_futanari` (Completa, lote 2) |
| `KS-13.02` | Furry | pergunta `item_fantasy_creatures` (Completa, lote 2) |
| `KS-13.03` | Transformation | pergunta `item_fantasy_transformation` (Completa, lote 2) |
| `KS-13.04` | Tentacles | pergunta `item_fantasy_creatures` (Completa, lote 2) |
| `KS-13.05` | Monster/Beast | pergunta `item_fantasy_creatures` (Completa, lote 2) |
| `KS-13.06` | Alien | pergunta `item_fantasy_creatures` (Completa, lote 2) |

### KS-14 — Fluids

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-14.01` | Blood | pergunta `item_blood_cutting` (Mínima) |
| `KS-14.02` | Watersports | pergunta `item_watersports` (Completa, lote 2) |
| `KS-14.03` | Scat | pergunta `item_scat` (Completa, lote 2) |
| `KS-14.04` | Cum play | pergunta `item_cum_play` (Completa, lote 1) |

### KS-15 — Touch & Stimulation

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-15.01` | Cock/Pussy worship | pergunta `item_body_worship` (Mínima) |
| `KS-15.02` | Ass worship | pergunta `item_body_worship` (Mínima) |
| `KS-15.03` | Foot play | pergunta `item_foot_fetish` (Completa, lote 1) |
| `KS-15.04` | Tickling | pergunta `item_tickling` (Completa, lote 1) |
| `KS-15.05` | Sensation play | pergunta `item_sensation_play` (Completa, lote 1) |
| `KS-15.06` | Electro stimulation | pergunta `item_electro_stimulation` (Mínima) |
| `KS-15.07` | Breath play | pergunta `item_breathplay_choking` (Mínima) |

### KS-16 — Pain

| ID | Termo original | Destino no produto |
|---|---|---|
| `KS-16.01` | Light pain | 👤 perfil: Intensidade de dor (leve, intensa) |
| `KS-16.02` | Heavy pain | 👤 perfil: Intensidade de dor (leve, intensa) |
| `KS-16.03` | Hickies | pergunta `item_visible_marks` (Completa, lote 1) |
| `KS-16.04` | Nipple clamps | pergunta `item_nipple_clamps` (Mínima) |
| `KS-16.05` | Clothes pins / ZipStrips | pergunta `item_pinching_clothespins` (Completa, lote 1) |
| `KS-16.06` | Body slapping | pergunta `item_body_slapping` (Completa, lote 1) |
| `KS-16.07` | Facial slapping | pergunta `item_face_slapping` (Mínima) |
| `KS-16.08` | Spanking | pergunta `item_spanking_manual` (Mínima) |
| `KS-16.09` | Caning | pergunta `item_cane` (Mínima) |
| `KS-16.10` | Flogging | pergunta `item_flogger` (Mínima) |
| `KS-16.11` | Beatings | pergunta `item_punching_beating` (Completa, lote 2) |
| `KS-16.12` | Whips | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_whip` (Completa, lote 1) |
| `KS-16.13` | Paddles | pergunta `item_paddle` (Mínima) |
| `KS-16.14` | Cock/Pussy slapping | pergunta `item_genital_slapping` (Completa, lote 2) |
| `KS-16.15` | Cock/Pussy torture | pergunta `item_genital_torture` (Completa, lote 2) |
| `KS-16.16` | Breast torture | pergunta `item_breast_torture` (Completa, lote 2) |
| `KS-16.17` | Hot Wax | pergunta `item_hot_wax` (Mínima) |
| `KS-16.18` | Scratching | pergunta `item_scratching` (Mínima) |
| `KS-16.19` | Biting | pergunta `item_biting` (Mínima) |
| `KS-16.20` | Burning | pergunta `item_fire_play` (Completa, lote 2) |
| `KS-16.21` | Cutting | pergunta `item_blood_cutting` (Mínima) |
| `KS-16.22` | Sounding | pergunta `item_sounding` (Completa, lote 2) |
| `KS-16.23` | Bruising (short-lasting) | pergunta `item_visible_marks` (Completa, lote 1) |
| `KS-16.24` | Markings (long-lasting) | pergunta `item_visible_marks` (Completa, lote 1) |

## KinkList BR (HerrKrieg)

### KLBR-C-01 — Tipo de Relacionamento

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-01.01` | Sessões Avulsas | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.02` | Monogamia | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.03` | Não-monogamia | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.04` | Cuckolding | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.05` | Stag/Vixen | 👤 perfil: Stag/Vixen, FLR, disponibilidade 24/7 |
| `KLBR-C-01.06` | Múltiplos parceiros | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.07` | Swing (troca de casais) | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.08` | Troca Total de Poder (TPE) | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.09` | Troca Erótica de Poder (EPE) | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.10` | Troca Parcial de Poder (PPE) | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-C-01.11` | Relacionamento liderado pela mulher (FLR) | 👤 perfil: Stag/Vixen, FLR, disponibilidade 24/7 |
| `KLBR-C-01.12` | Disponibilidade 24/7 | 👤 perfil: Stag/Vixen, FLR, disponibilidade 24/7 |

### KLBR-C-02 — Locais

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-02.01` | Privado | 👤 perfil: Locais (privado, público controlado, clubes) |
| `KLBR-C-02.02` | Público (exibição controlada) | 👤 perfil: Locais (privado, público controlado, clubes) |
| `KLBR-C-02.03` | Clubes/Meetings | 👤 perfil: Locais (privado, público controlado, clubes) |

### KLBR-C-03 — Atos sexuais

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-03.01` | Sexo Vaginal | pergunta `item_vaginal_sex` (Completa, lote 1) |
| `KLBR-C-03.02` | Sexo Anal | pergunta `item_anal_sex` (Completa, lote 1) |
| `KLBR-C-03.03` | Sexo Oral | pergunta `item_oral_stimulation` (Mínima) |
| `KLBR-C-03.04` | Sexo nos seios | pergunta `item_breast_sex` (Completa, lote 2) |
| `KLBR-C-03.05` | Masturbação sem penetração dos dedos | pergunta `item_manual_stimulation` (Completa, lote 1) |
| `KLBR-C-03.06` | Masturbação com penetração dos dedos | pergunta `item_manual_stimulation` (Completa, lote 1) |
| `KLBR-C-03.07` | Fisting vaginal | pergunta `item_fisting` (Completa, lote 2) |
| `KLBR-C-03.08` | Fisting Anal | pergunta `item_fisting` (Completa, lote 2) |
| `KLBR-C-03.09` | Beijo | pergunta `item_kissing` (Completa, lote 1) |
| `KLBR-C-03.10` | Beijo de lingua | pergunta `item_kissing` (Completa, lote 1) |
| `KLBR-C-03.11` | Lambidas | pergunta `item_body_kissing_licking` (Completa, lote 1) |
| `KLBR-C-03.12` | Rimming / Lambedura Anal | pergunta `item_rimming` (Completa, lote 2) |
| `KLBR-C-03.13` | Brinquedos vaginais | pergunta `item_gear_toys_vibrators` (Mínima) |
| `KLBR-C-03.14` | Brinquedos anais | pergunta `item_anal_play_toys` (Completa, lote 1) |
| `KLBR-C-03.15` | Provocações sexuais | pergunta `item_teasing_anticipation` (Mínima) |
| `KLBR-C-03.16` | Massagem | pergunta `item_sensory_massage` (Mínima) |
| `KLBR-C-03.17` | Acariciar / acariciar o cabelo | pergunta `item_cuddling_affection` (Mínima) |
| `KLBR-C-03.18` | Fluidos Corporais - Saliva | pergunta `item_spit_saliva` (Completa, lote 2) |
| `KLBR-C-03.19` | Fluidos Corporais - Suor | pergunta `item_sweat_scent` (Completa, lote 2) |
| `KLBR-C-03.20` | Fluidos Corporais - Urina | pergunta `item_watersports` (Completa, lote 2) |
| `KLBR-C-03.21` | Fluidos Corporais - Esperma | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-C-03.22` | Fluidos Corporais - Lubrificação Feminina | pergunta `item_vaginal_fluids` (Completa, lote 2) |
| `KLBR-C-03.23` | Fluidos Corporais - No corpo | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-C-03.24` | Fluidos Corporais - No rosto | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-C-03.25` | Fluidos Corporais - Na boca | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-C-03.26` | Fluidos Corporais - Ingerir | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-C-03.27` | Dupla Penetração | pergunta `item_double_penetration` (Completa, lote 2) |
| `KLBR-C-03.28` | Dupla Penetração Vaginal | pergunta `item_double_penetration` (Completa, lote 2) |
| `KLBR-C-03.29` | Dupla Penetração - Brinquedos | pergunta `item_double_penetration` (Completa, lote 2) |
| `KLBR-C-03.30` | Dupla Penetração Vaginal - Brinquedos | pergunta `item_double_penetration` (Completa, lote 2) |
| `KLBR-C-03.31` | Penetração Tripla - Humana | pergunta `item_double_penetration` (Completa, lote 2) |
| `KLBR-C-03.32` | Penetração Tripla - Brinquedos | pergunta `item_double_penetration` (Completa, lote 2) |
| `KLBR-C-03.33` | Menáge - Homem - Mulher - Mulher (MFF) | pergunta `item_threesome` (Completa, lote 1) |
| `KLBR-C-03.34` | Menáge - MHM (FMF) | pergunta `item_threesome` (Completa, lote 1) |
| `KLBR-C-03.35` | Menáge - MHH (FMM) | pergunta `item_threesome` (Completa, lote 1) |
| `KLBR-C-03.36` | Menáge - HMH (MFM) | pergunta `item_threesome` (Completa, lote 1) |
| `KLBR-C-03.37` | Menáge - Todos do mesmo sexo | pergunta `item_threesome` (Completa, lote 1) |
| `KLBR-C-03.38` | Gang Bang | pergunta `item_orgy` (Completa, lote 2) |

### KLBR-C-04 — Bondage

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-04.01` | Corpo todo | pergunta `item_full_body_bondage` (Completa, lote 1) |
| `KLBR-C-04.02` | Mental | pergunta `item_mental_bondage` (Completa, lote 2) |
| `KLBR-C-04.03` | Restrição de movimentos 0-1 hora | pergunta `item_bondage_duration` (Completa, lote 2)<br>🔀 opção de `item_bondage_duration` |
| `KLBR-C-04.04` | Restrição de movimentos 1-3 horas | pergunta `item_bondage_duration` (Completa, lote 2)<br>🔀 opção de `item_bondage_duration` |
| `KLBR-C-04.05` | Restrição de movimentos 3-12 horas | pergunta `item_bondage_duration` (Completa, lote 2)<br>🔀 opção de `item_bondage_duration` |
| `KLBR-C-04.06` | Equipamentos restritivos de couro | pergunta `item_cuffs_light` (Mínima) |
| `KLBR-C-04.07` | Equipamentos restritivos Metálicos | pergunta `item_cuffs_light` (Mínima) |
| `KLBR-C-04.08` | Amarrações Simples | pergunta `item_rope_shibari` (Mínima) |
| `KLBR-C-04.09` | Amarrações Complexas / Shibari | pergunta `item_rope_shibari` (Mínima) |
| `KLBR-C-04.10` | Amarrações com Suspensão - Vertical | pergunta `item_suspension_bondage` (Mínima) |
| `KLBR-C-04.11` | Amarrações com Suspensão - Horizontal | pergunta `item_suspension_bondage` (Mínima) |
| `KLBR-C-04.12` | Amarrações com Suspensão - Invertida | pergunta `item_suspension_bondage` (Mínima) |
| `KLBR-C-04.13` | Restrição Genital | pergunta `item_chastity` (Completa, lote 1) |
| `KLBR-C-04.14` | Mumificação | pergunta `item_mummification_encasement` (Completa, lote 1) |
| `KLBR-C-04.15` | Contenção (Celas / Gaiolas/ Jaulas) | pergunta `item_cage_confinement` (Mínima) |
| `KLBR-C-04.16` | Posições desconfortáveis | pergunta `item_stress_positions` (Completa, lote 2) |
| `KLBR-C-04.17` | Gags | pergunta `item_gag` (Mínima) |
| `KLBR-C-04.18` | Privação de Visão | pergunta `item_blindfold` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-C-04.19` | Privação de Audição | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-C-04.20` | Privação de Fala | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-C-04.21` | Privação de Olfato | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-C-04.22` | Privação de Tato | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-C-04.23` | Dispositivos de castidade | pergunta `item_chastity` (Completa, lote 1) |

### KLBR-C-05 — Sadismo e Masoquismo

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-05.01` | Palmada | pergunta `item_spanking_manual` (Mínima) |
| `KLBR-C-05.02` | Tapa na cara | pergunta `item_face_slapping` (Mínima) |
| `KLBR-C-05.03` | Morder | pergunta `item_biting` (Mínima) |
| `KLBR-C-05.04` | Tortura de mamilo | pergunta `item_nipple_clamps` (Mínima) |
| `KLBR-C-05.05` | Tortura Genital | pergunta `item_genital_torture` (Completa, lote 2) |
| `KLBR-C-05.06` | Socos / Espancamentos | pergunta `item_punching_beating` (Completa, lote 2) |
| `KLBR-C-05.07` | Hematomas | pergunta `item_visible_marks` (Completa, lote 1) |
| `KLBR-C-05.08` | Coçar | pergunta `item_scratching` (Mínima) |
| `KLBR-C-05.09` | Puxões de cabelo | pergunta `item_hair_pulling` (Completa, lote 1) |
| `KLBR-C-05.10` | Beliscar | pergunta `item_pinching_clothespins` (Completa, lote 1) |
| `KLBR-C-05.11` | Asfixia - Traqueia | pergunta `item_breathplay_choking` (Mínima) |
| `KLBR-C-05.12` | Asfixia - Arterial | pergunta `item_breathplay_choking` (Mínima) |
| `KLBR-C-05.13` | Controle de respiração | pergunta `item_breathplay_choking` (Mínima) |
| `KLBR-C-05.14` | Tortura de Água | pergunta `item_water_play` (Completa, lote 2) |
| `KLBR-C-05.15` | Sufocar sentando no rosto | pergunta `item_breathplay_choking` (Mínima) |
| `KLBR-C-05.16` | Ser pisado | pergunta `item_trampling` (Completa, lote 2) |
| `KLBR-C-05.17` | Fogo | pergunta `item_fire_play` (Completa, lote 2) |
| `KLBR-C-05.18` | Bastinado (tortura de pés) | pergunta `item_bastinado` (Completa, lote 2) |
| `KLBR-C-05.19` | Abrasão | pergunta `item_abrasion` (Completa, lote 2) |
| `KLBR-C-05.20` | Ventosaterapia / Sucção | pergunta `item_cupping` (Completa, lote 2) |
| `KLBR-C-05.21` | Agulhas | pergunta `item_play_piercing` (Mínima) |
| `KLBR-C-05.22` | Perfuração | pergunta `item_play_piercing` (Mínima) |
| `KLBR-C-05.23` | Facas (sem corte) | pergunta `item_knife_play` (Completa, lote 2) |
| `KLBR-C-05.24` | Corte | pergunta `item_blood_cutting` (Mínima) |
| `KLBR-C-05.25` | Choque | pergunta `item_electro_stimulation` (Mínima) |
| `KLBR-C-05.26` | Frio/Quente | pergunta `item_ice_play` (Mínima) |
| `KLBR-C-05.27` | Velas/Cera Quente | pergunta `item_hot_wax` (Mínima) |
| `KLBR-C-05.28` | Cócegas | pergunta `item_tickling` (Completa, lote 1) |
| `KLBR-C-05.29` | Luta livre | pergunta `item_wrestling` (Completa, lote 2) |
| `KLBR-C-05.30` | Humilhação (privado) | pergunta `item_verbal_humiliation` (Mínima) |
| `KLBR-C-05.31` | Humilhação publica | pergunta `item_verbal_humiliation` (Mínima) |
| `KLBR-C-05.32` | Dilatação - Vaginal | pergunta `item_stretching` (Completa, lote 2) |
| `KLBR-C-05.33` | Dilatação - Anal | pergunta `item_stretching` (Completa, lote 2) |
| `KLBR-C-05.34` | Abuso Verbal | pergunta `item_verbal_humiliation` (Mínima) |
| `KLBR-C-05.35` | Marcas permanentes | pergunta `item_permanent_marks` (Completa, lote 2) |
| `KLBR-C-05.36` | Cell Popping / Micro Branding | pergunta `item_permanent_marks` (Completa, lote 2) |
| `KLBR-C-05.37` | Injeções | pergunta `item_injections` (Completa, lote 2) |
| `KLBR-C-05.38` | Escarificação | pergunta `item_permanent_marks` (Completa, lote 2) |
| `KLBR-C-05.39` | Tatuagem | pergunta `item_permanent_marks` (Completa, lote 2) |
| `KLBR-C-05.40` | Enemas | pergunta `item_enemas` (Completa, lote 2) |
| `KLBR-C-05.41` | Brincadeira uretral (inclui sondagem) | pergunta `item_sounding` (Completa, lote 2) |
| `KLBR-C-05.42` | Engasgos (dedos ou objeto similares) | pergunta `item_gagging` (Completa, lote 1) |
| `KLBR-C-05.43` | Engasgos Durante Oral | pergunta `item_gagging` (Completa, lote 1) |

### KLBR-C-06 — Dominação e submissão

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-06.01` | Implorar | pergunta `item_begging` (Completa, lote 1) |
| `KLBR-C-06.02` | Tarefas domésticas | pergunta `item_domestic_servitude` (Mínima) |
| `KLBR-C-06.03` | Ser mandado | pergunta `item_consensual_discipline` (Mínima) |
| `KLBR-C-06.04` | Protocolo de postura/posição corporal | pergunta `item_protocols_rules` (Completa, lote 1) |
| `KLBR-C-06.05` | Restrição de Comportamento | pergunta `item_protocols_rules` (Completa, lote 1) |
| `KLBR-C-06.06` | Restrição de contato visual | pergunta `item_protocols_rules` (Completa, lote 1) |
| `KLBR-C-06.07` | Restrição/protocolo de fala | pergunta `item_protocols_rules` (Completa, lote 1) |
| `KLBR-C-06.08` | Controle de uso do banheiro | pergunta `item_lifestyle_control` (Completa, lote 2) |
| `KLBR-C-06.09` | Rastejar | pergunta `item_crawling` (Completa, lote 2) |
| `KLBR-C-06.10` | Exercício Forçado | pergunta `item_lifestyle_control` (Completa, lote 2) |
| `KLBR-C-06.11` | Masturbação Forçada | pergunta `item_forced_orgasm` (Completa, lote 1) |
| `KLBR-C-06.12` | Orgasmos Forçados | pergunta `item_forced_orgasm` (Completa, lote 1) |
| `KLBR-C-06.13` | Roupas escolhidas | pergunta `item_clothing_control` (Completa, lote 1) |
| `KLBR-C-06.14` | Nudez Forçada | pergunta `item_clothing_control` (Completa, lote 1) |
| `KLBR-C-06.15` | Comida escolhida | pergunta `item_lifestyle_control` (Completa, lote 2) |
| `KLBR-C-06.16` | Coleira e Guia | pergunta `item_collar_leash` (Mínima) |
| `KLBR-C-06.17` | Conversa Suja | pergunta `item_dirty_talk` (Mínima) |
| `KLBR-C-06.18` | Sermão | pergunta `item_lectures` (Completa, lote 2) |
| `KLBR-C-06.19` | Hipnose | pergunta `item_hypnosis` (Completa, lote 2) |
| `KLBR-C-06.20` | Lustrar botas | pergunta `item_personal_service` (Completa, lote 2) |
| `KLBR-C-06.21` | Em Público | pergunta `item_public_discreet_play` (Completa, lote 2) |
| `KLBR-C-06.22` | Em Público de forma discreta | pergunta `item_public_discreet_play` (Completa, lote 2) |
| `KLBR-C-06.23` | Controle / Negação do Orgasmo | pergunta `item_orgasm_control` (Mínima) |
| `KLBR-C-06.24` | Resistência/Insurgência | pergunta `item_brat_resistance` (Completa, lote 1) |
| `KLBR-C-06.25` | Adoração de Pés / Pernas | pergunta `item_body_worship` (Mínima) |
| `KLBR-C-06.26` | Adoração Genital | pergunta `item_body_worship` (Mínima) |
| `KLBR-C-06.27` | Competição | pergunta `item_competition` (Completa, lote 2) |
| `KLBR-C-06.28` | Diário / blog | pergunta `item_journaling` (Completa, lote 2) |
| `KLBR-C-06.29` | Controle de peso corporal | pergunta `item_lifestyle_control` (Completa, lote 2) |
| `KLBR-C-06.30` | Servir como Móvel | pergunta `item_human_furniture` (Completa, lote 2) |
| `KLBR-C-06.31` | Servir como Arte | pergunta `item_human_furniture` (Completa, lote 2) |
| `KLBR-C-06.32` | Servir como cinzeiro | pergunta `item_human_ashtray` (Completa, lote 2) |
| `KLBR-C-06.33` | Servir como banheiro | pergunta `item_watersports` (Completa, lote 2) |
| `KLBR-C-06.34` | Bissexualidade forçada | pergunta `item_forced_bisexuality` (Completa, lote 2) |
| `KLBR-C-06.35` | Acessório simbólico | pergunta `item_symbolic_accessory` (Completa, lote 2) |
| `KLBR-C-06.36` | Condições de sono | pergunta `item_lifestyle_control` (Completa, lote 2) |
| `KLBR-C-06.37` | Motorista | pergunta `item_personal_service` (Completa, lote 2) |

### KLBR-C-07 — Role Play

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-07.01` | Chefe/Secretária - (Funcionário) | pergunta `item_rp_authority` (Completa, lote 1) |
| `KLBR-C-07.02` | Professor/Estudante | pergunta `item_rp_authority` (Completa, lote 1) |
| `KLBR-C-07.03` | Donzela em perigo | pergunta `item_rp_damsel` (Completa, lote 2) |
| `KLBR-C-07.04` | Sequestro | pergunta `item_rp_kidnapping` (Completa, lote 2) |
| `KLBR-C-07.05` | Médico - Enfermeiro / Paciente | pergunta `item_rp_medical` (Completa, lote 1) |
| `KLBR-C-07.06` | Diferença de idade (Ageplay) | pergunta `item_rp_age_play` (Completa, lote 2) |
| `KLBR-C-07.07` | Interrogatório | pergunta `item_rp_interrogation_prison` (Completa, lote 2) |
| `KLBR-C-07.08` | Regressão etária | pergunta `item_rp_age_play` (Completa, lote 2) |
| `KLBR-C-07.09` | Bebê adulto | pergunta `item_rp_age_play` (Completa, lote 2) |
| `KLBR-C-07.10` | Cenas de prisão | pergunta `item_rp_interrogation_prison` (Completa, lote 2) |
| `KLBR-C-07.11` | Servindo como empregada doméstica | pergunta `item_domestic_servitude` (Mínima) |
| `KLBR-C-07.12` | Prostituição / Doado | pergunta `item_rp_paid_lent` (Completa, lote 2) |
| `KLBR-C-07.13` | Iniciação / Ritual | pergunta `item_rp_ritual` (Completa, lote 2) |
| `KLBR-C-07.14` | Cenas de punição | pergunta `item_consensual_discipline` (Mínima) |
| `KLBR-C-07.15` | Cenas Religiosas | pergunta `item_rp_authority` (Completa, lote 1) |
| `KLBR-C-07.16` | Cenas de estupro | pergunta `item_cnc_roleplay` (Mínima) |
| `KLBR-C-07.17` | Petplay - Cachorro | pergunta `item_pet_play` (Mínima) |
| `KLBR-C-07.18` | Petplay - Gato | pergunta `item_pet_play` (Mínima) |
| `KLBR-C-07.19` | Petplay - Cavalo | pergunta `item_pet_play` (Mínima) |
| `KLBR-C-07.20` | Furries | pergunta `item_fantasy_creatures` (Completa, lote 2) |
| `KLBR-C-07.21` | Cosplay | pergunta `item_gear_uniforms_costumes` (Mínima) |
| `KLBR-C-07.22` | Boneca viva | pergunta `item_rp_living_doll` (Completa, lote 2) |
| `KLBR-C-07.23` | Cenas de corno | pergunta `item_cuckold_scenes` (Completa, lote 1) |
| `KLBR-C-07.24` | Cenas de leilão | pergunta `item_rp_auction` (Completa, lote 2) |
| `KLBR-C-07.25` | Reprodução / Impregnação | pergunta `item_rp_breeding` (Completa, lote 2) |

### KLBR-C-08 — Fetiches

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-08.01` | Corpo magro | pergunta `item_attraction_body_types` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.02` | Corpo malhado | pergunta `item_attraction_body_types` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.03` | Corpo gordo | pergunta `item_attraction_body_types` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.04` | Corpo alto | pergunta `item_attraction_body_types` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.05` | Corpo baixo | pergunta `item_attraction_body_types` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.06` | Seios pequenos | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.07` | Seios grandes | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.08` | Pênis pequenos | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.09` | Pênis grandes | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.10` | Cabelo longo | pergunta `item_attraction_hair` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.11` | Cabelo curto | pergunta `item_attraction_hair` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.12` | Cabelo raspado | pergunta `item_attraction_hair` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.13` | Cabelo colorido | pergunta `item_attraction_hair` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.14` | Barba raspada | pergunta `item_attraction_hair` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.15` | Barba curta | pergunta `item_attraction_hair` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.16` | Barba comprida | pergunta `item_attraction_hair` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.17` | Pelos corporais | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.18` | Pelos pubianos | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.19` | Couro | pergunta `item_gear_leather` (Mínima) |
| `KLBR-C-08.20` | Látex | pergunta `item_gear_latex` (Mínima) |
| `KLBR-C-08.21` | Borracha | pergunta `item_gear_latex` (Mínima) |
| `KLBR-C-08.22` | PVC | pergunta `item_gear_latex` (Mínima) |
| `KLBR-C-08.23` | Lingerie | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `KLBR-C-08.24` | Sapatos | pergunta `item_shoes_boots_gloves` (Completa, lote 2) |
| `KLBR-C-08.25` | Botas | pergunta `item_shoes_boots_gloves` (Completa, lote 2) |
| `KLBR-C-08.26` | Luvas | pergunta `item_shoes_boots_gloves` (Completa, lote 2) |
| `KLBR-C-08.27` | Pés | pergunta `item_foot_fetish` (Completa, lote 1) |
| `KLBR-C-08.28` | Mãos | pergunta `item_hands_fetish` (Completa, lote 2) |
| `KLBR-C-08.29` | Fixação Oral | pergunta `item_oral_fixation` (Completa, lote 2) |
| `KLBR-C-08.30` | Fumar | pergunta `item_smoking` (Completa, lote 2) |
| `KLBR-C-08.31` | Uniformes | pergunta `item_gear_uniforms_costumes` (Mínima) |
| `KLBR-C-08.32` | Voyeurismo | pergunta `item_voyeurism` (Completa, lote 1) |
| `KLBR-C-08.33` | Espartilhos | pergunta `item_corsets` (Completa, lote 2) |
| `KLBR-C-08.34` | Médico | pergunta `item_rp_medical` (Completa, lote 1) |
| `KLBR-C-08.35` | Crossdressing | pergunta `item_gear_cross_dressing` (Mínima) |
| `KLBR-C-08.36` | Feminização Forçada | pergunta `item_feminization` (Completa, lote 2) |
| `KLBR-C-08.37` | Strap-On | pergunta `item_strap_on_pegging` (Completa, lote 1) |
| `KLBR-C-08.38` | Lolita | ⛔ excluído |
| `KLBR-C-08.39` | Pessoas mais velhas | pergunta `item_attraction_older_partners` (Completa, lote 2) |
| `KLBR-C-08.40` | Pelagem animal | pergunta `item_fur` (Completa, lote 2) |
| `KLBR-C-08.41` | Lactação | pergunta `item_lactation` (Completa, lote 2) |
| `KLBR-C-08.42` | Brincadeira de comida | pergunta `item_food_play` (Completa, lote 2) |
| `KLBR-C-08.43` | Menstruação | pergunta `item_menstruation` (Completa, lote 2) |
| `KLBR-C-08.44` | Fotos/Videos | pergunta `item_photos_videos` (Completa, lote 1) |
| `KLBR-C-08.45` | Exibicionismo Online | pergunta `item_exhibitionism` (Completa, lote 1) |
| `KLBR-C-08.46` | Exibicionismo Real | pergunta `item_exhibitionism` (Completa, lote 1) |
| `KLBR-C-08.47` | Medo / Ameaça | pergunta `item_fear_play` (Mínima) |
| `KLBR-C-08.48` | Chorando / sendo levado às lágrimas | pergunta `item_crying_catharsis` (Completa, lote 2) |
| `KLBR-C-08.49` | Abandono | pergunta `item_abandonment` (Completa, lote 2) |
| `KLBR-C-08.50` | Acrotomofilia (amputados) | pergunta `item_attraction_amputees` (Completa, lote 2) |
| `KLBR-C-08.51` | Barosmia (cheiros) | pergunta `item_sweat_scent` (Completa, lote 2) |
| `KLBR-C-08.52` | Barbear | pergunta `item_shaving` (Completa, lote 2) |
| `KLBR-C-08.53` | Shibari | pergunta `item_rope_shibari` (Mínima) |
| `KLBR-C-08.54` | Dança Erótica | pergunta `item_erotic_dance` (Completa, lote 2) |
| `KLBR-C-08.55` | Piercings | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.56` | Tatuagens | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.57` | Modificação corporal | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-C-08.58` | Musculação | pergunta `item_attraction_body_types` (Completa, lote 2) |
| `KLBR-C-08.59` | Bukkake | pergunta `item_bukkake` (Completa, lote 2) |
| `KLBR-C-08.60` | Zentai | pergunta `item_zentai` (Completa, lote 2) |
| `KLBR-C-08.61` | Fraldas | pergunta `item_diapers` (Completa, lote 2) |
| `KLBR-C-08.62` | Chuva Prateada (esperma) | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-C-08.63` | Chuva Dourada (urina) | pergunta `item_watersports` (Completa, lote 2) |
| `KLBR-C-08.64` | Sangue | pergunta `item_blood_cutting` (Mínima) |
| `KLBR-C-08.65` | Vomitar | pergunta `item_vomit` (Completa, lote 2) |
| `KLBR-C-08.66` | Scat (Fezes) | pergunta `item_scat` (Completa, lote 2) |

### KLBR-C-09 — Equipamentos - Restritivos

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-09.01` | Cintos/tiras de couro | pergunta `item_bondage_materials` (Mínima)<br>pergunta `item_harness_body` (Completa, lote 2)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-C-09.02` | Corda de cânhamo | pergunta `item_bondage_materials` (Mínima)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-C-09.03` | Corda de nylon | pergunta `item_bondage_materials` (Mínima)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-C-09.04` | Corda de algodão | pergunta `item_bondage_materials` (Mínima)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-C-09.05` | Correntes | pergunta `item_bondage_materials` (Mínima)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-C-09.06` | Coleiras | pergunta `item_collar_leash` (Mínima) |
| `KLBR-C-09.07` | Coleiras de Postura | pergunta `item_collar_leash` (Mínima) |
| `KLBR-C-09.08` | Punhos de couro | pergunta `item_cuffs_light` (Mínima)<br>🔀 opção de `item_cuffs_light` |
| `KLBR-C-09.09` | Algemas | pergunta `item_cuffs_light` (Mínima)<br>🔀 opção de `item_cuffs_light` |
| `KLBR-C-09.10` | Algemas Metálicas | pergunta `item_cuffs_light` (Mínima)<br>🔀 opção de `item_cuffs_light` |
| `KLBR-C-09.11` | Algemas de polegar | pergunta `item_cuffs_light` (Mínima)<br>🔀 opção de `item_cuffs_light` |
| `KLBR-C-09.12` | Algemas de dedão do pé | pergunta `item_cuffs_light` (Mínima)<br>🔀 opção de `item_cuffs_light` |
| `KLBR-C-09.13` | Meia calça | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `KLBR-C-09.14` | Barras espaçadoras | pergunta `item_frames_spreaders` (Completa, lote 2) |
| `KLBR-C-09.15` | Cadeados | pergunta `item_frames_spreaders` (Completa, lote 2)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-C-09.16` | Vendas | pergunta `item_blindfold` (Mínima) |
| `KLBR-C-09.17` | Capuzes | pergunta `item_hoods_masks` (Completa, lote 2) |
| `KLBR-C-09.18` | Máscaras | pergunta `item_hoods_masks` (Completa, lote 2) |
| `KLBR-C-09.19` | Protetores auriculares | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-C-09.20` | Máscaras de gás | pergunta `item_hoods_masks` (Completa, lote 2) |
| `KLBR-C-09.21` | Sacos para corpos/sacos de dormir | pergunta `item_mummification_encasement` (Completa, lote 1) |
| `KLBR-C-09.22` | Camas a vácuo | pergunta `item_mummification_encasement` (Completa, lote 1) |
| `KLBR-C-09.23` | Cintos / Dispositivos de Castidade | pergunta `item_chastity` (Completa, lote 1) |
| `KLBR-C-09.24` | Harness | pergunta `item_harness_body` (Completa, lote 2) |
| `KLBR-C-09.25` | Plástico Filme | pergunta `item_mummification_encasement` (Completa, lote 1) |
| `KLBR-C-09.26` | Bandagem / Ataduras | pergunta `item_mummification_encasement` (Completa, lote 1) |
| `KLBR-C-09.27` | Gesso | pergunta `item_mummification_encasement` (Completa, lote 1) |
| `KLBR-C-09.28` | Braçadeira única | pergunta `item_arm_restraints` (Completa, lote 2) |
| `KLBR-C-09.29` | Luvas de Ópera Bondage | pergunta `item_arm_restraints` (Completa, lote 2) |
| `KLBR-C-09.30` | Anéis penianos | 🔀 opção de `item_gear_toys_vibrators` |
| `KLBR-C-09.31` | Balanço sexual | pergunta `item_special_positions` (Completa, lote 2) |
| `KLBR-C-09.32` | Trelas de cavalo | pergunta `item_pet_play` (Mínima) |
| `KLBR-C-09.33` | Jaquetas de bondage | pergunta `item_arm_restraints` (Completa, lote 2) |
| `KLBR-C-09.34` | Gaiolas / Jaulas | pergunta `item_cage_confinement` (Mínima) |
| `KLBR-C-09.35` | Gags - Mordaças de bola | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.36` | Gags - Pano | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.37` | Gags - Fita / Bandagem | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.38` | Gags - Mordaças | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.39` | Gags - Pênis | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.40` | Gags - Boca Aberta / Anel | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.41` | Gags - Infláveis | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.42` | Gags - Vibrador | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.43` | Gags - Focinheira | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_gag` |
| `KLBR-C-09.44` | Trelas de nariz | pergunta `item_nose_hooks` (Completa, lote 2) |
| `KLBR-C-09.45` | Ganchos de nariz | pergunta `item_nose_hooks` (Completa, lote 2) |

### KLBR-C-10 — Equipamentos - Impacto e Sensorial

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-C-10.01` | Prendedores de roupa | pergunta `item_pinching_clothespins` (Completa, lote 1) |
| `KLBR-C-10.02` | Bengalas | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_cane` (Mínima) |
| `KLBR-C-10.03` | Remos | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_paddle` (Mínima) |
| `KLBR-C-10.04` | Batedores / Correias | pergunta `item_impact_tools` (Mínima)<br>🔀 opção de `item_impact_tools` |
| `KLBR-C-10.05` | Chibata | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_crop` (Mínima) |
| `KLBR-C-10.06` | Açoitadores | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_flogger` (Mínima) |
| `KLBR-C-10.07` | Chicotes de cauda única | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_whip` (Completa, lote 1)<br>🔀 opção de `item_impact_tools` |
| `KLBR-C-10.08` | Chicotes de Nove Caudas | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_whip` (Completa, lote 1)<br>🔀 opção de `item_impact_tools` |
| `KLBR-C-10.09` | Chicote de Caudas de Dragão | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_whip` (Completa, lote 1)<br>🔀 opção de `item_impact_tools` |
| `KLBR-C-10.10` | Club medieval | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_punching_beating` (Completa, lote 2)<br>🔀 opção de `item_impact_tools` |
| `KLBR-C-10.11` | Varinhas Violetas | pergunta `item_electro_stimulation` (Mínima) |
| `KLBR-C-10.12` | Eletro Estimulação | pergunta `item_electro_stimulation` (Mínima) |
| `KLBR-C-10.13` | Grampos para Mamilos - Ajustáveis | pergunta `item_nipple_clamps` (Mínima)<br>🔀 opção de `item_nipple_clamps` |
| `KLBR-C-10.14` | Pinças para Mamilos - Trevo | pergunta `item_nipple_clamps` (Mínima)<br>🔀 opção de `item_nipple_clamps` |
| `KLBR-C-10.15` | Pesos para mamilos | pergunta `item_nipple_clamps` (Mínima)<br>🔀 opção de `item_nipple_clamps` |
| `KLBR-C-10.16` | Pinças para lábios | pergunta `item_genital_torture` (Completa, lote 2) |
| `KLBR-C-10.17` | Pesos Genitais | pergunta `item_genital_torture` (Completa, lote 2) |
| `KLBR-C-10.18` | Esmagadores nas bolas | pergunta `item_genital_torture` (Completa, lote 2) |
| `KLBR-C-10.19` | Pesos nas bolas | pergunta `item_genital_torture` (Completa, lote 2) |
| `KLBR-C-10.20` | Gancho Anal | pergunta `item_stretching` (Completa, lote 2) |
| `KLBR-C-10.21` | Gancho Vaginal | pergunta `item_stretching` (Completa, lote 2) |
| `KLBR-C-10.22` | Vibradores - Inseríveis | pergunta `item_gear_toys_vibrators` (Mínima)<br>🔀 opção de `item_gear_toys_vibrators` |
| `KLBR-C-10.23` | Vibradores - Varinhas | pergunta `item_gear_toys_vibrators` (Mínima)<br>🔀 opção de `item_gear_toys_vibrators` |
| `KLBR-C-10.24` | Vibradores | pergunta `item_gear_toys_vibrators` (Mínima) |
| `KLBR-C-10.25` | Plugues anais | pergunta `item_anal_play_toys` (Completa, lote 1) |
| `KLBR-C-10.26` | Plugues anais de cauda de animal | pergunta `item_pet_play` (Mínima) |
| `KLBR-C-10.27` | Bolinhas tailandesas | pergunta `item_anal_play_toys` (Completa, lote 1) |
| `KLBR-C-10.28` | Espéculos | pergunta `item_stretching` (Completa, lote 2) |
| `KLBR-C-10.29` | Sonda uretrais | pergunta `item_sounding` (Completa, lote 2) |
| `KLBR-C-10.30` | Cata-ventos de Wartenberg | pergunta `item_sensation_play` (Completa, lote 1) |
| `KLBR-C-10.31` | Sinos | pergunta `item_mirrors_bells` (Completa, lote 2) |
| `KLBR-C-10.32` | Harness com strap-on | pergunta `item_strap_on_pegging` (Completa, lote 1) |
| `KLBR-C-10.33` | Penas / Cócegas | pergunta `item_sensation_play` (Completa, lote 1) |
| `KLBR-C-10.34` | Armas | pergunta `item_prop_weapons` (Completa, lote 2) |
| `KLBR-C-10.35` | Facas | pergunta `item_knife_play` (Completa, lote 2) |
| `KLBR-C-10.36` | Garras | pergunta `item_knife_play` (Completa, lote 2) |
| `KLBR-C-10.37` | Espelhos | pergunta `item_mirrors_bells` (Completa, lote 2) |
| `KLBR-C-10.38` | Máquinas de sexo - portáteis | pergunta `item_sex_machines` (Completa, lote 2) |
| `KLBR-C-10.39` | Máquinas de sexo - estacionárias | pergunta `item_sex_machines` (Completa, lote 2) |

### KLBR-S-01 — Tipo de Relacionamento

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-01.01` | Sessões Avulsas | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-S-01.02` | Monogamia | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-S-01.03` | Não-monogamia | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-S-01.04` | Cuckolding | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |
| `KLBR-S-01.05` | Múltiplos parceiros | 👤 perfil: Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) |

### KLBR-S-02 — Locais

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-02.01` | Privado | 👤 perfil: Locais (privado, público controlado, clubes) |
| `KLBR-S-02.02` | Público (exibição controlada) | 👤 perfil: Locais (privado, público controlado, clubes) |
| `KLBR-S-02.03` | Clubes/Meetings | 👤 perfil: Locais (privado, público controlado, clubes) |

### KLBR-S-03 — Atos sexuais

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-03.01` | Sexo Vaginal | pergunta `item_vaginal_sex` (Completa, lote 1) |
| `KLBR-S-03.02` | Sexo Anal | pergunta `item_anal_sex` (Completa, lote 1) |
| `KLBR-S-03.03` | Sexo Oral | pergunta `item_oral_stimulation` (Mínima) |
| `KLBR-S-03.04` | Masturbação | pergunta `item_manual_stimulation` (Completa, lote 1) |
| `KLBR-S-03.05` | Lambidas | pergunta `item_body_kissing_licking` (Completa, lote 1) |
| `KLBR-S-03.06` | Brinquedos | pergunta `item_gear_toys_vibrators` (Mínima) |
| `KLBR-S-03.07` | Provocações sexuais | pergunta `item_teasing_anticipation` (Mínima) |
| `KLBR-S-03.08` | Massagem | pergunta `item_sensory_massage` (Mínima) |
| `KLBR-S-03.09` | Acariciar / acariciar o cabelo | pergunta `item_cuddling_affection` (Mínima) |
| `KLBR-S-03.10` | Fluidos Corporais - Saliva | pergunta `item_spit_saliva` (Completa, lote 2) |
| `KLBR-S-03.11` | Fluidos Corporais - Esperma | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-S-03.12` | Fluidos Corporais - Lubrificação Feminina | pergunta `item_vaginal_fluids` (Completa, lote 2) |
| `KLBR-S-03.13` | Dupla Penetração | pergunta `item_double_penetration` (Completa, lote 2) |
| `KLBR-S-03.14` | Sexo grupal | pergunta `item_threesome` (Completa, lote 1) |

### KLBR-S-04 — Bondage

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-04.01` | Corpo todo | pergunta `item_full_body_bondage` (Completa, lote 1) |
| `KLBR-S-04.02` | Mental | pergunta `item_mental_bondage` (Completa, lote 2) |
| `KLBR-S-04.03` | Amarrações Simples | pergunta `item_rope_shibari` (Mínima) |
| `KLBR-S-04.04` | Amarrações Complexas / Shibari | pergunta `item_rope_shibari` (Mínima) |
| `KLBR-S-04.05` | Restrição Genital | pergunta `item_chastity` (Completa, lote 1) |
| `KLBR-S-04.06` | Posições desconfortáveis | pergunta `item_stress_positions` (Completa, lote 2) |
| `KLBR-S-04.07` | Gags | pergunta `item_gag` (Mínima) |
| `KLBR-S-04.08` | Privação de Visão | pergunta `item_blindfold` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-S-04.09` | Privação de Audição | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-S-04.10` | Privação de Fala | pergunta `item_gag` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-S-04.11` | Privação de Olfato | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-S-04.12` | Privação de Tato | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |

### KLBR-S-05 — Sadismo e Masoquismo

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-05.01` | Palmada | pergunta `item_spanking_manual` (Mínima) |
| `KLBR-S-05.02` | Tapa na cara | pergunta `item_face_slapping` (Mínima) |
| `KLBR-S-05.03` | Morder | pergunta `item_biting` (Mínima) |
| `KLBR-S-05.04` | Práticas no mamilo | pergunta `item_nipple_clamps` (Mínima) |
| `KLBR-S-05.05` | Hematomas | pergunta `item_visible_marks` (Completa, lote 1) |
| `KLBR-S-05.06` | Puxões de cabelo | pergunta `item_hair_pulling` (Completa, lote 1) |
| `KLBR-S-05.07` | Controle de respiração | pergunta `item_breathplay_choking` (Mínima) |
| `KLBR-S-05.08` | Ser pisado | pergunta `item_trampling` (Completa, lote 2) |
| `KLBR-S-05.09` | Choque | pergunta `item_electro_stimulation` (Mínima) |
| `KLBR-S-05.10` | Frio/Quente | pergunta `item_ice_play` (Mínima) |
| `KLBR-S-05.11` | Velas/Cera Quente | pergunta `item_hot_wax` (Mínima) |
| `KLBR-S-05.12` | Cócegas | pergunta `item_tickling` (Completa, lote 1) |
| `KLBR-S-05.13` | Humilhação (privado) | pergunta `item_verbal_humiliation` (Mínima) |
| `KLBR-S-05.14` | Humilhação publica | pergunta `item_verbal_humiliation` (Mínima) |
| `KLBR-S-05.15` | Engasgos Durante Oral | pergunta `item_gagging` (Completa, lote 1) |

### KLBR-S-06 — Dominação e submissão

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-06.01` | Ser mandado | pergunta `item_consensual_discipline` (Mínima) |
| `KLBR-S-06.02` | Implorar | pergunta `item_begging` (Completa, lote 1) |
| `KLBR-S-06.03` | Tarefas domésticas | pergunta `item_domestic_servitude` (Mínima) |
| `KLBR-S-06.04` | Restrição de Comportamento | pergunta `item_protocols_rules` (Completa, lote 1) |
| `KLBR-S-06.05` | Restrição de contato visual | pergunta `item_protocols_rules` (Completa, lote 1) |
| `KLBR-S-06.06` | Masturbação Forçada | pergunta `item_forced_orgasm` (Completa, lote 1) |
| `KLBR-S-06.07` | Orgasmos Forçados | pergunta `item_forced_orgasm` (Completa, lote 1) |
| `KLBR-S-06.08` | Roupas escolhidas | pergunta `item_clothing_control` (Completa, lote 1) |
| `KLBR-S-06.09` | Nudez Forçada | pergunta `item_clothing_control` (Completa, lote 1) |
| `KLBR-S-06.10` | Em Público de forma discreta | pergunta `item_public_discreet_play` (Completa, lote 2) |
| `KLBR-S-06.11` | Controle / Negação do Orgasmo | pergunta `item_orgasm_control` (Mínima) |
| `KLBR-S-06.12` | Resistência/Insurgência | pergunta `item_brat_resistance` (Completa, lote 1) |
| `KLBR-S-06.13` | Adoração de Pés / Pernas | pergunta `item_body_worship` (Mínima) |
| `KLBR-S-06.14` | Adoração Genital | pergunta `item_body_worship` (Mínima) |
| `KLBR-S-06.15` | Bissexualidade forçada | pergunta `item_forced_bisexuality` (Completa, lote 2) |
| `KLBR-S-06.16` | Acessório simbólico | pergunta `item_symbolic_accessory` (Completa, lote 2) |

### KLBR-S-07 — Role Play

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-07.01` | Cosplay | pergunta `item_gear_uniforms_costumes` (Mínima) |
| `KLBR-S-07.02` | Boneca viva | pergunta `item_rp_living_doll` (Completa, lote 2) |
| `KLBR-S-07.03` | Cenas de corno | pergunta `item_cuckold_scenes` (Completa, lote 1) |
| `KLBR-S-07.04` | Reprodução / Impregnação | pergunta `item_rp_breeding` (Completa, lote 2) |

### KLBR-S-08 — Fetiches

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-08.01` | Pelos corporais | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-S-08.02` | Pelos pubianos | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-S-08.03` | Couro | pergunta `item_gear_leather` (Mínima) |
| `KLBR-S-08.04` | Lingerie | pergunta `item_gear_lingerie_stockings` (Mínima) |
| `KLBR-S-08.05` | Pés | pergunta `item_foot_fetish` (Completa, lote 1) |
| `KLBR-S-08.06` | Mãos | pergunta `item_hands_fetish` (Completa, lote 2) |
| `KLBR-S-08.07` | Fixação Oral | pergunta `item_oral_fixation` (Completa, lote 2) |
| `KLBR-S-08.08` | Fumar | pergunta `item_smoking` (Completa, lote 2) |
| `KLBR-S-08.09` | Voyeurismo | pergunta `item_voyeurism` (Completa, lote 1) |
| `KLBR-S-08.10` | Espartilhos | pergunta `item_corsets` (Completa, lote 2) |
| `KLBR-S-08.11` | Crossdressing | pergunta `item_gear_cross_dressing` (Mínima) |
| `KLBR-S-08.12` | Feminização Forçada | pergunta `item_feminization` (Completa, lote 2) |
| `KLBR-S-08.13` | Strap-On | pergunta `item_strap_on_pegging` (Completa, lote 1) |
| `KLBR-S-08.14` | Pessoas mais velhas | pergunta `item_attraction_older_partners` (Completa, lote 2) |
| `KLBR-S-08.15` | Fotos/Videos | pergunta `item_photos_videos` (Completa, lote 1) |
| `KLBR-S-08.16` | Exibicionismo Real | pergunta `item_exhibitionism` (Completa, lote 1) |
| `KLBR-S-08.17` | Barosmia (cheiros) | pergunta `item_sweat_scent` (Completa, lote 2) |
| `KLBR-S-08.18` | Shibari | pergunta `item_rope_shibari` (Mínima) |
| `KLBR-S-08.19` | Dança Erótica | pergunta `item_erotic_dance` (Completa, lote 2) |
| `KLBR-S-08.20` | Piercings | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-S-08.21` | Tatuagens | pergunta `item_attraction_body_features` (Completa, lote 2)<br>🔀 opção de `item_attraction_*` |
| `KLBR-S-08.22` | Musculação | pergunta `item_attraction_body_types` (Completa, lote 2) |
| `KLBR-S-08.23` | Chuva Prateada (esperma) | pergunta `item_cum_play` (Completa, lote 1) |
| `KLBR-S-08.24` | Chuva Dourada (urina) | pergunta `item_watersports` (Completa, lote 2) |
| `KLBR-S-08.25` | Saliva | pergunta `item_spit_saliva` (Completa, lote 2) |
| `KLBR-S-08.26` | Sangue | pergunta `item_blood_cutting` (Mínima) |
| `KLBR-S-08.27` | Vomitar | pergunta `item_vomit` (Completa, lote 2) |
| `KLBR-S-08.28` | Scat (Fezes) | pergunta `item_scat` (Completa, lote 2) |

### KLBR-S-09 — Equipamentos - Restritivos

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-09.01` | Cintos/tiras de couro | pergunta `item_bondage_materials` (Mínima)<br>pergunta `item_harness_body` (Completa, lote 2)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-S-09.02` | Corda | pergunta `item_bondage_materials` (Mínima)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-S-09.03` | Correntes | pergunta `item_bondage_materials` (Mínima)<br>🔀 opção de `item_bondage_materials` |
| `KLBR-S-09.04` | Coleiras | pergunta `item_collar_leash` (Mínima) |
| `KLBR-S-09.05` | Algemas | pergunta `item_cuffs_light` (Mínima)<br>🔀 opção de `item_cuffs_light` |
| `KLBR-S-09.06` | Vendas | pergunta `item_blindfold` (Mínima) |
| `KLBR-S-09.07` | Máscaras | pergunta `item_hoods_masks` (Completa, lote 2) |
| `KLBR-S-09.08` | Protetores auriculares | pergunta `item_sensory_deprivation` (Mínima)<br>🔀 opção de `item_sensory_deprivation` |
| `KLBR-S-09.09` | Máscaras de gás | pergunta `item_hoods_masks` (Completa, lote 2) |
| `KLBR-S-09.10` | Cintos / Dispositivos de Castidade | pergunta `item_chastity` (Completa, lote 1) |
| `KLBR-S-09.11` | Harness | pergunta `item_harness_body` (Completa, lote 2) |
| `KLBR-S-09.12` | Anéis penianos | 🔀 opção de `item_gear_toys_vibrators` |
| `KLBR-S-09.13` | Gags | pergunta `item_gag` (Mínima) |

### KLBR-S-10 — Equipamentos - Impacto e Sensorial

| ID | Termo original | Destino no produto |
|---|---|---|
| `KLBR-S-10.01` | Prendedores de roupa | pergunta `item_pinching_clothespins` (Completa, lote 1) |
| `KLBR-S-10.02` | Bengalas | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_cane` (Mínima) |
| `KLBR-S-10.03` | Chicotes | pergunta `item_impact_tools` (Mínima)<br>pergunta `item_whip` (Completa, lote 1) |
| `KLBR-S-10.04` | Eletro Estimulação | pergunta `item_electro_stimulation` (Mínima) |
| `KLBR-S-10.05` | Grampos | pergunta `item_nipple_clamps` (Mínima) |
| `KLBR-S-10.06` | Vibradores | pergunta `item_gear_toys_vibrators` (Mínima) |
| `KLBR-S-10.07` | Plugues anais | pergunta `item_anal_play_toys` (Completa, lote 1) |
