# Checklist de Implementação e Progresso — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.4 · **Criado e atualizado em:** 25/12/2026  
**Status geral:** ⬜ Etapa 1 não iniciada. Etapa 2 bloqueada até D10. Documentação revisada nesta versão.  
**Próximo passo:** o PO responde D10 e reconfirma D1, D8 e D9 (CRC-04). D2 e D3 já confirmadas.  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada bloco, junto com o painel.

---

## 1. Ondas

```mermaid
flowchart LR
  DEC["CRC-04 Decisões do PO"] --> F0["CRC-05 F0 (opcional)"]
  F0 --> F1["CRC-06 a CRC-08 F1"] --> F2["CRC-09 a CRC-12 F2"] --> F3["CRC-13 e CRC-14 F3"]
  F3 --> G["CRC-15 Gatilho (D10)"]
  G --> L1["CRC-16 e CRC-17 L1"] --> L2["CRC-18 a CRC-22 L2"] --> L3["CRC-23 e CRC-24 L3"] --> P["CRC-26 Publicação"]
  P --> FECH["CRC-33 e CRC-34 Fechamento"]
```

- **Etapa 1 (F0 a F3):** corrige o cache atual, só em memória. Sem infraestrutura, migration ou frontend.
- **Etapa 2 (L1 a L3):** L2 distribuído. Só com D10 = "fazer o L2" e gatilho medido (CRC-15).

---

## 2. Painel

| Trilha | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| Documentação concluída (CRC-W0) | 4 | 4 | ✅ |
| Decisões do PO | 1 | 0 | ⬜ |
| Etapa 1: CRC-F0 a CRC-F3 | 10 | 0 | ⬜ |
| Gatilho da etapa 2 | 1 | 0 | ⬜ |
| Etapa 2: CRC-L1 a CRC-L3 e publicação | 10 | 0 | ⬜ |
| Transversais (documentação e configuração) | 6 | 0 | ⬜ |
| Fechamento | 2 | 0 | ⬜ |
| **Total pendente** | **30** | **0** | **0%** |
| Total geral (incluindo a documentação concluída) | 34 | 4 | 12% |

---

## 3. Tarefas

Coluna **Trava** é a decisão que impede o início. Coluna **Critério / teste** é o que comprova a conclusão. Testes `BE-Txx` correspondem ao critério `CA-xx` de mesmo número no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#9-critérios-de-aceite).

### 3.1. Documentação concluída

- ✅ `CRC-01` Levantamento funcional e técnico (25/12/2026)
- ✅ `CRC-02` Plano de implementação backend (25/12/2026; versão 0.3 em 25/12/2026)
- ✅ `CRC-03` Checklist de progresso (25/12/2026; versão 0.3 em 25/12/2026)
- ✅ `CRC-25` Guia de configuração L1 + L2 no Azure App Service (25/12/2026; versão 0.3 em 25/12/2026. Ainda depende da revisão do guia geral, `CRC-27`)

