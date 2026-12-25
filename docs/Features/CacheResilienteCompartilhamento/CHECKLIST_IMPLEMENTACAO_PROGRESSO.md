# Checklist de Implementação e Progresso — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.6 · **Criado e atualizado em:** 25/12/2026  
**Status geral:** ⬜ Etapa 1 não iniciada. Etapa 2 segue em sequência, depois da etapa 1, sem gatilho. Documentação na versão 0.6.  
**Próximo passo:** o PO autoriza a etapa 1 (CRC-06). Depois, a sequência segue (F2, L1, L2, L3). Antes de produção, registrar a região do Upstash e a Política de Privacidade (CRC-15, CRC-29).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado · ➖ descartado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada bloco, junto com o painel.

---

## 1. Ondas

```mermaid
flowchart LR
  F0["CRC-05 F0 (opcional)"] -.-> F1["CRC-06 a CRC-08 F1"] --> F2["CRC-09 a CRC-12 e CRC-39 F2"] --> L1["CRC-17, CRC-18, CRC-36 L1"] --> L2["CRC-19 a CRC-22, CRC-28, CRC-37 L2"] --> L3["CRC-23, CRC-24, CRC-35, CRC-38 L3"] --> P["CRC-26 Publicação"] --> FECH["CRC-33 e CRC-34 Fechamento"]
  F3["CRC-13 e CRC-14 F3 (independente)"]
  INF["CRC-15 Região e Política (Upstash definido)"] --> P
```

- **Etapa 1 (F0 a F3):** corrige o cache atual, só em memória. Sem infraestrutura, migration ou frontend.
- **Etapa 2 (L1 a L3):** L2 distribuído com Redis no Upstash. Segue logo depois da etapa 1, sem gatilho. O L2 fica ligado por padrão.

---

## 2. Painel

| Trilha | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| Documentação concluída (CRC-W0) | 4 | 4 | ✅ |
| Decisões do PO | 1 | 1 | ✅ |
| Etapa 1: CRC-F0 a CRC-F3 e CRC-39 | 11 | 0 | ⬜ |
| Infraestrutura antes de produção (CRC-15) | 1 | 0 | ⬜ |
| Etapa 2: CRC-L1 a CRC-L3 e publicação | 14 | 0 | ⬜ |
| Transversais (documentação e configuração) | 5 | 0 | ⬜ |
| Fechamento | 2 | 0 | ⬜ |
| Descartada (CRC-16, fora das contas) | 1 | — | ➖ |
| **Total pendente** | **33** | **0** | **0%** |
| Total geral (ativos, incluindo a documentação concluída) | 38 | 5 | 13% |

---

## 3. Tarefas

Coluna **Trava** é a decisão que impede o início. Coluna **Critério / teste** é o que comprova a conclusão. Testes `BE-Txx` correspondem ao critério `CA-xx` de mesmo número no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#9-critérios-de-aceite). O mapa BE-T01 a BE-T25 por onda está no [plano](./PLANO_IMPLEMENTACAO_BACKEND.md#21-mapa-de-testes-be-t01-a-be-t25).

### 3.1. Documentação concluída

- ✅ `CRC-01` Levantamento funcional e técnico (25/12/2026)
- ✅ `CRC-02` Plano de implementação backend (25/12/2026; versão 0.6 em 25/12/2026)
- ✅ `CRC-03` Checklist de progresso (25/12/2026; versão 0.6 em 25/12/2026)
- ✅ `CRC-25` Guia de configuração L1 + L2 no Azure App Service (25/12/2026; versão 0.6 em 25/12/2026. Ainda depende da revisão do guia geral, `CRC-27`)

### 3.2. Decisões do PO

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ✅ | `CRC-04` | Respostas do PO em 25/12/2026: D11 e D12 decididas. Nenhum acerto de cache consulta o banco, nem no L1 nem no L2. Revogação e exclusão removem do cache no commit. Janelas aceitas (seção 5.2.1 do plano) | — | — | — | D11 e D12 registradas com data (25/12/2026) no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-decisões) e no plano |

