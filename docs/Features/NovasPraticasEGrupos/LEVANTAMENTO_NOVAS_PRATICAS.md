# Levantamento de Novas Práticas (Comparação com Kinkverge)

> Kink Consent Manager (KCM) · 02/01/2027 · **Status:** levantamento concluído; decisões do PO aplicadas; aguardando aprovação para implementação. Nenhum código-fonte foi alterado.
> **Documentos da feature:** [Levantamento Funcional e Técnico](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)
> **Planilhas de referência:** [`NovasPraticas_Kinkverge.xlsx`](./NovasPraticas_Kinkverge.xlsx) ([`.csv`](./NovasPraticas_Kinkverge.csv)) · [`PraticasParciais_DecisaoFutura.xlsx`](./PraticasParciais_DecisaoFutura.xlsx) ([`.csv`](./PraticasParciais_DecisaoFutura.csv)) · [`CatalogoCompleto_Kinkverge_604.xlsx`](./CatalogoCompleto_Kinkverge_604.xlsx) ([`.csv`](./CatalogoCompleto_Kinkverge_604.csv))

## 1. Resumo da análise de cobertura

A comparação cruzou as **604 práticas** do catálogo público do Kinkverge (9 áreas, 46 famílias) com as **241 perguntas** da Edição Completa atual do KCM (`checklist-v1-complete.json`, 14 grupos; 222 perguntas `scale_matrix` que compõem a Edição Simplificada).

| Classificação | Qtd. itens Kinkverge | % do catálogo | Destino nesta feature |
|---|---:|---:|---|
| Já cobertas no KCM | 195 | 32,3% | Mantidas como estão |
| Parcialmente cobertas | 285 | 47,2% | Separadas para decisão futura em [`PraticasParciais_DecisaoFutura.xlsx`](./PraticasParciais_DecisaoFutura.xlsx) |
| Faltantes no KCM | 124 | 20,5% | Agrupadas em **113 propostas**: **109 incluídas** (Completa + Simplificada) e **4 excluídas** |
| **Total analisado** | **604** | **100,0%** | — |

> **Aviso de direitos autorais (regra obrigatória):** as planilhas contêm a coluna `Descrição Original Kinkverge (SOMENTE REF. INTERNA - REESCREVER)` exclusivamente para apoio interno de redação e desambiguação. **Nenhum texto descritivo do Kinkverge pode ser copiado para o produto.** Todas as descrições exibidas no KCM (perguntas, glossário, avisos de risco) devem usar redação autoral própria em `pt-BR`, `en-US` e `es-ES`.

## 2. Alerta obrigatório para Dominação Financeira (Findom)

Conforme decidido pelo PO em 02/01/2027, **Dominação financeira (Findom)** será incluída no catálogo com **aviso de risco financeiro explícito**, equivalente em propósito ao alerta exibido pelo Kinkverge, porém redigido com palavras próprias do KCM nos três idiomas suportados:

| Idioma | Título do alerta | Texto proposto (autoral KCM) |
|---|---|---|
| `pt-BR` | Aviso de risco financeiro | Esta prática envolve dinheiro real e traz risco de abuso ou desequilíbrio financeiro. Antes de praticar, definam juntos um limite sustentável fora da cena e nunca comprometam recursos essenciais. |
| `en-US` | Financial risk notice | This practice involves real money and carries a risk of financial harm or abuse. Before playing, agree on a strict, sustainable spending cap outside of a scene and never compromise essential needs. |
| `es-ES` | Aviso de riesgo financiero | Esta práctica involucra dinero real y conlleva riesgo de daño o abuso financiero. Antes de practicar, acuerden un límite sostenible fuera de escena y nunca comprometan necesidades básicas. |

**UX recomendada do alerta:** badge discreto `Risco financeiro` junto ao título da pergunta, caixa de aviso visível no painel de detalhe e no glossário, e confirmação informativa leve na primeira vez em que a pessoa marcar interesse positivo (nível ≥ 3 na Completa / Sim na Simplificada / nível ≥ 1 no Modo Mapeamento).

