# Termo original em inglês nas perguntas de escala

> **Situação em 25/12/2026:** implementado, validado e revisado. Falta só o commit manual do PO.

## Progresso

| Bloco | Agente | Situação |
|---|---|---|
| 1. Títulos, teste e documentação | `implementador` | ✅ Concluído |
| 2. Avaliação dos títulos longos | `ux` | ✅ Aprovado, sem bloqueantes |
| 3. Validação oficial | `auxiliar` | ✅ Concluído, repetido após os ajustes (270 suítes, 2610 testes, build sem avisos) |
| 4. Revisão dos 166 títulos | `revisor` | ✅ Aprovado, sem bloqueantes |
| 5. Conferência em tela e PDF | `qa` | ✅ Aprovado; PNG e XLSX não conferidos |
| 6. Commit manual | PO | ⬜ Pendente |

## 1. Pedido e motivo

Toda pergunta de escala (tipo `3`, `ScaleMatrix`) deve mostrar, entre parênteses, o termo original em inglês da prática. Assim fica fácil revisar a tradução e entender o contexto pelo nome usado em inglês.

São **166 perguntas**, somando os catálogos Mínimo (`checklist-v1.json`) e Completo (`checklist-v1-complete.json`). A mudança vale para `pt-BR` e `es-ES`; o `en-US` não muda, salvo os dois títulos citados na revisão posterior (seção 5).

## 2. Decisões do PO

- O termo em inglês aparece em todas as perguntas de escala.
- `item_cum_play` ("Jogos com sêmen") é **Cum play**: sêmen dentro ou sobre o corpo, sem relação com gravidez.
- `item_rp_breeding` é **Breeding**: era "Fantasia de engravidar" e passou a "Gozar dentro" na revisão posterior (seção 5). As duas perguntas não se confundem.

## 3. Regra dos títulos

Regra aplicada, com a decisão D1 do PO:

1. Formato: `<título traduzido> (<termo em inglês>)`. O termo vem do título em `en-US`, sem os parênteses dele.
2. Um único parêntese por título. O que já estava entre parênteses entra no texto: "Chuva dourada / urina (Watersports)". A marca de gênero, como em "cuidador(a)", não conta.
3. Siglas ficam junto do termo: "Instruções de masturbação (Masturbation instructions, JOI)".
4. Avisos de segurança e consentimento nunca saem do título: "Fraldas entre adultos (Diapers)", "Facas e garras sem corte (Knife and claw play)".
5. Só fica sem parênteses o título igual ou quase igual ao inglês: "Pet play". Título que mistura os dois idiomas é invertido: "Chicote de tiras (Flogger)" (decisão D1).
6. `pt-BR` e `es-ES` seguem o mesmo critério.

**Fora do escopo:** traduções, textos de ajuda, `id`, schemas, perguntas de outros tipos e `en-US`. Tradução suspeita é relatada ao PO, não corrigida.

## 4. O que já existe no disco

| Arquivo | Estado |
|---|---|
| `frontend/src/assets/i18n/questions/pt-BR.json` | 154 títulos alterados, 12 mantidos |
| `frontend/src/assets/i18n/questions/es-ES.json` | 154 títulos alterados, 12 mantidos |
| `frontend/src/app/core/models/__tests__/scale-question-english-term.spec.ts` | Teste novo, 6 de 6 aprovados |

Conferido após a parada, comparando com o commit `30ceec79`: só o campo `label` mudou, só em perguntas de escala, e as chaves dos JSON são as mesmas.

**Ainda não foi feito:** ver a tabela de progresso no início.

Há mais dois arquivos modificados no repositório que **não são desta demanda** (só trocam para "ligado por padrão" o texto sobre o cache de login): `IAuthIdentityCacheService.cs` e `GUIA_VARIAVEIS_APP_SERVICE.md`.

## 5. Decisões do PO sobre as pendências

**Respostas em 25/12/2026:** D1 = inverter os 15 títulos mistos e manter os 10 iguais ao inglês; D2 = "Foot fetish"; D3 = "Roupas de outro gênero" / "Ropa de otro género". D4 = títulos e layout mantidos, porque o `qa` não encontrou corte nem quebra ruim no celular, no desktop e no PDF.

Títulos definidos para D1 a D3 (texto proposto pela sessão, sujeito à revisão do PO):

