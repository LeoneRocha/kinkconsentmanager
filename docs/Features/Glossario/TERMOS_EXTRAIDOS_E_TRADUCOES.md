# Glossário KCM — Termos Extraídos, Traduções e Cruzamento com o Checklist

> **Nota (26/12/2026):** o catálogo vigente é [`glossary-v1.json`](../../../frontend/src/assets/schemas/glossary-v1.json). Este documento é o levantamento original e ainda traz os 4 termos retirados (`attraction-body-types`, `attraction-body-features`, `attraction-hair`, `attraction-older-partners`); textos, aliases e selos podem divergir do catálogo.

> **Fonte de referência extraída:** `https://kinkchecklist.com/glossary` (extração completa em 26/12/2026)
> **Catálogo KCM analisado:** `checklist-v1.json` (9 grupos / 51 itens) e `checklist-v1-complete.json` (14 grupos / 185 itens) + arquivos i18n em `pt-BR`, `en-US` e `es-ES`
> **Idiomas suportados no KCM:** `pt-BR`, `en-US` e `es-ES`

---

## Resumo Estatístico

| Métrica | Quantidade |
|---|---:|
| Categorias extraídas de `kinkchecklist.com/glossary` | **9** |
| Termos extraídos de `kinkchecklist.com/glossary` | **79** |
| Grupos analisados no checklist do KCM (`checklist-v1-complete.json`) | **14** |
| Itens analisados no checklist do KCM (`checklist-v1-complete.json`, inclui os 51 do `checklist-v1.json`) | **185** |
| Itens do checklist do KCM que **já possuem** termo correspondente na referência | **19** |
| Itens do checklist do KCM que **ainda NÃO existem** em `kinkchecklist.com/glossary` | **166** |

### Categorias da Referência (`kinkchecklist.com/glossary`)

| # | `categoryId` (GUID) | `categoryName` (slug) | `en-US` | `pt-BR` | `es-ES` | Termos |
|---:|---|---|---|---|---|---:|
| 1 | `9ebc6b99-abd9-4098-9785-9b29821f9e52` | `foundations` | Foundations | Fundamentos | Fundamentos | 7 |
| 2 | `f6f048ab-d969-47e4-902f-44f31d2ab322` | `roles` | Roles | Papéis (Roles) | Roles | 17 |
| 3 | `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` | `dynamics` | Dynamics | Dinâmicas | Dinámicas | 8 |
| 4 | `5a41f1e5-6540-4fcd-8879-e24301d77221` | `limits-and-negotiation` | Limits & Negotiation | Limites e Negociação | Límites y Negociación | 10 |
| 5 | `82c4f86a-7672-4b65-bf04-23e2cf9d6f4b` | `lists-and-tools` | Lists & Tools | Listas e Ferramentas | Listas y Herramientas | 4 |
| 6 | `2a846e9f-5db2-4f79-a264-fb6d7433c05d` | `states-and-headspace` | States & Headspace | Estados e Headspace | Estados y Headspace | 8 |
| 7 | `aac24ddf-ea60-468c-960d-bd3f9006aef6` | `activities-and-techniques` | Activities & Techniques | Atividades e Técnicas | Actividades y Técnicas | 12 |
| 8 | `0ef16db4-b576-4541-922b-98fc646ba173` | `equipment` | Equipment | Equipamentos e Acessórios | Equipamiento y Accesorios | 7 |
| 9 | `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d` | `communication` | Communication | Comunicação | Comunicación | 6 |

---

## Seção A — Lista Completa Extraída de `https://kinkchecklist.com/glossary` com Traduções (`pt-BR`, `en-US`, `es-ES`)

### A.1 Fundamentos (`foundations`) — 7 termos

- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52`
- **`en-US`:** Foundations — Core concepts and umbrella terms — the vocabulary that everything else builds on.
- **`pt-BR`:** Fundamentos — Conceitos essenciais e termos guarda-chuva — o vocabulário sobre o qual tudo o mais se constrói.
- **`es-ES`:** Fundamentos — Conceptos esenciales y términos generales — el vocabulario sobre el que se construye todo lo demás.

#### 1. BDSM / BDSM
- **`termId`:** `056f3f2a-e0dc-4a8e-b170-99407769b32a`
- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52` (`foundations`)
- **Slug original:** `/glossary/bdsm`
- **Expansão (EN):** Bondage and Discipline, Dominance and Submission, Sadism and Masochism
- **Sinônimos / Aliases (EN):** B/D/S/M, kink, the lifestyle
- **`en-US` (BDSM):** BDSM is an umbrella term for consensual erotic activities involving bondage, discipline, dominance, submission, sadism, and masochism — practiced as a negotiated, mutually agreed dynamic between adults.
- **`pt-BR` (BDSM):** BDSM é um termo guarda-chuva para atividades eróticas consensuais que envolvem bondage, disciplina, dominação, submissão, sadismo e masoquismo — praticadas como uma dinâmica negociada e mutuamente acordada entre adultos.
- **`es-ES` (BDSM):** BDSM es un término paraguas para actividades eróticas consensuadas que involucran bondage, disciplina, dominación, sumisión, sadismo y masoquismo, practicadas como una dinámica negociada y mutuamente acordada entre adultos.

#### 2. Fetiche / Fetish
- **`termId`:** `0120f188-d08b-4062-83f2-ac6e0fa20f7e`
- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52` (`foundations`)
- **Slug original:** `/glossary/fetish`
- **Sinônimos / Aliases (EN):** fetishism, sexual fetish
- **`en-US` (Fetish):** A fetish is an intense or necessary sexual response to a specific object, material, body part, or situation that goes beyond ordinary preference.
- **`pt-BR` (Fetiche):** Um fetiche é uma resposta sexual intensa ou necessária a um objeto, material, parte do corpo ou situação específica que vai além de uma preferência comum.
- **`es-ES` (Fetiche):** Un fetiche es una respuesta sexual intensa o necesaria hacia un objeto, material, parte del cuerpo o situación específica que va más allá de una preferencia común.

#### 3. Kink / Kink
- **`termId`:** `60bed0bd-1ecc-4f0b-8263-5c83394401eb`
- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52` (`foundations`)
- **Slug original:** `/glossary/kink`
- **Sinônimos / Aliases (EN):** kink play, kinkiness
- **`en-US` (Kink):** Kink is any consensual erotic practice outside the cultural mainstream of vanilla sex — including but extending beyond BDSM.
- **`pt-BR` (Kink):** Kink é qualquer prática erótica consensual fora do padrão cultural tradicional do sexo vanilla — incluindo, mas não se limitando ao BDSM.
- **`es-ES` (Kink):** Kink es cualquier práctica erótica consensuada fuera de la norma cultural convencional del sexo vanilla, incluyendo el BDSM pero extendiéndose más allá de él.

#### 4. Munch / Munch
- **`termId`:** `194178cb-79eb-4224-a717-f0d3f54ca32a`
- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52` (`foundations`)
- **Slug original:** `/glossary/munch`
- **Sinônimos / Aliases (EN):** kink munch, BDSM munch, munches
- **`en-US` (Munch):** A munch is a casual social meetup for people interested in kink or BDSM, held in an ordinary public place such as a café, restaurant or bar, with no play involved.
- **`pt-BR` (Munch):** Um munch é um encontro social informal para pessoas interessadas em kink ou BDSM, realizado em um local público comum como um café, restaurante ou bar, sem práticas eróticas envolvidas.
- **`es-ES` (Munch):** Un munch es una reunión social informal para personas interesadas en el kink o el BDSM, celebrada en un lugar público común como una cafetería, restaurante o bar, sin prácticas eróticas.

#### 5. Troca de poder (Power exchange) / Power exchange
- **`termId`:** `f124f0dc-cd9f-46ca-a0bf-2b0e55bdbe3a`
- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52` (`foundations`)
- **Slug original:** `/glossary/power-exchange`
- **Sinônimos / Aliases (EN):** PE, power play, authority exchange
- **`en-US` (Power exchange):** Power exchange is a consensual dynamic in which one partner takes authority or control and the other yields it, in a negotiated scope that both partners define.
- **`pt-BR` (Troca de poder (Power exchange)):** Troca de poder é uma dinâmica consensual na qual uma pessoa assume autoridade ou controle e a outra cede esse controle, dentro de um escopo negociado e definido por ambas as partes.
- **`es-ES` (Intercambio de poder (Power exchange)):** El intercambio de poder es una dinámica consensuada en la que una persona asume autoridad o control y la otra lo cede, dentro de un alcance negociado y definido por ambas partes.

#### 6. Protocolo / Protocol
- **`termId`:** `07ade360-96d9-4cf4-8b07-bd4267a4e770`
- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52` (`foundations`)
- **Slug original:** `/glossary/protocol`
- **Sinônimos / Aliases (EN):** protocols, D/s protocol, dynamic rules
- **`en-US` (Protocol):** Protocol is a set of agreed behaviors, rules, or rituals that give structure and tangible form to a power exchange dynamic.
- **`pt-BR` (Protocolo):** Protocolo é um conjunto de comportamentos, regras ou rituais previamente acordados que dão estrutura e forma tangível a uma dinâmica de troca de poder.
- **`es-ES` (Protocolo):** El protocolo es un conjunto de comportamientos, reglas o rituales acordados que dan estructura y forma tangible a una dinámica de intercambio de poder.

#### 7. Vanilla / Vanilla
- **`termId`:** `ab240484-ce14-461b-aaed-78e0d0b304c9`
- **`categoryId`:** `9ebc6b99-abd9-4098-9785-9b29821f9e52` (`foundations`)
- **Slug original:** `/glossary/vanilla`
- **Sinônimos / Aliases (EN):** vanilla sex, mainstream sex, non-kink
- **`en-US` (Vanilla):** Vanilla describes sex or relationships that don't include kink elements — used as a neutral descriptor for conventional erotic practice, not a judgment.
- **`pt-BR` (Vanilla):** Vanilla descreve sexo ou relacionamentos que não incluem elementos de kink — usado como um descritor neutro para práticas eróticas convencionais, sem juízo de valor.
- **`es-ES` (Vanilla):** Vanilla describe el sexo o las relaciones que no incluyen elementos de kink; se utiliza como un término neutral para la práctica erótica convencional, sin juicio de valor.

### A.2 Papéis (Roles) (`roles`) — 17 termos

- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322`
- **`en-US`:** Roles — The roles partners take within a dynamic, from dominant to submissive to switch.
- **`pt-BR`:** Papéis (Roles) — Os papéis que cada pessoa assume em uma dinâmica, de dominante a submisso(a) e switch.
- **`es-ES`:** Roles — Los roles que las personas asumen dentro de una dinámica, desde dominante hasta sumiso(a) y switch.

#### 8. Bottom (Receptivo) / Bottom
- **`termId`:** `da02ea1e-a830-4ddc-843b-79204207d210`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/bottom`
- **Sinônimos / Aliases (EN):** bottoming, receptive partner
- **`en-US` (Bottom):** A bottom is the physically receptive or receiving partner in a kink scene — the one experiencing sensation, restraint, or guided action — independent of any power exchange dynamic.
- **`pt-BR` (Bottom (Receptivo)):** Bottom é a pessoa fisicamente receptiva em uma cena de kink — quem recebe a sensação, contenção ou ação conduzida — independentemente de existir uma dinâmica de troca de poder.
- **`es-ES` (Bottom (Receptivo)):** Bottom es la persona físicamente receptiva en una escena de kink —quien experimenta la sensación, la sujeción o la acción guiada—, independientemente de cualquier dinámica de intercambio de poder.

#### 9. Brat / Brat
- **`termId`:** `a75f4ad7-651a-45e1-a44b-cf4d3e751275`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/brat`
- **Sinônimos / Aliases (EN):** brat sub, bratty submissive
- **`en-US` (Brat):** A brat is a submissive who deliberately resists, teases, or challenges their dominant partner as a form of engagement — provoking a response rather than offering unquestioning compliance.
- **`pt-BR` (Brat):** Brat é uma pessoa submissa que deliberadamente resiste, provoca ou desafia seu(sua) parceiro(a) dominante como forma de engajamento — buscando provocar uma reação em vez de oferecer obediência imediata.
- **`es-ES` (Brat):** Brat es una persona sumisa que deliberadamente resiste, provoca o desafía a su pareja dominante como forma de interacción, buscando provocar una respuesta en lugar de obedecer sin cuestionar.

#### 10. Brat tamer (Domador de brat) / Brat tamer
- **`termId`:** `237d6d72-baf8-43a8-b79b-201811c33244`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/brat-tamer`
- **Sinônimos / Aliases (EN):** brat-tamer, brat handler
- **`en-US` (Brat tamer):** A brat tamer is a dominant partner who actively enjoys managing a resistant, challenging, or playfully defiant brat — finding the provocation engaging rather than frustrating.
- **`pt-BR` (Brat tamer (Domador de brat)):** Brat tamer é um(a) parceiro(a) dominante que gosta ativamente de lidar com um(a) brat resistente, desafiador(a) ou brincalhão(ona) — achando a provocação estimulante em vez de frustrante.
- **`es-ES` (Brat tamer (Domador de brat)):** Brat tamer es una pareja dominante que disfruta activamente manejando a un(a) brat resistente, desafiante o juguetonamente rebelde, encontrando la provocación atractiva en lugar de frustrante.

#### 11. Daddy (dinâmica Daddy/little) / Daddy (Daddy/little dynamic)
- **`termId`:** `cb4d534c-dcc3-417d-ab2f-61e4b19fe91f`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/daddy`
- **Sinônimos / Aliases (EN):** Daddy Dom, DD, Daddy figure
- **`en-US` (Daddy (Daddy/little dynamic)):** Daddy is a care-giving dominant role in a Daddy/little dynamic — one partner takes a nurturing, protective authority position while the other explores a younger, more carefree headspace, all between consenting adults.
- **`pt-BR` (Daddy (dinâmica Daddy/little)):** Daddy é um papel dominante cuidador em uma dinâmica Daddy/little — uma pessoa assume uma posição de autoridade acolhedora e protetora enquanto a outra explora um estado mental mais jovem e despreocupado, sempre entre adultos consensuais.
- **`es-ES` (Daddy (dinámica Daddy/little)):** Daddy es un rol dominante cuidador en una dinámica Daddy/little: una persona asume una posición de autoridad afectuosa y protectora mientras la otra explora un espacio mental más joven y despreocupado, siempre entre adultos que consienten.

#### 12. Dominante (Dom / Domme) / Dominant
- **`termId`:** `4d517d54-6c52-40c4-a8e9-169ed8acfb00`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/dominant`
- **Sinônimos / Aliases (EN):** dom, domme, D-type, top in power exchange
- **`en-US` (Dominant):** A dominant is the partner who takes the leading, directing, or controlling role in a consensual power exchange dynamic.
- **`pt-BR` (Dominante (Dom / Domme)):** Dominante é a pessoa que assume o papel de liderança, direção ou controle em uma dinâmica consensual de troca de poder.
- **`es-ES` (Dominante (Dom / Domme)):** Dominante es la persona que asume el rol de liderazgo, dirección o control en una dinámica consensuada de intercambio de poder.

#### 13. Little (papel de regressão de idade) / Little (age regression role)
- **`termId`:** `ac1126b1-b627-4b4d-94b6-9397a6d05ca5`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/little`
- **Sinônimos / Aliases (EN):** little, CG/l, caregiver/little, age regression
- **`en-US` (Little (age regression role)):** Little is a role in which a consenting adult accesses a younger, more carefree psychological headspace — typically within a dynamic with a care-giving partner such as a Daddy or Mommy.
- **`pt-BR` (Little (papel de regressão de idade)):** Little é um papel no qual um adulto consensual acessa um estado psicológico mais jovem e despreocupado — normalmente dentro de uma dinâmica com um(a) parceiro(a) cuidador(a) como Daddy ou Mommy.
- **`es-ES` (Little (rol de regresión de edad)):** Little es un rol en el que un adulto que consiente accede a un espacio psicológico más joven y despreocupado, normalmente dentro de una dinámica con una pareja cuidadora como Daddy o Mommy.

#### 14. Masoquista / Masochist
- **`termId`:** `081af4d3-79b3-4944-9736-753fd12c37ea`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/masochist`
- **Sinônimos / Aliases (EN):** masochistic, kink masochist, pain receiver
- **`en-US` (Masochist):** A masochist in kink is someone who experiences genuine pleasure, arousal, or emotional release from consensually receiving intense sensation or pain from a willing partner.
- **`pt-BR` (Masoquista):** No kink, masoquista é alguém que sente prazer genuíno, excitação ou liberação emocional ao receber consensualmente sensações intensas ou dor de um(a) parceiro(a) disposto(a).
- **`es-ES` (Masoquista):** En el kink, masoquista es alguien que experimenta placer genuino, excitación o liberación emocional al recibir de forma consensuada sensaciones intensas o dolor por parte de una pareja dispuesta.

#### 15. Mestre / Mestra (Master) / Master
- **`termId`:** `a5df4f69-b4de-4e71-9276-85c7de6676bd`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/master`
- **Sinônimos / Aliases (EN):** master/slave, M-type, owner
- **`en-US` (Master):** Master is a dominant role title used in high-authority power exchange dynamics, typically in master/slave (M/s) structures involving a deep and often ongoing exchange of control.
- **`pt-BR` (Mestre / Mestra (Master)):** Master é um título de papel dominante usado em dinâmicas de troca de poder de alta autoridade, tipicamente em estruturas Mestre/escravo(a) (M/s) envolvendo uma troca de controle profunda e contínua.
- **`es-ES` (Amo / Ama (Master)):** Master es un título de rol dominante utilizado en dinámicas de intercambio de poder de alta autoridad, típicamente en estructuras Amo/esclavo(a) (M/s) que implican un intercambio de control profundo y continuo.

#### 16. Mommy (dinâmica Mommy/little) / Mommy (Mommy/little dynamic)
- **`termId`:** `924b010d-f636-4262-bd7e-23b5441f6f1c`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/mommy`
- **Sinônimos / Aliases (EN):** Mommy Dom, Mommy Domme, MD
- **`en-US` (Mommy (Mommy/little dynamic)):** Mommy is a nurturing dominant role in a Mommy/little dynamic — one partner takes a warm, protective authority position while the other explores a younger, more carefree headspace, all between consenting adults.
- **`pt-BR` (Mommy (dinâmica Mommy/little)):** Mommy é um papel dominante acolhedor em uma dinâmica Mommy/little — uma pessoa assume uma posição de autoridade calorosa e protetora enquanto a outra explora um estado mental mais jovem e despreocupado, sempre entre adultos consensuais.
- **`es-ES` (Mommy (dinámica Mommy/little)):** Mommy es un rol dominante afectuoso en una dinámica Mommy/little: una persona asume una posición de autoridad cálida y protectora mientras la otra explora un espacio mental más joven y despreocupado, siempre entre adultos que consienten.

#### 17. Primal / Primal (kink)
- **`termId`:** `3c4b2a2a-561f-4d88-98c7-28e878c92404`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/primal`
- **Sinônimos / Aliases (EN):** primal play, primal instinct, primal top, primal bottom
- **`en-US` (Primal (kink)):** Primal is a kink dynamic in which partners engage from a raw, instinct-driven place — stripping away formality and protocol to access a more animal, visceral form of power exchange.
- **`pt-BR` (Primal):** Primal é uma dinâmica de kink em que os(as) parceiros(as) se conectam a partir de um lugar bruto e instintivo — deixando de lado formalidades e protocolos para acessar uma forma mais visceral e animal de troca de poder.
- **`es-ES` (Primal):** Primal es una dinámica de kink en la que las personas se relacionan desde un lugar crudo e instintivo, dejando atrás la formalidad y el protocolo para acceder a una forma más visceral y animal de intercambio de poder.

#### 18. Rigger / Rigger
- **`termId`:** `399513ad-4f5e-4d0d-9a5d-f59b10b8cfd5`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/rigger`
- **Sinônimos / Aliases (EN):** rope top, rope rigger, rigger kink
- **`en-US` (Rigger):** In kink, a rigger is the person who ties a partner with rope in rope bondage or shibari; the partner being tied is the rope bottom or rope bunny.
- **`pt-BR` (Rigger):** No kink, rigger é a pessoa que amarra o(a) parceiro(a) com cordas no bondage com cordas ou shibari; quem é amarrado(a) costuma ser chamado(a) de rope bottom ou rope bunny.
- **`es-ES` (Rigger):** En el kink, rigger es la persona que ata a su pareja con cuerdas en el bondage con cuerdas o shibari; quien recibe las ataduras suele llamarse rope bottom o rope bunny.

#### 19. Rope bunny / Rope bunny
- **`termId`:** `ff171a92-fc49-4538-8e4b-767c4dc3f158`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/rope-bunny`
- **Sinônimos / Aliases (EN):** rope bottom, rope model, rope bunnies
- **`en-US` (Rope bunny):** A rope bunny is a person who enjoys being tied up with rope, the receiving partner in rope bondage or shibari.
- **`pt-BR` (Rope bunny):** Rope bunny é a pessoa que aprecia ser amarrada com cordas, atuando como a parte receptiva em práticas de bondage com cordas ou shibari.
- **`es-ES` (Rope bunny):** Rope bunny es la persona que disfruta ser atada con cuerdas, es decir, la parte receptiva en el bondage con cuerdas o shibari.

#### 20. Sádico(a) / Sadist
- **`termId`:** `88b2f151-038e-4509-b2a2-c44bd95f768d`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/sadist`
- **Sinônimos / Aliases (EN):** sadistic, kink sadist, consensual sadist
- **`en-US` (Sadist):** A sadist in kink is someone who experiences genuine pleasure, arousal, or satisfaction from consensually inflicting intense sensation or pain on a willing partner.
- **`pt-BR` (Sádico(a)):** No kink, sádico(a) é alguém que sente prazer genuíno, excitação ou satisfação ao aplicar consensualmente sensações intensas ou dor em um(a) parceiro(a) disposto(a).
- **`es-ES` (Sádico(a)):** En el kink, sádico(a) es alguien que experimenta placer genuino, excitación o satisfacción al infligir de forma consensuada sensaciones intensas o dolor a una pareja dispuesta.

#### 21. Escravo(a) (Slave) / Slave (kink)
- **`termId`:** `83aa303f-3443-4998-a070-b5976e74706e`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/slave`
- **Sinônimos / Aliases (EN):** slave, kink slave, consensual slave
- **`en-US` (Slave (kink)):** A slave in kink is a person who consensually gives a partner near-total authority over them, usually within a Master/slave or Total Power Exchange dynamic.
- **`pt-BR` (Escravo(a) (Slave)):** No kink, slave é a pessoa que consensualmente concede a um(a) parceiro(a) autoridade quase total sobre si, geralmente dentro de uma dinâmica Mestre/escravo(a) (M/s) ou de Troca Total de Poder (TPE).
- **`es-ES` (Esclavo(a) (Slave)):** En el kink, slave es la persona que consensuadamente cede a una pareja una autoridad casi total sobre sí misma, generalmente dentro de una dinámica Amo/esclavo(a) (M/s) o de Intercambio Total de Poder (TPE).

#### 22. Submisso(a) (Sub) / Submissive
- **`termId`:** `c310fc07-1691-44c3-af5f-b12159edaf3f`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/submissive`
- **Sinônimos / Aliases (EN):** sub, s-type, bottom in power exchange
- **`en-US` (Submissive):** A submissive is the partner who yields authority or control in a consensual power exchange dynamic, by their own choice and within negotiated boundaries.
- **`pt-BR` (Submisso(a) (Sub)):** Submisso(a) é a pessoa que cede autoridade ou controle em uma dinâmica consensual de troca de poder, por escolha própria e dentro de limites negociados.
- **`es-ES` (Sumiso(a) (Sub)):** Sumiso(a) es la persona que cede autoridad o control en una dinámica consensuada de intercambio de poder, por elección propia y dentro de límites negociados.

#### 23. Switch / Switch
- **`termId`:** `f93c6c1f-30f7-443b-a274-76b534c3e313`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/switch`
- **Sinônimos / Aliases (EN):** switching, verse, switchable
- **`en-US` (Switch):** A switch is someone who moves between dominant and submissive roles, or between top and bottom roles, depending on context, partner, or their own state.
- **`pt-BR` (Switch):** Switch é alguém que transita entre papéis dominantes e submissos, ou entre papéis de top e bottom, dependendo do contexto, da pessoa parceira ou do próprio estado emocional.
- **`es-ES` (Switch):** Switch es alguien que alterna entre roles dominantes y sumisos, o entre roles de top y bottom, según el contexto, la pareja o su propio estado.