## 3. Práticas excluídas (4 itens sinalizados)

Os 4 itens abaixo foram **excluídos** da inclusão por risco legal, de segurança física em via pública ou de política de consentimento e reputação do KCM:

| # | Termo original (Kinkverge) | Nome pt-BR | Grupo de origem | Motivo da exclusão |
|---:|---|---|---|---|
| 1 | Corruption | Roleplay familiar (incesto fantasiado) | Cenas de roleplay | Risco legal e ético: fantasia de incesto. Não recomendo incluir; se um dia entrar, só entre adultos, com aviso claro. |
| 2 | Family Play | Incesto forçado (fantasia) | Cenas de roleplay | Risco legal e ético: fantasia de incesto somada a CNC. Não recomendo incluir. |
| 3 | Chakra energy play | Sexo oral no carro | Grupo, exibição e voyeurismo | Risco de segurança no trânsito e legal (ato sexual em via pública / distração ao volante). Não recomendo incluir. |
| 4 | Dogging | Sexo no cemitério | Grupo, exibição e voyeurismo | Pode ter implicação legal (local público, desrespeito a local de sepultamento). Não recomendo incluir. |

## 4. Práticas parcialmente cobertas (285 itens — decisão futura)

Os **285 itens** classificados como *parcialmente cobertos* (ex.: *Outdoor Bondage*, *Breast Bondage*, *Water Bondage*, *Service Submission*, entre outros) **não entram nesta etapa**. Eles foram isolados na planilha [`PraticasParciais_DecisaoFutura.xlsx`](./PraticasParciais_DecisaoFutura.xlsx) (também disponível em [`.csv`](./PraticasParciais_DecisaoFutura.csv)) com as colunas de mapeamento Kinkverge → item(ns) KCM atual(is) e uma coluna em branco `Decisão Futura` para triagem posterior do PO (especialmente útil após a Feature 2 — Famílias e Níveis, quando várias dessas práticas poderão entrar como variações filhas sem poluir a tela principal).

## 5. Relação completa das 109 novas práticas por grupo KCM

Todas as 109 práticas abaixo entram nas edições **Completa + Simplificada** (por serem adicionadas como `scale_matrix` em `checklist-v1-complete.json` e projetadas automaticamente pela `SimplifiedCatalogProjection`). Os detalhes completos (descrição de referência interna, descrições curtas propostas nos 3 idiomas, sinônimos e lados dom/sub) estão em [`NovasPraticas_Kinkverge.xlsx`](./NovasPraticas_Kinkverge.xlsx).

| Grupo KCM | ID do grupo | Qtd. novas | Alta | Média | Baixa |
|---|---|---:|---:|---:|---:|
| Vestimenta, Fetiche e Brinquedos | `grp_roleplay_gear` | 28 | 1 | 6 | 21 |
| Atos sexuais | `grp_sexual_acts` | 19 | 2 | 4 | 13 |
| Dominação, Submissão e Poder (D/s) | `grp_domination_power` | 17 | 1 | 5 | 11 |
| Cenas de roleplay | `grp_roleplay_scenes` | 9 | 0 | 5 | 4 |
| Grupo, exibição e voyeurismo | `grp_group_exhibition` | 9 | 0 | 2 | 7 |
| Afeto, Preliminares e Geral | `grp_affection_general` | 8 | 1 | 3 | 4 |
| Sensação e Dor Consensual | `grp_sensation_pain` | 7 | 1 | 2 | 4 |
| Fluidos corporais | `grp_body_fluids` | 6 | 0 | 0 | 6 |
| Atração física e fantasia | `grp_attraction_fantasy` | 3 | 0 | 1 | 2 |
| Bondage e Contenção | `grp_bondage_restraint` | 2 | 0 | 0 | 2 |
| Práticas de Borda e Alto Risco (RACK) | `grp_breath_edge` | 1 | 0 | 1 | 0 |
| **Total** | — | **109** | **6** | **29** | **74** |

