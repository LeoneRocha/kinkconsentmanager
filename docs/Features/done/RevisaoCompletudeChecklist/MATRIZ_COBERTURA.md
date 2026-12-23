# Matriz de Cobertura — Catálogo atual × KinkList, KinkSheet e KinkList BR

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist`  
**Data:** 20/12/2026 · **Versão do documento:** 1.0  
**Entradas:** [catálogo `3.0`](../../../../frontend/src/assets/schemas/checklist-v1.json) (51 perguntas, 9 grupos) e as extrações em [fontes/](./fontes/) (593 itens: 115 Goctionni, 147 KinkSheet, 331 KinkList BR completa) com traduções em [traducoes/](./traducoes/).

Este documento decide o destino de cada item das fontes: já coberto (versão **Mínima**), proposto para a versão **Completa** (lote 1, práticas comuns, ou lote 2, nichos), absorvido como opção, levado ao perfil, condicionado à revisão do PO ou excluído. Os IDs de pergunta propostos (`item_*`) são provisórios: só viram definitivos quando entrarem no catálogo pela etapa de conteúdo (UIDs gerados por `npm.cmd run catalog:uids`).

**Decisões do PO (20/12/2026):** os 10 itens ⛔ estão excluídos em definitivo ([ITENS_EXCLUIDOS.md](./ITENS_EXCLUIDOS.md)); os 15 itens ⚠️ estão aprovados e seguem na Completa com redação de segurança. A lista pronta para implementar, com traduções, está em [PERGUNTAS_FALTANTES.md](./PERGUNTAS_FALTANTES.md).

Notação de faixa: `KLBR-C-03.33–37` significa `KLBR-C-03.33` até `KLBR-C-03.37`.

---

## 1. Legenda

| Marca | Significado | `versionType` (`ChecklistVersionType`) |
|---|---|---|
| ✅ | Já coberto por pergunta do catálogo atual | `Minimal` (0) |
| 🟦 | Pergunta nova, prática comum na negociação (lote 1, Etapa 3) | `Complete` (1) |
| 🟪 | Pergunta nova, nicho ou detalhamento (lote 2, Etapa 5) | `Complete` (1) |
| 🔀 | Não vira pergunta: vira opção de uma pergunta de escolha (existente ou proposta) | a da pergunta |
| 👤 | Já existe no perfil (`/profile`) ou deve ir para ele, não para o checklist | — |
| ⚠️ | Proposta com risco legal, de saúde ou de linguagem; **aprovada pelo PO em 20/12/2026** com redação de segurança | indicada na linha |
| ⛔ | Excluído do produto (seção 3) | — |

## 2. Critérios usados

1. **Consentimento primeiro.** Uma pergunta só entra se a resposta ajuda a negociar uma cena entre adultos que consentem. Encenação de não consentimento entra como roleplay combinado (CNC), nunca como ato real.
2. **Sem duplicar.** Itens equivalentes nas três fontes viram uma pergunta só. Variações de equipamento (tipos de mordaça, de corda, de chicote) viram opções de uma pergunta de escolha.
3. **Mínima = o que já existe.** As 51 perguntas atuais formam a versão Mínima e não mudam de UID nem de ID (D-03/D-11).
4. **Lote 1 (🟦)** reúne o que aparece em pelo menos duas fontes ou é central para a negociação (atos sexuais básicos, fotos e vídeos, exibicionismo, protocolos D/s). Serve para priorizar revisão e ordem; na versão, 🟦 e 🟪 são iguais (`Complete`).
5. **Lote 2 (🟪)** reúne o restante aceito: nichos, variações finas e práticas de alto risco que já têm grupo RACK.
6. **Perfil, não checklist.** Tipo de relacionamento, locais e tolerância à dor já são campos do perfil (`ProfileRelationshipTypeKindType`, `ProfileLocationKindType`, `ProfilePainToleranceType`).

## 3. Política de exclusão

Ficam fora do produto, sem tradução nem pergunta:

| Motivo | Itens |
|---|---|
| Envolve menor de idade ou sexualiza a aparência de menor | `KLBR-C-08.38` (Lolita) |
| Crime contra pessoa vulnerável ou animal, mesmo como fantasia | `GOC-10.01`, `KS-12.01` (incesto); `GOC-10.04` (bestialidade); `GOC-10.05`, `KS-12.04` (necrofilia) |
| Consentimento comprometido ou ausente de fato | `GOC-09.04` (drogas/álcool); `KS-06.06` (stealthing: retirada do preservativo sem consentimento) |
| Apologia proibida por lei | `KS-12.05` (simbologia nazista; Lei 7.716/1989, art. 20, §1º) |
| Autolesão | `KS-04.12` |

Itens de roleplay de idade entre adultos (`GOC-10.02`, `KS-12.02`, `KLBR-C-07.06`, `07.08`, `07.09`), DD/lg (`GOC-08.05`, `KS-10.04`) e fraldas (`GOC-12.05`, `KLBR-C-08.61`) não são excluídos de saída: ficam em ⚠️ porque o texto precisa deixar explícito que são adultos e não pode sugerir menor. O PO aprovou esses itens com essa redação.

## 4. Resumo

| Destino | Perguntas |
|---|---|
| ✅ Mínima (catálogo atual, sem mudança) | 51 |
| 🟦 Completa, lote 1 (novas) | 37 |
| 🟪 Completa, lote 2 (novas) | 98 |
| ⚠️ das novas, condicionadas ao PO | 15 (já contadas acima) |
| ⛔ itens de fonte excluídos | 10 |

Total de perguntas por versão, acumulado: **Mínima 51 · Completa 186** (51 + 135, depois das 5 fusões aprovadas pelo PO em 22/12/2026). Os 593 IDs de fonte aparecem nesta matriz ao menos uma vez (pergunta, opção, perfil ou exclusão); a conferência foi feita por script em 20/12/2026 e se repete na etapa de conteúdo.

> A Completa com 186 perguntas é longa. A Etapa 5 deve avaliar se parte das 🟪 vira opção de múltipla escolha, como já foi feito com atração física (seção 6.10).

---

## 5. Versão Mínima — cobertura das 51 perguntas atuais

Nenhuma pergunta muda nesta matriz. A coluna "Fontes" mostra de onde vêm os equivalentes; a coluna "Revisão sugerida" alimenta a Etapa 2.

### 5.1 `grp_safety_health` — Segurança, Saúde e Aftercare (Geral)

| Pergunta | Tipo | Fontes | Revisão sugerida |
|---|---|---|---|
| `item_safeword_system` | Escolha única | — (própria do produto) | — |
| `item_aftercare_preferences` | Múltipla | `KS-01.07` | Opção nova `opt_ac_sleepover` (dormir junto / passar a noite), da fusão D4 |
| `item_medical_allergies` | Texto | — | — |
| `item_psychological_triggers` | Texto | — | — |

### 5.2 `grp_preferred_materials_tools` — Materiais e instrumentos (Geral)

| Pergunta | Tipo | Fontes | Revisão sugerida |
|---|---|---|---|
| `item_bondage_materials` | Múltipla | `KLBR-C-09.01–05`, `KLBR-S-09.02` | Conferir se as opções cobrem cânhamo, juta, algodão, nylon, couro, metal e correntes (🔀) |
| `item_impact_tools` | Múltipla | `KLBR-C-10.02–10`, `KS-16.12`, `KLBR-S-10.03` | Conferir opções: chicote de uma cauda, nove caudas, cauda de dragão, palmeta/correia, maça (🔀) |

### 5.3 `grp_affection_general` — Afeto, Preliminares e Geral (Dar/Receber)

| Pergunta | Fontes |
|---|---|
| `item_cuddling_affection` | `GOC-04.01`, `KS-01.01`, `KS-01.02`, `KS-01.05`, `KLBR-C-03.17` |
| `item_oral_stimulation` | `GOC-04.03`, `GOC-04.07`, `KS-04.02`, `KS-04.06`, `KLBR-C-03.03` |
| `item_sensory_massage` | `KLBR-C-03.16` |
| `item_teasing_anticipation` | `GOC-04.10`, `KS-04.09`, `KLBR-C-03.15` |
| `item_edging` | `GOC-04.09`, `KS-04.08` |
| `item_pace_control` | — |
| `item_dirty_talk` | `KLBR-C-06.17` |

### 5.4 `grp_bondage_restraint` — Bondage e Contenção (Dar/Receber)

| Pergunta | Fontes |
|---|---|
| `item_cuffs_light` | `GOC-06.05`, `KS-08.06`, `KLBR-C-04.06`, `KLBR-C-04.07`, `KLBR-C-09.08–12` |
| `item_rope_shibari` | `KS-08.04`, `KLBR-C-04.08`, `KLBR-C-04.09`, `KLBR-C-08.53` |
| `item_blindfold` | `KS-08.11`, `KLBR-C-04.18`, `KLBR-C-09.16` |
| `item_gag` | `GOC-06.01`, `KS-08.01`, `KLBR-C-04.17`, `KLBR-C-04.20`, `KLBR-C-09.35–38`, `KLBR-C-09.40–41`, `KLBR-C-09.43` (🔀 tipos de mordaça na Etapa 2) |
| `item_collar_leash` | `GOC-06.02`, `GOC-06.03`, `KS-08.02`, `KS-08.03`, `KLBR-C-06.16`, `KLBR-C-09.06`, `KLBR-C-09.07` |
| `item_suspension_bondage` | `KS-06.04`, `KLBR-C-04.10–12` |
| `item_sensory_deprivation` | `KS-08.12`, `KLBR-C-04.19`, `KLBR-C-04.21`, `KLBR-C-04.22`, `KLBR-C-09.19` |
| `item_cage_confinement` | `KLBR-C-04.15`, `KLBR-C-09.34` |

### 5.5 `grp_impact_play` — Impact Play (Dar/Receber)

| Pergunta | Fontes |
|---|---|
| `item_spanking_manual` | `GOC-16.08`, `KS-16.08`, `KLBR-C-05.01` |
| `item_paddle` | `KS-16.13`, `KLBR-C-10.03` |
| `item_flogger` | `GOC-16.06`, `KS-16.10`, `KLBR-C-10.06` |
| `item_cane` | `GOC-16.05`, `KS-16.09`, `KLBR-C-10.02` |
| `item_crop` | `KLBR-C-10.05` |
| `item_face_slapping` | `KS-16.07`, `KLBR-C-05.02` |

### 5.6 `grp_sensation_pain` — Sensação e Dor Consensual (Dar/Receber)

| Pergunta | Fontes |
|---|---|
| `item_hot_wax` | `GOC-16.11`, `KS-16.17`, `KLBR-C-05.27` |
| `item_ice_play` | `KLBR-C-05.26` |
| `item_nipple_clamps` | `GOC-16.03`, `KS-16.04`, `KLBR-C-05.04`, `KLBR-C-10.13–15`, `KLBR-S-05.04`, `KLBR-S-10.05` |
| `item_scratching` | `GOC-16.12`, `KS-16.18`, `KLBR-C-05.08` |
| `item_biting` | `GOC-16.13`, `KS-16.19`, `KLBR-C-05.03` |
| `item_electro_stimulation` | `GOC-14.06`, `KS-15.06`, `KLBR-C-05.25`, `KLBR-C-10.11`, `KLBR-C-10.12` |
| `item_play_piercing` | `KLBR-C-05.21`, `KLBR-C-05.22` |

### 5.7 `grp_domination_power` — Dominação, Submissão e Poder (Dominante/Submisso)

| Pergunta | Fontes |
|---|---|
| `item_ds_dynamic` | `GOC-08.01`, `GOC-08.11`, `KS-10.01` |
| `item_domestic_servitude` | `GOC-08.02`, `KS-10.02`, `KLBR-C-06.02`, `KLBR-C-06.20`, `KLBR-C-06.37`, `KLBR-C-07.11` |
| `item_pet_play` | `GOC-08.04`, `KS-11.06`, `KS-11.07`, `KLBR-C-07.17–19`, `KLBR-C-10.26`, `KLBR-C-09.32` |
| `item_consensual_discipline` | `GOC-08.06`, `KS-10.05`, `KLBR-C-06.03`, `KLBR-C-06.18`, `KLBR-C-07.14` |
| `item_orgasm_control` | `GOC-08.09`, `GOC-08.10`, `KS-10.08`, `KS-10.09`, `KLBR-C-06.23` |
| `item_verbal_humiliation` | `GOC-13.02`, `GOC-13.03`, `KS-11.02`, `KLBR-C-05.30`, `KLBR-C-05.34`, `KLBR-C-05.31` (pública: ver ⚠️ prática em público) |
| `item_body_worship` | `GOC-14.01`, `GOC-14.02`, `KS-15.01`, `KS-15.02`, `KLBR-C-06.25`, `KLBR-C-06.26` |

### 5.8 `grp_roleplay_gear` — Vestimenta, Fetiche e Brinquedos (Em mim/No parceiro)

| Pergunta | Fontes |
|---|---|
| `item_gear_leather` | `GOC-02.05`, `KS-02.05`, `KLBR-C-08.19`, `KLBR-C-09.01`, `KLBR-C-09.24` |
| `item_gear_latex` | `GOC-02.06`, `KS-02.06`, `KLBR-C-08.20–22` |
| `item_gear_lingerie_stockings` | `GOC-02.02–04`, `KS-02.02–04`, `KLBR-C-08.23`, `KLBR-C-09.13` |
| `item_gear_uniforms_costumes` | `GOC-02.07`, `KS-02.07`, `KS-02.08`, `KLBR-C-07.21`, `KLBR-C-08.31` |
| `item_gear_cross_dressing` | `GOC-02.08`, `KS-02.09`, `KLBR-C-08.35` |
| `item_gear_toys_vibrators` | `GOC-07.01–03`, `KS-09.01–04`, `KLBR-C-03.13`, `KLBR-C-09.39`, `KLBR-C-09.42`, `KLBR-C-10.22–24`, `KLBR-S-03.06` |

### 5.9 `grp_breath_edge` — Práticas de Borda e Alto Risco (RACK) (Dar/Receber)

| Pergunta | Fontes |
|---|---|
| `item_breathplay_choking` | `GOC-15.03`, `KS-15.07`, `KLBR-C-05.11–13`, `KLBR-C-05.15` |
| `item_fear_play` | `KLBR-C-08.47` |
| `item_cnc_roleplay` | `GOC-09.01`, `KS-12.03`, `KLBR-C-07.16` |
| `item_blood_cutting` | `GOC-12.01`, `GOC-16.14`, `KS-14.01`, `KS-16.21`, `KLBR-C-05.24`, `KLBR-C-08.64` |

---

## 6. Perguntas novas propostas

Tipo `Escala` = `ChecklistQuestionType.ScaleMatrix` (3); `Múltipla` = `MultipleChoice` (1); `Única` = `SingleChoice` (0). Grupos novos estão na seção 6.10.

### 6.1 `grp_safety_health` — Segurança, Saúde e Aftercare

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_safer_sex_barriers` | Proteção e saúde sexual (preservativo, barreiras, testagem) | Única | 🟦 | `KS-05.03` (reescrito como cuidado, não como prática) |
| `item_photos_videos` | Fotos e vídeos durante a cena | Escala | 🟦 | `KLBR-C-08.44` |
| `item_visible_marks` | Marcas visíveis no corpo (hematomas, chupões) | Escala | 🟦 | `KS-16.03`, `KS-16.23`, `KS-16.24`, `KLBR-C-05.07` |
| `item_real_names` | Uso de nomes reais durante a cena | Escala | 🟪 | `KS-01.06` |