#### 24. Top (Ativo) / Top
- **`termId`:** `cbc34e62-551b-4df9-8e5e-f6f223d9f29b`
- **`categoryId`:** `f6f048ab-d969-47e4-902f-44f31d2ab322` (`roles`)
- **Slug original:** `/glossary/top`
- **Sinônimos / Aliases (EN):** topping, active partner
- **`en-US` (Top):** A top is the physically active or giving partner in a kink scene — the one applying sensation, restraint, or action — independent of any power exchange dynamic.
- **`pt-BR` (Top (Ativo)):** Top é a pessoa fisicamente ativa ou aplicadora em uma cena de kink — quem conduz a sensação, a contenção ou a ação — independentemente de existir uma dinâmica de troca de poder.
- **`es-ES` (Top (Activo)):** Top es la persona físicamente activa o que aplica la acción en una escena de kink —quien administra la sensación, la sujeción o el estímulo—, independientemente de cualquier dinámica de intercambio de poder.

### A.3 Dinâmicas (`dynamics`) — 8 termos

- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802`
- **`en-US`:** Dynamics — The structures and relationships that define how power is negotiated and held over time.
- **`pt-BR`:** Dinâmicas — As estruturas e relações que definem como o poder é negociado e mantido ao longo do tempo.
- **`es-ES`:** Dinámicas — Las estructuras y relaciones que definen cómo se negocia y sostiene el poder a lo largo del tiempo.

#### 25. Dinâmica 24/7 / 24/7 dynamic
- **`termId`:** `b75684c0-5fd5-4181-b677-37384198cf4f`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/twenty-four-seven`
- **Sinônimos / Aliases (EN):** 24/7, 247, always-on dynamic, continuous dynamic
- **`en-US` (24/7 dynamic):** A 24/7 dynamic is a power exchange arrangement that operates continuously rather than only during negotiated scenes — the roles and relational structure persist through daily life, not just during designated kink time.
- **`pt-BR` (Dinâmica 24/7):** Uma dinâmica 24/7 é um acordo de troca de poder que opera continuamente, em vez de acontecer apenas em cenas negociadas — os papéis e a estrutura relacional persistem no dia a dia.
- **`es-ES` (Dinámica 24/7):** Una dinámica 24/7 es un acuerdo de intercambio de poder que funciona de manera continua y no solo durante escenas negociadas: los roles y la estructura relacional persisten en la vida cotidiana.

#### 26. Prática casual (Casual play) / Casual play
- **`termId`:** `a54d959b-a23d-44b2-999d-2c9b66450740`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/casual-play`
- **Sinônimos / Aliases (EN):** play partner, play date, casual kink
- **`en-US` (Casual play):** Casual play refers to consensual kink or BDSM activity between people who don't have an ongoing committed dynamic — the play happens without a structured or defined ongoing relationship.
- **`pt-BR` (Prática casual (Casual play)):** Prática casual refere-se a atividades consensuais de kink ou BDSM entre pessoas que não mantêm uma dinâmica fixa de compromisso — o encontro ocorre sem uma relação contínua estruturada.
- **`es-ES` (Juego casual (Casual play)):** El juego casual se refiere a actividades consensuadas de kink o BDSM entre personas que no mantienen una dinámica comprometida continua; el encuentro sucede sin una relación estructurada permanente.

#### 27. D/s (Dominação e Submissão) / D/s
- **`termId`:** `f1c69a39-8c13-410c-bb58-c4019342084e`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/d-s`
- **Expansão (EN):** Dominance and Submission
- **Sinônimos / Aliases (EN):** D/s dynamic, dominance and submission, dom/sub
- **`en-US` (D/s):** D/s (Dominance and Submission) is a consensually negotiated power dynamic in which one partner takes a leading or controlling role and the other takes a yielding or receptive role.
- **`pt-BR` (D/s (Dominação e Submissão)):** D/s (Dominação e Submissão) é uma dinâmica de poder negociada consensualmente na qual uma pessoa assume um papel de liderança ou controle e a outra assume um papel receptivo ou de entrega.
- **`es-ES` (D/s (Dominación y Sumisión)):** D/s (Dominación y Sumisión) es una dinámica de poder negociada consensuadamente en la que una persona asume un rol de liderazgo o control y la otra un rol receptivo o de entrega.

#### 28. LPE (Troca de Baixo Protocolo) / LPE
- **`termId`:** `4b2dc00c-2da1-4d4b-8cfa-f71005f20cb1`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/lpe`
- **Expansão (EN):** Low-Protocol Exchange
- **Sinônimos / Aliases (EN):** Low-Protocol Exchange, low protocol, low-protocol dynamic
- **`en-US` (LPE):** LPE (Low-Protocol Exchange) is a form of consensual power exchange that involves minimal formal structure, few or no required rituals, and a more relaxed expression of dominant and submissive roles.
- **`pt-BR` (LPE (Troca de Baixo Protocolo)):** LPE (Low-Protocol Exchange) é uma forma de troca de poder consensual com estrutura formal mínima, poucos ou nenhum ritual obrigatório e uma expressão mais relaxada dos papéis dominante e submisso.
- **`es-ES` (LPE (Intercambio de Bajo Protocolo)):** LPE (Low-Protocol Exchange) es una forma de intercambio de poder consensuado que implica una estructura formal mínima, pocos o ningún ritual obligatorio y una expresión más relajada de los roles dominante y sumiso.

#### 29. M/s (Mestre e escravo) / M/s
- **`termId`:** `06aab886-5a51-4ee1-83e5-0a9aee5ada1f`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/m-s`
- **Expansão (EN):** Master and slave
- **Sinônimos / Aliases (EN):** Ms dynamic, Master slave, Master/slave
- **`en-US` (M/s):** M/s (Master and slave) is a high-structure form of consensual power exchange in which one partner holds a position of ongoing authority and the other consensually operates within that authority as a defining aspect of the relationship.
- **`pt-BR` (M/s (Mestre e escravo)):** M/s (Master and slave) é uma forma de troca de poder consensual de alta estrutura na qual uma pessoa exerce autoridade contínua e a outra opera consensualmente dentro dessa autoridade como aspecto central da relação.
- **`es-ES` (M/s (Amo y esclavo)):** M/s (Master and slave) es una forma muy estructurada de intercambio de poder consensuado en la que una persona mantiene autoridad continua y la otra opera consensuadamente dentro de esa autoridad como rasgo central de la relación.

#### 30. Parceiro(a) primário(a) / Primary partner
- **`termId`:** `b38c43b2-4ba6-4f89-90f0-991298e24d47`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/primary-partner`
- **Sinônimos / Aliases (EN):** primary, anchor partner, primary relationship
- **`en-US` (Primary partner):** In the context of non-monogamous or polyamorous relationships, a primary partner is the person with whom someone shares their deepest commitment, shared life structures, or primary kink dynamic — as distinct from secondary, play, or casual connections.
- **`pt-BR` (Parceiro(a) primário(a)):** Em relacionamentos não monogâmicos ou poliamorosos, parceiro(a) primário(a) é a pessoa com quem se compartilha o compromisso mais profundo, estruturas de vida em comum ou a dinâmica principal de kink — em contraste com conexões secundárias ou casuais.
- **`es-ES` (Pareja primaria):** En relaciones no monógamas o poliamorosas, la pareja primaria es la persona con quien se comparte el mayor compromiso, estructuras de vida compartidas o la dinámica principal de kink, a diferencia de vínculos secundarios o casuales.

#### 31. Dinâmica apenas em cena (Scene-only) / Scene-only dynamic
- **`termId`:** `9c21eb9a-f7b7-4854-b266-ac5462b44964`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/scene-only`
- **Sinônimos / Aliases (EN):** scene-based dynamic, scene-only, in-scene only
- **`en-US` (Scene-only dynamic):** A scene-only dynamic is a power exchange arrangement where roles and authority exist only during a negotiated scene, with both partners returning to equal footing when the scene ends.
- **`pt-BR` (Dinâmica apenas em cena (Scene-only)):** Uma dinâmica apenas em cena é um acordo de troca de poder no qual os papéis e a autoridade existem somente durante uma cena negociada, retornando à igualdade assim que a cena termina.
- **`es-ES` (Dinámica solo en escena (Scene-only)):** Una dinámica solo en escena es un acuerdo de intercambio de poder en el que los roles y la autoridad existen únicamente durante una escena negociada, volviendo a un plano de igualdad cuando la escena termina.

#### 32. TPE (Troca Total de Poder) / TPE
- **`termId`:** `24c61914-cc1f-4f13-9363-99e85ad67799`
- **`categoryId`:** `ea3ef082-d95f-4ae6-83e0-aa2cecce9802` (`dynamics`)
- **Slug original:** `/glossary/tpe`
- **Expansão (EN):** Total Power Exchange
- **Sinônimos / Aliases (EN):** Total Power Exchange, total authority transfer
- **`en-US` (TPE):** TPE (Total Power Exchange) is a form of consensual power exchange in which one partner holds authority across all areas of the relationship, not just during scenes or in specific domains.
- **`pt-BR` (TPE (Troca Total de Poder)):** TPE (Total Power Exchange) é uma forma de troca de poder consensual na qual uma pessoa detém autoridade em todas as áreas do relacionamento, e não apenas durante cenas ou domínios específicos.
- **`es-ES` (TPE (Intercambio Total de Poder)):** TPE (Total Power Exchange) es una forma de intercambio de poder consensuado en la que una persona ostenta autoridad en todas las áreas de la relación, no solo durante escenas o ámbitos específicos.

### A.4 Limites e Negociação (`limits-and-negotiation`) — 10 termos

- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221`
- **`en-US`:** Limits & Negotiation — The negotiation layer — what is on the table, what is not, and how those boundaries are communicated.
- **`pt-BR`:** Limites e Negociação — A camada de negociação — o que está em jogo, o que está fora de cogitação e como esses limites são comunicados.
- **`es-ES`:** Límites y Negociación — La capa de negociación — qué está sobre la mesa, qué está descartado y cómo se comunican esos límites.

#### 33. Aftercare (Cuidados pós-cena) / Aftercare
- **`termId`:** `754b8bc7-76e8-413c-bfea-c17f6fdadb92`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/aftercare`
- **Sinônimos / Aliases (EN):** post-scene care, scene aftercare
- **`en-US` (Aftercare):** Aftercare is the care and reconnection that follows a kink scene — a deliberate period of attending to both partners' physical and emotional states as they return to baseline.
- **`pt-BR` (Aftercare (Cuidados pós-cena)):** Aftercare é o cuidado e a reconexão que acontecem logo após uma cena de kink — um momento intencional para acolher os estados físicos e emocionais de todas as pessoas envolvidas no retorno à linha de base.
- **`es-ES` (Aftercare (Cuidados post-escena)):** El aftercare es el cuidado y la reconexión que siguen a una escena de kink: un periodo deliberado para atender el estado físico y emocional de todas las personas involucradas mientras regresan a su línea base.

#### 34. CNC (Não Consentimento Consensual) / CNC
- **`termId`:** `3800fa71-9fe6-4614-9e2d-35a5334814ce`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/cnc`
- **Expansão (EN):** Consensual Non-Consent
- **Sinônimos / Aliases (EN):** consensual non-consent, C/NC, ravishment play
- **`en-US` (CNC):** CNC (Consensual Non-Consent) is a kink practice in which partners negotiate and consent in advance to scenes that simulate non-consensual scenarios — the non-consent is fictional; the consent framing the scene is real and explicit.
- **`pt-BR` (CNC (Não Consentimento Consensual)):** CNC (Consensual Non-Consent) é uma prática de kink na qual os(as) parceiros(as) negociam e consentem antecipadamente cenas que simulam cenários não consensuais — o não consentimento é encenado; o consentimento que enquadra a cena é real e explícito.
- **`es-ES` (CNC (No Consentimiento Consensuado)):** CNC (Consensual Non-Consent) es una práctica de kink en la que las personas negocian y consienten previamente escenas que simulan situaciones no consensuadas: la falta de consentimiento es ficticia, mientras que el consentimiento que enmarca la escena es real y explícito.

#### 35. Limite rígido (Hard limit) / Hard limit
- **`termId`:** `5904b2fe-dc59-443c-90fb-a8a411b20e4c`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/hard-limit`
- **Sinônimos / Aliases (EN):** hard no, absolute limit
- **`en-US` (Hard limit):** A hard limit is a pre-negotiated boundary on a specific activity that is entirely off the table — before, during, and regardless of any scene.
- **`pt-BR` (Limite rígido (Hard limit)):** Um limite rígido é uma fronteira previamente negociada sobre uma atividade específica que está totalmente fora de cogitação — antes, durante e independentemente de qualquer cena.
- **`es-ES` (Límite duro (Hard limit)):** Un límite duro es una frontera negociada previamente respecto a una actividad específica que está completamente descartada, antes, durante y al margen de cualquier escena.

#### 36. Negociação / Negotiation (kink)
- **`termId`:** `65c1214e-9a13-4a01-ade3-762e00dddf9f`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/negotiation`
- **Sinônimos / Aliases (EN):** scene negotiation, kink negotiation
- **`en-US` (Negotiation (kink)):** Negotiation in kink is the pre-scene (or pre-dynamic) conversation in which partners establish what is in play, what is off the table, and what safety infrastructure will be in place.
- **`pt-BR` (Negociação):** Negociação no kink é a conversa pré-cena (ou pré-dinâmica) na qual os(as) parceiros(as) definem o que está em jogo, o que está fora dos limites e qual estrutura de segurança será usada.
- **`es-ES` (Negociación):** La negociación en el kink es la conversación previa a una escena (o dinámica) en la que las personas establecen qué está incluido, qué queda fuera y qué medidas de seguridad estarán vigentes.

#### 37. RACK (Kink Consensual Consciente de Riscos) / RACK
- **`termId`:** `1d9b92b9-2106-457f-9782-4b1382a4bf4b`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/rack`
- **Expansão (EN):** Risk-Aware Consensual Kink
- **Sinônimos / Aliases (EN):** risk-aware consensual kink
- **`en-US` (RACK):** RACK (Risk-Aware Consensual Kink) is an ethical framework that holds that no kink is entirely without risk, and requires partners to identify and explicitly accept specific risks rather than assume an activity is simply safe.
- **`pt-BR` (RACK (Kink Consensual Consciente de Riscos)):** RACK (Risk-Aware Consensual Kink) é um princípio ético que reconhece que nenhuma prática é totalmente isenta de risco, exigindo que os(as) parceiros(as) identifiquem e aceitem explicitamente riscos específicos em vez de presumir segurança absoluta.
- **`es-ES` (RACK (Kink Consensuado Consciente del Riesgo)):** RACK (Risk-Aware Consensual Kink) es un marco ético que sostiene que ninguna práctica de kink está totalmente exenta de riesgo y exige que las personas identifiquen y acepten explícitamente riesgos específicos en lugar de asumir que una actividad es simplemente segura.

#### 38. Safeword (Palavra de segurança) / Safeword
- **`termId`:** `6e1d43b9-ca55-46df-befd-f3df8d732a83`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/safeword`
- **Sinônimos / Aliases (EN):** safe word, scene stop signal
- **`en-US` (Safeword):** A safeword is an agreed-upon word that immediately stops or pauses a kink scene, regardless of context, intensity, or roleplay.
- **`pt-BR` (Safeword (Palavra de segurança)):** Safeword é uma palavra previamente combinada que interrompe ou pausa imediatamente uma cena de kink, independentemente do contexto, da intensidade ou do roleplay.
- **`es-ES` (Safeword (Palabra de seguridad)):** Una safeword es una palabra acordada de antemano que detiene o pausa de inmediato una escena de kink, sin importar el contexto, la intensidad o el roleplay.

#### 39. Cena (Scene) / Scene (kink)
- **`termId`:** `7cb4d13e-d287-4793-9cb4-657e8d2bf881`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/scene`
- **Sinônimos / Aliases (EN):** kink scene, play scene
- **`en-US` (Scene (kink)):** A scene is a bounded, negotiated period of kink activity with a defined beginning, middle, and end — distinct from the rest of a couple's life together.
- **`pt-BR` (Cena (Scene)):** Uma cena é um período delimitado e negociado de prática de kink com início, meio e fim definidos — separado do restante da rotina do casal.
- **`es-ES` (Escena (Scene)):** Una escena es un periodo acotado y negociado de práctica de kink con un inicio, desarrollo y cierre definidos, diferenciado del resto de la vida cotidiana de la pareja.

#### 40. Limite flexível (Soft limit) / Soft limit
- **`termId`:** `28cac41b-a82a-46bf-b53c-34f5d677675f`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/soft-limit`
- **Sinônimos / Aliases (EN):** soft no, conditional limit
- **`en-US` (Soft limit):** A soft limit is an activity that is currently off the table but remains open to future negotiation — typically under specific conditions, with greater trust, or with more experience.
- **`pt-BR` (Limite flexível (Soft limit)):** Um limite flexível é uma atividade que está fora de cogitação no momento, mas permanece aberta a negociação futura — normalmente sob condições específicas, com maior confiança ou mais experiência.
- **`es-ES` (Límite blando (Soft limit)):** Un límite blando es una actividad que actualmente está descartada, pero que sigue abierta a negociación futura, por lo general bajo condiciones específicas, con mayor confianza o con más experiencia.

#### 41. SSC (Seguro, São e Consensual) / SSC
- **`termId`:** `5db36d02-62ec-4f05-afdf-ba9eb361e4c3`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/ssc`
- **Expansão (EN):** Safe, Sane, and Consensual
- **Sinônimos / Aliases (EN):** safe sane and consensual
- **`en-US` (SSC):** SSC (Safe, Sane, and Consensual) is an ethical framework for kink practice that holds that activity should meet three conditions: it should be physically and psychologically safe, conducted in a mentally sound state, and fully consented to by all involved.
- **`pt-BR` (SSC (Seguro, São e Consensual)):** SSC (Safe, Sane, and Consensual) é um princípio ético do kink segundo o qual toda prática deve atender a três condições: ser física e psicologicamente segura, conduzida em estado mental saudável e plenamente consentida por todos os envolvidos.
- **`es-ES` (SSC (Seguro, Sano y Consensuado)):** SSC (Safe, Sane, and Consensual) es un marco ético del kink que sostiene que toda actividad debe cumplir tres condiciones: ser física y psicológicamente segura, realizarse en un estado mental sano y contar con el consentimiento pleno de todas las personas involucradas.

#### 42. Sistema semáforo (Traffic light system) / Traffic light system
- **`termId`:** `abe53070-e535-4b24-a126-2d82fedf1284`
- **`categoryId`:** `5a41f1e5-6540-4fcd-8879-e24301d77221` (`limits-and-negotiation`)
- **Slug original:** `/glossary/traffic-light-system`
- **Sinônimos / Aliases (EN):** green/yellow/red, traffic light safewords
- **`en-US` (Traffic light system):** The traffic light system is a three-signal safeword framework — green, yellow, red — that gives partners more granular communication during a scene than a single stop word.
- **`pt-BR` (Sistema semáforo (Traffic light system)):** O sistema semáforo é um modelo de safeword em três sinais — verde, amarelo e vermelho — que oferece comunicação mais granular durante a cena do que uma única palavra de parada.
- **`es-ES` (Sistema semáforo (Traffic light system)):** El sistema semáforo es un marco de palabras de seguridad de tres señales —verde, amarillo y rojo— que permite una comunicación más matizada durante la escena que una sola palabra de detención.

### A.5 Listas e Ferramentas (`lists-and-tools`) — 4 termos

- **`categoryId`:** `82c4f86a-7672-4b65-bf04-23e2cf9d6f4b`
- **`en-US`:** Lists & Tools — Structured lists, frameworks, and instruments used to negotiate and track preferences.
- **`pt-BR`:** Listas e Ferramentas — Listas estruturadas, frameworks e instrumentos usados para negociar e mapear preferências.
- **`es-ES`:** Listas y Herramientas — Listas estructuradas, marcos e instrumentos utilizados para negociar y registrar preferencias.

#### 43. Aplicar vs. Receber (Give vs Receive) / Give vs Receive (rating axis)
- **`termId`:** `efb0bad2-09a2-4a19-ad25-be9eb703e81f`
- **`categoryId`:** `82c4f86a-7672-4b65-bf04-23e2cf9d6f4b` (`lists-and-tools`)
- **Slug original:** `/glossary/give-vs-receive`
- **`en-US` (Give vs Receive (rating axis)):** Give vs Receive is a dual-rating axis used in kink checklists where each activity is rated separately for being on the giving end and the receiving end — because interest in one side does not imply interest in the other.
- **`pt-BR` (Aplicar vs. Receber (Give vs Receive)):** Aplicar vs. Receber é um eixo duplo de avaliação em checklists de kink onde cada atividade é pontuada separadamente para quem aplica e para quem recebe — pois gostar de um lado não implica gostar do outro.
- **`es-ES` (Dar vs. Recibir (Give vs Receive)):** Dar vs. Recibir es un eje doble de valoración en checklists de kink donde cada actividad se evalúa por separado para dar y para recibir, ya que el interés en un rol no implica interés en el otro.

#### 44. Escala Hard Yes / Hell No / Hard Yes / Hell No scale
- **`termId`:** `c6f42205-ef58-4181-b953-561340734641`
- **`categoryId`:** `82c4f86a-7672-4b65-bf04-23e2cf9d6f4b` (`lists-and-tools`)
- **Slug original:** `/glossary/hard-yes-hell-no-scale`
- **Sinônimos / Aliases (EN):** five-point kink scale
- **`en-US` (Hard Yes / Hell No scale):** The Hard Yes / Hell No scale is a five-point rating system used in some kink checklists to capture more nuanced responses than a simple yes or no — from strong enthusiasm to strong refusal.
- **`pt-BR` (Escala Hard Yes / Hell No):** A escala Hard Yes / Hell No é um sistema de avaliação de cinco pontos usado em alguns checklists de kink para captar nuances maiores do que um simples sim ou não — do entusiasmo forte à recusa absoluta.
- **`es-ES` (Escala Hard Yes / Hell No):** La escala Hard Yes / Hell No es un sistema de valoración de cinco puntos utilizado en algunos checklists de kink para captar matices más allá de un simple sí o no, desde entusiasmo firme hasta rechazo absoluto.

#### 45. Checklist de Kink (Kink checklist) / Kink checklist
- **`termId`:** `2eb51a73-0f78-4b4b-a782-efbd8da52053`
- **`categoryId`:** `82c4f86a-7672-4b65-bf04-23e2cf9d6f4b` (`lists-and-tools`)
- **Slug original:** `/glossary/kink-checklist`
- **Sinônimos / Aliases (EN):** BDSM checklist, kink inventory, activity checklist
- **`en-US` (Kink checklist):** A kink checklist is a negotiation tool that maps a couple's interests across a structured list of kink activities, typically with more granular ratings than a simple yes/no/maybe — covering interest level, experience, and giving versus receiving preferences.
- **`pt-BR` (Checklist de Kink (Kink checklist)):** Um checklist de kink é uma ferramenta de negociação que mapeia os interesses de um casal em uma lista estruturada de práticas, geralmente com escalas mais detalhadas do que sim/não/talvez — cobrindo interesse, experiência e preferências de aplicar ou receber.
- **`es-ES` (Checklist de Kink (Kink checklist)):** Un checklist de kink es una herramienta de negociación que mapea los intereses de una pareja a través de una lista estructurada de actividades, normalmente con escalas más detalladas que sí/no/quizás, cubriendo nivel de interés, experiencia y preferencias de dar o recibir.

