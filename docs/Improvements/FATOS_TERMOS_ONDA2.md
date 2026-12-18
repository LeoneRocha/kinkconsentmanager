# Onda 2 (B2 Termos de Uso): fatos conferidos no código (18/12/2026)

Levantamento do `arquiteto`, somente leitura. V = confere com o código, F = falso ou impreciso, I = só cláusula (sem mecanismo no código). Não contradiz [FATOS_PRIVACIDADE_ONDA1.md](FATOS_PRIVACIDADE_ONDA1.md).

Arquivos: `frontend/src/assets/i18n/pages/info/terms/{pt-BR,en-US,es-ES}.json`.

## Decisões do PO

Ver a seção "Decisões do PO (onda 2)" no fim deste arquivo.

## 1. Restrições estruturais

- Mesmas **47 chaves** nas 3 culturas, todas em `ui`. A lista é fixa em `terms-content.component.ts:41-122` (8 seções), e o resumo e o contato são cards fixos. Chave nova exige alterar TS e HTML.
- O spec `terms-content.component.spec.ts:72-87` exige **10 cards** (resumo + 8 seções + contato). Não criar nem remover seção.
- Os títulos têm numeração no texto ("1. …" a "9. …"). Manter a ordem.
- O mesmo componente serve `/terms`, o leitor dos Termos no cadastro e `/terms/accept`.
- Leitura em voz alta (`speechForSection`) junta título, corpo e itens com ". ". As frases devem fazer sentido lidas em voz alta, sem ponto duplo e evitando siglas e parênteses. Cada texto também vira `title` (tooltip).
- Nenhum spec lê o JSON real dos Termos: mudar o texto não quebra teste.
- Versão continua **1.0.0** (decisão 1). Não criar `V1_1_0` nem acrescentar obrigação nova ao usuário.
- Marca sempre "Kink Consent Manager". Não escrever o e-mail de suporte (o componente mostra).

## 2. Chaves e status

