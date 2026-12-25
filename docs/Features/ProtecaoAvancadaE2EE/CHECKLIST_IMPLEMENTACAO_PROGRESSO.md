# Checklist de Implementação e Progresso: proteção de tela e link com chave (E2EE)

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`
**Versão:** 0.2 · **Criado em:** 25/12/2026 · **Atualizado em:** 25/12/2026
**Status geral:** ⬜ Implementação não iniciada (0 de 60 tarefas). Planejamento revisado; decisões do PO pendentes.
**Próximo passo:** o PO responde às [decisões D1 a D26](#4-decisões-pendentes) e o backend confirma o comportamento da API antiga (seção 5).
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Projeto anterior, já entregue](../done/ProtecaoCompartilhamentoExportacao/)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada tarefa ou onda.

---

## 1. Ondas

```mermaid
flowchart LR
  DEC["Decisões do PO (D1 a D26)"] --> T0
  DEC --> E0
  subgraph TELA ["Parte A: proteção de tela (só frontend)"]
    T0["TELA-T0 Prova em aparelho"] --> T1["TELA-T1 Núcleo"] --> T2["TELA-T2 UI do véu"] --> T3["TELA-T3 Integração"] --> T4["TELA-T4 Marca d'água"] --> T5["TELA-T5 Ajuda, docs e QA"]
  end
  subgraph DEF ["Defeitos atuais (podem ser antes)"]
    D["PAE-20 a PAE-23"]
  end
  subgraph E2EE ["Parte B: link com chave"]
    E0["E0 Decisões e documentos"] --> E1["E1 Contratos e banco (BE)"] --> E2["E2 Domínio, API e cache (BE)"]
    E0 --> E3["E3 Núcleo FE"]
    E2 --> E4["E4 Leitura (publica antes)"]
    E3 --> E4
    E4 --> E5["E5 Escrita"] --> E6["E6 Fechamento"]
  end
  D --> E3
  T3 -. "não ao mesmo tempo" .- E4