#### 46. Lista Sim/Não/Talvez (Yes/No/Maybe list) / Yes/No/Maybe list
- **`termId`:** `5db19c79-bb97-468a-bf84-c3cd0d5a842c`
- **`categoryId`:** `82c4f86a-7672-4b65-bf04-23e2cf9d6f4b` (`lists-and-tools`)
- **Slug original:** `/glossary/yes-no-maybe-list`
- **Sinônimos / Aliases (EN):** YNM list, yes no maybe, YNM
- **`en-US` (Yes/No/Maybe list):** A Yes/No/Maybe list is a negotiation tool in which each partner privately rates a set of kink activities as yes (interested), no (off the table), or maybe (open to discussion), then both partners compare their responses to find shared interests.
- **`pt-BR` (Lista Sim/Não/Talvez (Yes/No/Maybe list)):** Uma lista Sim/Não/Talvez é uma ferramenta de negociação em que cada pessoa avalia privadamente um conjunto de práticas como sim (interesse), não (fora de cogitação) ou talvez (aberto a conversa), comparando depois as respostas para descobrir interesses em comum.
- **`es-ES` (Lista Sí/No/Quizás (Yes/No/Maybe list)):** Una lista Sí/No/Quizás es una herramienta de negociación en la que cada persona valora en privado un conjunto de prácticas como sí (interés), no (descartado) o quizás (abierto a diálogo), para luego comparar respuestas y hallar intereses compartidos.

### A.6 Estados e Headspace (`states-and-headspace`) — 8 termos

- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d`
- **`en-US`:** States & Headspace — Altered psychological states that can occur during or after a scene, and the headspace that surrounds kink.
- **`pt-BR`:** Estados e Headspace — Estados psicológicos alterados que podem ocorrer durante ou após uma cena, e o estado mental que envolve o kink.
- **`es-ES`:** Estados y Headspace — Estados psicológicos alterados que pueden ocurrir durante o después de una escena, y el espacio mental en torno al kink.

#### 47. Dom drop / Dom drop
- **`termId`:** `c45b5ab8-db57-4de8-846d-4882d46163f0`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/dom-drop`
- **Sinônimos / Aliases (EN):** dominant drop, top drop
- **`en-US` (Dom drop):** Dom drop is the emotional and physical low that dominant or top partners can experience after a kink scene, caused by the same neurochemical rebalancing that creates sub drop.
- **`pt-BR` (Dom drop):** Dom drop é a queda emocional e física que parceiros(as) dominantes ou tops podem sentir após uma cena intensa de kink, causada pelo mesmo reequilíbrio neuroquímico que gera o sub drop.
- **`es-ES` (Dom drop):** Dom drop es el bajón emocional y físico que pueden experimentar las personas dominantes o tops después de una escena intensa de kink, provocado por el mismo reajuste neuroquímico que causa el sub drop.

#### 48. Edge (Limite / Limiar) / Edge (kink)
- **`termId`:** `186cb74d-c81a-42bf-8a15-9313d378a573`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/edge`
- **`en-US` (Edge (kink)):** Edge has two related but distinct meanings in kink: the threshold of orgasm used in edging and tease-and-denial play, and the outer boundary of a person's comfort or safety in high-risk activities.
- **`pt-BR` (Edge (Limite / Limiar)):** Edge tem dois significados relacionados mas distintos no kink: o limiar do orgasmo usado no edging e no tease-and-denial, e a fronteira externa de conforto ou segurança em práticas de alto risco.
- **`es-ES` (Edge (Umbral / Borde)):** Edge tiene dos significados relacionados pero distintos en el kink: el umbral del orgasmo utilizado en el edging y el tease-and-denial, y la frontera externa de comodidad o seguridad en actividades de alto riesgo.

#### 49. Edging (Controle pré-clímax) / Edging
- **`termId`:** `5722bdd3-d562-408f-956f-32d9fd286733`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/edging`
- **`en-US` (Edging):** Edging is the practice of repeatedly bringing a partner to the threshold of orgasm and withdrawing stimulation before climax — used in tease-and-denial, orgasm control, and extended arousal play.
- **`pt-BR` (Edging (Controle pré-clímax)):** Edging é a prática de levar repetidamente o(a) parceiro(a) até o limiar do orgasmo e retirar o estímulo antes do clímax — usada em jogos de provocação e negação, controle de orgasmo e excitação prolongada.
- **`es-ES` (Edging (Control previo al clímax)):** Edging es la práctica de llevar repetidamente a la pareja hasta el umbral del orgasmo y retirar la estimulación antes del clímax; se usa en juegos de provocación y negación, control del orgasmo y excitación prolongada.

#### 50. Headspace (Estado mental) / Headspace (kink)
- **`termId`:** `3901df80-c37e-48c5-900f-99e4a4cfcfff`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/headspace`
- **`en-US` (Headspace (kink)):** Headspace refers to the particular mental and emotional frame a person inhabits during a kink scene — including the role, mood, or psychological state they are operating from.
- **`pt-BR` (Headspace (Estado mental)):** Headspace refere-se ao enquadramento mental e emocional específico que uma pessoa habita durante uma cena de kink — incluindo o papel, o humor ou o estado psicológico em que está operando.
- **`es-ES` (Headspace (Espacio mental)):** Headspace se refiere al marco mental y emocional particular que habita una persona durante una escena de kink, incluyendo el rol, el ánimo o el estado psicológico desde el que actúa.

#### 51. Primal space / Primal space
- **`termId`:** `79d51484-89d2-4b38-a78b-f3f65fb1c628`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/primal-space`
- **`en-US` (Primal space):** Primal space is the instinct-driven, pre-verbal mental state that some people enter during primal-style kink — where rational thought recedes and the experience becomes physical, reactive, and embodied.
- **`pt-BR` (Primal space):** Primal space é o estado mental guiado pelo instinto e pré-verbal em que algumas pessoas entram durante cenas no estilo primal — quando o pensamento racional recua e a experiência se torna física, reativa e corporal.
- **`es-ES` (Primal space):** Primal space es el estado mental preverbal y guiado por el instinto al que algunas personas acceden durante escenas de estilo primal, donde el pensamiento racional retrocede y la experiencia se vuelve física, reactiva y corporal.

#### 52. Sub drop / Sub drop
- **`termId`:** `06b9fbb2-fe1c-4d2a-b203-9f480b9b6fe2`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/sub-drop`
- **Sinônimos / Aliases (EN):** submissive drop
- **`en-US` (Sub drop):** Sub drop is the emotional and physical low that can follow an intense kink scene, caused by the body's stress hormones returning to baseline after a significant peak.
- **`pt-BR` (Sub drop):** Sub drop é a queda emocional e física que pode ocorrer após uma cena intensa de kink, causada pelo retorno dos hormônios de estresse e prazer do corpo à linha de base após um pico elevado.
- **`es-ES` (Sub drop):** Sub drop es el bajón emocional y físico que puede aparecer tras una escena intensa de kink, causado por el retorno de las hormonas de estrés y placer del organismo a su nivel basal después de un pico significativo.

#### 53. Subspace / Subspace
- **`termId`:** `f29cb332-0649-469e-bfa0-397c40ca6b02`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/subspace`
- **`en-US` (Subspace):** Subspace is the altered mental and physical state that some submissive partners enter during intense or prolonged kink scenes, driven by the body's stress and pleasure response.
- **`pt-BR` (Subspace):** Subspace é o estado mental e físico alterado no qual algumas pessoas submissas entram durante cenas intensas ou prolongadas de kink, impulsionado pela resposta neuroquímica de estresse e prazer do corpo.
- **`es-ES` (Subspace):** Subspace es el estado mental y físico alterado en el que entran algunas personas sumisas durante escenas intensas o prolongadas de kink, impulsado por la respuesta de estrés y placer del organismo.

#### 54. Top space / Top space
- **`termId`:** `7bad3a9a-b74f-45c3-9744-308e6f592265`
- **`categoryId`:** `2a846e9f-5db2-4f79-a264-fb6d7433c05d` (`states-and-headspace`)
- **Slug original:** `/glossary/top-space`
- **`en-US` (Top space):** Top space is the focused, heightened mental state that dominant or top partners can enter during a kink scene — a state of sustained attention, clarity, and responsibility.
- **`pt-BR` (Top space):** Top space é o estado mental focado e ampliado que parceiros(as) dominantes ou tops podem alcançar durante uma cena de kink — um estado de atenção sustentada, clareza e responsabilidade.
- **`es-ES` (Top space):** Top space es el estado mental enfocado y elevado al que pueden entrar las personas dominantes o tops durante una escena de kink: un estado de atención sostenida, claridad y responsabilidad.

### A.7 Atividades e Técnicas (`activities-and-techniques`) — 12 termos

- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6`
- **`en-US`:** Activities & Techniques — Specific practices and techniques — the things that happen inside a scene.
- **`pt-BR`:** Atividades e Técnicas — Práticas e técnicas específicas — o que acontece concretamente dentro de uma cena.
- **`es-ES`:** Actividades y Técnicas — Prácticas y técnicas específicas — lo que ocurre dentro de una escena.

#### 55. Bondage flow (Transe de cordas) / Bondage flow
- **`termId`:** `b6f570c1-c511-4c27-8a00-e2abae6dac63`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/bondage-flow`
- **Sinônimos / Aliases (EN):** rope trance, tied state
- **`en-US` (Bondage flow):** Bondage flow is the meditative, deeply present internal state that the person being tied can enter during a rope bondage scene — a quality of absorption and calm that comes from sustained physical restraint and attentive handling.
- **`pt-BR` (Bondage flow (Transe de cordas)):** Bondage flow é o estado interno meditativo e profundamente presente em que a pessoa amarrada pode entrar durante uma cena de bondage com cordas — uma absorção calma nascida da contenção contínua e do manuseio atento.
- **`es-ES` (Bondage flow (Trance de cuerdas)):** Bondage flow es el estado interno meditativo y profundamente presente al que puede acceder la persona atada durante una escena de bondage con cuerdas: una calma absorta fruto de la sujeción sostenida y el trato atento.

#### 56. Dacrifilia (Dacryphilia) / Dacryphilia
- **`termId`:** `b7595bd7-e0b0-404e-94c8-f2fb6f319108`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/dacryphilia`
- **Sinônimos / Aliases (EN):** dacrylagnia, crying kink, tears kink
- **`en-US` (Dacryphilia):** Dacryphilia is sexual or emotional arousal from tears or crying, either your own or a partner's.
- **`pt-BR` (Dacrifilia (Dacryphilia)):** Dacrifilia é a excitação sexual ou emocional provocada por lágrimas ou choro — seja o próprio choro ou o de um(a) parceiro(a).
- **`es-ES` (Dacrifilia (Dacryphilia)):** La dacrifilia es la excitación sexual o emocional provocada por las lágrimas o el llanto, ya sea propio o de la pareja.

#### 57. Kink de degradação (Degradation kink) / Degradation kink
- **`termId`:** `aea3b0d4-8292-43ac-8436-638e13376c08`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/degradation-kink`
- **Sinônimos / Aliases (EN):** degradation play, degrading kink, verbal degradation
- **`en-US` (Degradation kink):** A degradation kink is arousal from being treated, spoken to or positioned as lesser, lowered or used, within limits both partners have agreed.
- **`pt-BR` (Kink de degradação (Degradation kink)):** Kink de degradação é a excitação obtida ao ser tratado(a), abordado(a) verbalmente ou posicionado(a) como inferior, rebaixado(a) ou usado(a), sempre dentro dos limites acordados por ambas as partes.
- **`es-ES` (Kink de degradación (Degradation kink)):** El kink de degradación es la excitación al ser tratado(a), hablado(a) o posicionado(a) como inferior, rebajado(a) o usado(a), siempre dentro de los límites acordados por ambas partes.

#### 58. Edge play (Práticas de borda) / Edge play
- **`termId`:** `9dd10eba-1345-4567-a39f-90f2d79c0491`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/edge-play`
- **Sinônimos / Aliases (EN):** edgeplay
- **`en-US` (Edge play):** Edge play refers to consensual kink activities that involve real, negotiated risk — practices where the potential for physical or psychological harm is elevated and cannot be fully eliminated through preparation alone.
- **`pt-BR` (Edge play (Práticas de borda)):** Edge play refere-se a práticas consensuais de kink que envolvem risco real e negociado — atividades em que o potencial de dano físico ou psicológico é elevado e não pode ser totalmente eliminado apenas com preparação.
- **`es-ES` (Edge play (Prácticas de borde)):** Edge play se refiere a actividades consensuadas de kink que conllevan un riesgo real y negociado: prácticas donde el potencial de daño físico o psicológico es elevado y no puede eliminarse por completo solo con preparación.

#### 59. Impact play (Práticas de impacto) / Impact play
- **`termId`:** `6975a2b6-ec36-4ac9-ba9e-3452bab1738f`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/impact-play`
- **Sinônimos / Aliases (EN):** hitting play, striking play
- **`en-US` (Impact play):** Impact play is any consensual erotic activity in which one partner delivers physical force to another's body — including spanking, paddling, flogging, caning, and other forms of striking.
- **`pt-BR` (Impact play (Práticas de impacto)):** Impact play é qualquer atividade erótica consensual em que uma pessoa aplica força física ao corpo da outra — incluindo spanking, palmatória (paddle), flogger, vara (cane) e outras formas de impacto.
- **`es-ES` (Impact play (Juegos de impacto)):** Impact play es cualquier actividad erótica consensuada en la que una persona aplica fuerza física sobre el cuerpo de otra, incluyendo azotes manuales, palas (paddle), floggers, varas (cane) y otras formas de impacto.

#### 60. Kinbaku / Kinbaku
- **`termId`:** `d06ccc84-2f69-428b-a999-02fcaa72fa65`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/kinbaku`
- **Sinônimos / Aliases (EN):** kinbaku-bi, tight binding
- **`en-US` (Kinbaku):** Kinbaku is the Japanese term for erotic rope bondage, emphasizing the artistic, intimate, and philosophical dimensions of tying — used more precisely than 'shibari' in traditional and Japanese-influenced rope arts contexts.
- **`pt-BR` (Kinbaku):** Kinbaku é o termo japonês para o bondage erótico com cordas, enfatizando as dimensões artísticas, íntimas e filosóficas das amarrações — usado com mais precisão do que 'shibari' em contextos tradicionais japoneses.
- **`es-ES` (Kinbaku):** Kinbaku es el término japonés para el bondage erótico con cuerdas, que enfatiza las dimensiones artísticas, íntimas y filosóficas de las ataduras; se emplea con mayor precisión que 'shibari' en contextos tradicionales.

#### 61. Nadu (Posição Nadu) / Nadu
- **`termId`:** `e4bdcb34-8a21-4da8-ab69-7c92f1967ba4`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/nadu`
- **Sinônimos / Aliases (EN):** nadu position, nadu kneel, gorean nadu
- **`en-US` (Nadu):** Nadu is a formal kneeling position from Gorean-inspired BDSM in which the submissive kneels sitting back on their heels, knees spread, back straight, head up and hands resting on the thighs.
- **`pt-BR` (Nadu (Posição Nadu)):** Nadu é uma posição formal de ajoelhamento inspirada no BDSM goreano, na qual a pessoa submissa se ajoelha sentada sobre os calcanhares, joelhos afastados, costas retas, cabeça erguida e mãos apoiadas nas coxas.
- **`es-ES` (Nadu (Posición Nadu)):** Nadu es una posición formal de rodillas inspirada en el BDSM goreano, en la que la persona sumisa se arrodilla sentada sobre los talones, con las rodillas separadas, espalda recta, cabeza erguida y manos apoyadas en los muslos.

#### 62. Kink de elogio (Praise kink) / Praise kink
- **`termId`:** `d383d919-0ec6-41f8-bb95-118150ec6b12`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/praise-kink`
- **Sinônimos / Aliases (EN):** praise play, affirmation play, good girl kink, good boy kink
- **`en-US` (Praise kink):** A praise kink is arousal from being praised, complimented or told you are doing well by a partner, often with phrases like "good girl" or "good boy".
- **`pt-BR` (Kink de elogio (Praise kink)):** Kink de elogio é a excitação provocada por ser elogiado(a), reconhecido(a) ou ouvir que está se saindo bem por parte do(a) parceiro(a), frequentemente com expressões de afirmação e carinho.
- **`es-ES` (Kink de elogios (Praise kink)):** El kink de elogios es la excitación al recibir halagos, reconocimiento o afirmación de que lo estás haciendo bien por parte de la pareja, a menudo con frases de validación.

#### 63. Rope flow (Fluxo de cordas) / Rope flow
- **`termId`:** `cb95a375-2c6f-427e-ab4d-b1d5b75dd624`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/rope-flow`
- **Sinônimos / Aliases (EN):** tying flow, rigger flow
- **`en-US` (Rope flow):** Rope flow is the absorbed, continuous state that the person tying can enter during a rope bondage scene — a quality of intuitive, unhurried movement in which each action follows from the last without conscious deliberation.
- **`pt-BR` (Rope flow (Fluxo de cordas)):** Rope flow é o estado contínuo e absorto no qual quem amarra pode entrar durante uma cena de bondage com cordas — um movimento intuitivo e sem pressa em que cada gesto flui naturalmente do anterior.
- **`es-ES` (Rope flow (Flujo de cuerdas)):** Rope flow es el estado continuo y absorto al que puede entrar quien ata durante una escena de bondage con cuerdas: un movimiento intuitivo y sin prisa en el que cada acción sigue a la anterior de manera fluida.

#### 64. Semenawa / Semenawa
- **`termId`:** `999dd7cd-8c81-4083-930b-b78b821549e3`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/semenawa`
- **Sinônimos / Aliases (EN):** torture rope
- **`en-US` (Semenawa):** Semenawa is a subset of Japanese rope bondage focused on controlled suffering — ties, positions, and holds designed to be physically demanding, painful, or psychologically intense for the person being bound.
- **`pt-BR` (Semenawa):** Semenawa é uma vertente do bondage japonês com cordas voltada ao sofrimento controlado — amarrações, posturas e contenções projetadas para serem fisicamente exigentes, dolorosas ou psicologicamente intensas.
- **`es-ES` (Semenawa):** Semenawa es una rama del bondage japonés con cuerdas centrada en el sufrimiento controlado: ataduras, posturas y sujeciones diseñadas para ser físicamente exigentes, dolorosas o psicológicamente intensas.

#### 65. Sensation play (Jogo sensorial) / Sensation play
- **`termId`:** `5045df6e-4510-4690-9b37-50984578ac40`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/sensation-play`
- **Sinônimos / Aliases (EN):** sensory play, sensory kink
- **`en-US` (Sensation play):** Sensation play is any consensual erotic activity that uses physical inputs other than force — temperature, texture, light touch, vibration, electricity, or sensory deprivation — as its primary mechanism.
- **`pt-BR` (Sensation play (Jogo sensorial)):** Sensation play é qualquer prática erótica consensual que usa estímulos físicos diferentes de impacto — como temperatura, textura, toque leve, vibração, eletricidade ou privação sensorial — como mecanismo principal.
- **`es-ES` (Sensation play (Juego sensorial)):** Sensation play es cualquier actividad erótica consensuada que utiliza estímulos físicos distintos a la fuerza de impacto —como temperatura, textura, roce suave, vibración, electricidad o privación sensorial— como mecanismo principal.

#### 66. Shibari / Shibari
- **`termId`:** `8bd44a85-a7c5-4a64-97b6-e6e9543c618e`
- **`categoryId`:** `aac24ddf-ea60-468c-960d-bd3f9006aef6` (`activities-and-techniques`)
- **Slug original:** `/glossary/shibari`
- **Sinônimos / Aliases (EN):** Japanese rope bondage, Japanese rope art
- **`en-US` (Shibari):** Shibari is the term most commonly used in Western kink culture for Japanese rope bondage — an aesthetic and intimate practice of tying a partner using specific patterns rooted in Japanese tradition.
- **`pt-BR` (Shibari):** Shibari é o termo mais utilizado na cultura kink ocidental para o bondage japonês com cordas — uma prática estética e íntima de amarrar um(a) parceiro(a) usando padrões específicos enraizados na tradição japonesa.
- **`es-ES` (Shibari):** Shibari es el término más común en la cultura kink occidental para el bondage japonés con cuerdas: una práctica estética e íntima de atar a la pareja mediante patrones específicos de tradición japonesa.

### A.8 Equipamentos e Acessórios (`equipment`) — 7 termos

- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173`
- **`en-US`:** Equipment — Physical tools, restraints, and implements used in kink and BDSM.
- **`pt-BR`:** Equipamentos e Acessórios — Ferramentas físicas, contenções e instrumentos usados em práticas de kink e BDSM.
- **`es-ES`:** Equipamiento y Accesorios — Herramientas físicas, sujeciones e instrumentos utilizados en prácticas de kink y BDSM.

#### 67. Vara (Cane) / Cane (kink)
- **`termId`:** `dd646f2f-cf67-4165-89c6-508d1b0db199`
- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173` (`equipment`)
- **Slug original:** `/glossary/cane`
- **Sinônimos / Aliases (EN):** caning, impact cane
- **`en-US` (Cane (kink)):** A cane is a thin, flexible rod — typically rattan, bamboo, or synthetic — used in consensual impact play to deliver a sharp, concentrated, stinging sensation on a narrow contact line.
- **`pt-BR` (Vara (Cane)):** Cane é uma vara fina e flexível — geralmente de rattan, bambu ou material sintético — usada no impact play consensual para produzir uma sensação aguda, concentrada e ardida em uma linha estreita de contato.
- **`es-ES` (Vara (Cane)):** Una cane es una vara fina y flexible —generalmente de ratán, bambú o material sintético— utilizada en el impact play consensuado para generar una sensación aguda, concentrada y punzante sobre una línea estrecha de contacto.

#### 68. Coleira (Collar) / Collar (kink)
- **`termId`:** `05efc9b6-5943-45d8-8974-39dc18cbda9c`
- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173` (`equipment`)
- **Slug original:** `/glossary/collar`
- **Sinônimos / Aliases (EN):** collaring, submissive collar, day collar
- **`en-US` (Collar (kink)):** A collar worn in a kink context is either a symbolic marker of a D/s relationship — akin to a commitment token — or a functional item with a D-ring used to attach a leash or other restraints.
- **`pt-BR` (Coleira (Collar)):** No contexto kink, uma coleira pode ser tanto um símbolo de compromisso em uma dinâmica D/s quanto um acessório funcional com argola (D-ring) para prender guia ou outras contenções.
- **`es-ES` (Collar):** En el contexto kink, un collar es tanto un símbolo de compromiso dentro de una relación D/s como un accesorio funcional con argolla (D-ring) para enganchar una correa u otras sujeciones.

#### 69. Tesoura de segurança / EMT (EMT shears) / EMT shears
- **`termId`:** `990b5dbe-30e5-4114-afff-2d78f8cbbc70`
- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173` (`equipment`)
- **Slug original:** `/glossary/emt-shears`
- **Sinônimos / Aliases (EN):** safety scissors, trauma shears, bandage scissors
- **`en-US` (EMT shears):** EMT shears are heavy-duty scissors with a blunted lower blade designed to cut through rope, tape, clothing, and other restraint materials quickly without risk of cutting the skin beneath.
- **`pt-BR` (Tesoura de segurança / EMT (EMT shears)):** Tesoura EMT é uma tesoura reforçada com ponta inferior romba, projetada para cortar cordas, fitas, roupas e outros materiais de contenção rapidamente sem risco de ferir a pele abaixo.
- **`es-ES` (Tijeras de seguridad / EMT (EMT shears)):** Las tijeras EMT son tijeras resistentes con hoja inferior roma, diseñadas para cortar cuerdas, cinta, ropa y otros materiales de sujeción con rapidez y sin riesgo de cortar la piel.

