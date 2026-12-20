# Plano: revisão dos textos institucionais em linguagem simples

**Status:** 🟩 aprovado pelo PO em 17/12/2026 (decisões na seção 5; base legal na seção 11). Ondas 1 a 6 concluídas (19/12/2026). As páginas de Status ficaram de fora: o PO vai ajustá-las depois. Ordem revista em 18/12/2026: ondas 3 a 6 primeiro; Privacidade (1) e Termos (2) por último, com Fable
**Origem:** pedido do PO em 17/12/2026: revisar todos os textos institucionais para que quem não entende de tecnologia leia de forma simples, objetiva e transparente, página por página.
**Escopo:** textos de i18n das páginas públicas e institucionais, nas 3 culturas (`pt-BR`, `en-US`, `es-ES`), mais os textos fixos de SEO fora do i18n. O checklist em si (perguntas e grupos) fica fora; ver [Fora de escopo](#fora-de-escopo).

---

## 1. Objetivo e critérios de aceite

Cada texto revisado deve:

1. **Ser entendido por quem não é da área de tecnologia.** Sem os termos do glossário da seção 3, ou com o termo explicado na mesma frase.
2. **Ser curto.** Frases de até 25 palavras e um assunto por item de lista.
3. **Ser verdadeiro.** Nada pode prometer mais do que o sistema faz. Toda afirmação sobre dados, segurança ou funcionalidade é conferida no código antes de ir ao ar (seção 4).
4. **Falar com a pessoa.** Usar "você" em pt-BR, "you" em en-US e "tú" em es-ES. Voz ativa: "nós guardamos", e não "os dados são armazenados".
5. **Manter paridade.** Mesmas chaves e mesmo sentido nas 3 culturas, com `npm.cmd run check:i18n` sem pendências.
6. **Ser consistente.** O nome da marca é sempre "Kink Consent Manager", e não "KinkConsentManager". Os nomes de funções devem bater com os da tela (ver seção 3).

## 2. Inventário (levantamento de 17/12/2026)

Volume medido em `pt-BR`. As outras culturas têm volume equivalente.

| # | Página / setor | Arquivo(s) i18n | Chaves | Palavras | Prioridade | Natureza |
|---|---|---|---|---|---|---|
| B1 | Política de Privacidade (`/privacy`) | `pages/info/privacy` | 65 | 1150 | **Alta** | Documento legal (LGPD) |
| B2 | Termos de Uso (`/terms` e leitor no cadastro) | `pages/info/terms` | 45 | 860 | **Alta** | Documento legal, com aceite versionado |
| B3 | Landing (página inicial) | `pages/landing` | 92 | 842 | **Alta** | Marketing, primeira impressão |
| B4 | Sobre (`/about`) | `pages/info/about` | 13 | 164 | Média | Institucional |
| B5 | Central de Ajuda (`/help`) | `pages/info/help` | 16 | 256 | Média | Institucional |
| B6 | SEO: títulos e descrições de busca | `pages/seo` + `frontend/src/index.html` (`<title>`, `og:description`) | 14 | 228 | Média | Aparece no Google e nas prévias de link |
| B7 | Instalar / Download (`/download`) | `pages/download` | 16 | 110 | Média | Instruções |
| B8 | Suporte e feedback | `pages/support` | 17 | 118 | Média | Formulário de terceiros |
| B9 | Páginas de status (404, 403, erro, avisos) | `pages/status` | 33 | 196 | Baixa | Mensagens de erro |
| B10 | Rodapé, menus e textos gerais | `common` (trechos institucionais) | parte de 149 | — | Baixa | Navegação |
| B11 | Avisos de privacidade dentro das telas: compartilhar, exportar, perfil, início do checklist | `pages/export`, `pages/profile`, `pages/checklist/start`, `pages/dashboard` (só os avisos) | a filtrar | — | Média | Explicações dentro do fluxo |
| B12 | Mensagens da API exibidas ao usuário | `backend/.../Localization/Resources/*.resx` (147 entradas em pt-BR) | 147 | — | Baixa | Erros e confirmações |

**Telas de login, cadastro, ativação e senha** (`pages/auth`, 111 chaves): só entram os avisos explicativos, como o checkbox dos Termos e os textos sobre e-mail. Rótulos de campo e botão ficam como estão.

## 3. Guia de linguagem

### 3.1 Glossário: o que trocar

| Evitar | Usar (pt-BR) | Observação |
|---|---|---|
| HTTPS/TLS, criptografia em trânsito | "conexão protegida: ninguém consegue ler no caminho" | Já aplicado na seção 8 da Privacidade |
| criptografia/cifrado em repouso | "guardado de forma embaralhada" | Sempre dizer quem consegue abrir |
| hash criptográfico | "não guardamos sua senha de verdade" | Já aplicado |
| criptografia de ponta a ponta | explicar o efeito: "nosso sistema consegue abrir a cópia on-line" | Nunca omitir essa ressalva |
| JSON, XLSX, CSV, PNG | "arquivo de backup", "planilha", "imagem", "PDF" | O formato técnico pode ir entre parênteses |
| sincronização, nuvem | "salvo na sua conta, para abrir em outros aparelhos" | "Nuvem" pode ficar como apoio |
| token, link revogado | "link", "cancelar o link" | Igualar ao botão da tela |
| logs, telemetria, métricas agregadas | "registros técnicos de funcionamento, sem suas respostas" | — |
| "como está" / "conforme disponível" | "o serviço pode ter falhas ou ficar fora do ar" | Linguagem de contrato vira efeito prático |
| titularidade, portabilidade, jurisdição | "é seu", "levar seus dados", "lei do seu país" | Nos Termos, manter o termo legal entre parênteses se o jurídico pedir |
| renovar ou encerrar acesso | igualar aos botões reais da tela de Exportar | Conferir rótulos atuais |

### 3.2 Regras por cultura

- **pt-BR:** português do Brasil, sem gírias e sem estrangeirismos desnecessários. "Checklist" fica, porque é o nome do produto.
- **en-US:** inglês simples (plain language), sem jargão jurídico.
- **es-ES:** espanhol da Espanha, tratamento "tú", sem termos só usados na América Latina.

## 4. Divergências entre texto e sistema (conferidas no código)

Achados do levantamento. Precisam de correção de conteúdo, não só de estilo, e entram antes da simplificação em cada bloco.

| # | Onde | O texto diz | O sistema faz | Evidência |
|---|---|---|---|---|
| D1 | Privacidade, `privacySecControlItemDelete` | Excluir a conta exige escrever ao suporte | A própria pessoa exclui a conta pelo perfil (`DELETE /api/v1/account`) | `frontend/src/app/features/profile/components/delete-account-panel/`; `R-GOV-ACCOUNT-DELETION` em `docs/PROJECT_GUIDELINES.md` §1.7 |
| D2 | Privacidade, "O que coletamos" (`privacySecCollect*`) | Só cita apelido e e-mail como dados de conta | Também guarda: o perfil (papéis, tolerância à dor, experiências, relacionamentos, locais, interesses e respostas padrão), o vínculo com Google/Microsoft e o registro de aceite dos Termos (data, IP e versão) | `UserKinkProfileMetadata`; `UserKinkAcceptedTerm.cs` (`AcceptedAtUtc`, `AcceptedIp`, `LoginSnapshot`); `docs/Features/done/AutenticacaoGoogle`, `AutenticacaoMicrosoft` |
| D3 | Privacidade, `privacySecSharingItemPartners` | O link mostra o nome de usuário e o checklist | O link também pode mostrar os interesses do perfil, se a pessoa ativar essa opção (opt-in) | `SharedProfileSnapshot.cs`; `docs/Features/done/PerfilNoShareExport` |
| D4 | Privacidade, `privacySecSharingItemProviders` | Lista hospedagem, banco de dados e e-mail | O canal de sugestões e erros usa Tally (formulário) e Notion (triagem). Login social usa Google e Microsoft. Telemetria usa Application Insights (Microsoft), quando ligada | `pages/support` ("triagem da equipe no Notion"); `docs/Features/done/SuporteFeedbackTallyNotion`; `TelemetryService` |
| D5 | Sobre (`aboutToolsBody`), Landing (`landingFeatureLimitsTagline`, `landingStoryStructureBody`), SEO (`seoChecklistStart*`) | Escala "sim, talvez e não" | Escala de 6 níveis: não se aplica, limite rígido, limite flexível, curiosidade, gosta, favorito | `docs/README.md` §1; `checklist-v1.json` |
| D6 | Landing, citações (`landingStory*Quote` + `QuoteFoot`, ex.: "Relato frequente entre casais e dinâmicas") | Aparentam ser depoimentos reais | A origem dos depoimentos não foi encontrada no repositório | Decidir com o PO: confirmar a origem ou apresentar como exemplo ilustrativo. Depoimento inventado apresentado como real é risco de publicidade enganosa (CDC, art. 37, caput e §1º, conferido na seção 11) |
| D7 | Termos, vários itens | "KinkConsentManager" | A marca na interface é "Kink Consent Manager" | `pages/info/about`, `pages/seo` |
| D8 | Privacidade, `privacySecCookiesBody` | Cita sessão, preferências e rascunho | A sessão usa cookie `HttpOnly` do login; a chave do rascunho fica no IndexedDB; o easter egg grava `kcm:mascot-figure-last` no `localStorage` | `docs/PROJECT_GUIDELINES.md` §4.1; `docs/README.md` (easter eggs) |
| D9 | Privacidade, `privacySecLegalItemTransfers` | "O conteúdo sensível do checklist permanece criptografado em repouso" | Verdadeiro para checklist e perfil (envelope `KCM1`), mas o servidor decifra para exibir. Precisa da mesma ressalva da seção 8 | `docs/README-TECNICO.md` (contratos `api/v1/checklists`) |

Outros pontos ainda **não conferidos**. Entram na etapa de levantamento de fatos de cada bloco:

- prazo real de expiração da sessão e da senha temporária;
- se a sincronização on-line vem mesmo "ativada por padrão";
- política de retenção dos registros técnicos;
- quais formatos de exportação existem de fato hoje.

## 5. Decisões do PO (todas tomadas em 17/12/2026)

1. ✅ **Termos de Uso: DECIDIDO pelo PO em 17/12/2026. Não invalidar os aceites existentes.**
   - Os usuários atuais são amigos testando o sistema, e mudanças nos Termos devem ser raras.
   - Nesta revisão, a versão continua `1.0.0` (`TermsOfUse:CurrentVersion`). Não se cria `V1_1_0` e ninguém precisa aceitar de novo.
   - A onda 2 (B2 Termos) muda só linguagem e corrige fatos (ex.: D7), sem acrescentar obrigação nova ao usuário. Se aparecer uma regra realmente nova, ela volta ao PO antes de ser escrita.
   - **Para o futuro (fora desta revisão):** uma mudança de conteúdo relevante com o produto aberto ao público exigirá `V1_1_0`, mudar `CurrentVersion`, conferir se a rota `/terms/accept` pede o novo aceite a quem aceitou a versão anterior (`HasAcceptedCurrentTerms`) e avisar os usuários antes. Isso será uma feature própria em `docs/Features/`.
2. ✅ **Revisão jurídica humana: depois, antes da abertura ao público.**
   - Agora o uso é só entre amigos. As ondas 1 e 2 podem ser publicadas com `especialista` + `revisor`.
   - Antes de abrir ao público, a Privacidade e os Termos passam por um profissional de direito digital/LGPD. Esse é um marco obrigatório da abertura.
   - Até lá, os itens marcados "levar ao advogado" ou "não citar" na seção 11 continuam fora do texto.
3. ✅ **Depoimentos da landing (D6): manter o tom real, marcados como fictícios.**
   - As citações continuam com aspas e voz de relato.
   - Cada uma recebe uma marca visível de que é ilustrativa. Opções: um asterisco com nota "*Depoimento fictício, para ilustrar", ou "(ilustrativo)" ao lado do rodapé da citação.
   - O `redator` escolhe uma forma única e aplica igual nas 3 culturas, com a nota em i18n.
   - Isso resolve o risco do CDC, art. 37, §1º (seção 11.4): a pessoa sabe que não é um cliente real.
4. ✅ **Aviso de mudança na Privacidade: data de "Última atualização" no topo da página.**
   - Só texto em i18n, sem banner nem e-mail.
   - Atualizar a data a cada publicação da onda 1 (e da onda 2, nos Termos, se houver a mesma marcação).
   - **18/12/2026:** o PO decidiu que os Termos também mostram a data de "Última atualização" (só a data, sem versão), com chave `termsLastUpdated`.
5. ✅ **Agentes aprovados:** o `redator` em todas as ondas e o `especialista` (Opus) com uma rodada na onda 1 e uma na onda 2. A aprovação vale para este plano.
   - **Modelo do `redator` por onda (decidido pelo PO em 18/12/2026):** Sonnet com effort medium nas ondas 3 a 6 (Landing, SEO, Sobre, Ajuda, Download, Suporte, avisos, status, rodapé e mensagens da API); **Fable com effort high nas ondas 1 e 2** (Privacidade e Termos, peso jurídico), usando créditos de uso comprados pelo PO.
   - O arquivo `.claude/agents/redator.md` fica com `model: sonnet` e `effort: medium`. Nas ondas 1 e 2, o `redator` é acionado passando `model: fable` e `effort: high` na chamada.
   - **Economia (decidido pelo PO em 18/12/2026, consumo alto):** o `redator` escreve com Sonnet; o `revisor` passa a usar Opus (effort medium) e confere a proposta e o diff, apontando ajustes. Na Privacidade e nos Termos, o Fable (effort high) escreve e depois faz uma rodada de revisão para deixar o texto mais completo; essa rodada substitui a rodada do `especialista`, que foi parada para economizar.
   - **Créditos (18/12/2026):** o PO comprou US$ 20 em créditos de uso, com limite de gastos de US$ 10 por mês (pode subir se precisar). Os créditos só são gastos quando o limite semanal do plano acaba; antes disso, o Fable consome o limite do plano.
   - **Ordem (revista de novo pelo PO em 18/12/2026):** depois do levantamento de fatos de todas as ondas, a Privacidade (1) e os Termos (2) passam a ser os próximos, com Fable. As ondas 3 a 6 vêm depois, com Opus medium; se sobrarem créditos, o PO pode decidir usar Fable também nelas. Texto anterior desta regra: as ondas 1 e 2 ficavam por último, depois da onda 6. Antes de começá-las, confirmar com o PO que os créditos estão disponíveis e que o Fable aparece no `/model`.
   - Os fatos já levantados da Privacidade estão em [FATOS_PRIVACIDADE_ONDA1.md](done/RevisaoInstitucional/FATOS_PRIVACIDADE_ONDA1.md). Conferir de novo no código antes de redigir, se o código mudar até lá.
6. ✅ **IP e login do aceite dos Termos: MANTER para auditoria jurídica (decisão revista pelo PO em 18/12/2026).**
   - Hoje (conferido no código): `UserKinkAcceptedTerm` guarda `AcceptedIp` (IP completo, até 64 caracteres), `AcceptedAtUtc`, `ConsentVersion`, `Source` e `LoginSnapshot` (apelido em texto claro). Tudo fica enquanto a conta existir e é apagado junto com a conta (cascade em `HardDeleteWithCascadeAsync`).
   - Decisão: **não apagar o IP nem o `LoginSnapshot`** depois de 6 meses. A decisão anterior (apagar o IP depois de 6 meses) foi cancelada, e com ela a onda 0b.
   - A Privacidade deve dizer, em linguagem simples, que guardamos a data, o IP e o nome de login usados no aceite, como prova do aceite, enquanto a conta existir.
   - **Para o futuro (fora desta revisão):** o PO prevê um processo próprio, com jobs, para quando a pessoa apagar a conta. Padrão de disparo pedido: endpoint na API chamado por Azure Function, mais um método no service que possa ser usado depois por um WebJob. A API não roda como worker. Isso será uma feature própria em `docs/Features/`. 
   - **Atualização de 18/12/2026:** o PO decidiu que a Privacidade **anuncia que o registro do aceite (data, versão, IP e login) continua guardado depois que a conta é apagada**, como prova jurídica. Hoje o código apaga esse registro junto com a conta. Por isso, **a onda 1 só pode ser publicada depois da feature de exclusão de conta** que preserva o aceite. O `especialista` deve avaliar a base legal da guarda depois da exclusão (LGPD art. 16, seção 11.1), e o prazo depois da exclusão fica para o advogado.
7c. ✅ **Decisões do PO sobre as propostas das ondas 1 e 2 (18/12/2026):**
   - **Dado sensível (vida sexual):** uma única caixa de aceite (não haverá caixa separada). Os Termos ganham um aviso **em negrito e em destaque** dizendo que o checklist trata de dados íntimos (vida sexual), que são dados sensíveis, e que ao aceitar a pessoa concorda com o uso deles só para o serviço. O destaque visual exige ajuste no `terms-content` (chave própria, exibida com ênfase).
   - **Caixa marcada sozinha em `/terms/accept`:** corrigir. Rolar até o fim só libera a caixa; a pessoa marca por conta própria (código + teste).
   - **Cadastro:** acrescentar o link "Ler Política de Privacidade" (chave nova `privacyReadLinkLabel` + HTML + spec). Não acrescentar a confirmação de 18 anos na caixa.
   - **Privacidade:** aprovado o item próprio `privacySecCollectItemTermsRecord` (data, versão, IP e login do aceite, guardados mesmo após apagar a conta).
   - **Datas:** `privacyLastUpdated` e `termsLastUpdated` aparecem também no leitor do cadastro e em `/terms/accept` (fora do bloco `@if (!embedded())`).
7b. ✅ **Fatos confirmados pelo PO para a onda 1 (18/12/2026):**
   - Ligados em produção: Application Insights, login Google, login Microsoft e o canal Tally + Notion.
   - Retirar o consentimento = apagar a conta no perfil. Não haverá botão próprio por enquanto.
   - O texto usa "Excluir link", igual ao botão da tela de Exportar.
7. ✅ **Leis na versão es-ES (e en-US): LGPD como base, RGPD como referência.**
   - O texto diz que o serviço segue a LGPD.
   - Menciona direitos equivalentes do RGPD (arts. 7.3, 17 e 77, seção 11.5) só como referência, sem afirmar conformidade total com o RGPD ou com a LOPDGDD.
   - A versão pt-BR cita só a LGPD.

## 6. Agentes: quem faz o quê

| Papel | Agente | Modelo | Precisa? | Em quais blocos |
|---|---|---|---|---|
| Levantar fatos no código (o que o sistema faz de verdade) | `arquiteto` | sonnet | **Sim** | Todos, antes de redigir. Produz a tabela de fatos do bloco |
| Redigir o texto simples nas 3 culturas | **`redator` (novo)** | **fable (high) nas ondas 1 e 2, executadas por último; sonnet (medium) nas ondas 3 a 6** | **Sim, recomendado** | Todos. É a tarefa central: escrita clara e consistente em 3 idiomas, com tom adequado a um tema íntimo |
| Validar risco LGPD e coerência legal | `especialista` | opus | **Sim, só em B1 e B2** | Privacidade e Termos. Uma rodada por bloco, com aprovação explícita do PO, conforme as regras do agente |
| Aplicar os textos nos JSON, ajustar specs e validar | `implementador` | sonnet | Sim | Todos |
| Validação oficial (`check:i18n`, `test:ci`, `build:prod`) | `auxiliar` | haiku | Sim | Uma vez por onda |
| Revisar o diff | `revisor` | sonnet | Sim | Uma vez por onda |
| Revisar leitura no celular (tamanho de texto, quebra de linha) | `ux` | sonnet | Opcional | Landing (B3), se o PO aprovar |

**Por que um redator novo, com Fable (high) nos textos jurídicos:**
- O `implementador` é focado em código.
- O `especialista` é caro e, pelas regras dele, só atua em casos críticos.
- Reescrever cerca de 4.000 palavras em 3 idiomas, com tom acolhedor e preciso sobre um tema sensível, é tarefa de redação, e é onde o modelo mais forte faz diferença.

**Proposta do agente `redator`:**
- Criar `.claude/agents/redator.md` com `model: opus`, `effort: high` e ferramentas só de leitura (`Read, Grep, Glob`).
- Entrada: a tabela de fatos do `arquiteto` e o guia da seção 3.
- Saída: uma tabela "chave → texto atual → texto proposto" nas 3 culturas, sem alterar arquivos.
- Quem grava nos JSON é o `implementador`, depois da aprovação do PO.
- Isso mantém o fluxo do `CLAUDE.md` e evita que o redator mexa em código.
- **Alternativa sem criar agente:** usar o `general-purpose` com `model: opus` para cada bloco. É mais simples, mas sem instruções fixas de estilo; o guia da seção 3 teria de ir no prompt toda vez.

**Regra para citar leis (vale para todos os agentes):** o `redator`, o `especialista` e o `implementador` só podem citar lei, artigo ou prazo que esteja na tabela da seção 11. Uma citação nova precisa primeiro ser conferida em site oficial e entrar na tabela, com o link. O que não puder ser conferido não é citado.

**Por que o especialista só em B1 e B2:** são os únicos textos com consequência legal direta (LGPD, consentimento, aceite versionado). Nos demais blocos, o `arquiteto` conferindo os fatos e o `revisor` olhando o diff bastam.

## 7. Ondas de execução

Cada onda segue o mesmo ciclo:

1. `arquiteto`: tabela de fatos do bloco.
2. `redator`: proposta de texto.
3. Aprovação do PO.
4. `implementador`: aplica e ajusta os specs.
5. `auxiliar`: validação oficial.
6. `revisor`: revisão do diff.
7. Commit manual.

| Onda | Blocos | Observação |
|---|---|---|
| ~~0b~~ | ~~Feature de backend: retenção do IP do aceite~~ | **Cancelada em 18/12/2026** (decisão 6 revista: o IP e o login do aceite ficam guardados) |
| 1 (penúltima) | B1 Privacidade | Corrige D1, D2, D3, D4, D8 e D9 e simplifica. Inclui a data de "Última atualização" (decisão 4) e explica que o IP e o login do aceite ficam guardados enquanto a conta existir (decisão 6). Passa pelo `especialista`; revisão jurídica humana antes da abertura ao público (decisão 2) |
| 2 (última) | B2 Termos | Só linguagem e fatos, versão 1.0.0 mantida (decisão 1). Passa pelo `especialista` |
| 3 (1ª a executar) | B3 Landing + B6 SEO | Corrige D5 e D6 (depoimentos marcados como fictícios, decisão 3). SEO inclui `index.html` (`<title>`, `og:description`) e `scripts/seo-files-generator.js`, se houver texto fixo |
| 4 | B4 Sobre + B5 Ajuda + B7 Download | Corrige D5 no Sobre |
| 5 | B8 Suporte + B11 avisos dentro das telas | B11 começa por um filtro: listar só as chaves explicativas |
| 6 (antes de 1 e 2) | B9 Status + B10 Rodapé/menus + B12 mensagens da API | B12 mexe em `.resx` (3 culturas) e roda os testes NUnit |

## 8. Impacto técnico previsto

- **Frontend:** só JSON de i18n, sem chave nova nem removida, a não ser que um bloco precise reorganizar itens. Rodar `npm.cmd run check:i18n`, `npm.cmd run test:ci` completo (há specs que comparam textos, como o de exportação) e `npm.cmd run build:prod`.
- **Backend (onda 6 e, se houver nova versão dos Termos, onda 2):** `.resx` nas 3 culturas, ou enum, configuração e fluxo de novo aceite. Rodar `dotnet build` e `dotnet test`.
- **SEO:** mudar `title` e `description` afeta os resultados de busca. Conferir com `docs/Features/done/SeoIndexacao`.
- **Documentação:** o `docs/README.md` repete alguns textos (escala, regras de negócio). Atualizar se a redação pública mudar o sentido.

## 9. Fora de escopo

- **Perguntas, opções e grupos do checklist** (`questions/`, `questions/groups/`, 1.261 palavras): são conteúdo do produto, com UIDs congelados (`R-GOV-SCHEMA`). Se o PO quiser simplificar, merece um plano próprio.
- **Modelos de e-mail** (ativação, recuperação de senha, senha alterada): vivem no SmartCoreHub (`TemplateKey` `kcm_UserRegisteredWelcome`, `kcm_UserPasswordRecovery`, `kcm_PasswordChangedConfirmation`), fora deste repositório. Recomenda-se revisar com o mesmo guia da seção 3, em outro repositório.
- **Loading, mascote e campanhas da marca** (`loading-mascot/`, `brand-campaigns/`): textos lúdicos, não institucionais.

## 10. Progresso

Atualizar no início (🟨) e no fim (✅) de cada onda.

| Onda | Fatos (arquiteto) | Texto (redator) | Aprovação PO | Aplicação | Validação | Revisão |
|---|---|---|---|---|---|---|
| 0. Decisões da seção 5 e criação do agente `redator` | — | — | ✅ | ✅ (`.claude/agents/redator.md`) | — | — |
| ~~0b. Feature de retenção do IP do aceite~~ | cancelada em 18/12/2026 (decisão 6 revista) | — | — | — | — | — |
| 1. Privacidade (Fable, repriorizada) | ✅ (18/12/2026) | ✅ 1ª versão ([proposta](done/RevisaoInstitucional/PROPOSTA_PRIVACIDADE_ONDA1.md)); revisão final ✅ ([deltas](done/RevisaoInstitucional/REVISAO_FINAL_PRIVACIDADE_TERMOS.md)); PO aprovou; [revisão do Fable](done/RevisaoInstitucional/REVISAO_FABLE_PRIVACIDADE_TERMOS.md) aplicada | ✅ (18/12/2026) | ✅ (18/12/2026) | ✅ (18/12/2026, 1515 testes, build ok) | ✅ (18/12/2026, aprovado; dica da caixa e ajustes menores aplicados, 1517 testes) |
| 2. Termos (Fable, repriorizada) | ✅ (18/12/2026) | ✅ 1ª versão ([proposta](done/RevisaoInstitucional/PROPOSTA_TERMOS_ONDA2.md)); revisão final ✅ ([deltas](done/RevisaoInstitucional/REVISAO_FINAL_PRIVACIDADE_TERMOS.md)); PO aprovou; [revisão do Fable](done/RevisaoInstitucional/REVISAO_FABLE_PRIVACIDADE_TERMOS.md) aplicada | ✅ (18/12/2026) | ✅ (18/12/2026) | ✅ (18/12/2026, 1515 testes, build ok) | ✅ (18/12/2026, aprovado; dica da caixa e ajustes menores aplicados, 1517 testes) |
| 3. Landing + SEO | ✅ (18/12/2026) | ✅ ([proposta](done/RevisaoInstitucional/PROPOSTA_LANDING_SEO_ONDA3.md)) | ✅ (19/12/2026) | ✅ (19/12/2026) | ✅ (1528 testes, build ok) | ✅ aprovado (19/12/2026) |
| 4. Sobre + Ajuda + Download | ✅ (18/12/2026) | ✅ ([proposta](done/RevisaoInstitucional/PROPOSTA_SOBRE_AJUDA_DOWNLOAD_ONDA4.md)) | ✅ (19/12/2026) | ✅ (19/12/2026) | ✅ (1530 testes, build ok) | ✅ correções do revisor aplicadas (19/12/2026) |
| 5. Suporte + avisos nas telas | ✅ (18/12/2026) | ✅ ([proposta](done/RevisaoInstitucional/PROPOSTA_SUPORTE_AVISOS_ONDA5.md)) | ✅ (19/12/2026) | ✅ (19/12/2026) | ✅ (1530 + 1074 testes, build ok) | ✅ aprovado na 2ª rodada (19/12/2026) |
| 6. Rodapé + avisos gerais + mensagens da API (Status fora, decisão do PO) | ✅ (18/12/2026) | ✅ ([proposta](done/RevisaoInstitucional/PROPOSTA_RODAPE_API_ONDA6.md)) | ✅ (19/12/2026) | ✅ (19/12/2026) | ✅ (1545 + 1079 testes, build ok) | ✅ aprovado (19/12/2026) |

**Já feito antes deste plano (17/12/2026):** seção 8 da Privacidade ("Como protegemos seus dados") e o item de idiomas da Ajuda (`helpSecA11yBody`), ambos em linguagem simples nas 3 culturas. A onda 1 deve revisar a seção 8 junto com o restante, para manter o tom uniforme.

## 11. Base legal verificada (conferida em 17/12/2026)

**Regra:** só o que está nesta tabela pode ser citado nos textos de Privacidade e Termos. Cada linha foi lida no texto oficial, no link indicado, e não de memória ou de resumo. Antes de publicar, conferir de novo o link (as leis mudam) e passar pela revisão jurídica humana (decisão 2).

**Como citar para leigos:** nome da lei por extenso + número do artigo, numa frase curta. Ex.: "Você pode pedir a exclusão dos seus dados a qualquer momento (LGPD, art. 18)". Não copiar o texto da lei para dentro do site.

### 11.1 Brasil: LGPD, Lei nº 13.709/2018

Fontes: [texto original](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) e [texto compilado](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), ambos no Planalto.

| Dispositivo | O que diz (resumo fiel) | Onde usar no site |
|---|---|---|
| Art. 5º, I | Dado pessoal: informação de pessoa natural identificada ou identificável | Privacidade, "o que coletamos" |
| Art. 5º, II | Dado sensível inclui dado referente à **vida sexual** | Privacidade: explicar por que o checklist é tratado como dado sensível |
| Art. 5º, XII | Consentimento: manifestação livre, informada e inequívoca, para finalidade determinada | Privacidade e Termos, aceite |
| Art. 6º, I, III, VI e VII | Princípios: finalidade, necessidade (mínimo necessário), transparência (informação clara e acessível), segurança | Privacidade, introdução e "como protegemos" |
| Art. 8º, §5º | O consentimento pode ser revogado a qualquer momento, por procedimento gratuito e facilitado | Privacidade, "seus direitos"; corrige D1 (exclusão pela própria conta) |
| Art. 9º, I a VII | Direito a informação clara sobre finalidade, forma e duração, controlador, contato, compartilhamento, responsabilidades e direitos | Checklist do que a Privacidade precisa conter (base para D2, D4 e D8) |
| Art. 11, I | Dado sensível só com consentimento **específico e destacado**, para finalidades específicas | Termos e tela de aceite |
| Art. 14, caput | Dados de crianças e adolescentes: tratamento no melhor interesse deles | Termos, idade mínima (só se o site mantiver a regra de 18+) |
| Art. 15 e 16 | Fim do tratamento (inclusive por pedido do titular) e eliminação dos dados, com exceções (ex.: obrigação legal) | Privacidade, "exclusão de conta" |
| Art. 18, I a IX | Direitos: confirmação, acesso, correção, anonimização/eliminação, portabilidade, eliminação, informação sobre compartilhamento, informação sobre não consentir, revogação | Privacidade, "seus direitos" |
| Art. 33, caput e VIII | Transferência internacional só em casos previstos; um deles é o consentimento específico e em destaque, com aviso do caráter internacional | Privacidade: provedores fora do Brasil (D4). **Qual hipótese se aplica é decisão jurídica** |
| Art. 41, caput | O controlador deve indicar encarregado | Privacidade, contato. A Lei nº 15.352/2026 alterou a definição de encarregado (art. 5º, VIII): confirmar o efeito com o advogado |
| Art. 46, caput | Medidas de segurança técnicas e administrativas | Privacidade, "como protegemos" (texto já simplificado) |
| Art. 48, caput e §1º | Comunicar à ANPD e ao titular incidente que possa gerar risco ou dano relevante, no prazo definido pela autoridade | Privacidade, "se algo der errado" |

### 11.2 Brasil: ANPD, Resolução CD/ANPD nº 15, de 24/04/2024

Fonte: [página oficial da ANPD sobre comunicação de incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis/comunicacao-de-incidentes-de-seguranca).

| Dispositivo | O que diz | Onde usar |
|---|---|---|
| Arts. 6º e 9º (citados pela ANPD) | A comunicação à ANPD e aos titulares deve ser feita em **3 dias úteis**, salvo prazo de legislação específica | Opcional. Se citar, usar "em até 3 dias úteis". **O marco de contagem não foi conferido no texto integral da resolução** (o DOU não abriu), então não escrever "a partir de…" |

### 11.3 Brasil: Marco Civil da Internet, Lei nº 12.965/2014

Fonte: [Planalto](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm).

| Dispositivo | O que diz | Onde usar |
|---|---|---|
| Art. 5º, VIII | Registros de acesso a aplicações: data e hora de uso a partir de um IP | Privacidade, explicar o registro de IP no aceite dos Termos (D2) |
| Art. 7º, VII a X | Não fornecer dados a terceiros sem consentimento; informação clara sobre coleta e uso; consentimento expresso e destacado; exclusão definitiva ao fim da relação, ressalvada a guarda obrigatória | Privacidade e Termos |
| Art. 15, caput | Provedor de aplicação **constituído como pessoa jurídica, com fins econômicos**, guarda registros de acesso por **6 meses**, sob sigilo | **Não citar até o advogado dizer se o projeto se enquadra.** Afeta o texto sobre por quanto tempo o IP é guardado |

### 11.4 Brasil: Código de Defesa do Consumidor, Lei nº 8.078/1990

Fonte: [Planalto, texto compilado](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm).

| Dispositivo | O que diz | Onde usar |
|---|---|---|
| Art. 6º, III | Direito à informação adequada e clara sobre produtos e serviços | Justifica o próprio objetivo deste plano. Não precisa aparecer no site |
| Art. 37, caput e §1º | Proíbe publicidade enganosa, inclusive por omissão | D6 (depoimentos da landing). Uso interno; não citar no site |

### 11.5 União Europeia e Espanha (versão es-ES do site)

Fontes:
- GDPR, Regulamento (UE) 2016/679, publicação em espanhol no [BOE (DOUE-L-2016-80807)](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807). O EUR-Lex não abriu na consulta.
- Lei espanhola LOPDGDD, Lei Orgânica 3/2018, no [BOE (BOE-A-2018-16673)](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673), texto consolidado.

| Dispositivo | O que diz | Onde usar |
|---|---|---|
| RGPD art. 7.3 | O titular pode retirar o consentimento a qualquer momento | es-ES, "tus derechos" |
| RGPD art. 8.1 | Consentimento de menor: lícito a partir de 16 anos; o Estado pode baixar até no mínimo 13 | Só como contexto da idade mínima |
| RGPD art. 9.1 e 9.2.a | "Vida sexual" e "orientação sexual" são categorias especiais; tratamento possível com consentimento explícito | es-ES, explicar dado sensível |
| RGPD art. 17.1 | Direito de supressão ("direito ao esquecimento") | es-ES, exclusão de conta |
| RGPD art. 33.1 e 34.1 | Notificar a autoridade em até 72 horas; comunicar o titular quando houver alto risco | es-ES, "si algo sale mal" |
| RGPD art. 77.1 | Direito de reclamar a uma autoridade de controle | es-ES, "tus derechos" |
| LOPDGDD art. 7.1 | Na Espanha, o menor pode consentir sozinho a partir de 14 anos | Contexto. O site exige 18+, então não muda o texto |
| LOPDGDD art. 9.1 | Só o consentimento não basta quando a finalidade principal é **identificar a orientação sexual** (entre outras) | **Levar ao especialista e ao advogado** antes de afirmar que o site atende o RGPD na Espanha |

### 11.6 Pontos abertos e o que não foi conferido

- **Aplicabilidade do RGPD e da LOPDGDD** a um serviço hospedado no Brasil que oferece versão em espanhol: decisão jurídica. Até lá, o texto es-ES cita a LGPD como base e menciona o RGPD só como referência, se o advogado aprovar.
- **Texto em inglês do RGPD:** não conferido (EUR-Lex não abriu). A versão en-US cita os artigos pelo número, sem copiar a redação.
- **Marco de contagem do prazo da Resolução ANPD nº 15/2024:** não conferido no texto integral.
- **Lei nº 15.352/2026** (alterou o art. 5º, VIII e XIX da LGPD): só foi vista a nota de alteração; o conteúdo não foi lido.
- Nenhuma outra lei, decreto ou resolução foi conferida. **Não citar nada fora desta seção.**
