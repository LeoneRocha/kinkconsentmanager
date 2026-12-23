# Análise de duplicidade — perguntas atuais × novas

**Feature:** `RevisaoCompletudeChecklist` · **Data:** 20/12/2026 · **Status:** aprovado pelo PO em 22/12/2026 ("aplicar tudo") e aplicado em `PERGUNTAS_FALTANTES.md` e `MATRIZ_COBERTURA.md`; A1–A5 entram na Etapa 2  
**Base:** [CATALOGO_CONSOLIDADO.md](./CATALOGO_CONSOLIDADO.md) (191 perguntas) · [RASTREABILIDADE_FONTES.md](./RASTREABILIDADE_FONTES.md)

## 1. Como foi feito

1. **Por fonte (script):** procurei item de fonte que aparece em mais de uma pergunta.
2. **Por texto (leitura):** comparei rótulo e tooltip das 191 perguntas, grupo a grupo e entre grupos. Os pares comparados foram novas × atuais e novas × novas.

Classificação:

| Marca | Significado | Ação |
|---|---|---|
| 🔴 | Duplicação: a pergunta nova repete o escopo de outra | Fundir. A nova sai e as fontes dela passam para a que fica |
| 🟡 | Sobreposição parcial: temas próximos, mas respostas diferentes | Manter as duas e ajustar o tooltip para separar o escopo |
| 🟢 | Sobreposição intencional | Nada a fazer |

## 2. Resultado

| | Perguntas |
|---|---|
| 🔴 Fundir (a nova sai) | 5 |
| 🟡 Ajustar texto | 16 (11 em perguntas novas, 5 em tooltips atuais na Etapa 2) |
| 🟢 Intencional | 13 itens de fonte, todos "instrumento/material × prática" |
| Duplicação exata (mesmo tema e mesmo texto) | 0 |

Aplicando as 5 fusões: **140 → 135 novas** (lote 1: 37; lote 2: 103 → 98) e **191 → 186** no total. Nenhum item de fonte se perde: as fontes da pergunta removida passam para a que fica.

## 3. 🔴 Duplicações: fundir