#### 70. Flogger (Chicote de tiras) / Flogger (kink)
- **`termId`:** `52c364ed-55f1-4260-95ed-61f917885e2a`
- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173` (`equipment`)
- **Slug original:** `/glossary/flogger`
- **Sinônimos / Aliases (EN):** flog, multi-tail whip
- **`en-US` (Flogger (kink)):** A flogger is a multi-tailed impact implement in which a bundle of falls (strips of leather, suede, rubber, or other material) is attached to a handle and used to deliver a spreading, layered impact sensation.
- **`pt-BR` (Flogger (Chicote de tiras)):** Flogger é um instrumento de impacto com múltiplas tiras (de couro, camurça, borracha ou outro material) presas a um cabo, usado para entregar uma sensação de impacto distribuída e em camadas.
- **`es-ES` (Flogger (Látigo de tiras)):** Un flogger es un instrumento de impacto con múltiples tiras (de cuero, ante, goma u otro material) unidas a un mango, utilizado para administrar una sensación de impacto repartida y en capas.

#### 71. Mordaça (Gag) / Gag (kink)
- **`termId`:** `8a3c8164-402d-4ac3-8fd6-9414da95c319`
- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173` (`equipment`)
- **Slug original:** `/glossary/gag`
- **Sinônimos / Aliases (EN):** gagging, mouth restraint
- **`en-US` (Gag (kink)):** A gag is any device placed in or over the mouth to muffle vocalization, restrict speech, or create a sensation of helplessness as part of a negotiated kink scene.
- **`pt-BR` (Mordaça (Gag)):** Mordaça é qualquer dispositivo colocado na boca ou sobre ela para abafar a voz, restringir a fala ou criar sensação de vulnerabilidade como parte de uma cena de kink negociada.
- **`es-ES` (Mordaza (Gag)):** Una mordaza es cualquier dispositivo colocado dentro o sobre la boca para amortiguar la voz, restringir el habla o crear una sensación de vulnerabilidad como parte de una escena de kink negociada.

#### 72. Palmatória (Paddle) / Paddle (kink)
- **`termId`:** `73804ebd-f8fb-48e9-8409-9a835738a251`
- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173` (`equipment`)
- **Slug original:** `/glossary/paddle`
- **Sinônimos / Aliases (EN):** spanking paddle, kink paddle
- **`en-US` (Paddle (kink)):** A paddle is a flat, broad-surfaced impact implement that delivers a wide, thuddy sensation across a large contact area — most commonly used for consensual spanking and impact play.
- **`pt-BR` (Palmatória (Paddle)):** Paddle é um instrumento de impacto plano e de superfície larga que entrega uma sensação ampla e profunda (thuddy) em uma área grande de contato — muito usado em spanking consensual e impact play.
- **`es-ES` (Pala (Paddle)):** Un paddle es un instrumento de impacto plano y de superficie ancha que produce una sensación amplia y profunda (thuddy) sobre una zona extensa de contacto, muy usado en spanking consensuado e impact play.

#### 73. Estrutura de suspensão (Suspension rig) / Suspension rig
- **`termId`:** `598f4e65-7ed4-46a1-a0d2-8777bbe06021`
- **`categoryId`:** `0ef16db4-b576-4541-922b-98fc646ba173` (`equipment`)
- **Slug original:** `/glossary/suspension-rig`
- **Sinônimos / Aliases (EN):** suspension frame, bondage rig, rope suspension frame
- **`en-US` (Suspension rig):** A suspension rig is the structural frame, anchor system, or load-bearing hardware used to support the weight of a person during rope or restraint suspension play.
- **`pt-BR` (Estrutura de suspensão (Suspension rig)):** Suspension rig é a estrutura, o sistema de ancoragem ou o conjunto de ferragens com capacidade de carga usados para sustentar o peso corporal de uma pessoa durante práticas de suspensão com cordas ou contenções.
- **`es-ES` (Estructura de suspensión (Suspension rig)):** Un suspension rig es la estructura, el sistema de anclaje o el conjunto de herrajes de carga diseñados para soportar el peso de una persona durante prácticas de suspensión con cuerdas o sujeciones.

### A.9 Comunicação (`communication`) — 6 termos

- **`categoryId`:** `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d`
- **`en-US`:** Communication — The language, signals, and frameworks that make kink negotiable and safe.
- **`pt-BR`:** Comunicação — A linguagem, os sinais e os frameworks que tornam o kink negociável e seguro.
- **`es-ES`:** Comunicación — El lenguaje, las señales y los marcos que hacen que el kink sea negociable y seguro.

#### 74. Check-in (Checagem durante a cena) / Check-in (mid-scene)
- **`termId`:** `62696732-3782-48de-9b69-591c644a09aa`
- **`categoryId`:** `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d` (`communication`)
- **Slug original:** `/glossary/check-in`
- **Sinônimos / Aliases (EN):** mid-scene check-in, color check, scene check-in
- **`en-US` (Check-in (mid-scene)):** A check-in is a brief, explicit communication exchange during a kink scene in which one partner prompts the other to report their current state — typically using a word, color, or signal.
- **`pt-BR` (Check-in (Checagem durante a cena)):** Check-in é uma troca rápida e explícita de comunicação durante uma cena de kink, na qual uma pessoa convida a outra a informar seu estado atual — geralmente com uma palavra, cor ou sinal combinado.
- **`es-ES` (Check-in (Chequeo en escena)):** Un check-in es un intercambio breve y explícito de comunicación durante una escena de kink en el que una persona pregunta a la otra por su estado actual, normalmente mediante una palabra, color o señal.

#### 75. Debrief (Conversa pós-cena) / Debrief (post-scene)
- **`termId`:** `e4174a5a-de6b-41cd-a08b-33aaea0447a3`
- **`categoryId`:** `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d` (`communication`)
- **Slug original:** `/glossary/debrief`
- **Sinônimos / Aliases (EN):** scene debrief, post-scene debrief, scene review
- **`en-US` (Debrief (post-scene)):** A debrief is the structured conversation that happens in the hours immediately following a kink scene, covering what occurred, how each person experienced it, and any immediate needs or concerns.
- **`pt-BR` (Debrief (Conversa pós-cena)):** Debrief é a conversa estruturada que acontece nas horas logo após uma cena de kink, cobrindo o que aconteceu, como cada pessoa vivenciou a experiência e eventuais necessidades ou cuidados imediatos.
- **`es-ES` (Debrief (Conversación post-escena)):** El debrief es la conversación estructurada que tiene lugar en las horas posteriores a una escena de kink, revisando lo ocurrido, cómo lo vivió cada persona y cualquier necesidad o inquietud inmediata.

#### 76. Verde / Amarelo / Vermelho (Safewords de semáforo) / Green/Yellow/Red (traffic light safewords)
- **`termId`:** `04444d3e-91bc-43a2-8dd6-50f00e5379de`
- **`categoryId`:** `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d` (`communication`)
- **Slug original:** `/glossary/green-yellow-red`
- **Sinônimos / Aliases (EN):** traffic light system, traffic light safewords, color safewords
- **`en-US` (Green/Yellow/Red (traffic light safewords)):** The traffic light system is the most widely used safeword framework in kink, using three colors to give partners a shared vocabulary for communicating intensity levels during a scene without fully stopping it.
- **`pt-BR` (Verde / Amarelo / Vermelho (Safewords de semáforo)):** O sistema Verde/Amarelo/Vermelho é o framework de safewords mais difundido no kink, usando três cores para dar aos(às) parceiros(as) um vocabulário compartilhado para comunicar intensidade durante a cena sem precisar interrompê-la por completo.
- **`es-ES` (Verde / Amarillo / Rojo (Safewords de semáforo)):** El sistema Verde/Amarillo/Rojo es el marco de palabras de seguridad más utilizado en el kink, empleando tres colores para ofrecer un vocabulario común con el que comunicar niveles de intensidad sin detener por completo la escena.

#### 77. Integração (Pós-cena) / Integration (post-scene)
- **`termId`:** `b856d555-3e7a-43f4-bed1-e7a5e272d3ea`
- **`categoryId`:** `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d` (`communication`)
- **Slug original:** `/glossary/integration`
- **Sinônimos / Aliases (EN):** scene integration, dynamic integration, kink integration
- **`en-US` (Integration (post-scene)):** Integration is the process — unfolding over weeks — through which couples connect the meaning of a scene or series of scenes to their ongoing relationship, dynamic, and sense of shared identity.
- **`pt-BR` (Integração (Pós-cena)):** Integração é o processo — que se desdobra ao longo de semanas — pelo qual o casal conecta o significado de uma cena ou série de cenas ao seu relacionamento contínuo, à sua dinâmica e à sua identidade compartilhada.
- **`es-ES` (Integración (Post-escena)):** La integración es el proceso —desarrollado a lo largo de semanas— mediante el cual la pareja conecta el significado de una escena o serie de escenas con su relación continua, su dinámica y su identidad compartida.

#### 78. Processamento (Processing) / Processing (kink)
- **`termId`:** `45f6daba-8557-4cd8-aaae-6ef87fb22bd0`
- **`categoryId`:** `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d` (`communication`)
- **Slug original:** `/glossary/processing`
- **Sinônimos / Aliases (EN):** scene processing, emotional processing post-scene
- **`en-US` (Processing (kink)):** Processing is the period of emotional and relational reflection that unfolds in the days following a kink scene, as each person works through the feelings, meanings, and questions that the scene brought up.
- **`pt-BR` (Processamento (Processing)):** Processamento é o período de reflexão emocional e relacional que ocorre nos dias seguintes a uma cena de kink, enquanto cada pessoa elabora sentimentos, significados e perguntas despertados pela experiência.
- **`es-ES` (Procesamiento (Processing)):** El procesamiento es el periodo de reflexión emocional y relacional que se desarrolla en los días posteriores a una escena de kink, mientras cada persona elabora los sentimientos, significados y preguntas que surgieron.

#### 79. Fragmento de cena (Scene fragment) / Scene fragment
- **`termId`:** `1a89ba82-9dc2-4ea4-a771-bc58e30ef8f4`
- **`categoryId`:** `2cb2362e-41cd-4f4b-b7ca-1c4e5001e03d` (`communication`)
- **Slug original:** `/glossary/scene-fragment`
- **Sinônimos / Aliases (EN):** micro-scene, play fragment, kink moment
- **`en-US` (Scene fragment):** A scene fragment is a brief, often spontaneous kink element that occurs outside the frame of a fully negotiated scene — a single power moment in conversation, a playful spank during cooking, a brief command and compliance exchange during ordinary time.
- **`pt-BR` (Fragmento de cena (Scene fragment)):** Um fragmento de cena é um elemento breve e muitas vezes espontâneo de kink que ocorre fora do enquadramento de uma cena completa negociada — um momento pontual de poder na conversa, um tapa brincalhão ou um pequeno comando no cotidiano.
- **`es-ES` (Fragmento de escena (Scene fragment)):** Un fragmento de escena es un elemento breve y a menudo espontáneo de kink que ocurre fuera del marco de una escena completamente negociada: un instante puntual de poder en una conversación, una palmada juguetona o una breve orden en lo cotidiano.

---

## Seção B — Cruzamento com o Checklist do KCM

### B.1 Itens do Checklist do KCM já cobertos em `kinkchecklist.com/glossary` (19 itens)

| Item ID (KCM) | Grupo KCM | Rótulo `pt-BR` | Termo(s) correspondente(s) na referência | Observação |
|---|---|---|---|---|
| `item_safeword_system` | `grp_safety_health` | Sistema de Safeword (Palavra de Segurança) | `safeword`, `traffic-light-system`, `green-yellow-red`, `check-in` | Coberto diretamente por Safeword, Traffic light system, Green/Yellow/Red e Check-in. |
| `item_aftercare_preferences` | `grp_safety_health` | Preferências de Aftercare (Pós-cena) | `aftercare`, `sub-drop`, `dom-drop`, `debrief` | Coberto diretamente por Aftercare (e complementado por Sub drop, Dom drop e Debrief). |
| `item_edging` | `grp_affection_general` | Controle pré-clímax (Edging) | `edging`, `edge` | Coberto diretamente por Edging e Edge (kink). |
| `item_rope_shibari` | `grp_bondage_restraint` | Bondage com cordas, Shibari / Kinbaku (Rope bondage) | `shibari`, `kinbaku`, `rigger`, `rope-bunny`, `bondage-flow`, `rope-flow`, `semenawa` | Coberto por Shibari, Kinbaku e termos correlatos de cordas. |
| `item_gag` | `grp_bondage_restraint` | Mordaça (Gag) | `gag` | Coberto diretamente por Gag (kink). |
| `item_collar_leash` | `grp_bondage_restraint` | Coleira e guia (Collar & leash) | `collar` | Coberto por Collar (kink); guia (leash) é mencionada na definição. |
| `item_suspension_bondage` | `grp_bondage_restraint` | Suspensão, bondage suspenso (Suspension bondage) | `suspension-rig` | Parcialmente coberto por Suspension rig (equipamento); a prática em si merece aprofundamento. |
| `item_ds_dynamic` | `grp_domination_power` | Dinâmica D/s, cena ou 24/7 (D/s dynamic) | `d-s`, `twenty-four-seven`, `scene-only`, `power-exchange`, `dominant`, `submissive` | Coberto diretamente por D/s, 24/7 dynamic, Scene-only dynamic e Power exchange. |
| `item_verbal_humiliation` | `grp_domination_power` | Humilhação verbal consensual (Consensual verbal humiliation) | `degradation-kink` | Coberto por Degradation kink (inclui verbal degradation). |
| `item_protocols_rules` | `grp_domination_power` | Protocolos e regras (Protocols and rules) | `protocol`, `lpe` | Coberto diretamente por Protocol. |
| `item_brat_resistance` | `grp_domination_power` | Resistência / brat (Resistance / bratting) | `brat`, `brat-tamer` | Coberto diretamente por Brat e Brat tamer. |
| `item_slave_training` | `grp_domination_power` | Mestre(a) e escravo(a) (Master/slave, M/s) | `m-s`, `master`, `slave`, `tpe` | Coberto diretamente por M/s, Master, Slave e TPE. |
| `item_caregiver_little` | `grp_domination_power` | Dinâmica cuidador(a)/little (Caregiver/little dynamic, DD/lg) | `daddy`, `mommy`, `little` | Coberto diretamente por Daddy, Mommy e Little. |
| `item_paddle` | `grp_impact_play` | Palmatória (Paddle) | `paddle`, `impact-play` | Coberto diretamente por Paddle (kink) e Impact play. |
| `item_flogger` | `grp_impact_play` | Chicote de tiras (Flogger) | `flogger`, `impact-play` | Coberto diretamente por Flogger (kink) e Impact play. |
| `item_cane` | `grp_impact_play` | Vara (Cane) | `cane`, `impact-play` | Coberto diretamente por Cane (kink) e Impact play. |
| `item_cnc_roleplay` | `grp_breath_edge` | Não consentimento consensual (Consensual Non-Con, CNC) | `cnc` | Coberto diretamente por CNC (Consensual Non-Consent). |
| `item_crying_catharsis` | `grp_breath_edge` | Choro e catarse (Crying and catharsis) | `dacryphilia` | Relacionado a Dacryphilia (embora catarse emocional sem erotização de lágrimas seja mais ampla). |
| `item_sensation_play` | `grp_sensation_pain` | Jogo sensorial (Sensation play) | `sensation-play` | Coberto diretamente por Sensation play. |

### B.2 Termos do Checklist do KCM que ainda NÃO existem em `kinkchecklist.com/glossary` (166 itens)

Todos os itens abaixo existem no checklist real do KCM (`checklist-v1.json` / `checklist-v1-complete.json`), mas **não possuem entrada própria** em `https://kinkchecklist.com/glossary`. Cada item já traz seu `questionUid`, `termId` sugerido (GUID determinístico), `categoryId` (derivado do `groupUid` do KCM) e os textos reais em `pt-BR`, `en-US` e `es-ES` prontos para incorporação ao `glossary-v1.json`.

#### Grupo: Segurança, Saúde e Aftercare (`grp_safety_health` → slug sugerido `safety-health`, `categoryId`: `ccdf7e63-ec58-442f-be8c-f162b3248dc3`) — 7 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 1 | `item_medical_allergies`<br>`question_09ebe0ea-2a1c-48d1-abb1-3e094a2462e7` | `d471bed1-f1f8-414d-81e5-7abbded5b3e1` | **Restrições médicas, alergias e condições físicas** — Informe alergias (ex.: látex, níquel, parafina), asma, lesões articulares, histórico circulatório ou medicações relevantes. | **Medical restrictions, allergies & physical conditions** — Note allergies (e.g., latex, nickel, paraffin), asthma, joint injuries, circulatory conditions, or relevant medications. | **Restricciones médicas, alergias y condiciones físicas** — Indica alergias (ej.: látex, níquel, parafina), asma, lesiones articulares, antecedentes circulatorios o medicación relevante. |
| 2 | `item_psychological_triggers`<br>`question_06b89dff-66ec-4eb9-aef3-5884ca6035ea` | `a94a16c2-0f60-42f9-8572-d596ce429ccb` | **Gatilhos psicológicos e limites emocionais** — Temas, palavras, contextos ou estímulos sensoriais que devem ser estritamente evitados para preservar o bem-estar emocional. | **Psychological triggers & emotional boundaries** — Topics, words, scenarios, or sensory cues that must be strictly avoided to protect emotional well-being. | **Detonantes psicológicos y límites emocionales** — Temas, palabras, contextos o estímulos sensoriales que deben evitarse estrictamente para cuidar el bienestar emocional. |
| 3 | `item_safer_sex_barriers`<br>`question_a7fa3bfe-b337-466d-bcb9-410824a4654f` | `82496d78-b9d6-444f-bd2f-55708a5f2891` | **Proteção e saúde sexual** — Como você quer lidar com preservativo, barreiras e testes de ISTs (infecções sexualmente transmissíveis). | **Safer sex and sexual health** — How you want to handle condoms, barriers and testing for STIs (sexually transmitted infections). | **Protección y salud sexual** — Cómo quieres manejar el preservativo, las barreras y las pruebas de ITS (infecciones de transmisión sexual). |
| 4 | `item_photos_videos`<br>`question_d683ce32-27ee-4588-9be3-e455c9a770de` | `31793e91-56aa-4e69-8e66-d1b3038a5bc9` | **Fotos e vídeos durante a cena** — Combine antes quem guarda, onde fica e se o rosto aparece. Compartilhar com outras pessoas exige um novo acordo. | **Photos and videos during the scene** — Agree beforehand on who keeps it, where it is stored and whether faces show. Sharing it with anyone else needs a new agreement. | **Fotos y vídeos durante la escena** — Acuerda antes quién lo guarda, dónde se almacena y si se ve la cara. Compartirlo con otras personas requiere un nuevo acuerdo. |
| 5 | `item_visible_marks`<br>`question_2db52891-ecd8-409d-b882-9d9ec546a305` | `49e50974-c9ad-4d42-8ff6-a922e114f382` | **Marcas visíveis no corpo** — Hematomas, chupões ou vergões que podem aparecer no dia seguinte. Pense em trabalho, família e roupas antes de escolher. | **Visible marks on the body** — Bruises, hickeys or welts that may show the next day. Think about work, family and clothing before choosing. | **Marcas visibles en el cuerpo** — Moretones, chupetones o verdugones que pueden verse al día siguiente. Piensa en el trabajo, la familia y la ropa antes de elegir. |
| 6 | `item_real_names`<br>`question_23733b1f-1269-403e-8042-cf6915e23ca9` | `52818826-4855-4901-9ee8-f8a68b765603` | **Uso de nomes reais durante a cena** — Ser chamado(a) pelo nome real em vez de apelido ou nome de cena. Escolha só o que você quer revelar. | **Using real names during the scene** — Being called by your real name instead of a nickname or scene name. Choose only what you want to reveal. | **Usar nombres reales en la escena** — Que te llamen por tu nombre real en lugar de un apodo o nombre de escena. Elige solo lo que quieras revelar. |
| 7 | `item_bondage_duration`<br>`question_5a5df55a-f1bd-48cf-a1b8-066da6773867` | `ae772799-d90a-4d32-84f0-8f55a81220b8` | **Tempo máximo de contenção** — Por quanto tempo você aceita ficar ou deixar alguém contido(a) numa mesma cena. Combine pausas e um sinal de parada. | **Maximum time in restraint** — How long you accept being restrained, or restraining someone, in one scene. Agree on breaks and a stop signal. | **Tiempo máximo de inmovilización** — Cuánto tiempo aceptas que dure una inmovilización en una misma escena, ya sea que la recibas o la hagas. Acuerda pausas y una señal para parar. |

#### Grupo: Materiais e instrumentos preferidos (`grp_preferred_materials_tools` → slug sugerido `preferred-materials-tools`, `categoryId`: `d28f5e58-fa46-4c24-b519-aa504926bb20`) — 2 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 8 | `item_bondage_materials`<br>`question_aaf5b303-e0ec-448b-84c8-99070f83f537` | `36950918-95f8-414e-934a-c0367a81994a` | **Materiais preferidos para bondage** — Selecione os materiais com os quais você se sente confortável em termos de textura, segurança e higiene. | **Preferred bondage materials** — Select materials you feel comfortable with regarding skin texture, safety, and hygiene. | **Materiales preferidos para bondage** — Selecciona los materiales con los que te sientes a gusto en textura, seguridad e higiene. |
| 9 | `item_impact_tools`<br>`question_e4789647-3198-4c41-8fde-e5dffd141c3e` | `1bc78cc0-c525-4949-a8e4-496442fd30c7` | **Instrumentos de impacto preferidos** — Indique quais equipamentos ou superfícies são mais adequados ao seu conforto físico e sensorial. | **Preferred impact tools** — Indicate which implements or surfaces best fit your physical and sensory comfort. | **Instrumentos de impacto preferidos** — Indica qué implementos o superficies se adaptan mejor a tu comodidad física y sensorial. |

