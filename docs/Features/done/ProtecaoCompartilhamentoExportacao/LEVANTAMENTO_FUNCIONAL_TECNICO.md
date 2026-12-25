# Levantamento Funcional e Técnico — Proteção no Compartilhamento do Checklist

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Versão:** 0.2 · **Criado em:** 18/12/2026 · **Revisado em:** 24/12/2026  
**Status:** Decisões confirmadas pelo PO em 24/12/2026 (padrões assumidos aprovados). Código implementado; validação e fechamento no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).  
**Base da revisão:** código em `main`, commit `207d293b` (24/12/2026)  
**Planos:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Features relacionadas:** [LinksCompartilhamento](../done/LinksCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [CompartilhamentoChecklist](../done/CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PerfilNoShareExport](../done/PerfilNoShareExport/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [ProtecaoDadosPerfilChecklistLogin](../done/ProtecaoDadosPerfilChecklistLogin/LEVANTAMENTO_FUNCIONAL_TECNICO.md)

> Este documento é a fonte única dos requisitos, regras, decisões (D1 a D15) e critérios de aceite (CA-01 a CA-14). Os planos só detalham como fazer. Nomes marcados como *proposta* não existem no código.

---

## Sumário

1. [Resumo](#1-resumo)
2. [Estado atual do código](#2-estado-atual-do-código)
3. [Requisito 1: controle de exportação](#3-requisito-1-controle-de-exportação)
4. [Requisito 2: impressão e seleção de texto](#4-requisito-2-impressão-e-seleção-de-texto)
5. [Requisito 3: captura de tela no celular](#5-requisito-3-captura-de-tela-no-celular)
6. [Requisito 4: criptografia ponta a ponta](#6-requisito-4-criptografia-ponta-a-ponta)
7. [Decisões](#7-decisões)
8. [Critérios de aceite](#8-critérios-de-aceite)
9. [Textos, idiomas e documentos institucionais](#9-textos-idiomas-e-documentos-institucionais)
10. [Privacidade e governança](#10-privacidade-e-governança)
11. [Fora de escopo](#11-fora-de-escopo)
12. [Achado fora do escopo: validade do link e cache](#12-achado-fora-do-escopo-validade-do-link-e-cache)
13. [Histórico de revisões](#13-histórico-de-revisões)

---

## 1. Resumo

Hoje, quem abre um link compartilhado pode baixar o checklist em PNG, PDF, CSV e Excel ou imprimir. O dono não tem como desligar isso.

A entrega cria uma opção por link: **permitir ou não que quem abrir o link exporte ou imprima**. Com a opção desligada, a página compartilhada fica só para leitura na tela.

| # | Pedido do PO | Nesta entrega? | Seção |
|---|---|:---:|---|
| 1 | O dono escolhe se quem recebe o link pode exportar; se não, ocultar e bloquear | Sim | 3 |
| 2 | Bloquear impressão e seleção de texto na área dos dados | Sim, junto com o requisito 1 | 4 |
| 3 | Impedir captura de tela no celular | Não. A web não permite | 5 |
| 4 | Criptografia ponta a ponta, com chave temporária | Não. Melhoria futura | 6 |

### O que a proteção garante e o que não garante

| Garante | Não garante |
|---|---|
| Os botões de exportar e imprimir somem | Impedir captura de tela ou foto da tela |
| Imprimir pelo menu do navegador gera só um aviso, sem respostas | Esconder os dados de quem usa as ferramentas de desenvolvedor: o navegador precisa das respostas para mostrá-las |
| Selecionar e copiar o texto pelo caminho comum não funciona | Impedir extensões, modo de leitura ou cópia manual |
| A vontade do dono fica clara para quem lê | Apagar arquivos baixados antes do bloqueio |

É uma proteção de **dissuasão**. Nenhum texto da interface pode prometer que a cópia é impossível.

---

## 2. Estado atual do código

### 2.1. Backend

| Peça | Situação |
|---|---|
| Link | Entidade `UserKinkChecklistShare`, tabela `kink_consent.UserKinkChecklistShares`. Já tem uma escolha do dono por link: `IncludeProfile` |
| Gerar, regenerar ou alternar | `POST /api/v1/checklists/current/share` (`Regenerate`, `ExpiresPreset`, `ExpiresAtUtc`, `IncludeProfile`). Com link ativo e `Regenerate = false`, um `IncludeProfile` diferente atualiza o link **sem trocar o token** e invalida o cache |
| Rótulo e validade | `PATCH` na mesma rota. Responde 403 no plano gratuito quando há `Label` e não invalida o cache |
| Excluir link | `DELETE` na mesma rota. Remove a linha |
| Leitura pública | `GET /api/v1/shared-checklists/{token}`, anônima, com rate limit `SharedPublic`. Devolve `SharedChecklistPublicDto`: `SchemaVersion`, `Language`, `AnswersJson`, `CompletedAtUtc`, `UpdatedAt`, `Owner`, `Profile`, `ExpiresAtUtc` e `VersionType` |
| Cache | `SharedChecklistCacheService`, em memória, 5 minutos por padrão (`ChecklistSharing:Cache:ExpirationMinutes`). Guarda uma cópia campo a campo (`SharedChecklistCacheEntry`): **campo novo que não for copiado se perde** |
| Plano gratuito | Um link ativo. Ao gerar outro, `CreateShareUnderPlanLimitsAsync` pode **reaproveitar a linha anterior** (por exemplo, a de um link vencido) |

### 2.2. Frontend

| Peça | Situação |
|---|---|
| Página pública | `/checklist/shared/:token`, `SharedChecklistPageComponent` |
| Etapas da página | "1. Escolha o estilo do resumo" e "2. Exporte seu checklist", que contém `ExportActionsToolbarComponent` |
| Geração dos arquivos | Toda no navegador, a partir do `AnswersJson` recebido. **Não há endpoint de exportação** no servidor |
| Cópia para exportar e imprimir | A página mantém uma segunda cópia do checklist fora da tela (`.shared-page__offscreen-host`), usada só pelo PNG e pela impressão |
| Impressão | O `@media print` esconde a pré-visualização e mostra a cópia fora da tela. Vale também para a impressão pelo menu do navegador |
| Tela do dono | `/checklist/export`, etapa 4, com `ExportSharePanelComponent` |
| Opção de perfil | O painel tem uma opção de perfil própria (`share-include-profile-toggle`), mas **ela não aparece na tela**: `export-page` não informa `includeProfileLabel`. A opção visível é a da etapa 2 (`export-include-profile-toggle`), que atualiza o link ativo na hora |
| Privacidade | A página aplica `noindex, nofollow` e `no-referrer` enquanto está aberta |

---

## 3. Requisito 1: controle de exportação

### 3.1. Como a pessoa usa

**Dono, ao criar o link.** Na etapa 4 de `/checklist/export`, antes de "Gerar link de compartilhamento", há a opção "Permitir que quem abrir o link exporte ou imprima", com uma explicação curta do limite da proteção.

**Dono, com link ativo.** A mesma opção mostra o estado atual. Mudar a opção vale na hora, para o mesmo endereço, sem gerar outro link.

**Quem abre o link, com exportação permitida.** Nada muda.

**Quem abre o link, com exportação bloqueada.** Vê o checklist completo, pode trocar entre Moderna e Clássica e lê um aviso discreto. A etapa "Exporte seu checklist" não existe na página.

### 3.2. Regras

| # | Regra |
|---|---|
| RN-01 | A escolha pertence ao **link**, não à conta nem ao checklist |
| RN-02 | Link já existente continua permitindo exportar (D1) |
| RN-03 | Link novo nasce permitindo exportar, salvo escolha contrária do dono (D2) |
| RN-04 | Regenerar mantém a escolha do link anterior, salvo se outra for enviada |
| RN-05 | Criar link depois de excluído, vencido ou em checklist novo segue a RN-03, **inclusive quando o plano gratuito reaproveita a linha anterior** |
| RN-06 | Mudar a escolha não troca o token e não recaptura o perfil incluído no link |
| RN-07 | Se a API não informar o campo, vale "permitido" |
| RN-08 | A escolha não muda a exportação do próprio dono em `/checklist/export` (D3) |
| RN-09 | Todos os planos podem usar (D7) |

### 3.3. Quando o bloqueio passa a valer

- **Nova abertura ou recarga:** na hora, na instância da API que recebeu a mudança, porque o cache do link é invalidado.
- **Outras instâncias da API:** em até 5 minutos, pois o cache fica na memória de cada instância.
- **Página já aberta:** continua com os botões até recarregar. Não haverá consulta periódica nesta entrega.
- **Checklist com alterações não salvas ou incompleto:** o painel pede antes para salvar ou completar, como já faz hoje. Checklist incompleto não abre pelo link. Já com alterações locais pendentes, o link segue mostrando a última versão salva, e o dono precisa salvar para mudar a opção.

### 3.4. Por que o servidor não recusa a exportação

Os arquivos são montados no navegador com os mesmos dados que mostram o checklist. Não existe chamada de exportação para recusar. O servidor guarda a escolha e a informa na resposta pública; a página a aplica.

---

## 4. Requisito 2: impressão e seleção de texto

Segue a mesma opção do requisito 1 (D4). Vale só na página compartilhada e só com exportação bloqueada.

| Objetivo | Técnica adotada | Motivo |
|---|---|---|
| Impressão | Não montar a cópia fora da tela e, no `@media print`, mostrar só o aviso | É a barreira principal: cobre botão, atalho e menu do navegador |
| Atalho | Interceptar `Ctrl+P` e `Cmd+P` | Complemento. Evita abrir a janela de impressão à toa |
| Seleção | `user-select: none` na pré-visualização, com prefixo `-webkit-` | Também tira o conteúdo do "Selecionar tudo" |
| Cópia | Cancelar `copy`, `contextmenu` e `dragstart` na pré-visualização | Cobre os caminhos comuns |
| Toque longo no iPhone | `-webkit-touch-callout: none` | Específico do WebKit |

Técnicas descartadas:

- **`beforeprint`:** o `@media print` já resolve, sem depender do evento.
- **`selectstart` e `cut`:** redundantes, porque a seleção já está desligada e a área é só leitura.

**Acessibilidade.** Leitor de tela, zoom, alto contraste e leitura em voz alta precisam continuar funcionando. O bloqueio fica restrito à pré-visualização; cabeçalho, aviso e botões continuam selecionáveis. O aviso é texto normal da página, não um alerta que interrompe a leitura.

---

## 5. Requisito 3: captura de tela no celular

**Fica fora da entrega porque a web não permite.** Nenhuma API de navegador, nem em PWA instalado, deixa um site bloquear a captura feita pelo sistema ou saber de forma confiável que ela aconteceu.

| Plataforma | O que é possível |
|---|---|
| Navegador e PWA | Nada confiável |
| App nativo Android | `FLAG_SECURE` bloqueia captura e gravação da tela |
| App nativo iOS | Detectar a captura depois que ocorre e reagir a gravação ou espelhamento. Não há bloqueio oficial equivalente |
| Qualquer uma | Fotografar a tela com outro aparelho continua possível |

Caminhos futuros, cada um com decisão própria: app nativo ou empacotado (por exemplo, Capacitor) e marca d'água na página compartilhada (D9).

---

## 6. Requisito 4: criptografia ponta a ponta

**Melhoria futura.** Hoje as respostas ficam cifradas no banco (envelope `KCM1`), mas o servidor tem a chave e abre os dados para mostrá-los a quem tem o link.

### 6.1. Modelos possíveis

| Modelo | Protege de | Limite |
|---|---|---|
| **Dados e chave temporária pela mesma API** (a ideia original) | Leitura casual do corpo da resposta | **Não é ponta a ponta:** quem lê a resposta obtém os dados e a chave, e o servidor continua podendo ler |
| **Chave no fragmento `#` do link** | Servidor e banco, que nunca recebem a chave | O link completo vira o segredo. Se o dono o perder, precisa gerar outro |
| **Chave derivada de senha combinada** | Servidor e quem obtiver só o link | Exige combinar a senha por outro canal; senha fraca pode ser descoberta por tentativa |

Para proteger do próprio servidor, o modelo a estudar primeiro é o do fragmento `#`. Nenhum deles impede que quem recebeu o link copie o que vê.

### 6.2. O que precisaria mudar

- **Validação no servidor:** hoje a API lê as respostas para verificar se o checklist está completo, converter formatos antigos e pré-preencher.
- **Atualização do link:** o link mostra as respostas salvas mais recentes. Com ponta a ponta, o navegador do dono teria de cifrar de novo a cada salvamento.
- **Telemetria e logs:** o fragmento `#` não pode ser registrado em nenhum lugar.
- **Links antigos, cache e perfil incluído:** precisam de regra de convivência.

Antes de desenhar, o PO define contra quem quer proteger (D11).

---

## 7. Decisões

Decisões confirmadas pelo PO em 24/12/2026: todos os padrões assumidos foram aprovados.

### 7.1. Respondidas antes de começar

| # | Pergunta | Padrão assumido | Motivo | Confirmado |
|---|---|---|---|:---:|
| D1 | Links antigos continuam permitindo exportar? | Sim | Não muda o combinado com quem já tem o link | ✅ |
| D2 | Link novo nasce permitindo exportar? | Sim | Mantém o comportamento atual. A alternativa, nascer bloqueado, protege mais e combina com o produto *privacy-first* | ✅ |
| D4 | Uma opção só para exportar, imprimir e selecionar texto? | Sim | Mais simples de entender. Bloquear só o PDF e deixar imprimir não faria sentido | ✅ |
| D8 | Mostrar aviso a quem abre o link bloqueado? | Sim, discreto | Sem aviso, a falta dos botões parece defeito | ✅ |
| D13 | Com link ativo, mudar a opção vale na hora ou exige "Salvar"? | Na hora | Igual à opção de perfil visível hoje na mesma tela | ✅ |

### 7.2. Podem seguir o padrão

| # | Assunto | Padrão assumido | Confirmado |
|---|---|---|:---:|
| D3 | Escopo | Só a página compartilhada. O dono exporta normalmente em `/checklist/export` | ✅ |
| D5 | Botão Imprimir | Tratado como exportação | ✅ |
| D6 | Como alterar depois | `POST .../current/share` com `regenerate: false`, sem trocar o token. Não usar o `PATCH` | ✅ |
| D7 | Planos | Todos | ✅ |
| D9 | Marca d'água | Fora desta entrega | ✅ |
| D10 | Captura de tela | Aceitar o limite da web | ✅ |
| D11 | Ponta a ponta | Futuro; definir antes contra quem proteger | ✅ |
| D12 | Idiomas | `pt-BR`, `en-US` e `es-ES`, regra do projeto | ✅ |
| D14 | Dono que abre o próprio link | Vê o mesmo que as outras pessoas, inclusive o bloqueio. Serve para conferir | ✅ |
| D15 | Termos e Política de Privacidade | Não mudam. Só a Ajuda é atualizada (seção 9) | ✅ |

---

## 8. Critérios de aceite

| # | Critério | Testes |
|---|---|---|
| CA-01 | Link existente antes da entrega continua permitindo exportar e imprimir | BE-T11, INT |
| CA-02 | O dono cria link bloqueado e o valor é gravado como bloqueado no PostgreSQL | BE-T02, BE-T13, FE-T02 |
| CA-03 | O dono bloqueia e libera um link ativo sem trocar o endereço, em qualquer plano | BE-T03, BE-T10, FE-T03 |
| CA-04 | Depois da mudança, recarregar o link mostra o novo estado | BE-T03, BE-T07, INT |
| CA-05 | Regenerar mantém a escolha; criar outro link sem informar a escolha volta ao padrão, mesmo reaproveitando a linha | BE-T05, BE-T06, BE-T14 |
| CA-06 | Mudar a opção não altera o perfil incluído no link | BE-T15 |
| CA-07 | Com bloqueio, não há etapa nem botões de exportação, e o aviso aparece | FE-T05 |
| CA-08 | Com bloqueio, chamar os métodos de exportação não gera arquivo nem abre a impressão | FE-T06 |
| CA-09 | Com bloqueio, imprimir pelo menu do navegador mostra só o aviso, sem respostas | FE-T13, manual |
| CA-10 | Com bloqueio, não se seleciona nem copia texto da pré-visualização pelo caminho comum | FE-T08, manual |
| CA-11 | Sem bloqueio, ou sem o campo na resposta, a página funciona como hoje | FE-T04, FE-T09 |
| CA-12 | `/checklist/export` exporta e imprime como hoje, com qualquer valor da opção | FE-T11 |
| CA-13 | Leitor de tela lê o checklist e o aviso com bloqueio ativo | Manual |
| CA-14 | Textos novos nos 3 idiomas, sem prometer bloqueio absoluto | BE-T12, FE-T12 |

---

## 9. Textos, idiomas e documentos institucionais

- Os textos propostos estão nos planos: [mensagens da API](./PLANO_IMPLEMENTACAO_BACKEND.md#41-pce-b0-contratos) e [textos das telas](./PLANO_IMPLEMENTACAO_FRONTEND.md#41-pce-f0-modelos-e-textos).
- **Dizer "quem abrir o link", não "parceiro".** O link pode ser aberto por qualquer pessoa que tenha o endereço. Em espanhol, "socio" significa sócio de negócio, e o app usa "pareja" para a relação.
- **Textos atuais que ficam errados com bloqueio:** `sharedPageSubtitle` fala em "ler ou exportar", `exportStep1Title` começa com "1." e `exportStep1Hint` cita os botões de exportação. A página usa textos próprios nesse estado.
- **Ajuda:** `helpSecShareBody` ganha uma frase sobre a opção, nos 3 idiomas.
- **Termos e Política (D15):** os trechos lidos sobre links dizem que o link serve para ver e não prometem exportação. Se o PO decidir mudá-los, é preciso rodar `npm.cmd run legal:docs` e avaliar nova versão com novo aceite.

---

## 10. Privacidade e governança

- **Dado novo:** um booleano por link, sem dado pessoal. A resposta pública passa a informar só se a exportação é permitida.
- **Exclusão de conta (`R-GOV-ACCOUNT-DELETION`):** a coluna fica em uma tabela já removida com a conta. Não cria tabela, chave local nem token; não exige mudança no fluxo.
- **Logs e telemetria:** nada novo sobre quem abre o link. Não registrar tentativas de copiar ou imprimir. O token segue só com o prefixo nos logs.
- **Layout Clássico (`R-GOV-CLASSIC-LAYOUT`):** o PDF e o PNG não mudam.
- **Catálogo (`R-GOV-SCHEMA`):** sem impacto.

---

## 11. Fora de escopo

- App nativo ou empacotado, marca d'água e criptografia ponta a ponta.
- Endpoint de exportação no servidor.
- Avisar o dono de que alguém abriu ou tentou copiar.
- Atualizar páginas já abertas sem recarregar.
- Mudar a criptografia em repouso (`KCM1`).
- Padrão de exportação por conta, salvo no perfil.

---

## 12. Achado fora do escopo: validade do link e cache

> **Status (`25/12/2026` — tratado em `CacheResilienteCompartilhamento` v0.6):** `SharedChecklistCacheEntry` agora preserva `ExpiresAtUtc` (exibindo "Expira em" também em acerto de cache), o `PATCH` de validade/rótulo invalida o cache após o commit com `CancellationToken.None` e a janela de abertura de link vencido enquanto estiver no cache foi formalmente aceita pelo PO (`RN-05`, `D11`, `D12` — sem consulta ao banco em acerto).

A revisão encontrou um comportamento atual, anterior a esta feature. `SharedChecklistCacheEntry` não guarda `ExpiresAtUtc`, e a validade só é verificada na consulta ao banco. Pela leitura do código:

- na leitura que vem do cache, a resposta pública sai sem a validade, e a página deixa de mostrar "Expira em";
- um link pode continuar abrindo por até 5 minutos depois de vencer;
- mudar a validade pelo `PATCH` não invalida o cache.

Não foi reproduzido em execução. Recomenda-se tratar como correção separada, mas ela toca os mesmos arquivos de cache: vale fazer antes ou junto da onda PCE-B2.

---

## 13. Histórico de revisões

| Versão | Data | Mudança |
|---|---|---|
| 0.1 | 18/12/2026 | Levantamento inicial, sobre o commit `2cbabec` |
| 0.2 | 24/12/2026 | Revisão contra o código atual. Regras RN-01 a RN-09, critérios de aceite, decisões D13 a D15, limites de propagação do bloqueio, textos existentes afetados e achado da validade no cache. As decisões passam a ficar só aqui |
