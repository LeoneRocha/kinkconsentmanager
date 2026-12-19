# Onda 2 (B2 Termos de Uso): proposta do redator (Fable, 18/12/2026)

Nenhum arquivo foi alterado. A proposta cobre as 47 chaves de `pages/info/terms`, a chave nova `termsLastUpdated` e as 6 chaves de aceite de `pages/auth`, nas 3 culturas.

**Antes de aplicar:**
- Os textos não usam HTML, `{{ }}` nem links.
- Aspas tipográficas: “ ” em pt-BR e en-US, « » em es-ES. Nenhuma precisa de escape no JSON.
- **Leitura em voz alta:** os parênteses "(18+)" saíram dos títulos. Os corpos terminam em ponto final, não em dois-pontos. O `joinSpeechParts` (`terms-content.component.ts`) junta as partes com ". ", então a leitura sai com ".." (já acontece hoje). A correção é de código: tirar a pontuação final de cada parte antes de juntar.

## 1. Tabela de propostas

### Cabeçalho, data e resumo

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `seeTermsCta` | sem mudança | sem mudança | sem mudança | — |
| `termsPageTitle` | sem mudança | sem mudança | sem mudança | — |
| `termsPageSubtitle` | Regras claras e diretas para você usar o Kink Consent Manager com segurança e consentimento. | Clear, simple rules for using Kink Consent Manager safely and with consent. | Reglas claras y directas para que uses Kink Consent Manager con seguridad y consentimiento. | Simplificação; marca e "você" |
| `termsLastUpdated` (**NOVA**) | Última atualização: 18 de dezembro de 2026 | Last updated: December 18, 2026 | Última actualización: 18 de diciembre de 2026 | Decisão 4: só a data, sem versão |
| `termsSummaryTitle` | sem mudança | sem mudança | sem mudança | — |
| `termsSummaryBody` | O Kink Consent Manager é só para adultos, com 18 anos ou mais. É uma ferramenta para apoiar a conversa sobre limites e preferências, sempre com consentimento. Ele não substitui orientação jurídica, médica ou psicológica. Um checklist também nunca substitui o consentimento contínuo na vida real. O que você cria é seu. Use o serviço de forma legal e respeitosa. | Kink Consent Manager is only for adults aged 18 or older. It is a tool to support conversations about boundaries and preferences, always with consent. It does not replace legal, medical, or psychological advice. A checklist also never replaces ongoing consent in real life. What you create is yours. Use the service lawfully and respectfully. | Kink Consent Manager es solo para personas adultas, de 18 años o más. Es una herramienta para apoyar la conversación sobre límites y preferencias, siempre con consentimiento. No sustituye el asesoramiento legal, médico ni psicológico. Un checklist tampoco sustituye nunca el consentimiento continuo en la vida real. Lo que creas es tuyo. Usa el servicio de forma legal y respetuosa. | Uma ideia por frase; as 3 culturas dizem "psicológica" |