```

---

## 2. Painel

| Onda | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| TELA-T0 Prova em aparelho | 4 | 0 | ⬜ |
| TELA-T1 Núcleo | 4 | 0 | ⬜ |
| TELA-T2 UI do véu | 2 | 0 | ⬜ |
| TELA-T3 Integração | 4 | 0 | ⬜ |
| TELA-T4 Marca d'água | 2 | 0 | ⬜ |
| TELA-T5 Ajuda, docs e QA | 3 | 0 | ⬜ |
| Defeitos atuais (antes da feature) | 4 | 0 | ⬜ |
| E0 Decisões e documentos | 3 | 0 | ⬜ |
| E1 Contratos e banco (backend) | 5 | 0 | ⬜ |
| E2 Domínio, API e cache (backend) | 9 | 0 | ⬜ |
| E3 Núcleo frontend | 5 | 0 | ⬜ |
| E4 Leitura (frontend) | 5 | 0 | ⬜ |
| E5 Escrita (frontend) | 5 | 0 | ⬜ |
| E6 Fechamento | 5 | 0 | ⬜ |
| **Total** | **60** | **0** | **0%** |

Subtotais: parte A (tela), 19 tarefas. Defeitos atuais, 4. Parte B (E2EE), 37 tarefas (E0 a E6).

---

## 3. Tarefas

Cada tarefa mostra: onda, dependência, decisão que a trava e critério ou teste ligado. Códigos de decisão, regras e critérios estão no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).

### Parte A: proteção de tela

#### TELA-T0: prova em aparelho (descartável)

- ⬜ `PAE-01` Protótipo descartável com conteúdo-canário e painel de ordem e horário dos eventos (fora do código final)
  - Onda: TELA-T0 · Depende de: nada · Trava: D24 · Critério: roteiro da T0 montado no [plano de frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) (seção A11)
- ⬜ `PAE-02` Execução em aparelhos: iPhone (iOS atual e anterior), dois Android de fabricantes diferentes, navegador e instalado; seis cenários com 20 repetições; foto do alternador
  - Onda: TELA-T0 · Depende de: `PAE-01` · Trava: D24 · Critério: CA-TELA-10 (citar "miniatura" só com 20 de 20 em todos os cenários de alternador)
- ⬜ `PAE-03` Verificação (pendência): falsos positivos de `blur` e leitor de tela (seletor de arquivo, compartilhamento nativo, impressão, teclado virtual, gerenciador de senhas, rotor do VoiceOver)
  - Onda: TELA-T0 · Depende de: `PAE-01` · Trava: D2 · Critério: CA-TELA-02 (lista de exceções registrada)
- ⬜ `PAE-04` Verificação (pendência): em aparelho, overlays em top layer (diálogo, menu, tooltip, snackbar, SweetAlert2) ficam sob o véu com a regra CSS
  - Onda: TELA-T0 · Depende de: `PAE-01` · Trava: D24 · Critério: CA-TELA-01

#### TELA-T1: núcleo

- ⬜ `PAE-05` `ScreenPrivacyService` (`acquire`, `isShielded`, `reveal`, listeners e máquina de estados)
  - Onda: TELA-T1 · Depende de: `PAE-01` a `PAE-03` (regras confirmadas) · Trava: D2, D19, D20 · Critério: CA-TELA-02 e CA-TELA-03 (Jest, uma linha por transição, consumidores duplos, limpeza de listeners)
- ⬜ `PAE-06` Repositório de preferência `kcm_screen_privacy_v1` (`get`, `save`, `clear`, `clearAll`)
  - Onda: TELA-T1 · Depende de: nada · Trava: D20 · Critério: CA-TELA-09 (preferência inválida vira `false`; `clearAll` a inclui)
- ⬜ `PAE-07` Configuração `screenPrivacy.*` em `ui-behavior.json` com schema e specs
  - Onda: TELA-T1 · Depende de: nada · Trava: D2, D3 · Critério: RN-TELA-20 (chave geral desliga véu e marca sem código novo)
- ⬜ `PAE-08` Regras CSS do véu em `styles.scss` (`@media screen`, `[popover]`, impressão, hosts de captura) e sem adaptador nativo
  - Onda: TELA-T1 · Depende de: `PAE-04` · Trava: D8, D24 · Critério: CA-TELA-01 e CA-TELA-06 (roteiro manual, item 5)

#### TELA-T2: UI do véu

- ⬜ `PAE-09` `ScreenPrivacyShieldComponent` 4+1 com classe síncrona, botão "Mostrar conteúdo", foco e teclado bloqueado
  - Onda: TELA-T2 · Depende de: `PAE-05`, `PAE-08` · Trava: D19 · Critério: CA-TELA-03, CA-TELA-04, CA-TELA-05 (Jest: sem `whenStable`; `stopSpeaking` chamado)
- ⬜ `PAE-10` Montagem em `app.component.html` e chaves `common` nos 3 idiomas
  - Onda: TELA-T2 · Depende de: `PAE-09` · Trava: D10 · Critério: `check:i18n` e CA-TELA-10

#### TELA-T3: integração

- ⬜ `PAE-11` Página compartilhada: link bloqueado liga véu e marca só em `ready`; `release` ao sair
  - Onda: TELA-T3 · Depende de: `PAE-10` · Trava: D21, D25 · Critério: CA-TELA-07
- ⬜ `PAE-12` Preferência nas páginas de preenchimento, exportação e perfil; `ScreenPrivacyToggleComponent` 4+1
  - Onda: TELA-T3 · Depende de: `PAE-06`, `PAE-10` · Trava: D22 · Critério: CA-TELA-07 (link permitido segue a preferência) e CA-TELA-12 (telas fora da lista não mudam)
- ⬜ `PAE-13` Limpeza da preferência no logout (`handleLogoutCleanup`) e na exclusão de conta
  - Onda: TELA-T3 · Depende de: `PAE-06` · Trava: D23 · Critério: CA-TELA-09
- ⬜ `PAE-14` Diretiva "visto" não marca item velado; `data-kcm-capture` nos hosts de PNG
  - Onda: TELA-T3 · Depende de: `PAE-05`, `PAE-11` · Trava: nenhuma (RN-TELA-11 e RN-TELA-12) · Critério: CA-TELA-11 e CA-TELA-06

#### TELA-T4: marca d'água

- ⬜ `PAE-15` `ScreenWatermarkComponent` 4+1: 24 blocos fixos, `aria-hidden`, `pointer-events: none`, sem dado pessoal nem token
  - Onda: TELA-T4 · Depende de: `PAE-07`, `PAE-11` · Trava: D3 · Critério: CA-TELA-08
- ⬜ `PAE-16` Calibrar o contraste nos 4 temas e nos 2 contrastes (ponto de partida 0,07; AA no texto abaixo; oculta em alto contraste e `forced-colors`)
  - Onda: TELA-T4 · Depende de: `PAE-15` · Trava: nenhuma · Critério: CA-TELA-08 (roteiro, item 6)

#### TELA-T5: ajuda, docs e QA

- ⬜ `PAE-17` Textos `helpSecShareBody` e `shareExportBlockedScreenHint` nos 3 idiomas
  - Onda: TELA-T5 · Depende de: `PAE-11`, `PAE-15` · Trava: D10 · Critério: `check:i18n` e CA-TELA-10
- ⬜ `PAE-18` Documentos vivos (`README.md`, `ARCHITECTURE.md`, `CHANGELOG.md`) e suíte completa do escopo (`test:ci`)
  - Onda: TELA-T5 · Depende de: `PAE-17` · Trava: D24 (só se a tela for entregue) · Critério: suíte completa sem falhas
- ⬜ `PAE-19` Roteiro manual final (seção A11, itens 1 a 7)
  - Onda: TELA-T5 · Depende de: `PAE-18` · Trava: nenhuma · Critério: roteiro registrado sem falha, incluindo leitores de tela

### Defeitos atuais (podem ser corrigidos antes da feature)

- ⬜ `PAE-20` **Defeito atual:** link vencido servido pelo cache. `SharedChecklistCacheEntry` não tem `ExpiresAtUtc`
  - Onda: sem onda (antes de E1) · Depende de: nada · Trava: nenhuma · Critério: CA-19 (teste: acerto de cache depois da expiração responde `404`)
- ⬜ `PAE-21` **Defeito atual:** `PATCH` de expiração e rótulo sem invalidar o cache (`UserKinkChecklistService.cs`, ~1277-1278)
  - Onda: sem onda (antes de E1) · Depende de: nada · Trava: nenhuma · Critério: teste de `PATCH` seguido de `GET` público reflete a mudança
- ⬜ `PAE-22` **Defeito atual:** CSV sem neutralizar células iniciadas por `=`, `+`, `-` ou `@` (`frontend/src/app/core/workers/csv-export.processor.ts`, ~235-240)
  - Onda: sem onda (antes de E3) · Depende de: nada · Trava: nenhuma · Critério: CA-21 (teste Jest de célula com fórmula)
- ⬜ `PAE-23` **Defeito atual:** `returnUrl` leva o fragmento `#k=` (`frontend/src/app/shared/components/app-status-banner/app-status-banner.component.ts`, ~100-103)
  - Onda: sem onda (antes de E3) · Depende de: nada · Trava: nenhuma · Critério: CA-06 (teste: `returnUrl` nunca contém `#`)

