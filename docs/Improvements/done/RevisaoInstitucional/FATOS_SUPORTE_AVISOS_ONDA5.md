# Onda 5 (B8 Suporte + B11 avisos nas telas): fatos conferidos no código (18/12/2026)

Levantamento do `arquiteto`, somente leitura. V = confere, F = falso ou impreciso, I = não confirmado. Só chaves explicativas (avisos, dicas, modais); rótulos de campo e botão ficam fora.

**Os textos de aceite de `pages/auth` foram para a onda 2 (Termos)** por decisão do PO de 18/12/2026.

## 1. Correções de fato obrigatórias

| Chave | Problema |
|---|---|
| `profile.accountSecurityHint` (pt-BR e es-ES) | Diz "solicite a exclusão"; a própria pessoa apaga a conta na hora (D1). "(LGPD)" sem explicação |
| `export.shareExpiresNoneWarning` (3 culturas) | "revogá-lo/revoke/revoques" → igual ao botão "Excluir link"/"Delete link"/"Eliminar enlace" |
| `profile.account.delete.removeSessionsItem` (3 culturas) | "refresh tokens" → "seus logins ativos em todos os aparelhos" |
| `support.supportFeedbackSubtitle` | Cita o Notion, mas não o Tally (formulário de terceiros). es-ES: "la triaje" (erro de gênero) |
| `common.privacyNotice` (onda 6) | "protegidos com criptografia" (ver D9) |

## 2. Fatos

- **Nome no link (corrigido em 19/12/2026):** o link sempre mostra o nome de exibição ou, sem perfil, o apelido de login, mesmo sem incluir o perfil (`UserKinkChecklistService.cs:1115`).
- **Link com perfil:** leva só nome de exibição, tolerância à dor, tipos de relacionamento, locais e interesses (`SharedProfileSnapshot.cs`). Não leva papéis, experiência, respostas padrão do perfil, e-mail, login nem plano. Cópia fixa até desmarcar e marcar de novo "Adicionar informações do perfil ao checklist" na tela Exportar, ou gerar novo link.
- **Excluir link:** a linha é apagada de verdade (`UserKinkChecklistShareRepository.cs:153`). "Gerar novo link" apaga o anterior (plano grátis: 1 link ativo).
- **Exportar:** tudo é gerado no aparelho. O perfil pode ir no PDF/impressão (segunda página), no Excel (segunda aba) e no CSV (bloco separado); vai também na imagem (corrigido em 19/12/2026: `export-page.component.html:389`); não vai no JSON.
- **Apagar conta:** imediato, feito pela pessoa; pede senha atual, digitar DELETE e marcar a confirmação; contas Google/Microsoft reconfirmam com o provedor e têm 5 minutos para concluir. Hoje apaga tudo, inclusive o aceite dos Termos; pela decisão 6, o aceite ficará guardado (feature futura).
- **Trocar senha:** o backend encerra todos os logins de renovação; todos os aparelhos são desconectados, inclusive o atual (corrigido em 19/12/2026).
- **Desvincular Google/Microsoft:** mantém o login atual e encerra os outros; se for o único acesso, apaga a conta.
- **Contas Google/Microsoft:** sem e-mail guardado, sem senha, sem recuperação de senha. "Código anônimo" é impreciso: é um código que identifica a conta no provedor.
- **E-mail no cadastro:** não é guardado de forma legível, só uma marca para conferência; passa pelo serviço de e-mail no momento do envio.
- **Itens personalizados do perfil:** 3 no grátis, 20 no pago, 100 caracteres cada ("por seção" não confirmado).
- **Suporte:** formulários Tally ("Sugestão de melhoria", "Reportar erro") embutidos em `/support/feedback`, liberados por uma "Senha de convite" compartilhada que fica no pacote do site (serve para reduzir spam, não é segredo forte). As respostas vão do Tally para o Notion; o Kink Consent Manager não guarda cópia. Nada da conta, do perfil ou do checklist é enviado automaticamente; o contato é opcional. O desbloqueio vale até fechar a aba. Rótulos: "Sugestões e reportes", "Liberar acesso", "Bloquear novamente", "Abrir formulário em nova aba". O e-mail de suporte é o canal de privacidade (mostrado pelo sistema).
- **Dashboard:** `authBenefitCustomChecklist` e `authBenefitCustomContracts` aparecem com o selo "Em breve". "Com segurança", "seguro" e "proteção de dados" são promessas vagas.