#### Grupo: Afeto, Preliminares e Geral (`grp_affection_general` → slug sugerido `affection-general`, `categoryId`: `4b52e79b-0206-49d5-89c6-4be6beb34999`) — 13 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 10 | `item_cuddling_affection`<br>`question_94e77a2f-42f2-4a07-a404-c79e7813ccb9` | `4db580f7-a6b6-4ae2-b006-4b2f49cc8108` | **Carinho, abraços e afeto físico (Cuddling & physical affection)** — Toque afetuoso, abraços, conchinha e proximidade corporal antes, durante ou depois da interação. | **Cuddling & physical affection** — Affectionate touch, hugging, spooning, and physical closeness before, during, or after the scene. | **Cariño, abrazos y afecto físico (Cuddling & physical affection)** — Contacto afectuoso, abrazos, cucharita y cercanía corporal antes, durante o después de la interacción. |
| 11 | `item_oral_stimulation`<br>`question_86c5af4b-424a-4176-a6b1-f9d0dade8b6d` | `945a8d5e-20d4-434f-a02f-fba6efb7a291` | **Estimulação oral (Oral stimulation)** — Prática de sexo oral consensual como parte das preliminares ou da cena principal. | **Oral stimulation** — Consensual oral sex as part of foreplay or the main intimate interaction. | **Estimulación oral (Oral stimulation)** — Práctica de sexo oral consensual como parte de los preliminares o de la escena principal. |
| 12 | `item_sensory_massage`<br>`question_faa25788-5ada-4340-a19c-21c4bd990917` | `199b5697-87e1-4411-b0ad-37ada76a8b95` | **Massagem sensorial (Sensory massage)** — Uso intencional de toque lento, pressão variável, óleos ou texturas para aquecimento e consciência corporal. | **Sensory massage** — Intentional slow touch, varied pressure, oils, or textures for warm-up and body awareness. | **Masaje sensorial (Sensory massage)** — Uso intencional de tacto lento, presión variable, aceites o texturas para calentar y despertar la conciencia corporal. |
| 13 | `item_teasing_anticipation`<br>`question_0b8e17ae-c337-4e83-8f01-547ffd05fd92` | `627cf1d5-adfd-456e-a703-0259f3da3958` | **Provocação e expectativa (Teasing & anticipation)** — Construção gradual de desejo e expectativa por meio de toques leves, pausas e provocação verbal ou física. | **Teasing & anticipation** — Gradually building desire and suspense through light touch, pauses, and verbal or physical teasing. | **Provocación y expectativa (Teasing & anticipation)** — Construcción gradual del deseo y la expectativa mediante caricias suaves, pausas y provocación verbal o física. |
| 14 | `item_pace_control`<br>`question_874f4179-1d87-41b4-a65c-234c9cffd1a1` | `dc9e265b-c6e6-4acc-b88e-862f581aad62` | **Controle de ritmo e intensidade (Pace & intensity control)** — Direcionamento explícito da velocidade, respiração e progressão de intensidade ao longo do encontro. | **Pace & intensity control** — Explicitly guiding rhythm, breathing, and intensity progression throughout the encounter. | **Control de ritmo e intensidad (Pace & intensity control)** — Dirección explícita de la velocidad, la respiración y la progresión de intensidad durante el encuentro. |
| 15 | `item_dirty_talk`<br>`question_408ccb08-3dd2-4fc9-a103-cd69aa82e700` | `dcd60494-e6c5-4f3f-87c8-9ea888f10bad` | **Conversa erótica (Dirty talk)** — Comunicação verbal explícita, comandos eróticos ou narração consensual durante a interação. | **Dirty talk** — Explicit verbal expression, consensual commands, or erotic narration during play. | **Charla erótica (Dirty talk)** — Comunicación verbal explícita, órdenes eróticas o narración consensual durante la interacción. |
| 16 | `item_kissing`<br>`question_16e24d99-d5f0-4128-a13c-ec73ff7d7639` | `7110e50e-9088-400a-8010-411c3d86fb66` | **Beijo na boca (Kissing on the mouth)** — Beijos nos lábios, com ou sem língua. | **Kissing on the mouth** — Kissing on the lips, with or without tongue. | **Besos en la boca (Kissing on the mouth)** — Besos en los labios, con o sin lengua. |
| 17 | `item_body_kissing_licking`<br>`question_dd89b00b-f4cb-494b-85b1-65d306300f3e` | `ebdf7a07-7af5-474c-9224-1c6f075b9a9e` | **Beijos e lambidas pelo corpo (Kissing and licking the body)** — Beijar e lamber pescoço, orelhas, barriga, coxas e outras partes. | **Kissing and licking the body** — Kissing and licking the neck, ears, belly, thighs and other areas. | **Besos y lamidas por el cuerpo (Kissing and licking the body)** — Besar y lamer cuello, orejas, vientre, muslos y otras zonas. |
| 18 | `item_stripping`<br>`question_c5ab9be6-f136-4204-b3ab-8ce55287d67b` | `9ca9283f-a19d-4663-bb2e-a13dd502bca7` | **Striptease e dança erótica (Striptease and erotic dance)** — Tirar a roupa devagar ou dançar para provocar, despir quem está com você ou assistir a uma dança sensual. | **Striptease and erotic dance** — Slowly undressing or dancing to tease, undressing your partner, or watching a sensual dance. | **Striptease y baile erótico (Striptease and erotic dance)** — Quitarse la ropa despacio o bailar para provocar, desvestir a quien está contigo o ver un baile sensual. |
| 19 | `item_mutual_masturbation`<br>`question_60a37bbc-3bbc-4252-a355-166d03fc8bed` | `19373a08-c64e-467c-8ad9-a932c7183b10` | **Masturbação mútua (Mutual masturbation)** — Cada pessoa se masturba ao mesmo tempo, vendo a outra. | **Mutual masturbation** — Each person masturbates at the same time, watching the other. | **Masturbación mutua (Mutual masturbation)** — Cada persona se masturba al mismo tiempo, mirando a la otra. |
| 20 | `item_clothed_sex`<br>`question_642e0860-a0dd-4790-8069-da25fb0f06ab` | `f3d99d58-dd8b-4f08-97f1-ca6634a35c7c` | **Sexo de roupa (Clothed sex)** — Ter relação sexual total ou parcialmente vestido(a). | **Clothed sex** — Having sex fully or partly dressed. | **Sexo con ropa (Clothed sex)** — Tener sexo total o parcialmente vestidos. |
| 21 | `item_practical_sex_ed`<br>`question_950741dc-7e34-4dcd-96f0-c82a23074a0d` | `3e53090a-c566-44f3-a5da-0056b4d34d8d` | **Ensinar e aprender na prática (Hands-on sex education)** — Mostrar ou aprender, com calma, o que dá prazer ao corpo de cada um. | **Hands-on sex education** — Calmly showing or learning what feels good for each body. | **Enseñar y aprender en la práctica (Hands-on sex education)** — Mostrar o aprender, con calma, lo que da placer a cada cuerpo. |
| 22 | `item_tantric`<br>`question_577faaa8-be49-4acc-b613-98ad1be7a66d` | `a980a21f-1030-4d11-ac36-5d09beb22cc1` | **Massagem tântrica genital, yoni / lingam (Tantric genital massage)** — Toque lento e prolongado nos genitais (yoni é a vulva; lingam, o pênis), com foco na respiração e na sensação, sem pressa pelo orgasmo. Combine antes o que pode ser tocado. | **Tantric genital massage (yoni / lingam)** — Slow, prolonged genital touch (yoni means vulva; lingam means penis), focused on breath and sensation, with no rush to orgasm. Agree beforehand on what can be touched. | **Masaje tántrico genital, yoni / lingam (Tantric genital massage)** — Contacto lento y prolongado en los genitales (yoni es la vulva; lingam, el pene), centrado en la respiración y la sensación, sin prisa por el orgasmo. Acuerda antes qué se puede tocar. |

#### Grupo: Atos sexuais (`grp_sexual_acts` → slug sugerido `sexual-acts`, `categoryId`: `6ebc1e2b-fe11-4391-9f2f-8658d87ed429`) — 15 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 23 | `item_manual_stimulation`<br>`question_276b7f02-bcd3-4118-b933-6ba97e6bfc5e` | `9923dd2f-bbd2-4ab2-9cb3-762fad773a6c` | **Estímulo com as mãos e dedos (Hand and finger stimulation)** — Masturbar a outra pessoa com as mãos, com ou sem penetração dos dedos. | **Hand and finger stimulation** — Pleasuring your partner by hand, with or without finger penetration. | **Estimulación con manos y dedos (Hand and finger stimulation)** — Masturbar a la otra persona con las manos, con o sin penetración de los dedos. |
| 24 | `item_vaginal_sex`<br>`question_c62df5a0-6f50-430f-ae30-24476fb9ca87` | `69b93483-d3cc-4515-afe8-c3599209d145` | **Penetração vaginal (Vaginal penetration)** — Penetração da vagina com pênis ou brinquedo. | **Vaginal penetration** — Penetrating the vagina with a penis or toy. | **Penetración vaginal (Vaginal penetration)** — Penetración de la vagina con pene o juguete. |
| 25 | `item_anal_sex`<br>`question_230da97b-90c9-40c1-83fb-51d8913d877d` | `511c4713-0a05-4578-93be-968b5ee104f2` | **Penetração anal (Anal penetration)** — Penetração do ânus com pênis ou brinquedo. Use lubrificante e vá devagar. | **Anal penetration** — Penetrating the anus with a penis or toy. Use lubricant and go slowly. | **Penetración anal (Anal penetration)** — Penetración del ano con pene o juguete. Usa lubricante y ve despacio. |
| 26 | `item_strap_on_pegging`<br>`question_387be8f1-d48e-4aab-85b8-8b37a8fa6b50` | `d77a8fb6-cec4-424f-a465-8f7a30ea8ef5` | **Strap-on / pegging** — Penetração com um dildo (pênis de silicone) preso a uma cinta (harness). Pegging é quando a penetração é anal. | **Strap-on / pegging** — Penetration with a dildo worn in a harness. Pegging means it is anal. | **Strap-on / pegging** — Penetración con un dildo sujeto a un arnés. Pegging es cuando la penetración es anal. |
| 27 | `item_anal_play_toys`<br>`question_9fe1ddd3-1f2e-46ed-af3a-e23e0b17d130` | `8c35cf90-7d98-4f07-a05a-e4e8277e5ae1` | **Brinquedos e estímulo anal (Anal play and toys)** — Carícias, plugs (peças com base larga) e bolinhas anais, não necessariamente com sexo anal. Use só brinquedos com base larga e lubrificante. | **Anal play and toys** — Touching, plugs (toys with a wide base) and anal beads, not necessarily anal sex. Use only toys with a wide base, plus lubricant. | **Juego anal y juguetes (Anal play and toys)** — Caricias, plugs (juguetes con base ancha) y bolas anales, sin que haya necesariamente sexo anal. Usa solo juguetes con base ancha y lubricante. |
| 28 | `item_deep_throat`<br>`question_5d6bc111-8c34-4ad9-876e-ab27ab51e32a` | `0f0ea90b-9df0-4721-99ce-aa71cbde0125` | **Garganta profunda (Deep throat)** — Sexo oral levando o pênis ou dildo até a garganta. Combine um sinal para parar. | **Deep throat** — Oral sex taking the penis or dildo into the throat. Agree on a stop signal. | **Garganta profunda (Deep throat)** — Sexo oral llevando el pene o dildo hasta la garganta. Acuerda una señal para parar. |
| 29 | `item_face_sitting`<br>`question_3a367e08-9728-4d26-98dd-a5dc00c483c2` | `2fe08a26-e66b-4c2f-8348-c5e2e3ee4b55` | **Sentar no rosto (Face-sitting)** — Sentar sobre o rosto da outra pessoa para receber sexo oral, deixando espaço para respirar. | **Face-sitting** — Sitting on your partner's face to receive oral sex, leaving room to breathe. | **Sentarse en la cara (Face-sitting)** — Sentarse sobre la cara de la otra persona para recibir sexo oral, dejando espacio para respirar. |
| 30 | `item_rimming`<br>`question_37161d51-8e9e-406e-b648-2f2af04e1ad0` | `798c905b-11f6-4cc9-8047-fc4561af18f1` | **Beijo grego (Rimming)** — Estimular o ânus com a boca e a língua. Combine higiene antes e, para reduzir riscos de infecção, use barreira fina de látex (dental dam). | **Rimming** — Stimulating the anus with the mouth and tongue. Agree on hygiene beforehand and, to lower infection risk, use a thin latex barrier (dental dam). | **Beso negro (Rimming)** — Estimular el ano con la boca y la lengua. Acuerda la higiene antes y, para reducir el riesgo de infección, usa una barrera fina de látex (dental dam). |
| 31 | `item_breast_sex`<br>`question_3cf9917c-c5b2-4ebd-92ce-70dd3efad903` | `b48918bb-1d61-4ade-b848-254b3509df7c` | **Sexo entre os seios (Breast sex)** — Usar os seios para estimular o pênis. | **Breast sex** — Using the breasts to stimulate the penis. | **Sexo entre los pechos (Breast sex)** — Usar los pechos para estimular el pene. |
| 32 | `item_double_penetration`<br>`question_710fc18d-3325-4b87-b6bb-731534df7c24` | `4009ab64-7dbf-4ccb-9081-936444915ec5` | **Dupla penetração (Double penetration)** — Duas penetrações ao mesmo tempo, com pessoas ou brinquedos. Use lubrificante, vá devagar e combine um sinal de parada. | **Double penetration** — Two penetrations at once, with people or toys. Use lubricant, go slowly and agree on a stop signal. | **Doble penetración (Double penetration)** — Dos penetraciones a la vez, con personas o juguetes. Usa lubricante, ve despacio y acuerda una señal para parar. |
| 33 | `item_fisting`<br>`question_00b6396d-4ce4-4d5c-bb05-0cf28c9f889f` | `66df8eb8-f983-4b4c-8961-2eca72352d8c` | **Penetração com a mão inteira, vaginal ou anal (Fisting)** — Inserir a mão inteira, com muito lubrificante, paciência e unhas curtas. Combine um sinal de parada. | **Fisting (vaginal or anal)** — Inserting the whole hand, with plenty of lubricant, patience and short nails. Agree on a stop signal. | **Penetración con la mano entera, vaginal o anal (Fisting)** — Introducir la mano entera, con mucho lubricante, paciencia y uñas cortas. Acuerda una señal para parar. |
| 34 | `item_object_insertion`<br>`question_131c5509-b5bf-4cbc-ae60-aaa40aa4ba98` | `da84f24d-21da-4ade-a717-0c25190487c8` | **Inserção de objetos (Object insertion)** — Inserir objetos que não são brinquedos sexuais. Só materiais seguros e limpos, sem pontas ou partes que quebrem, e com base larga para não se perder dentro do corpo. | **Object insertion** — Inserting objects that aren't sex toys. Only safe, clean items with no sharp edges or parts that can break, and with a wide base so they can't get lost inside the body. | **Inserción de objetos (Object insertion)** — Introducir objetos que no son juguetes sexuales. Solo materiales seguros y limpios, sin puntas ni piezas que se rompan, y con una base ancha para que no se pierdan dentro del cuerpo. |
| 35 | `item_sex_machines`<br>`question_a5c3c874-4d45-4d59-9fa9-1d68d2391bb6` | `9d9ff7b7-96ef-48a0-ac87-30b361eef93a` | **Máquinas sexuais (Sex machines)** — Aparelhos motorizados de penetração ou vibração, como a Sybian (uma sela vibratória). Deixe o desligamento ao alcance e combine um sinal de parada. | **Sex machines** — Motorized penetration or vibration devices, such as a Sybian (a vibrating saddle). Keep the off switch within reach and agree on a stop signal. | **Máquinas sexuales (Sex machines)** — Aparatos motorizados de penetración o vibración, como la Sybian (una silla vibratoria). Deja el apagado al alcance y acuerda una señal para parar. |
| 36 | `item_special_positions`<br>`question_7bcf153b-2f3b-4f55-a649-7f0c92515fdc` | `5e696adf-3d72-41db-934e-d8d53f0002f3` | **Posições especiais (Special positions)** — Balanço sexual, contra a parede, 69 (sexo oral ao mesmo tempo, em posição invertida) e outras posições fora do comum. | **Special positions** — Sex swing, against the wall, 69 (oral sex at the same time, head to toe) and other unusual positions. | **Posiciones especiales (Special positions)** — Columpio sexual, contra la pared, 69 (sexo oral a la vez, en posición invertida) y otras posiciones poco habituales. |
| 37 | `item_masturbation_instructions`<br>`question_ed9b8282-6171-41f9-b158-d1d58c82d1ab` | `02998938-6322-4096-9ee1-e2e2bd470ab2` | **Instruções de masturbação (Masturbation instructions, JOI)** — Uma pessoa diz como e quando a outra deve se masturbar, ao vivo, por mensagem ou em vídeo. JOI é a sigla em inglês para essa prática. | **Masturbation instructions (JOI)** — One person tells the other how and when to masturbate, live, by message or on video. JOI stands for jerk-off instruction. | **Instrucciones de masturbación (Masturbation instructions, JOI)** — Una persona indica a la otra cómo y cuándo masturbarse, en directo, por mensaje o en vídeo. JOI es la sigla en inglés de esta práctica. |

#### Grupo: Atração física e fantasia (`grp_attraction_fantasy` → slug sugerido `attraction-fantasy`, `categoryId`: `fe96063e-1a84-40c3-9f2c-f45f22a8fecf`) — 8 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 38 | `item_attraction_body_types`<br>`question_92e2e4d9-aa7c-4dbd-900b-fa0da2a674a7` | `45cf3ffd-6a4b-4fad-ba11-77e36049a9e5` | **Tipos de corpo que atraem você** — Marque os que atraem. Não é exigência nem filtro sobre ninguém. | **Body types that attract you** — Check the ones you find attractive. Not a requirement or a filter on anyone. | **Tipos de cuerpo que te atraen** — Marca los que te atraen. No es una exigencia ni un filtro sobre nadie. |
| 39 | `item_attraction_body_features`<br>`question_26709de3-9c36-49c2-b751-cc51f6f77ce8` | `fe360db0-004c-4a75-aa40-fba0aa13d6d3` | **Características físicas que atraem você** — Marque as que atraem. | **Physical features that attract you** — Check the ones you find attractive. | **Rasgos físicos que te atraen** — Marca los que te atraen. |
| 40 | `item_attraction_hair`<br>`question_748441ea-8403-471c-a346-b996a154ef93` | `7c467e20-219e-4238-bdee-864a21da99b0` | **Cabelo e barba que atraem você** — Marque os que atraem. | **Hair and beards that attract you** — Check the ones you find attractive. | **Pelo y barba que te atraen** — Marca los que te atraen. |
| 41 | `item_attraction_older_partners`<br>`question_9fbd6b27-1ea9-4b43-97ec-e5ad60aff16c` | `b4546967-7661-4be3-a7f6-1dd59cdeb3cf` | **Pessoas mais velhas** — Atração por parceiros(as) adultos(as) com bem mais idade que você. | **Older partners** — Attraction to adult partners much older than you. | **Personas mayores que tú** — Atracción por personas adultas con bastante más edad que tú. |
| 42 | `item_fantasy_creatures`<br>`question_0f61b07c-58ed-4368-9370-4a7ecb19e095` | `a4f8ed2e-1b68-4bbc-a87d-34f8d21da070` | **Fantasia não humana** — Furry (personagens de animal com traços humanos), monstros, alienígenas e tentáculos, na imaginação, em desenho ou em fantasia (cosplay). Gostar da fantasia não é um acordo para encená-la. | **Non-human fantasy** — Furries (animal characters with human traits), monsters, aliens and tentacles, as fantasy, art or costume. Liking the fantasy is not an agreement to act it out. | **Fantasía no humana** — Furry (personajes animales con rasgos humanos), monstruos, alienígenas y tentáculos, en fantasía, dibujo o disfraz. Que te guste la fantasía no es un acuerdo para representarla. |
| 43 | `item_fantasy_transformation`<br>`question_7d5838d2-c9c8-40d8-9c60-7af85deada30` | `a1e0dec9-1a3d-4800-b48c-0d0d8ba50a32` | **Fantasia de transformação** — Personagem que vira outra pessoa ou criatura; inclui troca de corpos. Gostar da fantasia não é um acordo para encená-la. | **Transformation fantasy** — A character becoming another person or creature; includes body swapping. Liking the fantasy is not an agreement to act it out. | **Fantasía de transformación** — Personaje que se convierte en otra persona o criatura; incluye intercambio de cuerpos. Que te guste la fantasía no es un acuerdo para representarla. |
| 44 | `item_fantasy_futanari`<br>`question_c24ac22c-2b7f-47a0-a39c-e2664e1d207c` | `b721fec3-fef4-42a8-86ea-839b60e9b542` | **Futanari** — Personagens femininas com genitália masculina, em fantasia ou arte. Gostar da fantasia não é um acordo para encená-la. | **Futanari** — Female characters with male genitals, in fantasy or art. Liking the fantasy is not an agreement to act it out. | **Futanari** — Personajes femeninos con genitales masculinos, en fantasía o arte. Que te guste la fantasía no es un acuerdo para representarla. |
| 45 | `item_fantasy_vore`<br>`question_315effc6-db69-4519-98cd-9f37256ea22a` | `320e49bf-94e1-42f4-ac11-0d7f74476eb6` | **Vore** — Fantasia de engolir ou ser engolido(a) por um ser. Só ficção. | **Vore** — Fantasy of swallowing or being swallowed by a creature. Fiction only. | **Vore** — Fantasía de tragar o de ser tragado por una criatura. Solo ficción. |

#### Grupo: Bondage e Contenção (`grp_bondage_restraint` → slug sugerido `bondage-restraint`, `categoryId`: `e6f9362d-1513-45a3-8643-ee2e66742f9b`) — 13 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 46 | `item_cuffs_light`<br>`question_3cfbfbd2-80e2-4f13-8486-fdce44c12d7e` | `3ef0d6f4-3b94-4a74-95a3-b2b630df107c` | **Algemas e contenção leve (Cuffs & light restraint)** — Prender punhos ou tornozelos com algemas acolchoadas, de couro, de metal, de polegar ou de dedão do pé. Cuide da circulação e do conforto. | **Cuffs & light restraint** — Restraining wrists or ankles with padded, leather, metal, thumb, or toe cuffs. Protect circulation and comfort. | **Esposas y contención suave (Cuffs & light restraint)** — Sujetar muñecas o tobillos con esposas acolchadas, de cuero, de metal, de pulgar o de dedo del pie. Cuida la circulación y la comodidad. |
| 47 | `item_blindfold`<br>`question_e2e4a2c9-eebf-41ab-be39-0bdc5cf223a3` | `c492506b-9899-4997-9359-fa91e14dad87` | **Venda nos olhos (Blindfold)** — Bloqueio temporário da visão para intensificar os demais sentidos e a expectativa consensual. | **Blindfold** — Temporarily blocking sight to heighten other senses and consensual anticipation. | **Antifaz o venda en los ojos (Blindfold)** — Bloqueo temporal de la vista para intensificar los demás sentidos y la expectativa consensual. |
| 48 | `item_sensory_deprivation`<br>`question_08097fba-137f-4ab0-8f59-c0fff3c83be3` | `fcb4709d-aca3-419b-bd8d-1207a76574bb` | **Privação sensorial (Sensory deprivation)** — Reduzir um ou mais sentidos (visão, audição, fala, olfato ou tato), com venda, abafadores de som ou isolamento do tato. | **Sensory deprivation** — Reducing one or more senses (sight, hearing, speech, smell, or touch) with a blindfold, ear protection, or touch isolation. | **Privación sensorial (Sensory deprivation)** — Reducir uno o más sentidos (vista, oído, habla, olfato o tacto) con venda, protección auditiva o aislamiento del tacto. |
| 49 | `item_cage_confinement`<br>`question_99fd6165-0d69-434b-8b52-d15aa88f72af` | `617f61c3-9354-42cc-9fa8-356bdcab1e8a` | **Gaiola ou confinamento (Cage or confinement)** — Permanência consensual em gaiola ou espaço restrito sob supervisão contínua e possibilidade de saída imediata. | **Cage or confinement** — Consensual time inside a cage or enclosed space with continuous supervision and immediate release capability. | **Jaula o confinamiento (Cage or confinement)** — Permanencia consensual en jaula o espacio reducido bajo supervisión continua y con salida inmediata disponible. |
| 50 | `item_full_body_bondage`<br>`question_2ab6f257-feea-4136-90d5-3fe332bb22df` | `5633cee4-cce3-403a-96c4-11c2dd5dde26` | **Bondage do corpo inteiro (Full-body bondage)** — Imobilização intensa, com braços, pernas e tronco presos ao mesmo tempo. Combine um sinal de parada e não deixe a pessoa sozinha. | **Full-body bondage** — Heavy restraint with arms, legs and torso tied at the same time. Agree on a stop signal and never leave the person alone. | **Bondage de cuerpo entero (Full-body bondage)** — Inmovilización intensa, con brazos, piernas y torso sujetos a la vez. Acuerda una señal para parar y no dejes sola a la persona. |
| 51 | `item_chastity`<br>`question_e2885d8c-0b61-48c8-8a61-4c22dad925c6` | `ef0e2b3d-cd01-43ba-8e63-a7c598b52fd8` | **Castidade (Chastity)** — Dispositivo ou regra que impede de tocar os próprios genitais ou de ter orgasmo sem permissão. Combinem antes como e quando soltar. | **Chastity** — A device or rule that prevents touching your own genitals or having an orgasm without permission. Agree beforehand how and when to release. | **Castidad (Chastity)** — Dispositivo o norma que impide tocarse los genitales o tener un orgasmo sin permiso. Acuerda con tu pareja cómo y cuándo soltar. |
| 52 | `item_mummification_encasement`<br>`question_5583b3d8-ea2e-4a94-a109-693da36102fc` | `20c7e738-87fc-4279-8a47-0a982ef4bc5b` | **Mumificação / envolvimento total (Mummification / encasement)** — Envolver o corpo em filme, fita ou saco. Nunca cubra nariz e boca, não deixe a pessoa sozinha e tenha uma tesoura de segurança à mão. | **Mummification / encasement** — Wrapping the body in film, tape or a sack. Never cover the nose and mouth, never leave the person alone, and keep safety shears at hand. | **Momificación / envoltura total (Mummification / encasement)** — Envolver el cuerpo en film, cinta o saco. Nunca cubras nariz ni boca, no dejes sola a la persona y ten tijeras de seguridad a mano. |
| 53 | `item_stress_positions`<br>`question_07a636e6-5476-4f8e-b167-7b9d3a2cf78e` | `b585514d-e29e-40ee-9eb4-7b819b6e8f90` | **Posições desconfortáveis (Stress positions)** — Manter uma posição cansativa ou dolorosa por um tempo definido antes. Combine pausas e um sinal de parada. | **Stress positions** — Holding a tiring or painful position for a set time. Agree on breaks and a stop signal. | **Posiciones incómodas (Stress positions)** — Mantener una posición cansada o dolorosa durante un tiempo fijado antes. Acuerda pausas y una señal para parar. |
| 54 | `item_mental_bondage`<br>`question_13d620d9-0eeb-42dc-8860-f2d511d0377e` | `630ec231-497b-4b14-97dc-0ce9409fb822` | **Bondage mental (Mental bondage)** — Ficar parado(a) só por ordem, sem nada que prenda o corpo. | **Mental bondage** — Staying still by command alone, with nothing physically holding you. | **Bondage mental (Mental bondage)** — Mantenerse inmóvil solo por una orden, sin nada que sujete el cuerpo. |
| 55 | `item_frames_spreaders`<br>`question_a0e848d5-8837-4ddf-a46f-9c344fc9878d` | `3228d9a2-597e-4c5b-85d7-f03ea4097a85` | **Cruz, tronco e barras afastadoras (Crosses, stocks and spreader bars)** — Estruturas que prendem o corpo em pé ou mantêm braços e pernas afastados. Não deixe a pessoa sozinha e combine um sinal de parada. | **Crosses, stocks and spreader bars** — Frames that hold the body upright or keep arms and legs apart. Never leave the person alone and agree on a stop signal. | **Cruz, cepo y barras separadoras (Crosses, stocks and spreader bars)** — Estructuras que sujetan el cuerpo de pie o mantienen brazos y piernas separados. No dejes sola a la persona y acuerda una señal para parar. |
| 56 | `item_arm_restraints`<br>`question_4746e196-b7df-4aad-b5fb-eaf36d75d640` | `bbf4916b-c7f2-421e-bdaa-34b7cfe369f8` | **Luvas de restrição, armbinder e camisa de força (Mitts, armbinders and straitjackets)** — Peças que prendem mãos e braços; armbinder é a bolsa de couro que junta os braços atrás das costas. Cuide da circulação e combine um sinal de parada. | **Mitts, armbinders and straitjackets** — Gear that keeps hands and arms bound; an armbinder is a leather sleeve that holds the arms together behind the back. Protect circulation and agree on a stop signal. | **Manoplas, armbinder y camisa de fuerza (Mitts, armbinders and straitjackets)** — Piezas que sujetan manos y brazos; el armbinder es una funda de cuero que junta los brazos detrás de la espalda. Cuida la circulación y acuerda una señal para parar. |
| 57 | `item_hoods_masks`<br>`question_a84c980c-5019-4593-a250-14337c4fc489` | `654b0fa7-4399-42f5-b4e1-8b192e14e5f5` | **Capuzes e máscaras (Hoods and masks)** — Capuzes, máscaras e máscaras de gás, pelo visual e pela sensação. Garanta sempre a respiração livre; isolar os sentidos fica em privação sensorial. | **Hoods and masks** — Hoods, masks and gas masks for how they look and feel. Always ensure free breathing; shutting off the senses is under sensory deprivation. | **Capuchas y máscaras (Hoods and masks)** — Capuchas, máscaras y máscaras de gas por su aspecto y su sensación. Garantiza siempre la respiración libre; aislar los sentidos está en privación sensorial. |
| 58 | `item_nose_hooks`<br>`question_2da35c13-8b81-491b-ba50-f17f722d1022` | `cd6eba25-b94a-418c-a472-fb39e3550a42` | **Ganchos e guias de nariz (Nose hooks and leads)** — Gancho ou guia preso ao nariz para controle e humilhação leve. Nunca puxe com força e combine um sinal de parada. | **Nose hooks and leads** — A hook or lead attached to the nose for control and mild humiliation. Never pull hard, and agree on a stop signal. | **Ganchos y correas de nariz (Nose hooks and leads)** — Gancho o correa sujeto a la nariz para control y humillación leve. Nunca tires con fuerza y acuerda una señal para parar. |