### 6.2 `grp_affection_general` — Afeto, Preliminares e Geral

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_kissing` | Beijo na boca | Escala | 🟦 | `KS-01.04`, `KLBR-C-03.09`, `KLBR-C-03.10` |
| `item_body_kissing_licking` | Beijos e lambidas pelo corpo | Escala | 🟦 | `KS-01.03`, `KLBR-C-03.11` |
| `item_stripping` | Striptease e dança erótica | Escala | 🟦 | `KS-04.10`, `KLBR-C-08.54` |
| `item_mutual_masturbation` | Masturbação mútua | Escala | 🟦 | `KS-04.11` |
| `item_clothed_sex` | Sexo de roupa | Escala | 🟪 | `GOC-02.01`, `KS-02.01` |
| `item_practical_sex_ed` | Ensinar e aprender na prática (educação sexual) | Escala | 🟪 | `KS-11.18` |
| `item_tantric` | Estímulo tântrico / yoni | Escala | 🟪 | `KS-05.04` |

### 6.3 `grp_sexual_acts` (novo) — Atos sexuais (Dar/Receber)

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_manual_stimulation` | Estímulo com as mãos e dedos | Escala | 🟦 | `GOC-04.02`, `KS-04.01`, `KS-05.05`, `KLBR-C-03.05`, `KLBR-C-03.06`, `KLBR-S-03.04` |
| `item_vaginal_sex` | Penetração vaginal | Escala | 🟦 | `KS-05.01`, `KLBR-C-03.01` |
| `item_anal_sex` | Penetração anal | Escala | 🟦 | `GOC-05.02`, `KS-07.03`, `KLBR-C-03.02` |
| `item_strap_on_pegging` | Strap-on / pegging | Escala | 🟦 | `KS-05.02`, `KLBR-C-08.37`, `KLBR-C-10.32` |
| `item_anal_play_toys` | Brinquedos e estímulo anal | Escala | 🟦 | `GOC-05.01`, `KS-07.01`, `KS-07.02`, `KLBR-C-03.14`, `KLBR-C-10.25`, `KLBR-C-10.27` |
| `item_deep_throat` | Garganta profunda | Escala | 🟦 | `GOC-04.04`, `KS-04.03` |
| `item_face_sitting` | Sentar no rosto (face-sitting) | Escala | 🟦 | `GOC-04.08`, `KS-04.07` |
| `item_rimming` | Beijo grego (rimming) | Escala | 🟪 | `GOC-05.03`, `KS-07.04`, `KLBR-C-03.12` |
| `item_breast_sex` | Sexo entre os seios | Escala | 🟪 | `KLBR-C-03.04` |
| `item_double_penetration` | Dupla penetração (pessoas ou brinquedos) | Escala | 🟪 | `GOC-05.04`, `KS-07.05`, `KLBR-C-03.27–32` |
| `item_fisting` | Fisting (vaginal ou anal) | Escala | 🟪 | `GOC-05.05`, `GOC-15.01`, `KS-05.07`, `KS-07.06`, `KLBR-C-03.07`, `KLBR-C-03.08` |
| `item_object_insertion` | Inserção de objetos | Escala | 🟪 | `KS-05.06` |
| `item_sex_machines` | Máquinas sexuais | Escala | 🟪 | `KS-09.05`, `KS-09.06`, `KLBR-C-10.38`, `KLBR-C-10.39` |
| `item_special_positions` | Posições especiais (balanço, contra a parede, 69) | Escala | 🟪 | `KS-06.01–03`, `KLBR-C-09.31` |
| `item_masturbation_instructions` | Instruções de masturbação (JOI) | Escala | 🟪 | `GOC-04.11` |