| Id | `pt-BR` | `es-ES` |
|---|---|---|
| `item_teasing_anticipation` | Provocação e expectativa (Teasing & anticipation) | Provocación y expectativa (Teasing & anticipation) |
| `item_edging` | Controle pré-clímax (Edging) | Control preclímax (Edging) |
| `item_dirty_talk` | Conversa erótica (Dirty talk) | Charla erótica (Dirty talk) |
| `item_paddle` | Palmatória (Paddle) | Paleta (Paddle) |
| `item_flogger` | Chicote de tiras (Flogger) | Látigo de tiras (Flogger) |
| `item_cane` | Vara (Cane) | Vara (Cane) |
| `item_play_piercing` | Perfuração com agulhas (Play piercing) | Perforación con agujas (Play piercing) |
| `item_gear_cross_dressing` | Roupas de outro gênero (Cross-dressing) | Ropa de otro género (Cross-dressing) |
| `item_stripping` | Striptease e dança erótica (Striptease and erotic dance) | Striptease y baile erótico (Striptease and erotic dance) |
| `item_fisting` | Penetração com a mão inteira, vaginal ou anal (Fisting) | Penetración con la mano entera, vaginal o anal (Fisting) |
| `item_rp_age_play` | Regressão de idade entre adultos (Ageplay) | Regresión de edad entre adultos (Ageplay) |
| `item_scat` | Fezes (Scat) | Heces (Scat) |
| `item_cuckold_scenes` | Parceiro(a) com outra pessoa (Cuckold / cuckquean) | Tu pareja con otra persona (Cuckold / cuckquean) |
| `item_glory_hole_anonymity` | Alguém que você não vê (Glory hole) | Alguien a quien no ves (Glory hole) |
| `item_fire_play` | Fogo e queimaduras (Fire play) | Fuego y quemaduras (Fire play) |
| `item_foot_fetish` | Pés, podolatria (Foot fetish) | Pies, podolatría (Foot fetish) |

Por consistência, o termo passa a começar com maiúscula em `item_nipple_clamps`, `item_face_sitting` e `item_rimming`.

**Ajustes após `ux` e `revisor`, aprovados pelo PO em 25/12/2026** (já refletidos na tabela acima e na seção 8): `item_glory_hole_anonymity`, `item_play_piercing`, `item_cuckold_scenes`, `item_rp_age_play`, `item_cnc_roleplay`, `item_blood_cutting` e `item_rp_medical` nos dois idiomas; `item_edging`, `item_body_slapping` e `item_genital_slapping` só em `es-ES`.

**Revisão posterior, a pedido do PO em 25/12/2026:** o termo entre parênteses passa a ser sempre idêntico ao título em `en-US`, sem exceções; `item_rp_breeding` passa a "Gozar dentro (Breeding)"; em `en-US`, `item_rp_breeding` vira "Breeding" e `item_foot_fetish` vira "Foot fetish". Prevalece a tabela da seção 8.

### Texto original das pendências

**D1. O que fazer com os 25 títulos que não têm o termo em inglês dentro dos parênteses?** A regra 5 os manteve porque o inglês já aparece no título.

- 10 são iguais ou quase iguais ao inglês, e repetir daria "Pet play (Pet play)": `item_pet_play`, `item_fear_play`, `item_strap_on_pegging`, `item_rp_free_use`, `item_rp_raceplay`, `item_gangbang`, `item_bukkake`, `item_sleep_play`, `item_enemas`, `item_zentai`. Recomendação: manter.
- 15 misturam inglês e tradução: `item_teasing_anticipation`, `item_edging`, `item_dirty_talk`, `item_paddle`, `item_flogger`, `item_cane`, `item_play_piercing`, `item_gear_cross_dressing`, `item_stripping`, `item_fisting`, `item_rp_age_play`, `item_scat`, `item_cuckold_scenes`, `item_glory_hole_anonymity`, `item_fire_play`. Recomendação: manter ou, se o PO quiser o padrão literal, inverter: "Chicote de tiras (Flogger)", "Vara (Cane)".

**D2. `item_foot_fetish`:** a regra gerou "Pés, podolatria (Feet)", mas o nome da prática é **Foot fetish**. Recomendação: "Pés, podolatria (Foot fetish)" e "Pies, podolatría (Foot fetish)", com exceção no teste.

**D3. `item_gear_cross_dressing`:** `pt-BR` diz "troca de roupa" e `es-ES` diz "travestismo", que não têm o mesmo sentido. Recomendação: o PO escolher uma leitura única.

**D4. Títulos longos:** o maior tem 85 caracteres (`item_arm_restraints`, em `pt-BR`). Se quebrar mal no celular ou no PDF, decidir entre encurtar o termo ou ajustar o layout.

**Ideia separada, não aprovada:** criar uma pergunta própria para ejaculação dentro do corpo, já que a ajuda atual de `item_cum_play` cobre só corpo, rosto e boca. Mudar essa ajuda alteraria o sentido de respostas já dadas. Não implementar sem aprovação.

## 6. Passos para concluir