#### Grupo: Cenas de roleplay (`grp_roleplay_scenes` → slug sugerido `roleplay-scenes`, `categoryId`: `f33d2f23-ddca-46a5-a487-238a8ae2abac`) — 14 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 59 | `item_rp_authority`<br>`question_c1599aa8-04fa-4cb9-921d-487105752d10` | `74f6747e-c0fd-4907-bf2a-38ea0351e091` | **Figura de autoridade (Authority figure)** — Cenas entre adultos, como chefe e funcionário(a), professor(a) e aluno(a), ou figura religiosa e fiel. | **Authority figure** — Scenes between adults, such as boss and employee, teacher and student, or religious figure and follower. | **Figura de autoridad (Authority figure)** — Escenas entre adultos, como jefe o jefa y empleado o empleada, profesor o profesora y alumno o alumna, o figura religiosa y fiel. |
| 60 | `item_rp_medical`<br>`question_b39e1af2-542e-4a6b-a4b0-69b60f6cb11c` | `1f64e16f-7c2b-4a72-8576-0cc7450fbbf0` | **Cena médica (Medical scene)** — Exame, consulta ou hospital encenados, com ou sem instrumentos. Use só objetos limpos, feitos para esse uso. | **Medical scene** — Staged exam, appointment or hospital, with or without instruments. Use only clean objects made for this purpose. | **Escena médica (Medical scene)** — Examen, consulta u hospital escenificados, con o sin instrumental. Usa solo objetos limpios y pensados para ello. |
| 61 | `item_rp_interrogation_prison`<br>`question_f3155bc2-bc68-47a8-abeb-e2f584ac5b75` | `68ae9490-2254-4244-a0ac-458607b745ec` | **Interrogatório e prisão (Interrogation and prison)** — Encenação de interrogatório, cela ou carcereiro(a). Combine um sinal de parada. | **Interrogation and prison** — Staged interrogation, cell or jailer. Agree on a stop signal. | **Interrogatorio y prisión (Interrogation and prison)** — Escenificación de interrogatorio, celda o carcelero o carcelera. Acuerda una señal para parar. |
| 62 | `item_rp_kidnapping`<br>`question_c526560f-d0c4-4986-95f5-aae1efbd326d` | `455f84fb-c4be-4267-afa6-cdc522e710a3` | **Sequestro encenado (Staged kidnapping)** — Rapto combinado antes, com local, hora e sinal de parada definidos. | **Staged kidnapping** — An abduction agreed in advance, with place, time and stop signal defined. | **Secuestro escenificado (Staged kidnapping)** — Rapto acordado antes, con lugar, hora y señal de parada definidos. |
| 63 | `item_rp_blackmail`<br>`question_6811ece9-9e7e-453b-bfc7-bd5f64cb6324` | `ae728b9b-dba7-4588-96c6-91f79e93b9c6` | **Chantagem encenada (Staged blackmail)** — Ameaça fictícia como pretexto da cena, sem nenhum dado real envolvido. | **Staged blackmail** — A fictional threat as the scene's pretext, with no real information involved. | **Chantaje escenificado (Staged blackmail)** — Amenaza ficticia como pretexto de la escena, sin ningún dato real implicado. |
| 64 | `item_rp_damsel`<br>`question_b28b80de-ed15-46cb-86f7-b2f8d0ce941f` | `883ea9d4-15a3-4ace-bfb9-cba68a13e36e` | **Donzela em perigo / resgate (Damsel in distress / rescue)** — Uma pessoa é "salva" pela outra num enredo de fantasia. | **Damsel in distress / rescue** — One person is "rescued" by the other in a fantasy plot. | **Damisela en apuros / rescate (Damsel in distress / rescue)** — Una persona es "rescatada" por la otra en una trama de fantasía. |
| 65 | `item_rp_auction`<br>`question_498759c6-407e-41df-8a9b-04745be29964` | `d95015cb-0099-4b62-a065-5e475f093f50` | **Leilão encenado (Staged auction)** — A pessoa submissa é "leiloada" ou avaliada numa cena, só de mentira e com acordo prévio. | **Staged auction** — The submissive is "auctioned" or appraised in a scene, as pretend only and by prior agreement. | **Subasta escenificada (Staged auction)** — La persona sumisa es "subastada" o tasada en una escena, solo como ficción y con acuerdo previo. |
| 66 | `item_rp_paid_lent`<br>`question_cacd9a2a-d455-4e88-958e-e3c6544829cf` | `0a080401-ca8f-4b7e-829c-18c1bf02dba4` | **Prostituição / ser cedido(a), encenado (Prostitution / being lent out)** — Fantasia de "pagar" ou "emprestar" a pessoa, sem dinheiro real nem terceiros sem consentimento. | **Prostitution / being lent out (roleplay)** — Fantasy of "paying for" or "lending" the person, with no real money and no unconsenting third parties. | **Prostitución / que te cedan, escenificado (Prostitution / being lent out)** — Fantasía de "pagar" o "prestar" a la persona, sin dinero real ni terceros sin consentimiento. |
| 67 | `item_rp_ritual`<br>`question_e46a9c13-228a-4a06-a4f4-5f76201b5ca3` | `bdcfaf31-23cc-416d-8b45-c62ba5613171` | **Iniciação / ritual (Initiation / ritual)** — Cerimônia encenada de iniciação ou oferenda. | **Initiation / ritual** — A staged initiation or offering ceremony. | **Iniciación / ritual (Initiation / ritual)** — Ceremonia escenificada de iniciación u ofrenda. |
| 68 | `item_rp_living_doll`<br>`question_b781786e-cb9f-4127-8fcc-f992c0f6b6a9` | `47c0024b-a685-4726-8c31-116bb835f5fc` | **Boneca viva (Living doll)** — Ficar imóvel e sem reação enquanto a outra pessoa veste, posiciona e brinca com você como se fosse uma boneca. Combine pausas e um sinal de parada sem palavras. | **Living doll** — Staying still and unresponsive while the other person dresses, poses and plays with you like a doll. Agree on breaks and a stop signal that needs no words. | **Muñeca viviente (Living doll)** — Quedarte inmóvil y sin reacción mientras la otra persona te viste, te coloca y juega contigo como si fueras una muñeca. Acuerda pausas y una señal para parar sin palabras. |
| 69 | `item_rp_breeding`<br>`question_9dcea615-0227-4cc8-8814-70d43893790b` | `866a5d3d-01a7-44c3-a09a-75bbf7c776af` | **Gozar dentro (Breeding)** — Sexo com penetração e ejaculação dentro do corpo, com ou sem fantasia de gravidez. Combine contracepção e testagem antes: há risco de gravidez e de ISTs. | **Breeding** — Penetrative sex with ejaculation inside the body, with or without a pregnancy fantasy. Agree on contraception and testing beforehand: there is a risk of pregnancy and STIs. | **Eyacular dentro (Breeding)** — Sexo con penetración y eyaculación dentro del cuerpo, con o sin fantasía de embarazo. Acuerda antes anticoncepción y pruebas: hay riesgo de embarazo y de ITS. |
| 70 | `item_rp_free_use`<br>`question_ff8faff0-113f-449a-bb6e-33c3163d95fc` | `8f17a6f9-48d3-45d7-8898-928be8b58e87` | **Free use** — Disponibilidade sexual combinada em momentos definidos, sem pedir a cada vez. O acordo vale só dentro do combinado e pode ser retirado a qualquer momento. | **Free use** — Agreed sexual availability at set times, without asking each time. The agreement covers only what was agreed and can be withdrawn at any time. | **Free use** — Disponibilidad sexual acordada en momentos definidos, sin pedirlo cada vez. El acuerdo vale solo dentro de lo pactado y puede retirarse en cualquier momento. |
| 71 | `item_rp_age_play`<br>`question_8f8f8086-85cc-4590-87d5-a948f297629d` | `7ee6a325-3017-43c3-aa63-f92ff9f02233` | **Regressão de idade entre adultos (Ageplay / regression between adults)** — Interpretar uma idade diferente da sua, entre adultos e sem qualquer referência a menores de idade. | **Ageplay / regression between adults** — Playing an age different from your own, between adults and with no reference whatsoever to minors. | **Regresión de edad entre adultos (Ageplay / regression between adults)** — Interpretar una edad distinta de la propia, entre adultos y sin ninguna referencia a menores de edad. |
| 72 | `item_rp_raceplay`<br>`question_53730faf-c141-409f-a4cb-d3ee95841db9` | `594c21b0-b442-4f20-8f44-9f8a324d4f74` | **Raceplay** — Encenação entre adultos que usa diferenças de origem ou etnia, combinada em detalhe. Não autoriza ofensa fora da cena. | **Raceplay** — Roleplay between adults that uses differences in origin or ethnicity, agreed in detail. It does not permit offense outside the scene. | **Raceplay** — Escenificación entre adultos que usa diferencias de origen o etnia, acordada en detalle. No autoriza ofensas fuera de la escena. |

#### Grupo: Dominação, Submissão e Poder (D/s) (`grp_domination_power` → slug sugerido `domination-power`, `categoryId`: `dff237fc-f33b-4e48-a94d-5c97457725ae`) — 17 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 73 | `item_domestic_servitude`<br>`question_7211ad37-26c4-48d0-a9cf-abafc4fcc810` | `4a8250a3-31ec-45b6-afb2-e3d34a6efaf8` | **Serviço doméstico (Domestic servitude)** — Cuidar, organizar ou atender o(a) parceiro(a), como lustrar botas, servir bebidas ou dirigir, em um clima de brincadeira ou de regras combinadas. | **Domestic servitude** — Caring for, tidying up for, or serving a partner, such as polishing boots, serving drinks, or driving, in a playful or agreed-rules setting. | **Servicio doméstico (Domestic servitude)** — Cuidar, ordenar o atender a la pareja, como lustrar botas, servir bebidas o conducir, en un clima lúdico o de reglas acordadas. |
| 74 | `item_pet_play`<br>`question_e197f405-bbec-45ec-b9dc-388236d85fe0` | `c93d314c-e531-4fa1-83af-6a14dafbea4f` | **Pet play** — Roleplay em que um participante assume características e postura de animal de estimação sob cuidado ou comando do(a) tutor(a). | **Pet play** — Roleplay in which one participant adopts pet-like mannerisms under the care or guidance of a handler. | **Pet play** — Roleplay en el que una persona adopta rasgos y postura de mascota bajo el cuidado o guía de quien cuida. |
| 75 | `item_consensual_discipline`<br>`question_ae6256dd-14bf-43d5-855e-e07d26e801a4` | `535ff2cb-a54f-490f-b5b9-d059bd70cc6b` | **Disciplina e punição consensual (Consensual discipline & punishment)** — Regras, tarefas e correções combinadas (como um sermão), dentro de limites claros. | **Consensual discipline & punishment** — Pre-agreed rules, tasks, and corrections (such as a lecture) within clear limits. | **Disciplina y castigo consensual (Consensual discipline & punishment)** — Reglas, tareas y correcciones acordadas (como un sermón), dentro de límites claros. |
| 76 | `item_orgasm_control`<br>`question_ae0091be-ae4b-4b73-b3a3-e1f68ba32e2a` | `8412997a-3347-4471-b571-c81a7a760b8b` | **Controle e negação de orgasmo (Orgasm control & denial)** — Permissão, adiamento ou restrição temporária do clímax mediante regras previamente acordadas. | **Orgasm control & denial** — Granting, delaying, or restricting climax according to mutually agreed scene or dynamic rules. | **Control y negación del orgasmo (Orgasm control & denial)** — Permiso, aplazamiento o restricción temporal del clímax mediante reglas previamente acordadas. |
| 77 | `item_body_worship`<br>`question_bfb8def3-3727-40f3-b64e-a065400a2161` | `8b4edc83-d3ce-4ec0-9e4d-07d3280ead9a` | **Adoração corporal (Body worship)** — Devoção e atenção dirigidas a partes do corpo (como genitais, nádegas ou torso), com beijos e toques. | **Body worship** — Devotion and attention given to body parts (such as genitals, buttocks, or torso), with kisses and touch. | **Adoración corporal (Body worship)** — Devoción y atención dirigidas a partes del cuerpo (como genitales, glúteos o torso), con besos y caricias. |
| 78 | `item_begging`<br>`question_949c5a1f-6b97-4425-9638-ccfb20fb9e41` | `91e3783b-ab7f-4c7d-9c67-97eda2f28075` | **Implorar (Begging)** — Pedir com insistência por toque, orgasmo ou permissão. | **Begging** — Pleading for touch, orgasm or permission. | **Suplicar (Begging)** — Pedir con insistencia contacto, un orgasmo o permiso. |
| 79 | `item_forced_orgasm`<br>`question_48674856-3ea2-4c9c-9fda-fbbb9c8a4c43` | `a9c84f9c-68b3-44b2-b4ce-2d72ac66fb52` | **Orgasmos forçados (Forced orgasms)** — Provocar vários orgasmos seguidos, até além do que a pessoa pediria, só dentro do que foi combinado. Pare se ela usar a safeword. | **Forced orgasms** — Bringing on repeated orgasms beyond what the person would ask for, only within agreed limits. Stop if the person uses the safeword. | **Orgasmos forzados (Forced orgasms)** — Provocar orgasmos seguidos más allá de lo que la persona pediría, solo dentro de lo acordado. Para si la persona usa la safeword. |
| 80 | `item_clothing_control`<br>`question_6e78e84d-c72e-4801-83b1-c9062276b2da` | `8bdece6a-6109-4a57-aa5c-c05abba4a5b1` | **Controle de roupas e nudez (Clothing and nudity control)** — A pessoa dominante escolhe o que a outra veste ou quando fica nua. | **Clothing and nudity control** — The dominant chooses what the other wears or when they are naked. | **Control de ropa y desnudez (Clothing and nudity control)** — La persona dominante elige qué viste la otra o cuándo está desnuda. |
| 81 | `item_symbolic_accessory`<br>`question_7b26a491-a7a8-4c85-9f33-40ab4db9760c` | `e15e03dc-d872-4e1f-9fce-9668d2a7e0e1` | **Acessório simbólico de posse (Symbolic ownership accessory)** — Coleira discreta, pulseira ou anel usados no dia a dia como sinal da dinâmica. | **Symbolic ownership accessory** — A discreet collar, bracelet or ring worn daily as a sign of the dynamic. | **Accesorio simbólico de pertenencia (Symbolic ownership accessory)** — Collar discreto, pulsera o anillo que se llevan a diario como señal de la dinámica. |
| 82 | `item_lifestyle_control`<br>`question_d75368fb-6730-4272-ac0f-8c2e690b2fe3` | `326682ee-dfaa-43bc-bb15-d920410c8cbc` | **Controle de rotina (Lifestyle control)** — Regras sobre comida, sono, exercício ou uso do banheiro. O controle nunca pode pôr a saúde em risco. | **Lifestyle control** — Rules about food, sleep, exercise or bathroom use. Control must never put health at risk. | **Control de la rutina (Lifestyle control)** — Reglas sobre comida, sueño, ejercicio o uso del baño. El control nunca puede poner en riesgo la salud. |
| 83 | `item_crawling`<br>`question_553ce124-bf2b-4da0-9fc0-c46c5f44016b` | `eaf3c4ff-e7d6-4694-b61a-cf332b1668ea` | **Rastejar / andar de quatro (Crawling)** — Deslocar-se de joelhos ou de quatro por ordem. Use joelheiras ou piso macio. | **Crawling** — Moving on knees or all fours on command. Use knee pads or soft flooring. | **Gatear (Crawling)** — Desplazarse de rodillas o a cuatro patas por orden. Usa rodilleras o suelo blando. |
| 84 | `item_human_furniture`<br>`question_4d60e9e0-cd2e-480b-bc5d-1ccbc2fcc0ac` | `ea0aa5b8-7bf1-48c4-9243-a0f6e8fbe754` | **Móvel ou objeto de arte humano (Human furniture or art)** — Servir de mesa, apoio de pés ou peça decorativa, ficando imóvel. Combine pausas e um sinal de parada. | **Human furniture or art** — Serving as a table, footrest or decorative piece, holding still. Agree on breaks and a stop signal. | **Mueble u obra de arte humana (Human furniture or art)** — Servir de mesa, reposapiés o pieza decorativa, sin moverse. Acuerda pausas y una señal para parar. |
| 85 | `item_journaling`<br>`question_175dc5cb-c0a7-4297-948d-ded54cc6f293` | `88ba767a-40e4-4295-b6cd-ec160f031dcf` | **Diário de submissão (Submission journal)** — Escrever um diário ou relatório para a pessoa dominante. | **Submission journal** — Keeping a journal or reports for the dominant. | **Diario de sumisión (Submission journal)** — Escribir un diario o informes para la persona dominante. |
| 86 | `item_hypnosis`<br>`question_a47c0d48-d07f-468b-9e66-61ed46b6e6a3` | `7adf2c01-fc91-4dae-8757-c3c5b84a3a28` | **Hipnose erótica (Erotic hypnosis)** — Hipnose ou transe induzidos com palavras-gatilho combinadas antes. Combine como acordar a pessoa e nunca a deixe sozinha. | **Erotic hypnosis** — Hypnosis or trance induced with trigger words agreed in advance. Agree on how to bring the person out of it and never leave them alone. | **Hipnosis erótica (Erotic hypnosis)** — Hipnosis o trance inducidos con palabras clave acordadas antes. Acuerda cómo despertar a la persona y no la dejes sola. |
| 87 | `item_competition`<br>`question_e1000faa-d563-4682-a78d-acd7e530839c` | `5dca0ad1-4b6a-471b-b9db-1f13f270d86f` | **Competições entre submissos(as) (Submissive competitions)** — Disputas entre pessoas submissas, ou com a pessoa dominante, com prêmio ou castigo. | **Submissive competitions** — Contests between submissives, or with the dominant, with a reward or penalty. | **Competiciones entre personas sumisas (Submissive competitions)** — Retos entre personas sumisas, o con la persona dominante, con premio o castigo. |
| 88 | `item_public_discreet_play`<br>`question_ec7a7a51-4e7d-4acb-80f6-89051d35e0f9` | `7de1ae10-2bb1-4195-b8da-757cce75f813` | **Jogo discreto em público (Discreet public play)** — Ordens ou brinquedos discretos em lugar público. Ninguém de fora percebe ou participa, e não há exposição sexual a terceiros. | **Discreet public play** — Discreet commands or toys in a public place. No outsider notices or takes part, and there is no sexual exposure to others. | **Juego discreto en público (Discreet public play)** — Órdenes o juguetes discretos en un lugar público. Nadie ajeno lo nota ni participa, y no hay exposición sexual a terceros. |
| 89 | `item_forced_bisexuality`<br>`question_86696ef9-d408-4fa9-9358-f1b289f369c1` | `45145024-7521-4f2b-a986-b5b40b6c5745` | **Bissexualidade combinada (Agreed bisexual play)** — Por ordem combinada antes, interagir com alguém do mesmo gênero. Fora da cena, a orientação de ninguém é imposta. | **Agreed bisexual play** — By prior agreement, being ordered to play with someone of the same gender. Outside the scene, no one's orientation is imposed. | **Bisexualidad acordada (Agreed bisexual play)** — Por orden acordada antes, interactuar con alguien del mismo género. Fuera de la escena, no se impone la orientación de nadie. |