### 3.3. Etapa 1: correções do cache em memória

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-05` | Desligar o cache por variável até a F1 (`ChecklistSharing__Cache__Enabled=false`). Opcional | F0 | — | Pedido do PO | Leitura pública responde a partir do banco. Plano 4.1 |
| ⬜ | `CRC-06` | `ExpiresAtUtc` na entrada, só para exibir `Expira em`, e chave `checklist:share:v2:` (RN-07, RN-08) | F1 | — | D6 | BE-T01, BE-T12 |
| ⬜ | `CRC-07` | Teste do tempo de cache só pela configuração e do comportamento aceito para link vencido (RN-05, RN-06). Link vencido sem entrada no cache responde 404; com entrada, responde até ela sair | F1 | `CRC-06` | — (D2 e D3 confirmadas) | BE-T02, BE-T03 |
| ⬜ | `CRC-08` | Invalidar no PATCH (`Service/Services/UserKinkChecklistService.cs:1278`) (RN-03) | F1 | `CRC-06` | D6 | BE-T04 |
| ⬜ | `CRC-09` | Rotina de invalidação com `CancellationToken.None` e falha isolada por token (RN-03, RN-04) | F2 | `CRC-08` | — | BE-T05, BE-T06 |
| ⬜ | `CRC-10` | Invalidar nos fluxos que hoje não invalidam: POST que muda o status, DELETE de link vencido e exclusão em cascata do checklist atual | F2 | `CRC-09` | — | BE-T07, BE-T09 |
| ⬜ | `CRC-11` | Invalidar o link ativo na troca de login (`Service/Services/ExternalLoginAccountService.cs:457-463`) | F2 | `CRC-09` | D15 | BE-T08 |
| ⬜ | `CRC-12` | Nenhum `SetAsync` em escrita e 404 único nos casos de RN-11 (RN-02, RN-11) | F2 | `CRC-10` | — | BE-T10, BE-T11 |
| ⬜ | `CRC-13` | Reproduzir a corrida PATCH x regeneração, sem corrigir antes (plano 4.4) | F3 | — (independente) | Nenhuma | Reprodução registrada no checklist. Sem número BE |
| ⬜ | `CRC-14` | Corrigir a corrida, se reproduzida: token de concorrência no link ou escrita por coluna | F3 | `CRC-13` | Migration só a pedido do PO | Teste de reprodução passa; `dotnet test` verde |
| ⬜ | `CRC-39` | Logs do cache em memória (RN-27): acerto, falta, gravação, promoção, remoção e erro, por nível, com identificador de 8 caracteres e sem token, chave, conteúdo ou login. Incluir `{CorrelationId}` no `outputTemplate` dos destinos `Console` e `File` do `appsettings.json` (hoje o ID não aparece no texto). O nível `Information` já passa (`appsettings.json:306`) | F2 | `CRC-09` | — | BE-T25 (parte L1) |

### 3.4. Infraestrutura antes de produção

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-15` | Serviço de Redis definido: Upstash. Registrar a região e conferir as variáveis (configuradas pelo PO). Resolver a divergência `westus2` x `brazilsouth` | Pré-produção | Nenhuma | Região (não trava o código) | Região registrada no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-decisões). Divergência resolvida |