### Seção 1: aceite e idade

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecEligibilityTitle` | 1. Aceite dos Termos e idade mínima de 18 anos | 1. Accepting these Terms and minimum age of 18 | 1. Aceptación de los Términos y edad mínima de 18 años | Sem parênteses; "elegibilidade" virou palavra comum |
| `termsSecEligibilityBody` | Ao acessar ou usar o Kink Consent Manager, você concorda com as condições abaixo. | By visiting or using Kink Consent Manager, you agree to the conditions below. | Al entrar en Kink Consent Manager o usarlo, aceptas las siguientes condiciones. | **D7** |
| `termsSecEligibilityItemAcceptance` | Aceite: usar o serviço significa que você aceita estes Termos de Uso. Se você criar uma conta, vamos pedir que confirme esse aceite. A Política de Privacidade explica como cuidamos dos seus dados. Se não concordar, não use o serviço. | Acceptance: using the service means you accept these Terms of Use. If you create an account, we will ask you to confirm this. Our Privacy Policy explains how we handle your data. If you do not agree, please do not use the service. | Aceptación: usar el servicio significa que aceptas estos Términos de Uso. Si creas una cuenta, te pediremos que confirmes esa aceptación. Nuestra Política de Privacidad explica cómo cuidamos tus datos. Si no estás de acuerdo, no uses el servicio. | Decisão 3: só os Termos são aceitos. **Reduz o alcance** da cláusula (seção 3) |
| `termsSecEligibilityItemAge` | Idade mínima: o serviço é só para pessoas com 18 anos ou mais. Se a lei do seu país exigir uma idade maior, vale a idade maior. | Minimum age: the service is only for people aged 18 or older. If the law in your country sets a higher age, the higher age applies. | Edad mínima: el servicio es solo para personas de 18 años o más. Si la ley de tu país exige una edad mayor, se aplica esa edad mayor. | "jurisdição" → "lei do seu país"; sem dizer que verificamos |
| `termsSecEligibilityItemCapacity` | Sua declaração: ao usar o serviço, você declara que tem a idade mínima e que pode, perante a lei, aceitar estes Termos por conta própria. | Your statement: by using the service, you confirm that you meet the minimum age and are legally able to accept these Terms on your own. | Tu declaración: al usar el servicio, declaras que tienes la edad mínima y que la ley te permite aceptar estos Términos por tu cuenta. | "capacidade legal" explicada |

### Seção 2: o que é o serviço

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecServiceTitle` | 2. O que é o serviço e um aviso sobre consentimento | 2. What the service is, and a note on consent | 2. Qué es el servicio y un aviso sobre el consentimiento | Simplificação |
| `termsSecServiceBody` | Entenda para que serve a ferramenta e quais são os limites dela. | Here is what this tool is for, and where its limits are. | Entiende para qué sirve la herramienta y cuáles son sus límites. | Simplificação |
| `termsSecServiceItemPurpose` | Ferramenta de conversa: o Kink Consent Manager ajuda adultos, de comum acordo, a organizar, registrar, exportar e compartilhar preferências, limites e combinados. | A tool for conversation: Kink Consent Manager helps consenting adults organize, record, export, and share their preferences, boundaries, and agreements. | Herramienta para conversar: Kink Consent Manager ayuda a personas adultas, de mutuo acuerdo, a organizar, registrar, exportar y compartir preferencias, límites y acuerdos. | "adultos consensuais" e "protocolos" trocados |
| `termsSecServiceItemNotAdvice` | Não é orientação profissional nem contrato: o checklist, os arquivos exportados e os links servem só para informar e apoiar a conversa. Eles não são um contrato com valor legal. Também não são orientação médica, jurídica ou terapêutica. | Not professional advice and not a contract: checklists, exported files, and shared links only help you share information and talk. They are not a legally binding contract. They are also not medical, legal, or therapeutic advice. | No es asesoramiento profesional ni un contrato: los checklists, los archivos exportados y los enlaces compartidos solo sirven para informar y apoyar la conversación. No son un contrato con valor legal. Tampoco son asesoramiento médico, legal ni terapéutico. | Mesmo alcance; levar ao advogado |
| `termsSecServiceItemConsent` | Consentimento contínuo, que pode ser retirado: cada resposta vale só para o momento em que foi marcada. Na vida real, o consentimento precisa ser sempre informado, entusiasmado e contínuo. Ele pode ser retirado a qualquer momento, não importa o que esteja marcado no checklist. | Ongoing consent that can be withdrawn: each answer only applies to the moment you marked it. In real life, consent must always be informed, enthusiastic, and ongoing. It can be withdrawn at any time, no matter what the checklist says. | Consentimiento continuo, que se puede retirar: cada respuesta solo vale para el momento en que la marcaste. En la vida real, el consentimiento debe ser siempre informado, entusiasta y continuo. Se puede retirar en cualquier momento, sin importar lo que diga el checklist. | "revogável" → "pode ser retirado" |