#### Grupo: Fluidos corporais (`grp_body_fluids` → slug sugerido `body-fluids`, `categoryId`: `dedf36ad-48c5-4894-84a1-eea2c8b9d907`) — 9 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 90 | `item_cum_play`<br>`question_0db2d5f9-daae-4276-8b27-ae5c008bd40a` | `10db13fe-16c5-4bf3-bdbe-7cee0768e11d` | **Jogos com sêmen (Cum play)** — Ejaculação no corpo, no rosto ou na boca, e engolir. Combine testagem e barreiras antes: há risco de ISTs. | **Cum play** — Ejaculation on the body, face or in the mouth, and swallowing. Agree on testing and barriers beforehand: there is STI risk. | **Juegos con semen (Cum play)** — Eyaculación en el cuerpo, la cara o la boca, y tragar. Acuerda antes pruebas y barreras: hay riesgo de ITS. |
| 91 | `item_spit_saliva`<br>`question_7923bbca-c838-4a5e-8e4e-7d07e1a228e6` | `b7f449fd-b9bc-412b-a285-d01ba5142a0f` | **Saliva / cuspir (Spit / saliva)** — Cuspir na pessoa ou na boca dela, ou brincar com saliva. Combine antes onde pode e onde não. | **Spit / saliva** — Spitting on your partner or into their mouth, or playing with saliva. Agree beforehand where it is and isn't okay. | **Saliva / escupir (Spit / saliva)** — Escupir a la persona o en su boca, o jugar con saliva. Acuerda antes dónde sí y dónde no. |
| 92 | `item_sweat_scent`<br>`question_5ffb1fdd-405f-4cf1-9f30-0ecf7c6f973d` | `81413cb0-908e-46d8-a6ff-9f16adb071c8` | **Suor e cheiros (Sweat and scent)** — Atração pelo suor e pelos cheiros naturais do corpo. | **Sweat and scent** — Attraction to sweat and natural body odors. | **Sudor y olores (Sweat and scent)** — Atracción por el sudor y los olores naturales del cuerpo. |
| 93 | `item_vaginal_fluids`<br>`question_c1da2fe0-f8fd-46b1-8738-cce133c4ca64` | `b2d802fd-9201-4194-804d-6a8979a59cf2` | **Fluidos vaginais / squirt (Vaginal fluids / squirting)** — Contato com a lubrificação vaginal e a ejaculação feminina. | **Vaginal fluids / squirting** — Contact with vaginal lubrication and female ejaculation. | **Fluidos vaginales / squirt (Vaginal fluids / squirting)** — Contacto con la lubricación vaginal y la eyaculación femenina. |
| 94 | `item_watersports`<br>`question_4610293e-4702-4ccc-bd46-4553842570cf` | `5079250c-c691-4e2c-a092-6fb6f38c6588` | **Chuva dourada / urina (Watersports)** — Urinar sobre a outra pessoa ou receber. Evite rosto e feridas abertas. | **Watersports (urine)** — Urinating on your partner or receiving it. Avoid the face and open wounds. | **Lluvia dorada / orina (Watersports)** — Orinar sobre la otra persona o recibirlo. Evita la cara y las heridas abiertas. |
| 95 | `item_lactation`<br>`question_54b9fc4d-2825-42c1-ae4d-53fbb103dad0` | `5b96dcb0-27a8-414e-a963-7ddac289ac16` | **Lactação (Lactation)** — Atração por seios lactantes e leite materno, entre adultos. | **Lactation** — Attraction to lactating breasts and breast milk, between adults. | **Lactancia (Lactation)** — Atracción por pechos lactantes y leche materna, entre adultos. |
| 96 | `item_menstruation`<br>`question_69a4392b-bc6e-4f84-b6a5-ee84b4547dff` | `215cac23-b541-4678-b3dc-92e75c1b4a0a` | **Menstruação (Menstruation)** — Sexo ou contato durante a menstruação. Combine testagem de ISTs (infecções sexualmente transmissíveis). | **Menstruation** — Sex or contact during menstruation. Agree on testing for STIs (sexually transmitted infections). | **Menstruación (Menstruation)** — Sexo o contacto durante la menstruación. Acuerda pruebas de ITS (infecciones de transmisión sexual). |
| 97 | `item_scat`<br>`question_f1844226-9923-4dea-b942-04050157688c` | `b08010e1-7b5b-4292-94ee-9c6554e4c9c4` | **Fezes (Scat)** — ALERTA RACK (Alto Risco): contato com fezes. Alto risco de infecção; nunca ingerir nem levar a mucosas. | **Scat (feces)** — RACK WARNING (High Risk): contact with feces. High risk of infection; never ingest or bring near mucous membranes. | **Heces (Scat)** — ALERTA RACK (Alto Riesgo): contacto con heces. Alto riesgo de infección; nunca ingerir ni llevar a mucosas. |
| 98 | `item_vomit`<br>`question_7ce42645-6f66-47c9-9e11-a07f732431ac` | `8a1e1c46-29b5-4378-bf6a-e7d03b7f009c` | **Vômito (Vomit)** — ALERTA RACK (Alto Risco): provocar ou ter contato com vômito. Risco de aspiração e de lesão no esôfago. | **Vomit** — RACK WARNING (High Risk): inducing or contact with vomit. Risk of aspiration and esophageal injury. | **Vómito (Vomit)** — ALERTA RACK (Alto Riesgo): provocar o tener contacto con vómito. Riesgo de aspiración y de lesión en el esófago. |

#### Grupo: Grupo, exibição e voyeurismo (`grp_group_exhibition` → slug sugerido `group-exhibition`, `categoryId`: `bfb9575a-df06-4bcd-992d-3dc3abda57da`) — 8 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 99 | `item_threesome`<br>`question_ff1e732b-bcde-452f-9712-019f92c3b7a4` | `3b30be81-6cb9-40ad-bd48-464b83c60291` | **Trio ou ménage (Threesome)** — Sexo a três, com o acordo de todas as pessoas, em qualquer combinação de gêneros. | **Threesome** — Sex with three people, with everyone's agreement, in any gender combination. | **Trío (Threesome)** — Sexo entre tres personas, con el acuerdo de todas, en cualquier combinación de géneros. |
| 100 | `item_exhibitionism`<br>`question_6a60f44c-a6f2-46a6-9a91-d3f90dbdc85f` | `fe116abf-54c9-46f7-becf-6191fba3e533` | **Exibicionismo (Exhibitionism)** — Ser visto(a) por outras pessoas que consentem, em clube, festa ou on-line. | **Exhibitionism** — Being watched by consenting others, at a club, party or online. | **Exhibicionismo (Exhibitionism)** — Que otras personas que consienten te vean, en un club, una fiesta u online. |
| 101 | `item_voyeurism`<br>`question_a941ada5-c29f-4161-bf5a-b85fc91fa467` | `ac583e5a-ea82-447c-8b67-44485977c718` | **Voyeurismo (Voyeurism)** — Assistir outras pessoas que consentem em ser vistas. | **Voyeurism** — Watching others who consent to being watched. | **Voyeurismo (Voyeurism)** — Mirar a otras personas que consienten ser vistas. |
| 102 | `item_cuckold_scenes`<br>`question_244145ff-f575-4139-b7df-65368e4a0790` | `f9413060-14a6-4bc7-81ec-f25c1d78d1d1` | **Parceiro(a) com outra pessoa (Cuckold / cuckquean scenes)** — Ver ou saber, com acordo prévio, que a pessoa parceira está com outra, com ou sem humilhação combinada. Cuckquean é a versão em que quem assiste é uma mulher. | **Cuckold / cuckquean scenes** — Watching or knowing, by prior agreement, that your partner is with someone else, with or without agreed humiliation. Cuckquean is the version where the one watching is a woman. | **Tu pareja con otra persona (Cuckold / cuckquean scenes)** — Ver o saber, por acuerdo previo, que tu pareja está con otra persona, con o sin humillación pactada. Cuckquean es la versión en la que quien mira es una mujer. |
| 103 | `item_orgy`<br>`question_d950ef17-74ba-43a6-a7cb-05f1a10d67fa` | `12348beb-afa4-401c-97c4-799f25bb5b82` | **Orgia / sexo em grupo (Orgy / group sex)** — Sexo com várias pessoas ao mesmo tempo. Combine antes limites, barreiras e testagem com todas. | **Orgy / group sex** — Sex with several people at once. Agree beforehand on limits, barriers and testing with everyone. | **Orgía / sexo en grupo (Orgy / group sex)** — Sexo con varias personas a la vez. Acuerda antes límites, barreras y pruebas con todas. |
| 104 | `item_gangbang`<br>`question_801523fa-6731-42aa-8640-584e6740923b` | `46ff3aa9-67a3-4272-b18b-dc4dbaa408e0` | **Gang bang** — Uma pessoa é o foco sexual de três ou mais pessoas. Combine antes limites, barreiras, testagem e um sinal de parada. | **Gang bang** — One person is the sexual focus of three or more people. Agree beforehand on limits, barriers, testing and a stop signal. | **Gang bang** — Una persona es el foco sexual de tres o más personas. Acuerda antes límites, barreras, pruebas y una señal para parar. |
| 105 | `item_glory_hole_anonymity`<br>`question_dd2ae23a-39d0-4ca6-9067-22004ce49952` | `b11b61db-1be7-4858-ac21-0dc775bc133a` | **Alguém que você não vê (Glory hole / unseen partner)** — Contato sexual através de uma abertura em parede ou divisória, sem ver quem está do outro lado. Use barreira de proteção e combine limites antes. | **Glory hole / unseen partner** — Sexual contact through an opening in a wall or partition, without seeing who is on the other side. Use protection and agree on limits beforehand. | **Alguien a quien no ves (Glory hole / unseen partner)** — Contacto sexual a través de una abertura en una pared o tabique, sin ver quién está al otro lado. Usa protección y acuerda límites antes. |
| 106 | `item_bukkake`<br>`question_84796e44-86de-44e2-9618-d8fd8a47d6c5` | `407d8bdc-70a3-4e08-b781-f85a9129f514` | **Bukkake** — Várias pessoas ejaculam sobre uma só. Combine antes testagem, onde pode e onde não, e um sinal de parada. | **Bukkake** — Several people ejaculate on one person. Agree beforehand on testing, where is and isn't okay, and a stop signal. | **Bukkake** — Varias personas eyaculan sobre una sola. Acuerda antes pruebas, dónde sí y dónde no, y una señal para parar. |

