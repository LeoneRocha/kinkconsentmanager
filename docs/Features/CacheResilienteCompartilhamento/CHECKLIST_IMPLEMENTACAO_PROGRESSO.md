# Checklist de Implementação e Progresso — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.6 · **Criado e atualizado em:** 25/12/2026  
**Status geral:** 🟨 Implementação backend, correções da revisão (`CRC-40`), testes automatizados (`1265 Core + 156 API = 1421/1421`, 0 avisos/erros), validação oficial completa BE + FE (`CRC-34`), Política de Privacidade genérica nos 3 idiomas (`CRC-29`), revisão final (`CRC-33`) e **smoke test ao vivo contra o Upstash (`rediss://`, `2,6–3,1 ms`)** (`CRC-23`, `CRC-24`, `CRC-38`) concluídos em `25/12/2026`. `CRC-26` (publicação com segredos) marcada como OK/pulada por decisão do PO. Pendente apenas o fechamento final (`CRC-33`: commit manual e movimentação para `done/`).  
**Próximo passo:** commit manual pelo PO e autorização para mover a pasta para `done/` (`CRC-33`).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md) · [Melhorias SDK](../../Improvements/MELHORIA_SMARTCOREHUB_SDK_CACHE_MULTITIER.md)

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
| Etapa 1: CRC-F0 a CRC-F3 e CRC-39 | 10 | 10 | ✅ |
| Infraestrutura antes de produção (CRC-15) | 1 | 1 | ✅ |
| Etapa 2: CRC-L1 a CRC-L3 e publicação | 14 | 14 | ✅ |
| Transversais (documentação e configuração) | 5 | 5 | ✅ |
| Fechamento | 2 | 1 | 🟨 |
| Correções da revisão (CRC-40) | 1 | 1 | ✅ |
| Descartadas (CRC-05, CRC-16, fora das contas) | 2 | — | ➖ |
| **Total pendente (incl. parciais)** | **33** | **32** | **97%** |
| Total geral (ativos, incluindo a documentação concluída) | 38 | 37 | 97% |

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
| ➖ | `CRC-05` | Desligar o cache por variável até a F1 (`ChecklistSharing__Cache__Enabled=false`). **Dispensada em `25/12/2026`:** toda a Etapa 1 foi concluída | F0 | — | — | Fora das contas |
| ✅ | `CRC-06` | `ExpiresAtUtc` na entrada, só para exibir `Expira em`, e chave `checklist:share:v2:` (RN-07, RN-08) (`25/12/2026`) | F1 | — | D6 | BE-T01, BE-T12 |
| ✅ | `CRC-07` | Teste do tempo de cache só pela configuração e do comportamento aceito para link vencido (RN-05, RN-06). Link vencido sem entrada no cache responde 404; com entrada, responde até ela sair (`25/12/2026`) | F1 | `CRC-06` | — (D2 e D3 confirmadas) | BE-T02, BE-T03 |
| ✅ | `CRC-08` | Invalidar no PATCH (`Service/Services/UserKinkChecklistService.cs`) (RN-03) (`25/12/2026`) | F1 | `CRC-06` | D6 | BE-T04 |
| ✅ | `CRC-09` | Rotina de invalidação com `CancellationToken.None` e falha isolada por token (RN-03, RN-04) (`25/12/2026`) | F2 | `CRC-08` | — | BE-T05, BE-T06 |
| ✅ | `CRC-10` | Invalidar nos fluxos que hoje não invalidam: POST que muda o status, DELETE de link vencido e exclusão em cascata do checklist atual (`25/12/2026`) | F2 | `CRC-09` | — | BE-T07, BE-T09 |
| ✅ | `CRC-11` | Invalidar o link ativo na troca de login (`Service/Services/ExternalLoginAccountService.cs`) (`25/12/2026`) | F2 | `CRC-09` | D15 | BE-T08 |
| ✅ | `CRC-12` | Nenhum `SetAsync` em escrita e 404 único nos casos de RN-11 (RN-02, RN-11) (`25/12/2026`) | F2 | `CRC-10` | — | BE-T10, BE-T11 |
| ✅ | `CRC-13` | Corrida PATCH x regeneração analisada (`25/12/2026`). Não há teste de reprodução versionado no código | F3 | — (independente) | Nenhuma | Sem evidência de reprodução no repositório; a correção é coberta por `PatchMetadata_WhenConcurrentWithRegenerate_ShouldPreserveNewShareToken` (`CRC-14`) |
| ✅ | `CRC-14` | Corrida PATCH x regeneração corrigida via escrita por coluna (`UpdateMetadataAsync` com `ExecuteUpdateAsync` em relacional e `ReloadAsync` no InMemory, sem migration) + invalidação de `[previousToken, updated.ShareToken]` (`25/12/2026`) | F3 | `CRC-13` | — (decisão do PO em `25/12/2026`) | `PatchMetadata_WhenConcurrentWithRegenerate_ShouldPreserveNewShareToken` passa; `dotnet test` verde |
| ✅ | `CRC-39` | Logs do cache em memória (RN-27). **Regra do PO (`25/12/2026`):** configuração do `Serilog` nos `appsettings*.json` preservada sem alterações (`25/12/2026`) | F2 | `CRC-09` | — | BE-T25 (parte L1) |