### Seção 3: conta

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecAccountTitle` | 3. Conta, segurança e responsabilidade | sem mudança | 3. Cuenta, seguridad y responsabilidad | Ajuste mínimo |
| `termsSecAccountBody` | Criar uma conta é opcional. Se você criar uma, precisa ter alguns cuidados básicos. | Creating an account is optional. If you create one, a few basic responsibilities apply. | Crear una cuenta es opcional. Si creas una, debes tener algunos cuidados básicos. | Simplificação |
| `termsSecAccountItemOptional` | Com ou sem conta: sem conta, você pode preencher e exportar o checklist no seu aparelho. Para guardar o checklist on-line e abrir em outros aparelhos, ou para criar links, você precisa de uma conta. | With or without an account: without an account, you can fill out and export your checklist on your device. To save your checklist online and open it on other devices, or to create share links, you need an account. | Con o sin cuenta: sin cuenta, puedes completar y exportar tu checklist en tu dispositivo. Para guardar tu checklist en línea y abrirlo en otros dispositivos, o para crear enlaces para compartir, necesitas una cuenta. | "nuvem" trocada |
| `termsSecAccountItemSecurity` | Cuidado com o acesso: se você criou a conta com e-mail e senha, mantenha a senha segura. Use também um e-mail válido, para ativar a conta e recuperar a senha. Seja qual for o tipo de conta, você responde pelo que for feito nela. | Keeping access safe: if you created your account with an email and password, keep your password safe. Also use a valid email for activation and password recovery. Whatever type of account you have, you are responsible for all activity on it. | Cuidado del acceso: si creaste tu cuenta con correo y contraseña, mantén tu contraseña segura. Usa también un correo válido para activar la cuenta y recuperar la contraseña. Sea cual sea tu tipo de cuenta, respondes de todo lo que se haga en ella. | **Fato:** contas Google/Microsoft sem e-mail nem senha (obrigação diminui) |
| `termsSecAccountItemNickname` | Escolha do apelido: se quiser manter sua vida íntima separada dos seus outros perfis, pessoais ou profissionais, recomendamos usar aqui um apelido diferente. | Choosing a nickname: if you want to keep your intimate life separate from your other personal or professional profiles, we recommend using a different nickname here. | Elección del apodo: si quieres mantener tu vida íntima separada de tus otros perfiles personales o profesionales, te recomendamos usar aquí un apodo distinto. | Só recomendação |

### Seção 4: uso permitido e proibido

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecConductTitle` | 4. Uso permitido e o que é proibido | 4. Acceptable use and what is not allowed | 4. Uso aceptable y lo que está prohibido | Simplificação |
| `termsSecConductBody` | Para manter o ambiente seguro e dentro da lei, você concorda em seguir as regras abaixo. | To keep the platform safe and lawful, you agree to follow the rules below. | Para mantener un entorno seguro y legal, te comprometes a seguir estas reglas. | Itens viram frases completas; mesmo alcance |
| `termsSecConductItemMinors` | Tolerância zero com menores: não use o serviço se tiver menos de 18 anos. É proibido qualquer conteúdo que envolva exploração ou abuso de menores. | Zero tolerance for minors: do not use the service if you are under 18. Any content involving the exploitation or abuse of minors is forbidden. | Tolerancia cero con menores: no uses el servicio si tienes menos de 18 años. Está prohibido cualquier contenido relacionado con la explotación o el abuso de menores. | Frases completas |
| `termsSecConductItemPrivacy` | Respeite a privacidade dos outros: não compartilhe, publique nem espalhe o checklist, o link ou informações íntimas de outra pessoa sem o consentimento explícito dela. Não use essas informações para assediar, pressionar ou expor ninguém. | Respect other people's privacy: do not share, post, or spread another person's checklist, link, or private information without their explicit consent. Do not use this information to harass, pressure, or expose anyone. | Respeta la privacidad de los demás: no compartas, publiques ni difundas el checklist, el enlace ni la información íntima de otra persona sin su consentimiento explícito. No uses esa información para acosar, presionar ni exponer a nadie. | Saem "doxxing" e "coerção"; "indevida" saiu (seção 4) |
| `termsSecConductItemAbuse` | Proteja a plataforma: não tente invadir o sistema nem burlar as proteções de segurança, como o limite de tentativas. Não copie dados de forma automática nem atrapalhe o funcionamento do serviço. | Protect the platform: do not try to break into the system or get around security protections, such as limits on repeated attempts. Do not copy data automatically or disrupt the service. | Protege la plataforma: no intentes entrar sin permiso en el sistema ni saltarte las protecciones de seguridad, como el límite de intentos. No copies datos de forma automática ni afectes al funcionamiento del servicio. | "Limite de tentativas" agora como exemplo nas 3 culturas |
| `termsSecConductItemIllegal` | Nada ilegal: não use a plataforma para promover, facilitar ou registrar atos ilegais ou sem consentimento. | Nothing illegal: do not use the platform to promote, enable, or record illegal or non-consensual acts. | Nada ilegal: no uses la plataforma para promover, facilitar o registrar actos ilegales o sin consentimiento. | Simplificação |