1. **PO:** revisar a tabela da seção 8 e responder D1 a D3.
2. **`implementador`:** partir do que já está no disco, sem refazer. Aplicar as respostas, ajustar o teste e as exceções, registrar a regra na documentação e a entrega no `docs/CHANGELOG.md`.
3. **`auxiliar` e `revisor`, em paralelo:** o primeiro roda os comandos da seção 7; o segundo confere os 166 títulos um a um nos dois idiomas.
4. **`qa`:** conferir os títulos mais longos no celular, no desktop e no PDF: `item_arm_restraints`, `item_caregiver_little`, `item_rp_paid_lent`, `item_frames_spreaders`, `item_consensual_discipline`, `item_mirrors_bells`.
5. **PO:** commit manual. Nenhum agente faz stage ou commit sem pedido.

## 7. Validação e critérios de aceite

Em `frontend/`:

```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run build:prod
```

- [x] As 166 perguntas mostram o termo em inglês em `pt-BR` e `es-ES`, conforme a decisão D1.
- [x] Nenhum título tem mais de um parêntese, fora a marca de gênero.
- [x] Nenhum aviso de segurança ou consentimento se perdeu.
- [x] `en-US`, textos de ajuda, `id` e schemas continuam iguais.
- [x] Comandos acima sem erro e teste novo aprovado.
- [x] Títulos longos legíveis no celular, no desktop e no PDF.
- [x] `docs/CHANGELOG.md` e a regra registrados.

### Mensagem para abrir a conversa nova

```text
@CLAUDE.md siga @docs/Features/peding/TermoInglesPerguntasEscala/PLANO_IMPLEMENTACAO.md
Os títulos já estão gravados no disco: não refaça, continue da seção 6.
Minhas respostas: D1 = ... | D2 = ... | D3 = ...
```

## 8. Lista completa para revisão

Títulos como estão no disco. **Cat.:** `M` = Mínimo, `C` = Completo. **Alterado/Mantido** é em relação ao commit `30ceec79`.

