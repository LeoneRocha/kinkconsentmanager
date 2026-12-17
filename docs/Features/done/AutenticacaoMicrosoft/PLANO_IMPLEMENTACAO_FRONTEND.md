# Plano de Implementação Frontend — Autenticação Externa (Microsoft)

**Projeto:** KinkConsentManager  
**Documento:** Plano Frontend (Angular 22 / Signals / OnPush / i18n)  
**Versão:** 1.0  
**Data:** 7 de Dezembro de 2026  
**Status:** ✅ Implementado e validado com `tsc`, `check:i18n`, `jest` e `build:prod`  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 1. Diretrizes

1. **Botão neutro oficial da Microsoft:** ícone SVG de 4 quadrados (`#F25022`, `#7FBA00`, `#00A4EF`, `#FFB900`) criado via `document.createElementNS` (zero `innerHTML`), fundo claro `#FFFFFF` (ou `#2F2F2F` no tema escuro), borda `#8C8C8C` e texto `"Continuar com Microsoft"` via `i18n`.
2. **Mesmo mecanismo de sessão do Google:** ao clicar, redireciona para `${apiBaseUrl}/api/v1/auth/external/microsoft/challenge`; no retorno, `SigninPageComponent` consome `#ext_code` via `POST /api/v1/auth/external/exchange` exatamente como no fluxo redirect do Google.
3. **Aviso de privacidade limpo:** mencionar **Google e Microsoft** em `pt-BR`, `en-US` e `es-ES` sem qualquer menção à Apple.
4. **Rotas `/privacidade` e `/termos`:** aliases diretos em `app.routes.ts` apontando para `PRIVACY_PAGE_ROUTES` e `TERMS_PAGE_ROUTES`.
5. **Governança Angular 22 (`PROJECT_GUIDELINES.md`):** standalone, `OnPush`, Signals, zero strings hardcoded fora de `assets/i18n/`, zero `innerHTML`.

---

## 2. Arquivos Criados e Alterados no Frontend

| Arquivo | Ação | Descrição |
| :--- | :--- | :--- |
| `src/environments/environment.ts` e `environment.prod.ts` | Alterado | Adiciona `externalIdentity.microsoft: { enabled: false }` em `AppExternalIdentityConfig`. |
| `scripts/external-identity-config-updater.js` | Alterado | Lê `KCM_MICROSOFT_ENABLED` e atualiza `externalIdentity.microsoft.enabled` no build de produção. |
| `src/app/core/external-identity/microsoft/microsoft-identity.client.ts` | Criado | Client Microsoft (`MICROSOFT_IDENTITY_ENABLED`, botão neutro 4 quadrados, redirecionamento para `/api/v1/auth/external/microsoft/challenge`). |
| `src/app/core/external-identity/microsoft/microsoft-identity.client.spec.ts` | Criado | Testes unitários Jest para habilitação, tema claro/escuro, SVG e redirect. |
| `src/app/core/external-identity/provide-external-identity.ts` e `index.ts` | Alterado | Exporta `MicrosoftIdentityClient` e adiciona `withMicrosoft()`. |
| `src/app/app.config.ts` | Alterado | Registra `provideExternalIdentity(withGoogle(), withMicrosoft())`. |
| `src/app/features/dashboard/components/auth-external-section/auth-external-section.component.html` | Alterado | Exibe o menu de modo (`Mesma aba`/`Popup`) apenas para Google. |
| `src/app/features/dashboard/components/auth-external-section/auth-external-section.component.scss` | Alterado | Layout flexível (`flex-wrap`) exibindo Google e Microsoft lado a lado quando ambos estiverem ativos. |
| `src/app/features/dashboard/components/auth-external-section/auth-external-section.component.spec.ts` | Alterado | Cobre renderização simultânea de Google + Microsoft. |
| `src/app/features/profile/components/linked-accounts-panel/linked-accounts-panel.component.ts` | Alterado | Permite desvincular conta Microsoft existente mantendo botão de vínculo inline exclusivo para GIS (`Google`). |
| `src/app/app.routes.ts` e `src/app/core/routes/app-routes.config.spec.ts` | Alterado | Adiciona rotas `/privacidade` e `/termos` apontando para os componentes de Política de Privacidade e Termos de Uso. |
| `src/assets/i18n/pages/auth/{pt-BR,en-US,es-ES}.json` | Alterado | Atualiza `authExternalPrivacyNotice` (Google e Microsoft, sem Apple) e adiciona `authExternalContinueWithMicrosoft`. |
| `frontend/Dockerfile`, `.github/workflows/*.yml` | Alterado | Propaga `KCM_MICROSOFT_ENABLED` no build Docker e GitHub Actions. |