### 3.5. Etapa 2: L1 a L3 e publicação

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ➖ | `CRC-16` | Confirmação leve no banco no acerto do L2 e comparação de carimbos. **Descartada em 25/12/2026:** sem confirmação no banco em acerto de cache | L2 | — | — | Fora das contas. Substituída pelo desenho da seção 5.2 do plano |
| ⬜ | `CRC-17` | Chave de cache v3 com hash SHA-256 e versão (RN-18) | L1 | `CRC-12` | — | BE-T16 (chave sem token) |
| ⬜ | `CRC-18` | Opções `ChecklistSharing:MultiTierCache:Protection` e validação da chave na subida: 32 bytes em Base64; sem chave, L1 e L2 desligados, erro no log, API sobe (RN-17, RN-22). Tempo do L1 em `L1Memory:ExpirationSeconds` | L1 | `CRC-17` | — (D9 ✅) | BE-T15 (chave) |
| ⬜ | `CRC-36` | Proteção única: comprimir e cifrar uma vez por gravação, mesmo payload no L1; leitura valida o envelope `czm:` ou `gcm:` (RN-22, RN-25). O L2 recebe o mesmo payload na `CRC-19` | L1 | `CRC-18` | — | BE-T19 (L1), BE-T22 (L1) |
| ⬜ | `CRC-19` | Redis (Upstash) por TCP com TLS (`rediss://`); validação de conexão e tempo fixo do L2 (3600 s, RN-06, RN-15); `Compression` e `CryptographyType` `None` explícitos no provedor | L2 | `CRC-36` | — (o código não espera a região) | BE-T02 e BE-T03 (L2), BE-T15 (conexão), BE-T19 (L2), BE-T22 (L2) |
| ⬜ | `CRC-20` | Políticas de resiliência com Polly 8.9.1: timeout de leitura e escrita, circuit breaker clássico que conta falhas seguidas, cancelamento e erro de decifragem fora do circuito (RN-19). Plano, seção 5.4 | L2 | `CRC-19` | D4 (segue a recomendação) | BE-T17 |
| ⬜ | `CRC-37` | Promoção L2 -> L1 no acerto do L2, sem consultar o banco, com o tempo de `L1Memory:ExpirationSeconds` (RN-26). O acesso seguinte responde do L1 | L2 | `CRC-20` | — | BE-T23 |
| ⬜ | `CRC-21` | Remoção sempre tenta o L2, com uma nova tentativa, mesmo com circuito aberto (RN-20). Invalidação passa a remover também do L2 | L2 | `CRC-20` | D4 (segue a recomendação) | BE-T13, BE-T18 |
| ⬜ | `CRC-22` | Logs do L2 conforme RN-27: operação, nível, resultado, duração, identificador de 8 caracteres e tipo da exceção. Sem token, chave, conteúdo ou mensagem da exceção | L2 | `CRC-20` | — | BE-T16 (log), BE-T25 (parte L2) |
| ⬜ | `CRC-28` | Substituir a seção `MultiTierCache` do `backend/APIs/KinkConsentManager.API/appsettings.json:245-270` pela versão corrigida do plano, seção 5.4 (D14). Não remover | L2 | `CRC-18`, `CRC-19` | D14 ✅ | API sobe; `dotnet test` verde; nenhuma variável sem efeito na seção |
| ⬜ | `CRC-23` | Falha do L2 em todas as rotas, sem 500, com roteiro em Redis local ou Upstash de teste (RN-10) | L3 | `CRC-21`, `CRC-22` | — | BE-T21; roteiro do plano 5.5 |
| ⬜ | `CRC-24` | Exclusão de conta com o L2 fora: sucesso, erro no log e nenhum link aberto na réplica que atendeu (RN-12) | L3 | `CRC-21` | — | BE-T20 |
| ⬜ | `CRC-38` | Teste com duas réplicas no mesmo L2: a segunda lê do L2; revogação na primeira faz a segunda abrir por até 5 min (CA-24) | L3 | `CRC-37`, `CRC-23` | — | BE-T24; roteiro do plano 5.5, passo 7; guia, seção 8.2, passo 6 |
| ⬜ | `CRC-35` | Escala: conferir o estado em memória da API (limite de requisições, jobs em segundo plano e outros) e ajustar o template `maxReplicas` (`ci-cd/azure-container-apps/containerapp.template.yaml:66-67`) só a pedido do PO | L3 | `CRC-38` | Pedido do PO | Estado em memória listado e verificado. Template ajustado só com pedido. Guia, seção 8.5 |
| ⬜ | `CRC-26` | Publicação com L2 ligado: segredos no cofre, região, Política e validação do guia (seção 8) | L3 | `CRC-23`, `CRC-24`, `CRC-29`, `CRC-38` | D13 | Guia 8.1 e 8.2 concluídos; checklist de privacidade (guia, seção 9) |