### 3.2. Decisões do PO

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-04` | Respostas do PO: D10 (fazer o L2 agora ou só corrigir o cache atual) e reconfirmação de D1, D8 e D9 | — | — | D10 | D10 respondida; D1, D8 e D9 reconfirmadas ou alteradas, com data, no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-decisões) |

### 3.3. Etapa 1: correções do cache em memória

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-05` | Desligar o cache por variável até a F1 (`ChecklistSharing__Cache__Enabled=false`). Opcional | F0 | `CRC-04` (pedido do PO) | Pedido do PO | Leitura pública responde a partir do banco. Plano 4.1 |
| ⬜ | `CRC-06` | `ExpiresAtUtc` na entrada e chave `checklist:share:v2:` (RN-07, RN-08) | F1 | `CRC-04` | D6 | BE-T01, BE-T12 |
| ⬜ | `CRC-07` | Tempo do L1 limitado pela validade e descarte de vencido no acerto (RN-05, RN-06) | F1 | `CRC-06` | — (D3 confirmada: 5 min) | BE-T02, BE-T03 |
| ⬜ | `CRC-08` | Invalidar no PATCH (`Service/Services/UserKinkChecklistService.cs:1278`) (RN-03) | F1 | `CRC-06` | D6 | BE-T04 |
| ⬜ | `CRC-09` | Rotina de invalidação com `CancellationToken.None` e falha isolada por token (RN-03, RN-04) | F2 | `CRC-08` | — | BE-T05, BE-T06 |
| ⬜ | `CRC-10` | Invalidar nos fluxos que hoje não invalidam: POST que muda o status, DELETE de link vencido e exclusão em cascata do checklist atual | F2 | `CRC-09` | — | BE-T07, BE-T09 |
| ⬜ | `CRC-11` | Invalidar o link ativo na troca de login (`Service/Services/ExternalLoginAccountService.cs:457-463`) | F2 | `CRC-09` | D15 | BE-T08 |
| ⬜ | `CRC-12` | Nenhum `SetAsync` em escrita e 404 único nos casos de RN-11 (RN-02, RN-11) | F2 | `CRC-10` | — | BE-T10, BE-T11 |
| ⬜ | `CRC-13` | Reproduzir a corrida PATCH x regeneração, sem corrigir antes (plano 4.4) | F3 | — (independente) | Nenhuma | Reprodução registrada no checklist. Sem número BE |
| ⬜ | `CRC-14` | Corrigir a corrida, se reproduzida: token de concorrência no link ou escrita por coluna | F3 | `CRC-13` | Migration só a pedido do PO | Teste de reprodução passa; `dotnet test` verde |

### 3.4. Gatilho da etapa 2

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-15` | Medir o número de instâncias em produção e a latência da leitura pública. Decidir D10 com a medição | Gatilho | Nenhuma (medição) | D10 | Número de instâncias confirmado. Medição anexada ao [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#3-vale-a-pena-ter-l2-agora). Hoje não há medição |

### 3.5. Etapa 2: L2 distribuído (só com D10 e gatilho)

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-16` | Consulta leve de confirmação no banco e comparação de carimbos (RN-14) | L1 | `CRC-15` | D11, D12 | BE-T14; parte de BE-T16 |
| ⬜ | `CRC-17` | Chave v3 com hash SHA-256 e versão (RN-18) | L1 | `CRC-16` | — | BE-T16 (chave sem token) |
| ⬜ | `CRC-18` | `ChecklistSharingMultiTierCacheOptions`, tempo fixo do L2 (padrão 3600 s, RN-15) e validação de configuração na subida (RN-17) | L2 | `CRC-17` | D1 reconfirmada | BE-T15; parte do L2 em BE-T02 e BE-T03 |
| ⬜ | `CRC-19` | Redis TCP com TLS (`rediss://` ou `ssl=True`), cifra e compressão pela configuração do SDK (RN-22) | L2 | `CRC-18` | D9 (só L2) | BE-T19 |
| ⬜ | `CRC-20` | Políticas Polly: circuito, timeout, cancelamento e ordem (RN-19) | L2 | `CRC-19` | D4 | BE-T17 |
| ⬜ | `CRC-21` | Remoção sempre tenta o L2, com nova tentativa, mesmo com circuito aberto (RN-20) | L2 | `CRC-20` | D4 | BE-T13, BE-T18 |
| ⬜ | `CRC-22` | Logs do L2: camada, operação, resultado e tipo da exceção (RN-23) | L2 | `CRC-20` | — | BE-T16 (log) |
| ⬜ | `CRC-23` | Falha do L2 em todas as rotas, sem 500, com roteiro em Redis local (RN-10) | L3 | `CRC-22` | — | BE-T21; roteiro do plano 5.4 |
| ⬜ | `CRC-24` | Exclusão de conta com o L2 fora: sucesso, erro no log e nenhum link aberto (RN-12, RN-14) | L3 | `CRC-22` | — | BE-T20 |
| ⬜ | `CRC-26` | Publicação com L2 ligado: segredos no cofre, região, Política e validação do guia (seção 8) | L3 | `CRC-23`, `CRC-24`, `CRC-29` | D13 | Guia 8.1 e 8.2 concluídos; checklist de privacidade (guia, seção 9) |