| # | Nova (sai) | Lote | Fica em | Por que é a mesma coisa | Fontes que migram |
|---|---|---|---|---|---|
| D1 | `item_personal_service` (Serviços pessoais: lustrar botas, servir, dirigir) | 2 | `item_domestic_servitude` (atual) | O tooltip atual já diz "atendimento ao(à) parceiro(a)". Lustrar botas e dirigir são exemplos desse serviço | `KLBR-C-06.20`, `KLBR-C-06.37` |
| D2 | `item_harness_body` (Harness / arreios de corpo) | 2 | `item_gear_leather` (atual) | O tooltip atual cita "arreios (harnesses)". O material já é opção em `item_bondage_materials` | `KLBR-C-09.01`, `KLBR-C-09.24`, `KLBR-S-09.01`, `KLBR-S-09.11` |
| D3 | `item_erotic_dance` (Dança erótica) | 2 | `item_stripping` (nova, lote 1) | Striptease é dança erótica. Rótulo da que fica: "Striptease e dança erótica" | `KLBR-C-08.54`, `KLBR-S-08.19` |
| D4 | `item_sleepover_spooning` (Dormir junto / conchinha) | 2 | `item_cuddling_affection` (atual) + opção nova em `item_aftercare_preferences` | Conchinha (*Spooning*) é carinho e abraço. Dormir junto (*Sleepover*) já estava sugerido como opção de aftercare ([MATRIZ, seção 7](../MATRIZ_COBERTURA.md#7-itens-absorvidos-como-opção-)) | `KS-01.05` → cuddling · `KS-01.07` → opção `opt_ac_sleepover` |
| D5 | `item_lectures` (Sermões e correção verbal) | 2 | `item_consensual_discipline` (atual) | O tooltip atual diz "regras, tarefas e **correções**". Sermão é uma forma de correção | `KLBR-C-06.18` |

Texto da opção nova de D4 (`item_aftercare_preferences`, entra no fim, ordem 7):

| id | pt-BR | en-US | es-ES |
|---|---|---|---|
| `opt_ac_sleepover` | Dormir junto / passar a noite | Sleeping over / spending the night | Dormir juntos / pasar la noche |

> A opção nova muda um conjunto de opções que já existe. Ela entra com UID novo e não altera as opções salvas (`R-GOV-SCHEMA`). A Etapa 2 revisa isso junto com as demais opções.

## 4. 🟡 Sobreposições parciais: ajustar o texto

### 4.1 Na pergunta nova (entra no `PERGUNTAS_FALTANTES.md` antes da implementação)

| # | Nova | Encosta em | Ajuste no tooltip (pt-BR; en-US/es-ES seguem o mesmo sentido) |
|---|---|---|---|
| P1 | `item_mutual_masturbation` | `item_manual_stimulation` | Tirar "ou uma toca a outra". Novo: "Cada pessoa se masturba ao mesmo tempo, vendo a outra." |
| P2 | `item_body_slapping` | `item_spanking_manual` (atual: glúteos e coxas) | Tirar nádegas e coxas. Novo: "Tapas com a mão aberta em seios, costas ou barriga. Nádegas e coxas ficam no spanking." |
| P3 | `item_whip` | `item_flogger` (atual: chicote de tiras) | Separar pela dureza. Novo: "Chicote rígido de cauda única, de nove caudas ou cauda de dragão, mais intenso que o flogger. Exige prática para acertar só onde é seguro." |
| P4 | `item_breast_torture` | `item_nipple_clamps` (atual) e `item_body_slapping` | Tirar "pinças" e "impacto". Novo: "Apertos e amarrações nos seios. Grampos de mamilo e tapas têm pergunta própria." |
| P5 | `item_pinching_clothespins` | `item_nipple_clamps` (atual) | Acrescentar: "Fora dos mamilos; grampos de mamilo têm pergunta própria." |
| P6 | `item_gagging` | `item_deep_throat` | Separar pelo objetivo. Novo: "Provocar o reflexo de engasgo de propósito, com dedos, objeto ou durante o oral." O `item_deep_throat` continua sendo o ato sexual |
| P7 | `item_shoes_boots_gloves` | `item_gear_lingerie_stockings` (atual: "Lingerie, meias e saltos") | Tirar "saltos" do rótulo. Novo rótulo: "Sapatos, botas e luvas" |
| P8 | `item_feminization` | `item_gear_cross_dressing` (atual) | Separar papel de roupa. Novo: "Ser tratado(a) no feminino na cena: nome, maquiagem, postura. Vestir a roupa sozinho fica no cross-dressing." |
| P9 | `item_tantric` | `item_sensory_massage` (atual) | A fonte (`KS-05.04`, categoria *Penetration*) é estímulo genital. Novo rótulo: "Massagem tântrica genital (yoni / lingam)" |
| P10 | `item_slave_training` | `item_ds_dynamic` (atual, 24/7) e `item_protocols_rules` | Manter: Mestre/escravo (M/s) é identidade própria nas três fontes. Novo: "Dinâmica Mestre(a)/escravo(a) entre adultos, com treino de obediência. Regras do dia a dia ficam em protocolos." |
| P11 | `item_hoods_masks` | `item_sensory_deprivation` (atual) | Acrescentar: "Pelo visual e pela sensação da peça. Isolar os sentidos fica em privação sensorial." |

### 4.2 Em tooltip atual (Etapa 2, sem mudar o `id`)

| # | Atual | Encosta em (nova) | Ajuste |
|---|---|---|---|
| A1 | `item_cuddling_affection` ("...acolhimento, **beijos** e proximidade...") | `item_kissing`, `item_body_kissing_licking` | Tirar "beijos" e incluir "conchinha" (D4) |
| A2 | `item_body_worship` ("...partes do corpo (como **pés**...)") | `item_foot_fetish`, `item_hands_fetish` | Trocar o exemplo para "genitais, nádegas ou torso", que são as fontes dela (`GOC-14.01–02`) |
| A3 | `item_gear_toys_vibrators` ("...**plugs anais**...") | `item_anal_play_toys` | Tirar "plugs anais" do exemplo |
| A4 | `item_domestic_servitude` | D1 | Incluir os exemplos "lustrar botas, servir bebidas, dirigir" |
| A5 | `item_consensual_discipline` | D5 | Incluir "sermão" entre as correções |

O tooltip de `item_gear_leather` (D2) já cita arreios e não muda.

### 4.3 Vizinhas que ficam como estão

Foram comparadas e respondem a coisas diferentes:
- `item_crawling` × `item_pet_play`: andar de quatro por protocolo, sem papel de animal.
- `item_mental_bondage` × `item_rp_living_doll` × `item_human_furniture`: ficar parado por ordem, ser boneca ou ser objeto de uso.
- `item_rp_kidnapping` × `item_cnc_roleplay`: um é o cenário, o outro é o acordo de não-consentimento.
- `item_water_play` × `item_breathplay_choking`: o risco e o equipamento são outros (afogamento).
- `item_masturbation_instructions` × `item_dirty_talk`: ordens sobre como se masturbar, não conversa erótica.
- `item_symbolic_accessory` × `item_collar_leash`: sinal discreto no dia a dia, não coleira com guia na cena.
- `item_protocols_rules` × `item_consensual_discipline`: regra de conduta × punição.
- `item_forced_orgasm` × `item_orgasm_control`: excesso × negação.
- `item_stretching` × `item_fisting`, `item_knife_play` × `item_blood_cutting` (sem corte × com corte), `item_permanent_marks` × `item_blood_cutting` (permanente × temporário).

## 5. 🟢 Sobreposição intencional (nada a fazer)

São 13 itens de fonte em duas perguntas: na **preferência de instrumento ou material** (múltipla escolha do grupo `grp_preferred_materials_tools`) e na **prática** (escala). As perguntas atuais já seguem esse padrão, como `item_impact_tools` × `item_paddle`/`item_cane`/`item_flogger`/`item_crop`.

`KS-16.12`, `KLBR-C-10.02`, `KLBR-C-10.03`, `KLBR-C-10.05–10`, `KLBR-S-10.02–03` (instrumentos de impacto); `KLBR-C-09.01`, `KLBR-S-09.01` (couro: material × harness, que cai com D2).

## 6. Duplicações entre perguntas atuais (fora do escopo)

Ficam registradas para a Etapa 2 e não mudam nesta feature:
- `item_edging` × `item_orgasm_control`
- `item_blindfold` × `item_sensory_deprivation`

## 7. Se o PO aprovar

1. `PERGUNTAS_FALTANTES.md`: tirar D1–D5, ajustar P1–P11 nas 3 culturas e acrescentar `opt_ac_sleepover`.
2. `MATRIZ_COBERTURA.md`: mover as fontes de D1–D5 e atualizar as contagens (135 novas, 98 no lote 2, 186 no total).
3. Gerar de novo `CATALOGO_CONSOLIDADO.md` e `RASTREABILIDADE_FONTES.md`. A conferência tem que continuar com **0 itens sem destino**.
4. Registrar A1–A5 na Etapa 2 (`RC-W2`) e atualizar as contagens no levantamento, no plano e no progresso.
