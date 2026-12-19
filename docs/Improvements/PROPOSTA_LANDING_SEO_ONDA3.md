# Proposta da onda 3 (B3 Landing + B6 SEO)

Proposta do `redator` (Sonnet), 19/12/2026. **Aprovada pelo PO em 19/12/2026**, com as recomendações das 4 perguntas (seção 4). A seção 5 vence a seção 1.

Base: plano (seções 1, 3, 4, 5, 11), `FATOS_LANDING_SEO_ONDA3.md` e as decisões do PO da onda 3. Li os JSON atuais de `pages/landing` e `pages/seo` nas 3 culturas, o `index.html`, o `site.webmanifest`, o HTML e o TS de `landing-story-band` e os limites de `seo-routes.parity.spec.ts`.

Regras de leitura da proposta:
- Todos os textos abaixo são literais e completos.
- Nenhum texto usa aspas retas dentro de valor JSON. Onde há aspas, são curvas (“ ”).
- Nenhuma lei é citada nesta onda.
- Afirmações de dados seguem o que está nos textos aprovados de Privacidade e Termos: sem conta, as respostas ficam só no navegador; com conta, são salvas na conta e o sistema consegue abri-las; o link mostra um nome.
- Contagem de caracteres do SEO: o título conta o sufixo " — Kink Consent Manager" (23 caracteres) e deve ter de 50 a 60. A descrição deve ter de 140 a 160. As contagens foram feitas à mão, por segmento, e o spec `seo-routes.parity.spec.ts` deve confirmá-las.

---

## 1. Tabelas por seção