### Parte B: link com chave (E2EE)

#### E0: decisões e documentos

- ⬜ `PAE-24` Respostas do PO às decisões D1 a D26, registradas no levantamento
  - Onda: E0 · Depende de: nada · Trava: todas as decisões · Critério: nenhuma recomendação aplicada sem confirmação do PO
- ⬜ `PAE-25` Verificação (pendência): hospedagem de produção (nginx com CSP ou Static Web Apps sem CSP) e CSP definida
  - Onda: E0 · Depende de: nada · Trava: nenhuma numerada (pendência de verificação) · Critério: hospedagem documentada; CSP definida para a rota pública
- ⬜ `PAE-26` Revisão de en-US e es-ES das propostas (matriz de estados e chaves novas)
  - Onda: E0 · Depende de: `PAE-24` · Trava: D10, D16 · Critério: textos aprovados ou marcados como pendentes

#### E1: contratos e banco (backend)

- ⬜ `PAE-27` Entidade e colunas E2EE, incluindo `E2eeCid`
  - Onda: E1 · Depende de: `PAE-24` · Trava: D5, D14 · Critério: configuração do EF (padrão e sentinela de `E2eeVersion`)
- ⬜ `PAE-28` Migration `AddShareE2eePayload` gerada, com `Up` e `Down` conferidos, sem aplicar
  - Onda: E1 · Depende de: `PAE-27` · Trava: D14, D15 · Critério: migration gerada; `dotnet ef database update` só com pedido do PO