### 3.6. Transversais (documentação e configuração)

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-27` | Rever `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` (linhas 120-160), conforme a seção 11 do guia | Transversal | `CRC-06` | D8 (revisar) | Nenhuma variável sem efeito descrita como válida |
| ⬜ | `CRC-29` | Política de Privacidade nos 3 idiomas: fornecedor do L2 (Upstash), região, conteúdo cifrado e metadados, e texto do aceite (RN-24) | Transversal | Região registrada (CRC-15) | D13 | `npm.cmd run check:i18n` passa; paridade pt-BR, en-US e es-ES; texto aprovado pelo PO |
| ⬜ | `CRC-30` | Atualizar documentos vivos: `docs/ARCHITECTURE.md:267`, `docs/PROJECT_GUIDELINES.md:227` e `docs/README.md:170` (a promessa de revogação imediata vale só na réplica que atendeu) | Transversal | `CRC-09`, `CRC-26` | — | Texto reflete o comportamento entregue. Entrega registrada em `docs/CHANGELOG.md` |
| ⬜ | `CRC-31` | Fechar o achado da seção 12 de `docs/Features/done/ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md` (`#12-achado-fora-do-escopo-validade-do-link-e-cache`): "Expira em" corrigido; janela de vencimento aceita pelo PO | Transversal | `CRC-08` | — | Seção marcada como corrigida na parte de "Expira em", com a aceitação do PO em 25/12/2026 (RN-05) |
| ⬜ | `CRC-32` | Registrar na seção 10 do [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) a diferença com PAE-20 e PAE-21 da [feature E2EE](../ProtecaoAvancadaE2EE/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md): elas podem pedir checagem de validade no acerto, que agora é comportamento aceito. Não editar a pasta da E2EE | Transversal | — | — | Diferença registrada na seção 10 do levantamento. Pasta E2EE intocada |