### 6.4 `grp_bondage_restraint` — Bondage e Contenção

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_full_body_bondage` | Bondage do corpo inteiro / intenso | Escala | 🟦 | `GOC-06.06`, `KLBR-C-04.01` |
| `item_chastity` | Castidade (dispositivos ou regra) | Escala | 🟦 | `GOC-06.04`, `KS-08.09`, `KLBR-C-04.13`, `KLBR-C-04.23`, `KLBR-C-09.23` |
| `item_mummification_encasement` | Mumificação / envolvimento total | Escala | 🟦 | `GOC-06.07`, `KS-08.10`, `KLBR-C-04.14`, `KLBR-C-09.21`, `KLBR-C-09.22`, `KLBR-C-09.25–27` |
| `item_bondage_duration` | Tempo máximo de contenção | Única | 🟪 | `KLBR-C-04.03–05` (opções 0–1 h, 1–3 h, 3–12 h) |
| `item_stress_positions` | Posições desconfortáveis | Escala | 🟪 | `KLBR-C-04.16` |
| `item_mental_bondage` | Bondage mental (ficar parado por ordem) | Escala | 🟪 | `KLBR-C-04.02` |
| `item_frames_spreaders` | Cruz, tronco e barras afastadoras | Escala | 🟪 | `KS-08.07`, `KS-08.08`, `KLBR-C-09.14`, `KLBR-C-09.15` |
| `item_arm_restraints` | Luvas de restrição, armbinder e camisa de força | Escala | 🟪 | `KS-08.05`, `KLBR-C-09.28`, `KLBR-C-09.29`, `KLBR-C-09.33` |
| `item_hoods_masks` | Capuzes e máscaras (inclusive de gás) | Escala | 🟪 | `KLBR-C-09.17`, `KLBR-C-09.18`, `KLBR-C-09.20` |
| `item_nose_hooks` | Ganchos e guias de nariz | Escala | 🟪 | `KLBR-C-09.44`, `KLBR-C-09.45` |

### 6.5 `grp_impact_play` — Impact Play

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_whip` | Chicote (cauda única ou várias) | Escala | 🟦 | `KS-16.12`, `KLBR-C-10.07–09`, `KLBR-S-10.03` |
| `item_body_slapping` | Tapas no corpo | Escala | 🟦 | `KS-16.06` |
| `item_genital_slapping` | Tapas na genitália | Escala | 🟪 | `GOC-16.09`, `KS-16.14` |
| `item_punching_beating` | Socos e surras | Escala | 🟪 | `GOC-16.07`, `KS-16.11`, `KLBR-C-05.06`, `KLBR-C-10.10` |
| `item_bastinado` | Bastinado (golpes na sola dos pés) | Escala | 🟪 | `KLBR-C-05.18` |
| `item_trampling` | Pisoteio | Escala | 🟪 | `KLBR-C-05.16` |
| `item_wrestling` | Luta livre consensual | Escala | 🟪 | `KLBR-C-05.29` |