- ⬜ `PAE-29` Validador genérico `IE2eeEnvelopeValidator` (campos exatos, `kdf` nulo, `cid`, `rev`, base64url, limite de 512 KB)
  - Onda: E1 · Depende de: `PAE-24` · Trava: D11 · Critério: BE-T01 e BE-T02 (bordas)
- ⬜ `PAE-30` DTOs dos contratos C1 a C3 e chaves `Checklist.ShareE2ee*` nos 3 `.resx`
  - Onda: E1 · Depende de: `PAE-27`, `PAE-29` · Trava: D5, D18 · Critério: BE-T08 (paridade dos `.resx`)
- ⬜ `PAE-31` Verificação (pendência): medir o JSON real da Completa (185 perguntas) e confirmar o teto de cerca de 380 KB
  - Onda: E1 · Depende de: `PAE-24` · Trava: D11 · Critério: medição registrada no levantamento

#### E2: domínio, API e cache (backend)

- ⬜ `PAE-32` C1 `POST /current/share/e2ee` (criação com `rev = 1`, um passo, reaproveitando a linha)
  - Onda: E2 · Depende de: `PAE-29`, `PAE-30` · Trava: D1, D5, D9 · Critério: teste de integração criar (CA-08, CA-16)
- ⬜ `PAE-33` C2 `PUT /current/share/e2ee` (republicação com `rev` + 1 e concorrência)
  - Onda: E2 · Depende de: `PAE-32` · Trava: D18 · Critério: CA-08 (`409` de revisão) e CA-15 (link anterior intacto em falha)
- ⬜ `PAE-34` Trava no `POST /current/share` comum (`ShareE2eeModeConflict` e `replaceEncrypted`)
  - Onda: E2 · Depende de: `PAE-32` · Trava: D1 e a regra de conversão de modo (backend, seção 2) · Critério: CA-17
- ⬜ `PAE-35` Limpeza das colunas E2EE ao regenerar, reaproveitar a linha e converter o modo
  - Onda: E2 · Depende de: `PAE-32` · Trava: D26 (RN-E2E-08) · Critério: BE-T06 (teste de limpeza nas três rotinas)
- ⬜ `PAE-36` Leitura pública com `answersJson: null`, `profile: null`, `owner: ""` e `404` uniforme quando indisponível
  - Onda: E2 · Depende de: `PAE-32` · Trava: D6 · Critério: BE-T04 e CA-09 (escopo da resposta pública e do cache)
- ⬜ `PAE-37` Cache com `ExpiresAtUtc` e campos E2EE, e invalidação em toda rota que altera o link (corrige `PAE-20` e `PAE-21` no escopo da feature)
  - Onda: E2 · Depende de: `PAE-28`, `PAE-36` · Trava: D15 · Critério: BE-T03 e CA-19
- ⬜ `PAE-38` Rollback da API: coluna `E2eePublicToken` (token separado) ou proibição de rollback enquanto houver link E2EE
  - Onda: E2 · Depende de: `PAE-28` · Trava: D14 · Critério: CA-22 (se D14 = token separado)