### 1.1 Landing: topo (hero), recursos, passos, privacidade e chamada final (`pages/landing/*.json`, bloco `ui`)

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo |
|---|---|---|---|---|---|
| landingCtaDownload | Instalar / Download | Instalar | Install | Instalar | Fato 11: não há app de loja. É um app web instalável. "Download" é jargão e impreciso. O texto fica mais curto, cabe no botão. |
| landingHeroPrivacy | Comece sem custo. Dados ficam no aparelho por padrão; sincronize só se quiser. | Use sem cadastro e sem plano pago. Sem conta, suas respostas ficam só no aparelho. | Use it with no sign-up and no paid plan. Without an account, your answers stay only on your device. | Úsalo sin registro y sin plan de pago. Sin cuenta, tus respuestas se quedan solo en tu dispositivo. | Decisão do PO sobre preço. Fato 6: "sincronize só se quiser" estava impreciso. Troca "sincronize". |
| landingFeatureLimitsTagline | Sim, talvez e não — registrados de forma legível. | Seis níveis de resposta, de “não se aplica” a favorito. | Six answer levels, from “not applicable” to favorite. | Seis niveles de respuesta, de “no aplica” a favorito. | D5: escala real de 6 níveis. |
| landingFeatureLimitsBody | Classifique práticas com escalas objetivas e atualize quando a conversa avançar. Os dois consultam o mesmo registro, em vez de reconstruir de cabeça. | Classifique cada prática em seis níveis e atualize quando a conversa avançar. Cada pessoa preenche o seu, e vocês comparam juntos. | Rate each practice on six levels and update it as the conversation moves on. Each person fills in their own, and you compare them together. | Clasifica cada práctica en seis niveles y actualízala cuando avance la conversación. Cada persona rellena el suyo y lo comparáis juntos. | Decisão do PO e fato 5: não existe comparação automática. D5. |
| landingFeaturePrivacyBody | Sem conta, o rascunho permanece no dispositivo. Com conta, a sincronização é protegida. Você escolhe o que sobe e o que fica só aí. | Sem conta, suas respostas ficam só no seu navegador. Com conta, ficam salvas nela para abrir em outros aparelhos, e o sistema consegue abri-las. Você pode desligar o salvamento on-line. | Without an account, your answers stay only in your browser. With an account, they are saved there so you can open them on other devices, and the system can open them too. You can turn online saving off. | Sin cuenta, tus respuestas se quedan solo en tu navegador. Con cuenta, se guardan en ella para abrirlas en otros dispositivos, y el sistema puede abrirlas también. Puedes desactivar el guardado en línea. | Fato 6: há um único interruptor, não escolha item a item. D9: o sistema abre a cópia on-line. Troca "sincronização protegida" e "dispositivo". |
| landingFeatureExportBody | Gere PDF, imagem ou backup — ou um link protegido para quem você escolher. Renove ou encerre o acesso quando a conversa mudar. | Gere PDF, imagem, planilha ou arquivo de backup. Com conta, crie um link privado: só quem tem o link vê. Para encerrar, gere um novo link ou exclua o atual. | Create a PDF, image, spreadsheet, or backup file. With an account, create a private link: only people who have the link can see it. To stop sharing, make a new link or delete the current one. | Genera PDF, imagen, hoja de cálculo o archivo de copia de seguridad. Con cuenta, crea un enlace privado: solo lo ve quien lo tiene. Para dejar de compartir, genera un enlace nuevo o elimina el actual. | Fatos 4 e 8: "link protegido" é impreciso (quem tem o link vê, sem conta). "Renove ou encerre" segue os botões "Gerar novo link" e "Excluir link". Link só com conta. |
| landingStep1Body | Abra um modo guiado ou visão ampla e comece no aparelho — sem cartão e sem compromisso. | Escolha preencher por etapas, em folha compacta ou em página única. Comece no aparelho, sem cadastro e sem compromisso. | Choose to fill in step by step, on a compact sheet, or on a single page. Start on your device, with no sign-up and no commitment. | Elige rellenar por etapas, en hoja compacta o en página única. Empieza en tu dispositivo, sin registro y sin compromiso. | Fato 7: usar os nomes da tela, sem "guiado" e "visão ampla". "Sem cartão" é detalhe de pagamento que o PO não quer reforçar. |
| landingStep2Body | Marque desejos e limites no seu ritmo. Guarde localmente ou sincronize se precisar de continuidade entre aparelhos. | Marque desejos e limites no seu ritmo. Sem conta, ficam no aparelho. Com conta, ficam salvos para abrir em outros aparelhos. | Mark desires and limits at your own pace. Without an account, they stay on your device. With an account, they are saved so you can open them on other devices. | Marca deseos y límites a tu ritmo. Sin cuenta, se quedan en tu dispositivo. Con cuenta, se guardan para abrirlos en otros dispositivos. | Glossário: troca "sincronize" e "localmente". |
| landingStep3Body | Exporte uma cópia ou compartilhe com link seguro para alinhar expectativas com transparência. | Exporte uma cópia ou, com conta, compartilhe um link privado para conversar sobre o que cada um espera. | Export a copy or, with an account, share a private link to talk about what each of you expects. | Exporta una copia o, con cuenta, comparte un enlace privado para hablar de lo que espera cada uno. | Fato 4: "link seguro" vira "link privado". Link só com conta. |
| landingPrivacyBody | Proteção no aparelho ou na conta, navegação cuidadosa e compartilhamento apenas quando você criar um link. Sem anúncios baseados nas suas respostas. | Sem conta, suas respostas ficam só no seu navegador. Com conta, o sistema consegue abri-las. Só quem recebe o link que você criar vê seu checklist e um nome. Não usamos suas respostas em anúncios. | Without an account, your answers stay only in your browser. With an account, the system can open them. Only people who get a link you create can see your checklist and a name. We do not use your answers for ads. | Sin cuenta, tus respuestas se quedan solo en tu navegador. Con cuenta, el sistema puede abrirlas. Solo quien reciba un enlace que crees ve tu checklist y un nombre. No usamos tus respuestas para anuncios. | Coerência com a Privacidade (sistema abre a cópia; o link mostra um nome). Remove "navegação cuidadosa", que é vago. |
| landingFinalHeadline | Da dúvida à sessão segura e consensual. | Da dúvida a um acordo claro entre vocês. | From doubt to a clear agreement between you. | De la duda a un acuerdo claro entre vosotros. | "Segura" é promessa que o app não cumpre. |
| landingFinalBody | Organize limites e preferências com calma, antes da cena. Comece grátis em poucos minutos. | Organize limites e preferências com calma, antes da cena. Use sem cadastro e sem plano pago. | Organize limits and preferences calmly, before a scene. Use it with no sign-up and no paid plan. | Ordena límites y preferencias con calma, antes de la escena. Úsalo sin registro y sin plan de pago. | Decisão do PO: não prometer "grátis". |