### 6.6 `grp_sensation_pain` — Sensação e Dor Consensual

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_tickling` | Cócegas | Escala | 🟦 | `GOC-14.04`, `KS-15.04`, `KLBR-C-05.28` |
| `item_sensation_play` | Jogo sensorial (penas, roda de Wartenberg) | Escala | 🟦 | `GOC-14.05`, `KS-15.05`, `KLBR-C-10.30`, `KLBR-C-10.33` |
| `item_pinching_clothespins` | Beliscões e prendedores de roupa | Escala | 🟦 | `GOC-16.04`, `KS-16.05`, `KLBR-C-05.10`, `KLBR-C-10.01` |
| `item_hair_pulling` | Puxões de cabelo | Escala | 🟦 | `KLBR-C-05.09` |
| `item_gagging` | Engasgos (dedos, oral) | Escala | 🟦 | `KLBR-C-05.42`, `KLBR-C-05.43` |
| `item_genital_torture` | Tortura genital (CBT, pesos, pinças) | Escala | 🟪 | `GOC-16.10`, `KS-16.15`, `KLBR-C-05.05`, `KLBR-C-10.16–19` |
| `item_breast_torture` | Tortura nos seios | Escala | 🟪 | `KS-16.16` |
| `item_cupping` | Ventosas / sucção | Escala | 🟪 | `KLBR-C-05.20` |
| `item_abrasion` | Abrasão | Escala | 🟪 | `KLBR-C-05.19` |
| `item_knife_play` | Facas e garras sem corte | Escala | 🟪 | `KLBR-C-05.23`, `KLBR-C-10.35`, `KLBR-C-10.36` |
| `item_stretching` | Dilatação (vaginal ou anal, espéculo, ganchos) | Escala | 🟪 | `KLBR-C-05.32`, `KLBR-C-05.33`, `KLBR-C-10.20`, `KLBR-C-10.21`, `KLBR-C-10.28` |
| `item_enemas` | Enemas | Escala | 🟪 | `KLBR-C-05.40` |

### 6.7 `grp_domination_power` — Dominação, Submissão e Poder

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_begging` | Implorar | Escala | 🟦 | `GOC-08.07`, `KS-10.06`, `KLBR-C-06.01` |
| `item_protocols_rules` | Protocolos (postura, fala, contato visual, regras) | Escala | 🟦 | `KLBR-C-06.04–07` |
| `item_forced_orgasm` | Orgasmos forçados (combinados) | Escala | 🟦 | `GOC-08.08`, `KS-10.07`, `KLBR-C-06.11`, `KLBR-C-06.12` |
| `item_clothing_control` | Controle de roupas e nudez | Escala | 🟦 | `KLBR-C-06.13`, `KLBR-C-06.14` |
| `item_brat_resistance` | Resistência / brat (desafiar ordens) | Escala | 🟦 | `KLBR-C-06.24` |
| `item_symbolic_accessory` | Acessório simbólico de posse (coleira de uso diário) | Escala | 🟪 | `KLBR-C-06.35` |
| `item_lifestyle_control` | Controle de rotina (comida, sono, banheiro, exercício, peso) | Escala | 🟪 ⚠️ | `KLBR-C-06.08`, `KLBR-C-06.10`, `KLBR-C-06.15`, `KLBR-C-06.29`, `KLBR-C-06.36` (risco à saúde: texto com limite de segurança) |
| `item_crawling` | Rastejar / andar de quatro | Escala | 🟪 | `KLBR-C-06.09` |
| `item_human_furniture` | Móvel ou objeto de arte humano | Escala | 🟪 | `KS-11.08`, `KLBR-C-06.30`, `KLBR-C-06.31` |
| `item_journaling` | Diário de submissão | Escala | 🟪 | `KLBR-C-06.28` |
| `item_hypnosis` | Hipnose erótica | Escala | 🟪 | `KS-11.15`, `KLBR-C-06.19` |
| `item_competition` | Competições entre submissos(as) | Escala | 🟪 | `KLBR-C-06.27` |
| `item_slave_training` | Treinamento de submissão / escravidão consensual | Escala | 🟪 | `GOC-08.03`, `KS-10.03`, `KS-11.10` |
| `item_public_discreet_play` | Jogo discreto em público | Escala | 🟪 ⚠️ | `KLBR-C-06.22`, `KS-11.17`, `KS-12.07`, `KLBR-C-06.21` (só na forma discreta, sem ato obsceno; ver seção 9) |
| `item_forced_bisexuality` | Bissexualidade imposta (combinada) | Escala | 🟪 ⚠️ | `KLBR-C-06.34` |
| `item_caregiver_little` | Dinâmica cuidador(a)/little entre adultos (DD/lg) | Escala | 🟪 ⚠️ | `GOC-08.05`, `KS-10.04` |