- ⬜ `PAE-39` Logs sem chave, envelope, token completo ou texto claro (prefixo de 8 caracteres apenas)
  - Onda: E2 · Depende de: `PAE-32` · Trava: nenhuma (RN-E2E-17) · Critério: CA-12 (teste com `KcmLogRedaction`)
- ⬜ `PAE-40` Asserção de exclusão de conta sobre a linha com cifra em `UserKinkRepositoryTests`
  - Onda: E2 · Depende de: `PAE-28` · Trava: nenhuma (`R-GOV-ACCOUNT-DELETION`) · Critério: teste verde

#### E3: núcleo frontend

- ⬜ `PAE-41` Núcleo `core/crypto/e2ee/` (AES-256-GCM, AAD `kcm-e2ee:v1|purpose|cid|rev`, IV de 12 bytes a cada cifragem)
  - Onda: E3 · Depende de: `PAE-24` · Trava: D7 (`kdf` nulo) · Critério: CA-05 (ida e volta, adulteração, vetor fixo)
- ⬜ `PAE-42` Helper de fragmento `#k=` (validação de 43 caracteres base64url) e `stripUrlFragment`
  - Onda: E3 · Depende de: `PAE-41` · Trava: D13 · Critério: teste do helper (formato válido, inválido e remoção de `#`)
- ⬜ `PAE-43` Captura de `#k=` em `frontend/src/main.ts` antes do bootstrap, `history.replaceState` e observação de `route.fragment`
  - Onda: E3 · Depende de: `PAE-42` · Trava: D13 (inclui onde a chave fica na aba, plano de frontend, B3.1) · Critério: CA-06 (chave fora de query, rota, `returnUrl`, log)
- ⬜ `PAE-44` Telemetria: inicializador que remove `#` de todo item e do tratador de erros
  - Onda: E3 · Depende de: `PAE-43` · Trava: nenhuma (RN-E2E-17) · Critério: CA-06 e teste de evento sem `#k=`
- ⬜ `PAE-45` Verificação (pendência): campos de URL que o Application Insights coleta automaticamente
  - Onda: E3 · Depende de: `PAE-44` · Trava: nenhuma · Critério: lista de campos registrada e coberta por teste

#### E4: leitura (publicar antes da escrita)

- ⬜ `PAE-46` Página compartilhada com os estados da matriz de visitante (sem chave, chave errada, versão desconhecida, sem `crypto.subtle`, `404`, `429`, `5xx`)
  - Onda: E4 · Depende de: `PAE-36` (backend publicado), `PAE-43` · Trava: D16 · Critério: CA-10
- ⬜ `PAE-47` Contrato nulo em `shared-checklist-api.service.ts` e modelos em `cloud-checklist.model.ts`; `versionType` do conteúdo decifrado
  - Onda: E4 · Depende de: `PAE-36` · Trava: nenhuma · Critério: CA-20
- ⬜ `PAE-48` Validação de conteúdo hostil antes de exibir (tamanho, campos, tipos, `parseForSchema`, perfil por enumeradores)
  - Onda: E4 · Depende de: `PAE-47` · Trava: D11 · Critério: CA-21
- ⬜ `PAE-49` Regressão do link comum e da exportação CSV (depende de `PAE-22`)
  - Onda: E4 · Depende de: `PAE-22` · Trava: nenhuma · Critério: CA-11
- ⬜ `PAE-50` Textos do visitante nos 3 idiomas (`pages/checklist/shared`), sem promessa de leitura impossível
  - Onda: E4 · Depende de: `PAE-46` · Trava: D10, D16 · Critério: `check:i18n` e CA-14

#### E5: escrita

- ⬜ `PAE-51` Serializador público (sem `origin`, `reviewStatus`, e-mail nem IDs de conta)
  - Onda: E5 · Depende de: `PAE-41` · Trava: D6 · Critério: CA-12 (teste de payload)
