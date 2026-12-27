# Levantamento funcional e técnico: Edição Simplificada (Sim / Talvez / Não)

> Kink Consent Manager (KCM) · 27/12/2026 · **Status:** decisões do PO aplicadas; plano aguardando aprovação. Nenhum código foi alterado.
> **Documentos:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Termos](./TERMOS_FALTANTES_EDICAO_COMPLETA.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

## 1. Objetivo

São duas entregas ligadas:

1. **Edição Simplificada:** terceira edição do checklist, só com as perguntas de escala da Completa. Cada papel mostra três respostas, **Não / Talvez / Sim**, e a pergunta tem um link **Pular**.
2. **Edição Completa maior:** 57 perguntas novas de escala, vindas da comparação com a referência externa.

| Edição | Perguntas hoje | Depois | Respostas de escala |
|---|---:|---:|---|
| Mínima (0) | 51 | 51 | seis níveis, sem mudança |
| Completa (1) | 185 | 242 | seis níveis, sem mudança |
| **Simplificada (4)** | — | **223** (166 com o catálogo atual) | Não, Talvez, Sim e link Pular |

## 2. Decisões do PO

| ID | Tema | Decisão |
|---|---|---|
| D1 | Identidade | `ChecklistVersionType.Simplified = 4`, em C# e TypeScript. Sem `answerMode`. |
| D2 | Escala | Usa os níveis que já existem: Não = `hard_limit` (1), Talvez = `curious` (3), Sim = `enjoy` (4). Sem `scaleSet` novo. |
| D3 | Papel duplo | **Interpretação a confirmar:** um trio por papel, como hoje. Ver nota abaixo. |
| D4 | Nome do cartão | "Edição Simplificada", com o subtítulo "Sim / Talvez / Não". |
| D5 | "Mais opções" e notas | **Descartadas.** |
| D6 | Termos novos | Entram todos, menos o que fuja de consentimento, envolva menor de idade ou animais. Fezes e urina podem ficar. |
| D7 | Pular | É um link. Marca `not_applicable` (0) em todos os papéis da pergunta e **não avança** para a próxima. |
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
- **RN-05. Pular** grava 0 em todos os papéis da pergunta, substitui o que estava marcado e mantém a pergunta na tela.
- **RN-06.** Pergunta pulada conta como **respondida** no progresso e na conclusão, como já ocorre com "Não se aplica".
- **RN-07.** Com a pergunta pulada, clicar em Pular de novo limpa todos os papéis. Escolher Não, Talvez ou Sim troca só aquele papel; o outro continua "Não se aplica".
- **RN-08.** Escolher Não, Talvez ou Sim mantém o comportamento atual de cada modo, inclusive o avanço automático do Rápido quando todos os papéis têm resposta.
- **RN-09.** Na Simplificada, legenda, prévia, exportações, link e leitura em voz alta dizem "Não", "Talvez", "Sim" e "Não se aplica". Nas outras edições os rótulos não mudam.

### 3.2 Crescimento da Completa e link

- **RN-10.** Respostas existentes não são alteradas. O checklist volta a "Em andamento" no próximo salvamento, até as novas serem respondidas.
- **RN-11.** Link **já publicado** continua abrindo com o checklist incompleto, enquanto não for revogado, não expirar e o checklist tiver alguma resposta.
- **RN-12.** Com link ativo, o dono pode mudar as opções, copiar, regenerar e revogar mesmo com perguntas faltando.
- **RN-13.** O **primeiro** link continua exigindo o checklist completo.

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
- **RN-17.** Importar um JSON segue a mesma matriz. Sem respostas em andamento, o arquivo abre na edição dele.
- **RN-18.** Rascunho do aparelho e conta em edições incompatíveis (0 e 4) nunca se misturam: a pessoa escolhe qual manter.

## 4. Como fica a pergunta

```text
Bondage com fita (Tape bondage)                    (i)  (som)

Dar        [ Não ]  [ Talvez ]  [ Sim ]
Receber    [ Não ]  [ Talvez ]  [ Sim ]

Pular
```

- É o desenho atual de cada modo, com três botões no lugar de seis e o link abaixo.
- Pulada: nenhum botão marcado; o link mostra "Pulada: não se aplica".
- O link é um `<button type="button">` com aparência de link, `aria-pressed`, foco visível e área de toque de 44 px.
- No Rápido: `1` a `3` respondem o primeiro papel, `Q` `W` `E` o segundo e `S` pula. `0` continua limpando.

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

1. O seletor mostra Mínima, Simplificada e Completa, com as contagens lidas do catálogo (51, 223 e 242).
2. Nos quatro modos, cada papel da Simplificada mostra só Não, Talvez e Sim, e a pergunta tem um único link Pular.
3. Pular grava 0 nos dois papéis (ou no único) e a tela não avança em nenhum modo.
4. Mínima e Completa mantêm seis níveis, rótulos e atalhos atuais.
5. Migrar da Simplificada para a Completa mantém todas as respostas. Se o salvamento falhar, o app volta à Simplificada.
6. A API recusa as trocas não permitidas e os níveis 2 e 5 na Simplificada.
7. Um link da Completa publicado antes das perguntas novas continua abrindo depois que o dono salva, com "não respondido" nas novas.
8. Com esse link ativo, o dono consegue alterar as opções e revogar.
9. PDF, CSV, XLSX, impressão, imagem e link da Simplificada mostram Não, Talvez, Sim e Não se aplica.
10. Textos nos três idiomas, `check:i18n` verde e navegação completa por teclado.