### 6.8 `grp_roleplay_gear` — Vestimenta, Fetiche e Brinquedos

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_foot_fetish` | Pés (podolatria) | Escala | 🟦 | `GOC-14.03`, `KS-15.03`, `KLBR-C-08.27` |
| `item_shoes_boots_gloves` | Sapatos, botas, saltos e luvas | Escala | 🟪 | `KLBR-C-08.24–26` |
| `item_corsets` | Espartilhos | Escala | 🟪 | `KLBR-C-08.33` |
| `item_formal_clothing` | Roupa social / formal | Escala | 🟪 | `KS-02.10` |
| `item_zentai` | Zentai | Escala | 🟪 | `KLBR-C-08.60` |
| `item_fur` | Pelagem / peles | Escala | 🟪 | `KLBR-C-08.40` |
| `item_feminization` | Feminização | Escala | 🟪 | `GOC-15.06`, `KLBR-C-08.36` |
| `item_hands_fetish` | Mãos | Escala | 🟪 | `KLBR-C-08.28` |
| `item_oral_fixation` | Fixação oral | Escala | 🟪 | `KLBR-C-08.29` |
| `item_shaving` | Barbear / depilar a outra pessoa | Escala | 🟪 | `KLBR-C-08.52` |
| `item_food_play` | Brincadeiras com comida | Escala | 🟪 | `KLBR-C-08.42` |
| `item_mirrors_bells` | Espelhos e sinos na cena | Escala | 🟪 | `KLBR-C-10.31`, `KLBR-C-10.37` |
| `item_smoking` | Fumar (fetiche) | Escala | 🟪 ⚠️ | `KLBR-C-08.30` |
| `item_prop_weapons` | Armas cenográficas | Escala | 🟪 ⚠️ | `KLBR-C-10.34` (nunca arma real carregada) |
| `item_diapers` | Fraldas (entre adultos) | Escala | 🟪 ⚠️ | `GOC-12.05`, `KLBR-C-08.61` |

### 6.9 `grp_breath_edge` — Práticas de Borda e Alto Risco (RACK)

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_fire_play` | Fire play / queimaduras | Escala | 🟪 | `KS-16.20`, `KLBR-C-05.17` |
| `item_sounding` | Sondagem uretral | Escala | 🟪 | `GOC-07.04`, `KS-16.22`, `KLBR-C-05.41`, `KLBR-C-10.29` |
| `item_water_play` | Jogo com água (afogamento simulado) | Escala | 🟪 | `KLBR-C-05.14` |
| `item_permanent_marks` | Marcas permanentes (branding, escarificação, tatuagem) | Escala | 🟪 | `KLBR-C-05.35`, `KLBR-C-05.36`, `KLBR-C-05.38`, `KLBR-C-05.39` |
| `item_crying_catharsis` | Choro e catarse durante a cena | Escala | 🟪 | `KLBR-C-08.48` |
| `item_abandonment` | Abandono temporário (sozinho(a) contido(a)) | Escala | 🟪 | `KLBR-C-08.49` |
| `item_sleep_play` | Sleep play (com acordo prévio) | Escala | 🟪 ⚠️ | `GOC-09.05`, `KS-11.14` |
| `item_injections` | Injeções | Escala | 🟪 ⚠️ | `KLBR-C-05.37` (ato de saúde; pode cair) |
| `item_human_ashtray` | Servir de cinzeiro | Escala | 🟪 ⚠️ | `KLBR-C-06.32` |