### 3.6. Transversais (documentação e configuração)

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-27` | Rever `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` (linhas 120-160), conforme a seção 11 do guia | Transversal | `CRC-06` | D8 (revisar) | Nenhuma variável sem efeito descrita como válida |
| ⬜ | `CRC-28` | Remover a seção `ChecklistSharing:MultiTierCache` sem leitor do `backend/APIs/KinkConsentManager.API/appsettings.json:245-270` (D14) | Transversal | `CRC-06` | D14 | API sobe; `dotnet test` verde |
| ⬜ | `CRC-29` | Política de Privacidade nos 3 idiomas: fornecedor do L2, região e texto do aceite (RN-24) | Transversal | D13 decidida | D13 | `npm.cmd run check:i18n` passa; paridade pt-BR, en-US e es-ES; texto aprovado pelo PO |
| ⬜ | `CRC-30` | Atualizar documentos vivos: `docs/ARCHITECTURE.md:267`, `docs/PROJECT_GUIDELINES.md:227` e `docs/README.md:170` | Transversal | `CRC-09`, `CRC-26` | — | Texto reflete o comportamento entregue. Entrega registrada em `docs/CHANGELOG.md` |
| ⬜ | `CRC-31` | Fechar o achado da seção 12 de `docs/Features/done/ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md` (`#12-achado-fora-do-escopo-validade-do-link-e-cache`) | Transversal | `CRC-08` | — | Seção marcada como corrigida, com referência a `CRC-06` a `CRC-08` |
| ⬜ | `CRC-32` | Fazer uma vez só a correção de PAE-20 e PAE-21 da [feature E2EE](../ProtecaoAvancadaE2EE/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) (linhas 128 e 130). Esta etapa 1 cobre as duas | Transversal | `CRC-08`, `CRC-09` | — | PAE-20 e PAE-21 marcados como cobertos por `CRC-06` a `CRC-09`, sem segunda implementação |

### 3.7. Fechamento

| Status | ID | Tarefa | Onda | Depende de | Trava | Critério / teste |
|:---:|---|---|---|---|---|---|
| ⬜ | `CRC-33` | Revisão final e stage parcial conforme [GIT_STAGING_GUIDELINES.md](../../GIT_STAGING_GUIDELINES.md), só com pedido do usuário. Mover a pasta para `done/` só com autorização do PO | Fechamento | Todas | Autorização do PO | Sem commit, push, branch ou PR automático (`R-GOV-GIT`) |
| ⬜ | `CRC-34` | Validação oficial: `dotnet build` e `dotnet test` da solução em `backend/`; `npm.cmd run test:coverage` e `npm.cmd run build:prod` em `frontend/` | Fechamento | Todas | — | Comandos sem falha |

---

## 4. Decisões D1 a D15