- ⬜ `PAE-52` Serviço de publicação no core (criar e atualizar; sai de `ExportPageComponent`)
  - Onda: E5 · Depende de: `PAE-51`, E2 e E4 publicados · Trava: D5, D18 · Critério: CA-07 (nenhuma chamada contém a chave) e CA-15
- ⬜ `PAE-53` Repositório da chave do dono sobre `StorageService` (prefixo `kcm_share_key_`, por conta e token, chave de aparelho própria)
  - Onda: E5 · Depende de: `PAE-52` · Trava: D4 · Critério: CA-18 (testes do repositório)
- ⬜ `PAE-54` Limpeza da chave: logout, exclusão de conta, troca de senha, desvínculo, "Iniciar novo", revogação e expiração de sessão
  - Onda: E5 · Depende de: `PAE-53` · Trava: D4 (troca de senha apaga a chave local) · Critério: CA-18
- ⬜ `PAE-55` Painel do dono: opção "Link com chave", avisos, copiar e compartilhar com `#k=`, estados de outro aparelho e cópia desatualizada
  - Onda: E5 · Depende de: `PAE-52`, `PAE-53` · Trava: D1, D4, D13, D17, D18 · Critério: CA-07, CA-15, CA-17

#### E6: fechamento

- ⬜ `PAE-56` Ajuda e Política com o alcance do link com chave; nome "Link com chave"
  - Onda: E6 · Depende de: `PAE-55` · Trava: D12, D16 · Critério: `check:i18n` e CA-14
- ⬜ `PAE-57` Documentos vivos: `README.md`, `ARCHITECTURE.md` (ordem de publicação: API antes do site) e `CHANGELOG.md`
  - Onda: E6 · Depende de: `PAE-56` · Trava: D12 · Critério: revisão dos documentos
- ⬜ `PAE-58` Ponta a ponta com PostgreSQL: criar, conferir ausência de texto claro no banco, cache e API; abrir com `#k=` válido e inválido
  - Onda: E6 · Depende de: `PAE-55`, E2 · Trava: D14 · Critério: CA-08, CA-09, CA-16, CA-19
- ⬜ `PAE-59` Roteiro manual do link com chave (plano de frontend, B15)
  - Onda: E6 · Depende de: `PAE-58` · Trava: nenhuma · Critério: roteiro registrado sem falha
- ⬜ `PAE-60` Fechamento: `test:coverage` e `build:prod` no escopo; mover a pasta para `done/` somente com pedido do PO
  - Onda: E6 · Depende de: `PAE-59` · Trava: autorização do PO para mover a pasta · Critério: suíte completa e build sem falhas; CA-22 (se D14 = token separado)

---

## 4. Decisões pendentes

Só código e título. Recomendações, opções e impactos estão no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).

| Código | Título |
|---|---|
| D1 | Opcional por link |
| D2 | Véu com `blur`: em quais aparelhos |
| D3 | Quando há marca d'água |
| D4 | Guardar a chave do dono |
| D5 | Fluxo de criação |
| D6 | Só o link |
| D7 | Senha |
| D8 | Adaptador nativo agora |
| D9 | Planos |
| D10 | Idiomas dos textos novos |
| D11 | Limite do envelope |
| D12 | Ajuda e Política |
| D13 | Remover `#k=` da barra |
| D14 | Rollback da API |
| D15 | Cifra de link expirado |
| D16 | Nome na interface |
| D17 | Vale a pena |
| D18 | Migrar link ao vivo |
| D19 | Véu volta sozinho ou só com toque |
| D20 | Preferência de proteção nasce ligada ou desligada |
| D21 | Link bloqueado força o véu no visitante |
| D22 | Onde fica o controle da preferência |
| D23 | Logout apaga a preferência |
| D24 | Entregar o véu se a T0 reprovar a miniatura |
| D25 | Ordem entre tela e E2EE |
| D26 | Endereço novo ao converter o link |

---

## 5. Publicação e pendências de verificação

