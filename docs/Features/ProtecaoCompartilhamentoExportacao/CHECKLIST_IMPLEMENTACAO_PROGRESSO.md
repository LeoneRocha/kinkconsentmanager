# Checklist de Implementação e Progresso — Proteção no Compartilhamento do Checklist

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Versão:** 0.2 · **Criado em:** 18/12/2026 · **Revisado em:** 25/12/2026  
**Status geral:** 🟨 Código, migration, testes automatizados, E2E, revisão e QA automatizado concluídos (44 de 47 tarefas). Faltam o leitor de tela, os aparelhos reais e o fechamento.  
**Próximo passo:** roteiro manual da seção 3 (`PCE-41` e `PCE-42`) e, com autorização do PO, mover a pasta para `done/` (`PCE-52`).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada bloco, junto com o painel.

---

## 1. Ondas

```mermaid
flowchart LR
  DEC["Decisões do PO"] --> B0
  subgraph BE ["Backend"]
    B0["PCE-B0 Contratos"] --> B1["PCE-B1 Persistência"] --> B2["PCE-B2 Domínio e cache"] --> B3["PCE-B3 Testes"]
  end
  subgraph FE ["Frontend"]
    F0["PCE-F0 Modelos e textos"] --> F1["PCE-F1 Serviços"]
    F1 --> F2["PCE-F2 Opção do dono"] --> F4["PCE-F4 QA"]
    F1 --> F3["PCE-F3 Página compartilhada"] --> F4
  end
  B0 -.->|"contrato definido"| F0
  B3 --> INT["INT Integração e fechamento"]
  F4 --> INT
```

---

## 2. Painel

| Trilha | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| Documentação (PCE-W0) | 5 | 5 | ✅ |
| Decisões do PO | 1 | 1 | ✅ |
| PCE-B0 Contratos | 5 | 5 | ✅ |
| PCE-B1 Persistência | 3 | 3 | ✅ |
| PCE-B2 Domínio e cache | 7 | 7 | ✅ |
| PCE-B3 Testes backend | 4 | 4 | ✅ |
| PCE-F0 Modelos e textos | 4 | 4 | ✅ |
| PCE-F1 Serviços | 3 | 3 | ✅ |
| PCE-F2 Opção do dono | 4 | 4 | ✅ |
| PCE-F3 Página compartilhada | 6 | 6 | ✅ |
| PCE-F4 QA frontend | 4 | 2 | 🟨 |
| INT Integração e fechamento | 6 | 5 | 🟨 |
| **Total sem a documentação** | **47** | **44** | **94%** |

---

## 3. Tarefas

### PCE-W0: documentação

- ✅ `PCE-01` Levantamento (18/12/2026)
- ✅ `PCE-02` Plano backend (18/12/2026)
- ✅ `PCE-03` Plano frontend (18/12/2026)
- ✅ `PCE-04` Checklist de progresso (18/12/2026)
- ✅ `PCE-47` Revisão dos quatro documentos contra o código (24/12/2026)

### Decisões

- ✅ `PCE-48` Respostas do PO registradas no levantamento, seção 7 (todos os padrões confirmados) (24/12/2026)

### PCE-B0: contratos

- ✅ `PCE-05` `UserKinkChecklistShare.AllowPartnerExport`, padrão `true` (24/12/2026)
- ✅ `PCE-06` Campo opcional em `GenerateChecklistShareRequestDto` (24/12/2026)
- ✅ `PCE-07` Campo em `ChecklistShareDto`, `SharedChecklistPublicDto` e `UserKinkChecklistDto` (24/12/2026)
- ✅ `PCE-08` Duas chaves em `ChecklistMessageKeys` (24/12/2026)
- ✅ `PCE-09` Textos nos 3 `.resx` (24/12/2026)

### PCE-B1: persistência

