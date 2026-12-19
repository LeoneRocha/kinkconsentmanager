# Proposta da onda 4 (Sobre, Ajuda e Download)

Não alterei arquivos. Os rótulos citados vêm dos JSON atuais das telas. As exceções estão na seção 4 e nas perguntas.

Convenções do texto:
- Aspas curvas “ ” em pt-BR e en-US, e « » em es-ES.
- Nenhum texto usa "criptografia", "seguro", "anônimo" ou "grátis". "Segurança da conta" aparece só como rótulo literal da tela de perfil.
- Nenhum texto diz o número de temas.
- Nenhuma lei é citada, então não há "Citações a conferir".

## 1. Tabelas por página

### 1.1 Sobre (`pages/info/about`)

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo |
|---|---|---|---|---|---|
| aboutPageSubtitle | Um registro privado de limites, desejos e acordos — para quem quer negociar com objetividade. | Um checklist de práticas e fetiches BDSM para registrar seus limites e conversar com clareza e consentimento. | A checklist of BDSM practices and fetishes to record your limits and talk with clarity and consent. | Un checklist de prácticas y fetiches BDSM para registrar tus límites y hablar con claridad y consentimiento. | Simplificação. Tira "acordos", que lembra contrato (roadmap). Tira "privado" absoluto, porque com conta o sistema consegue abrir as respostas. |
| aboutMissionBody | O Kink Consent Manager é um aplicativo de consentimento para pessoas que exploram kink e dinâmicas íntimas. Queremos um lugar discreto onde limites e preferências fiquem legíveis, revisáveis e sob controle de quem os registra — longe da confusão de anotações soltas e threads infinitas. | O Kink Consent Manager é um aplicativo de consentimento para pessoas que exploram kink e dinâmicas íntimas. Queremos oferecer um lugar discreto para você registrar seus limites e preferências, reler quando quiser e manter tudo sob o seu controle. Assim, você deixa de depender de anotações soltas e de conversas sem fim. | Kink Consent Manager is a consent app for people who explore kink and intimate dynamics. We want to offer a discreet place to record your limits and preferences, read them again, and keep everything under your control. That way, you no longer depend on scattered notes and endless chats. | Kink Consent Manager es una aplicación de consentimiento para personas que exploran el kink y las dinámicas íntimas. Queremos ofrecerte un lugar discreto para registrar tus límites y preferencias, releerlos cuando quieras y mantener todo bajo tu control. Así dejas de depender de notas sueltas y de conversaciones interminables. | Simplificação. A frase única de 45 palavras vira três. Sai "threads" e "legíveis, revisáveis". |
| aboutToolsBody | Modos de preenchimento, escalas de sim/talvez/não, armazenamento local por padrão, sincronização opcional e exportação ou links protegidos. Serve tanto para um primeiro mapeamento quanto para renegociar acordos que já existem. | Você escolhe como preencher: por etapas, em folha compacta ou em página única. Cada prática tem seis níveis de resposta, de “não se aplica” a favorito. Sem conta, suas respostas ficam só no navegador. Com conta, ficam salvas para abrir em outros aparelhos, e o sistema também consegue abri-las. Você baixa uma cópia ou, com conta, cria um link para compartilhar. | You choose how to fill it in: step by step, on a compact sheet, or on a single page. Each practice has six answer levels, from “not applicable” to favorite. Without an account, your answers stay only in your browser. With an account, they are saved so you can open them on other devices, and our system can open them too. You can download a copy or, with an account, create a link to share. | Eliges cómo rellenar: por etapas, en hoja compacta o en página única. Cada práctica tiene seis niveles de respuesta, de “no aplica” a favorito. Sin cuenta, tus respuestas se quedan solo en tu navegador. Con cuenta, se guardan para abrirlas en otros dispositivos, y el sistema también puede abrirlas. Puedes descargar una copia o, con cuenta, crear un enlace para compartir. | Correção de fato D5 (escala de 6 níveis, não "sim/talvez/não"). Corrige "links protegidos" e "sincronização opcional". Sai o jargão "mapeamento" e "sincronização". |
| aboutPracticeBody | Priorizamos comunicação explícita e um ambiente sóbrio, sem pressão de performance. Se você está começando ou já negocia há anos, o painel ajuda a manter confiança e clareza ao longo do tempo. | Acreditamos em conversa clara e em um ambiente sóbrio, sem pressão. Se você está começando ou já negocia há anos, o Kink Consent Manager deixa o combinado à vista e fácil de rever. | We believe in clear conversation and a sober space with no pressure. Whether you are starting out or have negotiated for years, Kink Consent Manager keeps what you agreed in view and easy to revisit. | Creemos en la conversación clara y en un entorno sobrio, sin presión. Tanto si empiezas como si negocias desde hace años, Kink Consent Manager deja lo acordado a la vista y fácil de revisar. | Simplificação. Tira "performance". Troca a promessa de resultado ("mantém confiança") por um efeito concreto. Tira "o painel", que a tela chama de outra forma (ver seção 4). |
| aboutSeePrivacyCta | Ler política de privacidade | Ler Política de Privacidade | Read Privacy Policy | Leer Política de Privacidad | Padroniza com o rótulo da Ajuda e com o título da página. |