### 1.2 Landing: carrossel de histórias (`landingStory*`)

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo |
|---|---|---|---|---|---|
| landingStoryProblemBody | Anotações soltas e threads intermináveis abrem margem para dúvida. Um registro comum torna limites explícitos e fáceis de rever. | Anotações soltas e conversas intermináveis abrem margem para dúvida. Um registro comum deixa os limites claros e fáceis de rever. | Loose notes and endless chats leave room for doubt. A shared record keeps limits clear and easy to revisit. | Notas sueltas y conversaciones interminables dejan margen a la duda. Un registro común deja los límites claros y fáciles de revisar. | Jargão ("threads"). |
| landingStoryProblemQuote | “Preferências num app, limites noutro, combinados só na cabeça. Acabávamos discutindo a organização em vez do play.” | “Preferências num aplicativo, limites noutro, combinados só na cabeça. Acabávamos discutindo a organização em vez da cena.” | “Preferences in one tool, limits in another, agreements only in our heads. We argued about the setup more than the scene.” | “Preferencias en una aplicación, límites en otra, acuerdos solo en la cabeza. Acabábamos discutiendo la organización en vez de la escena.” | Glossário: "app" e "play" viram "aplicativo" e "cena". |
| landingStoryProblemQuoteFoot | Relato frequente entre casais e dinâmicas | Sobre combinados espalhados | On scattered agreements | Sobre acuerdos dispersos | D6: "relato frequente" afirma um fato que não existe. O rodapé passa a ser só o tema. Sem a marca de ilustrativo, que fica na nota única. |
| landingStoryStructureBody | Modos guiado, clássico ou completo ajudam a marcar sim, talvez e não sem perder o contexto da conversa. | Os modos por etapas, folha compacta e página única ajudam a marcar cada prática em seis níveis, sem perder o fio da conversa. | The step-by-step, compact sheet, and single page modes help you mark each practice on six levels without losing the thread of the conversation. | Los modos por etapas, hoja compacta y página única ayudan a marcar cada práctica en seis niveles sin perder el hilo de la conversación. | D5 e fato 7. |
| landingStoryPrivacyHeadline | Fique só no aparelho — ou sincronize com intenção. | Fique só no aparelho — ou salve na conta. | Stay on your device — or save to your account. | Quédate solo en tu dispositivo — o guarda en tu cuenta. | Glossário: troca "sincronize". |
| landingStoryPrivacyBody | Sem cadastro, o rascunho não sai do dispositivo. Com conta, a sincronização é opcional e protegida. O que permanece privado é escolha sua. | Sem cadastro, suas respostas ficam só no navegador. Com conta, o salvamento on-line vem ligado, e você pode desligá-lo. O sistema consegue abrir o que fica na conta. | Without signing up, your answers stay only in your browser. With an account, online saving starts turned on, and you can turn it off. The system can open what is saved in your account. | Sin registro, tus respuestas se quedan solo en tu navegador. Con cuenta, el guardado en línea viene activado y puedes desactivarlo. El sistema puede abrir lo que se guarda en tu cuenta. | Fato 6 e D9. Remove "protegida". |
| landingStoryPrivacyQuoteFoot | Sobre soberania dos dados | Sobre o controle dos seus dados | On control of your data | Sobre el control de tus datos | Glossário: "soberania dos dados". |
| landingStoryShareBody | Exporte ou envie um link protegido. Renove ou cancele conforme a conversa evoluir; o controle do acesso continua com você. | Exporte um arquivo ou, com conta, crie um link privado: só quem tem o link vê. Para encerrar, gere um novo link ou exclua o atual. | Export a file or, with an account, create a private link: only people who have the link can see it. To end sharing, make a new link or delete the current one. | Exporta un archivo o, con cuenta, crea un enlace privado: solo lo ve quien lo tiene. Para terminar, genera un enlace nuevo o elimina el actual. | Fato 4. |
| landingStoryShareQuoteFoot | Sobre reduzir ruído | Sobre evitar mensagens cruzadas | On avoiding crossed messages | Sobre evitar mensajes cruzados | "Ruído" é jargão. |
| landingStoryReviseBody | Reabra o painel quando a dinâmica mudar, ajuste respostas e mantenha o histórico útil. Consentimento contínuo pede revisão possível. | Reabra o checklist quando a dinâmica mudar e ajuste suas respostas. Consentimento contínuo pede que a revisão seja possível. | Reopen the checklist when the dynamic changes and adjust your answers. Ongoing consent needs room to revise. | Reabre el checklist cuando cambie la dinámica y ajusta tus respuestas. El consentimiento continuo pide que la revisión sea posible. | Fato 9: "histórico" só existe no plano pago, e o PO diz que não há plano pago. |
| landingStoryConversationBody | Há temas que vocês querem tocar e não sabem por onde entrar. Um registro compartilhado oferece um ponto de partida concreto, sem forçar o clima. | Há temas que vocês querem tocar e não sabem por onde entrar. Um checklist preenchido oferece um ponto de partida concreto, sem forçar o clima. | There are topics you both want to touch and do not know how to enter. A filled-in checklist gives you a concrete starting point without forcing the mood. | Hay temas que queréis tocar y no sabéis por dónde entrar. Un checklist rellenado ofrece un punto de partida concreto, sin forzar el clima. | "Registro compartilhado" sugeria um registro único dos dois. Isso não existe. |
| landingStoryMutualKicker | Sobreposição | Comparação | Comparison | Comparación | Alinha o título ao novo sentido do slide. |
| landingStoryMutualHeadline | Compare marcações reais, não suposições. | Cada um preenche o seu; vocês comparam juntos. | Each fills in their own; you compare together. | Cada uno rellena el suyo; lo comparáis juntos. | Decisão do PO e fato 5. |
| landingStoryMutualBody | Com preferências no mesmo painel, interesses em comum ficam evidentes e limites cautelosos continuam visíveis. Nada é revelado ao outro até você decidir compartilhar. | Cada pessoa preenche o próprio checklist, e vocês os comparam juntos, na conversa. O aplicativo não cruza as respostas sozinho. O outro só vê o que você decidir compartilhar. | Each person fills in their own checklist, and you compare them together in conversation. The app does not match answers on its own. The other person sees only what you choose to share. | Cada persona rellena su propio checklist y lo comparáis juntos, en la conversación. La aplicación no cruza las respuestas por sí sola. La otra persona solo ve lo que decidas compartir. | Decisão do PO e fato 5. |
| landingStoryMutualQuote | “Descobrimos sobreposições que a gente nunca tinha colocado na mesa.” | “Ao comparar nossas respostas, achamos pontos em comum que nunca tínhamos colocado na mesa.” | “Comparing our answers, we found common ground we had never put on the table.” | “Al comparar nuestras respuestas, encontramos puntos en común que nunca habíamos puesto sobre la mesa.” | Deixa claro que as pessoas compararam, e não o sistema. "Sobreposições" é jargão. |
| landingStoryMutualQuoteFoot | Sobre leituras cruzadas | Sobre comparar respostas | On comparing answers | Sobre comparar respuestas | Coerência com o slide. |
| landingStoryExperienceHeadline | Útil no primeiro mapeamento e na renegociação madura. | Útil para começar e para rever acordos antigos. | Useful for getting started and for revisiting old agreements. | Útil para empezar y para revisar acuerdos antiguos. | Jargão ("mapeamento", "renegociação madura"). |
| landingStoryExperienceBody | Se estão começando, avançam com escalas simples e ritmo calmo. Se já negociam há tempo, substituem a memória frouxa do último “sim/não/talvez” por um painel atualizável. | Se vocês estão começando, avancem com seis níveis simples e ritmo calmo. Se já conversaram antes, troquem a lembrança vaga do último combinado por um checklist que dá para atualizar. | If you are just starting, move with six simple levels and a calm pace. If you have talked before, replace a vague memory of your last agreement with a checklist you can update. | Si estáis empezando, avanzad con seis niveles simples y ritmo tranquilo. Si ya lo habéis hablado antes, cambiad el recuerdo vago del último acuerdo por un checklist que se puede actualizar. | D5 e voz ativa. |
| landingStoryExperienceQuoteFoot | Sobre uso recorrente | Sobre voltar ao checklist | On coming back to it | Sobre volver a él | "Recorrente" é termo de marketing. |
| landingFeatureModesTagline | Guiado, clássico ou visão ampla. | Por etapas, folha compacta ou página única. | Step by step, compact sheet, or single page. | Por etapas, hoja compacta o página única. | Fato 7. |
| landingFeatureModesBody | Prefira passos curtos quando quiser foco, ou o painel inteiro quando precisar de panorama. As respostas são as mesmas; muda só o caminho. | Prefira passos curtos quando quiser foco, ou a página inteira quando quiser ver tudo. As respostas são as mesmas; muda só o caminho. | Choose short steps when you want focus, or the whole page when you want to see everything. Your answers are the same; only the path changes. | Prefiere pasos cortos cuando quieras concentrarte, o la página entera cuando quieras verlo todo. Las respuestas son las mismas; solo cambia el camino. | Jargão ("panorama", "painel"). |

