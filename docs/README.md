# KinkConsentManager — Regras de negócio

Índice funcional do produto: o que a pessoa faz, o que o sistema garante e onde estão as especificações. Stack, pacotes, portas, testes e containers ficam em [README-TECNICO.md](./README-TECNICO.md). Camadas e contratos ficam em [ARCHITECTURE.md](./ARCHITECTURE.md#11-funcionalidades-de-negócio).

O **KinkConsentManager** é um checklist de limites e consentimento. A pessoa responde no navegador, guarda o progresso e exporta um arquivo. Conta e nuvem são opt-in: sem login, nenhuma resposta sai do aparelho.

---

## Regras que o produto cumpre

1. **O checklist existe sem conta.** Painel, escolha de modo, preenchimento, prévia e exportação funcionam só no navegador.
2. **A resposta fica com quem preencheu.** No aparelho ela é cifrada. Arquivo exportado (JSON, PNG, PDF, XLSX, CSV ou impressão) só existe se a pessoa pedir.
3. **Trocar idioma ou tema não apaga respostas.** O schema guarda identificadores estáveis; o texto visível vem do idioma escolhido.
4. **Preencher exige um modo escolhido.** Sem confirmar o modo em `/checklist`, `/checklist/fill` não abre.
5. **Uma conta tem um checklist.** A cópia on-line é uma linha por usuário, comprimida e cifrada. Salvar de novo substitui essa cópia.
6. **Conta nova nasce inativa.** O cadastro só entra em sessão depois da ativação pelo e-mail. Dá para pedir o reenvio do link.
7. **Senha esquecida vira senha temporária.** O e-mail entrega uma senha de uso curto; a troca acontece em seguida na tela de redefinição.
8. **Link compartilhado é só leitura.** Quem tem o token vê o checklist publicado, sem editar. Publicar e revogar são da conta dona. O link expira.
9. **A escala é a mesma para todo item de escala.** Seis níveis: não se aplica, limite rígido, limite flexível, curiosidade, gosta e favorito.

---

## O que a pessoa percorre

| Onde | Para quê |
| ---- | -------- |
| `/dashboard` | Ver as ferramentas e o progresso já salvo |
| `/checklist` | Escolher um dos quatro modos ou importar um JSON |
| `/checklist/fill` | Responder: Rápido, Guiado, Clássico ou Visão Completa |
| `/checklist/export` | Escolher o visual, exportar e fazer backup ou restore |
| `/checklist/shared/:token` | Ler um checklist que outra pessoa publicou |
| `/signin`, `/sign_up` | Entrar ou criar conta |
| `/auth/activate` | Ativar a conta ou pedir outro e-mail |
| `/auth/forgot-password`, `/auth/reset-password` | Pedir senha temporária e trocá-la |
| `/help`, `/privacy` | Ajuda e política de privacidade |

### Conteúdo do checklist

Oito grupos, na ordem do schema:

| Grupo | O que a pessoa declara |
| ----- | ---------------------- |
| Segurança, Saúde e Aftercare | Safeword, cuidados depois da cena, alergias e gatilhos |
| Afeto, Preliminares e Geral | Afeto, ritmo, provocação e intimidade |
| Bondage e Contenção | Imobilização e restrição de movimento |
| Impact Play | Impacto consensual |
| Sensação e Dor Consensual | Temperatura, pressão e estímulo |
| Dominação, Submissão e Poder (D/s) | Troca de poder e papéis |
| Vestimenta, Fetiche e Brinquedos | Visual, roleplay e acessórios |
| Práticas de Borda e Alto Risco (RACK) | Risco elevado, com consentimento informado |

Quatro modos de resposta, sobre o mesmo conteúdo:

- **Rápido** — uma questão por vez, atalhos de 1 a 6.
- **Guiado** — passos com revisão no fim.
- **Clássico** — folha compacta.
- **Visão Completa** — tudo na mesma página.

### Idioma e apresentação

Nove idiomas: português (Brasil), inglês (EUA), espanhol (Espanha), chinês simplificado, japonês, alemão, francês, russo e italiano. O primeiro acesso segue o idioma do navegador. Há três temas (Sóbrio, Claro Vermelho, Escuro Vermelho), com palpite inicial pelo tema do sistema, e leitura em voz, legendas, contraste, tamanho de texto e menos animação.

---

## Conta e nuvem

| Ação da pessoa | Efeito |
| -------------- | ------ |
| Cadastrar | Conta criada, ainda sem sessão, à espera do e-mail |
| Ativar | Conta passa a poder entrar |
| Entrar | Sessão com renovação; sair encerra essa sessão |
| Salvar checklist | A cópia da conta é criada ou substituída |
| Apagar checklist on-line | Some a cópia da conta; o rascunho local não depende disso |
| Publicar | Gera um link somente leitura, com prazo |
| Revogar | O link deixa de abrir |

O e-mail de ativação e o de senha temporária são o canal oficial dessas duas regras. Detalhe funcional em [Documento funcional de autenticação e sync](./Backend/DOCUMENTO_FUNCIONAL_AUTENTICACAO_E_SYNC.md).

---

## Especificações funcionais

| Tema | Documento |
| ---- | --------- |
| Visão do produto e o que ainda não existe | [Blueprint.md](./Blueprint.md) |
| Funcionalidades na arquitetura | [ARCHITECTURE.md — seção 11](./ARCHITECTURE.md#11-funcionalidades-de-negócio) |
| Checklist V1 | [Levantamento funcional](./Features/Feito/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Salvamento on-line (uma cópia por conta) | [Levantamento](./Features/Feito/SalvamentoOnline/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Ativação e senha por e-mail | [Levantamento](./Features/AtivacaoContaERecuperacaoSenha/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Auth, sync e share | [Documento funcional](./Backend/DOCUMENTO_FUNCIONAL_AUTENTICACAO_E_SYNC.md) · [Catálogo da feature](./Features/BACKEND_AUTENTICACAO_E_RESPOSTAS.md) |
| Checklist personalizável (ainda não é regra vigente) | [Especificação futura](./Features/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md) |
| Melhorias de experiência já incorporadas | [CHANGELOG_MELHORIAS.md](./CHANGELOG_MELHORIAS.md) |

Planos de implementação, pacotes, cobertura, CI e operação estão no [README técnico](./README-TECNICO.md).