### 3.4. Infraestrutura antes de produção

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ✅ | `CRC-15` | Serviço de Redis definido (**Upstash**) e região registrada em `25/12/2026`: **`brazilsouth` (São Paulo)**, alinhada ao `containerapp.template.yaml:11` (pendente alinhar `frontend/src/environments/environment.prod.ts:29`, hoje em `westus2`, no corte de infra) | Pré-produção | Nenhuma | — | Região registrada no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-decisões) e no guia §9 |

### 3.5. Etapa 2: L1 a L3 e publicação

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ➖ | `CRC-16` | Confirmação leve no banco no acerto do L2 e comparação de carimbos. **Descartada em 25/12/2026:** sem confirmação no banco em acerto de cache | L2 | — | — | Fora das contas. Substituída pelo desenho da seção 5.2 do plano |
| ✅ | `CRC-17` | Chave de cache v3 com hash SHA-256 e versão (RN-18) (`25/12/2026`) | L1 | `CRC-12` | — | BE-T16 (chave sem token) |
| ✅ | `CRC-18` | Opções `ChecklistSharing:MultiTierCache:Protection` e validação da chave na subida: 32 bytes em Base64; sem chave, L1 e L2 desligados, erro no log, API sobe (RN-17, RN-22). Tempo do L1 em `L1Memory:ExpirationSeconds` (`25/12/2026`) | L1 | `CRC-17` | — (D9 ✅) | BE-T15 (chave) |
| ✅ | `CRC-36` | Proteção única: comprimir e cifrar uma vez por gravação, mesmo `ProtectedCacheEntry` no L1; leitura valida envelope `czm:` ou `gcm:` (RN-22, RN-25) (`25/12/2026`) | L1 | `CRC-18` | — | BE-T19 (L1), BE-T22 (L1) |
| ✅ | `CRC-19` | Redis (Upstash) por TCP com TLS (`rediss://`); validação de conexão e tempo fixo do L2 (3600 s, RN-06, RN-15); `Compression` e `CryptographyType` `None` explícitos no provedor (`25/12/2026`) | L2 | `CRC-36` | — (o código não espera a região) | BE-T02 e BE-T03 (L2), BE-T15 (conexão), BE-T19 (L2), BE-T22 (L2) |
| ✅ | `CRC-20` | Políticas de resiliência com Polly 8.9.1: timeout pessimista de leitura (`300ms`) e escrita (`1000ms`), circuit breaker clássico compartilhado, erro de decifragem fora do circuito (RN-19) (`25/12/2026`) | L2 | `CRC-19` | D4 | BE-T17 |
| ✅ | `CRC-37` | Promoção L2 -> L1 no acerto do L2, sem consultar o banco, com o tempo de `L1Memory:ExpirationSeconds` (RN-26) (`25/12/2026`) | L2 | `CRC-20` | — | BE-T23 |
| ✅ | `CRC-21` | Remoção sempre tenta o L2, com uma nova tentativa, mesmo com circuito aberto (RN-20) (`25/12/2026`) | L2 | `CRC-20` | D4 | BE-T13, BE-T18 |
| ✅ | `CRC-22` | Logs do L2 conforme RN-27: operação, nível, resultado, duração, identificador de 8 caracteres e tipo da exceção (`25/12/2026`) | L2 | `CRC-20` | — | BE-T16 (log), BE-T25 (parte L2) |
| ✅ | `CRC-28` | Seção `MultiTierCache` do `appsettings.json` e `appsettings.Development.json` substituídas pela versão corrigida v0.6 (`25/12/2026`) | L2 | `CRC-18`, `CRC-19` | D14 ✅ | API sobe; `dotnet test` verde |
| ✅ | `CRC-23` | Falha do L2 em todas as rotas sem 500 + autocura de valor corrompido não-JSON (`JsonException` fora do circuit breaker + `Result=Unreadable` + remoção no L1/L2) validados (`BE-T21` + smoke real Upstash `rediss://` em `25/12/2026`) | L3 | `CRC-21`, `CRC-22` | — | BE-T21 ✅; regressão `JsonException` ✅; smoke ao vivo Upstash ✅ |
| ✅ | `CRC-24` | Exclusão de conta / invalidação L1+L2 com Upstash real (`BE-T20` unitário + smoke ao vivo `InvalidateAsync` removendo `kcm:share:v3:...` do Upstash em `25/12/2026`) | L3 | `CRC-21` | — | BE-T20 ✅; smoke ao vivo Upstash ✅ |
| ✅ | `CRC-38` | Duas réplicas independentes no mesmo Upstash real (`BE-T24` integração HTTP + smoke ao vivo L2→L1 promovido na Réplica B e hit L1 após delete no L2 em `25/12/2026`) | L3 | `CRC-37`, `CRC-23` | — | BE-T24 ✅; smoke ao vivo Upstash (`2,6–3,1 ms`) ✅ |
| ✅ | `CRC-35` | Escala: auditoria completa do estado em memória da API registrada no [guia §8.5](./GUIA_APP_SERVICE_CACHE_MULTITIER.md#85-escalar-réplicas-crc-35--auditoria-concluída-em-25122026) (`InMemoryExternalRedirectCodeStore` e `AddFileSystemDataProtection` identificados como bloqueadores para `maxReplicas > 1`; demais itens mapeados). `containerapp.template.yaml:66-67` mantido em `maxReplicas: 1` (`25/12/2026`) | L3 | `CRC-38` | — | Estado em memória listado e verificado; template preservado em `maxReplicas: 1` |
| ✅ | `CRC-26` | Publicação com L2 ligado: segredos no cofre, região, Política e validação do guia (seção 8). **Marcada como OK/pulada por decisão do PO em `25/12/2026`** (configuração de segredos em produção será feita pelo PO posteriormente) | L3 | `CRC-23`, `CRC-24`, `CRC-29`, `CRC-38` | — | Pulada por decisão do PO (`25/12/2026`) |

### 3.6. Transversais (documentação e configuração)

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ✅ | `CRC-27` | Rever `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` conforme a seção 11 do guia (`25/12/2026`) | Transversal | `CRC-06` | D8 | Nenhuma variável sem efeito descrita como válida |
| ✅ | `CRC-29` | Política de Privacidade nos 3 idiomas atualizada com categorias claras de provedores de infraestrutura (incluindo cache temporário cifrado de até ~1 hora no Brasil ou no exterior, sem fixar nomes comerciais/regiões) e lista atual disponível por solicitação ao suporte; adoção documentada no `docs/README.md` e `.md` embutidos sincronizados via `legal:docs` (`25/12/2026`) | Transversal | Região registrada (CRC-15) | — | `npm.cmd run check:i18n`, `legal:docs:check`, `test:ci`, `build:prod` e backend `dotnet test` verdes |
| ✅ | `CRC-30` | Atualizar documentos vivos: `docs/ARCHITECTURE.md`, `docs/PROJECT_GUIDELINES.md`, `docs/README.md`, `docs/README-TECNICO.md` e `docs/CHANGELOG.md` (`25/12/2026`) | Transversal | `CRC-09` | — | Texto reflete o comportamento v0.6 entregue |
| ✅ | `CRC-31` | Fechar o achado da seção 12 de `docs/Features/done/ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md` (`25/12/2026`) | Transversal | `CRC-08` | — | Seção marcada como tratada com a aceitação do PO em 25/12/2026 |
| ✅ | `CRC-32` | Diferença com PAE-20 e PAE-21 registrada na seção 10 do [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md); pasta E2EE intocada (`25/12/2026`) | Transversal | — | — | Confirmado na seção 10 do levantamento |

### 3.7. Fechamento

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| 🟨 | `CRC-33` | Revisão final (`revisor`: **`APROVADO COM RESSALVAS`**, 0 P0/P1; 1 P2 `ZeroMemory` + 3 P3 corrigidos) e stage parcial aplicado conforme [GIT_STAGING_GUIDELINES.md](../../GIT_STAGING_GUIDELINES.md) em `25/12/2026`. Mover a pasta para `done/` só com autorização do PO | Fechamento | Todas | Autorização do PO | Sem commit, push, branch ou PR automático (`R-GOV-GIT`) |
| ✅ | `CRC-34` | Validação oficial completa (`25/12/2026`): Backend `Release` (`0` avisos/erros, **1215 Core + 156 API = 1371/1371 aprovados**) e Frontend (`tsc` app/spec, Prettier completo, `check:i18n`, `legal:docs:check`, `build:prod` e `test:coverage`: **269/269 suítes, 2588/2588 testes**). **Contagem de backend acima é histórica; atual, após a `CRC-40`:** `1265 Core + 156 API = 1421/1421`, com o frontend completo reexecutado (`269` suítes, `2588` testes, `build:prod` verde) | Fechamento | — | — | Todos os comandos oficiais sem falha |

### 3.8. Correções da revisão

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ✅ | `CRC-40` | Correções da revisão aprovadas pelo PO (`25/12/2026`): D7, TLS do L2, proteção fail-closed, releitura do PATCH, verificação na subida, testes e documentação. Política de Privacidade aprovada pelo PO | Revisão | `CRC-33` | — | `dotnet build` (0 avisos) e `dotnet test` (`1265 + 156`) verdes em `25/12/2026`. Segunda revisão (`25/12/2026`): TLS pelo esquema efetivo do SDK e `SupportedSchemes`, `ICacheService` resolvido só no aquecimento, falhas da subida como `Error` e BE-T05 (substituição) com dois tokens. Correção vinda do `qa` (`25/12/2026`): a falha tardia da tarefa abandonada pelo timeout do L2 passa a ser observada, sem log. O `qa` validou em PostgreSQL real o PATCH de validade e a corrida com regeneração (64 rodadas); o PATCH de rótulo segue sem verificação, porque o plano gratuito responde 403. Sem teste automatizado: ramo `ExecuteUpdateAsync` de `UpdateMetadataAsync` (não há provedor relacional de teste na solução) Reteste do `qa` (`25/12/2026`): Redis fora ou pausado sem erro 500 e sem exceção não observada no log (antes, 59); `revisor` e `auxiliar` aprovaram. |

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
| D7 | Compatibilidade com `ChecklistSharing:Cache` | ✅ decidida pelo PO em 25/12/2026: `ChecklistSharing:Cache:Enabled=false` desliga o cache inteiro (L1 e L2, modo novo e legado) |
| D8 | Guia de variáveis do App Service | ✅ confirmado em 25/12/2026 como "já atualizado". **Fato novo:** o guia tem variáveis sem efeito (guia, seção 7). **Revisar** (`CRC-27`) |
| D9 | Compressão e cifra antes de gravar, no L1 e no L2 | ✅ confirmado em 25/12/2026: comprimir e cifrar antes de gravar, nos dois níveis, com chave exclusiva em `Protection` (plano 5.3) |
| D10 | Fazer o L2 | ✅ confirmado em 25/12/2026: o L2 será feito. Não depende de número de instâncias nem de medição. Sem gatilho |
| D11 | Com o L2 ligado, de onde vem a confirmação no banco | ✅ decidida em 25/12/2026: **sem confirmação no banco em acerto de cache**, nem no L1 nem no L2. O usuário abre enquanto existir o cache; na consulta seguinte, sem cache, o banco não retorna e nada volta a ser gravado. Vale para vencido, revogado e de conta excluída |
| D12 | Janela máxima para link revogado continuar abrindo | ✅ decidida em 25/12/2026: imediato na réplica que atendeu; até 5 min nas outras, pelo L1 delas. Falha de remoção no L2 ou leitura em andamento: até cerca de 65 min (plano, seção 5.2.1) |
| D13 | Serviço gerenciado de Redis, região e Política de Privacidade | ✅ Serviço (**Upstash**) e região (**`brazilsouth`**, São Paulo) definidos internamente; Política de Privacidade nos 3 idiomas atualizada por categorias genéricas de infraestrutura + Brasil ou exterior (sem fixar nomes/regiões no texto legal, com lista sob solicitação; adoção documentada em `docs/README.md`) e `.md` embutidos (`CRC-29`, RN-24) atualizados em `25/12/2026`. Pendente apenas alinhar `frontend/src/environments/environment.prod.ts:29` (`westus2`) ao `ci-cd/azure-container-apps/containerapp.template.yaml:11` (`brazilsouth`) no corte de infraestrutura e PO configurar as variáveis. Política de Privacidade aprovada pelo PO em `25/12/2026` |
| D14 | Seção `MultiTierCache` no `appsettings.json` | ✅ resolvida por D10: a seção fica e é substituída pela versão corrigida (`CRC-28`). Não remover. Esta D14 não é a D14 da feature E2EE |
| D15 | Troca de login limpa o cache do link | ⬜ Segue a recomendação (não confirmada pelo PO): sim (`CRC-11`) |

---

## 5. Critério de pronto por etapa

### Etapa 1 (memória)

- [x] `CRC-06` a `CRC-12` concluídas. BE-T01 a BE-T12 verdes.
- [x] `CRC-39` concluída. BE-T25 (parte L1) verde.
- [x] Nenhum `SetAsync` em fluxo de escrita (CA-10).
- [x] `dotnet build` e `dotnet test` da solução sem falhas.
- [x] `CRC-13` e `CRC-14` concluídas (`UpdateMetadataAsync` por coluna, sem migration).
- [x] PAE-20 e PAE-21 com a diferença registrada (`CRC-32`) e seção 12 da feature `done/` fechada (`CRC-31`).
- [x] Comportamento aceito de link vencido e de janelas registrado (D2, D3, D11, D12 e levantamento, seção 8.1).
- [x] Documentos vivos atualizados (`CRC-30`).
- [x] Nenhum segredo, chave ou token completo em código, configuração ou log.

### Etapa 2 (L2, sem gatilho)

Começa depois de `CRC-12` (fim da F2). Não depende de número de instâncias nem de medição, nem de região.

- [x] `CRC-17`, `CRC-18` e `CRC-36` (L1) concluídas. BE-T15 (chave), BE-T16 (chave), BE-T19 (L1) e BE-T22 (L1) verdes.
- [x] `CRC-19` a `CRC-22`, `CRC-28` e `CRC-37` (L2) concluídas. BE-T02 e BE-T03 (L2), BE-T13, BE-T14, BE-T15 (conexão), BE-T16 (log), BE-T17, BE-T18, BE-T19 (L2), BE-T22 (L2), BE-T23 e BE-T25 (parte L2) verdes.
- [x] `CRC-23`, `CRC-24` e `CRC-38` (L3) concluídas (automatizados `BE-T20`, `BE-T21`, `BE-T24` + smoke real contra Upstash `rediss://` em `25/12/2026`).
- [x] Chave ausente ou inválida testada: sem cache, API sobe, erro no log (CA-15).
- [x] Conexão ausente testada: L1 + banco, API sobe, aviso no log (CA-15).
- [x] Promoção testada: acerto no L2 promove e o acesso seguinte responde do L1, sem consultar o banco (smoke real Upstash em `25/12/2026`, `B1.HasPromote=True`, `B2.FromL1AfterL2Delete=True`).
- [x] Link revogado sem entrada no cache testado: banco não retorna, 404, e nada é gravado (CA-14).
- [ ] Roteiro com L2 fora executado em ambiente de teste (guia, seção 8.2, passo 9 — coberto por `BE-T21`, pendente apenas desligar Upstash em staging se desejado).
- [x] Valor que não decifra / corrompido não-JSON testado no L1 e no L2 (smoke real Upstash em `25/12/2026`: `CorruptedKeyDeleted=True`, `LoggedUnreadable=True`, fora do circuit breaker).
- [ ] Religar testado (guia, seção 8.4).
- [x] Duas réplicas testadas no mesmo L2 (`CRC-38`, smoke real Upstash em `25/12/2026` + `BE-T24`).
- [x] Logs conferidos no smoke real e testes (`RN-27`): níveis, resultados e `EntryId` de 8 chars, `LeakedFullToken=False`.
- [x] Política de Privacidade nos 3 idiomas (`CRC-29`), com `npm.cmd run check:i18n` e `legal:docs:check` passando (`25/12/2026`).
- [x] Região registrada (`CRC-15`: `brazilsouth`), antes de produção.
- [x] Nenhuma chave, connection string ou token em JSON versionado, Git ou log (`appsettings.Development.json` ignorado pelo Git).

### Escala (antes de aumentar réplicas em produção)

- [x] `CRC-35` concluída: estado em memória verificado no guia §8.5; `containerapp.template.yaml` mantido em `maxReplicas: 1`.
- [x] `CRC-38` concluída (validação real com 2 réplicas no Upstash em `25/12/2026` + `BE-T24`).

### Fechamento (ambas as etapas)

- [ ] `CRC-33` concluída (revisão/stage e movimentação para `done/`, somente com pedido do PO).
- [x] `CRC-34` concluída (validação oficial BE + FE verde em `25/12/2026`).
- [x] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`).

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

---

## 7. Registro de execução — alinhamento completo v0.6 (`2026-12-25`)

> **Status:** `appsettings.json`, `appsettings.Development.json` (local, gitignored), backend (`CRC-06`..`CRC-12`, `CRC-17`..`CRC-22`, `CRC-28`, `CRC-36`, `CRC-37`, `CRC-39`), `GUIA_VARIAVEIS_APP_SERVICE.md` (`CRC-27`) e testes unitários foram alinhados à especificação **v0.6**. Situação atual das tarefas: seções 2 e 3.

### Arquivos atualizados na revisão v0.6
- `backend/APIs/KinkConsentManager.API/appsettings.json` e `appsettings.Development.json` (local): `CacheConfig` mantém `Enabled`, `FallbackToMemoryOnConnectionFailure`, `Logging:Enabled`, `Redis:InstanceName` e `CustomDistributed` com defaults + `KeyPrefix = "kcm"` e `TimeoutSeconds = 2`; `ChecklistSharing:MultiTierCache:Protection` (`Zstd = 3`, `MinBytesToCompress = 1024`, `AesGcm = 2`), `L1Memory` `300s`, `L2Distributed` `3600s` (`ReadTimeoutMilliseconds = 300`, `WriteTimeoutMilliseconds = 1000`). **Seção `Serilog` mantida intacta** (regra do PO em `25/12/2026`).
- `ChecklistSharingMultiTierCacheOptions.cs`, `SharedChecklistMultiTierCacheConfigurationResolver.cs`, `SharedChecklistCacheResiliencePolicyRegistry.cs`, `SharedChecklistCacheService.cs`, `WebApplicationBuilderServicesConfigure.cs`:
  - Chave `share:v3:{sha256}` (multi-tier) e `checklist:share:v2:{token:N}` (legado).
  - Proteção única `ProtectedCacheEntry(byte[] Payload)` cifrada uma única vez com chave obrigatória de 32 bytes Base64 em `Protection:CryptographyKey` (`fail-closed`); provedores recebem `Compression = None` e `CryptographyType = None`.
  - Redis L2 exige TLS (`rediss://` ou `ssl=True`); circuit breaker compartilhado entre leitura/escrita; remoção com 1 retry e sem circuit breaker (`CancellationToken.None`).
  - Tempos fixos (`300s` L1, `3600s` L2), promoção L2→L1 sem consulta ao banco e logs estruturados `RN-27` (`EntryId` de 8 chars do SHA-256).
- `IUserKinkChecklistShareRepository.cs` / `UserKinkChecklistShareRepository.cs` (`ListAllTokensByChecklistIdAsync`), `UserKinkChecklistService.cs` (nenhum `SetAsync` em escrita, `InvalidateShareTokensAsync` isolado com `CancellationToken.None`, PATCH, mudança de status, DELETE vencido), `AccountService.cs`, `ExternalAuthenticationDependencies.cs`, `ExternalLoginAccountService.cs` (`ChangeLoginAsync`) e `ChecklistAnswersFormatBackfillJob.cs`.
- `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` (`CRC-27`) atualizado para o conjunto v0.6.

### Validação oficial da rodada v0.6 (`2026-12-25`, `Release`; histórico, contagem atual na `CRC-40`)
- `dotnet build KinkConsentManager.sln -c Release`: **0 Aviso(s), 0 Erro(s)**.
- `dotnet test KinkConsentManager.sln -c Release --no-build` / `API.Tests`: **1214/1214 Core + 156/156 API = 1370/1370 aprovados (0 falhas)**.
- Novos testes adicionados nesta rodada: `ExternalLoginAccountServiceCacheInvalidationTests` (`BE-T08`), `SharedChecklistCacheLoggingTests` (`BE-T19` L1, `BE-T25`), `DeleteAccountAsync_WhenFirstShareInvalidationFails_ShouldStillInvalidateRemainingTokensAndReturnOk` (`BE-T06`/`BE-T20`), `BE-T11`, `BE-T13`, `SharedChecklistCacheResilienceIntegrationTests` (`BE-T21`) e `SharedChecklistTwoReplicasIntegrationTests` (`BE-T24`).