### 1.3 Landing: chave nova

| chave | pt-BR | en-US | es-ES | motivo |
|---|---|---|---|---|
| landingStoryQuotesNote | Os depoimentos desta página são fictícios e servem só como exemplo. | The testimonials on this page are fictional and serve only as examples. | Los testimonios de esta página son ficticios y sirven solo como ejemplo. | D6 e decisão do PO: uma nota única abaixo do carrossel. |

### 1.4 SEO (`pages/seo/*.json`)

Título = prefixo + " — Kink Consent Manager". A coluna "Chars" mostra o total do título e, entre parênteses, o prefixo. Todas as contagens ficam dentro dos limites.

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo |
|---|---|---|---|---|---|
| seoLandingDescription | Monte seu checklist BDSM com limites, desejos e acordos. Consentimento claro, privacidade com criptografia, gratuito, com PDF e compartilhamento fácil. | Monte seu checklist BDSM com limites, desejos e acordos. Privado: sem conta, fica só no seu aparelho. Use livremente, exporte em PDF e compartilhe por link. | Build your BDSM checklist of limits, desires and agreements. Private: with no account, it stays on your device. Use it freely, export to PDF, share by link. | Crea tu checklist BDSM con límites, deseos y acuerdos. Privado: sin cuenta, se queda en tu dispositivo. Úsalo libremente, exporta a PDF y comparte por enlace. | Decisão do PO: "criptografia" e "gratuito" saem, "privado" entra. Chars: pt 156, en 154, es 157. |
| seoChecklistStartTitle | Lista de kinks: sim, não, talvez — Kink Consent Manager | Monte sua lista de limites e kinks — Kink Consent Manager | Fill out your kink and limits list — Kink Consent Manager | Completa tu lista de kinks y límites — Kink Consent Manager | D5. Chars: pt 57, en 57, es 59. |
| seoChecklistStartDescription | Escolha o modo e preencha sua lista de kinks e limites com sim, não ou talvez. Gratuito, com criptografia, salvamento seguro, PDF e compartilhamento. | Preencha sua lista de limites e kinks pelo modo que preferir, com seis níveis de resposta. Sem cadastro, fica no seu aparelho. Exporte em PDF ou compartilhe. | Pick a mode and fill out your kink and limits list, with six answer levels. No account needed; it stays on your device. Export to PDF or share. | Elige el modo y completa tu lista de kinks y límites, con seis niveles de respuesta. Sin cuenta, se queda en tu dispositivo. Exporta a PDF o comparte. | D5 e decisão do PO. Chars: pt 157, en 143, es 150. |
| seoAboutDescription | Conheça o Kink Consent Manager: um checklist BDSM gratuito para conversar sobre limites e consentimento, com privacidade, criptografia, PDF e compartilhamento. | Conheça o Kink Consent Manager, checklist BDSM para conversar sobre limites e consentimento. Use sem cadastro e sem plano pago. Com conta, salve on-line. | Meet Kink Consent Manager, a BDSM checklist for talking about limits and consent. Use it with no account and no paid plan. Save online with an account. | Conoce Kink Consent Manager, un checklist BDSM para hablar de límites y consentimiento. Úsalo sin cuenta y sin plan de pago. Con cuenta, guarda en línea. | Decisões do PO sobre preço e criptografia. Chars: pt 153, en 151, es 152. |
| seoHelpDescription | Tire dúvidas sobre como preencher seu checklist de limites e consentimento, salvar com criptografia, exportar em PDF e compartilhar com privacidade e segurança. | Tire dúvidas sobre como preencher o checklist de limites, salvar na sua conta, exportar em PDF e compartilhar por link, com respostas simples e diretas. | Get answers on filling out your limits checklist, saving it to your account, exporting to PDF and sharing by link, in plain and direct language. | Resuelve tus dudas sobre cómo completar tu checklist de límites, guardarlo en tu cuenta, exportarlo a PDF y compartirlo por enlace, con respuestas claras. | Remove "criptografia" e "segurança", que são promessas. Chars: pt 152, en 144, es 156. |
| seoDownloadTitle | Baixe seu checklist de limites — Kink Consent Manager | Instale o checklist de limites — Kink Consent Manager | Install your limits checklist — Kink Consent Manager | Instala tu checklist de límites — Kink Consent Manager | Fato 11: não há download de app, nem em PDF (en-US atual). Chars: pt 53, en 52, es 54. |
| seoDownloadDescription | Baixe o app e leve seu checklist de limites e consentimento para onde for. Gratuito, com privacidade, criptografia, exportação em PDF e compartilhamento seguro. | Instale o Kink Consent Manager no celular ou no computador, direto pelo navegador, e leve seu checklist com você. Use sem cadastro e sem plano pago. | Install Kink Consent Manager on your phone or computer from your browser and take your checklist with you. Use it with no account and no paid plan. | Instala Kink Consent Manager en tu móvil u ordenador directamente desde el navegador y lleva tu checklist contigo. Úsalo sin cuenta y sin plan de pago. | Fatos 11 e 12 (o link abre para qualquer pessoa com o link, não só parceiros). Chars: pt 148, en 147, es 151. |
| seoPrivacyTitle | Privacidade e criptografia dos dados — Kink Consent Manager | Política de Privacidade e seus dados — Kink Consent Manager | Privacy Policy and your data — Kink Consent Manager | Política de Privacidad y tus datos — Kink Consent Manager | Decisão do PO sobre criptografia. Chars: pt 59, en 51, es 57. |
| seoPrivacyDescription | Veja como o Kink Consent Manager protege seus dados: criptografia, controle sobre o que você salva ou compartilha e privacidade em cada etapa do checklist. | Veja como cuidamos dos seus dados. Sem conta, as respostas ficam só no seu navegador. Com conta, ficam salvas nela e o sistema consegue abri-las. | See how we look after your data. With no account, your answers stay only in your browser. With an account, they are saved there and the system can open them. | Descubre cómo cuidamos tus datos. Sin cuenta, tus respuestas se quedan solo en tu navegador. Con cuenta, se guardan en ella y el sistema puede abrirlas. | D9 e coerência com a Privacidade. Chars: pt 145, en 157, es 153. |
| seoTermsDescription | Leia os Termos de Uso do Kink Consent Manager, o checklist gratuito de limites e consentimento, com regras claras sobre privacidade e compartilhamento. | Leia os Termos de Uso do Kink Consent Manager: regras claras sobre uso do serviço, conta, privacidade e compartilhamento, em linguagem simples. | Read the Terms of Use of Kink Consent Manager: clear rules on using the service, your account, privacy and sharing, written in plain language. | Lee los Términos de Uso de Kink Consent Manager: reglas claras sobre el uso del servicio, tu cuenta, la privacidad y cómo compartir, en lenguaje sencillo. | Remove "gratuito" e (en/es) "encryption/cifrado". Chars: pt 143, en 142, es 154. |