### 3.7. Fechamento

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-33` | Revisão final e stage parcial conforme [GIT_STAGING_GUIDELINES.md](../../GIT_STAGING_GUIDELINES.md), só com pedido do usuário. Mover a pasta para `done/` só com autorização do PO | Fechamento | Todas | Autorização do PO | Sem commit, push, branch ou PR automático (`R-GOV-GIT`) |
| ⬜ | `CRC-34` | Validação oficial: `dotnet build` e `dotnet test` da solução em `backend/`; `npm.cmd run test:coverage` e `npm.cmd run build:prod` em `frontend/` | Fechamento | Todas | — | Comandos sem falha |

---

## 4. Decisões D1 a D15

| Código | Título | Situação |
|---|---|---|
| D1 | Provedor do L2 e L2 ligado por padrão | ✅ confirmada por inteiro em 25/12/2026: L2 ligado por padrão, mesmo com 1 instância. Redis por TCP com TLS (`rediss://`), no Upstash. Não usar a API REST (plano 5.4) |
| D2 | Tempo no L2 | ✅ confirmado em 25/12/2026: 60 min (3600 s), fixo para todos os links, só do `appsettings.json` (RN-06, RN-15). Janela de vencimento no L2: até cerca de 65 min (aceito, RN-05). Ver D11 e D12 |
| D3 | Tempo do L1 | ✅ confirmado em 25/12/2026: no máximo 5 min, fixo para todos os links, só do `appsettings.json`. Na etapa 1 vem de `ChecklistSharing:Cache:ExpirationMinutes`; a partir da CRC-L1, de `L1Memory:ExpirationSeconds`. Janela de vencimento no L1: até 5 min (aceito, RN-05) |
| D4 | Falha no L2 não derruba a operação | ⬜ Segue a recomendação (não confirmada pelo PO): sim |
| D5 | Evoluir o serviço existente | ⬜ Segue a recomendação (não confirmada pelo PO): sim |
| D6 | `ExpiresAtUtc` na entrada (exibição) e invalidar no PATCH | ⬜ Segue a recomendação (não confirmada pelo PO): sim. Pode ser aprovada sozinha |
| D7 | Compatibilidade com `ChecklistSharing:Cache` | ⬜ Segue a recomendação (não confirmada pelo PO): `Cache` continua interruptor e dá o tempo do L1 até a CRC-L1. Decidir na CRC-L1 se ele também desliga os níveis novos |
| D8 | Guia de variáveis do App Service | ✅ confirmado em 25/12/2026 como "já atualizado". **Fato novo:** o guia tem variáveis sem efeito (guia, seção 7). **Revisar** (`CRC-27`) |
| D9 | Compressão e cifra antes de gravar, no L1 e no L2 | ✅ confirmado em 25/12/2026: comprimir e cifrar antes de gravar, nos dois níveis, com chave exclusiva em `Protection` (plano 5.3) |
| D10 | Fazer o L2 | ✅ confirmado em 25/12/2026: o L2 será feito. Não depende de número de instâncias nem de medição. Sem gatilho |
| D11 | Com o L2 ligado, de onde vem a confirmação no banco | ✅ decidida em 25/12/2026: **sem confirmação no banco em acerto de cache**, nem no L1 nem no L2. O usuário abre enquanto existir o cache; na consulta seguinte, sem cache, o banco não retorna e nada volta a ser gravado. Vale para vencido, revogado e de conta excluída |
| D12 | Janela máxima para link revogado continuar abrindo | ✅ decidida em 25/12/2026: imediato na réplica que atendeu; até 5 min nas outras, pelo L1 delas. Falha de remoção no L2 ou leitura em andamento: até cerca de 65 min (plano, seção 5.2.1) |
| D13 | Serviço gerenciado de Redis, região e Política de Privacidade | ⬜ Serviço definido em 25/12/2026: **Upstash**. Falta registrar a região e atualizar a Política (RN-24) antes de produção. Não trava o código. As variáveis são configuradas pelo PO. **Divergência:** a API aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`) e o Container Apps para `brazilsouth` (`ci-cd/azure-container-apps/containerapp.template.yaml:11`) |
| D14 | Seção `MultiTierCache` no `appsettings.json` | ✅ resolvida por D10: a seção fica e é substituída pela versão corrigida (`CRC-28`). Não remover. Esta D14 não é a D14 da feature E2EE |
| D15 | Troca de login limpa o cache do link | ⬜ Segue a recomendação (não confirmada pelo PO): sim (`CRC-11`) |

---

## 5. Critério de pronto por etapa

### Etapa 1 (memória)

- [ ] `CRC-06` a `CRC-12` concluídas. BE-T01 a BE-T12 verdes.
- [ ] `CRC-39` concluída. BE-T25 (parte L1) verde.
- [ ] Nenhum `SetAsync` em fluxo de escrita (CA-10).
- [ ] `dotnet build` e `dotnet test` da solução sem falhas.
- [ ] `CRC-13` e `CRC-14` concluídas, ou reprodução registrada.
- [ ] PAE-20 e PAE-21 com a diferença registrada (`CRC-32`) e seção 12 da feature `done/` fechada (`CRC-31`).
- [ ] Comportamento aceito de link vencido e de janelas registrado (D2, D3, D11, D12 e levantamento, seção 8.1).
- [ ] Documentos vivos atualizados (`CRC-30`).
- [ ] Nenhum segredo, chave ou token completo em código, configuração ou log.

### Etapa 2 (L2, sem gatilho)

Começa depois de `CRC-12` (fim da F2). Não depende de número de instâncias nem de medição, nem de região.

- [ ] `CRC-17`, `CRC-18` e `CRC-36` (L1) concluídas. BE-T15 (chave), BE-T16 (chave), BE-T19 (L1) e BE-T22 (L1) verdes.
- [ ] `CRC-19` a `CRC-22`, `CRC-28` e `CRC-37` (L2) concluídas. BE-T02 e BE-T03 (L2), BE-T13, BE-T14, BE-T15 (conexão), BE-T16 (log), BE-T17, BE-T18, BE-T19 (L2), BE-T22 (L2), BE-T23 e BE-T25 (parte L2) verdes.
- [ ] `CRC-23`, `CRC-24` e `CRC-38` (L3) concluídas. BE-T20, BE-T21 e BE-T24 verdes.
- [ ] Chave ausente ou inválida testada: sem cache, API sobe, erro no log (CA-15).
- [ ] Conexão ausente testada: L1 + banco, API sobe, aviso no log (CA-15).
- [ ] Promoção testada: acerto no L2 promove e o acesso seguinte responde do L1, sem consultar o banco (guia, seção 8.2, passo 5; CA-23).
- [ ] Link revogado sem entrada no cache testado: banco não retorna, 404, e nada é gravado (CA-14).
- [ ] Roteiro com L2 fora executado em ambiente de teste (guia, seção 8.2).
- [ ] Valor que não decifra testado no L1 e no L2 (guia, seção 8.2, passo 3).
- [ ] Religar testado (guia, seção 8.4).
- [ ] Duas réplicas testadas no mesmo L2 (`CRC-38`): a segunda abre por até 5 min e depois responde 404.
- [ ] Logs conferidos no Log Stream: níveis, resultados e identificador de 8 caracteres, sem dados proibidos (RN-27).
- [ ] Política de Privacidade nos 3 idiomas (`CRC-29`), com `npm.cmd run check:i18n` passando, antes de produção.
- [ ] Região registrada (`CRC-15`), antes de produção.
- [ ] Nenhuma chave, connection string ou token em JSON, Git ou log.

### Escala (antes de aumentar réplicas em produção)

- [ ] `CRC-35` concluída: estado em memória verificado e template ajustado só com pedido do PO.
- [ ] `CRC-38` concluída.

### Fechamento (ambas as etapas)

- [ ] `CRC-33` e `CRC-34` concluídas.
- [ ] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`).