Chaves mantidas no Sobre:
- `aboutPageTitle`
- `aboutMissionTitle`
- `aboutToolsTitle`
- `aboutPracticeTitle`
- `aboutClosing`
- `aboutSeeLandingCta`
- `aboutSeeHelpCta`
- `aboutMeetMascotCta`

O Sobre atual não contém "futuras novidades". Esse trecho existe só na Ajuda, então não há nada a remover no Sobre.

### 1.2 Ajuda (`pages/info/help`)

Ordem final das seções, com as novas marcadas:
1. fill
2. account
3. social (nova)
4. recovery
5. profile (nova)
6. share
7. delete (nova)
8. a11y
9. contact (cartão fixo)

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo |
|---|---|---|---|---|---|
| helpPageSubtitle | Tudo o que você precisa para preencher, salvar e compartilhar seu checklist de forma simples. | Passo a passo para preencher, salvar e compartilhar seu checklist. | Step-by-step help to fill out, save, and share your checklist. | Guía paso a paso para rellenar, guardar y compartir tu checklist. | Simplificação. "Tudo o que você precisa" é absoluto. "Llenado" é América Latina, e es-ES usa "rellenar". |
| helpSecFillTitle | 1. Como preencher e salvar | 1. Como preencher e salvar | 1. How to fill out and save | 1. Cómo rellenar y guardar | Só en e es mudam, para ficar no formato "como faço?". |
| helpSecFillBody | Escolha um modo de preenchimento e marque suas respostas no seu ritmo. Sem entrar em uma conta, o rascunho fica salvo apenas no seu aparelho. Com uma conta conectada, o salvamento automático protege suas respostas na nuvem. | Abra o menu “Checklist” e escolha como preencher: por etapas, em folha compacta ou em página única. Sem conta, suas respostas ficam só neste navegador. Com conta, o salvamento automático vem ligado e guarda suas respostas nela. Você pode desligá-lo em “Salvamento automático (on-line)”. Mesmo desligado, “Salvar”, concluir e exportar continuam salvando na conta. “Apagar preenchimento” limpa suas respostas; com conta, apaga também a cópia on-line e desliga o link. | Open the “Checklist” menu and choose how to fill it in: step by step, on a compact sheet, or on a single page. Without an account, your answers stay only in this browser. With an account, automatic saving is on and keeps your answers there. You can turn it off with “Automatic save (online)”. Even when it is off, “Save”, finishing, and exporting still save to your account. “Erase responses” clears your answers; with an account, it also deletes the online copy and turns off your link. | Abre el menú «Checklist» y elige cómo rellenar: por etapas, en hoja compacta o en página única. Sin cuenta, tus respuestas se quedan solo en este navegador. Con cuenta, el guardado automático viene activado y guarda tus respuestas en ella. Puedes desactivarlo en «Guardado automático (en línea)». Aunque esté desactivado, «Guardar», terminar y exportar siguen guardando en tu cuenta. «Borrar respuestas» limpia tus respuestas; con cuenta, también borra la copia en línea y desactiva el enlace. | Correção de fato. Faltava o interruptor do salvamento on-line e o que continua salvando. "Protege na nuvem" vira "salva na conta". Inclui o efeito de "Apagar preenchimento" (coerente com Privacidade e Landing). |
| helpSecAccountTitle | 2. Por que criar uma conta on-line | 2. Como criar uma conta | 2. How to create an account | 2. Cómo crear una cuenta | Formato "como faço?". |
| helpSecAccountBody | Com cadastro você pode salvar e sincronizar seu checklist para acessar de outros aparelhos, além de liberar o compartilhamento seguro por link e acompanhar futuras novidades, como checklists e contratos personalizados. | Com conta, suas respostas ficam salvas nela, e você as abre em outros aparelhos. O sistema consegue abrir o que está salvo na conta. No menu, escolha “Entrar” e, ao lado de “Não tem cadastro?”, escolha “Clique aqui”. Informe login, e-mail e senha e escolha “Criar conta”. | With an account, your answers are saved in it, so you can open them on other devices. Our system can open what is saved in your account. In the menu, choose “Log in” and, next to “Don't have an account?”, choose “Click here”. Enter a username, email, and password, then choose “Create account”. | Con una cuenta, tus respuestas se guardan en ella y puedes abrirlas en otros dispositivos. Nuestro sistema puede abrir lo que está guardado en la cuenta. En el menú, elige «Iniciar sesión» y, junto a «¿No tienes cuenta?», elige «Haz clic aquí». Indica usuario, correo electrónico y contraseña y elige «Crear cuenta». | Remove "futuras novidades" e "checklists e contratos personalizados" (roadmap). Remove "seguro" e "sincronizar". Diz que o sistema consegue abrir o que está na conta. |
| helpSecRecoveryTitle | 3. Ativação e recuperação de senha | 4. Ativar a conta e recuperar a senha | 4. Activating your account and recovering your password | 4. Activar la cuenta y recuperar la contraseña | Renumeração e formato "como faço?". |
| helpSecRecoveryBody | Após criar sua conta, clique no link enviado para o seu e-mail para ativá-la. Se esquecer a senha, peça uma senha temporária usando o mesmo e-mail do cadastro e troque-a por uma nova. | Se você criou a conta com e-mail, clique no link de ativação que enviamos. Ele vale por 24 horas; depois disso, peça outro em “Reenviar link de ativação”. Se esquecer a senha, escolha “Esqueci minha senha” e peça uma senha temporária com o mesmo e-mail. Ela vale por 30 minutos. Use-a para criar uma nova senha. Se você entra só com Google ou Microsoft, veja a seção 3. | If you created your account with an email, click the activation link we sent you. It is valid for 24 hours; after that, ask for another one with “Resend activation link”. If you forget your password, choose “Forgot my password” and request a temporary password using the same email. It is valid for 30 minutes. Use it to set a new password. If you only sign in with Google or Microsoft, see section 3. | Si creaste la cuenta con correo electrónico, haz clic en el enlace de activación que te enviamos. Es válido durante 24 horas; después, pide otro con «Reenviar enlace de activación». Si olvidas la contraseña, elige «Olvidé mi contraseña» y pide una contraseña temporal con el mismo correo. Es válida durante 30 minutos. Úsala para crear una contraseña nueva. Si solo entras con Google o Microsoft, consulta la sección 3. | Decisão 7 (24 horas e 30 minutos, conforme `appsettings.json`). Limita ao e-mail, porque Google e Microsoft não têm esse fluxo. |
| helpSecShareTitle | 4. Compartilhar ou baixar uma cópia | 6. Exportar e compartilhar | 6. Exporting and sharing | 6. Exportar y compartir | Renumeração e rótulo igual à tela. |
| helpSecShareBody | Na tela de Exportar você pode baixar uma cópia do seu checklist (imagem, PDF, planilha ou arquivo para backup) ou gerar um link de compartilhamento seguro, que pode ser renovado ou cancelado a qualquer momento. | Quando terminar, escolha “Exportar” e depois “Visualização Moderna” ou “Visualização Clássica”. Depois, baixe uma cópia com “Baixar em imagem”, “Baixar PDF”, “Imprimir”, “Baixar Excel” ou “Baixar CSV”. Para guardar um backup, use “Exportar JSON”. Com conta e checklist completo salvo on-line, use “Gerar link de compartilhamento”. Quem tiver o endereço vê seu checklist, sem conta e sem senha. O link mostra um nome e se atualiza com as respostas que você salva; a parte do perfil, se incluída, é uma cópia fixa. Para encerrar, escolha “Excluir link” ou “Gerar novo link”. | When you finish, choose “Export”, then “Modern View” or “Classic View”. Then download a copy with “Download image”, “Download PDF”, “Print”, “Download Excel”, or “Download CSV”. For a backup, use “Export JSON”. With an account and a complete checklist saved online, use “Generate share link”. Anyone with the address can see your checklist, with no account and no password. The link shows a name and updates with the answers you save; if you include your profile, that part is a fixed copy. To stop sharing, choose “Delete link” or “Generate new link”. | Cuando termines, elige «Exportar» y después «Vista Moderna» o «Vista Clásica». Después, descarga una copia con «Descargar imagen», «Descargar PDF», «Imprimir», «Descargar Excel» o «Descargar CSV». Para guardar una copia de respaldo, usa «Exportar JSON». Con cuenta y un checklist completo y guardado en línea, usa «Generar enlace para compartir». Quien tenga la dirección ve tu checklist, sin cuenta ni contraseña. El enlace muestra un nombre y se actualiza con las respuestas que guardas; si incluyes tu perfil, esa parte es una copia fija. Para dejar de compartir, elige «Eliminar enlace» o «Generar nuevo enlace». | Correção de fato. Faltavam CSV e imprimir. "Link seguro" some, porque o link é público: quem tem o endereço vê. "Renovado ou cancelado" vira os botões reais. Explica nome e cópia fixa do perfil. |
| helpSecA11yTitle | 5. Idioma, tema e acessibilidade | 8. Idioma, tema e acessibilidade | 8. Language, theme, and accessibility | 8. Idioma, tema y accesibilidad | Só renumeração. |
| helpSecA11yBody | No menu superior você alterna o idioma (português do Brasil, inglês ou espanhol), escolhe o tema visual que preferir e ativa recursos de acessibilidade como leitura em voz alta, legendas, alto contraste e texto ampliado. | No menu superior, você troca o idioma (português do Brasil, inglês ou espanhol), escolhe o tema visual e abre as opções de acessibilidade. Lá você ativa leitura em voz alta, legendas, alto contraste, texto maior e “Reduzir animações”. | Use the top bar to switch language (Brazilian Portuguese, English, or Spanish), pick your visual theme, and open the accessibility options. There you can turn on read-aloud, live captions, high contrast, larger text, and “Reduce motion”. | En la barra superior puedes cambiar el idioma (portugués de Brasil, inglés o español), elegir el tema visual y abrir las opciones de accesibilidad. Allí activas lectura en voz alta, subtítulos en vivo, alto contraste, texto más grande y «Reducir animaciones». | Acrescenta "Reduzir animações", que faltava. Não diz o número de temas (decisão 9). |
| helpSecContactTitle | 6. Contato e suporte | 9. Contato e suporte | 9. Contact and support | 9. Contacto y soporte | Só renumeração. O cartão continua o último. |
| helpSecSocialTitle | — | 3. Como entrar com Google ou Microsoft | 3. How to sign in with Google or Microsoft | 3. Cómo entrar con Google o Microsoft | Chave nova (decisão 6). |
| helpSecSocialBody | — | Na tela “Entrar na sua conta”, use o botão do Google ou “Continuar com Microsoft”. Essa conta não tem e-mail nem senha guardados aqui. Se esse for seu único jeito de entrar e você perder o acesso a ele, perde também sua conta no Kink Consent Manager. Para evitar isso, abra o “Perfil” e veja “Contas vinculadas”. Se aparecer a opção de vincular outro provedor, use-a para ter uma segunda forma de entrar. | On the “Sign in to your account” screen, use the Google button or “Continue with Microsoft”. This account has no email or password saved here. If this is your only way to sign in and you lose access to it, you also lose your Kink Consent Manager account. To avoid that, open “Profile” and check “Linked accounts”. If you see an option to link another provider, use it to have a second way to sign in. | En la pantalla «Inicia sesión en tu cuenta», usa el botón de Google o «Continuar con Microsoft». Esta cuenta no tiene correo ni contraseña guardados aquí. Si es tu única forma de entrar y pierdes el acceso a ella, también pierdes tu cuenta de Kink Consent Manager. Para evitarlo, abre «Perfil» y consulta «Cuentas vinculadas». Si aparece la opción de vincular otro proveedor, úsala para tener una segunda forma de entrar. | Chave nova. Baseada em `authExternalPrivacyNotice` e `authForgotExternalNote`, sem a palavra "anônimo". O botão do Google é desenhado pelo Google, então não o cito entre aspas. |
| helpSecProfileTitle | — | 5. Como preencher seu perfil | 5. How to fill in your profile | 5. Cómo rellenar tu perfil | Chave nova. |
| helpSecProfileBody | — | Com conta, abra o ícone de usuário no topo e escolha “Perfil”. Informe um nome de exibição e ao menos um papel, preencha o que quiser e escolha “Salvar perfil”. Em “Respostas padrão do checklist”, você deixa respostas prontas para os próximos checklists e as revisa antes de valerem. Seus interesses só aparecem em links e exportações se você marcar essa opção. | With an account, open the user icon at the top and choose “Profile”. Enter a display name and at least one role, fill in whatever you like, and choose “Save profile”. In “Default checklist answers”, you can prepare answers for your next checklists and review them before they count. Your interests only appear in links and exports if you choose that option. | Con cuenta, abre el icono de usuario en la parte superior y elige «Perfil». Indica un nombre para mostrar y al menos un rol, rellena lo que quieras y elige «Guardar perfil». En «Respuestas predeterminadas del checklist» puedes dejar respuestas preparadas para tus próximos checklists y revisarlas antes de que cuenten. Tus intereses solo aparecen en enlaces y exportaciones si marcas esa opción. | Chave nova. Corrige D3: os interesses do perfil só vão ao link ou à exportação por escolha da pessoa. Atenção: em es-ES o rótulo «Guardar perfil» hoje está em inglês na tela (seção 4 e pergunta 2). |
| helpSecDeleteTitle | — | 7. Como apagar sua conta | 7. How to delete your account | 7. Cómo eliminar tu cuenta | Chave nova. Resolve D1 do ponto de vista da Ajuda. |
| helpSecDeleteBody | — | Abra o ícone de usuário no topo e escolha “Perfil”. Em “Segurança da conta”, escolha “Apagar conta”. Siga as instruções da tela: confirme com sua senha (ou entre de novo com o Google ou a Microsoft) e escolha “Apagar definitivamente”. Isso apaga sua conta, seu perfil, seus checklists e seus links, e não dá para desfazer. Só o registro do seu aceite dos Termos continua guardado, como prova. | Open the user icon at the top and choose “Profile”. Under “Account security”, choose “Delete account”. Follow the instructions on screen: confirm with your password (or sign in again with Google or Microsoft) and choose “Delete permanently”. This deletes your account, profile, checklists, and links, and it cannot be undone. Only the record of your acceptance of the Terms is kept, as proof. | Abre el icono de usuario en la parte superior y elige «Perfil». En «Seguridad de la cuenta», elige «Eliminar cuenta». Sigue las instrucciones de la pantalla: confirma con tu contraseña (o vuelve a entrar con Google o Microsoft) y elige «Eliminar definitivamente». Esto elimina tu cuenta, tu perfil, tus checklists y tus enlaces, y no se puede deshacer. Solo se conserva, como prueba, el registro de tu aceptación de los Términos. | Chave nova. Os rótulos e o texto do aceite conferem com `profile.account.delete.*`. |