Chaves de SEO mantidas, pois já atendem aos limites e não têm o problema:
- `seoLandingTitle`: 56, 51 e 56 caracteres.
- `seoAboutTitle`: 57, 50 e 58.
- `seoHelpTitle`: 55, 54 e 56.
- `seoTermsTitle`: 60, 59 e 52 (es-ES é "Términos de Uso del checklist").

### 1.5 Chaves mantidas na landing (sem mudança nas 3 culturas)

- `landingHeroHeadline`, `landingHeroSub`, `landingCtaSignIn`, `landingCtaChecklist`.
- `landingFeaturesKicker`, `landingFeaturesHeadline`, `landingFeaturesLead`.
- `landingFeatureLimitsTitle`, `landingFeaturePrivacyTitle`, `landingFeaturePrivacyTagline`.
- `landingFeatureExportTitle`, `landingFeatureExportTagline`.
- `landingFeatureExportPanel` ("PDF · Backup · Link" e "PDF · Copia · Enlace", mantida por falta de espaço).
- `landingStepsKicker`, `landingStepsHeadline`, `landingStep1Title`, `landingStep2Title`, `landingStep3Title`.
- `landingPrivacyKicker`, `landingPrivacyHeadline`, `landingPrivacyLink`.
- As 4 chaves `landingStoryCarousel*`.
- `landingStoryProblemKicker`, `landingStoryProblemHeadline`, `landingStoryProblemBridge`.
- `landingStoryStructureKicker`, `landingStoryStructureHeadline`, `landingStoryStructureQuote`, `landingStoryStructureQuoteFoot`, `landingStoryStructureBridge`.
- `landingStoryPrivacyKicker`, `landingStoryPrivacyQuote`, `landingStoryPrivacyBridge`.
- `landingStoryShareKicker`, `landingStoryShareHeadline`, `landingStoryShareQuote`, `landingStoryShareBridge`.
- `landingStoryReviseKicker`, `landingStoryReviseHeadline`, `landingStoryReviseQuote`, `landingStoryReviseQuoteFoot`, `landingStoryReviseBridge`.
- `landingStoryConversationKicker`, `landingStoryConversationHeadline`, `landingStoryConversationQuote`, `landingStoryConversationQuoteFoot`, `landingStoryConversationBridge`.
- `landingStoryMutualBridge`.
- `landingStoryExperienceKicker`, `landingStoryExperienceQuote`, `landingStoryExperienceBridge`.
- `landingFeatureModesTitle`.
- `landingFeatureNegotiateTitle`, `landingFeatureNegotiateTagline`, `landingFeatureNegotiateBody`, `landingFeatureNegotiatePanel`.

