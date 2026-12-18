# Levantamento Funcional e Técnico — Proteção no Compartilhamento do Checklist (Exportação, Impressão, Seleção e Captura de Tela)

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Documento:** documentação inicial (discovery) das novas funcionalidades de proteção pedidas pelo usuário em 18/12/2026  
**Data:** 18/12/2026 · **Versão do Documento:** 0.1 (inicial)  
**Status:** Rascunho para discussão — nenhuma implementação feita; nomes marcados como *proposta* ainda não existem no código  
**Base relacionada:** [`LinksCompartilhamento`](../done/LinksCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [`CompartilhamentoChecklist`](../done/CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [`PerfilNoShareExport`](../done/PerfilNoShareExport/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [`ProtecaoDadosPerfilChecklistLogin`](../done/ProtecaoDadosPerfilChecklistLogin/LEVANTAMENTO_FUNCIONAL_TECNICO.md)

> **Escopo desta análise:** leitura do código (sem alterações) em `backend/` e `frontend/` no commit `2cbabec` (`main`, 17/12/2026 22:57, horário de Brasília). Nenhum arquivo de código foi modificado para produzir este documento.

---

## Sumário

1. [Visão Geral e Rastreabilidade com o Pedido](#1-visão-geral-e-rastreabilidade-com-o-pedido)
2. [Estado Atual no Repositório](#2-estado-atual-no-repositório)
3. [Requisito 1 — Controle de Exportação pelo Parceiro](#3-requisito-1--controle-de-exportação-pelo-parceiro)
4. [Requisito 2 — Bloqueio de Impressão e Seleção de Texto](#4-requisito-2--bloqueio-de-impressão-e-seleção-de-texto)
5. [Requisito 3 — Bloqueio de Captura de Tela (Print) no Celular](#5-requisito-3--bloqueio-de-captura-de-tela-print-no-celular)
6. [Requisito 4 (Melhoria Futura) — Criptografia Ponta a Ponta](#6-requisito-4-melhoria-futura--criptografia-ponta-a-ponta)
7. [Internacionalização (`pt-BR`, `en-US`, `es-ES`)](#7-internacionalização-pt-br-en-us-es-es)
8. [Decisões em Aberto](#8-decisões-em-aberto)
9. [Fora de Escopo](#9-fora-de-escopo)
10. [Próximos Passos Sugeridos](#10-próximos-passos-sugeridos)

---

## 1. Visão Geral e Rastreabilidade com o Pedido

O usuário registrou quatro ideias de proteção e compartilhamento para o Kink Consent Manager:

| # | Pedido do usuário (resumo) | Tratamento neste documento |
|---|---|---|
| 1 | Ao ativar o compartilhamento, o dono escolhe se permite que outro parceiro exporte; se não permitir, ocultar as opções e bloquear | Seção 3 — opção por link, ocultação na UI **e** bloqueio efetivo no fluxo |
| 2 | Bloquear impressão e seleção de texto na área dos dados do checklist | Seção 4 — camada de dissuasão/UX no navegador, com limites explicados |
| 3 | Não permitir tirar print (captura de tela) pelo celular | Seção 5 — requisito registrado + análise técnica honesta das limitações da web |
| 4 | Melhoria futura: criptografia ponta a ponta, com o backend enviando os dados criptografados e uma chave temporária para o frontend | Seção 6 — proposta registrada como fase futura, com notas sobre o modelo de ameaça |

**Princípio geral:** tudo o que é exibido no navegador do parceiro pode, em tese, ser copiado por quem está vendo (foto da tela com outro aparelho, DevTools, extensões). As proteções dos requisitos 1 a 3 **reduzem a facilidade de cópia e deixam clara a vontade do dono**, mas não garantem sigilo absoluto. Isso deve ser comunicado na interface sem prometer "impossível copiar".

---

## 2. Estado Atual no Repositório

### 2.1. Backend

| Peça | Situação atual |
| :--- | :--- |
| Tabela de links | `UserKinkChecklistShares` (entidade `UserKinkChecklistShare`), com `ShareToken` (GUID v4), `Label`, `ExpiresAtUtc`, `LastAccessedAtUtc`, `IncludeProfile`, `PayloadId`, `ProfileSnapshotProtected` |
| Ativar/obter/regenerar link | `POST /api/v1/checklists/current/share` (`ChecklistsController.GenerateShare`, corpo `GenerateChecklistShareRequestDto`: `Regenerate`, `ExpiresPreset`, `ExpiresAtUtc`, `IncludeProfile`) |
| Metadados do link | `PATCH /api/v1/checklists/current/share` (`UpdateShareMetadata`, `UpdateChecklistShareMetadataRequestDto`: `Label`, `ExpiresPreset`, `ExpiresAtUtc`; plano pago) |
| Revogar link | `DELETE /api/v1/checklists/current/share` (`RevokeShare`) |
| Leitura pública | `GET /api/v1/shared-checklists/{token}` (`SharedChecklistsController.GetByToken`, anônimo, rate limit `SharedPublic`), retorna `SharedChecklistPublicDto` (`SchemaVersion`, `Language`, `AnswersJson`, `CompletedAtUtc`, `UpdatedAt`, `Owner`, `Profile`, `ExpiresAtUtc`) |
| Cache público | `ISharedChecklistCacheService` / `SharedChecklistCacheService`, invalidado em `UserKinkChecklistService` e `AccountService` quando o link muda |
| Criptografia em repouso | Envelopes `KCM1:` (`KcmCryptoConventions`) — o backend decifra os dados antes de responder ao frontend |

**Precedente útil:** `IncludeProfile` já é uma escolha do dono por link, enviada no `POST .../current/share` e exposta em `ChecklistShareDto.IncludeProfile`. A nova opção de exportação pode seguir o mesmo padrão.

### 2.2. Frontend

| Peça | Situação atual |
| :--- | :--- |
| Página pública | Rota `/checklist/shared/:token` (`checklist.routes.ts`, `APP_ROUTE_SEGMENTS.checklistShared`) → `SharedChecklistPageComponent` |
| Dados públicos | `SharedChecklistApiService.getSharedChecklist(token)` chama `api/v1/shared-checklists/{token}` |
| Exportação na página compartilhada | `SharedChecklistPageComponent` usa `ExportActionsToolbarComponent`, `PngExportService`, `PdfExportService`, `CsvExportService`, `XlsxExportService` e `ChecklistFlattenService`; a etapa de exportação tem o `data-testid="shared-export-step-toggle"` |
| Ações da toolbar | `ExportActionsToolbarComponent` expõe `exportPng`, `exportPdf`, `printChecklist`, `exportCsv`, `exportXlsx` (rótulos `pngLabel`, `pdfLabel`, `printLabel`, `csvLabel`, `xlsxLabel`) |
| Impressão | `SharedChecklistPageComponent.onPrint()` chama `window.print()`; o `@media print` de `shared-checklist-page.component.scss` **prepara** a página para imprimir (esconde cabeçalho/etapas e mostra `__offscreen-host` / `__capture-surface`) |
| Painel do dono | `ExportSharePanelComponent` (página `/checklist/export`), com a opção `share-include-profile-toggle` (`IncludeProfile`) |
| Indexação | A página compartilhada aplica `noindex, nofollow` na meta `robots` enquanto está aberta |
| Criptografia no cliente | `CryptoService` (Web Crypto, AES-GCM 256, chaves não extraíveis em IndexedDB) protege o rascunho local/sessão; não participa hoje do link compartilhado |
| Idiomas | `SUPPORTED_LANGUAGES = ['pt-BR', 'en-US', 'es-ES']`; traduções da página em `frontend/src/assets/i18n/pages/checklist/shared/{pt-BR,en-US,es-ES}.json` e da exportação em `frontend/src/assets/i18n/pages/export/` |

**Observação importante:** hoje **todas as exportações (PNG, PDF, CSV, Excel) e a impressão são geradas no próprio navegador**, a partir dos dados que `GET /api/v1/shared-checklists/{token}` já devolveu. Não existe endpoint de exportação no servidor para o link público.

---

## 3. Requisito 1 — Controle de Exportação pelo Parceiro

### 3.1. Comportamento desejado

- Ao ativar (ou regenerar) o compartilhamento, o dono escolhe se **permite que o parceiro exporte** o checklist.
- Quando **não permitido**:
  - **ocultar** as opções de exportação na página compartilhada (etapa de exportação, `ExportActionsToolbarComponent` e botões PNG/PDF/CSV/Excel; ver decisão sobre o botão Imprimir na seção 8);
  - **bloquear efetivamente** a exportação no fluxo, sem depender apenas de esconder botão.
- Quando permitido (ou em links antigos, conforme decisão), o comportamento atual permanece.

### 3.2. Proposta técnica inicial (nomes são *proposta*)

**Modelo de dados**

- Nova coluna booleana em `UserKinkChecklistShares`, por exemplo `AllowPartnerExport` (*proposta*), `NOT NULL DEFAULT true` para preservar o comportamento atual dos links existentes — mesma forma de `IncludeProfile` (`HasDefaultValue(false)` na configuração atual; aqui o padrão sugerido é `true`).

**Contratos**

- `GenerateChecklistShareRequestDto`: novo campo opcional `bool? AllowPartnerExport` (*proposta*), seguindo a semântica de `IncludeProfile` (null/omitido = manter o valor atual ou aplicar o padrão).
- `ChecklistShareDto`: devolver `AllowPartnerExport` para o painel do dono refletir o estado.
- `SharedChecklistPublicDto`: devolver `AllowPartnerExport` para a página pública decidir o que mostrar.
- Alteração posterior sem regenerar o link: avaliar usar o `PATCH /api/v1/checklists/current/share` (hoje só `Label`/`ExpiresPreset`/`ExpiresAtUtc` e restrito ao plano pago) ou permitir a troca no próprio `POST` — ver seção 8.

**Cache**

- Se o valor for alterado em um link já ativo, invalidar o cache público do token com `ISharedChecklistCacheService.InvalidateAsync`, como já é feito nas alterações de link em `UserKinkChecklistService`.

**Frontend**

- `ExportSharePanelComponent`: nova opção (checkbox/toggle) ao lado de `share-include-profile-toggle`, por exemplo "Permitir que o parceiro exporte o checklist".
- `SharedChecklistPageComponent`: quando `allowPartnerExport === false`, não renderizar a etapa de exportação nem a toolbar, e os métodos de exportação/impressão devem retornar sem gerar arquivo (guarda no código, além do `@if` do template).

### 3.3. Limite honesto do bloqueio na API

Como as exportações são **geradas no navegador** a partir do `AnswersJson` já entregue ao parceiro, **não há hoje uma chamada de exportação no servidor para recusar**. Um parceiro com conhecimento técnico ainda consegue ler os dados pela aba de rede/DevTools ou salvar a página. Portanto:

- **Bloqueio real possível hoje:** não entregar ao navegador recursos que só servem para exportar não é viável, pois os mesmos dados são necessários para exibir o checklist.
- **O que o bloqueio garante:** remover os caminhos fáceis e oficiais (botões, atalhos de impressão) e registrar a escolha do dono.
- **Reforços possíveis (futuro):** marca d'água discreta com o nome público do dono/data na visualização; entrega dos dados em formato menos conveniente para cópia automática; e a criptografia ponta a ponta da seção 6, que **não impede cópia** depois que o navegador legítimo decifra, mas reduz exposição em trânsito/intermediários conforme o modelo escolhido.

**Critério de aceite sugerido:** com `AllowPartnerExport = false`, nenhum botão/etapa de exportação aparece na página compartilhada, chamadas programáticas aos métodos de exportação não geram arquivo, e a resposta pública informa a restrição; com `true` ou ausente, comportamento idêntico ao atual.

---

## 4. Requisito 2 — Bloqueio de Impressão e Seleção de Texto

### 4.1. Comportamento desejado

Quando a proteção estiver ativa, na **área dos dados do checklist** da página compartilhada:

- impedir **impressão**;
- impedir **seleção/cópia** de texto.

### 4.2. Técnicas possíveis (dissuasão no navegador)

| Objetivo | Técnica | Observação |
|---|---|---|
| Impressão | `@media print` que esconde a área de dados e mostra um aviso ("Este checklist não pode ser impresso") | Hoje o `@media print` da página compartilhada faz o oposto: prepara a impressão |
| Impressão | Interceptar `Ctrl+P` / `Cmd+P` (`keydown`) e não chamar `window.print()` em `onPrint()` | Atalhos podem ser ignorados pelo navegador ou impressos pelo menu do navegador |
| Impressão | Ouvir `beforeprint` para trocar o conteúdo exibido | Nem todos os navegadores móveis disparam de forma confiável |
| Seleção | `user-select: none` (com prefixos `-webkit-`) na área de dados | Já usado pontualmente em componentes como `checklist-stepper` e `full-view-container` |
| Seleção | Bloquear `contextmenu`, `copy`, `cut` e `selectstart` na área de dados | No celular, o menu de toque longo ainda pode variar por navegador |
| Cópia | `-webkit-touch-callout: none` no iOS para reduzir o menu de toque longo | Específico do WebKit |

### 4.3. Limites

- Em navegador web, isso é **camada de dissuasão/UX**, **não bloqueio absoluto**: DevTools, "Salvar página", leitor de tela, extensões e impressão via menu do sistema podem contornar.
- **Acessibilidade:** bloquear seleção pode atrapalhar leitores de tela, zoom de texto e tradução do navegador. Aplicar só na área de dados e avaliar impacto.
- Não aplicar `user-select: none` em campos que o parceiro precise usar (se houver).

### 4.4. Relação com o requisito 1

Ver decisão em aberto: a proteção de impressão/seleção pode (a) seguir a mesma opção `AllowPartnerExport`, (b) ser uma opção separada do dono ou (c) valer sempre na página compartilhada.

---

## 5. Requisito 3 — Bloqueio de Captura de Tela (Print) no Celular

### 5.1. Requisito registrado

O usuário deseja impedir que o parceiro tire print/captura de tela do checklist pelo celular.

### 5.2. Análise técnica honesta

- **Navegador web móvel (incluindo PWA):** não existe API web que permita a um site impedir a captura de tela feita pelo sistema operacional (botões físicos, gestos, gravador de tela). O site também não é avisado de forma confiável quando uma captura acontece.
- **App nativo Android:** é possível marcar a janela com `FLAG_SECURE`, que bloqueia capturas e gravação de tela e oculta o conteúdo na tela de apps recentes.
- **App nativo iOS:** não há equivalente direto ao `FLAG_SECURE`. É possível **detectar** captura depois que ocorre (`UIApplication.userDidTakeScreenshotNotification`) e detectar gravação/espelhamento (`UIScreen.isCaptured`), reagindo por exemplo ocultando o conteúdo — mas a captura em si não é impedida de forma garantida. Técnicas baseadas em camadas protegidas de campos de senha são não oficiais e frágeis.
- **Qualquer plataforma:** fotografar a tela com outro aparelho continua possível.

### 5.3. Caminhos futuros e mitigações

1. **App nativo ou wrapper** (por exemplo, Capacitor) com `FLAG_SECURE` no Android e detecção/ocultação no iOS — decisão de produto maior, fora desta entrega.
2. **Marca d'água discreta** na visualização compartilhada (ex.: nome público do dono, data/hora, identificador curto do link) para desencorajar redistribuição.
3. **Comunicação clara** ao dono: a proteção dificulta a cópia, mas não a impede.

---

## 6. Requisito 4 (Melhoria Futura) — Criptografia Ponta a Ponta

### 6.1. Proposta do usuário

Deixar para uma melhoria futura: **criptografia ponta a ponta**, em que o backend envia os dados criptografados e uma **chave temporária** para o frontend.

### 6.2. Situação atual relevante

- Em repouso, os dados já são protegidos por envelopes `KCM1:` (`KcmCryptoConventions`), e o backend decifra antes de responder.
- Em trânsito, o tráfego usa HTTPS.
- `GET /api/v1/shared-checklists/{token}` devolve `AnswersJson` decifrado para quem tiver o link.
- O `CryptoService` do frontend já usa AES-GCM 256 via Web Crypto, mas apenas para o armazenamento local/sessão.

### 6.3. Nota sobre o modelo de ameaça (trade-off)

| Modelo | Como funciona | O que protege | Limite |
|---|---|---|---|
| **Payload + chave temporária no mesmo canal/API** | A mesma resposta (ou a mesma API) entrega os dados cifrados e a chave para decifrá-los | Ofuscação contra leitura casual na aba de rede, caches ou logs de intermediários que guardem só o corpo | **Não é ponta a ponta de verdade:** quem consegue ler a resposta (o próprio servidor, um proxy que inspeciona TLS, DevTools, extensão) obtém payload e chave juntos |
| **E2E com chave no fragmento `#` da URL** | O dono gera a chave no navegador; o link compartilhado leva a chave depois do `#` (ex.: `/checklist/shared/<token>#k=<chave>`); o fragmento **não é enviado ao servidor** em requisições HTTP | O servidor e o banco nunca veem a chave; dados ficam cifrados em repouso e em trânsito sem o servidor conseguir ler | O link inteiro (com `#`) vira o segredo: quem receber o link completo consegue ler; perder o link = perder acesso; exige cifrar no cliente e repensar pré-visualização do dono, regeneração e snapshot do perfil |
| **Chave derivada no cliente** | Parceiro e dono combinam uma senha/segredo fora do site; a chave é derivada (ex.: PBKDF2/Argon2) no navegador | Servidor nunca vê a chave | Exige combinar o segredo por outro canal; pior experiência para o parceiro |

**Pontos para a decisão futura:**

- Definir contra **quem** se quer proteger: curiosos, intermediários, operadores do servidor, ou o próprio parceiro redistribuindo.
- E2E **não impede** que o parceiro copie o conteúdo depois de visualizá-lo (requisitos 1 a 3 continuam sendo dissuasão).
- Compatibilidade com links já existentes, cache público (`SharedChecklistCacheService`), snapshot do perfil (`ProfileSnapshotProtected`) e os três idiomas.
- Impacto em SEO é nulo para a página compartilhada, que já usa `noindex, nofollow`.

---

## 7. Internacionalização (`pt-BR`, `en-US`, `es-ES`)

- Todo texto novo (opção do dono no painel de compartilhamento, dica explicando limites, aviso ao parceiro quando a exportação estiver bloqueada, aviso de impressão bloqueada) precisa existir nos **três idiomas** do KCM: `pt-BR`, `en-US` e `es-ES`.
- Arquivos prováveis: `frontend/src/assets/i18n/pages/export/{pt-BR,en-US,es-ES}.json` (painel do dono) e `frontend/src/assets/i18n/pages/checklist/shared/{pt-BR,en-US,es-ES}.json` (página compartilhada).
- Mensagens de validação/erro do backend devem seguir o padrão de `MessageKey` já usado (ex.: `ChecklistMessageKeys`).
- Não criar textos em outros idiomas.

---

## 8. Decisões em Aberto

| # | Decisão | Opções / observação |
|---|---|---|
| D1 | Links de compartilhamento **antigos** | Manter exportação permitida (padrão `true`) ou aplicar a nova regra também a eles |
| D2 | Valor **padrão** da nova opção em links novos | Permitido (comportamento atual) ou bloqueado (mais protetivo) |
| D3 | **Escopo da restrição** | Só para o parceiro na página compartilhada, ou também afetar exportação/impressão do próprio dono em `/checklist/export` |
| D4 | Impressão e seleção (requisito 2) | Seguem a opção de exportação, têm opção própria, ou valem sempre na página compartilhada |
| D5 | Botão **Imprimir** da toolbar | Tratado como exportação (some quando bloqueado) ou sempre sujeito ao requisito 2 |
| D6 | Alterar a opção **depois** de ativar o link | Permitir via `PATCH` (hoje pago e só metadados), via `POST` sem regenerar, ou só regenerando o link |
| D7 | **Planos** | Opção disponível para todos ou só plano pago |
| D8 | Texto para o parceiro quando bloqueado | Mostrar aviso discreto ("O dono não permitiu exportar") ou simplesmente ocultar |
| D9 | Marca d'água | Incluir agora como mitigação ou deixar para depois |
| D10 | Captura de tela no celular | Aceitar que a web não bloqueia e registrar app nativo/wrapper como ideia futura |
| D11 | Criptografia ponta a ponta | Escolher o modelo de ameaça (seção 6.3) antes de qualquer desenho técnico |
| D12 | Idiomas | Confirmar textos nos três idiomas `pt-BR`, `en-US`, `es-ES` |

---

## 9. Fora de Escopo

- Implementação de código, migrations ou alterações de contrato (este documento é apenas levantamento inicial).
- Desenvolvimento de aplicativo nativo ou wrapper mobile.
- Mudanças na criptografia em repouso atual (`KCM1:`).

---

## 10. Próximos Passos Sugeridos

1. Usuário responde às decisões em aberto (seção 8), principalmente D1 a D6.
2. Criar `PLANO_IMPLEMENTACAO_BACKEND.md` e `PLANO_IMPLEMENTACAO_FRONTEND.md` nesta pasta com contratos finais e migrations.
3. Criar `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` com as ondas de implementação e QA (incluindo testes nos três idiomas e em mobile Android/iPhone).
4. Registrar a criptografia ponta a ponta como item de roadmap futuro separado.