| Chave | Texto atual (resumo) | Status e observação |
|---|---|---|
| `seeTermsCta`, `termsPageTitle`, `termsPageSubtitle`, `termsSummaryTitle` | Rótulos e subtítulo | V. `termsPageTitle` também é `aria-label` em `/terms/accept` |
| `termsSummaryBody` | Só adultos 18+, ferramenta de comunicação, não substitui aconselhamento, "você é dono do conteúdo", uso legal e respeitoso | V. 18+ é só declaração |
| `termsSecEligibilityTitle` | "1. Aceitação dos termos e elegibilidade (18+)" | V |
| `termsSecEligibilityBody` | "Ao acessar ou utilizar o **KinkConsentManager**…" | **F (D7)**: usar "Kink Consent Manager" |
| `termsSecEligibilityItemAcceptance` | Usar implica aceitar Termos e Privacidade | I. Sem conta, o uso local não exige aceite; o aceite explícito só ocorre no cadastro e em `/terms/accept`. Não afirmar que o sistema bloqueia o uso local |
| `termsSecEligibilityItemAge` | Só 18+ (ou idade maior pela "jurisdição") | V como regra. **Não há verificação técnica de idade** (só checkbox). Não escrever "verificamos". "Jurisdição" → "lei do seu país" |
| `termsSecEligibilityItemCapacity` | Você declara idade mínima e capacidade legal | V (declaração ao aceitar) |
| `termsSecServiceTitle`, `termsSecServiceBody` | Natureza do serviço | V |
| `termsSecServiceItemPurpose` | Ajuda "adultos consensuais" a organizar, registrar, exportar e compartilhar | V. "Adultos consensuais" soa estranho; "protocolos pessoais" → "combinados" |
| `termsSecServiceItemNotAdvice` | Não é aconselhamento; "não constituem contrato com validade jurídica" | V (cláusula). Simplificar sem mudar o alcance. Levar ao advogado |
| `termsSecServiceItemConsent` | Consentimento contínuo e revogável | V (princípio do produto) |
| `termsSecAccountTitle`, `termsSecAccountBody` | Conta é opcional | V |
| `termsSecAccountItemOptional` | Sem conta dá para preencher e exportar; nuvem e links exigem cadastro | V. "Nuvem" → "salvo na sua conta". O link exige conta, checklist salvo on-line e completo |
| `termsSecAccountItemSecurity` | Senha segura, e-mail válido, responde pela conta | V parcial. **Contas Google/Microsoft não têm e-mail nem senha guardados** (`ExternalAuthenticationService.cs:224-232`). Restringir a "se criou a conta com e-mail e senha" (diminui obrigação: permitido) |
| `termsSecAccountItemNickname` | Recomenda apelido distinto | V (recomendação) |
| `termsSecConductTitle`, `termsSecConductBody` | Condutas proibidas | V |
| `termsSecConductItemMinors` | Proibido uso por menores e conteúdo de abuso de menores | V (regra). Sem controle técnico nem moderação. Em en-US/es-ES, escrever frases completas que não dependam do corpo ("Do not…") |
| `termsSecConductItemPrivacy` | Não compartilhar dados íntimos de outra pessoa sem consentimento | V (regra). Sem detecção |
| `termsSecConductItemAbuse` | Não invadir, burlar limites, extrair dados, prejudicar o serviço | V (há limite de tentativas). "Rate limits" só aparece em en-US |
| `termsSecConductItemIllegal` | Não usar para atos ilegais ou não consensuais | I (cláusula) |
| `termsSecContentTitle`, `termsSecContentBody` | Seus dados pertencem a você | V |
| `termsSecContentItemOwnership` | "total titularidade"; processamos só para fornecer o serviço | V (sem venda, anúncio nem treino de IA). "Titularidade" → "é seu" |
| `termsSecContentItemSharing` | Link somente leitura; vale "até que você o **revogue** ou troque" | **F de rótulo**: usar "Excluir link" e "Gerar novo link" (este apaga o anterior; plano grátis: 1 link ativo). Também expira se a pessoa escolheu validade (1, 7, 30, 60, 90 dias ou data); o padrão é sem expiração. Quem tem o link vê o checklist e, se a pessoa marcou, parte do perfil; o e-mail nunca aparece |
| `termsSecContentItemIp` | Código, design e marca do **KinkConsentManager** são protegidos | **F (D7)**: usar "Kink Consent Manager". A cláusula fica |
| `termsSecAvailabilityTitle`, `termsSecAvailabilityBody` | Disponibilidade | V |
| `termsSecAvailabilityItemAsIs` | "como está" e "conforme disponível"; sem garantia de funcionar sempre | V. Trocar por "o serviço pode ter falhas ou ficar fora do ar" |
| `termsSecAvailabilityItemUserTermination` | Você pode parar, limpar dados locais, "apagar seu checklist on-line" ou "**solicitar** a exclusão da conta" | **F (como D1)**: a própria pessoa apaga a conta em Perfil > Segurança da conta > "Apagar conta" > "Apagar definitivamente". Não há botão "apagar checklist on-line": a API apaga a cópia on-line quando a pessoa limpa o checklist. Dizer só o que existe. Não prometer que "tudo" é apagado: o registro do aceite fica (remeter à Privacidade) |
| `termsSecAvailabilityItemEnforcement` | Reservamo-nos o direito de suspender ou encerrar contas por violação | I. **Não existe suspensão, moderação nem denúncia no código.** É direito declarado, não funcionalidade. Não escrever "suspendemos automaticamente" nem "equipe de moderação" |
| `termsSecLiabilityTitle`, `termsSecLiabilityBody` | "Na extensão máxima permitida pela legislação aplicável" | V. → "até onde a lei permite" |
| `termsSecLiabilityItemWarranties` | Sem garantias expressas ou implícitas | I (cláusula). Simplificar sem mudar o alcance. Levar ao advogado |
| `termsSecLiabilityItemResponsibility` | Responsável único por interações; sem responsabilidade por danos indiretos | I (cláusula). O CDC pode limitar cláusulas de exoneração; não citar artigo. Levar ao advogado |
| `termsSecChangesTitle` | "8. Alterações destes termos e lei aplicável" | V. O título promete "lei aplicável", mas o corpo não nomeia lei nem foro |
| `termsSecChangesBody` | Podemos atualizar; avisaremos com antecedência as mudanças relevantes; uso contínuo = concordância; leis aplicáveis de dados e consumidor | **F parcial**: não há mecanismo de aviso (nem e-mail, nem banner). Só existe `/terms/accept` quando a versão muda no código. Não inventar lei nem foro |
| `termsSecContactTitle`, `termsSecContactBody`, `termsSecContactEmailCta` | Contato por e-mail para dúvidas, suporte, violações e uso por menores | V. O e-mail é mostrado pelo componente |

## 3. Mecânica do aceite (conferida)