---

## 2. Chaves novas, HTML, TS, specs e `index.html`

### 2.1 Chave nova e mudanças de código

**Chave nova:** `landingStoryQuotesNote`, em `pages/landing/{pt-BR,en-US,es-ES}.json`. Os textos estão na seção 1.3.

**HTML.** Em `landing-story-band.component.html`, dentro de `.landing-section__inner`, logo depois de `</app-card-carousel>`, acrescentar:

```html
<p class="landing-story__note" data-testid="landing-story-quotes-note">
  {{ 'landingStoryQuotesNote' | schemaTranslate: 'ui' }}
</p>
```

- Estilo em `landing-story-band.component.scss`: texto pequeno e discreto, centralizado, com contraste AA.
- A nota fica sempre visível, fora do slide. Assim ela vale para todas as citações, em qualquer slide.

**TS.** Em `landing-story-band.component.ts`, `speechForSlide`: quando o slide tem `quoteKey`, acrescentar `this.i18n.translateUi('landingStoryQuotesNote')` ao final de `joinInfoSpeechParts`. Quem ouve a citação em voz alta também ouve o aviso de que é fictícia.

**Specs.**
- No spec de `landing-story-band` (conferir se existe; senão, criar no padrão AAA e 4+1), cobrir a nota renderizada e o `data-testid`.
- Cobrir também o texto lido em voz alta com a nota para slides com citação.
- `landing-page.component.spec.ts` usa textos mockados e não quebra com a mudança dos JSON.
- `npm.cmd run check:i18n` precisa passar com a chave nova nas 3 culturas.
- `seo-routes.parity.spec.ts` confere os limites de 50 a 60 e 140 a 160. As contagens acima precisam passar.