| Id | Cat. | Inglês (`en-US`) | `pt-BR` | `es-ES` | Situação |
|---|---|---|---|---|---|
| `item_cuddling_affection` | MC | Cuddling & physical affection | Carinho, abraços e afeto físico (Cuddling & physical affection) | Cariño, abrazos y afecto físico (Cuddling & physical affection) | Alterado |
| `item_oral_stimulation` | MC | Oral stimulation | Estimulação oral (Oral stimulation) | Estimulación oral (Oral stimulation) | Alterado |
| `item_sensory_massage` | MC | Sensory massage | Massagem sensorial (Sensory massage) | Masaje sensorial (Sensory massage) | Alterado |
| `item_teasing_anticipation` | MC | Teasing & anticipation | Provocação e expectativa (Teasing & anticipation) | Provocación y expectativa (Teasing & anticipation) | Alterado |
| `item_edging` | MC | Edging (Orgasm delay) | Controle pré-clímax (Edging) | Control preclímax (Edging) | Alterado |
| `item_pace_control` | MC | Pace & intensity control | Controle de ritmo e intensidade (Pace & intensity control) | Control de ritmo e intensidad (Pace & intensity control) | Alterado |
| `item_dirty_talk` | MC | Dirty talk / Erotic communication | Conversa erótica (Dirty talk / Erotic communication) | Charla erótica (Dirty talk / Erotic communication) | Alterado |
| `item_cuffs_light` | MC | Cuffs & light restraint | Algemas e contenção leve (Cuffs & light restraint) | Esposas y contención suave (Cuffs & light restraint) | Alterado |
| `item_rope_shibari` | MC | Rope bondage (Shibari / Kinbaku) | Bondage com cordas, Shibari / Kinbaku (Rope bondage) | Bondage con cuerdas, Shibari / Kinbaku (Rope bondage) | Alterado |
| `item_blindfold` | MC | Blindfold | Venda nos olhos (Blindfold) | Antifaz o venda en los ojos (Blindfold) | Alterado |
| `item_gag` | MC | Gag | Mordaça (Gag) | Mordaza (Gag) | Mantido |
| `item_collar_leash` | MC | Collar & leash | Coleira e guia (Collar & leash) | Collar y correa (Collar & leash) | Alterado |
| `item_suspension_bondage` | MC | Suspension bondage | Suspensão, bondage suspenso (Suspension bondage) | Suspensión, bondage suspendido (Suspension bondage) | Alterado |
| `item_sensory_deprivation` | MC | Sensory deprivation | Privação sensorial (Sensory deprivation) | Privación sensorial (Sensory deprivation) | Alterado |
| `item_cage_confinement` | MC | Cage or confinement | Gaiola ou confinamento (Cage or confinement) | Jaula o confinamiento (Cage or confinement) | Alterado |
| `item_spanking_manual` | MC | Manual spanking (Open hand) | Spanking manual, com as mãos (Manual spanking) | Spanking manual, con las manos (Manual spanking) | Alterado |
| `item_paddle` | MC | Paddle | Palmatória (Paddle) | Paleta (Paddle) | Alterado |
| `item_flogger` | MC | Flogger | Chicote de tiras (Flogger) | Látigo de tiras (Flogger) | Alterado |
| `item_cane` | MC | Cane | Vara (Cane) | Vara (Cane) | Alterado |
| `item_crop` | MC | Riding crop | Chibata curta (Riding crop) | Fusta corta (Riding crop) | Alterado |
| `item_face_slapping` | MC | Face slapping | Tapa no rosto (Face slapping) | Bofetada en el rostro (Face slapping) | Alterado |
| `item_hot_wax` | MC | Hot wax | Cera quente (Hot wax) | Cera caliente (Hot wax) | Alterado |
| `item_ice_play` | MC | Ice & temperature play | Gelo e contraste térmico (Ice & temperature play) | Hielo y contraste térmico (Ice & temperature play) | Alterado |
| `item_nipple_clamps` | MC | Nipple clamps | Grampos de mamilo (Nipple clamps) | Pinzas para pezones (Nipple clamps) | Alterado |
| `item_scratching` | MC | Scratching | Arranhões (Scratching) | Arañazos (Scratching) | Alterado |
| `item_biting` | MC | Biting | Mordidas (Biting) | Mordiscos (Biting) | Alterado |
| `item_electro_stimulation` | MC | Electro-stimulation (E-stim) | Eletroestimulação (Electro-stimulation, E-stim) | Electroestimulación (Electro-stimulation, E-stim) | Alterado |
| `item_play_piercing` | MC | Needles / Play piercing | Perfuração com agulhas (Needles / Play piercing) | Perforación con agujas (Needles / Play piercing) | Alterado |
| `item_ds_dynamic` | MC | D/s dynamic (Scene or 24/7) | Dinâmica D/s, cena ou 24/7 (D/s dynamic) | Dinámica D/s, escena o 24/7 (D/s dynamic) | Alterado |
| `item_domestic_servitude` | MC | Domestic servitude | Serviço doméstico (Domestic servitude) | Servicio doméstico (Domestic servitude) | Alterado |
| `item_pet_play` | MC | Pet play | Pet play | Pet play | Mantido |
| `item_consensual_discipline` | MC | Consensual discipline & punishment | Disciplina e punição consensual (Consensual discipline & punishment) | Disciplina y castigo consensual (Consensual discipline & punishment) | Alterado |
| `item_orgasm_control` | MC | Orgasm control & denial | Controle e negação de orgasmo (Orgasm control & denial) | Control y negación del orgasmo (Orgasm control & denial) | Alterado |
| `item_verbal_humiliation` | MC | Consensual verbal humiliation | Humilhação verbal consensual (Consensual verbal humiliation) | Humillación verbal consensual (Consensual verbal humiliation) | Alterado |
| `item_body_worship` | MC | Body worship | Adoração corporal (Body worship) | Adoración corporal (Body worship) | Alterado |
| `item_gear_leather` | MC | Leather gear | Couro (Leather gear) | Cuero (Leather gear) | Alterado |
| `item_gear_latex` | MC | Latex & rubber | Látex e borracha (Latex & rubber) | Látex y goma (Latex & rubber) | Alterado |
| `item_gear_lingerie_stockings` | MC | Lingerie, stockings & heels | Lingerie, meias e saltos (Lingerie, stockings & heels) | Lencería, medias y tacones (Lingerie, stockings & heels) | Alterado |
| `item_gear_uniforms_costumes` | MC | Uniforms & costumes | Uniformes e fantasias (Uniforms & costumes) | Uniformes y disfraces (Uniforms & costumes) | Alterado |
| `item_gear_cross_dressing` | MC | Cross-dressing | Roupas de outro gênero (Cross-dressing) | Ropa de otro género (Cross-dressing) | Alterado |
| `item_gear_toys_vibrators` | MC | Toys & vibrators | Brinquedos e vibradores (Toys & vibrators) | Juguetes y vibradores (Toys & vibrators) | Alterado |
| `item_breathplay_choking` | MC | Breathplay / Choking | Controle de respiração (Breathplay / Choking) | Control de respiración (Breathplay / Choking) | Mantido |
| `item_fear_play` | MC | Fear play | Fear play | Fear play | Mantido |
| `item_cnc_roleplay` | MC | Consensual Non-Con (CNC) | Não consentimento consensual (Consensual Non-Con, CNC) | No consentimiento consensual (Consensual Non-Con, CNC) | Alterado |
| `item_blood_cutting` | MC | Bloodplay & cutting | Sangue e cortes (Bloodplay & cutting) | Sangre y cortes (Bloodplay & cutting) | Alterado |
| `item_kissing` | C | Kissing on the mouth | Beijo na boca (Kissing on the mouth) | Besos en la boca (Kissing on the mouth) | Alterado |
| `item_body_kissing_licking` | C | Kissing and licking the body | Beijos e lambidas pelo corpo (Kissing and licking the body) | Besos y lamidas por el cuerpo (Kissing and licking the body) | Alterado |
| `item_stripping` | C | Striptease and erotic dance | Striptease e dança erótica (Striptease and erotic dance) | Striptease y baile erótico (Striptease and erotic dance) | Alterado |
| `item_mutual_masturbation` | C | Mutual masturbation | Masturbação mútua (Mutual masturbation) | Masturbación mutua (Mutual masturbation) | Alterado |
| `item_clothed_sex` | C | Clothed sex | Sexo de roupa (Clothed sex) | Sexo con ropa (Clothed sex) | Alterado |
| `item_practical_sex_ed` | C | Hands-on sex education | Ensinar e aprender na prática (Hands-on sex education) | Enseñar y aprender en la práctica (Hands-on sex education) | Alterado |
| `item_tantric` | C | Tantric genital massage (yoni / lingam) | Massagem tântrica genital, yoni / lingam (Tantric genital massage) | Masaje tántrico genital, yoni / lingam (Tantric genital massage) | Alterado |
| `item_manual_stimulation` | C | Hand and finger stimulation | Estímulo com as mãos e dedos (Hand and finger stimulation) | Estimulación con manos y dedos (Hand and finger stimulation) | Alterado |
| `item_vaginal_sex` | C | Vaginal penetration | Penetração vaginal (Vaginal penetration) | Penetración vaginal (Vaginal penetration) | Alterado |
| `item_anal_sex` | C | Anal penetration | Penetração anal (Anal penetration) | Penetración anal (Anal penetration) | Alterado |
| `item_strap_on_pegging` | C | Strap-on / pegging | Strap-on / pegging | Strap-on / pegging | Mantido |
| `item_anal_play_toys` | C | Anal play and toys | Brinquedos e estímulo anal (Anal play and toys) | Juego anal y juguetes (Anal play and toys) | Alterado |
| `item_deep_throat` | C | Deep throat | Garganta profunda (Deep throat) | Garganta profunda (Deep throat) | Alterado |
| `item_face_sitting` | C | Face-sitting | Sentar no rosto (Face-sitting) | Sentarse en la cara (Face-sitting) | Alterado |
| `item_rimming` | C | Rimming | Beijo grego (Rimming) | Beso negro (Rimming) | Alterado |
| `item_breast_sex` | C | Breast sex | Sexo entre os seios (Breast sex) | Sexo entre los pechos (Breast sex) | Alterado |
| `item_double_penetration` | C | Double penetration | Dupla penetração (Double penetration) | Doble penetración (Double penetration) | Alterado |
| `item_fisting` | C | Fisting (vaginal or anal) | Penetração com a mão inteira, vaginal ou anal (Fisting) | Penetración con la mano entera, vaginal o anal (Fisting) | Alterado |
| `item_object_insertion` | C | Object insertion | Inserção de objetos (Object insertion) | Inserción de objetos (Object insertion) | Alterado |
| `item_sex_machines` | C | Sex machines | Máquinas sexuais (Sex machines) | Máquinas sexuales (Sex machines) | Alterado |
| `item_special_positions` | C | Special positions | Posições especiais (Special positions) | Posiciones especiales (Special positions) | Alterado |
| `item_masturbation_instructions` | C | Masturbation instructions (JOI) | Instruções de masturbação (Masturbation instructions, JOI) | Instrucciones de masturbación (Masturbation instructions, JOI) | Alterado |
| `item_full_body_bondage` | C | Full-body bondage | Bondage do corpo inteiro (Full-body bondage) | Bondage de cuerpo entero (Full-body bondage) | Alterado |
| `item_chastity` | C | Chastity | Castidade (Chastity) | Castidad (Chastity) | Alterado |
| `item_mummification_encasement` | C | Mummification / encasement | Mumificação / envolvimento total (Mummification / encasement) | Momificación / envoltura total (Mummification / encasement) | Alterado |
| `item_stress_positions` | C | Stress positions | Posições desconfortáveis (Stress positions) | Posiciones incómodas (Stress positions) | Alterado |
| `item_mental_bondage` | C | Mental bondage | Bondage mental (Mental bondage) | Bondage mental (Mental bondage) | Alterado |
| `item_frames_spreaders` | C | Crosses, stocks and spreader bars | Cruz, tronco e barras afastadoras (Crosses, stocks and spreader bars) | Cruz, cepo y barras separadoras (Crosses, stocks and spreader bars) | Alterado |
| `item_arm_restraints` | C | Mitts, armbinders and straitjackets | Luvas de restrição, armbinder e camisa de força (Mitts, armbinders and straitjackets) | Manoplas, armbinder y camisa de fuerza (Mitts, armbinders and straitjackets) | Alterado |
| `item_hoods_masks` | C | Hoods and masks | Capuzes e máscaras (Hoods and masks) | Capuchas y máscaras (Hoods and masks) | Alterado |
| `item_nose_hooks` | C | Nose hooks and leads | Ganchos e guias de nariz (Nose hooks and leads) | Ganchos y correas de nariz (Nose hooks and leads) | Alterado |
| `item_rp_authority` | C | Authority figure | Figura de autoridade (Authority figure) | Figura de autoridad (Authority figure) | Alterado |
| `item_rp_medical` | C | Medical scene | Cena médica (Medical scene) | Escena médica (Medical scene) | Alterado |
| `item_rp_interrogation_prison` | C | Interrogation and prison | Interrogatório e prisão (Interrogation and prison) | Interrogatorio y prisión (Interrogation and prison) | Alterado |
| `item_rp_kidnapping` | C | Staged kidnapping | Sequestro encenado (Staged kidnapping) | Secuestro escenificado (Staged kidnapping) | Alterado |
| `item_rp_blackmail` | C | Staged blackmail | Chantagem encenada (Staged blackmail) | Chantaje escenificado (Staged blackmail) | Alterado |
| `item_rp_damsel` | C | Damsel in distress / rescue | Donzela em perigo / resgate (Damsel in distress / rescue) | Damisela en apuros / rescate (Damsel in distress / rescue) | Alterado |
| `item_rp_auction` | C | Staged auction | Leilão encenado (Staged auction) | Subasta escenificada (Staged auction) | Alterado |
| `item_rp_paid_lent` | C | Prostitution / being lent out (roleplay) | Prostituição / ser cedido(a), encenado (Prostitution / being lent out) | Prostitución / que te cedan, escenificado (Prostitution / being lent out) | Alterado |
| `item_rp_ritual` | C | Initiation / ritual | Iniciação / ritual (Initiation / ritual) | Iniciación / ritual (Initiation / ritual) | Alterado |
| `item_rp_living_doll` | C | Living doll | Boneca viva (Living doll) | Muñeca viviente (Living doll) | Alterado |
| `item_rp_breeding` | C | Breeding | Gozar dentro (Breeding) | Eyacular dentro (Breeding) | Alterado |
| `item_rp_free_use` | C | Free use | Free use | Free use | Mantido |
| `item_rp_age_play` | C | Ageplay / regression between adults | Regressão de idade entre adultos (Ageplay / regression between adults) | Regresión de edad entre adultos (Ageplay / regression between adults) | Alterado |
| `item_rp_raceplay` | C | Raceplay | Raceplay | Raceplay | Mantido |
| `item_begging` | C | Begging | Implorar (Begging) | Suplicar (Begging) | Alterado |
| `item_protocols_rules` | C | Protocols and rules | Protocolos e regras (Protocols and rules) | Protocolos y reglas (Protocols and rules) | Alterado |
| `item_forced_orgasm` | C | Forced orgasms | Orgasmos forçados (Forced orgasms) | Orgasmos forzados (Forced orgasms) | Alterado |
| `item_clothing_control` | C | Clothing and nudity control | Controle de roupas e nudez (Clothing and nudity control) | Control de ropa y desnudez (Clothing and nudity control) | Alterado |
| `item_brat_resistance` | C | Resistance / bratting | Resistência / brat (Resistance / bratting) | Resistencia / brat (Resistance / bratting) | Alterado |
| `item_symbolic_accessory` | C | Symbolic ownership accessory | Acessório simbólico de posse (Symbolic ownership accessory) | Accesorio simbólico de pertenencia (Symbolic ownership accessory) | Alterado |
| `item_lifestyle_control` | C | Lifestyle control | Controle de rotina (Lifestyle control) | Control de la rutina (Lifestyle control) | Alterado |
| `item_crawling` | C | Crawling | Rastejar / andar de quatro (Crawling) | Gatear (Crawling) | Alterado |
| `item_human_furniture` | C | Human furniture or art | Móvel ou objeto de arte humano (Human furniture or art) | Mueble u obra de arte humana (Human furniture or art) | Alterado |
| `item_journaling` | C | Submission journal | Diário de submissão (Submission journal) | Diario de sumisión (Submission journal) | Alterado |
| `item_hypnosis` | C | Erotic hypnosis | Hipnose erótica (Erotic hypnosis) | Hipnosis erótica (Erotic hypnosis) | Alterado |
| `item_competition` | C | Submissive competitions | Competições entre submissos(as) (Submissive competitions) | Competiciones entre personas sumisas (Submissive competitions) | Alterado |
| `item_slave_training` | C | Master/slave (M/s) | Mestre(a) e escravo(a) (Master/slave, M/s) | Amo o ama y esclavo o esclava (Master/slave, M/s) | Alterado |
| `item_public_discreet_play` | C | Discreet public play | Jogo discreto em público (Discreet public play) | Juego discreto en público (Discreet public play) | Alterado |
| `item_forced_bisexuality` | C | Agreed bisexual play | Bissexualidade combinada (Agreed bisexual play) | Bisexualidad acordada (Agreed bisexual play) | Alterado |
| `item_caregiver_little` | C | Caregiver/little dynamic (DD/lg) | Dinâmica cuidador(a)/little (Caregiver/little dynamic, DD/lg) | Dinámica de cuidador o cuidadora y little (Caregiver/little dynamic, DD/lg) | Alterado |
| `item_cum_play` | C | Cum play | Jogos com sêmen (Cum play) | Juegos con semen (Cum play) | Alterado |
| `item_spit_saliva` | C | Spit / saliva | Saliva / cuspir (Spit / saliva) | Saliva / escupir (Spit / saliva) | Alterado |
| `item_sweat_scent` | C | Sweat and scent | Suor e cheiros (Sweat and scent) | Sudor y olores (Sweat and scent) | Alterado |
| `item_vaginal_fluids` | C | Vaginal fluids / squirting | Fluidos vaginais / squirt (Vaginal fluids / squirting) | Fluidos vaginales / squirt (Vaginal fluids / squirting) | Alterado |
| `item_watersports` | C | Watersports (urine) | Chuva dourada / urina (Watersports) | Lluvia dorada / orina (Watersports) | Alterado |
| `item_lactation` | C | Lactation | Lactação (Lactation) | Lactancia (Lactation) | Alterado |
| `item_menstruation` | C | Menstruation | Menstruação (Menstruation) | Menstruación (Menstruation) | Alterado |
| `item_scat` | C | Scat (feces) | Fezes (Scat) | Heces (Scat) | Alterado |
| `item_vomit` | C | Vomit | Vômito (Vomit) | Vómito (Vomit) | Alterado |
| `item_threesome` | C | Threesome | Trio ou ménage (Threesome) | Trío (Threesome) | Alterado |
| `item_exhibitionism` | C | Exhibitionism | Exibicionismo (Exhibitionism) | Exhibicionismo (Exhibitionism) | Alterado |
| `item_voyeurism` | C | Voyeurism | Voyeurismo (Voyeurism) | Voyeurismo (Voyeurism) | Alterado |
| `item_cuckold_scenes` | C | Cuckold / cuckquean scenes | Parceiro(a) com outra pessoa (Cuckold / cuckquean scenes) | Tu pareja con otra persona (Cuckold / cuckquean scenes) | Alterado |
| `item_orgy` | C | Orgy / group sex | Orgia / sexo em grupo (Orgy / group sex) | Orgía / sexo en grupo (Orgy / group sex) | Alterado |
| `item_gangbang` | C | Gang bang | Gang bang | Gang bang | Mantido |
| `item_glory_hole_anonymity` | C | Glory hole / unseen partner | Alguém que você não vê (Glory hole / unseen partner) | Alguien a quien no ves (Glory hole / unseen partner) | Alterado |
| `item_bukkake` | C | Bukkake | Bukkake | Bukkake | Mantido |
| `item_whip` | C | Whip | Chicote (Whip) | Látigo (Whip) | Alterado |
| `item_body_slapping` | C | Body slapping | Tapas no corpo (Body slapping) | Palmadas en el cuerpo (Body slapping) | Alterado |
| `item_genital_slapping` | C | Genital slapping | Tapas na genitália (Genital slapping) | Palmadas en los genitales (Genital slapping) | Alterado |
| `item_punching_beating` | C | Punching and beatings | Socos e surras (Punching and beatings) | Puñetazos y palizas (Punching and beatings) | Alterado |
| `item_bastinado` | C | Foot whipping | Bastinado (Foot whipping) | Bastinado (Foot whipping) | Alterado |
| `item_trampling` | C | Trampling | Pisoteio (Trampling) | Pisoteo (Trampling) | Alterado |
| `item_wrestling` | C | Consensual wrestling | Luta livre consensual (Consensual wrestling) | Lucha consensuada (Consensual wrestling) | Alterado |
| `item_fire_play` | C | Fire play / burns | Fogo e queimaduras (Fire play / burns) | Fuego y quemaduras (Fire play / burns) | Alterado |
| `item_sounding` | C | Urethral sounding | Sondagem uretral (Urethral sounding) | Sondaje uretral (Urethral sounding) | Alterado |
| `item_water_play` | C | Water play | Jogo com água (Water play) | Juego con agua (Water play) | Alterado |
| `item_permanent_marks` | C | Permanent marks | Marcas permanentes (Permanent marks) | Marcas permanentes (Permanent marks) | Alterado |
| `item_crying_catharsis` | C | Crying and catharsis | Choro e catarse (Crying and catharsis) | Llanto y catarsis (Crying and catharsis) | Alterado |
| `item_abandonment` | C | Temporary abandonment | Abandono temporário (Temporary abandonment) | Abandono temporal (Temporary abandonment) | Alterado |
| `item_sleep_play` | C | Sleep play | Sleep play | Sleep play | Mantido |
| `item_injections` | C | Injections | Injeções (Injections) | Inyecciones (Injections) | Alterado |
| `item_human_ashtray` | C | Human ashtray | Servir de cinzeiro (Human ashtray) | Servir de cenicero (Human ashtray) | Alterado |
| `item_tickling` | C | Tickling | Cócegas (Tickling) | Cosquillas (Tickling) | Alterado |
| `item_sensation_play` | C | Sensation play | Jogo sensorial (Sensation play) | Juego sensorial (Sensation play) | Alterado |
| `item_pinching_clothespins` | C | Pinching and clothespins | Beliscões e prendedores de roupa (Pinching and clothespins) | Pellizcos y pinzas de ropa (Pinching and clothespins) | Alterado |
| `item_hair_pulling` | C | Hair pulling | Puxões de cabelo (Hair pulling) | Tirones de pelo (Hair pulling) | Alterado |
| `item_gagging` | C | Gag reflex play | Reflexo de engasgo (Gag reflex play) | Reflejo nauseoso, arcadas (Gag reflex play) | Alterado |
| `item_genital_torture` | C | Genital torture | Tortura genital (Genital torture) | Tortura genital (Genital torture) | Alterado |
| `item_breast_torture` | C | Breast torture | Tortura nos seios (Breast torture) | Tortura de pechos (Breast torture) | Alterado |
| `item_cupping` | C | Cupping / suction | Ventosas / sucção (Cupping / suction) | Ventosas / succión (Cupping / suction) | Alterado |
| `item_abrasion` | C | Abrasion | Abrasão (Abrasion) | Abrasión (Abrasion) | Alterado |
| `item_knife_play` | C | Knife and claw play (no cutting) | Facas e garras sem corte (Knife and claw play) | Cuchillos y garras sin corte (Knife and claw play) | Alterado |
| `item_stretching` | C | Stretching | Dilatação (Stretching) | Dilatación (Stretching) | Alterado |
| `item_enemas` | C | Enemas | Enemas | Enemas | Mantido |
| `item_foot_fetish` | C | Foot fetish | Pés, podolatria (Foot fetish) | Pies, podolatría (Foot fetish) | Alterado |
| `item_shoes_boots_gloves` | C | Shoes, boots and gloves | Sapatos, botas e luvas (Shoes, boots and gloves) | Zapatos, botas y guantes (Shoes, boots and gloves) | Alterado |
| `item_corsets` | C | Corsets | Espartilhos (Corsets) | Corsés (Corsets) | Alterado |
| `item_formal_clothing` | C | Formal clothing | Roupa social / formal (Formal clothing) | Ropa formal (Formal clothing) | Alterado |
| `item_zentai` | C | Zentai | Zentai | Zentai | Mantido |
| `item_fur` | C | Fur | Pelagem / peles (Fur) | Pelaje / pieles (Fur) | Alterado |
| `item_feminization` | C | Feminization | Feminização (Feminization) | Feminización (Feminization) | Alterado |
| `item_hands_fetish` | C | Hands | Mãos (Hands) | Manos (Hands) | Alterado |
| `item_oral_fixation` | C | Oral fixation | Fixação oral (Oral fixation) | Fijación oral (Oral fixation) | Alterado |
| `item_shaving` | C | Shaving your partner | Barbear / depilar a outra pessoa (Shaving your partner) | Afeitar / depilar a la otra persona (Shaving your partner) | Alterado |
| `item_food_play` | C | Food play | Brincadeiras com comida (Food play) | Juegos con comida (Food play) | Alterado |
| `item_mirrors_bells` | C | Mirrors and bells in the scene | Espelhos e sinos na cena (Mirrors and bells in the scene) | Espejos y campanillas en la escena (Mirrors and bells in the scene) | Alterado |
| `item_smoking` | C | Smoking fetish | Fumar, fetiche (Smoking fetish) | Fumar, fetiche (Smoking fetish) | Alterado |
| `item_prop_weapons` | C | Prop weapons | Armas cenográficas (Prop weapons) | Armas de atrezo (Prop weapons) | Alterado |
| `item_diapers` | C | Diapers (between adults) | Fraldas entre adultos (Diapers) | Pañales entre adultos (Diapers) | Alterado |
