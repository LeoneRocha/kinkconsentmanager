# Etapa 08 — QA End-to-End, Responsividade Mobile/PWA e Documentação Final

**Onda:** `EC-W8` · **Itens:** `EC-53` a `EC-58`  
**Dependências:** Etapas 01 a 07 concluídas

---

## 1. Objetivo e Escopo

Executar a validação integral do monorepo (Backend .NET 10 + Frontend Angular 22 + containers/subida local), verificar funcionalmente todos os cenários de negócio (Admin `/manager`, usuário `Free = 1`, usuário `Paid = 3`, limite de 100 caracteres, cores de escala, clonagem vs. criação do zero, responsividade Android/iPhone/PWA), atualizar os documentos globais do repositório e finalizar a entrega seguindo `docs/CHECK.txt`.

---

## 2. Roteiro de Verificação Obrigatório

### 2.1 Backend (em `backend/`)
```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```
- Garantir 100% dos testes aprovados em `Core.Tests` e `API.Tests`, incluindo `DependencyInjectionGraphTests`, `ChecklistSchemaParityTests`, `UserKinkRepositoryTests` (LGPD cascade) e testes de autorização `AdminOnly`.

### 2.2 Frontend (em `frontend/`)
```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run test:coverage
npm.cmd run build:prod
```
- Garantir 100% de paridade i18n em `pt-BR`, `en-US` e `es-ES` e build de produção limpo.

### 2.3 Cenários Funcionais End-to-End (Checklist de QA)
1. **Visitante Anônimo:**
   - Tentar acessar `/manager` e `/checklist/editor` diretamente pela URL → redirecionado para `/signin`.
   - Confirmar que preenchimento padrão local (`/checklist`) segue funcionando normalmente sem regressão.
2. **Usuário Logado `Free`:**
   - Acessar `/checklist/editor` → visualizar modelos oficiais (`BaseTemplate` publicado e `PracticeTemplate` publicados, ex.: Shibari).
   - Clonar um modelo → confirmar que perguntas herdadas mantiveram `legacyId`; remover 1 pergunta e adicionar 1 nova → confirmar `legacyId` minificado gerado e `origin = 1`.
   - Tentar digitar 101 caracteres na pergunta ou opção → bloqueio imediato no frontend (`environment.checklistEditor`) e rejeição `400` se enviado manualmente ao backend via API.
   - Alterar cor de 1 escala → confirmar atualização de `contrastColor` e botão "Restaurar padrão".
   - Tentar criar um 2º checklist → bloqueado pelo backend (FluentValidation `Free = 1`) e pela UI com mensagem amigável.
   - Enviar sugestão para virar modelo (`UserSuggested`).
3. **Usuário Logado `Paid`:**
   - Criar até 3 checklists personalizados (`UserCustom`) → permitido; tentar criar o 4º → bloqueado pelo FluentValidation (`Paid = 3`).
4. **Usuário `Admin` (`/manager`):**
   - Acessar `/manager` → visualizar modelos oficiais e aba de sugestões pendentes.
   - Aprovar a sugestão do usuário como `PracticeTemplate` (ex.: `ShibariRopePlay`) → verificar que aparece publicada na biblioteca para outros usuários logados.
   - Testar rejeição de sugestão com justificativa.
5. **Exclusão de Conta (`R-GOV-ACCOUNT-DELETION`):**
   - Excluir conta de usuário que tinha `UserCustom` e uma sugestão já aprovada → `UserCustom` apagado e modelo aprovado mantido no catálogo público sem vínculo com o usuário excluído.

### 2.4 Validação Mobile (Android, iPhone e Modo Aplicativo/PWA)
Testar em emulação DevTools / dispositivos reais nas resoluções:
- `320x568` (iPhone SE 1ª geração)
- `360x800` (Android compacto/padrão)
- `390x844` (iPhone 13/14/15)
- `430x932` (iPhone Pro Max / Android grande)
- `768x1024` (iPad / Tablet)
- Verificar: zero barra de rolagem horizontal, bottom sheet da toolbox funcional, `safe-area-inset-bottom`, drag-and-drop com alça dedicada sem travar scroll, e botões `↑`/`↓` operáveis com uma mão.

### 2.5 Atualização da Documentação Global
Atualizar apenas após todas as validações passarem:
- `docs/ARCHITECTURE.md` (nova tabela `ChecklistTemplates`, rotas `/manager` e `/checklist/editor`, `ApiCatalogAdapter`, `DatabaseChecklistCatalogProvider`).
- `docs/README.md` (funcionalidades entregues de Editor e Admin Manager).
- `docs/README-TECNICO.md` (novas configurações `ChecklistEditor` no BE e FE).
- `docs/CHANGELOG.md` (registro da entrega).
- `docs/Features/EditorChecklist/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` (100% concluído).

### 2.6 Encerramento (`docs/CHECK.txt`)
- Encerrar processos/portas abertas de testes locais.
- Conferir `git status` e `git diff` (sem segredos, sem alterações em `appsettings.Development.json`, sem `git commit`/`git push`).

---

## 3. Prompt Pronto para Delegação (Auxiliar / QA / Revisor)

> Execute a **Etapa 08** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_08_QA_VALIDACAO_E_DOCUMENTACAO_FINAL.md` e `docs/CHECK.txt`. Rode a suíte completa de build e testes do Backend e Frontend, valide os cenários funcionais E2E (Admin `/manager`, cotas `Free=1`/`Paid=3`, limite de 100 chars, cores, clonagem/do zero e exclusão LGPD) e responsividade mobile (320px–430px + PWA). Atualize a documentação global (`ARCHITECTURE.md`, `README.md`, `README-TECNICO.md`, `CHANGELOG.md`) e finalize `EC-53` a `EC-58` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