### 6.10 Grupos novos

| Grupo proposto | Rótulo pt-BR | Par de papéis | Lote |
|---|---|---|---|
| `grp_sexual_acts` | Atos sexuais | `GivingReceiving` (1) | Lote 1 |
| `grp_group_exhibition` | Grupo, exibição e voyeurismo | `General` (0) | Lote 1 |
| `grp_roleplay_scenes` | Cenas de roleplay | `DominantSubmissive` (2) | Lote 1 |
| `grp_body_fluids` | Fluidos corporais | `GivingReceiving` (1) | Lote 1 |
| `grp_attraction_fantasy` | Atração física e fantasia | `General` (0) | Lote 2 |

Os grupos novos têm só perguntas `Complete`: aparecem só em checklists Completos. Grupos existentes nunca somem da versão Mínima.

#### `grp_group_exhibition` — Grupo, exibição e voyeurismo

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_threesome` | Ménage (trio) | Escala | 🟦 | `GOC-03.05–07`, `KS-03.03–05`, `KLBR-C-03.33–37`, `KLBR-S-03.14` |
| `item_exhibitionism` | Exibicionismo (ser visto(a)) | Escala | 🟦 | `GOC-10.07`, `KS-11.03`, `KLBR-C-08.45`, `KLBR-C-08.46` |
| `item_voyeurism` | Voyeurismo (assistir) | Escala | 🟦 | `GOC-10.08`, `KS-11.04`, `KLBR-C-08.32` |
| `item_cuckold_scenes` | Cenas de cuckold / cuckquean | Escala | 🟦 | `GOC-15.07`, `GOC-10.06`, `KS-12.06`, `KLBR-C-07.23` |
| `item_orgy` | Orgia / sexo em grupo | Escala | 🟪 | `GOC-03.08`, `KS-03.06`, `KLBR-C-03.38` |
| `item_gangbang` | Gang bang | Escala | 🟪 | `GOC-15.02`, `KS-11.12` |
| `item_glory_hole_anonymity` | Glory hole / parceiro(a) não visto(a) | Escala | 🟪 | `GOC-13.01`, `KS-11.01`, `KS-06.05` |
| `item_bukkake` | Bukkake | Escala | 🟪 | `KLBR-C-08.59` |

#### `grp_roleplay_scenes` — Cenas de roleplay

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_rp_authority` | Figura de autoridade (chefe, professor(a), religioso(a)) | Escala | 🟦 | `KLBR-C-07.01`, `KLBR-C-07.02`, `KLBR-C-07.15` |
| `item_rp_medical` | Cenário médico | Escala | 🟦 | `KS-11.05`, `KLBR-C-07.05`, `KLBR-C-08.34` |
| `item_rp_interrogation_prison` | Interrogatório e prisão | Escala | 🟪 | `KS-11.11`, `KLBR-C-07.07`, `KLBR-C-07.10` |
| `item_rp_kidnapping` | Sequestro encenado | Escala | 🟪 | `GOC-09.03`, `KS-11.13`, `KLBR-C-07.04` |
| `item_rp_blackmail` | Chantagem encenada | Escala | 🟪 | `GOC-09.02` |
| `item_rp_damsel` | Donzela em perigo / resgate | Escala | 🟪 | `KLBR-C-07.03` |
| `item_rp_auction` | Leilão encenado | Escala | 🟪 | `KS-11.09`, `KLBR-C-07.24` |
| `item_rp_paid_lent` | Prostituição / ser cedido(a) (encenado) | Escala | 🟪 | `KLBR-C-07.12` |
| `item_rp_ritual` | Iniciação / ritual | Escala | 🟪 | `KLBR-C-07.13` |
| `item_rp_living_doll` | Boneca viva | Escala | 🟪 | `KLBR-C-07.22` |
| `item_rp_breeding` | Fantasia de engravidar | Escala | 🟪 | `GOC-15.04`, `GOC-15.05`, `KLBR-C-07.25` |
| `item_rp_free_use` | Free use (disponibilidade combinada) | Escala | 🟪 | `KS-11.16` |
| `item_rp_age_play` | Ageplay / regressão entre adultos | Escala | 🟪 ⚠️ | `GOC-10.02`, `KS-12.02`, `KLBR-C-07.06`, `KLBR-C-07.08`, `KLBR-C-07.09` |
| `item_rp_raceplay` | Raceplay | Escala | 🟪 ⚠️ | `GOC-10.03` (risco de injúria racial; tende a ⛔) |