### Vestimenta, Fetiche e Brinquedos (`grp_roleplay_gear` — 28 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Sybian | Balanço / sling sexual | Sex swing / sling | Columpio / sling sexual | Duplo papel | Alta | — |
| 2 | Nipple Play | Fetiche por bundas | Ass fetish | Fetiche por los glúteos | Duplo papel | Média | — |
| 3 | Ass Fetish | Fetiche por pescoço | Neck fetish | Fetiche por el cuello | Papel único | Média | — |
| 4 | Gas Masks | Wetlook (roupa molhada) | Wetlook | Wetlook (ropa mojada) | Duplo papel | Média | RISCO_FISICO_OU_SEGURANCA |
| 5 | Kilts | Maquiagem | Makeup | Maquillaje | Duplo papel | Média | — |
| 6 | Smudged Makeup Fetish | Balões (looner) | Balloons (looner) | Globos (looner) | Papel único | Média | — |
| 7 | Angora Fetish | Bombas de vácuo | Vacuum pumping | Bombas de vacío | Duplo papel | Média | — |
| 8 | Neck Fetish | Fetiche por barriga | Belly fetish | Fetiche por el vientre | Papel único | Baixa | — |
| 9 | Belly Fetish | Fetiche por umbigo | Belly button fetish | Fetiche por el ombligo | Papel único | Baixa | — |
| 10 | Trampling | Shrimping (sugar os dedos dos pés) | Shrimping (toe sucking) | Shrimping (chupar los dedos de los pies) | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 11 | Sniffing | Fetiche por dentes | Teeth fetish | Fetiche por los dientes | Duplo papel | Baixa | — |
| 12 | Dirty Feet | Fetiche de esmagamento (crush) | Crush fetish | Fetiche de aplastamiento (crush) | Papel único | Baixa | — |
| 13 | Corsets | Meias e meias 3/4 | Socks and knee-high socks | Calcetines y calcetas | Duplo papel | Baixa | — |
| 14 | Panty-Sniffing | Maiôs e biquínis | Swimwear fetish | Bañadores y bikinis | Duplo papel | Baixa | — |
| 15 | Masks | Estilos e subculturas (gótico, steampunk, pin-up) | Styles and subcultures (goth, steampunk, pin-up) | Estilos y subculturas (gótico, steampunk, pin-up) | Duplo papel | Baixa | — |
| 16 | Pin-Ups | Gueixa | Geisha | Geisha | Papel único | Baixa | — |
| 17 | Business Suits | Roupa esportiva | Sportswear kink | Ropa deportiva | Duplo papel | Baixa | — |
| 18 | Cowboy Fetish | Avental | Apron fetish | Delantal | Duplo papel | Baixa | — |
| 19 | Apron Fetish | Vestido de noiva | Bridal fetish | Vestido de novia | Duplo papel | Baixa | — |
| 20 | Shaving | Penteados (maria-chiquinha) | Hairstyles (pigtails) | Peinados (coletas) | Duplo papel | Baixa | — |
| 21 | High Heels | Saias, anáguas e kilts | Skirts, petticoats and kilts | Faldas, enaguas y kilts | Duplo papel | Baixa | — |
| 22 | Makeup | Batom e maquiagem borrada | Lipstick and smudged makeup | Pintalabios y maquillaje corrido | Duplo papel | Baixa | — |
| 23 | Smoking Fetish | Óculos | Glasses fetish | Gafas | Papel único | Baixa | — |
| 24 | Robot Fetish | Pelúcias (plushofilia) | Plushophilia | Peluches (plushofilia) | Papel único | Baixa | — |
| 25 | Plushophilia | Gesso ortopédico | Cast fetish | Escayola | Papel único | Baixa | — |
| 26 | Timophilia | Tecidos (seda, veludo, jeans, lã, madeira) | Fabric fetishes (silk, velvet, denim, wool, wood) | Fetiches de tejidos (seda, terciopelo, vaqueros, lana, madera) | Papel único | Baixa | — |
| 27 | Vacuum pumping | Bomba para vulva e clitóris | Pussy / clit pumping | Bomba para vulva y clítoris | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 28 | Ben Wa Balls | Fabricar brinquedos | Toy making | Fabricar juguetes | Duplo papel | Baixa | — |