---

## 6. Notas

- **25/12/2026 (versão 0.6):** três decisões do PO. (1) D11 e D12 decididas: nenhum acerto de cache consulta o banco, nem no L1 nem no L2. Revogação, exclusão e edição removem do cache no commit. Vencimento não remove. (2) D13: o serviço do L2 é o Upstash, por `rediss://`. Falta a região e a Política; o código não espera. As variáveis são configuradas pelo PO antes de rodar e commitar. (3) Logs do processo de cache em todas as ondas (RN-27): informação e erro por nível, com identificador de 8 caracteres. CRC-16 descartada. CRC-39 nova na F2. Próximo passo: o PO autoriza a etapa 1 (CRC-06).
- **25/12/2026 (versão 0.5, correção 2 do PO):** o cache não confere se o link venceu. Link vencido pode abrir enquanto a entrada estiver no cache. Aceito pelo PO. `ExpiresAtUtc` fica na entrada só para exibir `Expira em`. Opção futura, fora desta entrega: tempo pelo link no L2, com `L2Distributed:UseLinkExpiration` desligada por padrão. Sem tarefa, sem JSON.
- **25/12/2026 (versão 0.5):** o PO decidiu que o L2 será feito e fica ligado por padrão, sem gatilho (D10, D1). O L1 é quente e dura no máximo 5 min. O L2 dura 60 min. Tudo vem só do `appsettings.json`, igual para todos os links. Comprimir e cifrar antes de gravar nos dois níveis (D9), com chave exclusiva. A confirmação no banco passou a ser feita no acerto do L2, depois substituída pela decisão de 0.6.
- **25/12/2026 (versão 0.4):** o PO definiu tempo fixo no L2 (60 min por padrão), para não elevar o custo de infraestrutura, e manteve 5 min na memória. Só documentação: o `appsettings.json` não foi alterado.
- **25/12/2026 (versão 0.3):** reescrita em duas etapas. Etapa 1 corrige o cache atual. Etapa 2 é o L2, com gatilho. D1, D8 e D9 ficaram com pedido de reconfirmação, sem apagar as confirmações do PO. D14 virou tarefa de remoção. PAE-20 e PAE-21 ficam cobertos pela etapa 1.
- **Fatos verificados no código:**
  - `CacheConfig:KeyPrefix` não está definido. O Redis usaria chaves sem prefixo (fonte do SDK `CacheProviderHelper.cs:30-31`).
  - Nenhum código lê `ChecklistSharing:MultiTierCache` (`WebApplicationBuilderServicesConfigure.cs:79-82`).
  - O `GenericRepository.UpdateAsync` do SDK chama `_dbSet.Update` (fonte do SDK `GenericRepository.cs:100-101`). Isso dá base à corrida da CRC-13.
  - `ICachePayloadTransformService` do SDK tem `Protect` e `Unprotect` com `byte[]`, e os envelopes `czm:` e `gcm:` (fonte do SDK `Infrastructure/Caching/Common/CachePayloadTransformService.cs:20, 27`).
  - O Polly 8.9.1 é dependência do SDK (nuspec do pacote `20261216.2150.0`). Não aparece nos `.props` nem nos `.csproj` do KCM.
  - O Serilog da API tem nível mínimo `Information`, com `Microsoft` e `System` em `Warning` (`backend/APIs/KinkConsentManager.API/appsettings.json:306-308`).
- **Não confirmado:** número de instâncias em produção (não bloqueia a ordem); comparação completa entre a fonte do SDK e o pacote `20261216.2150.0`. No pacote, só `ICachePayloadTransformService` e a dependência do Polly foram conferidos. CorrelationId no log do cache (plano, seção 4.5).
