# Perguntas de escala que viraram escolha única

Decisões do PO (`2026-12-23`). Nove perguntas da Edição **Completa** deixaram de usar a escala de seis níveis (`type` 3) e passaram a **escolha única** (`type` 0), sem escala e sem dar/receber. A Edição Mínima não tem nenhuma delas e não mudou. `schemaVersion` continua `3.1`.

As oito são elegíveis às respostas padrão do perfil (`profileEligible: true`). `item_safer_sex_barriers` serviu só de referência de formato; em `2026-12-24` passou a múltipla escolha.

> **Nota (`2026-12-25`):** `item_attraction_amputees` ("Pessoas com amputação") foi removida da Edição Completa por decisão do PO (tema sensível e incomum). Era uma das nove; as oito restantes seguem. Respostas salvas e padrões do perfil dela deixam de aparecer e são descartados ao salvar, sem erro.

## Opções aprovadas

A ordem é a de exibição.

### Segurança, Saúde e Aftercare

| Pergunta | ID da opção | pt-BR | en-US | es-ES |
| --- | --- | --- | --- | --- |
| `item_photos_videos` | `opt_pv_no` | Não quero fotos nem vídeos | No photos or videos | No quiero fotos ni vídeos |
| | `opt_pv_private_no_face` | Só uso privado e sem rosto | Private only, no face | Solo uso privado y sin cara |
| | `opt_pv_private_face_agreed` | Só uso privado, rosto se combinado | Private only, face if agreed | Solo uso privado, cara si se acuerda |
| | `opt_pv_agreed` (incluída em `2026-12-24`) | Sim, concordo | Yes, I agree | Sí, estoy de acuerdo |
| | `opt_pv_maybe_talk` | Talvez, quero conversar antes | Maybe, let's talk first | Quizás, quiero hablarlo antes |
| `item_visible_marks` | `opt_vm_none` | Não quero marcas visíveis | No visible marks | No quiero marcas visibles |
| | `opt_vm_covered_only` | Só onde a roupa cobre | Only where clothes cover | Solo donde cubra la ropa |
| | `opt_vm_agreed` | Sim, com acordo antes | Yes, if agreed first | Sí, con acuerdo previo |
| | `opt_vm_maybe_talk` | Talvez, quero conversar antes | Maybe, let's talk first | Quizás, quiero hablarlo antes |
| `item_real_names` | `opt_rn_nickname_only` | Não, só apelido ou nome de cena | No, nicknames or scene names only | No, solo apodo o nombre de escena |
| | `opt_rn_first_name` | Só o primeiro nome | First name only | Solo el nombre de pila |
| | `opt_rn_agreed` (incluída em `2026-12-24`) | Sim, concordo | Yes, I agree | Sí, estoy de acuerdo |
| | `opt_rn_maybe_talk` | Talvez, quero conversar antes | Maybe, let's talk first | Quizás, quiero hablarlo antes |

### Atração física e fantasia

As cinco usam o mesmo trio, com o prefixo da pergunta: `opt_aop` (`item_attraction_older_partners`), `opt_fcr` (`item_fantasy_creatures`), `opt_ftr` (`item_fantasy_transformation`), `opt_ffu` (`item_fantasy_futanari`) e `opt_fvo` (`item_fantasy_vore`).

| Sufixo | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `_no_appeal` | Não me atrai | Doesn't appeal to me | No me atrae |
| `_curious` | Tenho curiosidade | I'm curious | Me da curiosidad |
| `_appeals` | Me atrai | Appeals to me | Me atrae |

## Conversão das respostas antigas (conservadora)

Feita ao carregar (nuvem, autosave local, importação JSON e link compartilhado), só para os oito IDs. A lista e o destino de cada valor ficam num lugar só: `LEGACY_SCALE_CHOICE_MAP`, em [checklist-answer-sanitizer.ts](../../../../frontend/src/app/core/utils/checklist-answer-sanitizer.ts).