Chaves mantidas na Ajuda:
- `helpPageTitle`
- `helpSeePrivacyCta`
- `helpSecContactBody`, porque já diz "e-mail de suporte" sem prometer prazo
- `helpSecContactEmailCta`

O contato com o suporte (decisão 6) já existe como o cartão final. Não criei chave nova para ele, só o renumerei para 9.

### 1.3 Download (`pages/download`)

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo |
|---|---|---|---|---|---|
| downloadPageLead | Escolha como instalar. Apps nativos em breve; no Chrome, já funciona como app. | Instale o app pelo navegador e abra o checklist direto da tela inicial do seu aparelho. | Install the app from your browser and open the checklist straight from the home screen of your device. | Instala la app desde el navegador y abre el checklist directamente desde la pantalla de inicio de tu dispositivo. | Decisão 1: sai "Apps nativos em breve". Não há plano documentado. |
| downloadCompatLabel | Instalar modo compatibilidade | Instalar o app pelo navegador | Install the app from your browser | Instalar la app desde el navegador | Decisão 4. Sai o jargão. |
| downloadCompatMeta | Pelo Google Chrome | No Chrome ou no Edge | In Chrome or Edge | En Chrome o Edge | Correção de fato. O botão dispara a instalação no Chrome e no Edge (`pwa-install.service.ts`). |
| downloadCompatBody | Funciona como um app, pelo Chrome: ícone na tela inicial, sem loja. Ao tocar, abre a instalação do navegador. | O app ganha um ícone no seu aparelho e abre em janela própria, sem passar por loja. Ao tocar no botão, o navegador abre a instalação. O app precisa de internet para abrir. | The app gets an icon on your device and opens in its own window, with no store. When you tap the button, your browser starts the installation. The app needs internet to open. | La app tiene un icono en tu dispositivo y se abre en su propia ventana, sin pasar por una tienda. Al tocar el botón, el navegador inicia la instalación. La app necesita internet para abrirse. | Não existe service worker nem modo offline. A última frase evita que a pessoa espere "funciona sem internet". |
| downloadChromeHintTitle | Instalar pelo Chrome | Instalar pelo menu do navegador | Install from your browser menu | Instalar desde el menú del navegador | O aviso aparece em qualquer navegador sem o pedido de instalação, inclusive Safari. |
| downloadChromeHintBody | No menu do Chrome (⋮), escolha Instalar app ou Adicionar à tela inicial. Pronto — abre em janela própria. | Abra o menu do navegador (⋮ no Chrome) e escolha “Instalar app” ou “Adicionar à tela inicial”. O nome da opção pode variar. No iPhone, siga os passos do Safari nesta página. | Open your browser menu (⋮ in Chrome) and choose “Install app” or “Add to Home screen”. The option name may vary. On iPhone, follow the Safari steps on this page. | Abre el menú del navegador (⋮ en Chrome) y elige «Instalar aplicación» o «Añadir a la pantalla de inicio». El nombre de la opción puede variar. En iPhone, sigue los pasos de Safari de esta página. | Os nomes dos itens variam por versão. Aponta para o bloco do iPhone. |
| downloadChromeHintToast | Use o menu do Chrome para instalar o app. | Use o menu do navegador para instalar o app. | Use your browser menu to install the app. | Usa el menú del navegador para instalar la app. | Coerência com o aviso acima. |
| downloadIphoneTitle | — | Instalar no iPhone | Install on iPhone | Instalar en iPhone | Chave nova (decisão 3). |
| downloadIphoneStep1 | — | Abra esta página no Safari. | Open this page in Safari. | Abre esta página en Safari. | Chave nova. |
| downloadIphoneStep2 | — | Toque em “Compartilhar” (o quadrado com uma seta para cima). Se não aparecer, abra o menu da página, na barra do endereço. | Tap “Share” (the square with an arrow pointing up). If you don't see it, open the page menu in the address bar. | Toca «Compartir» (el cuadrado con una flecha hacia arriba). Si no aparece, abre el menú de la página, en la barra de direcciones. | Chave nova. |
| downloadIphoneStep3 | — | Escolha “Adicionar à Tela de Início” e toque em “Adicionar”. | Choose “Add to Home Screen”, then tap “Add”. | Elige «Añadir a pantalla de inicio» y toca «Añadir». | Chave nova. Os nomes do iOS não estão no repositório (pergunta 1). |