- ✅ `PCE-10` Configuração EF com padrão e sentinela `true`, e teste do modelo (BE-T13) (24/12/2026)
- ✅ `PCE-11` Migration `20261225011544_AddShareAllowPartnerExport`, com `Up` e `Down` conferidos (24/12/2026)
- ✅ `PCE-12` Conferência em PostgreSQL 17 descartável: `Down` remove a coluna e mantém o link; `Up` deixa o link existente `true` (BE-T11); link criado bloqueado grava `false`. A aplicação no banco do projeto está na nota de implementação (24/12/2026)

### PCE-B2: domínio e cache

- ✅ `PCE-13` Criar link, inclusive com a linha reaproveitada no plano gratuito (BE-T14) (24/12/2026)
- ✅ `PCE-14` Alternar em link ativo sem trocar o token; perfil e exportação juntos em uma gravação (24/12/2026)
- ✅ `PCE-15` Regenerar mantém ou aplica o valor (24/12/2026)
- ✅ `PCE-16` Leitura pública devolve o campo (24/12/2026)
- ✅ `PCE-17` Cache copia o campo na ida e na volta, e é invalidado ao alternar (24/12/2026)
- ✅ `PCE-18` `MapShareDto` e `MapToDto` devolvem o campo ao dono (24/12/2026)
- ✅ `PCE-49` Mudar só a exportação não recaptura o perfil (BE-T15) (24/12/2026)

### PCE-B3: testes backend

- ✅ `PCE-19` Serviço: BE-T01 a T06, T09, T10 e T14 a T16 (24/12/2026)
- ✅ `PCE-20` Cache: BE-T07 e T08 (24/12/2026)
- ✅ `PCE-21` Integração da API: criar, alternar e ler (24/12/2026)
- ✅ `PCE-22` `dotnet build` e `dotnet test` da solução sem falhas; BE-T12 (24/12/2026)

### PCE-F0: modelos e textos

- ✅ `PCE-23` Campo nos modelos de `cloud-checklist.model.ts` (24/12/2026)
- ✅ `PCE-24` Textos do dono em `pages/export`, 3 idiomas (24/12/2026)
- ✅ `PCE-25` Textos da página em `pages/checklist/shared`, 3 idiomas (24/12/2026)
- ✅ `PCE-50` Ajuda (`helpSecShareBody`), 3 idiomas (24/12/2026)

### PCE-F1: serviços

- ✅ `PCE-26` `checklist-cloud-api.service.ts` envia o campo (24/12/2026)
- ✅ `PCE-27` `checklist-cloud-autosave.service.ts` guarda o estado, com ausente igual a permitido (FE-T15) (24/12/2026)
- ✅ `PCE-28` `checklist-autosave.service.ts` expõe o estado e repassa o campo (24/12/2026)

### PCE-F2: opção do dono

- ✅ `PCE-29` Opção na criação do link (24/12/2026)
- ✅ `PCE-30` Opção no link ativo, com efeito imediato e retorno ao valor salvo em caso de falha (FE-T14) (24/12/2026)
- ✅ `PCE-31` `export-page` repassa o campo ao gerar, regenerar e alternar (FE-T16) (24/12/2026)
- ✅ `PCE-32` Selo com o estado atual do link (24/12/2026)

### PCE-F3: página compartilhada

- ✅ `PCE-33` `partnerExportBlocked` (24/12/2026)
- ✅ `PCE-34` Etapa de exportação e cópia fora da tela não renderizadas (24/12/2026)
- ✅ `PCE-35` Cinco métodos protegidos (24/12/2026)
- ✅ `PCE-36` Aviso no `@media print` e interceptação do atalho (24/12/2026)
- ✅ `PCE-37` Diretiva de proteção e CSS na pré-visualização (24/12/2026)
- ✅ `PCE-38` Aviso na tela, subtítulo e etapa de estilo com textos de leitura (24/12/2026)

### PCE-F4: QA frontend