**Ordem de publicação da parte B (E2EE):**
1. Migration, somente com pedido do PO (`PAE-28`).
2. API com E2 publicado e confirmado (`PAE-32` a `PAE-38`).
3. Site com leitura (E4).
4. Site com criação (E5), habilitado depois.

Se o site novo for publicado antes da API, a criação E2EE falha. Nunca cair para o link comum. A API antiga pode devolver texto claro pelo token (D14, `PAE-38`).

**Pendência do backend:** a API antiga, servindo o `GET` público de link E2EE, pode entregar o checklist em texto claro. Confirmar o comportamento antes da publicação (`PAE-38`).

---

## 6. Paralelismo

**Pode andar em paralelo:**
- `TELA-T0` com `E0` e `E1` (aparelho e backend não se bloqueiam).
- `TELA-T1` com `E1` e `E2` (núcleo de tela não depende de backend).
- `E3` com `TELA-T1` e `TELA-T2` (núcleo E2EE não toca a página compartilhada).
- Defeitos `PAE-20` a `PAE-23` em qualquer momento antes da onda que dependem.

**Não pode andar ao mesmo tempo:**
- `TELA-T3` e `E4`: ambas mudam `shared-checklist-page`. Escolher uma ordem (D25) e fechar uma antes de começar a outra.
- `TELA-T4` e `E4`: mesma página.
- `E5` antes de `E4` no ar.

---

## 7. Critério de pronto

- [ ] Parte A: `CA-TELA-01` a `CA-TELA-12` atendidos, com roteiro de aparelho registrado.
- [ ] Parte B: `CA-05` a `CA-22` atendidos, conforme aplicáveis (`CA-22` só se D14 = token separado).
- [ ] Nenhuma requisição, log ou telemetria registra o fragmento `#k=`.
- [ ] Nenhum texto promete bloqueio de captura. Nenhum texto cita miniatura sem aprovação da T0.
- [ ] Nenhum texto usa "Zero-Knowledge" nem afirma que o servidor não lê o conteúdo.
- [ ] Textos nos 3 idiomas, com `check:i18n` sem erros.
- [ ] Suítes backend e frontend sem falhas.
- [ ] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`).

---

## 8. Histórico e notas

- **25/12/2026, versão 0.1:** documentação inicial criada a partir dos requisitos 3, 4 e D9 do [projeto anterior](../done/ProtecaoCompartilhamentoExportacao/). Nenhum código alterado. Tinha 41 tarefas e as numerações PAE-01 a PAE-45 e D1 a D12.
- **25/12/2026, versão 0.2:** a numeração anterior (PAE-01 a PAE-45) foi substituída. Motivo: nada havia sido implementado, então não havia tarefa concluída a preservar. Os itens de documentação da versão 0.1 (PAE-01 a PAE-04) saem do painel.
- **25/12/2026, versão 0.2:** o escopo passou a ter duas partes: proteção de tela (só frontend) e link com chave (E2EE, backend e frontend). A numeração nova começa em `PAE-01` e não tem lacunas. A tela tem 19 tarefas; os defeitos atuais, 4; o E2EE, 37.
- **25/12/2026, versão 0.2:** as decisões passaram a D1 a D26. Os critérios antigos CA-01 a CA-04 deixam de existir. Os critérios atuais são CA-TELA-01 a CA-TELA-12 (tela) e CA-05 a CA-22 (E2EE), com regras RN-TELA-01 a RN-TELA-20 e RN-E2E-01 a RN-E2E-18.
- **25/12/2026, versão 0.2:** defeitos que já existem hoje ficaram como tarefas marcadas "defeito atual" (`PAE-20` a `PAE-23`), que podem ser corrigidas antes da feature.
- **Notas de implementação:** a proteção de tela não tem backend e não tem migration. O backend do E2EE tem migration e exige publicação da API antes do site.
- **Reuso previsto:** `core/crypto/e2ee/` (`KCM-E2EE-1`), validador genérico de envelope e o serviço de tela. Nascem desacoplados para outras features; esse reuso não entra nesta entrega.
