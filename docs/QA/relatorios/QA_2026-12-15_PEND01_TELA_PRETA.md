# Relatório de QA: PEND-01 tela preta no carregamento (15/12/2026)

**Status geral:** APROVADO depois do reteste do cenário 6 (chunk). A primeira rodada do cenário 6 ficou 🟨 e foi corrigida pelo `chunk-navigation-error.handler.ts`.

**Escopo:** PEND-01 em `docs/Features/ChecklistDinamicoPreparacao/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`. Validados os itens F1 a F6 e F9 e as correções P0/P1 do especialista. Itens F7, F8, F10 e F11 e a validação em celular real seguem pendentes.

**Roteiro usado:** roteiro de QA definido pelo orquestrador para o PEND-01 (cenários 1 a 8 abaixo). Não há roteiro versionado em `docs/QA/roteiros/` para este escopo.

## Ambiente

- Docker local.
- Frontend com Nginx em `http://localhost:8082`.
- API em `http://localhost:8081`.
- A API usou o banco configurado no `appsettings.Development.json` local, que é o banco de produção. A connection string não é registrada aqui.
- Nenhuma migração foi aplicada.
- Navegador de teste: Edge headless controlado por CDP. A CSP foi contornada somente no navegador de teste, sem alterar configuração do projeto.

## Cenários

### 1. Visitante anônimo

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Abrir a landing sem sessão | Tela exibida sem tela preta, em tempo curto | Tela em ~440 ms; 0 chamadas à API e 0 `/auth/refresh`; console limpo; loader aparece e some | ✅ APROVADO |

### 2. API fora do ar

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Abrir a landing com a API parada | Landing exibida | Landing em 460 ms | ✅ APROVADO |
| Recarregar com a dica de sessão gravada e a API parada | Sem tela preta | Tela em 229 ms, sem tela preta | ✅ APROVADO |
| Acessar `/profile` com a API parada | Redirecionamento para `/signin` | Redirecionado para `/signin` em ~1,5 s | ✅ APROVADO |

### 3. API lenta (15 s)

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Abrir a landing com a API respondendo em 15 s | Landing exibida sem esperar a API | Landing em 477 ms | ✅ APROVADO |
| Acessar `/profile` com a API lenta | Redirecionamento para `/signin` no timeout | Redirecionado para `/signin` em ~8,8 s, no timeout de 8 s | ✅ APROVADO |

### 4. i18n

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Bloquear um arquivo de tradução | Chave crua não aparece no resto da tela | Não apareceu chave crua no resto da tela | ✅ APROVADO |
| Atrasar todos os recursos em 7 s | App abre sem esperar a tradução completa | App abriu em ~4,3 s; tradução completa chegou em ~5,5 s | ✅ APROVADO |

### 5. Fontes

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Observar as requisições de fontes | Nenhuma ao Google Fonts | 0 requisições ao Google | ✅ APROVADO |
| Carregar Nunito, Fraunces e Font Awesome | Arquivos `woff2` do próprio host, com 200 | `woff2` de Nunito, Fraunces e Font Awesome carregados do próprio host com 200 | ✅ APROVADO |
| Conferir `document.fonts` e o estilo aplicado | Fontes em `loaded` e aplicadas | Todas `loaded`; `getComputedStyle` confirma as fontes | ✅ APROVADO |

### 6. Chunk

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Primeira rodada: falha de chunk na navegação | Recarrega e abre a rota pedida | Recarregava, mas caía em `/` | 🟨 PARCIAL |
| Reteste: navegação direta para `/download` | Abre `/download` após 1 reload | Abre `/download` depois de 1 reload | ✅ APROVADO |
| Reteste: navegação por clique para `/download` | Abre `/download` após 1 reload | Abre `/download` depois de 1 reload | ✅ APROVADO |
| Reteste: chunk falhando sempre | No máximo 1 reload, sem loop, landing usável | No máximo 1 reload, sem loop; landing usável | ✅ APROVADO |
| Reteste: log de erro de chunk | 1 log por carregamento, sem duplicar | 1 log por carregamento, sem duplicar | ✅ APROVADO |

### 7. Login e logout

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Fazer login | Dica de sessão gravada | Dica de sessão gravada | ✅ APROVADO |
| Recarregar a página logada | Sessão restaurada via refresh | Sessão restaurada no reload via refresh | ✅ APROVADO |
| Fazer logout | Dica de sessão removida | Dica de sessão removida | ✅ APROVADO |

### 8. Roteiro mínimo do checklist

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Alterar uma resposta, salvar, recarregar e reverter | Distribuição na API reflete a alteração e depois a reversão | Conferido pela distribuição na API | ✅ APROVADO |
| Exportar JSON | JSON v3 com 51 entradas | JSON v3 com 51 entradas | ✅ APROVADO |
| Importar anonimamente o `examplejson` | 51/51 respondidas | 51/51 | ✅ APROVADO |

## Cobertura por teste unitário e de integração

Não exercitados ao vivo, porque a migração não foi aplicada no banco:

- Redirecionamento para `/terms/accept`.
- Login do `user.kink`.

Ambos estão cobertos por testes automatizados.

## Ressalvas

1. **Variáveis de ambiente:** sem as variáveis de ambiente, a API do Docker não sobe (sem connection string; login retorna 500 por `KCM1 DEK`). O QA exportou os segredos do arquivo local somente no shell, sem imprimir. Isso precisa de documentação para os próximos QAs.
2. **Banco de teste:** a API usou o banco de produção configurado no `appsettings.Development.json` local. Recomenda-se apontar os próximos QAs para um banco de desenvolvimento.
3. **Log da API:** 2 `SSL handshake` e 3 `OperationCanceledException` no pooler remoto. Sem relação com a PEND-01.
4. **Visual das fontes:** muda em relação a antes, porque o fallback era usado em produção.
5. **Pendentes:** F7 (cache), F8 (preflight max-age), F10 (bundle), F11 (prerender) e teste em celular real.

## Dados gerados

- 1 resposta do checklist do admin foi alterada e revertida. A `version` subiu algumas vezes.
- Nenhum usuário nem link de compartilhamento foi criado.

## Limpeza

- `docker compose down` executado.
- Portas 4200, 8081, 8082, 9222 e 19333 livres.
- Credenciais temporárias apagadas.