### Atos sexuais (`grp_sexual_acts` — 19 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Pompoir | Aquecimento peniano (cock warming) | Cock warming | Calentamiento del pene (cock warming) | Duplo papel | Alta | — |
| 2 | Anal Bate | Do ânus à boca (ATM) | Ass to mouth (ATM) | Del ano a la boca (ATM) | Papel único | Alta | HIGIENE_SAUDE |
| 3 | Tongue Fucking | Teabagging | Teabagging | Teabagging | Duplo papel | Média | — |
| 4 | Waking up to oral sex | Sexo matinal | Morning sex | Sexo matutino | Duplo papel | Média | — |
| 5 | Morning Sex | Sexo no banho / chuveiro | Shower sex | Sexo en la ducha | Papel único | Média | — |
| 6 | Vaginal Sex | Brincadeira de virgindade | Virginity play | Juego de virginidad | Duplo papel | Média | — |
| 7 | Belly Button Fetish | Barriga contra barriga (bellyriding) | Bellyriding | Vientre contra vientre (bellyriding) | Papel único | Baixa | — |
| 8 | Shrimping | Hairjob | Hairjob | Hairjob | Duplo papel | Baixa | — |
| 9 | Ear Licking | Orgasmo pelos mamilos | Nipple orgasm | Orgasmo por los pezones | Duplo papel | Baixa | — |
| 10 | Double Barrel Blowjob | Autofelação | Autofellatio | Autofelación | Duplo papel | Baixa | — |
| 11 | Autofellatio | Blumpkin | Blumpkin | Blumpkin | Papel único | Baixa | — |
| 12 | Gagging/Choked by Cock | Rusty trombone | Rusty trombone | Rusty trombone | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 13 | Eye Fucking | Outstroking | Outstroking | Outstroking | Papel único | Baixa | — |
| 14 | Shower Sex | Sexo na cozinha | Sex in the kitchen | Sexo en la cocina | Papel único | Baixa | — |
| 15 | Bareback | Penetração rasa (shallowing) | Shallowing | Penetración superficial | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 16 | Shallowing | Pompoarismo (pompoir) | Pompoir | Pompoarismo (pompoir) | Duplo papel | Baixa | — |
| 17 | Cock Warming | Orgasmo cervical | Cervical orgasm | Orgasmo cervical | Duplo papel | Baixa | — |
| 18 | Cervical Orgasm | Docking | Docking | Docking | Papel único | Baixa | — |
| 19 | Cock Milking | Orgasmo sem contato físico | Orgasm without touch | Orgasmo sin contacto físico | Duplo papel | Baixa | — |

### Dominação, Submissão e Poder (D/s) (`grp_domination_power` — 17 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Queefing | Dominação financeira (findom) | Financial domination (findom) | Dominación financiera (findom) | Papel único | Alta | RISCO_FINANCEIRO (alerta obrigatório) |
| 2 | Good girl / Good boy | Levantar e carregar (lift and carry) | Lift and carry | Levantar y cargar | Duplo papel | Média | — |
| 3 | Age Differences | Possessividade / ciúme | Possessiveness / jealousy | Posesividad / celos | Papel único | Média | — |
| 4 | Slutification | Humilhação por pênis pequeno (SPH) | Small penis humiliation (SPH) | Humillación por pene pequeño (SPH) | Duplo papel | Média | — |
| 5 | Cornertime | Exercício físico imposto | Forced exercise | Ejercicio físico impuesto | Duplo papel | Média | — |
| 6 | Forced Exercise | Tarefas e lições de casa | Homework assignments | Tareas asignadas | Duplo papel | Média | — |
| 7 | Self-Bondage | Dumbificação | Dumbification | Dumbificación | Papel único | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 8 | Dumbification | Dronificação | Dronification | Dronificación | Duplo papel | Baixa | — |
| 9 | Objectification | Profanação (defilement) | Defilement | Profanación (defilement) | Duplo papel | Baixa | — |
| 10 | Defilement | Grossdom | Grossdom | Grossdom | Duplo papel | Baixa | — |
| 11 | Small Penis Humiliation (SPH) | Fantasia de encolhimento do pênis | Penis shrinking fantasy | Fantasía de encogimiento del pene | Duplo papel | Baixa | — |
| 12 | Human Ashtray | Fetiche por ejaculação precoce | Premature ejaculation fetish | Fetiche por eyaculación precoz | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 13 | Agalmatophilia | Pé sobre a cabeça (fotboth) | Foot on head (fotboth) | Pie sobre la cabeza (fotboth) | Duplo papel | Baixa | — |
| 14 | Service-oriented submission | Suportar algo por agradar | Enduring for the partner | Soportar algo por complacer | Duplo papel | Baixa | — |
| 15 | Waterboarding | Compaixão sádica | Sadistic sympathy | Compasión sádica | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 16 | Sadistic Sympathy | Voz doce, gesto cruel | Sweet voice, mean act | Voz dulce, acto cruel | Duplo papel | Baixa | — |
| 17 | Partial Power Exchange (PPE) | Escravidão interna (fantasia) | Internal enslavement | Esclavitud interior | Duplo papel | Baixa | — |