### 2.2 Textos literais de `frontend/src/index.html` (pt-BR fixo)

O título atual não muda. Ele já é igual a `seoLandingTitle`: `Checklist BDSM e lista de limites — Kink Consent Manager`. Isso vale para `<title>`, `og:title` e `twitter:title`.

`description`, `og:description` e `twitter:description` (linhas 17, 41 e 60), iguais a `seoLandingDescription` pt-BR:

```
Monte seu checklist BDSM com limites, desejos e acordos. Privado: sem conta, fica só no seu aparelho. Use livremente, exporte em PDF e compartilhe por link.
```

`keywords` (linha 21), sem "criptografia":

```
checklist BDSM, lista de limites, kinklist, lista de kinks, consentimento, Kink Consent Manager, privacidade
```

`og:image:alt` (linha 52) e `twitter:image:alt` (linha 65), os dois iguais:

```
Kink Consent Manager: diabinho vermelho com tridente e o texto “Checklist de práticas e fetiches BDSM com consentimento”
```
O implementador deve conferir o texto contra a imagem real antes de aplicar.

JSON-LD `description` (linha 87):

```
Checklist BDSM e lista de limites para organizar desejos, práticas e acordos consensuais, com privacidade, exportação em PDF e compartilhamento por link.
```

JSON-LD `featureList` (linhas 89 a 92):

```
"Preenchimento por etapas, em folha compacta ou em página única",
"Suporte em Português (Brasil), English (US) e Español (España)",
"Sem conta, as respostas ficam só no aparelho; com conta, ficam salvas para abrir em outros aparelhos",
"Exportação em PDF; com conta, compartilhamento por link"
```

Falha de inicialização (linha 480):

```
Algo deu errado ao carregar. As respostas guardadas neste aparelho continuam lá.
```

`<noscript>` (linhas 493 a 496):

```
O Kink Consent Manager é um checklist BDSM para organizar limites, desejos e acordos com consentimento claro. Você pode usar sem cadastro e sem plano pago. Sem conta, suas respostas ficam só no aparelho, e você pode exportá-las em PDF. Ative o JavaScript do navegador para preencher o checklist.
```

`frontend/public/site.webmanifest`, `description` (arquivo único, `lang` en-US):

```
Limits and consent checklist. Private: with no account, your answers stay on your device. With an account, you can save online.
```

---

## 3. Divergências corrigidas e achados fora do escopo

### Corrigidas neste bloco

- **D5.** `landingFeatureLimitsTagline`, `landingStoryStructureBody` e `landingStoryExperienceBody` passam a dizer seis níveis. `seoChecklistStartTitle` e `seoChecklistStartDescription` saem de "sim, não, talvez" e `seoChecklistStartDescription` também diz seis níveis. Isso vale nas 3 culturas.
- **D6.** Os depoimentos ficam como citações, com uma nota única fictícia (`landingStoryQuotesNote`). `landingStoryProblemQuoteFoot` deixa de afirmar "relato frequente entre casais e dinâmicas". Os outros rodapés só trocam jargão.
- **D9 (parcial).** A landing e o SEO não dizem mais "criptografia", "cifrado" nem "protegida". Dizem que, com conta, o sistema consegue abrir o que está salvo. A correção do `privacySecLegalItemTransfers` fica na onda 1.
- **Fatos do arquivo de fatos:** itens 1, 3, 4, 5, 6, 7, 8, 9, 10, 11 e 12 (inclusive o item 3, a escala).
- **Jargão trocado:** "app", "play", "threads", "sincronize", "soberania dos dados", "link protegido/seguro" e "renove ou encerre".

### Achados fora do escopo, para registrar

- `pages/checklist/start`: `modePickerQuickStartMessage` ainda chama o modo de "clássico" nas 3 culturas, enquanto o nome na tela é "Folha compacta". É bloco B11.
- `index.html:473`: o splash em inglês, "Kneel, server…", fica fora do escopo (mascote, seção 9 do plano).
- JSON-LD `offers.price: "0"` e `isAccessibleForFree: true`: continuam verdadeiros (não há cobrança). Se o PO quiser nunca sugerir "grátis" em nenhum lugar, remover. Ver pergunta 2.
- `checklist.routes.ts:15`: rota noindex, sem revisão.
- `seo-files-generator.js`: sem texto de marketing, nada a revisar.

