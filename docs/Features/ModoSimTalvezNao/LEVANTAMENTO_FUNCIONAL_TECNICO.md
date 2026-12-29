# Levantamento funcional e técnico: Edição Simplificada (Sim / Talvez / Não)

> Kink Consent Manager (KCM) · 27/12/2026 · **Status:** decisões do PO aplicadas; plano aguardando aprovação. Nenhum código foi alterado.
> **Documentos:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Termos](./TERMOS_FALTANTES_EDICAO_COMPLETA.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

## 1. Objetivo

São duas entregas ligadas:

1. **Edição Simplificada:** terceira edição do checklist, só com as perguntas de escala da Completa. Cada papel mostra três respostas, **Não / Talvez / Sim**, com um botão **Pular** (por pergunta no Rápido; no rodapé, em grupo, nos demais modos).
2. **Edição Completa maior:** 57 perguntas novas de escala, vindas da comparação com a referência externa. Em 29/12/2026, 8 perguntas foram retiradas da Completa (unificação do sexo por telefone, bondage visível, nome de cena, três de humilhação, emasculação e abrir mão da privacidade) e 7 foram incluídas (humilhação erótica, elogio, jogo primal, sexting, esfregar os corpos, cena com mais de uma pessoa dominante e estupro encenado), que ficou com 241.

| Edição | Perguntas hoje | Depois | Respostas de escala |
|---|---:|---:|---|
| Mínima (0) | 51 | 51 | seis níveis, sem mudança |
| Completa (1) | 185 | 241 | seis níveis, sem mudança |
| **Simplificada (4)** | — | **222** (166 com o catálogo anterior, de 185 perguntas) | Não, Talvez, Sim e botão Pular |

## 2. Decisões do PO

| ID | Tema | Decisão |
|---|---|---|
| D1 | Identidade | `ChecklistVersionType.Simplified = 4`, em C# e TypeScript. Sem `answerMode`. |
| D2 | Escala | Usa os níveis que já existem: Não = `hard_limit` (1), Talvez = `curious` (3), Sim = `enjoy` (4). Sem `scaleSet` novo. |
| D3 | Papel duplo | **Interpretação a confirmar:** um trio por papel, como hoje. Ver nota abaixo. |
| D4 | Nome do cartão | "Edição Simplificada". A explicação do cartão traz a contagem do catálogo, as respostas Sim, Talvez e Não e o aviso de que dá para pular (ajuste do PO em 29/12/2026). |
| D5 | "Mais opções" e notas | **Descartadas.** |
| D6 | Termos novos | Entram todos, menos o que fuja de consentimento, envolva menor de idade ou animais. Fezes e urina podem ficar. |
| D7 | Pular (revisto em 27/12/2026) | É um botão. Marca `not_applicable` (0) em todos os papéis. No Rápido, age na pergunta atual e **avança**. No Guiado, no Clássico e na Página Única, é um só botão no rodapé, que age em **todas as perguntas visíveis, inclusive as respondidas**; no Guiado, também avança. |
| D8 | Modos de preenchimento | Rápido, Guiado, Clássico e Página Única ficam como estão. Nenhum modo ou tela nova. |
| D9 | Quem já preencheu a Completa | As perguntas novas ficam faltando e a pessoa completa depois. |
| D10 | Link compartilhado | Continua abrindo. As perguntas novas aparecem como "não respondido" até o dono responder. |

> **Nota sobre D3.** A proposta antiga era um trio único para os dois papéis, com a separação em "Mais opções". Sem "Mais opções", o trio único impediria responder "Sim para dar, Não para receber". Como os modos não mudam e Pular marca "Dar e Receber", o plano mantém um trio por papel.

**Fora do escopo:** notas por pergunta, visão nova em cards ou lista, comparação automática entre parceiros e termos novos no Glossário.

## 3. Regras de negócio

### 3.1 Perguntas e respostas

- **RN-01.** A Simplificada é uma **projeção** da Completa: só `ScaleMatrix`, sem grupos vazios. Não há terceiro arquivo de catálogo. Pergunta de escala nova na Completa aparece nela sozinha.
- **RN-02.** Os `questionUid`, papéis, ícones e textos das perguntas são os mesmos da Completa.
- **RN-03.** Na Simplificada só se gravam os níveis 0, 1, 3 e 4. A API recusa 2 e 5.
- **RN-04.** Em cada papel aparecem três botões, na ordem Não, Talvez, Sim. O nível 0 **nunca** vira um quarto botão.
- **RN-05. Pular** grava 0 em todos os papéis e substitui o que estava marcado.
  - Rápido: age na pergunta atual e avança pelo mesmo caminho do Próximo, inclusive a conclusão.
  - Guiado: age em todas as perguntas do passo atual e avança.
  - Clássico e Página Única: age em todas as perguntas dos grupos abertos e permanece na página.
  - "Visível" é o que está na tela: pergunta escondida por busca, filtro ou grupo recolhido não muda. Sem nada visível, o botão fica desabilitado.
  - A revisão final não tem Pular.
- **RN-06.** Pergunta pulada conta como **respondida** no progresso e na conclusão, como já ocorre com "Não se aplica" nas outras edições, embora o texto mostrado seja "Não respondido" (RN-09).
- **RN-07.** Se a pergunta (no Rápido) ou tudo o que é visível (nos demais modos) já estiver pulado, Pular limpa e não avança. Escolher Não, Talvez ou Sim troca só aquele papel; o outro continua pulado ("Não respondido").
- **RN-08.** Escolher Não, Talvez ou Sim mantém o comportamento atual de cada modo, inclusive o avanço automático do Rápido quando todos os papéis têm resposta.
- **RN-09.** Na Simplificada, a tela de preenchimento e a leitura em voz alta dela dizem "Não", "Talvez", "Sim" e "Não respondido" (papel ou pergunta pulada), e a legenda da tela diz "Pular", como o botão. Nos resultados (prévia, imagem, PDF, XLSX, CSV, impressão, link público e filtros), a resposta pulada aparece como "Não respondido", junto com a que não tem resposta: a legenda e os filtros têm um só item "Não respondido" (marcador vazio), e "Não se aplica" não aparece (decisão do PO em 29/12/2026). O valor gravado (0), o JSON de backup, o progresso e a conclusão não mudam. Nas outras edições os rótulos não mudam.

### 3.2 Crescimento da Completa e link

- **RN-10.** Respostas existentes não são alteradas. O checklist volta a "Em andamento" no próximo salvamento, até as novas serem respondidas.
- **RN-11.** Link **já publicado** continua abrindo com o checklist incompleto, enquanto não for revogado, não expirar e o checklist tiver alguma resposta.
- **RN-12.** Com link ativo, o dono pode mudar as opções, copiar, regenerar e revogar mesmo com perguntas faltando.
- **RN-13.** O **primeiro** link continua exigindo o checklist completo.

- **RN-19.** No link público, resposta pré-preenchida pelo perfil e ainda não confirmada aparece como não respondida. Link só com essas respostas conta como link sem respostas. A visão do dono não muda.

> **Efeito de RN-11.** A regra vale para todo link ativo, não só para as 57 perguntas. Se o dono apagar uma resposta, o link também segue aberto e mostra "não respondido". Hoje ele sairia do ar.

### 3.3 Troca de edição

| De \ Para | Mínima (0) | Completa (1) | Simplificada (4) |
|---|---|---|---|
| **Mínima (0)** | mantém | **migra**, com respostas | só começando de novo |
| **Completa (1)** | só começando de novo | mantém | só começando de novo |
| **Simplificada (4)** | só começando de novo | **migra**, com respostas | mantém |

- **RN-14.** Só existem duas migrações: 0→1 e 4→1. As demais trocas exigem novo preenchimento, com a confirmação de perda que já existe.
- **RN-15.** A regra vem de uma **matriz explícita**. O número da edição não é ordem: `4 > 1` não significa "edição maior".
- **RN-16.** Ao migrar 4→1, tudo o que foi respondido é mantido, inclusive "Não se aplica". Ficam faltando as 19 perguntas que não são de escala, menos as preenchidas pelo perfil.
- **RN-17.** Importar um JSON segue a mesma matriz. Sem respostas em andamento, o arquivo abre na edição dele. Vale com ou sem login (logado, depois de a conta ser consultada). Arquivo sem nenhuma resposta que possa ser importada é recusado, sem mudar nada. Com respostas, a mesma edição pede confirmação para trocar as respostas (o registro da conta é atualizado e o link continua), a migração (0→1 e 4→1) mantém o comportamento de subida; nas demais trocas, a pessoa é avisada de que o progresso atual será perdido e, se confirmar, começa um preenchimento novo na edição do arquivo com as respostas dele. Cancelar não muda nada.
- **RN-18.** Rascunho do aparelho e conta em edições incompatíveis (0 e 4) nunca se misturam: a pessoa escolhe qual manter.

## 4. Como fica a pergunta

```text
Bondage com fita (Tape bondage)                    (i)  (som)

Dar        [ Não ]  [ Talvez ]  [ Sim ]
Receber    [ Não ]  [ Talvez ]  [ Sim ]

                                [ Pular ]  [ Próximo ]     (rodapé)
```

- É o desenho atual de cada modo, com três botões na mesma linha no lugar de seis. No Clássico, são três bolinhas em linha.
- Pulada: nenhum botão de resposta marcado; o botão de Pular mostra o estado pulado.
- O Pular é um `<button type="button">` no estilo do "Entrar" do cabeçalho, com o estado dito pela troca do rótulo, foco visível e área de toque de 44 px. Tecla mantida pressionada e o segundo clique de um duplo clique são ignorados. Nos modos em grupo, `title` e `aria-label` dizem o alcance (passo ou grupos abertos) e que as respostas dadas serão trocadas.
- No Rápido: `1` a `3` respondem o primeiro papel, `Q` `W` `E` o segundo e `S` pula e avança. `0` continua limpando.

## 5. O que o código atual exige mudar

| Ponto | Hoje | Consequência sem ajuste |
|---|---|---|
| Leitura do link: `UserKinkChecklistService.GetSharedByTokenAsync` e dois repositórios | Exige `Status == Completed` | O link da Completa cairia com 404 no primeiro salvamento após as perguntas novas. |
| `GenerateShareAsync` | Verifica a completude antes de olhar o link ativo | O dono receberia 422 ao tentar mudar uma opção do link. |
| `checklist-cloud-autosave.service.ts:637` e `:702` | Comparam edições com `>` | Conta na Simplificada rebaixaria um rascunho da Completa. |
| `ApplyUpgradePrefillAsync` | Desconta os UIDs da Mínima | Na migração 4→1, perguntas do perfil que também são da Mínima não seriam preenchidas. |
| `revertToMinimal` | Sempre volta à Mínima | Falha na migração 4→1 deixaria o app na edição errada. |
| `editionNameKey` | Tudo que não é Completa vira "Mínima" | A Simplificada teria o nome errado. |
| Schema sem o nível 0 | Resposta fora de `schema.scales` é descartada | Pular não seria gravado. Por isso a projeção mantém 0, 1, 3 e 4. |
| Validador da API | Aceita qualquer nível de 0 a 5 | 2 e 5 entrariam na Simplificada. |

## 6. Compatibilidade

| Área | Comportamento |
|---|---|
| Banco | Sem migration: `VersionType` é `smallint`, sem `CHECK`. |
| Links antigos | Mesmo token e mesmo conteúdo. Na Completa, as perguntas novas aparecem como "não respondido". |
| App antigo e edição 4 | Não reconhece a edição. Por isso a **API sobe primeiro** e o cartão só é oferecido no fim. |
| `PUT` sem `versionType` sobre a edição 4 | Recusado com 400, sem tocar no que está salvo. |
| Privacidade | Nenhum dado novo. A telemetria leva só o número da edição, nunca respostas. |

## 7. Critérios de aceite

1. O seletor mostra Mínima, Simplificada e Completa, com as contagens lidas do catálogo (51, 222 e 241).
2. Nos quatro modos, cada papel da Simplificada mostra só Não, Talvez e Sim, sem Pular dentro da pergunta no Guiado, no Clássico e na Página Única (botão único no rodapé).
3. Pular grava 0 nos dois papéis (ou no único), conforme RN-05 e RN-07: avança no Rápido e no Guiado; no Clássico e na Página Única permanece na página.
4. Mínima e Completa mantêm seis níveis, rótulos e atalhos atuais.
5. Migrar da Simplificada para a Completa mantém todas as respostas. Se o salvamento falhar, o app volta à Simplificada.
6. A API recusa as trocas não permitidas e os níveis 2 e 5 na Simplificada.
7. Um link da Completa publicado antes das perguntas novas continua abrindo depois que o dono salva, com "não respondido" nas novas.
8. Com esse link ativo, o dono consegue alterar as opções e revogar.
9. PDF, CSV, XLSX, impressão, imagem e link da Simplificada mostram Não, Talvez, Sim e Não respondido (inclusive na pergunta pulada), sem "Não se aplica" (RN-09).
10. Textos nos três idiomas, `check:i18n` verde e navegação completa por teclado.