| Código | Título | Situação |
|---|---|---|
| D1 | Provedor do L2 e L2 ligado por padrão | ✅ confirmado em 25/12/2026 (Redis ou `CustomDistributed`, ligado). **Reconfirmar:** a configuração corrigida deixa o L2 desligado e o provedor é Redis (plano 5.1 e 5.3; guia, seção 4) |
| D2 | Tempo no L2 | ✅ confirmado em 25/12/2026: fixo para todos os links, 60 min por padrão, no `appsettings.json` |
| D3 | Tempo do L1 | ✅ confirmado em 25/12/2026: 5 min. Hoje o cache em uso tem 5 min (`ChecklistSharing:Cache`); a seção `MultiTierCache` diz 600 s, mas não tem efeito |
| D4 | Falha no L2 não derruba a operação | ⬜ Sim, junto com D2 e D11 |
| D5 | Evoluir o serviço existente | ⬜ Sim |
| D6 | `ExpiresAtUtc` na entrada e invalidar no PATCH | ⬜ Sim. Pode ser aprovada sozinha |
| D7 | Compatibilidade com `ChecklistSharing:Cache` | ⬜ Manter como interruptor e como TTL do L1 |
| D8 | Guia de variáveis do App Service | ✅ confirmado em 25/12/2026 como "já atualizado". **Fato novo:** o guia tem variáveis sem efeito (guia, seção 7). **Revisar** (`CRC-27`) |
| D9 | Compressão e cifra no L1 e no L2 | ✅ confirmado em 25/12/2026 para os dois. **Fato novo:** o provedor Memory ignora as duas opções (fonte do SDK `MemoryCacheProvider.cs:67-77`). **Reconfirmar:** só no L2 |
| D10 | Fazer o L2 agora ou só corrigir o cache atual | ⬜ Pendente do PO. Recomendação: só a etapa 1 agora |
| D11 | Com o L2 ligado, confirmar no banco a cada acerto do cache (L1 e L2) | ⬜ Sim (plano 5.2) |
| D12 | Janela máxima para link revogado continuar abrindo | ⬜ Imediato. Até 300 s só em leitura simultânea |
| D13 | Fornecedor externo, região e Política de Privacidade | ⬜ Mesma região da API; Política antes de ligar. **Divergência:** a API aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`) e o Container Apps para `brazilsouth` (`ci-cd/azure-container-apps/containerapp.template.yaml:11`) |
| D14 | Seção `MultiTierCache` sem leitor no `appsettings.json` | ⬜ Remover até a etapa 2 (`CRC-28`). Esta D14 não é a D14 da feature E2EE |
| D15 | Troca de login limpa o cache do link | ⬜ Sim (`CRC-11`) |

---

## 5. Critério de pronto por etapa

### Etapa 1 (memória)

- [ ] `CRC-06` a `CRC-12` concluídas. BE-T01 a BE-T12 verdes.
- [ ] Nenhum `SetAsync` em fluxo de escrita (CA-10).
- [ ] `dotnet build` e `dotnet test` da solução sem falhas.
- [ ] `CRC-13` e `CRC-14` concluídas, ou reprodução registrada.
- [ ] PAE-20 e PAE-21 fechados (`CRC-32`) e seção 12 da feature `done/` fechada (`CRC-31`).
- [ ] Documentos vivos atualizados (`CRC-30`).
- [ ] Nenhum segredo, chave ou token completo em código, configuração ou log.

### Etapa 2 (L2)

- [ ] D10 = "fazer o L2" e gatilho medido (`CRC-15`).
- [ ] `CRC-16` a `CRC-24` concluídas. BE-T13 a BE-T21 verdes.
- [ ] Roteiro com L2 fora executado em ambiente de teste (guia, seção 8.2).
- [ ] Religar testado (guia, seção 8.4).
- [ ] Política de Privacidade nos 3 idiomas (`CRC-29`), com `npm.cmd run check:i18n` passando.
- [ ] Região registrada (D13).
- [ ] Nenhuma chave, connection string ou token em JSON, Git ou log.

### Fechamento (ambas as etapas)

- [ ] `CRC-33` e `CRC-34` concluídas.
- [ ] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`).

---

## 6. Notas

- **25/12/2026 (versão 0.4):** o PO definiu tempo fixo no L2 (60 min por padrão), para não elevar o custo de infraestrutura, e manteve 5 min na memória. Só documentação: o `appsettings.json` não foi alterado.
- **25/12/2026 (versão 0.3):** reescrita em duas etapas. Etapa 1 corrige o cache atual. Etapa 2 é o L2, com gatilho. D1, D8 e D9 ficaram com pedido de reconfirmação, sem apagar as confirmações do PO. D14 virou tarefa de remoção. PAE-20 e PAE-21 ficam cobertos pela etapa 1.
- **Fatos verificados no código nesta revisão:**
  - `CacheConfig:KeyPrefix` não está definido. O Redis usaria chaves sem prefixo (fonte do SDK `CacheProviderHelper.cs:30-31`).
  - Nenhum código lê `ChecklistSharing:MultiTierCache` (`WebApplicationBuilderServicesConfigure.cs:79-82`).
  - O `GenericRepository.UpdateAsync` do SDK chama `_dbSet.Update` (fonte do SDK `GenericRepository.cs:100-101`). Isso dá base à corrida da CRC-13.
  - O Polly não aparece nos `.props` nem nos `.csproj` do KCM. É usado em `Service/Notifications/AccountEmailDispatchService.cs`. A origem deve ser confirmada antes da CRC-20.
- **Não confirmado:** número de instâncias em produção (CRC-15); fonte do SDK e pacote `20261216.2150.0` não conferidos entre si.