### Contagem aproximada de palavras

Estimativa à mão, não medida por script.

| Bloco | Antes (pt-BR) | Depois (pt-BR) |
|---|---|---|
| Landing | 842 | cerca de 855 |
| SEO | 228 | cerca de 215 |

- Em en-US e es-ES a variação é parecida.
- O pequeno aumento na landing vem da chave nova e dos fatos que antes faltavam (salvamento ligado por padrão, quem abre a cópia).
- Os títulos e as frases de botão ficaram do mesmo tamanho ou menores.

---

## 4. Perguntas ao PO

1. **Nota de depoimentos na leitura em voz alta.** A nota entra na leitura em voz alta de cada slide com citação? Recomendada: sim, para não ler a citação como se fosse real.
2. **JSON-LD com preço zero.** Manter `offers.price: "0"` e `isAccessibleForFree: true` no JSON-LD? Recomendada: manter, pois é verdadeiro e só aparece para buscadores. A decisão sobre "grátis" valeu para o texto visível.
3. **Descrição da Privacidade no Google.** A descrição de busca da Privacidade diz abertamente que "o sistema consegue abri-las". Confirma esse tom no resultado de busca, que é público? Recomendada: manter, por transparência e coerência com a Privacidade.
4. **Botão "Instalar".** Trocar "Instalar / Download" por "Instalar"? Recomendada: sim. Não há download de app, e o botão fica mais curto.

## 5. Ajustes de conferência (vencem a seção 1)

- **Conferido por script:** os textos "atuais" batem com os JSON, e os títulos e descrições de SEO estão nos limites do spec (50 a 60 e 140 a 160 caracteres) nas 3 culturas.
- **Erro de fato corrigido:** a proposta dizia que dá para "desligar o salvamento on-line". O que se desliga é o salvamento **automático**: "Salvar", concluir e exportar continuam enviando.
- **Repetição:** "o sistema consegue abri-las" aparecia em 3 pontos da landing. Fica só em `landingPrivacyBody`, ao lado do link para a Política de Privacidade.

| chave | pt-BR novo | en-US novo | es-ES novo |
|---|---|---|---|
| landingFeaturePrivacyBody | Sem conta, suas respostas ficam só no seu navegador. Com conta, ficam salvas para abrir em outros aparelhos. Você pode desligar o salvamento automático. | Without an account, your answers stay only in your browser. With an account, they are saved so you can open them on other devices. You can turn automatic saving off. | Sin cuenta, tus respuestas se quedan solo en tu navegador. Con cuenta, se guardan para abrirlas en otros dispositivos. Puedes desactivar el guardado automático. |
| landingStoryPrivacyBody | Sem cadastro, suas respostas ficam só no navegador. Com conta, o salvamento automático vem ligado, e você pode desligá-lo quando quiser. | Without signing up, your answers stay only in your browser. With an account, automatic saving is on by default, and you can turn it off anytime. | Sin registro, tus respuestas se quedan solo en tu navegador. Con cuenta, el guardado automático viene activado y puedes desactivarlo cuando quieras. |
| landingFeatureExportBody | Gere PDF, imagem, planilha ou backup. Com conta, crie um link privado e encerre quando quiser. Quem tiver o link vê seu checklist. | Create a PDF, image, spreadsheet, or backup. With an account, create a private link and end it whenever you want. Anyone with the link can see your checklist. | Genera PDF, imagen, hoja de cálculo o copia de seguridad. Con cuenta, crea un enlace privado y ciérralo cuando quieras. Quien tenga el enlace ve tu checklist. |

## 6. Ajuste pedido pelo PO em 19/12/2026 (vale sobre as seções anteriores)

O checklist é de práticas e fetiches BDSM, com acordos consentidos. "Desejos" saiu dos textos abaixo, nos 3 idiomas.

- `landingHeroSub`: "Checklist privado de práticas e fetiches BDSM, com limites e acordos consentidos — no aparelho ou na conta. Conversas mais claras, sem improviso."
- `landingStep2Body`: começa com "Marque práticas, fetiches e limites no seu ritmo."
- `landingFeatureNegotiateBody`: começa com "Use as práticas e os limites já marcados".
- `seoLandingDescription` e `index.html`: "Checklist BDSM de práticas e fetiches, com limites e consentimento. Privado: sem conta, fica só no seu aparelho. Exporte em PDF e compartilhe por link."
- Imagem de compartilhamento: "Checklist de práticas e fetiches BDSM com consentimento".