#### `grp_body_fluids` — Fluidos corporais

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_cum_play` | Sêmen (no corpo, no rosto, engolir) | Escala | 🟦 | `GOC-04.05`, `GOC-04.06`, `GOC-12.06`, `KS-04.04`, `KS-04.05`, `KS-14.04`, `KLBR-C-03.21`, `KLBR-C-03.23–26`, `KLBR-C-08.62` |
| `item_spit_saliva` | Saliva / cuspir | Escala | 🟪 | `KLBR-C-03.18`, `KLBR-S-08.25` |
| `item_sweat_scent` | Suor e cheiros | Escala | 🟪 | `KLBR-C-03.19`, `KLBR-C-08.51` |
| `item_vaginal_fluids` | Lubrificação vaginal / squirt | Escala | 🟪 | `KLBR-C-03.22` |
| `item_watersports` | Chuva dourada (urina) | Escala | 🟪 | `GOC-12.02`, `KS-14.02`, `KLBR-C-03.20`, `KLBR-C-08.63`, `KLBR-C-06.33` |
| `item_lactation` | Lactação | Escala | 🟪 | `GOC-12.04`, `KLBR-C-08.41` |
| `item_menstruation` | Menstruação | Escala | 🟪 | `KLBR-C-08.43` |
| `item_scat` | Scat (fezes) | Escala | 🟪 ⚠️ | `GOC-12.03`, `KS-14.03`, `KLBR-C-08.66` (risco sanitário) |
| `item_vomit` | Vômito | Escala | 🟪 ⚠️ | `KLBR-C-08.65` |

#### `grp_attraction_fantasy` — Atração física e fantasia

As preferências físicas viram perguntas de múltipla escolha, para não criar dezenas de escalas. Resposta é de atração, não de exigência, e nunca é exibida como filtro sobre outra pessoa.

| ID proposto | Rótulo pt-BR (rascunho) | Tipo | Versão | Fontes |
|---|---|---|---|---|
| `item_attraction_body_types` | Tipos de corpo que atraem | Múltipla | 🟪 | `GOC-01.01`, `GOC-01.02`, `KLBR-C-08.01–05`, `KLBR-C-08.58` |
| `item_attraction_body_features` | Características físicas que atraem | Múltipla | 🟪 | `GOC-01.03–06`, `KLBR-C-08.06–09`, `KLBR-C-08.17`, `KLBR-C-08.18`, `KLBR-C-08.55–57` |
| `item_attraction_hair` | Cabelo e barba que atraem | Múltipla | 🟪 | `KLBR-C-08.10–16` |
| `item_attraction_older_partners` | Atração por pessoas mais velhas | Escala | 🟪 | `KLBR-C-08.39` |
| `item_attraction_amputees` | Atração por pessoas amputadas | Escala | 🟪 ⚠️ | `KLBR-C-08.50` (linguagem respeitosa; pode virar opção) |
| `item_fantasy_creatures` | Fantasia não humana (furry, monstros, alienígenas, tentáculos) | Escala | 🟪 | `GOC-11.02`, `GOC-11.05`, `GOC-11.06`, `KS-13.02`, `KS-13.04–06`, `KLBR-C-07.20` |
| `item_fantasy_transformation` | Fantasia de transformação / troca de corpos | Escala | 🟪 | `GOC-11.04`, `KS-13.03` |
| `item_fantasy_futanari` | Futanari | Escala | 🟪 | `GOC-11.01`, `KS-13.01` |
| `item_fantasy_vore` | Vore | Escala | 🟪 | `GOC-11.03` |

---

## 7. Itens absorvidos como opção (🔀)

| Pergunta (existente ou proposta) | Novas opções sugeridas | Fontes |
|---|---|---|
| `item_gag` (tipos no tooltip, Etapa 2) | bola, pano, fita, barra, anel, inflável, focinheira. "Pênis" e "vibrador" não são mordaça, são brinquedos sexuais: foram para `item_gear_toys_vibrators` (decisão do PO, 22/12/2026) | `KLBR-C-09.35–38`, `KLBR-C-09.40–41`, `KLBR-C-09.43` |
| `item_bondage_materials` | corda de cânhamo, algodão, nylon; couro; metal; correntes; cadeados (`opt_mat_padlocks`, decisão do PO, 22/12/2026) | `KLBR-C-09.01–05`, `KLBR-C-09.15`, `KLBR-S-09.02` |
| `item_impact_tools` | chicote de cauda única, nove caudas, cauda de dragão, palmeta/correia; clava (*club*, `opt_tool_club`, decisão do PO, 22/12/2026) | `KLBR-C-10.04`, `KLBR-C-10.07–10` |
| `item_cuffs_light` | punhos de couro, algemas metálicas, de polegar, de dedão | `KLBR-C-09.08–12` |
| `item_gear_toys_vibrators` | varinha (magic wand), vibrador inserível, sugador, anel peniano | `KS-09.04`, `KLBR-C-10.22`, `KLBR-C-10.23`, `KLBR-C-09.30` |
| `item_nipple_clamps` | ajustável, trevo, pesos | `KLBR-C-10.13–15` |
| `item_sensory_deprivation` | visão, audição, fala, olfato, tato | `KLBR-C-04.18–22`, `KLBR-C-09.19` |
| `item_bondage_duration` | 0–1 h, 1–3 h, 3–12 h | `KLBR-C-04.03–05` |
| `item_attraction_*` | magro, malhado, gordo, alto, baixo; seios pequenos/grandes; pênis pequeno/grande; pelos; tatuagens; piercings; modificação corporal; cabelo longo, curto, raspado, colorido; barba raspada, curta, longa | `GOC-01.01–06`, `KLBR-C-08.01–18`, `KLBR-C-08.55–57` |
| `item_aftercare_preferences` | dormir junto / passar a noite (`opt_ac_sleepover`, aprovado na fusão D4) | `KS-01.07` |

## 8. Itens que pertencem ao perfil (👤)

| Item | Já existe no perfil | Fontes |
|---|---|---|
| Tipo de relacionamento (avulso, mono, não-mono, cuckolding, múltiplos, swing, TPE, EPE, PPE) | Sim (`ProfileRelationshipTypeKindType`) | `KLBR-C-01.01–04`, `KLBR-C-01.06–10` |
| Stag/Vixen, FLR, disponibilidade 24/7 | Não — sugerir novos valores no fim do enum (fora do escopo desta feature) | `KLBR-C-01.05`, `KLBR-C-01.11`, `KLBR-C-01.12` |
| Locais (privado, público controlado, clubes) | Sim (`ProfileLocationKindType`) | `KLBR-C-02.01–03` |
| Intensidade de dor (leve, intensa) | Sim (`ProfilePainToleranceType`) | `GOC-16.01`, `GOC-16.02`, `KS-16.01`, `KS-16.02` |
| Gênero das pessoas parceiras (você e 1 homem, 1 mulher, pessoa trans…) | Não — decisão do PO: perfil ou fora do produto | `GOC-03.01–04`, `GOC-03.06`, `GOC-03.07`, `KS-03.01`, `KS-03.02`, `KS-03.04`, `KS-03.05` |

## 9. Itens ⚠️ (aprovados pelo PO em 20/12/2026)

A coluna "Proposta" virou regra de redação obrigatória ([PERGUNTAS_FALTANTES.md, seção 1.3](./PERGUNTAS_FALTANTES.md#13-redação-de-segurança-dos-15-itens-com-alerta)). Onde a proposta dizia "pode cair" ou "tende a ⛔", vale a aprovação: o item entra.

| Tema | Itens | Risco | Proposta |
|---|---|---|---|
| Ageplay, DD/lg, fraldas | `item_rp_age_play`, `item_caregiver_little`, `item_diapers` | Leitura como sexualização de menor | Texto obrigatório "entre adultos, sem referência a menores"; sem imagens; se não aprovado, ⛔ |
| Prática em público | `item_public_discreet_play`; `KS-12.07`, `KLBR-C-06.21` | Ato obsceno (CP, art. 233) e envolvimento de terceiros sem consentimento | Só a versão discreta, sem exposição sexual a terceiros. Aprovado: `KS-12.07` e `KLBR-C-06.21` entram em `item_public_discreet_play` com essa redação |
| Raceplay | `item_rp_raceplay` | Injúria racial (Lei 7.716/1989) | Recomendação: ⛔ |
| Controle de rotina e saúde | `item_lifestyle_control` | Dano à saúde (alimentação, sono) | Texto com limite de segurança e aviso RACK |
| Injeções, cinzeiro humano | `item_injections`, `item_human_ashtray` | Ato de saúde / queimadura | Recomendação: só na Completa com aviso, ou ⛔ |
| Scat, vômito | `item_scat`, `item_vomit` | Risco sanitário | Completa com aviso RACK |
| Bissexualidade imposta | `item_forced_bisexuality` | Linguagem de coerção sobre orientação | Reescrever como "explorar com o mesmo gênero por ordem combinada" |
| Armas e fumo | `item_prop_weapons`, `item_smoking` | Arma real; saúde | Texto "só cenográfica"; fumo pode virar opção |
| Atração por amputados | `item_attraction_amputees` | Linguagem capacitista | Redação revisada pelo `redator` |
| Sleep play | `item_sleep_play` | Consentimento no momento | Texto exige acordo prévio explícito e revogável |