#### Grupo: Impact Play (`grp_impact_play` → slug sugerido `impact-play`, `categoryId`: `ff3c0fdb-c5e4-4495-9c7f-6abdade5b7d0`) — 10 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 107 | `item_spanking_manual`<br>`question_0dd36a6b-4719-497f-b116-83e9894d0978` | `d65cdd26-afc8-4f9a-862c-91e4b96dc14e` | **Spanking manual, com as mãos (Manual spanking)** — Palmadas com a mão aberta em áreas seguras como glúteos e parte posterior das coxas. | **Manual spanking (Open hand)** — Open-hand spanking focused on padded, anatomically safe areas such as buttocks and upper thighs. | **Spanking manual, con las manos (Manual spanking)** — Azotes con la mano abierta en zonas seguras como glúteos y parte posterior de los muslos. |
| 108 | `item_crop`<br>`question_4517169e-b2b9-4147-ac5f-d1c94213f83f` | `27860c94-86f3-4459-89ba-0280df70901f` | **Chibata curta (Riding crop)** — Haste flexível com ponta de couro usada para estalos pontuais, som e estímulo visual ou tátil. | **Riding crop** — Flexible shaft with a leather popper used for targeted stings, sound, and visual or tactile play. | **Fusta corta (Riding crop)** — Vara flexible con punta de cuero usada para chasquidos puntuales, sonido y estímulo visual o táctil. |
| 109 | `item_face_slapping`<br>`question_3e701a25-3014-46c2-8f03-5845ac8e98ee` | `0fcef2df-2c85-49af-8394-d4b12b47f48b` | **Tapa no rosto (Face slapping)** — Impacto facial leve a moderado; exige alinhamento prévio rigoroso para evitar regiões sensíveis como ouvidos, nariz, olhos e mandíbula. | **Face slapping** — Light to moderate facial impact; requires strict prior alignment to avoid ears, nose, eyes, and jaw joints. | **Bofetada en el rostro (Face slapping)** — Impacto facial suave a moderado; exige acuerdo previo estricto para evitar zonas sensibles como oídos, nariz, ojos y mandíbula. |
| 110 | `item_whip`<br>`question_d0c5748b-85eb-4a08-8e19-f510854d3256` | `b149363c-3207-48cd-9526-65d0585234ab` | **Chicote (Whip)** — Chicote de uma cauda, de nove caudas ou cauda de dragão, mais intenso que o flogger. Exige prática: pode cortar a pele e só deve acertar áreas seguras. | **Whip** — Single-tail, nine-tail (cat-o'-nine-tails) or dragon-tail whip, more intense than a flogger. Takes practice: it can cut skin and should only strike safe areas. | **Látigo (Whip)** — Látigo de una cola, de nueve colas o de cola de dragón, más intenso que el flogger. Requiere práctica: puede cortar la piel y solo debe golpear zonas seguras. |
| 111 | `item_body_slapping`<br>`question_07c7e6b5-2acd-4f85-b521-e833c89a68e0` | `5db53eb6-4268-4d40-ae88-3b84baf0b0c0` | **Tapas no corpo (Body slapping)** — Tapas com a mão aberta em seios, costas ou barriga. Nádegas e coxas ficam no spanking. | **Body slapping** — Open-hand slaps on breasts, back or belly. Buttocks and thighs are under spanking. | **Palmadas en el cuerpo (Body slapping)** — Golpes con la mano abierta en pechos, espalda o vientre. Nalgas y muslos están en spanking. |
| 112 | `item_genital_slapping`<br>`question_48fbc1c0-fc19-4d9d-915a-858f28a477fe` | `0ab5b2c5-1d0b-4156-8594-1171d14d7c04` | **Tapas na genitália (Genital slapping)** — Tapas leves ou moderados na vulva, no pênis ou nos testículos. Combine a força e um sinal de parada. | **Genital slapping** — Light or moderate slaps on the vulva, penis or testicles. Agree on the force and a stop signal. | **Palmadas en los genitales (Genital slapping)** — Golpes leves o moderados en la vulva, el pene o los testículos. Acuerda la fuerza y una señal para parar. |
| 113 | `item_punching_beating`<br>`question_44447008-1285-442c-aaf4-81b117b1dcf6` | `57907055-dd1b-407a-a8b3-802dd0119990` | **Socos e surras (Punching and beatings)** — Impacto forte com punho ou objeto pesado. Evite cabeça, coluna, rins e articulações, e combine um sinal de parada. | **Punching and beatings** — Hard impact with fists or heavy objects. Avoid head, spine, kidneys and joints, and agree on a stop signal. | **Puñetazos y palizas (Punching and beatings)** — Impacto fuerte con el puño u objetos pesados. Evita cabeza, columna, riñones y articulaciones, y acuerda una señal para parar. |
| 114 | `item_bastinado`<br>`question_93c58bd2-d722-4745-a835-96fc4617881e` | `d8660352-235b-43fc-9154-ed78725573a8` | **Bastinado (Foot whipping)** — Golpes na sola dos pés com a mão ou um instrumento. Combine a força antes e um sinal de parada. | **Foot whipping** — Strikes to the soles of the feet with the hand or an implement. Agree on the force beforehand and a stop signal. | **Bastinado (Foot whipping)** — Golpes en las plantas de los pies con la mano o un instrumento. Acuerda la intensidad antes y una señal para parar. |
| 115 | `item_trampling`<br>`question_cf29ef60-b9bc-40a8-a019-cd1460e1a527` | `19e91625-d79d-4f39-b976-9eaf5fab984d` | **Pisoteio (Trampling)** — Pisar no corpo da outra pessoa, de pés descalços ou calçados, controlando o peso. Evite rosto, pescoço e coluna. | **Trampling** — Stepping on your partner's body, barefoot or in shoes, controlling the weight. Avoid the face, neck and spine. | **Pisoteo (Trampling)** — Pisar el cuerpo de la otra persona, con los pies descalzos o con calzado, controlando el peso. Evita cara, cuello y columna. |
| 116 | `item_wrestling`<br>`question_e6d8ff80-2792-48fe-bb4a-11115bc6ed4b` | `b6def83c-67ba-4e8a-9143-49963b9f0dd6` | **Luta livre consensual (Consensual wrestling)** — Disputa física combinada para dominar a outra pessoa. Combine limites de força e um sinal de parada. | **Consensual wrestling** — Agreed physical struggle to overpower your partner. Agree on strength limits and a stop signal. | **Lucha consensuada (Consensual wrestling)** — Forcejeo físico acordado para dominar a la otra persona. Acuerda límites de fuerza y una señal para parar. |

#### Grupo: Práticas de Borda e Alto Risco (RACK) (`grp_breath_edge` → slug sugerido `breath-edge`, `categoryId`: `a6f30b2a-9079-4730-b485-6138e615c81f`) — 11 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 117 | `item_breathplay_choking`<br>`question_618019f0-efeb-4b65-b8ed-0caeb3d8f0fe` | `8ab3372d-53a8-4ad4-a433-b54905e7f7da` | **Controle de respiração (Breathplay / Choking)** — ALERTA RACK (Alto Risco): Envolve risco real de hipóxia, lesão vascular, desmaio e parada cardiorrespiratória. Nunca pratique sem estudo aprofundado, sinal não verbal ativo e consentimento explícito e informado. | **Breathplay / Choking** — RACK WARNING (High Risk): Carries serious risks of hypoxia, vascular injury, fainting, and cardiac arrest. Never engage without deep safety education, an active non-verbal drop signal, and explicit informed consent. | **Control de respiración (Breathplay / Choking)** — ALERTA RACK (Alto Riesgo): Implica riesgo real de hipoxia, lesión vascular, desmayo y paro cardiorrespiratorio. Nunca lo practiques sin estudio profundo, señal no verbal activa y consentimiento explícito e informado. |
| 118 | `item_fear_play`<br>`question_cd5fddfa-094d-4b23-88bc-e5563165d36b` | `d68c26c8-b4ab-4b02-a6e0-afd6d31eeb2e` | **Fear play** — ALERTA RACK (Alto Risco): Indução controlada de adrenalina e sobressalto. Pode desencadear crises de pânico ou dissociação; exige safewords inequívocos, checagens constantes e aftercare dedicado. | **Fear play** — RACK WARNING (High Risk): Controlled induction of adrenaline and startle responses. Can trigger panic or dissociation; requires unmistakable safewords, continuous check-ins, and dedicated aftercare. | **Fear play** — ALERTA RACK (Alto Riesgo): Inducción controlada de adrenalina y sobresalto. Puede desencadenar crisis de pánico o disociación; exige safewords inequívocos, chequeos constantes y aftercare dedicado. |
| 119 | `item_blood_cutting`<br>`question_accefd7c-9507-4f18-8574-bcf399668768` | `72c63de0-0bfc-4f7a-9616-86fe6a36af62` | **Sangue e cortes (Bloodplay & cutting)** — ALERTA RACK (Alto Risco): Envolve risco de infecções, transmissão de patógenos sanguíneos, hemorragia e cicatrizes permanentes. Requer esterilização hospitalar, lâminas descartáveis e testagem prévia de ISTs e de doenças transmitidas pelo sangue. | **Bloodplay & cutting** — RACK WARNING (High Risk): Carries risks of infection, bloodborne pathogen transmission, hemorrhage, and permanent scarring. Requires medical-grade sterilization, single-use blades, and prior STI/bloodborne testing. | **Sangre y cortes (Bloodplay & cutting)** — ALERTA RACK (Alto Riesgo): Conlleva riesgo de infecciones, transmisión de patógenos sanguíneos, hemorragia y cicatrices permanentes. Exige esterilización clínica, hojas desechables y pruebas previas de ITS y de enfermedades transmitidas por la sangre. |
| 120 | `item_fire_play`<br>`question_e64648c9-b59d-4fba-817e-cc7c01e72020` | `15403ec0-14fb-45b6-9a94-dfb6c470f90e` | **Fogo e queimaduras (Fire play / burns)** — ALERTA RACK (Alto Risco): chama rápida sobre a pele com álcool. Exige treino, extintor e toalha úmida. | **Fire play / burns** — RACK WARNING (High Risk): brief flame on the skin using alcohol. Requires training, an extinguisher and a damp towel. | **Fuego y quemaduras (Fire play / burns)** — ALERTA RACK (Alto Riesgo): llama breve sobre la piel con alcohol. Requiere formación, extintor y toalla húmeda. |
| 121 | `item_sounding`<br>`question_310f2195-4e77-4c82-a642-5e651d5c8245` | `1a8de063-87db-40c8-a5a4-973b01fc8f92` | **Sondagem uretral (Urethral sounding)** — ALERTA RACK (Alto Risco): inserir sondas esterilizadas na uretra. Risco de infecção e lesão. | **Urethral sounding** — RACK WARNING (High Risk): inserting sterile sounds (thin, smooth rods) into the urethra. Risk of infection and injury. | **Sondaje uretral (Urethral sounding)** — ALERTA RACK (Alto Riesgo): introducir sondas esterilizadas en la uretra. Riesgo de infección y lesión. |
| 122 | `item_water_play`<br>`question_17d8f7cd-4979-4859-b3a4-4cd407b5e1ad` | `25089c97-85c7-4e8a-a932-2793f61fcd9c` | **Jogo com água (Water play)** — ALERTA RACK (Alto Risco): afogamento simulado ou contenção sob água. Risco real de aspiração e morte. | **Water play** — RACK WARNING (High Risk): simulated drowning or restraint under water. Real risk of aspiration and death. | **Juego con agua (Water play)** — ALERTA RACK (Alto Riesgo): ahogamiento simulado o inmovilización bajo el agua. Riesgo real de aspiración y muerte. |
| 123 | `item_permanent_marks`<br>`question_bb11cbc5-7055-414c-822f-c08fe1e9f0dd` | `088e0bc7-d463-4a01-8fcd-22c96b9abd2d` | **Marcas permanentes (Permanent marks)** — ALERTA RACK (Alto Risco): marca com ferro quente (branding), cicatriz desenhada (escarificação) ou tatuagem. Deixa marca para sempre; só com profissional. | **Permanent marks** — RACK WARNING (High Risk): branding (burning a mark into the skin), scarification (designing scars) or tattooing. Leaves lifelong marks; professionals only. | **Marcas permanentes (Permanent marks)** — ALERTA RACK (Alto Riesgo): marca con hierro candente (branding), cicatriz dibujada (escarificación) o tatuaje. Deja marca para siempre; solo con profesionales. |
| 124 | `item_abandonment`<br>`question_28baaa57-7c6b-45dc-aac0-d02b88579a11` | `647a0363-84fa-41f5-9ea8-9b8d21e3148d` | **Abandono temporário (Temporary abandonment)** — ALERTA RACK (Alto Risco): ficar contido(a) e sozinho(a) de verdade por poucos minutos. Combine antes o tempo máximo e um jeito de pedir ajuda, e nunca use amarras no pescoço. | **Temporary abandonment** — RACK WARNING (High Risk): being restrained and truly left alone for a few minutes. Agree beforehand on the maximum time and a way to call for help, and never use restraints on the neck. | **Abandono temporal (Temporary abandonment)** — ALERTA RACK (Alto Riesgo): quedarte con el cuerpo sujeto y totalmente a solas unos pocos minutos. Acuerda antes el tiempo máximo y una forma de pedir ayuda, y nunca uses ataduras en el cuello. |
| 125 | `item_sleep_play`<br>`question_8d37022b-b0f8-47fe-b387-a34bc0450ddc` | `213f5691-89c4-4b70-b86f-08a517e26092` | **Sleep play** — ALERTA RACK (Alto Risco): iniciar o toque enquanto a pessoa dorme, só com acordo prévio explícito, que pode ser retirado a qualquer momento. | **Sleep play** — RACK WARNING (High Risk): starting touch while the person sleeps, only with explicit prior agreement that can be withdrawn at any time. | **Sleep play** — ALERTA RACK (Alto Riesgo): iniciar el contacto mientras la persona duerme, solo con acuerdo previo explícito que puede retirarse en cualquier momento. |
| 126 | `item_injections`<br>`question_fafbaa29-1045-4ef3-a34d-747c3347b461` | `0721dbd1-8110-4cc4-8522-fc994b7a645a` | **Injeções (Injections)** — ALERTA RACK (Alto Risco): injeção de soro sob a pele. É procedimento de saúde: risco de infecção e embolia. | **Injections** — RACK WARNING (High Risk): injecting saline under the skin. A medical procedure with risk of infection and embolism. | **Inyecciones (Injections)** — ALERTA RACK (Alto Riesgo): inyección de suero bajo la piel. Es un procedimiento sanitario: riesgo de infección y embolia. |
| 127 | `item_human_ashtray`<br>`question_bdcabc0c-eccf-4566-b710-d59797215fc8` | `4b053d77-c92c-4903-8adc-907509c2e507` | **Servir de cinzeiro (Human ashtray)** — ALERTA RACK (Alto Risco): receber cinzas, com risco real de queimadura. Nunca encostar a brasa na pele. | **Human ashtray** — RACK WARNING (High Risk): receiving ash, with real risk of burns. Never touch the ember to the skin. | **Servir de cenicero (Human ashtray)** — ALERTA RACK (Alto Riesgo): recibir ceniza, con riesgo real de quemadura. Nunca apoyar la brasa en la piel. |

#### Grupo: Sensação e Dor Consensual (`grp_sensation_pain` → slug sugerido `sensation-pain`, `categoryId`: `fbeabb39-5fe2-46dc-af5c-65e1a95416fd`) — 18 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 128 | `item_hot_wax`<br>`question_11e4e72b-4453-493a-99e7-9ea15e94e86e` | `14b03992-7364-4446-86f3-46303310778e` | **Cera quente (Hot wax)** — Gotejamento de velas específicas de baixa temperatura (parafina/soja cosmética), testando distância e sensibilidade térmica. | **Hot wax** — Dripping low-temperature body-safe candles (cosmetic paraffin or soy), carefully controlling pour distance and heat. | **Cera caliente (Hot wax)** — Goteo de velas específicas de baja temperatura (parafina/soja cosmética), probando distancia y sensibilidad térmica. |
| 129 | `item_ice_play`<br>`question_1536f05c-ff97-4572-8b81-e62c6383cecd` | `7fd895d6-b626-45df-9755-23b69af093c9` | **Gelo e contraste térmico (Ice & temperature play)** — Aplicação de cubos de gelo ou acessórios resfriados sobre a pele, isoladamente ou alternando com calor. | **Ice & temperature play** — Applying ice cubes or chilled implements to the skin, alone or alternated with warmth. | **Hielo y contraste térmico (Ice & temperature play)** — Aplicación de cubos de hielo o accesorios fríos sobre la piel, solos o alternados con calor. |
| 130 | `item_nipple_clamps`<br>`question_a9bdc32a-6a0b-48c6-b2cb-0376ea9fcb33` | `4945e4c2-2137-4158-8fcd-ea684e17f958` | **Grampos de mamilo (Nipple clamps)** — Pressão gradual nos mamilos, com grampos ajustáveis, em trevo ou com pesos. Solte de tempos em tempos para manter a circulação. | **Nipple clamps** — Gradual pressure on the nipples using adjustable clamps, clover clamps, or weights. Release them from time to time to keep blood flowing. | **Pinzas para pezones (Nipple clamps)** — Presión gradual en los pezones con pinzas ajustables, de trébol o con pesas. Suéltalas de vez en cuando para mantener la circulación. |
| 131 | `item_scratching`<br>`question_133a64be-b010-4950-a1c7-1c6299086b11` | `40e76e31-a09b-4de8-969b-188dcdea5b3a` | **Arranhões (Scratching)** — Marcas superficiais na pele com unhas ou acessórios com textura, sem furar a pele. | **Scratching** — Superficial skin scratching with nails or textured tools without breaking the skin. | **Arañazos (Scratching)** — Marcas superficiales en la piel con uñas o accesorios con textura, sin perforar la piel. |
| 132 | `item_biting`<br>`question_0848a122-f8e1-4000-889b-33d3541c2204` | `ed66ff90-4ca6-4d63-8e62-12c064b64af9` | **Mordidas (Biting)** — Pressão dental consensual em áreas acordadas previamente, controlando força e possíveis marcas visíveis. | **Biting** — Consensual biting on agreed body areas while managing pressure and visible marks. | **Mordiscos (Biting)** — Presión dental consensual en zonas acordadas previamente, controlando la fuerza y posibles marcas visibles. |
| 133 | `item_electro_stimulation`<br>`question_416ee222-4e69-4d7e-9f91-db3ec05eaeb4` | `1df51302-cc1d-4306-b3b5-df3c80aa69ce` | **Eletroestimulação (Electro-stimulation, E-stim)** — Uso de equipamentos próprios para estímulo elétrico erótico, somente abaixo da linha da cintura; contraindicado com marcapasso ou cardiopatias. | **Electro-stimulation (E-stim)** — Purpose-built erotic electro-play devices used strictly below the waist; unsafe with pacemakers or cardiac conditions. | **Electroestimulación (Electro-stimulation, E-stim)** — Uso de equipos diseñados para estímulo eléctrico erótico, solo por debajo de la cintura; contraindicado con marcapasos o cardiopatías. |
| 134 | `item_play_piercing`<br>`question_45f5a2b9-97f2-49c6-9f8e-8e49f61c410e` | `4c1564a9-5eec-4809-90b0-2d5747851b21` | **Perfuração com agulhas (Needles / Play piercing)** — Perfuração temporária com agulhas estéreis descartáveis; exige limpeza rigorosa, descarte seguro das agulhas e treinamento específico. | **Needles / Play piercing** — Temporary piercing using sterile single-use needles; requires strict sterile technique, safe needle disposal, and specialized skill. | **Perforación con agujas (Needles / Play piercing)** — Perforación temporal con agujas estériles desechables; exige limpieza estricta, descarte seguro de las agujas y formación específica. |
| 135 | `item_tickling`<br>`question_a51f6f93-be95-44f6-be04-78e273801318` | `b43c5c41-c653-41ce-bc17-4cc135b330d0` | **Cócegas (Tickling)** — Fazer cócegas, com ou sem a pessoa contida. Combine um sinal para parar, mesmo que ela esteja rindo. | **Tickling** — Tickling, with or without the person restrained. Agree on a stop signal, even if they are laughing. | **Cosquillas (Tickling)** — Hacer cosquillas, con o sin la persona inmovilizada. Acuerda una señal para parar, aunque se esté riendo. |
| 136 | `item_pinching_clothespins`<br>`question_04d9d18b-6089-416c-ba3b-e06bdb6e879d` | `d8d19289-d0c6-4652-acdd-c9e9af9e31d0` | **Beliscões e prendedores de roupa (Pinching and clothespins)** — Beliscar ou prender a pele com prendedores de roupa, longe dos mamilos. Solte aos poucos: a dor pode aumentar ao soltar. | **Pinching and clothespins** — Pinching or clamping skin with clothespins, away from the nipples. Release gradually: it can hurt more on release. | **Pellizcos y pinzas de ropa (Pinching and clothespins)** — Pellizcar o sujetar la piel con pinzas de ropa, lejos de los pezones. Suéltalas poco a poco: puede doler más al soltar. |
| 137 | `item_hair_pulling`<br>`question_9ebda73b-97c1-49f5-883c-1d312af0ffdf` | `8d13f1e6-edb3-40ef-bd36-4066dd25c131` | **Puxões de cabelo (Hair pulling)** — Puxar o cabelo pela raiz, perto do couro cabeludo, sem tranco no pescoço. | **Hair pulling** — Pulling hair from the roots, close to the scalp, without jerking the neck. | **Tirones de pelo (Hair pulling)** — Tirar del pelo desde la raíz, cerca del cuero cabelludo, sin tirones al cuello. |
| 138 | `item_gagging`<br>`question_833074af-066f-492d-9935-7752597f807b` | `c95f1eea-8cf4-4046-8166-bd5046db34a2` | **Reflexo de engasgo (Gag reflex play)** — Provocar o reflexo de engasgo de propósito, com dedos, objeto ou durante o sexo oral. Combine um sinal para parar. | **Gag reflex play** — Deliberately triggering the gag reflex with fingers, an object or during oral sex. Agree on a stop signal. | **Reflejo nauseoso, arcadas (Gag reflex play)** — Provocar a propósito el reflejo nauseoso con los dedos, un objeto o durante el sexo oral. Acuerda una señal para parar. |
| 139 | `item_genital_torture`<br>`question_9fe4686a-bd22-4af2-a285-7a4da39b4bb3` | `dc5512ec-71e6-4a74-9bf7-99128eea73e0` | **Tortura genital (Genital torture)** — Dor nos genitais com pinças, pesos ou pressão (CBT é a sigla em inglês para essa prática em pênis e testículos). Combine a intensidade e um sinal de parada. | **Genital torture** — Pain to the genitals with clamps, weights or pressure (CBT stands for cock and ball torture, the same practice on the penis and testicles). Agree on intensity and a stop signal. | **Tortura genital (Genital torture)** — Dolor en los genitales con pinzas, pesos o presión (CBT son las siglas en inglés de esta práctica en pene y testículos). Acuerda la intensidad y una señal para parar. |
| 140 | `item_breast_torture`<br>`question_9cb02651-e480-425b-98a6-b0aa37272844` | `9535a830-9095-486b-859c-4934c35adbbd` | **Tortura nos seios (Breast torture)** — Apertos e amarrações nos seios; grampos de mamilo e tapas têm pergunta própria. Cuide da circulação e combine um sinal de parada. | **Breast torture** — Squeezing and binding the breasts; nipple clamps and slapping have their own questions. Protect circulation and agree on a stop signal. | **Tortura de pechos (Breast torture)** — Apretones y ataduras en los pechos; las pinzas de pezón y las palmadas tienen su propia pregunta. Cuida la circulación y acuerda una señal para parar. |
| 141 | `item_cupping`<br>`question_adae42ec-5ea8-4ba3-846d-524ab586b1bb` | `e2ecedde-cd77-4256-b993-aea433f64086` | **Ventosas / sucção (Cupping / suction)** — Copos de sucção na pele ou nos mamilos, que deixam marcas arroxeadas. Combine onde e por quanto tempo. | **Cupping / suction** — Suction cups on the skin or nipples, which leave purple marks. Agree where and for how long. | **Ventosas / succión (Cupping / suction)** — Ventosas en la piel o los pezones, que dejan marcas moradas. Acuerda dónde y por cuánto tiempo. |
| 142 | `item_abrasion`<br>`question_6843d1a2-71c4-4678-92c6-7ba06a68b4e6` | `c9af360f-7c46-42c0-a75a-b6e72ada3bd6` | **Abrasão (Abrasion)** — Atrito na pele com material áspero, sem chegar a ferir. | **Abrasion** — Rubbing the skin with rough material, without breaking it. | **Abrasión (Abrasion)** — Fricción en la piel con material áspero, sin llegar a herir. |
| 143 | `item_knife_play`<br>`question_08934fe9-024c-48e3-aa7e-b41492586100` | `b8683eb9-302b-49c8-9f14-8e31390eff4a` | **Facas e garras sem corte (Knife and claw play)** — Passar lâmina ou garras na pele pela sensação e pelo medo, sem cortar. Combine um sinal de parada e nunca pressione a lâmina. | **Knife and claw play (no cutting)** — Running a blade or claws over the skin for sensation and fear, without cutting. Agree on a stop signal and never press the blade. | **Cuchillos y garras sin corte (Knife and claw play)** — Pasar una hoja o garras por la piel por la sensación y el miedo, sin cortar. Acuerda una señal para parar y nunca presiones la hoja. |
| 144 | `item_stretching`<br>`question_90e516f8-e439-4453-95bd-e6cb382ca2cc` | `a69c0360-53b2-411f-bdbe-fa40a1eee5b1` | **Dilatação (Stretching)** — Dilatar vagina ou ânus aos poucos, com espéculo, ganchos ou brinquedos progressivos. Use lubrificante e combine um sinal de parada. | **Stretching** — Gradually stretching the vagina or anus with speculums, hooks or graduated toys. Use lubricant and agree on a stop signal. | **Dilatación (Stretching)** — Dilatar vagina o ano poco a poco, con espéculo, ganchos o juguetes progresivos. Usa lubricante y acuerda una señal para parar. |
| 145 | `item_enemas`<br>`question_a1f03762-af01-4b6d-bbe0-91825ca0384a` | `a9c844c2-17d7-4019-8f57-cb8ae6f2a7df` | **Enemas** — Introduzir líquido no reto (lavagem intestinal). Só água morna, em pouca quantidade e com material limpo. | **Enemas** — Introducing liquid into the rectum (bowel rinse). Only lukewarm water, in small amounts and with clean equipment. | **Enemas** — Introducir líquido en el recto (lavado intestinal). Solo agua tibia, en poca cantidad y con material limpio. |

#### Grupo: Vestimenta, Fetiche e Brinquedos (`grp_roleplay_gear` → slug sugerido `roleplay-gear`, `categoryId`: `d4d3e38d-dcaf-484d-adc6-e076827a242a`) — 21 termos ausentes

| # | `id` / `questionUid` | `termId` sugerido (GUID) | `pt-BR` (Nome e Descrição) | `en-US` (Nome e Descrição) | `es-ES` (Nome e Descrição) |
|---:|---|---|---|---|---|
| 146 | `item_gear_leather`<br>`question_0caaeec8-cd08-492d-8c80-19ffeea2f93f` | `5b30b0c5-ada3-4a9e-9b60-87853f23a828` | **Couro (Leather gear)** — Uso de peças, arreios (harnesses), jaquetas ou acessórios em couro como elemento estético ou sensorial. | **Leather gear** — Wearing leather garments, harnesses, jackets, or accessories for aesthetic or sensory play. | **Cuero (Leather gear)** — Uso de prendas, arneses (harnesses), chaquetas o accesorios de cuero como elemento estético o sensorial. |
| 147 | `item_gear_latex`<br>`question_92ff486b-5417-42e7-97de-ba9b27abd4bf` | `12bc4b1b-a385-4ee6-9c76-f27b07656840` | **Látex e borracha (Latex & rubber)** — Vestuário ajustado em látex ou PVC; verifique sempre eventual alergia ao látex antes do uso. | **Latex & rubber** — Form-fitting latex or PVC wear; always verify potential latex allergies beforehand. | **Látex y goma (Latex & rubber)** — Vestuario ceñido de látex o PVC; verifica siempre posibles alergias al látex antes de usarlo. |
| 148 | `item_gear_lingerie_stockings`<br>`question_d924f96c-bf72-467b-933f-64de4cce9c46` | `0a90b36d-fbe4-4da3-8abb-a66f0f97ed53` | **Lingerie, meias e saltos (Lingerie, stockings & heels)** — Uso de peças íntimas estilizadas, meias até a coxa (7/8), cintas-liga ou saltos na composição visual. | **Lingerie, stockings & heels** — Incorporating stylized lingerie, thigh-high stockings, garters, or heels into visual presentation. | **Lencería, medias y tacones (Lingerie, stockings & heels)** — Uso de prendas íntimas estilizadas, medias hasta el muslo, ligueros o tacones en la composición visual. |
| 149 | `item_gear_uniforms_costumes`<br>`question_3d0a32c6-8f4a-449d-886c-185728d12aeb` | `76c738c4-0c39-408f-b677-68b4297656e5` | **Uniformes e fantasias (Uniforms & costumes)** — Caracterização temática ou uso de uniformes para ambientação de roleplay consensual. | **Uniforms & costumes** — Themed attire or uniforms used to establish consensual roleplay atmosphere. | **Uniformes y disfraces (Uniforms & costumes)** — Caracterización temática o uso de uniformes para ambientación de roleplay consensual. |
| 150 | `item_gear_cross_dressing`<br>`question_3482ac54-31ec-4a86-a5d4-98ef6add7489` | `f987551c-7119-4c7c-9b84-aeb282e7ab24` | **Roupas de outro gênero (Cross-dressing)** — Uso de vestimentas associadas a outra expressão de gênero durante a intimidade ou encenação. | **Cross-dressing** — Wearing clothing associated with another gender expression during intimate play or roleplay. | **Ropa de otro género (Cross-dressing)** — Uso de prendas asociadas a otra expresión de género durante la intimidad o escenificación. |
| 151 | `item_gear_toys_vibrators`<br>`question_f29a9a74-e44e-495a-9813-683f3ddd888f` | `efb68f60-7ea9-4f28-90f3-02ae1f90f380` | **Brinquedos e vibradores (Toys & vibrators)** — Vibradores (como a varinha massageadora ou os de inserir), sugadores, anéis penianos, dildos (brinquedos em formato de pênis) e outros estimuladores, de materiais seguros e bem higienizados. | **Toys & vibrators** — Vibrators (such as wand massagers or insertable ones), suction toys, penis rings, dildos, and other stimulators made of body-safe, well-cleaned materials. | **Juguetes y vibradores (Toys & vibrators)** — Vibradores (como el masajeador de varita o los de inserción), succionadores, anillos para el pene, dildos y otros estimuladores de materiales seguros e higienizados. |
| 152 | `item_foot_fetish`<br>`question_8bc03744-f5fd-426e-a9a3-4cb8a48fa887` | `65b96908-dd4d-4784-823e-eb365c32fc8c` | **Pés, podolatria (Foot fetish)** — Admirar, massagear, beijar ou adorar pés. | **Foot fetish** — Admiring, massaging, kissing or worshipping feet. | **Pies, podolatría (Foot fetish)** — Admirar, masajear, besar o adorar pies. |
| 153 | `item_shoes_boots_gloves`<br>`question_8fe7b8ba-95c0-47b3-ab5a-1803cd70ca2e` | `8505990c-6230-45cf-bb64-6414e12796ad` | **Sapatos, botas e luvas (Shoes, boots and gloves)** — Atração por calçados e luvas, vestidos ou como objeto de adoração. | **Shoes, boots and gloves** — Attraction to footwear and gloves, worn or as objects of worship. | **Zapatos, botas y guantes (Shoes, boots and gloves)** — Atracción por el calzado y los guantes, puestos o como objeto de adoración. |
| 154 | `item_corsets`<br>`question_366d5c84-d43e-415b-a714-c73eaa591278` | `11cae4fb-b3f4-4ff5-809a-36e168c39b89` | **Espartilhos (Corsets)** — Usar ou ver espartilhos, inclusive para afinar a cintura. Aperte aos poucos e garanta que dá para respirar. | **Corsets** — Wearing or seeing corsets, including for waist training. Tighten gradually and make sure you can breathe. | **Corsés (Corsets)** — Usar o ver corsés, también para afinar la cintura. Aprieta poco a poco y asegúrate de poder respirar. |
| 155 | `item_formal_clothing`<br>`question_104f59c6-086e-40c1-aaa0-230e8b60e908` | `b8be26d4-e6dd-46e4-bc28-b3ae9bef06b8` | **Roupa social / formal (Formal clothing)** — Terno, vestido de gala e roupas formais na cena. | **Formal clothing** — Suits, evening dresses and formal wear in the scene. | **Ropa formal (Formal clothing)** — Traje, vestido de gala y ropa formal en la escena. |
| 156 | `item_zentai`<br>`question_ade14a9c-a2b7-428b-8b27-a7e144b44408` | `8c8a0bde-e46a-4061-a295-ba46ce5cf337` | **Zentai** — Macacão de tecido elástico que cobre o corpo inteiro, inclusive o rosto. Garanta que dá para respirar bem. | **Zentai** — Stretch-fabric suit covering the whole body, including the face. Make sure breathing is easy. | **Zentai** — Mono de tela elástica que cubre todo el cuerpo, incluida la cara. Asegúrate de poder respirar bien. |
| 157 | `item_fur`<br>`question_65f56460-2d90-4bcd-8f8a-0fbf5e7f5062` | `bbb6465d-b58d-4387-9505-96dffe010f07` | **Pelagem / peles (Fur)** — Toque e visual de pelúcia ou peles, de preferência sintéticas. | **Fur** — The touch and look of plush or fur, preferably synthetic. | **Pelaje / pieles (Fur)** — Tacto y estética de peluche o pieles, mejor si son sintéticas. |
| 158 | `item_feminization`<br>`question_a013d3e8-cade-43af-a104-6d67203e248c` | `1b15d99b-23f0-4a4c-9367-7ac7fe711c82` | **Feminização (Feminization)** — Ser tratado(a) no feminino na cena: nome, maquiagem, postura. Só vestir a roupa fica em cross-dressing. | **Feminization** — Being treated as feminine in the scene: name, makeup, posture. Just wearing the clothes is under cross-dressing. | **Feminización (Feminization)** — Que te traten en femenino en la escena: nombre, maquillaje, postura. Solo vestir la ropa está en cross-dressing. |
| 159 | `item_hands_fetish`<br>`question_85dc12d9-c89e-4206-9724-dd20222a1c66` | `1bef71d0-4a3e-4271-a315-b66012de2a2b` | **Mãos (Hands)** — Atração por mãos: ver, tocar, beijar ou adorar. | **Hands** — Attraction to hands: seeing, touching, kissing or worshipping them. | **Manos (Hands)** — Atracción por las manos: ver, tocar, besar o adorar. |
| 160 | `item_oral_fixation`<br>`question_a66e665e-a776-45bd-9bb3-ddb4689d3ba7` | `623cc4fe-213f-46d0-8aed-2fe89e707118` | **Fixação oral (Oral fixation)** — Ter a boca ocupada: chupar, morder ou segurar algo com a boca. | **Oral fixation** — Keeping the mouth busy: sucking, biting or holding something in it. | **Fijación oral (Oral fixation)** — Tener la boca ocupada: chupar, morder o sostener algo con la boca. |
| 161 | `item_shaving`<br>`question_236888c2-3c73-45e6-8a88-8f66d6f07dc6` | `26bd86b0-c846-4ea4-82db-c8327c9df5e8` | **Barbear / depilar a outra pessoa (Shaving your partner)** — Raspar barba ou pelos de alguém como ritual de cuidado ou controle. Combine antes quais áreas e use lâmina limpa. | **Shaving your partner** — Shaving someone's beard or body hair as a ritual of care or control. Agree beforehand on which areas, and use a clean blade. | **Afeitar / depilar a la otra persona (Shaving your partner)** — Rasurar la barba o el vello de alguien como ritual de cuidado o control. Acuerda antes qué zonas y usa una cuchilla limpia. |
| 162 | `item_food_play`<br>`question_4d4c8744-127c-4aa7-b796-db020837c690` | `648e0eba-3ea8-4060-a886-98f0cecbbb20` | **Brincadeiras com comida (Food play)** — Usar comida no corpo, servir na boca ou comer de forma sensual. Pergunte antes sobre alergias. | **Food play** — Using food on the body, feeding each other or eating sensually. Ask about allergies first. | **Juegos con comida (Food play)** — Usar comida en el cuerpo, dar de comer o comer de forma sensual. Pregunta antes por alergias. |
| 163 | `item_mirrors_bells`<br>`question_19a66f47-893d-4074-ba3a-23bfce50f545` | `c95018ca-03ae-4f2c-8b92-5b6cc26e5f4c` | **Espelhos e sinos na cena (Mirrors and bells in the scene)** — Ver-se no espelho durante a cena ou usar sinos que denunciam o movimento. | **Mirrors and bells in the scene** — Watching yourself in a mirror or wearing bells that give away movement. | **Espejos y campanillas en la escena (Mirrors and bells in the scene)** — Verse en el espejo durante la escena o llevar campanillas que delatan el movimiento. |
| 164 | `item_smoking`<br>`question_5a50a8a2-6942-4b37-9f4d-39db85635d12` | `17e02cb6-c42f-4082-8062-8854fc033c5e` | **Fumar, fetiche (Smoking fetish)** — Atração por ver alguém fumar. Sem incentivo ao fumo e respeitando quem não fuma. | **Smoking fetish** — Attraction to watching someone smoke. No encouragement to smoke; respect non-smokers. | **Fumar, fetiche (Smoking fetish)** — Atracción por ver fumar a alguien. Sin incentivar el tabaco y respetando a quien no fuma. |
| 165 | `item_prop_weapons`<br>`question_70d7674d-000e-4059-88bf-3ae7f174974b` | `5491c26f-c1c8-4dc8-8782-e2dbbb9e3a9a` | **Armas cenográficas (Prop weapons)** — Réplicas ou armas descarregadas usadas como cenário. Nunca arma real carregada. | **Prop weapons** — Replicas or unloaded weapons used as props. Never a real loaded weapon. | **Armas de atrezo (Prop weapons)** — Réplicas o armas descargadas usadas como atrezo. Nunca un arma real cargada. |
| 166 | `item_diapers`<br>`question_c90782eb-f6ae-4f71-9048-05b8079c23fc` | `c40cdd3c-e7f3-4650-85cc-57ee8154ab08` | **Fraldas entre adultos (Diapers)** — Uso de fraldas como fetiche entre adultos, sem qualquer referência a menores de idade. | **Diapers (between adults)** — Wearing diapers as a fetish between adults, with no reference whatsoever to minors. | **Pañales entre adultos (Diapers)** — Uso de pañales como fetiche entre adultos, sin ninguna referencia a menores de edad. |