- Versão atual: `TermsOfUse:CurrentVersion = "1.0.0"` (`appsettings.json:144-147`); enum `V1_0_0`.
- Gravado em `UserKinkAcceptedTerm` (um por usuário): tipo, versão, `AcceptedAtUtc`, `AcceptedIp` (até 64 caracteres), `Source` (`EmailRegistration` ou `ExternalLoginPrompt`), `LoginSnapshot` (login em texto claro).
- Cadastro por e-mail: grava no cadastro, se a pessoa marcar o checkbox (`AuthenticationService.cs:142-157`).
- Google/Microsoft: a conta nasce sem aceite. O guard manda para `/terms/accept` na primeira rota protegida (`terms-acceptance.guard.ts:11-27`).
- "Agora não" leva à landing; sem aceite, não há acesso ao checklist, ao perfil nem aos recursos da conta.
- **Hoje, apagar a conta apaga também o registro do aceite** (`UserKinkRepository.cs:251`). Pela decisão 6, isso vai mudar (feature futura), e a Privacidade e os Termos só são publicados depois dela.
- **Comportamento sensível (não é texto):** em `/terms/accept`, rolar até o fim **marca o checkbox sozinho** (`terms-acceptance-page.component.ts:93-109`). Isso pode enfraquecer o consentimento "inequívoco" (LGPD art. 5º, XII). Levar ao especialista e ao advogado.
- **Textos de aceite fora de `info/terms`** (`pages/auth`):
  - Cadastro, `authRegisterTermsCheckboxLabel`: "Li e concordo com os Termos de Uso e Política da plataforma." (só os Termos têm aceite gravado; a Privacidade não tem).
  - `/terms/accept`, `termsAcceptanceCheckboxLabel`: "Li e aceito os Termos de Uso da plataforma e do site."
  - Também: `termsAcceptanceDialogSubtitle`, `termsAcceptanceBlockedNotice`, `authValidationTermsRequired`, `termsReadLinkLabel`.
  - Nenhuma tela de aceite avisa que data, IP e login são guardados como prova.

## 4. Planos

- `PlanTier` Free (padrão) e Paid existem, sem cobrança. Os Termos atuais não citam planos.
- 1 link ativo para todos (o limite pago é "stub"); editar rótulo e validade do link está bloqueado para todos hoje; itens personalizados do perfil: 3 por seção no grátis, 20 no pago.
- **Não citar planos nem limites nos Termos** (seria condição nova; decisão 1).

## 5. Jargão a trocar

| Atual | Sugestão (pt-BR) |
|---|---|
| "como está", "conforme disponível" | "o serviço pode ter falhas ou ficar fora do ar" |
| titularidade | "é seu" |
| jurisdição | "lei do seu país" |
| capacidade legal | "poder decidir por conta própria perante a lei" (ou manter e explicar) |
| isenção de garantias | "não garantimos que…" |
| extensão máxima permitida pela legislação aplicável | "até onde a lei permite" |
| danos indiretos, incidentais | "prejuízos que não vêm diretamente do uso" (levar ao advogado) |
| "sem prejuízo" | "sem tirar os direitos que a lei do seu país já dá a você" |
| revogue ou troque | "exclua o link ou gere um novo" |
| nuvem | "salvo na sua conta" |
| vigência | "passa a valer" |
| reportar violações | "avisar sobre uso indevido" |
| doxxing (en-US) | "exposing someone's personal details" |
| adultos consensuais | "adultos que estão de acordo" |
| protocolos pessoais | "combinados" |

en-US e es-ES: "revoke or regenerate"/"revoques o renueves" → "Delete link"/"Generate new link", "Eliminar enlace"/"Generar nuevo enlace"; "cloud sync"/"sincronización en la nube" → "saved to your account"/"guardado en tu cuenta"; "as is"/"tal cual" → efeito prático; "titularidad", "jurisdicción" → palavras comuns.

## Decisões do PO (onda 2, 18/12/2026)

1. **Mudanças nos Termos:** "Se mudarmos algo importante, avisaremos aqui no site e pediremos que você aceite de novo." A tela `/terms/accept` já é acionada quando a versão muda. Não prometer e-mail.
2. **Lei aplicável:** citar só a LGPD, sem foro (pt-BR). en-US/es-ES: LGPD como base, sem afirmar conformidade com RGPD. Manter "sem tirar os direitos que a lei do seu país já dá a você". O foro fica para o advogado.
3. **Textos de aceite entram nesta onda** (`pages/auth`: `authRegisterTermsCheckboxLabel`, `termsAcceptanceCheckboxLabel`, `termsAcceptanceDialogSubtitle`, `termsAcceptanceBlockedNotice`, `authValidationTermsRequired`, `termsReadLinkLabel`): a caixa do cadastro passa a dizer só "Termos de Uso"; a Privacidade fica como link para ler. Não acrescentar aviso sobre IP e login nessas telas.
4. **Data de "Última atualização" nos Termos (e na Privacidade):** sim, só a data, sem citar versão. Chave nova `termsLastUpdated` (data 18/12/2026), com ajuste no `terms-content` (HTML/TS) e no spec; não é um card novo, então os 10 cards continuam.
5. **Planos:** não citar planos nem limites (decisão 1 do plano).
6. **Suspensão:** manter como direito reservado, em linguagem simples, sem prometer processo nem moderação.
7. **Registro do aceite após apagar a conta:** nos Termos, só remeter à Política de Privacidade.