### Seção 5: conteúdo, links e propriedade intelectual

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecContentTitle` | 5. Seu conteúdo, links compartilhados e direitos da plataforma | 5. Your content, shared links, and platform rights | 5. Tu contenido, enlaces compartidos y derechos de la plataforma | Simplificação |
| `termsSecContentBody` | Seus dados pertencem a você, e a estrutura da plataforma continua protegida. | Your data belongs to you, and the platform itself stays protected. | Tus datos te pertenecen, y la estructura de la plataforma sigue protegida. | Ponto final |
| `termsSecContentItemOwnership` | O conteúdo é seu: as respostas, notas e exportações que você cria continuam sendo totalmente suas. Nós não nos declaramos donos desse conteúdo. Só usamos seu conteúdo para fazer o serviço funcionar. | Your content is yours: the answers, notes, and exports you create remain fully yours. We do not claim ownership of your content. We only use it to provide the service. | Tu contenido es tuyo: las respuestas, notas y exportaciones que creas siguen siendo totalmente tuyas. No reclamamos la propiedad de tu contenido. Solo lo usamos para ofrecerte el servicio. | "titularidade" → "é seu" |
| `termsSecContentItemSharing` | Links de compartilhamento: criar um link é opcional e depende só de você. Qualquer pessoa com o link pode ver seu checklist, mesmo sem conta, mas não pode alterar nada. Se você escolher, ela também vê parte do seu perfil. Seu e-mail não aparece no link. O link deixa de funcionar quando você usa “Excluir link” ou “Gerar novo link”, ou quando acaba o prazo de validade, se você escolheu um. | Share links: creating a link is optional and entirely up to you. Anyone with the link can view your checklist, even without an account, but cannot change anything. If you choose, they can also see part of your profile. Your email does not appear in the link. The link stops working when you use “Delete link” or “Generate new link”, or when any time limit you set runs out. | Enlaces para compartir: crear un enlace es opcional y depende solo de ti. Cualquier persona con el enlace puede ver tu checklist, incluso sin cuenta, pero no puede cambiar nada. Si tú lo eliges, también verá parte de tu perfil. Tu correo no aparece en el enlace. El enlace deja de funcionar cuando usas «Eliminar enlace» o «Generar nuevo enlace», o cuando vence el plazo, si elegiste uno. | Botões reais; validade; perfil opcional. **Falta dizer que o nome de exibição ou o login sempre aparece** (fato confirmado depois) |
| `termsSecContentItemIp` | Direitos da plataforma: o código, o design, a marca e os demais elementos originais do Kink Consent Manager são protegidos pelas leis de propriedade intelectual. Eles não podem ser copiados nem redistribuídos sem autorização. | Platform rights: Kink Consent Manager's software, design, brand, and other original elements are protected by intellectual property laws. They may not be copied or redistributed without permission. | Derechos de la plataforma: el software, el diseño, la marca y los demás elementos originales de Kink Consent Manager están protegidos por las leyes de propiedad intelectual. No se pueden copiar ni redistribuir sin permiso. | **D7** |

### Seção 6: funcionamento, suspensão e encerramento

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecAvailabilityTitle` | 6. Funcionamento, suspensão e encerramento | 6. Availability, suspension, and ending access | 6. Funcionamiento, suspensión y cierre | Simplificação |
| `termsSecAvailabilityBody` | Veja o que esperar do funcionamento do serviço e como o acesso pode terminar. | What to expect from the service, and how access can end. | Qué esperar del funcionamiento del servicio y cómo puede terminar el acceso. | Simplificação |
| `termsSecAvailabilityItemAsIs` | Funcionamento: oferecemos o serviço do jeito que ele está e quando estiver disponível. Trabalhamos para que ele seja estável, mas ele pode ter falhas ou ficar fora do ar. Não garantimos que funcione sempre ou sem erros. | Availability: we offer the service as it is and when it is available. We work to keep it stable, but it may have problems or go offline. We cannot guarantee it will always work or be free of errors. | Funcionamiento: ofrecemos el servicio tal como está y cuando esté disponible. Trabajamos para que sea estable, pero puede tener fallos o quedar fuera de servicio. No garantizamos que funcione siempre ni sin errores. | Efeito prático, mesmo alcance |
| `termsSecAvailabilityItemUserTermination` | Seu direito de sair: você pode parar de usar o serviço quando quiser. Pode apagar as respostas do seu aparelho com o botão “Apagar preenchimento”. Se tiver conta, pode apagá-la no seu perfil, com o botão “Apagar conta”. Isso também apaga seu perfil, o checklist salvo na conta e seus links. A Política de Privacidade explica o que acontece com o registro do seu aceite destes Termos. | Your right to leave: you can stop using the service whenever you want. You can erase the answers on your device with the “Erase responses” button. If you have an account, you can delete it in your profile with the “Delete account” button. This also deletes your profile, the checklist saved to your account, and your links. Our Privacy Policy explains what happens to the record of your acceptance of these Terms. | Tu derecho a irte: puedes dejar de usar el servicio cuando quieras. Puedes borrar las respuestas de tu dispositivo con el botón «Borrar respuestas». Si tienes cuenta, puedes eliminarla desde tu perfil con el botón «Eliminar cuenta». Esto también borra tu perfil, el checklist guardado en tu cuenta y tus enlaces. Nuestra Política de Privacidad explica qué pasa con el registro de tu aceptación de estos Términos. | **Fato (como D1).** "Apagar preenchimento" também apaga a cópia on-line quando há conta (fato confirmado depois): ajustar na revisão |
| `termsSecAvailabilityItemEnforcement` | Suspensão por violação: temos o direito de suspender ou encerrar uma conta que desrespeite estes Termos ou coloque a segurança em risco. Isso vale também para contas ligadas a atividades ilegais ou usadas por menores de 18 anos. | Suspension for breaking the rules: we reserve the right to suspend or close an account that breaks these Terms or puts security at risk. This also applies to accounts involved in illegal activity or used by anyone under 18. | Suspensión por incumplimiento: nos reservamos el derecho de suspender o cerrar una cuenta que incumpla estos Términos o ponga en riesgo la seguridad. También se aplica a cuentas vinculadas a actividades ilegales o usadas por menores de 18 años. | Direito reservado, sem prometer processo |