## 3. Textos em inglês na versão es-ES (defeito de tradução)

- `pages/export/es-ES.json`, linhas 67 a 79 (exceto 77 e 78): `shareExpires30/60/90`, `shareExpiresCustom`, `shareExpiresNone`, `shareExpiresField`, `shareLabelField`, `shareMetadataSection`, `shareSaveMetadata`, `shareSaveMetadataSuccess`, `shareSaveMetadataError`.
- `pages/profile/es-ES.json`, linhas 3 a 35 (inclui `title`, `subtitle`, `saveButton`, `emptyStateHint` etc.) e linhas 36 a 88 (blocos inteiros `painTolerance`, `experienceLevels`, `relationshipTypes`, `locations`, `interestCategories`).

## 4. Specs

Nenhum spec lê estes JSON reais (todos usam textos inline). Mudar o texto não quebra teste; mudar chave reprova no `check:i18n`.

## 5. Jargão a trocar

"plano free", "JSON", "rascunho JSON", "schema", "sincronizar o status completo", "exports", "background", "renderizando", "empacotando", "e-mail aberto", "código protegido contra vazamentos", "login social", "provedor externo", "código anônimo", "nuvem", "credenciais", "pop-ups", "prints", "dado identificável", "triagem", "com segurança/seguro/proteção de dados".

## 6. Perguntas pendentes ao PO

1. Textos de exclusão de conta ("todos os seus dados"): manter até a feature que preserva o aceite chegar à produção?
2. Avisar que o nome de exibição aparece no link quando o perfil é incluído?
3. es-ES: traduzir os arquivos inteiros (export e profile) ou só os avisos?
4. Citar "30 minutos" (senha temporária) e "24 horas" (link de ativação)?
5. `authRegisterSuccess` ("Cadastro concluído! Agora faça login"): ainda é usado, já que o cadastro exige ativação?
6. Trocar senha: "os outros aparelhos serão desconectados" é aceitável?
7. Suporte: dizer que a senha de convite não é segredo forte e que o formulário é do Tally, com destino no Notion?
8. "Iniciar novo" com conta: também substitui a cópia salva on-line? (não confirmado)

## 7. Decisões do PO e respostas do código (19/12/2026)

1. Exclusão de conta: o texto de `pages/profile` já diz que o registro do aceite fica guardado. Falta só trocar "refresh tokens" por "seus logins ativos em todos os aparelhos".
2. Avisar que o nome de exibição aparece no link quando o perfil é incluído: **sim**.
3. es-ES: **traduzir tudo** o que está em inglês em `pages/export` e `pages/profile`, inclusive rótulos e botões.
4. Citar 30 minutos (senha temporária) e 24 horas (link de ativação): **sim**. Valores de `appsettings.json`; se mudarem, o texto muda junto.
5. `authRegisterSuccess` ainda é usado quando a API não pede ativação por e-mail. O texto fica.
6. Trocar senha: **sim**, dizendo que será preciso entrar de novo em todos os aparelhos, inclusive no atual (corrigido após a revisão).
7. Suporte: **dizer** que o formulário é do Tally e que as respostas vão para o Notion; pedir para não enviar dados íntimos. Sobre a senha de convite, dizer só que ela ajuda a evitar spam.
8. "Iniciar novo" com conta: no limite do plano, a cópia on-line **também é substituída** (`ChecklistPlanLimitService.cs:56`). Hoje todo plano tem limite 1, então sempre substitui, e o link ativo também é apagado. Incluir no aviso (`pages/checklist/start` e `pages/dashboard`).