| Pergunta | 0 Não se aplica | 1 Limite Rígido | 2 Limite Flexível | 3 Curiosidade | 4 e 5 |
| --- | --- | --- | --- | --- | --- |
| Fotos e vídeos | `optOut` 0 | `opt_pv_no` | `opt_pv_maybe_talk` | `opt_pv_maybe_talk` | descarta |
| Marcas visíveis | `optOut` 0 | `opt_vm_none` | `opt_vm_maybe_talk` | `opt_vm_maybe_talk` | descarta |
| Nomes reais | `optOut` 0 | `opt_rn_nickname_only` | `opt_rn_maybe_talk` | `opt_rn_maybe_talk` | descarta |
| Seis de atração e fantasia | `optOut` 0 | `_no_appeal` | `_no_appeal` | `_curious` | descarta |

- "Não se aplica" vira a recusa de mesmo nome (`optOut` 0), decisão do PO de `2026-12-24` ([OpcoesDeRecusa](../OpcoesDeRecusa/README.md)).
- Se já houver opção ou recusa escolhida, ela prevalece.
- `primaryScale` e `secondaryScale` são sempre removidas.
- Nenhuma resposta afirmativa é criada automaticamente.
- Não se usa `reviewStatus` `Prefilled` (a API o recusa nesse caso) e as respostas não são registradas em log.
- A API continua aceitando a escala antiga nessas perguntas, para não travar o salvamento de um app antigo; ela não conta como respondida.

## Dicas alteradas (texto aprovado pelo PO)

| Pergunta | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `item_photos_videos` | Combine antes quem guarda, onde fica e se o rosto aparece. Compartilhar com outras pessoas exige um novo acordo. | Agree beforehand on who keeps it, where it is stored and whether faces show. Sharing it with anyone else needs a new agreement. | Acuerda antes quién lo guarda, dónde se almacena y si se ve la cara. Compartirlo con otras personas requiere un nuevo acuerdo. |
| `item_visible_marks` | Hematomas, chupões ou vergões que podem aparecer no dia seguinte. Pense em trabalho, família e roupas antes de escolher. | Bruises, hickeys or welts that may show the next day. Think about work, family and clothing before choosing. | Moretones, chupetones o verdugones que pueden verse al día siguiente. Piensa en el trabajo, la familia y la ropa antes de elegir. |
| `item_real_names` | Ser chamado(a) pelo nome real em vez de apelido ou nome de cena. Escolha só o que você quer revelar. | Being called by your real name instead of a nickname or scene name. Choose only what you want to reveal. | Que te llamen por tu nombre real en lugar de un apodo o nombre de escena. Elige solo lo que quieras revelar. |

Em `item_fantasy_creatures`, `item_fantasy_transformation` e `item_fantasy_futanari`, a dica atual ganhou ao fim: "Gostar da fantasia não é um acordo para encená-la." / "Liking the fantasy is not an agreement to act it out." / "Que te guste la fantasía no es un acuerdo para representarla."

## "Tempo máximo de contenção" mudou de grupo

`item_bondage_duration` saiu de **Bondage e Contenção** e foi para o fim de **Segurança, Saúde e Aftercare**. Os UIDs da pergunta e das opções não mudaram, ela continua elegível ao perfil e não há conversão: respostas, rascunhos e padrões do perfil são chaveados pelo ID ou UID, nunca pelo grupo. Na Completa, Segurança passa a ter 9 perguntas e Bondage, 17.

## Implantação e efeitos conhecidos

- **Ordem de deploy: backend antes do frontend.** Um frontend novo contra um backend antigo recebe 400 (`InvalidOption`) ao enviar as opções novas e o autosave trava.
- **Links compartilhados de checklists Completos podem passar a responder 404.** O link continua no ar até o próximo salvamento do checklist. Nesse salvamento, se alguma das nove ficou sem resposta (valor descartado), o checklist volta a "em andamento" e o link responde 404 até a pessoa responder. Aceito pelo PO ao escolher a conversão conservadora.