### Seção 7: garantias e responsabilidade

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecLiabilityTitle` | 7. Sem garantias e limites da nossa responsabilidade | 7. No warranties and limits on our liability | 7. Sin garantías y límites de nuestra responsabilidad | Simplificação |
| `termsSecLiabilityBody` | As regras abaixo valem até onde a lei permitir. | The rules below apply as far as the law allows. | Las siguientes reglas se aplican hasta donde la ley lo permita. | Mesmo alcance |
| `termsSecLiabilityItemWarranties` | Sem garantias: não damos garantia, nem escrita nem subentendida, de que o serviço sirva para um objetivo específico. Também não garantimos que ele seja totalmente livre de erros. | No warranties: we give no warranty, written or implied, that the service will suit a particular purpose. We also do not guarantee that it will be completely free of errors. | Sin garantías: no damos ninguna garantía, ni escrita ni implícita, de que el servicio sirva para un fin concreto. Tampoco garantizamos que esté totalmente libre de errores. | Levar ao advogado |
| `termsSecLiabilityItemResponsibility` | Responsabilidade na vida real: só você responde pelas suas interações e pelos seus cuidados de segurança. Também responde pela forma como lida com riscos e pelas decisões que toma com quem se relaciona. Não respondemos por prejuízos indiretos, incidentais ou em cadeia que venham do uso da plataforma ou de atividades fora dela. | Real-life responsibility: you alone are responsible for your interactions and your safety practices. You are also responsible for how you handle risks and for the decisions you make with partners. We are not liable for indirect, incidental, or follow-on losses that come from using the platform or from activities outside it. | Responsabilidad en la vida real: solo tú respondes de tus interacciones y de tus medidas de seguridad. También respondes de cómo gestionas los riesgos y de las decisiones que tomas con tus parejas. No respondemos de daños indirectos, incidentales o en cadena que se deriven del uso de la plataforma o de actividades fuera de ella. | 3 culturas com o mesmo alcance; **levar ao advogado** |

### Seção 8: mudanças e lei

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecChangesTitle` | 8. Mudanças nestes Termos e lei que seguimos | 8. Changes to these Terms and the law we follow | 8. Cambios en estos Términos y ley que seguimos | Não promete lei do contrato nem foro |
| `termsSecChangesBody` | Podemos atualizar estes Termos quando houver novos recursos, melhorias de segurança ou mudanças na lei. A data da última atualização aparece no início destes Termos. Se mudarmos algo importante, avisaremos aqui no site. Se você tiver conta, vamos pedir que aceite a nova versão. Se continuar usando o serviço depois que a mudança passar a valer, você concorda com ela. Seguimos a Lei Geral de Proteção de Dados Pessoais do Brasil, conhecida como LGPD. Isso não tira os direitos que a lei do seu país já dá a você. | We may update these Terms when we add features, improve security, or when the law changes. The date of the last update appears at the top of these Terms. If we change something important, we will let you know here on the site. If you have an account, we will ask you to accept the new version. If you keep using the service after a change takes effect, you agree to it. We follow Brazil's General Personal Data Protection Law, known as the LGPD. This does not take away the rights that the law of your country already gives you. | Podemos actualizar estos Términos cuando añadamos funciones, mejoremos la seguridad o cambie la ley. La fecha de la última actualización aparece al principio de estos Términos. Si cambiamos algo importante, te avisaremos aquí, en el sitio. Si tienes cuenta, te pediremos que aceptes la nueva versión. Si sigues usando el servicio después de que el cambio entre en vigor, aceptas ese cambio. Seguimos la Ley General de Protección de Datos Personales de Brasil, conocida como LGPD. Esto no te quita los derechos que ya te da la ley de tu país. | Decisões 1 e 2 do PO |