### Cenas de roleplay (`grp_roleplay_scenes` — 9 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Interrogation | Roleplay religioso (freira, padre) | Religious roleplay (nun, priest) | Juego de rol religioso (monja, sacerdote) | Duplo papel | Média | — |
| 2 | 1950s Household | Paquera simulada (pick-up play) | Pick-up play | Ligue simulado (pick-up play) | Duplo papel | Média | — |
| 3 | Prostitution Roleplay | Corrupção (fantasia) | Corruption fantasy | Corrupción (fantasía) | Duplo papel | Média | — |
| 4 | Blackmail | Assalto encenado | Staged robbery | Robo escenificado | Duplo papel | Média | — |
| 5 | Resistance Play | Ficar preso/a (stuckage) | Stuckage | Quedarse atrapado/a (stuckage) | Duplo papel | Média | — |
| 6 | Religious Play | Objetos sagrados (hierofilia) | Hierophilia (sacred objects) | Hierofilia (objetos sagrados) | Duplo papel | Baixa | — |
| 7 | Maid Roleplay | Ambientação de época (vitoriana) | Period roleplay (Victorian) | Ambientación de época (victoriana) | Duplo papel | Baixa | — |
| 8 | Victorian Lifestyles | Casa dos anos 1950 | 1950s household | Hogar de los años 50 | Duplo papel | Baixa | — |
| 9 | Superheroes | Palhaços | Clowns | Payasos | Papel único | Baixa | — |

### Grupo, exibição e voyeurismo (`grp_group_exhibition` — 9 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Exposure Play | Sexo no carro | Car sex | Sexo en el coche | Duplo papel | Média | — |
| 2 | Fucklicking | Spit roast | Spit roast | Spit roast | Duplo papel | Média | — |
| 3 | Double Blowjob | Dois pênis na boca | Double barrel blowjob | Dos penes en la boca | Duplo papel | Baixa | — |
| 4 | CFNM/CMNF | Festas e eventos fetish | Fetish parties and events | Fiestas y eventos fetish | Duplo papel | Baixa | — |
| 5 | Erotic Filming | Gooning | Gooning | Gooning | Duplo papel | Baixa | — |
| 6 | Porn | Literatura erótica | Erotic literature | Literatura erótica | Papel único | Baixa | — |
| 7 | Hentai | Pornografia de época | Vintage / Victorian pornography | Pornografía de época | Papel único | Baixa | — |
| 8 | Live Cams | Ahegao | Ahegao | Ahegao | Papel único | Baixa | — |
| 9 | Group Masturbation | Lamber durante o sexo em grupo | Fucklicking | Lamer durante el sexo en grupo | Papel único | Baixa | — |