Chaves mantidas no Download:
- `downloadPageTitle`
- `downloadAlreadyInstalled`
- `downloadInstallAccepted`

## 2. Chaves novas e chaves a remover

**Chaves novas: 10**
- Ajuda: `helpSecSocialTitle`, `helpSecSocialBody`, `helpSecProfileTitle`, `helpSecProfileBody`, `helpSecDeleteTitle`, `helpSecDeleteBody`
- Download: `downloadIphoneTitle`, `downloadIphoneStep1`, `downloadIphoneStep2`, `downloadIphoneStep3`

**Chaves a remover do Download: 6, nas 3 culturas**
- `downloadIosLabel`
- `downloadAndroidLabel`
- `downloadComingSoon`
- `downloadReviewsTitle`
- `downloadReviewsLead`
- `downloadReviewsPlaceholderMeta`

Confirmei por busca no repositório, sem `node_modules`. Esses nomes só aparecem em:
- `download-page.component.html`, `.ts` e `.spec.ts`
- os 3 JSON de `pages/download`
- o documento de fatos da onda 4

Não aparecem em outra tela, em `common`, em SEO, na Landing nem em mensagens da API.

O Download passa de 16 para 14 chaves e a Ajuda de 16 para 22. O Sobre continua com 13.

Decisão 2 (avaliações): as 4 caixas com 5 estrelas são só marcadores ("Em breve"). Não há prova no repositório de avaliações reais, então a seção sai inteira.

