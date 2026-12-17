# Melhoria futura: validar aceite dos termos também no backend

**Status:** ⬜ não iniciado
**Origem:** achado do especialista em 15/12/2026, durante a PEND-01 (`docs/Features/ChecklistDinamicoPreparacao/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`).
**Pendência relacionada:** PEND-09.

## Contexto

Hoje só o frontend impede que um usuário logado, sem aceite dos termos, use as rotas privadas. A checagem está no `terms-acceptance.guard.ts`, somado a um `effect` de reação ao aceite que está sendo criado.

O backend não faz essa verificação. O `TermsConsentHelper` apenas mapeia e registra o aceite; ele não bloqueia chamadas às rotas privadas de quem ainda não aceitou.

## Decisão atual (15/12/2026)

O usuário decidiu manter a checagem só no front por enquanto. Este documento registra a melhoria futura e não autoriza implementação.

## Risco

Um cliente que chame a API diretamente, ou um bug no front, permite usar a API sem o aceite dos termos. Isso afeta a LGPD e a validade do consentimento registrado.

## Proposta

- Criar um filtro ou uma policy de autorização no backend (por exemplo `RequireTermsAcceptance`) aplicado aos endpoints privados: checklist, perfil, exportação e compartilhamento.
- Quando o aceite estiver pendente, a API responde 403 com um código de erro localizado em `.resx` nos três idiomas (`pt-BR`, `en-US`, `es-ES`).
- O front trata esse código e redireciona o usuário para a tela de aceite.
- Ficam fora do filtro: endpoints de aceite, login, refresh e logout.

## Impactos

- **Contratos da API:** novo código de erro 403 nos endpoints privados, documentado em `docs/ARCHITECTURE.md`.
- **Testes de integração:** cenários com usuário logado sem aceite (bloqueio com 403) e com aceite (acesso liberado), além da lista de endpoints isentos.
- **i18n/resx:** mensagens do backend em `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`, com paridade nos três idiomas.
- **Fluxo do front:** tratamento do código 403 no interceptor ou no guard, com redirecionamento para o aceite e sem loop de navegação.

## Próximos passos

1. O `arquiteto` mapeia os endpoints privados e entrega o plano.
2. O usuário aprova o plano.
3. Só então o `implementador` executa a mudança, com testes e validação oficial.

## Status

⬜ não iniciado. Fora do escopo atual, por decisão do usuário.