### Afeto, Preliminares e Geral (`grp_affection_general` — 8 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Cuddling with benefits | Banho juntos | Showering together | Ducharse juntos | Papel único | Alta | — |
| 2 | Accents | ASMR | ASMR | ASMR | Papel único | Média | — |
| 3 | Showering Together | Contato visual | Eye contact | Contacto visual | Papel único | Média | — |
| 4 | Tit Fucking | Flerte e sedução | Flirting and seduction | Coqueteo y seducción | Duplo papel | Média | — |
| 5 | Phone Sex | Música como estímulo | Music as arousal | Música como estímulo | Papel único | Baixa | — |
| 6 | Forehead Kisses | Flores (antolagnia) | Flowers (antholagnia) | Flores (antolagnia) | Duplo papel | Baixa | — |
| 7 | Bunfuck | Olhares sedutores | Eye fucking | Miradas seductoras | Duplo papel | Baixa | — |
| 8 | Docking | Amizade colorida | Friends with benefits | Amistad con beneficios | Papel único | Baixa | — |

### Sensação e Dor Consensual (`grp_sensation_pain` — 7 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Wrestling | Sexo bruto (rough sex) | Rough sex | Sexo duro | Papel único | Alta | — |
| 2 | Pinching | Rasgar roupas | Tearing off clothing | Rasgar la ropa | Duplo papel | Média | — |
| 3 | Pressure points | Figging (gengibre) | Figging (ginger) | Figging (jengibre) | Duplo papel | Média | — |
| 4 | Martial Arts | Pegar pela nuca (scruffing) | Scruffing | Agarrar por la nuca | Papel único | Baixa | — |
| 5 | Abrasion Play | Pontos de pressão | Pressure points | Puntos de presión | Duplo papel | Baixa | — |
| 6 | Figging | Estímulo com substâncias irritantes | Chemical sensation play | Estímulo con sustancias irritantes | Duplo papel | Baixa | — |
| 7 | Moaning | Som dos corpos (plapping) | Plapping (body sounds) | Sonido de los cuerpos (plapping) | Duplo papel | Baixa | — |

### Fluidos corporais (`grp_body_fluids` — 6 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Menophilia | Fetiche por esmegma | Smegma fetish | Fetiche por esmegma | Papel único | Baixa | — |
| 2 | Emetophilia | Sujeira (misofilia) | Mysophilia (dirt) | Suciedad (misofilia) | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 3 | Mysophilia | Flatulência | Flatulence fetish | Flatulencia | Papel único | Baixa | — |
| 4 | Eproctophilia | Flatulência no rosto | Face farting | Flatulencia en la cara | Duplo papel | Baixa | — |
| 5 | Face Farting | Segurar as fezes | Poop desperation | Aguantar las heces | Duplo papel | Baixa | — |
| 6 | Burping Fetish | Queefing | Queefing | Queefing | Papel único | Baixa | — |

### Atração física e fantasia (`grp_attraction_fantasy` — 3 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Microphilia | Inflação (fantasia) | Inflation fantasy | Inflación (fantasía) | Duplo papel | Média | — |
| 2 | Inflation Kink | Cumflation (fantasia) | Cumflation fantasy | Cumflation (fantasía) | Duplo papel | Baixa | — |
| 3 | Cake Sitting | Ouro e riqueza (timofilia) | Gold and wealth (timophilia) | Oro y riqueza (timofilia) | Papel único | Baixa | — |

### Bondage e Contenção (`grp_bondage_restraint` — 2 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Suspension Bondage | Performance com cordas | Rope performance | Espectáculo con cuerdas | Duplo papel | Baixa | RISCO_FISICO_OU_SEGURANCA |
| 2 | Outdoor Bondage | Bondage escondido (em público, sem ninguém notar) | Covert bondage | Bondage oculto | Duplo papel | Baixa | — |

### Práticas de Borda e Alto Risco (RACK) (`grp_breath_edge` — 1 novas práticas)

| # | Termo Kinkverge | pt-BR | en-US | es-ES | Escala | Prioridade | Flags / Notas |
|---:|---|---|---|---|---|---|---|
| 1 | Mindfuck | Sadismo emocional | Emotional sadism | Sadismo emocional | Duplo papel | Média | SENSIBILIDADE_EMOCIONAL |
