# Onda 8 — Sessão e armazenamento no navegador

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Nenhuma (independente; parte de cookie `HttpOnly` exige coordenação com `AuthController`)  
**Migration:** Nenhuma  
**Status:** ⬜ Opcional / Aplicação futura (não implementar por enquanto)  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

> [!CAUTION]
> **REGRA PARA AGENTE DE IA — CONFIRMAÇÃO EXPLÍCITA OBRIGATÓRIA:**
> Esta onda é **OPCIONAL / APLICAÇÃO FUTURA** e **NÃO deve ser implementada por enquanto**.
> Antes de alterar `AuthService`, `AuthController` (cookie `HttpOnly`), `CryptoService` / IndexedDB ou metas da página pública referentes à Onda 8, o agente de IA **DEVE parar e solicitar confirmação explícita do usuário** de que deseja prosseguir com esta implementação.

---

## 1. Objetivo

Reduzir a exposição de tokens de sessão e chaves de rascunho em `localStorage`/`sessionStorage` no navegador (risco de XSS) e proteger o token na URL da página pública. (Risco R-15.)

---

## 2. Escopo Frontend e Backend

### 2.1 Sessão de autenticação (`AuthService` / `AuthController`)
- **Achado atual:** `AuthService` persiste `accessToken` e `refreshToken` em `localStorage` (`AUTH_SESSION_STORAGE_KEY = 'kcm_auth_session_v1'`).
- **Decisão:**
  - **Opção preferida:** `refreshToken` em cookie `HttpOnly; Secure; SameSite=Strict` emitido/renovado/limpo por `AuthController` (`login`, `refresh`, `logout`), e `accessToken` apenas em memória;
  - **Opção mínima:** `sessionStorage` + expiração curta e logout limpando tudo.

### 2.2 Rascunho de visitante (`CryptoService` / `ChecklistLocalAutosaveService`)
- `CryptoService.generateKey()` passa a gerar chave **não extraível** (`extractable: false`) armazenada em IndexedDB.
- **Migração transparente:** se existir a chave antiga em `sessionStorage` (`kcm_session_crypto_key_v1`), decifrar o rascunho com ela, recifrar com a chave nova não extraível e apagar a antiga.

### 2.3 Página pública (`SharedChecklistPageComponent`)
- `Meta` service aplica `noindex, nofollow` e `referrer = no-referrer` ao entrar e remove ao sair.
- Sem recursos de terceiros.
- `history.replaceState` para remover o token da barra de endereço após carregar (avaliar impacto no recarregamento; opcional futuro: token no fragmento `#`).

### 2.4 Limpeza no logout e exclusão de conta
- Limpar `sessionStorage`, rascunhos e caches (`checklist-state.service`, `checklist-session.service`).

---

## 3. Testes (Jest)

- Sessão não vaza para `localStorage`;
- Migração da chave antiga de rascunho para IndexedDB não extraível;
- Metas `noindex` / `no-referrer` aplicadas ao entrar e removidas ao sair.

---

## 4. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O8-01 | [ ] | Decidir: refresh token em cookie `HttpOnly` (backend) ou `sessionStorage` + expiração curta | FE §6 | ⬜ | |
| O8-02 | [ ] | Implementar a opção escolhida em `AuthService` / `AuthController` | FE §6 | ⬜ | |
| O8-03 | [ ] | Chave do rascunho de visitante não extraível em IndexedDB + migração da chave antiga | FE §6 | ⬜ | |
| O8-04 | [ ] | Página pública com `noindex`, `no-referrer` e `history.replaceState` | FE §6 | ⬜ | |
| O8-05 | [ ] | Limpar caches e storage no logout e na exclusão de conta | FE §6 | ⬜ | |
| O8-06 | [ ] | Testes Jest | FE §6 | ⬜ | |