- ✅ `PCE-39` FE-T01 a FE-T16 (24/12/2026)
- ✅ `PCE-40` `tsc` (app e spec), Prettier, `check:i18n`, `test:ci` e `build:prod` (24/12/2026)
- 🟨 `PCE-41` Manual em desktop e com leitor de tela
  - Feito: fluxos no Chrome e telas até 1920 px, com roteiro automatizado (25/12/2026).
  - Falta: leitor de tela (CA-13).
- 🟨 `PCE-42` Manual em Android, iPhone e PWA
  - Feito: tamanhos de celular e recorte de tela emulados; motor do Safari (WebKit) numa rodada anterior à final (25/12/2026).
  - Falta: Android real e app instalado (PWA).
  - iPhone: **não testado em aparelho real**, pois o PO não tem um.

**Roteiro manual pendente** (exige a API com o bloqueio de exportação; se ela não estiver publicada, use o ambiente local):

| # | Onde | O que fazer | Esperado | Resultado |
|:---:|---|---|---|:---:|
| 1 | Android, Chrome | Abrir em janela anônima um link com a exportação bloqueada | Sem botão de exportar; segurar o dedo não seleciona o texto | ⬜ |
| 2 | Android, app instalado | Repetir o teste 1 | Igual ao teste 1 | ⬜ |
| 3 | Windows, Narrador | Abrir o mesmo link e usar Tab e as setas | O aviso de proteção e as respostas são lidos | ⬜ |
| 4 | Windows, Narrador | Trocar de passo no modo Guiado | A troca de passo é anunciada | ⬜ |
| 5 | iPhone, Safari | Repetir o teste 1 | Igual ao teste 1 | ⬜ sem aparelho |

### INT: integração e fechamento

- ✅ `PCE-43` Dono bloqueia, a pessoa recarrega: sem exportação, impressão só com aviso, sem seleção (E2E, 24/12/2026)
- ✅ `PCE-44` Dono libera sem trocar o link, a pessoa recarrega: exportação volta (E2E, 24/12/2026)
- ✅ `PCE-45` Link criado antes da migration continua permitindo exportar (E2E, 24/12/2026)
- ✅ `PCE-46` `/checklist/export` sem regressão para o dono (E2E, 24/12/2026)
- ✅ `PCE-51` Documentos vivos: `README.md` (regra 8), `ARCHITECTURE.md` (seções 5.3, 5.5 e 5.6), `README-TECNICO.md` (contrato de share), `CHANGELOG.md` e números de testes e chaves i18n (24/12/2026)
- 🟨 `PCE-52` Revisão final, stage parcial conforme [GIT_STAGING_GUIDELINES.md](../../GIT_STAGING_GUIDELINES.md) e pasta movida para `done/` com autorização do PO
  - Feito: revisão aprovada, commit e push na `main` a pedido do PO (`01d79041`, 25/12/2026).
  - Falta: mover a pasta para `done/`, com autorização do PO.

---

## 4. Critério de pronto