### Seção 9: contato

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `termsSecContactTitle` | sem mudança | sem mudança | sem mudança | — |
| `termsSecContactBody` | Se tiver dúvidas sobre estes Termos ou precisar de ajuda, escreva para o nosso e-mail de suporte, logo abaixo. Use o mesmo e-mail para avisar sobre desrespeito a estes Termos ou sobre uso por menores de 18 anos. | If you have questions about these Terms or need help, write to our support email below. Use the same email to report someone breaking these Terms or use by someone under 18. | Si tienes dudas sobre estos Términos o necesitas ayuda, escribe a nuestro correo de soporte, que aparece abajo. Usa el mismo correo para avisar de incumplimientos de estos Términos o del uso por menores de 18 años. | "reportar violações" trocado |
| `termsSecContactEmailCta` | sem mudança | sem mudança | sem mudança | — |

### Textos de aceite (`pages/auth`)

| chave | pt-BR proposto | en-US proposto | es-ES proposto | motivo |
|---|---|---|---|---|
| `authRegisterTermsCheckboxLabel` | Li e aceito os Termos de Uso do Kink Consent Manager. | I have read and accept the Kink Consent Manager Terms of Use. | He leído y acepto los Términos de Uso de Kink Consent Manager. | Decisão 3 |
| `termsAcceptanceCheckboxLabel` | Li e aceito os Termos de Uso do Kink Consent Manager. | I have read and accept the Kink Consent Manager Terms of Use. | He leído y acepto los Términos de Uso de Kink Consent Manager. | Igual ao cadastro |
| `termsAcceptanceDialogSubtitle` | Para continuar usando seu checklist, seu perfil e os outros recursos da sua conta, leia e aceite os Termos de Uso. | To keep using your checklist, profile, and other account features, please read and accept the Terms of Use. | Para seguir usando tu checklist, tu perfil y las demás funciones de tu cuenta, lee y acepta los Términos de Uso. | Simplificação |
| `termsAcceptanceBlockedNotice` | sem mudança | sem mudança | sem mudança | — |
| `authValidationTermsRequired` | sem mudança | sem mudança | sem mudança | — |
| `termsReadLinkLabel` | Ler Termos de Uso | sem mudança | Leer Términos de Uso | Maiúsculas |

## 2. Divergências corrigidas

- **D7** em `termsSecEligibilityBody` e `termsSecContentItemIp`.
- **Exclusão da conta (como D1):** a própria pessoa apaga a conta pelo perfil; saiu o "apagar checklist on-line", que não tem botão próprio.
- **"revogue ou troque"** → "Excluir link"/"Gerar novo link"; validade opcional incluída.
- **Perfil no link (D3)** citado.
- **E-mail e senha** só para contas criadas com e-mail.
- **Aviso de mudanças:** decisão 1 do PO. **Lei:** LGPD, sem foro (decisão 2).

