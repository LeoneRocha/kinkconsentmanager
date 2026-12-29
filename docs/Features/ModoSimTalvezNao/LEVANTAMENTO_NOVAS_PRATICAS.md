# Levantamento: práticas e fetiches que poderíamos adicionar

> Feature: **Checklist, edições Completa e Simplificada** · Kink Consent Manager (KCM)
> Levantamento de 29/12/2026, sobre o catálogo de 235 perguntas. **Decisão do PO em 29/12/2026:** incluir as perguntas 1, 2, 3, 4 e 6 da seção 2, os 14 ajustes de dica da seção 3 e os termos de glossário da seção 9. Tudo já implementado. Não entram a pergunta sobre pornografia (2.5) nem a de álcool (seção 4); ver a seção 10.
> Relacionado: [Termos faltantes (27/12/2026)](./TERMOS_FALTANTES_EDICAO_COMPLETA.md) · [Levantamento funcional](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [CHANGELOG](../../CHANGELOG.md)

## 1. Resumo

- **As práticas consensuais mais comuns nos estudos consultados já estão no checklist.** Falta pouco.
- **6 perguntas novas recomendadas:** elogio, jogo primal, sexting, esfregar os corpos, ver pornografia com a parceria e cena com mais de uma pessoa dominante.
- **14 ajustes de dica** cobrem outros termos sem criar pergunta.
- **Um ponto de segurança:** nenhuma pergunta trata de álcool e outras substâncias, que afetam a capacidade de consentir (seção 4).

## 2. Recomendadas para adicionar

Todas são de escala e entram na Completa e na Simplificada. Estão em ordem de prioridade.

| # | Título | Grupo | Papéis | Aparece nas fontes? |
|---|---|---|---|---|
| 1 | Elogio e aprovação (Praise kink) | `grp_domination_power` | Dar e receber | Sites A e B |
| 2 | Jogo primal, caça e captura (Primal play) | `grp_roleplay_scenes` | Dar e receber | Sites A e B |
| 3 | Mensagens e fotos íntimas (Sexting) | `grp_sexual_acts` | Dar e receber | Sites A e B |
| 4 | Esfregar os corpos, sem penetração (Grinding and body rubbing) | `grp_sexual_acts` | Dar e receber | Não. Sugestão da análise |
| 5 | Ver pornografia com a parceria (Watching porn together) | `grp_group_exhibition` | Um só | Não. Sugestão da análise |
| 6 | Cena com mais de uma pessoa dominante (Co-topping) | `grp_group_exhibition` | Um só | Só site B |

Nenhuma das fontes informa a porcentagem de pessoas que pratica estas seis. A ordem reflete a utilidade para conversar sobre consentimento, não a popularidade.

### 2.1 Elogio e aprovação

- **en-US:** Praise kink · **es-ES:** Elogios y aprobación (Praise kink)
- **Dica:** "Excitar-se ao ouvir ou dizer elogios, como 'muito bem' ou 'que orgulho de você'. Combine as palavras que agradam e as que incomodam."
- **Por que incluir:** há várias perguntas sobre humilhação e nenhuma sobre o oposto. Quem gosta de uma dominação carinhosa não tem onde dizer isso.
- **Por que não é repetida:** `item_erotic_humiliation` busca vergonha; esta busca aprovação.

### 2.2 Jogo primal, caça e captura

- **en-US:** Primal play · **es-ES:** Juego primal, caza y captura (Primal play)
- **Dica:** "Agir por instinto: perseguir, rosnar, agarrar e lutar, como caçador(a) e presa. Combine o espaço, a força, se pode haver marcas e um sinal de parada, porque resistir faz parte do jogo."
- **Por que incluir:** fugir e resistir fazem parte da cena, então "não" e "para" podem ser mal entendidos.
- **Por que não é repetida:** `item_wrestling` é só luta, `item_rp_kidnapping` é um enredo de rapto e `item_pet_play` é um animal cuidado por tutor(a).

### 2.3 Mensagens e fotos íntimas

- **en-US:** Sexting · **es-ES:** Mensajes y fotos íntimas (Sexting)
- **Dica:** "Enviar ou receber textos, áudios e fotos íntimas entre adultos, fora da cena. Combine o que pode ser guardado, se o rosto aparece e quando apagar; nunca repasse a ninguém."
- **Por que incluir:** a imagem continua existindo depois e pode vazar. Há quem goste de enviar e não queira receber, ou o contrário.
- **Por que não é repetida:** `item_phone_sex_others` é conversa por telefone ou vídeo, e `item_photos_videos` vale só durante a cena.
- **Alternativa:** citar na dica de `item_phone_sex_others`, sem pergunta nova.

### 2.4 Esfregar os corpos, sem penetração

- **en-US:** Grinding and body rubbing · **es-ES:** Frotar los cuerpos, sin penetración (Grinding and body rubbing)
- **Dica:** "Roçar genitais, coxas ou o corpo todo, com ou sem roupa, inclusive vulva com vulva. Sem roupa ainda há risco de ISTs: combine proteção."
- **Por que incluir:** quem não quer penetração precisa poder dizer sim a isto. Também dá espaço a práticas comuns entre mulheres.
- **Por que não é repetida:** `item_clothed_sex` é relação sexual com roupa, e `item_manual_stimulation` é com as mãos.

### 2.5 Ver pornografia com a parceria

- **en-US:** Watching porn together · **es-ES:** Ver pornografía en pareja (Watching porn together)
- **Dica:** "Assistir juntos a vídeos ou ler contos eróticos, só com pessoas adultas e de fontes legais. Combine os temas que agradam e os que devem ficar de fora."
- **Por que incluir:** é um assunto em que as pessoas podem discordar, e o checklist não diz nada sobre ele.
- **Por que não é repetida:** `item_voyeurism` é assistir a pessoas presentes que consentem em ser vistas.

### 2.6 Cena com mais de uma pessoa dominante

- **en-US:** Co-topping · **es-ES:** Escena con más de una persona dominante (Co-topping)
- **Dica:** "Duas ou mais pessoas conduzem a cena com a mesma pessoa submissa. Combine quem lidera e que qualquer sinal de parada vale para todas."
- **Por que incluir:** há duas perguntas para várias pessoas submissas (`item_play_with_other_subs` e `item_harem_service`) e nenhuma para o inverso.
- **Observação:** é a mais dispensável das seis.

## 3. Basta citar em uma pergunta que já existe

Estes ajustes não criam perguntas nem reabrem checklists. **Atenção:** a dica nova passa a valer também para quem já respondeu, então práticas de alto risco não devem entrar assim. Os itens com (\*) ampliam um pouco o sentido da pergunta.

| Termo | Pergunta | Dica sugerida |
|---|---|---|
| Hotwife, stag/vixen | `item_cuckold_scenes` | "Ver ou saber, com acordo prévio, que a pessoa parceira está com outra, com humilhação combinada (cuckold) ou por orgulho e prazer (hotwife). Cuckquean é a versão em que quem assiste é uma mulher." |
| Soft swap | `item_partner_swapping` | "Dois casais trocam de parceiros, com acordo das quatro pessoas. Combinem se a troca é completa ou só parcial, sem penetração (soft swap), além de proteção e testes." |
| Fingir ser desconhecidos | `item_light_roleplay` | "Personagens e situações simples, como fingir que vocês acabaram de se conhecer, sem dor nem humilhação. Bom para começar." |
| Cachorro, gato, pônei | `item_pet_play` (também na Mínima) | "Encenação entre pessoas em que uma assume o jeito de um animal, como cachorro, gato ou pônei, sob cuidado ou comando do(a) tutor(a)." |
| Personagens adultos | `item_rp_authority` | "Cenas em que pessoas e personagens são adultos, como chefe e funcionário(a), professor(a) e aluno(a) de faculdade, ou figura religiosa e fiel." |
| Dominação carinhosa, contrato | `item_ds_dynamic` (também na Mínima) | "Troca consensual de autoridade e submissão, carinhosa ou rígida, só na cena ou em acordos contínuos. Contrato escrito é simbólico: qualquer pessoa pode rever ou encerrar quando quiser." |
| Vibrador a distância | `item_public_discreet_play` | "Ordens ou brinquedos discretos, como vibrador com controle remoto, em lugar público. Ninguém de fora percebe ou participa, e não há exposição sexual a terceiros." |
| Axilas, umbigo, pernas, músculos | `item_body_worship` (também na Mínima) | "Devoção e atenção a partes do corpo, como genitais, nádegas, torso, pernas, axilas, umbigo ou músculos, com beijos e toques." |
| Seios e mamilos, sem dor | `item_body_kissing_licking` | "Beijar, lamber ou chupar pescoço, orelhas, seios, mamilos, barriga, coxas e outras partes." |
| Segurar com as mãos (\*) | `item_cuffs_light` (também na Mínima) | "Segurar com as mãos ou prender punhos e tornozelos com algemas acolchoadas, de couro, de metal, de polegar ou de dedão do pé. Cuide da circulação e do conforto." |
| Estímulo após o orgasmo (\*) | `item_forced_orgasm` | "Provocar vários orgasmos seguidos ou continuar o estímulo depois do orgasmo, quando o corpo está sensível, só dentro do combinado. Pare se a pessoa usar a safeword." |
| Inspeção do corpo (\*) | `item_exposure_poses` | "Manter poses reveladoras ou embaraçosas, ou ter o corpo inspecionado, a pedido. Fotos e vídeos exigem acordo à parte." |
| Lambuzar-se, sploshing (\*) | `item_food_play` | "Usar comida no corpo, lambuzar-se, servir na boca ou comer de forma sensual. Pergunte antes sobre alergias e evite açúcar na vulva e na vagina." |
| Cock warming (\*) | `item_special_positions` | "Balanço sexual, contra a parede, 69 (sexo oral ao mesmo tempo, em posição invertida), penetração sem movimento e outras posições fora do comum." |

## 4. Em dúvida, o PO decide

| Tema | A favor | Contra | Recomendação |
|---|---|---|---|
| **Álcool e outras substâncias** | Afeta a capacidade de consentir, e nenhuma pergunta trata disso | Não é fetiche nem veio das fontes | **Incluir** (detalhe abaixo) |
| **Dominação financeira** (findom) | Aparece nos dois sites | Risco de abuso, dívida e golpe | **Não incluir.** Segue a linha de "Abrir mão da privacidade", retirada por ser abusiva demais |
| **Papéis familiares entre adultos** | Aparece no site A | Tema de incesto; pode sugerir menor | **Não incluir** |
| **Gestação como atração** | Aparece nos dois sites | A fantasia de gravidez já está em `item_rp_breeding` | **Não incluir** |
| **Festas e clubes BDSM** | Exige combinar se a pessoa vai olhar ou participar | Menos de 8% já foram (Herbenick); já há perguntas sobre assistir, ser visto e swing | **Não agora** |
| **Masculinização** | É o par de `item_feminization` e aparece nos dois sites | A roupa já cabe em `item_gear_cross_dressing` | **Não agora** |
| **Ardência com gengibre ou urtiga** (figging) | Sensação que nenhuma pergunta cobre | Pouco conhecida; risco de irritação e alergia; só no site B | **Não agora** |

**Pergunta sugerida sobre álcool e outras substâncias**

- **Grupo:** `grp_safety_health`, escolha única. Por não ser de escala, não aparece na Simplificada.
- **Opções:** "Só sem álcool e sem drogas" · "Pouco álcool, se combinado antes" · "Talvez, quero conversar antes".
- **Dica:** "Álcool e drogas reduzem a percepção de dor e a capacidade de consentir. Se alguém estiver alterado, não comecem nem negociem nada novo."
- **Edições:** Completa. É a única que vale considerar também na Mínima.

## 5. O que já temos

| Termo | Dado nas fontes | Pergunta |
|---|---|---|
| Lingerie | 75% das mulheres e 26% dos homens já usaram (Herbenick) | `item_gear_lingerie_stockings`, `item_underwear_fetish` |
| Sexo em público | 43% ou mais já fizeram (Herbenick) | `item_outdoor_sex`, `item_public_discreet_play`. De propósito, só em local permitido e sem expor terceiros |
| Spanking | 30% ou mais (Herbenick) | `item_spanking_manual` |
| Encenação | 22% ou mais (Herbenick) | `item_light_roleplay` e o grupo `grp_roleplay_scenes` |
| Amarrar, contenção | 20% ou mais (Herbenick); cerca de 30% (Holvoet) | `item_cuffs_light`, `item_rope_shibari` |
| Venda nos olhos | Cerca de 30% (Holvoet) | `item_blindfold` |
| Gelo | Cerca de 30% (Holvoet) | `item_ice_play` |
| Chicotear, bater | Cerca de 10% (Holvoet) | `item_whip`, `item_flogger`, `item_cane`, `item_crop`, `item_paddle` |
| Voyeurismo | 35% (Joyal e Carpentier) | `item_voyeurism`, só com quem consente |
| Fetiche por objetos e materiais | 26% (Joyal e Carpentier) | `item_shoes_boots_gloves`, `item_gear_leather`, `item_gear_latex` e outros |
| Ménage e grupo | Entre as fantasias mais comuns (Lehmiller); menos de 8% já fizeram sexo em grupo (Herbenick) | `item_threesome`, `item_orgy`, `item_gangbang` |
| Pés | Parte do corpo mais relatada (site B) | `item_foot_fetish` |
| Escrever no corpo | Sem dado | `item_temporary_marking` |
| Exibir a parceria | Sem dado | `item_put_on_display` |
| Controle mental, transe | Sem dado | `item_hypnosis` |
| Furry, monstros, tentáculos | Sem dado | `item_fantasy_creatures` |

## 6. Não recomendadas

- **Sem consentimento ou ilegais:** esfregar-se em desconhecidos (frotteurismo), espiar escondido e mostrar-se a quem não aceitou.
- **Risco alto:** amarrar-se sozinho(a), sem ninguém para soltar; cama a vácuo, por sufocamento; engorda intencional.
- **Controle abusivo:** "lavagem cerebral" e estilo de vida Gorean.
- **Raras ou só fantasia:** balões, pelúcias, atração por objetos, espirros, flatulência, gesso, virar estátua, gigantes e miniaturas, robôs.
- **Só estéticas:** óculos, jeans, batom, cetim, roupa molhada, maiô.
- **Variações do que já existe:** amarras específicas (hogtie, karada) e instrumentos parecidos (tawse, escova).
- **Já retiradas pelo PO:** bondage visível, nome ou persona de cena, tamanho do pênis, desempenho sexual, humilhação verbal diante de outras pessoas, emasculação, abrir mão da privacidade e atração por amputação.
- **Fora por regra:** qualquer coisa com menores ou animais.

## 7. Impacto das perguntas aprovadas

| Edição | Antes | Com as 5 aprovadas | Com "Estupro encenado" |
|---|---:|---:|---:|
| Completa | 235 | 240 | 241 |
| Simplificada | 216 | 221 | 222 |
| Mínima | 51 | 51 | 51 |

- **Quem já concluiu:** nenhuma resposta se perde, mas o checklist volta a "Em andamento" no próximo salvamento, até a pessoa responder as novas (RN-10).
- **Links já publicados:** continuam abrindo. O primeiro link ainda exige o checklist completo (RN-11 e RN-13).
- **Um lote só:** incluir tudo de uma vez, para a pessoa completar o checklist uma única vez. "Humilhação erótica" já é nova; se ainda não estiver publicada, vale publicar junto.
- **Publicação:** a API primeiro, e o frontend logo em seguida.

## 8. Fontes e limites

- **Site A:** [Be More Kinky, List of Kinks](https://www.bemorekinky.com/blog/bdsm-fundamentals/glossary/list-of-kinks). Declara 141 itens; a parte final foi lida por resumo.
- **Site B:** [Know Your Kink Code, Glossary](https://knowyourkinkcode.com/kink-codex/glossary/). Declara 488 termos, mas a página mostra 201; lemos também as páginas de categoria, exceto as de bondage e aftercare.
- **Estudos,** lidos por resumo de busca, não pelo artigo completo:
  - [Herbenick e outros, 2017](https://doi.org/10.1371/journal.pone.0181198): EUA, 2.021 adultos.
  - [Holvoet e outros, 2017](https://pubmed.ncbi.nlm.nih.gov/28781214/): Bélgica, 1.027 pessoas.
  - [Joyal e Carpentier, 2016](https://doi.org/10.1080/00224499.2016.1139034): Quebec, 1.040 pessoas.
  - Lehmiller, *Tell Me What You Want*: 4.175 americanos, com dados [via imprensa](https://www.psychologytoday.com/gb/blog/the-myths-sex/201911/our-7-most-common-sexual-fantasies).
- **Sem dados do Brasil.** Os números servem como referência, não como retrato do nosso público.
- **Aparecer num site não prova que a prática é comum.** Pode haver termos que não vimos.
- **Textos a revisar antes de publicar:** os avisos de saúde não passaram por profissional, e o espanhol pede revisão de falante nativo. As dicas em en-US e es-ES já estão no app.

## 9. Segundo levantamento: glossário do Consation

Fonte: [Consation, BDSM Glossary](https://consation.com/learn/glossary/), com 80 termos, todos lidos na página. Ela não traz dados de popularidade.

**Resultado: nenhuma pergunta nova.** Todas as práticas citadas já estão no checklist, menos o jogo primal, que confirma a recomendação da seção 2.2.

| Prática no site | Pergunta |
|---|---|
| Bondage, shibari, suspensão | `item_cuffs_light`, `item_rope_shibari`, `item_suspension_bondage` |
| Impacto, spanking, flogging | `item_spanking_manual`, `item_flogger` e outras de `grp_impact_play` |
| Cera, temperatura, sensação, privação sensorial | `item_hot_wax`, `item_ice_play`, `item_sensation_play`, `item_sensory_deprivation` |
| Respiração, facas, eletroestimulação, CNC | `item_breathplay_choking`, `item_knife_play`, `item_electro_stimulation`, `item_cnc_roleplay` |
| D/s, M/s, protocolos, serviço, brat | `item_ds_dynamic`, `item_slave_training`, `item_protocols_rules`, `item_domestic_servitude`, `item_brat_resistance` |
| Coleira, castidade, controle de orgasmo, mordaça | `item_collar_leash`, `item_chastity`, `item_orgasm_control`, `item_gag` |
| Pet play, age play, humilhação, encenação, subspace, trocar de papel | `item_pet_play`, `item_rp_age_play`, `item_verbal_humiliation`, `item_light_roleplay`, `item_subspace`, `item_switching_roles` |
| Safeword, semáforo, sinal não verbal, check-in | Opções de `item_safeword_system` |
| Aftercare | `item_aftercare_preferences` |

**Conceitos que faltam no nosso glossário** (`/glossary`). Não são perguntas, então não mudam os totais nem reabrem checklists:

- **Consentimento e segurança:** consentimento entusiástico, consentimento informado, PRICK, safe call (avisar alguém de confiança antes de um encontro), veto e sinal não verbal de parada.
- **Eventos:** dungeon, dungeon monitor e play party.
- **Experiência:** sub frenzy (pressa de quem está começando), topspace e topping from the bottom.
- **Convivência:** kinkster, squick e YKINMKBYKIOK ("não é a minha praia, mas tudo bem ser a sua").

### 9.1 Glossário do What Are My Kinks

Fonte: [What Are My Kinks, glossário](https://whataremykinks.com/pt/glossary), com 50 termos, todos lidos na página. O endereço é em português, mas o texto está em inglês. Não traz dados de popularidade.

**Resultado: nenhuma pergunta nova.** O jogo primal aparece de novo. Para o nosso glossário, faltam dois termos: **service top** (quem conduz a cena para atender ao que a outra pessoa quer) e **objetificação**. As demais práticas já estão no checklist, como edging (`item_edging`), objetificação (`item_objectification`), exibicionismo (`item_exhibitionism`) e voyeurismo (`item_voyeurism`).

**Conclusão dos quatro sites:** os dois glossários mais curtos, que reúnem os termos essenciais, não apontam nenhuma lacuna além do jogo primal.

## 10. Decisões do PO

| # | Decisão | Recomendação | Resposta |
|---|---|---|---|
| 1 | Adicionar as 6 perguntas da seção 2 | Sim | **Aprovadas 1, 2, 3, 4 e 6** (29/12/2026). A 5, "Ver pornografia com a parceria", não entra |
| 2 | Sexting como pergunta própria ou na dica de "Sexo por telefone" | Pergunta própria | **Pergunta própria** (29/12/2026) |
| 3 | Incluir a pergunta sobre álcool e outras substâncias | Sim, na Completa e na Mínima | Não entra por enquanto |
| 4 | Aplicar os 14 ajustes de dica da seção 3 | Sim | Implementado em 29/12/2026 |
| 5 | Dominação financeira e papéis familiares | Não incluir | Não entram |
| 6 | Incluir no glossário os 17 termos da seção 9 | Sim | Implementado em 29/12/2026: 16 termos novos, e "topspace" como sinônimo de "top space" |
| 7 | Separar "rape play" da pergunta de CNC | Pedido do PO | Implementado em 29/12/2026: pergunta própria `item_rape_play` na Completa e na Simplificada |