## 3. O que muda por arquivo

Todos os caminhos ficam em `c:\git\kinkconsentmanager\frontend\src\`.

**`app/features/info/pages/help-page/help-page.component.ts`**
- Reordenar e ampliar o array `sections`:
  - fill, account
  - `social`: ícone `fa-solid fa-right-to-bracket`, `helpSecSocialTitle` e `helpSecSocialBody`
  - recovery
  - `profile`: ícone `fa-solid fa-id-card`
  - share
  - `delete`: ícone `fa-solid fa-trash`
  - a11y
- O cartão de contato continua fora do array, como último.
- Sem outra mudança. `speechForSection` já lê título e corpo, então a leitura em voz alta cobre as seções novas, com `testId` `help-read-social`, `help-read-profile` e `help-read-delete`.

**`help-page.component.html`**
- Nenhuma mudança. O `@for` renderiza as seções novas.
- Índice e âncoras: não recomendo índice, porque são 9 cartões curtos. Âncoras (`id` por seção) ficam para quando houver link vindo de outra tela.

**`help-page.component.spec.ts`**
- Incluir as chaves novas no `setTranslation`.
- Trocar `helpSecContactTitle` de "6. Contato e suporte" para "9. Contato e suporte".
- Trocar `toHaveLength(6)` por 9.
- Conferir a ordem dos `data-section-id`: fill, account, social, recovery, profile, share, delete, a11y, contact.
- Conferir os `testid` de leitura `help-read-social`, `help-read-profile` e `help-read-delete`, depois de ativar a leitura.

**`app/features/info/pages/about-page/*`**
- HTML e TS sem mudança.
- O spec lê o `pt-BR.json` real com `toContain`, então passa sozinho. Não renomear nem remover chaves.

**`app/features/download/pages/download-page/download-page.component.html`**
- Remover os dois `li` desabilitados (`download-android-soon` e `download-ios-soon`). O `ul` fica só com o item do botão de instalar.
- Remover a `<section class="download-reviews">` inteira.
- Acrescentar, depois do `@if (showChromeHint())`, um bloco:
  - `<section class="download-iphone" data-testid="download-iphone" aria-labelledby="download-iphone-title">`
  - `h2#download-iphone-title`
  - `<app-read-aloud-button testId="download-read-iphone">`
  - `<ol>` com 3 `<li>`: `downloadIphoneStep1`, `Step2` e `Step3`
- Opcional: trocar o ícone `fa-brands fa-chrome` do botão por um ícone genérico (por exemplo `fa-solid fa-download`), já que o texto agora diz "Chrome ou Edge".

**`download-page.component.ts`**
- Remover `reviewSlots` e `speechForReviews()`.
- Em `speechForOptions()`, tirar `downloadAndroidLabel`, `downloadIosLabel` e os dois `downloadComingSoon`.
- Criar `speechForIphone()`: título mais os 3 passos.

**`download-page.component.scss`**
- Remover `.download-reviews*` e `.download-review*`.
- Acrescentar `.download-iphone`, `__title` e `__steps`, reaproveitando o visual de `.download-page__chrome-hint` (borda à esquerda e fundo `--kcm-surface-subtle`).

**`download-page.component.spec.ts`**
- Atualizar as traduções do fixture (sem as chaves removidas, com as 4 novas).
- Reescrever o 1º teste:
  - os `data-testid` dentro de `.download-page__options` são só `download-chrome-install`;
  - `download-android-soon`, `download-ios-soon` e `download-reviews-soon` não existem;
  - o texto não contém "Em breve";
  - o texto contém "Instalar o app pelo navegador" e "Instalar no iPhone";
  - a lista do iPhone tem 3 itens.
- No 3º teste, trocar a checagem de `download-read-reviews` por `download-read-iphone`.

**Fora do frontend**
- `docs/README.md` linha 78 diz 3 temas (o código tem 4). A redação nova não cita o número, então o ajuste é só de documentação, depois.
- `docs/README.md` repete o roadmap ("checklists e contratos personalizados"). O texto público não o cita mais.

**Validação:** `npm.cmd run check:i18n`, `npm.cmd run test:ci` e `npm.cmd run build:prod`.

## 4. Divergências corrigidas e achados fora do escopo

**Divergências corrigidas**
- **D5 (Sobre):** a escala "sim/talvez/não" vira 6 níveis, de "não se aplica" a favorito.
- **D3 (parcial, na Ajuda):** o link e a exportação só incluem os interesses do perfil por escolha da pessoa.
- **D1 (do ponto de vista da Ajuda):** a Ajuda agora ensina a apagar a conta pelo próprio perfil. Não é mais "escreva ao suporte".
- **Itens 2 a 11 do documento de fatos:** todos resolvidos nos textos acima, e nenhum texto promete uso sem internet.
- **Decisão 8 ("Painel"):**
  - A tela mostra "Painel" no menu em pt-BR (`navPanel`), "Dashboard" em en-US e "Panel" em es-ES.
  - O título da página é "Painel Inicial" (pt-BR), "Dashboard" (en-US) e "Panel Inicial" (es-ES).
  - Divergência: em pt-BR o botão "Voltar ao Dashboard" (`backToDashboard`) e `navDashboard` ainda dizem "Dashboard".
  - Nenhum texto desta proposta cita o Painel, para não depender dessa inconsistência. O único uso era "o painel ajuda" no Sobre, que virou o nome da marca.
  - Recomendo trocar `backToDashboard` para "Voltar ao Painel" na onda 6.

**Achados fora do escopo**
1. **Perfil em es-ES com rótulos em inglês.** Em `pages/profile/es-ES.json`, estas chaves estão em inglês e a Ajuda em es-ES as cita:
   - `title` ("Your profile")
   - `saveButton` ("Save profile")
   - `displayNameLabel`, `rolesHint` e várias outras
2. **Exportar em es-ES.** `shareLabelField` está como "Label" e `shareExpiresField` como "Expiration".
3. **`navDownload`.**
   - Em pt-BR é "Download" e em es-ES "Descargar".
   - A Landing usa "Instalar".
   - Sugiro alinhar na onda 6.
4. **`common.privacyNotice` (pt-BR).** Diz "seus dados são protegidos com criptografia". Isso contradiz o plano (a seção 8 da Privacidade) e a regra de não usar a palavra. Entra na onda 6 (rodapé e textos gerais).
5. **`exportSubtitle` (pt-BR).** Diz "100% no seu dispositivo", uma promessa absoluta. Entra na onda 5.
6. **es-ES do checklist.** Usa "Llenado Rápido" e "llenado", enquanto a Landing e esta proposta usam "rellenar".
7. **Modos de preenchimento.**
   - A tela tem 4 modos: Preenchimento Rápido (marcado "Recomendado"), por etapas, folha compacta e página única.
   - Sobre, Ajuda e Landing citam 3.
   - Não é falso, mas é incompleto.
8. **Duplicação no Download.** O rótulo `download-options-label` repete o `h1` ("Leve o checklist com você"). É pequeno e não mexi.
9. **"Feedback" no rodapé.**
   - O canal de sugestões é exclusivo para convidados, com senha de convite.
   - O link só aparece se `supportFeedback.enabled`.
   - Por isso a Ajuda não o cita.
10. **Os prazos de 24 horas e 30 minutos** vêm de `appsettings.json` (`LinkExpirationHours` e `TemporaryPasswordExpirationMinutes`). Se a produção sobrescrever esses valores, os textos precisam acompanhar.

## 5. Perguntas ao PO (só as que bloqueiam)

1. **Nomes do iPhone.**
   - Usei de memória "Compartilhar" e "Adicionar à Tela de Início" em pt-BR, "Share" e "Add to Home Screen" em en-US, e "Compartir" e "Añadir a pantalla de inicio" em es-ES.
   - Os nomes do iOS não estão no repositório. Eles mudam entre versões do iOS, e não pude conferi-los.
   - Opção recomendada: conferir em um iPhone, nos 3 idiomas, antes de publicar.
2. **Rótulos em inglês no perfil em es-ES.**
   - A Ajuda em es-ES manda tocar em «Guardar perfil», mas a tela mostra "Save profile".
   - Opção recomendada: o `implementador` traduz, nesta onda, só `profile.title` ("Tu perfil") e `profile.saveButton` ("Guardar perfil"). Os demais rótulos ficam para a onda 5.
   - Se você não quiser, a Ajuda em es-ES deve citar «Save profile», o que fica estranho.

## 6. Contagem de palavras

Os números de pt-BR "antes" vêm do plano. Os "depois" são contagem manual aproximada (±5%) das propostas, com as chaves mantidas incluídas. Não tenho ferramenta de contagem. En e es são estimados a partir do pt-BR: en é cerca de 5% menor e es cerca de 5% maior. Esses dois valores são estimativas.

| Página | pt-BR antes | pt-BR depois | en-US depois (estimado) | es-ES depois (estimado) |
|---|---|---|---|---|
| Sobre | 164 | cerca de 200 | cerca de 190 | cerca de 210 |
| Ajuda | 256 | cerca de 580 | cerca de 550 | cerca de 610 |
| Download | 110 | cerca de 142 | cerca de 135 | cerca de 150 |

O crescimento da Ajuda (cerca de +320 palavras) tem dois motivos:
- as 3 seções novas pedidas pelo PO, com cerca de 190 palavras;
- os rótulos exatos da tela nas seções que já existiam.

O Download também ficou um pouco maior, pelos passos do iPhone.

Cada frase tem no máximo 25 palavras. A mais longa tem 24: a do link na seção de exportar.

## 7. Conferência depois do redator (19/12/2026)

Os ajustes abaixo já estão aplicados nas tabelas da seção 1.

- **`helpSecSocialBody`:** o texto dizia que perder o acesso ao Google ou à Microsoft é sempre perder a conta. O perfil só permite vincular o outro provedor quando `multipleLinks` está ligado (hoje vem desligado), então o texto manda ver se a opção aparece. Criar senha não é possível nessas contas (`AccountService` devolve `Account.PasswordNotSet`).
- **`helpSecRecoveryBody`:** a última frase repetia a mesma afirmação e passou a apontar para a seção 3.
- **`downloadIphoneStep2`:** no Safari mais novo, "Compartilhar" pode ficar dentro do menu da página. O passo cobre os dois casos.
- **Pergunta 1:** os nomes "Compartilhar", "Adicionar à Tela de Início" e "Adicionar", e os equivalentes em inglês e espanhol, batem com o resumo do guia do iPhone no site da Apple. A leitura foi automática, sem citação literal; falta conferir em um aparelho.
- **Rótulos citados:** conferidos por script nos JSON das 3 culturas. Só «Guardar perfil» (es-ES) não existe na tela (pergunta 2).

### Pergunta 3: aviso errado na tela de perfil

`account.linkedAccounts.deleteWarningAlternative` manda "crie uma senha" para não perder a conta, mas contas só do Google ou da Microsoft não podem criar senha. Recomendação: corrigir nesta onda.

| chave | pt-BR novo | en-US novo | es-ES novo |
|---|---|---|---|
| account.linkedAccounts.deleteWarningAlternative | Para manter a conta, cancele agora e mantenha ao menos um provedor vinculado. | To keep the account, cancel now and keep at least one provider linked. | Para conservar la cuenta, cancela ahora y mantén al menos un proveedor vinculado. |

## 8. Decisão do PO em 19/12/2026 (vale sobre as seções anteriores)

Os apps para Android e iOS serão feitos no futuro. Por isso **ficam na tela** os dois botões desabilitados ("Em breve") e a seção de avaliações, com as 6 chaves que a seção 2 mandava remover. Valem os demais textos novos e o passo a passo do iPhone. O Download fica com 20 chaves.

O ícone do Chrome também fica no botão de instalar, porque essa primeira opção é voltada para o Chrome.