## 3. Levar ao especialista e ao advogado

1. **Cláusulas de exoneração** (`ItemWarranties`, `ItemResponsibility`): podem ser limitadas pela lei do consumidor. As 3 culturas foram igualadas pelo alcance do en-US. Conferir também "não é contrato com valor legal" ao lado do fato de que os próprios Termos são um contrato.
2. **Idade sem verificação** (LGPD art. 14; RGPD art. 8.1 só como contexto).
3. **Suspensão sem processo** (direito declarado, sem aviso nem recurso).
4. **Checkbox marcado sozinho ao rolar até o fim em `/terms/accept`** (`terms-acceptance-page.component.ts:93-109`): enfraquece o consentimento "inequívoco" (LGPD art. 5º, XII). Recomendação técnica: rolar até o fim só libera a caixa, sem marcá-la.
5. **Lei e foro:** a LGPD não é a lei que rege o contrato; por isso o título diz "lei que seguimos". Foro e lei do consumidor de quem mora fora do Brasil ficam com o advogado.
6. **Aceite por uso contínuo** para quem usa sem conta e nunca clicou em aceitar.
7. **Guarda do aceite depois de apagar a conta:** os Termos só remetem à Privacidade. **Publicar as ondas 1 e 2 juntas.** Base legal: LGPD art. 16; prazo com o advogado.
8. **Fim do "aceite da Política de Privacidade"** (decisão 3): a Privacidade passa a ser só informação.
9. **Consentimento específico e destacado para dado sensível (LGPD art. 11, I):** o checklist trata de vida sexual, e nem o checkbox nem os Termos trazem um consentimento específico para isso. **Ponto mais importante para o especialista.**

## 4. Itens que podem ser lidos como obrigação nova (o PO decide)

1. `termsSecConductItemPrivacy`: perdeu "indevida". Alternativa com o alcance exato: "…ou expor alguém de forma indevida" / "…or expose anyone improperly" / "…ni exponer a nadie de forma indebida".
2. `termsSecConductItemAbuse`: "limite de tentativas" é só exemplo; pode sair.
3. `termsSecChangesBody`: "vamos pedir que aceite a nova versão" é compromisso nosso. Confirmar que o `TermsConsentHelper` roda em todos os caminhos antes de uma futura `V1_1_0` (o mapper tem `V1_0_0` fixo em `MapHasAcceptedCurrentTerms`).
4. `termsSecContactBody`: orientação, não dever.
5. `termsSecEligibilityItemAcceptance`: descreve o fluxo existente.

## 5. Perguntas ao PO

1. **Link da Privacidade no cadastro:** não existe hoje. Opção: chave nova `privacyReadLinkLabel` ("Ler Política de Privacidade" / "Read Privacy Policy" / "Leer Política de Privacidad") e botão no `auth-register-form` (HTML e spec).
2. **Confirmar 18+ no checkbox?** Ex.: "Li e aceito os Termos de Uso e confirmo que tenho 18 anos ou mais".
3. **Onde fica `termsLastUpdated`:** fora do bloco `@if (!embedded())`, para aparecer também no leitor do cadastro e em `/terms/accept`. Mesmo formato de `privacyLastUpdated`; trocar pela data real de publicação.
4. **"Seu e-mail não aparece no link":** manter?

## 6. Citações não usadas

- CDC (cláusulas abusivas): fora da seção 11.4.
- "Lei nº 13.709/2018": conferida, mas deixada fora para a leitura em voz alta.
- Marco Civil, art. 15: fora, como manda a seção 11.3.

## 7. Contagem de palavras

| Cultura | Antes | Depois |
|---|---|---|
| pt-BR | 859 | ~1.144 |
| en-US | ~809 | ~1.135 |
| es-ES | ~860 | ~1.150 |

O texto cresce ~33% (correções de fato, frases divididas e a marca por extenso). Todas as frases têm até 25 palavras.

**Para o implementador:** nenhum spec lê o JSON dos Termos. Só `termsLastUpdated` exige mudar o HTML e o TS do `terms-content` e o spec; os 10 cards continuam.