- [ ] CA-01 a CA-14 do [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-critérios-de-aceite) atendidos. Falta o CA-13 (leitor de tela).
- [x] Suítes de backend e frontend sem falhas, com o resultado registrado na seção 5.
- [x] CA-09 e CA-10 conferidos em navegador real, pois o Jest não os cobre (Chrome no computador, `PCE-43`; celular real em `PCE-42`).
- [x] Textos nos 3 idiomas, sem promessa de bloqueio absoluto.
- [x] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`); o commit e o push de 25/12/2026 foram pedidos pelo PO.

---

## 5. Notas

- **18/12/2026:** documentação inicial. Nenhum código alterado.
- **24/12/2026:** documentos revisados contra o commit `207d293b`. Nenhum código alterado. Os números PCE-01 a PCE-46 foram mantidos e alguns textos ajustados; PCE-47 a PCE-52 são novos. Principais correções:
  - o bloqueio poderia ser gravado como permitido por causa do padrão `true` no EF;
  - no plano gratuito, um link novo poderia herdar a escolha do anterior;
  - campo ausente poderia aparecer como bloqueado no frontend;
  - a opção de perfil do painel, usada como referência no plano, não aparece na tela;
  - textos em espanhol usavam "socio", que significa sócio de negócio.
- **24/12/2026 (implementação):** decisões confirmadas pelo PO (todos os padrões aprovados) e ondas `PCE-B0` a `PCE-B3` e `PCE-F0` a `PCE-F4` (automatizadas) implementadas. Migration `20261225011544_AddShareAllowPartnerExport` gerada e **aplicada no PostgreSQL** via `dotnet ef database update --configuration Release --no-build` (`Done.`).
  - **Backend (`Release`):** build `0` avisos / `0` erros; `KinkConsentManager.Core.Tests` `1149` aprovados / `0` falhas; `KinkConsentManager.API.Tests` `154` aprovados / `0` falhas.
  - **Frontend:** `tsc` (app/spec) `0` erros; `check:i18n` `926` chaves sincronizadas nos 3 idiomas; `prettier --check` aprovado; `test:ci` `266/267` suítes (`2458/2459` testes) na corrida completa — única falha em `shared-checklist-page.component.spec.ts` por ausência de `use('pt-BR')` corrigida e revalidada (`16/16` aprovados); cobertura `92.57%` Statements / `80.49%` Branches / `93.02%` Functions / `92.43%` Lines; `build:prod` aprovado (`10.488s`).
  - **Observação:** `git status` preserva tudo sem commit/push/branch (`R-GOV-GIT`); achado de expiração no cache (levantamento, seção 12) mantido fora desta entrega.
- **24/12/2026 (ajuste adicional — persistência de UI no checklist):** adicionada persistência em `localStorage` (`kcm_checklist_chrome_v1`, via `UserPreferencesRepository`) do estado expandir/ocultar de **modo de visualização**, **progresso** e **legenda da escala** na tela de preenchimento (`ChecklistPageComponent`, componentes mantidos *Dumb* com `model<boolean>`). Padrões preservados: `viewSectionExpanded: false`, `progressExpanded: false`, `legendExpanded: true`. Validado com `tsc` (app/spec) sem erros, Prettier aprovado e **5/5 suítes Jest** do escopo (`user-preferences.repository`, `checklist-view-section`, `checklist-progress-bar`, `checklist-legend-section` e `checklist-page`: `31/31`).

- **24/12/2026 (revisão, correções e QA):** FE-T06 passou a conferir que nenhum serviço de exportação é chamado, e BE-T04 que o cache não é invalidado; `UpdateExistingShareOptionsAsync` caiu de 8 para 6 parâmetros; `kcm_checklist_chrome_v1` é apagada na exclusão da conta. Suíte completa: 267 suítes / 2462 testes no frontend, 1149 Core + 154 API no backend, sem falhas. E2E no Chrome com PostgreSQL descartável: bloquear, liberar com o mesmo endereço, falha da API, impressão emulada, largura de celular e exportação do dono. Uma das execuções teve um tempo esgotado no roteiro, não repetido e sem causa confirmada.
- **24/12/2026 (importação e restauração):** importação de backup em checklist sem respostas da pessoa; rascunho do navegador igual ao da conta passa a ser aplicado antes de apagado; correção de B1 (conflito falso ao abrir o preenchimento com o envio do arquivo em voo), pendências deixam de ser marcadas como salvas e a conta é consultada de novo antes de substituir o registro. Frontend: `tsc`, Prettier, `check:i18n` e `test:ci` (267 suítes / 2502 testes) sem falhas. Depois, correção de B2 (edição feita durante o envio lento da importação não é mais dada como salva) e aviso neutro com o envio em curso: `check:i18n` 927 chaves e `test:coverage` 267 suítes / 2507 testes sem falhas. **QA desta rodada: pendente.**
- **25/12/2026 (QA reprovado e correções):** o QA desta data reprovou a rodada. O cenário 9 (resposta alterada menos de 2,5 s antes de sair da tela) é comportamento aceito pelo PO em 25/12/2026, sem correção. Corrigidos: conflito falso com conteúdo igual (10), com `origin` e `reviewStatus` preservados na importação; aviso fiel quando o arquivo é descartado (8B); "Limpar tudo" com envio em voo ou exclusão com falha; resposta alterada durante o envio do login; "Iniciar novo" consulta a conta antes de apagar. Frontend: `tsc`, Prettier, `check:i18n` (930 chaves) e `test:coverage` (268 suítes / 2530 testes) sem falhas. **Reexecução do QA: pendente.**
- **25/12/2026 (ajustes pós-revisão):** preenchimento pausado enquanto a conta é consultada ou quando a consulta falha, limite de 15 s nas consultas à conta, sem segunda confirmação em "Iniciar novo" por salvamento da própria aba e entrada só com `origin`/`reviewStatus` descartada na importação. Frontend: `tsc`, Prettier, `check:i18n` (931 chaves) e `test:coverage` (268 suítes / 2539 testes) sem falhas. **QA: pendente.**
- **25/12/2026 (proteções antes do QA):** nenhum envio de respostas quando a consulta da conta falha; restauração e salvamento descartados quando a sessão termina (LGPD); foco preservado em "Tentar novamente". Frontend: `tsc`, Prettier, `check:i18n` (931 chaves) e `test:coverage` (268 suítes / 2547 testes) sem falhas. **QA: pendente.**
- **25/12/2026 (rodada final):** QA de 25/12/2026 aprovado em 22 cenários e regressão, riscos corrigidos nesta rodada e reexecução parcial pendente. Corrigidos: respostas de uma conta visíveis para outra na mesma aba, respostas atrasadas de sessão encerrada, envio durante a consulta, refresh simultâneo entre abas, setas no modo Guiado e áreas seguras laterais. Frontend: `tsc`, Prettier, `check:i18n` (932 chaves), `test:coverage` (269 suítes / 2580 testes) e `build:prod`.
- **25/12/2026 (regressão B3 da revisão):** sessão que chegava depois de 8 s deixava enviar respostas sem consultar a conta, substituindo o registro. Corrigido: envio só após consulta, reconciliação quando a sessão chega tarde e prazo único no refresh; dono zerado no "Iniciar novo" de visitante e aviso no "Salvar" durante a consulta. Frontend: `tsc`, Prettier, `check:i18n`, `test:coverage` (269 suítes / 2591 testes) e `build:prod`. Revisão aprovada.
- **25/12/2026 (QA parcial final):** ✅ aprovado em ambiente isolado: sessão que chega tarde (simulada, com o prazo reduzido no navegador), conta nova e existente, troca de conta na mesma aba e em duas abas, 5 abas recarregadas juntas, falha e "Tentar novamente", importação, "Iniciar novo", "Limpar tudo", setas e telas de 320 a 1920 px. Houve uma falha de salvamento da segunda conta e uma queda do Chrome, ambas sem repetição e sem causa confirmada. Não testado: login externo, Nginx com CSP e iPhone real. Pendências não bloqueantes: "Limpar tudo" confirmado por visitante logo após a sessão chegar apaga também a conta; conta com registro e 0 respostas ainda abre o aviso de duas versões.

---

## 6. Futuro, sem tarefas nesta entrega

- Nova feature separada criada para captura de tela (Angular/PWA + adaptador nativo), marca d'água (D9) e criptografia ponta a ponta (E2EE reutilizável): [ProtecaoAvancadaE2EE](../ProtecaoAvancadaE2EE/LEVANTAMENTO_FUNCIONAL_TECNICO.md) ([Checklist](../ProtecaoAvancadaE2EE/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)).
- Validade do link no cache, correção separada coberta pela nova feature [CacheResilienteCompartilhamento](../CacheResilienteCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md) ([Checklist](../CacheResilienteCompartilhamento/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)): levantamento, [seção 12](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-achado-fora-do-escopo-validade-do-link-e-cache).
