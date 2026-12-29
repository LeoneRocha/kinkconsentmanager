# KinkConsentManager — Visão de Negócio, Funcionalidades e Roadmap

O **KinkConsentManager** é uma plataforma *privacy-first* de gestão de limites, preferências e consentimento informado para práticas consensuais (BDSM, dinâmicas D/s e acordos entre parceiros). Este documento apresenta o propósito do projeto, as funcionalidades de negócio, as regras que o sistema garante, a jornada da pessoa usuária e o roadmap de evolução do produto.

> Detalhes técnicos de stack, pacotes, portas, testes e containers ficam em [README-TECNICO.md](./README-TECNICO.md). Camadas de software e contratos de arquitetura ficam em [ARCHITECTURE.md](./ARCHITECTURE.md#11-funcionalidades-de-negócio).

---

## Sobre o Projeto e Proposta de Valor

Conversas sobre desejos, curiosidades, limites rígidos, limites flexíveis, protocolos de segurança e *aftercare* costumam acontecer de forma dispersa, em planilhas improvisadas ou textos soltos que expõem a privacidade dos envolvidos. O **KinkConsentManager** resolve esse problema transformando o alinhamento de consentimento em uma experiência estruturada, acessível, visual e segura.

### Pilares do Produto

- **Privacidade em primeiro lugar (*Privacy-First*):** o uso principal do checklist funciona **100% no navegador**, sem exigir cadastro nem enviar respostas para servidores externos. A sincronização na nuvem e o compartilhamento por link são totalmente opcionais (*opt-in*).
- **Comunicação clara e padronizada:** na Mínima e na Completa, as práticas avaliáveis usam a escala de 6 níveis; na Simplificada, Não, Talvez ou Sim. Todas suportam perspectiva dupla (*Dual-Role*), evitando ambiguidades sobre o que a pessoa quer dar, receber ou evitar.
- **Portabilidade total:** o preenchimento pode ser salvo localmente com criptografia, exportado em múltiplos formatos visuais ou tabulares e restaurado entre aparelhos via arquivo JSON.
- **Inclusão e alcance global:** interface e questionário disponíveis em 3 idiomas (`pt-BR`, `en-US`, `es-ES`), 3 temas visuais e recursos de acessibilidade audiovisual, mantendo as respostas preservadas independentemente do idioma ou tema escolhido.

---

## Funcionalidades de Negócio (Entregues)

### 1. Checklist Estruturado de Limites e Consentimento

O núcleo do sistema é um questionário dinâmico orientado a metadados estáveis, o que garante consistência entre preenchimento, visualização, exportação e troca de idioma.

- **Escala da Mínima e da Completa (6 níveis):**
  1. **Não se aplica / Não responder** (`not_applicable`) — práticas fora do contexto ou papel da pessoa, ou que ela prefere não responder;
  2. **Limite rígido** (`hard_limit`) — inegociável, não deve ser ultrapassado;
  3. **Limite flexível** (`soft_limit`) — exige conversa prévia, cuidado ou condições específicas;
  4. **Interesse / Curiosidade** (`curious`) — vontade de explorar ou conhecer melhor; não é um sim e ainda pede conversa;
  5. **Gosto** (`enjoy`) — prática bem-vinda e confortável;
  6. **Favorito** (`favorite`) — prática de maior preferência.
- **Escala da Simplificada:** os botões são **Não**, **Talvez** e **Sim** (níveis 1, 3 e 4). O 0 não aparece como botão de resposta; ele é gravado pelo **Pular** e aparece junto ao papel como “Não respondido”. No Rápido, o botão fica ao lado do Próximo, grava 0 em todos os papéis da pergunta e avança (atalho `S`). No Guiado, no Clássico e na Página Única, há um só botão no rodapé, que grava 0 em **todas as perguntas visíveis, inclusive as já respondidas**: no Guiado, as do passo atual, e avança; no Clássico e na Página Única, as dos grupos abertos, sem sair da página. Com busca ou filtro, só muda o que está na tela. Se tudo o que é visível já estiver pulado, o botão limpa e não avança; sem nada visível, fica desabilitado. A revisão final não tem Pular. Nos quatro modos, Não, Talvez e Sim ficam na mesma linha.
- **Perspectiva Dual-Role e Papel Geral:** conforme o tema, a pessoa pode responder separando papéis — *Dar* vs. *Receber*, *Top* vs. *Bottom*, *Em Mim* vs. *No(a) Parceiro(a)* — ou em papel geral. Em todos os modos de preenchimento, o nome do papel tem um botão (ícone de informação ou o ícone do papel) com tooltip e, ao clicar ou tocar, a explicação do papel; *Top* e *Bottom* descrevem quem faz e quem recebe a ação, sem implicar *Dom* ou *Sub*.
- **Três edições:** a **Mínima** (51 perguntas, 9 grupos), a **Simplificada** (222 perguntas de escala, projeção da Completa, 11 grupos) e a **Completa** (241 perguntas, 14 grupos, das quais 222 de escala, com práticas de nicho). A Completa contém as perguntas da Mínima. A Simplificada não tem arquivo próprio: reaproveita o catálogo da Completa e fica só com as perguntas de escala. A escolha é feita no passo 1 da tela do checklist ([Explore e escolha da edição](#explore-e-escolha-da-edição)).
- **Formatos de questão e apoio informativo:** além da matriz de escala, o checklist contempla escolha única, múltipla escolha, campo de texto curto (como *safewords*, alergias e gatilhos). A escolha única tem opções próprias de cada pergunta e ícone informativo com explicação de cada prática. Nas perguntas sem escala, a pessoa também pode marcar "Não se aplica" ou "Prefiro não responder" ([OpcoesDeRecusa](./Features/done/OpcoesDeRecusa/README.md)).

#### Grupos temáticos por edição

A Mínima tem 9 grupos, a Simplificada 11 e a Completa 14. A Simplificada omite os grupos que só têm escolha ou texto. A ordem de exibição pode variar conforme o idioma.

| Grupo | Mínima | Simplificada | Completa |
| ----- | :----: | :----------: | :------: |
| Segurança, Saúde e Aftercare | 4 | — | 9 |
| Materiais e instrumentos preferidos | 2 | — | 2 |
| Afeto, Preliminares e Geral | 7 | 16 | 16 |
| Atos sexuais | — | 20 | 20 |
| Atração física e fantasia | — | — | 8 |
| Bondage e Contenção | 8 | 23 | 23 |
| Cenas de roleplay | — | 20 | 20 |
| Dominação, Submissão e Poder (D/s) | 7 | 39 | 39 |
| Fluidos corporais | — | 15 | 15 |
| Grupo, exibição e voyeurismo | — | 15 | 15 |
| Impact Play | 6 | 14 | 14 |
| Práticas de Borda e Alto Risco (RACK) | 4 | 15 | 15 |
| Sensação e Dor Consensual | 7 | 20 | 20 |
| Vestimenta, Fetiche e Brinquedos | 6 | 25 | 25 |
| **Total de perguntas** | **51** | **222** | **241** |

#### Explore e escolha da edição

No Preenchimento Rápido, cada papel tem um ícone na cor do tema. O ícone vem do grupo de perguntas, e uma pergunta pode ter o seu próprio. Algumas perguntas de escolha e texto, como safeword, cuidados posteriores e alergias, também mostram um ícone ao lado do título.

A barra de progresso mostra onde a pessoa está: recua ao voltar, enquanto o número de respondidas não muda.

Com conta, o modo de preenchimento é salvo junto das respostas: o escolhido mais recentemente vale nos outros aparelhos. Nas perguntas de escolha única, clicar de novo na opção marcada desmarca (no Preenchimento Rápido, também). O sistema de safeword e a proteção e saúde sexual aceitam mais de uma opção, por exemplo uma palavra e um sinal não verbal.

A tela **Explore** (`/explore`; o endereço antigo `/dashboard` redireciona para ela) tem a seção **Ferramentas** com o cartão **Checklist**: "Escolher edição" e um botão direto, "Começar no Preenchimento Rápido" ou, com preenchimento em andamento, "Continuar" no modo que a pessoa usava. Em `/checklist`, a pessoa escolhe a edição e depois como preencher. Há um preenchimento em uso por vez, com o selo "Em uso" e o progresso.

| Situação | O que o passo 2 oferece |
| -------- | ----------------------- |
| Nada iniciado | Começar no modo sugerido para o aparelho |
| Edição marcada é a em uso | Continuar no último modo usado (sem registro, o sugerido para o aparelho), ou Iniciar novo |
| Mínima ou Simplificada em uso e Completa marcada | Migrar e continuar (mantém as respostas, sem volta) ou Iniciar novo |
| Qualquer outra troca de edição | Começar do zero na edição marcada, com confirmação |

### 2. Quatro Modos de Preenchimento

O sistema adapta a experiência de resposta ao momento e à preferência de cada pessoa, sempre sobre o mesmo conteúdo e progresso compartilhado:

- **Preenchimento Rápido (Bom no celular):** uma pergunta por vez, com atalhos de teclado (números para escolher, `0` para limpar; com o foco nas opções de escolha única, as setas mudam de opção), ideal para avançar com agilidade no celular ou computador. Nas perguntas de escala com dois papéis (Dar e Receber, Em Mim e Em Parceiro(a/e), Top e Bottom), os dois lados aparecem juntos: `1` a `6` respondem o primeiro, `Q W E R T Y` o segundo e `0` limpa os dois, com confirmação antes. Na Simplificada, `1` a `3` e `Q W E` respondem Não, Talvez ou Sim, e `S` pula (grava 0 e avança; se a pergunta já estiver pulada, limpa e não avança). Avança quando os dois têm resposta; no celular em pé, um lado fica aberto por vez. A resposta que completa o checklist abre a tela "Checklist concluído!", em qualquer pergunta; é só nela que ficam "Revisar respostas" e "Exportar". Na última pergunta, "Próximo" abre a conclusão ou, se faltar alguma, leva à primeira pendente.
- **Guiado (Passos):** jornada por etapas com barra de progresso, trilha circular, validação de conclusão por etapa e revisão final antes de concluir. No computador, `←` volta e `→` avança como os botões (passo incompleto mostra o aviso); `↑`/`↓` seguem rolando a página. Numa opção percorrida pelo teclado as setas continuam mudando de opção; depois de um clique, mudam de passo sem alterar a resposta.
- **Clássico:** folha compacta em colunas inspirada nas *kinklists* tradicionais para quem prefere visão direta por grupo.
- **Página Única:** todas as categorias e questões reunidas em uma única página contínua.

### 3. Autosave Local, Visualização e Exportação Portátil

- **Autosave local cifrado:** o progresso é guardado automaticamente no navegador (criptografado localmente) apenas quando há alterações pendentes.
- **Contagem até o próximo salvamento:** ao lado do botão do salvamento automático ligado, uma etiqueta mostra quanto falta (`m:ss`). Ela recomeça a cada salvamento, automático ou manual, e também quando não há nada a salvar.
- **Duas apresentações de resultado:** na prévia de exportação, a pessoa escolhe entre a **Visualização Moderna** (tabelas detalhadas com etiquetas coloridas) e a **Visualização Clássica** (folha compacta em colunas com marcadores circulares). O estilo escolhido fica lembrado na próxima vez, com escopo por conta ou visitante; sem escolha anterior, nenhum vem marcado.
- **Exportação sem opções avançadas:** a pessoa só escolhe o estilo (Moderna ou Clássica) e baixa. Não há presets nem escolha de formato, colunas ou qualidade. A Moderna sai sempre em 2 colunas (imagem JPEG e PDF A4 retrato; a prévia usa 1 coluna no celular) e a Clássica sai em PNG e PDF paisagem.
- **Múltiplos formatos de saída:** download em **imagem** (JPEG na Moderna, PNG na Clássica), **PDF**, **XLSX** (planilha), **CSV**, **Impressão** direta e **JSON** (backup e restauração portátil do rascunho em qualquer dispositivo).

### 4. Conta Opcional, Sincronização na Nuvem e Link Compartilhado

Para quem deseja acessar o checklist em mais de um dispositivo ou compartilhar seu resultado com terceiros, o sistema oferece recursos de conta *opt-in*:

- **Cadastro seguro com ativação:** contas novas nascem inativas e exigem confirmação via link enviado por e-mail (com opção de reenvio).
- **Recuperação de senha:** o fluxo de senha esquecida envia uma senha temporária de uso curto por e-mail para redefinição imediata.
- **Sincronização na nuvem:** cada conta mantém uma cópia on-line comprimida e cifrada do checklist, que pode ser atualizada ou apagada a qualquer momento sem apagar o rascunho local.
- **Compartilhamento somente leitura:** a pessoa titular pode gerar um link público temporário (`/checklist/shared/:token`) para leitura por terceiros (sem permissão de edição) e revogá-lo quando quiser. O primeiro link exige o checklist completo e salvo. Com link ativo, ele continua abrindo se o checklist ficar incompleto e ainda tiver alguma resposta; as perguntas sem resposta aparecem como não respondidas.

### 5. Idiomas, Temas e Acessibilidade

- **3 idiomas suportados por enquanto:** português (Brasil), inglês (EUA) e espanhol (Espanha), com detecção automática no primeiro acesso. Qualquer preferência `pt` / `pt-*` do navegador resolve para `pt-BR`; `en` / `en-*` para `en-US`; `es` / `es-*` para `es-ES`. Outras culturas não têm revisão humana e foram removidas do produto.
- **3 temas visuais:** *Sóbrio*, *Claro Vermelho* e *Escuro Vermelho*, com sugestão inicial alinhada ao tema do sistema operacional.
- **Acessibilidade audiovisual:** leitura em voz alta por foco, legendas visuais ao vivo, modo de alto contraste, ajuste de tamanho de fonte e redução de animações.

### 6. Formulário Público de Contato (`/contact`, alias `/contato`)

Canal público e nativo (sem formulários de terceiros) para envio de mensagens estruturadas à equipe de suporte via SmartCoreHub Notification Dispatch, com 10 categorias tipadas (escolhidas numa lista suspensa com busca), editor Markdown acessível (sem Toast UI nesta entrega por causa da decisão **D13** — vulnerabilidade do `DOMPurify 2.3.3` embutido), prova de trabalho `SHA-256` em Web Worker, bloqueio atômico de repetição (`3` envios iguais por origem em `60 s`) e teto padrão de `10` envios por hora por origem. A mensagem chega ao suporte como **texto simples** (a formatação Markdown aparece como foi digitada) e a descrição aceita de `20` a `10.000` caracteres, contados do mesmo jeito na tela e na API. **Imagens são funcionalidade futura**: ficam desativadas (`contactForm.images.enabled` e `ContactSupport__Images__Enabled` em `false`) até o SmartCoreHub aceitar anexo ([melhoria](./Features/done/FormularioContato/MELHORIA_SMARTCOREHUB_ANEXOS.md)). Ver [Levantamento](./Features/done/FormularioContato/LEVANTAMENTO_FUNCIONAL_TECNICO.md).

### 7. Glossário Público (`/glossary`, aliases `/glossario` e `/glosario`)

Página aberta, sem conta, com 258 termos de BDSM, kink, consentimento e segurança em 23 categorias, nos 3 idiomas. A lista é uma coluna única agrupada por categoria: cada seção traz o nome e a descrição dela, com os termos em ordem alfabética e, em cada cartão, o nome, os sinônimos, a descrição e o botão de copiar o link. Tem busca sem diferenciar acentos (nome, descrição e sinônimos), filtro por categoria (a lista pode ser recolhida e, no celular, começa assim), índice alfabético, link direto para um termo (`/glossary#cane`) e selos de atenção em práticas de risco. O acesso fica no menu do topo e no rodapé.

> **Aviso:** o conteúdo do glossário foi **gerado por IA e ainda não foi revisado**; pode conter erros. A data de revisão está **em branco**, e a própria página informa as duas coisas. Ver [Progresso](./Features/done/Glossario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) e [Levantamento](./Features/done/Glossario/LEVANTAMENTO_FUNCIONAL_TECNICO.md).

---

## Regras de Negócio que o Produto Garante

1. **O checklist existe sem conta.** Explore, escolha de modo, preenchimento, prévia e exportação funcionam integralmente no navegador.
2. **A resposta pertence a quem preencheu.** No aparelho ela é cifrada localmente; nenhum arquivo exportado (JSON, PNG, PDF, XLSX, CSV ou impressão) é gerado sem ação explícita da pessoa.
3. **Trocar idioma ou tema não apaga respostas.** O schema guarda identificadores estáveis; apenas a camada de apresentação textual muda conforme o idioma escolhido.
4. **Preencher exige um modo escolhido.** Sem confirmar o modo em `/checklist`, a tela `/checklist/fill` não é aberta diretamente.
5. **Plano free: um preenchimento on-line.** A cópia na nuvem é cifrada; **Iniciar novo substitui o atual**. Com plano pago e vaga, iniciar novo **cria** outro checklist e o anterior fica no histórico ([HistoricoChecklists](./Features/done/HistoricoChecklists/LEVANTAMENTO_FUNCIONAL_TECNICO.md)).
6. **Conta nova nasce inativa.** O acesso autenticado só é liberado após a ativação pelo link enviado por e-mail (com possibilidade de reenvio).
7. **Senha esquecida vira senha temporária.** O e-mail entrega uma credencial de uso curto e a pessoa define a nova senha na tela de redefinição.
8. **Link compartilhado é somente leitura.** O primeiro link exige o checklist completo e salvo. Com link ativo, ele continua abrindo se o checklist ficar incompleto e ainda tiver alguma resposta. No link, resposta pré-preenchida pelo perfil e ainda não confirmada aparece como não respondida; o dono precisa conferir e salvar. Um salvamento que deixa o checklist sem nenhuma resposta confirmada revoga o link ativo (o checklist continua na conta). Tokens vivem em `UserKinkChecklistShares` (não mais embutidos só na checklist). Quem possui o token visualiza a versão publicada sem poder editá-la; inclusão do perfil no link é **opt-in** (snapshot imutável até regenerar). O dono também pode desligar, por link, as opções de exportar, imprimir e selecionar/copiar o texto para quem abrir o endereço (proteção de dissuasão; não impede captura de tela nem afeta `/checklist/export` do próprio dono). No plano free a conta mantém **um único link ativo**; planos pagos poderão ter vários — ver [Links](./Features/done/LinksCompartilhamento/ROADMAP.md), [PerfilNoShareExport](./Features/done/PerfilNoShareExport/LEVANTAMENTO_FUNCIONAL_TECNICO.md) e [ProtecaoCompartilhamentoExportacao](./Features/ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md).
9. **A escala depende da edição.** Na Mínima e na Completa, as questões de escala seguem os mesmos seis níveis: *não se aplica / não responder*, *limite rígido*, *limite flexível*, *interesse / curiosidade*, *gosto* e *favorito*. Na Simplificada, os botões são *Não*, *Talvez* e *Sim*; *Pular* grava 0, mostrado como “Não respondido”. Perguntas em que esses níveis não fazem sentido usam escolha única com opções próprias (na Completa, fotos e vídeos, marcas visíveis, nomes reais e as de atração e fantasia); uma resposta antiga em escala é convertida de forma conservadora, sem nunca criar um "sim" ([PerguntasEscolhaUnica](./Features/done/PerguntasEscolhaUnica/README.md)). Nas perguntas sem escala, "Não se aplica" e "Prefiro não responder" substituem a resposta, apagam o texto escrito, contam como respondidas e aparecem no link e nas exportações.
10. **Respostas padrão do perfil pré-preenchem o checklist novo.** Só quem está logado recebe o pré-preenchimento, no primeiro checklist ou em "Iniciar novo", sempre como cópia. Visitante e modo local não recebem, e um checklist existente nunca muda ao alterar o perfil. Respostas pré-preenchidas são marcadas e só contam como respondidas depois de revisadas. Os valores padrão do perfil não aparecem no link compartilhado, na exportação do perfil nem nos logs. As respostas do checklist aparecem no link, menos as pré-preenchidas ainda não confirmadas; `origin` e `reviewStatus` ficam de fora.
11. **As perguntas aparecem em ordem alfabética dentro de cada grupo.** Na Edição Mínima, na Simplificada e na Completa vale o rótulo no idioma de quem está vendo (inclusive no link compartilhado), em todas as telas e exportações, sem exceção para nenhum grupo. Os grupos de escolha e texto vêm antes dos de escala (campo `orderGroup`) e, dentro de cada parte, mantêm a ordem própria. Checklists personalizados e modelos prontos seguem a ordem definida em `order` ([OrdenacaoAlfabeticaPerguntas](./Features/done/OrdenacaoAlfabeticaPerguntas/README.md)).
12. **A edição sobe, mas não desce.** Migrar da Mínima ou da Simplificada para a Completa mantém as respostas, pede confirmação e não tem volta. Qualquer outra troca de edição exige iniciar um novo preenchimento, que substitui o atual e pede confirmação. Não há descida: para voltar à Mínima ou à Simplificada é preciso começar um novo preenchimento.
13. **A busca no glossário não sai do navegador.** O texto digitado fica só em memória: não vai para a URL, para o servidor nem para telemetria; só a âncora do termo aparece no endereço.
14. **Conteúdo não revisado é anunciado.** Enquanto o glossário não passar por revisão humana, a página mostra o aviso de conteúdo gerado por IA e a data de revisão em branco.

---

## Jornada da Pessoa no Sistema

### Mapa de Telas e Funcionalidades

| Onde | Para quê |
| ---- | -------- |
| `/explore` (alias `/dashboard`) | Explore: seção Ferramentas (cartões Checklist e Glossário) e o progresso já salvo |
| `/checklist` | Escolher a edição e o modo de preenchimento, continuar de onde parou ou restaurar um backup JSON no passo 0: sempre sem conta e, com conta, depois de ela ser consultada; havendo respostas, a restauração pede confirmação (ela fica só aqui) |
| `/checklist/fill` | Responder o checklist nos modos Rápido, Guiado, Clássico ou Página Única |
| `/checklist/export` | Escolher a visualização (Moderna ou Clássica), exportar arquivos e baixar o backup (JSON) |
| `/checklist/shared/:token` | Visualizar em modo somente leitura um checklist publicado por outra pessoa |
| `/signin`, `/sign_up` | Entrar (CTA único na landing/header); cadastro via “Não tem cadastro?” no login ou login social |
| `/auth/activate` | Ativar a conta pelo código/link de e-mail ou solicitar reenvio |
| `/auth/forgot-password`, `/auth/reset-password` | Solicitar senha temporária e definir uma nova senha |
| `/help`, `/privacy` | Consultar a central de ajuda e a política de privacidade |
| `/contact` (alias `/contato`) | Enviar uma mensagem em texto simples ao suporte, sem precisar de conta |
| `/glossary` (aliases `/glossario`, `/glosario`) | Consultar termos, filtrar por categoria ou letra e copiar o link de um termo, sem precisar de conta |
| `/forbidden`, `/error`, qualquer rota inexistente | Páginas de status: acesso negado (403), erro grave com código de suporte e 404 no mesmo endereço, com o diabinho como mascote |

### O que o navegador lembra (entregue)

Cada conta e o visitante têm os próprios dados no navegador, sem um sobrescrever o outro.

- **Edição lembrada:** o cartão marcado em `/checklist` e a edição em uso continuam depois de recarregar, mesmo sem nenhuma resposta. A escolha salva nunca muda um preenchimento que já tem respostas.
- **Preferências por conta:** tema, idioma, acessibilidade, painéis do preenchimento, salvamento automático, ponto em que parou, edição e modo do login externo. Uma conta nova no navegador começa com o tema, o idioma, a acessibilidade, os painéis e o salvamento automático do visitante.
- **Rascunho do visitante ao entrar:** passa para a conta. Se a conta já tiver um rascunho mais recente neste aparelho, ele vale e o do visitante fica guardado; ele só volta a ser levado para essa conta se o visitante o alterar.

| Situação | O que sai do navegador | O que fica |
| -------- | ---------------------- | ---------- |
| Sair da conta | Rascunho e cópia do perfil da conta, além das marcas temporárias da aba | Preferências e ponto em que parou da conta; dados do visitante e de outras contas. A tela volta às preferências do visitante |
| Sessão expirada | Cópia do perfil | Rascunho e preferências da conta |
| Excluir a conta | Tudo o que é daquela conta | Dados do visitante e de outras contas, e a chave que embaralha os rascunhos |

### Páginas e avisos de status (entregue)

- **404, 403 e erro grave:** telas próprias com o diabinho, texto traduzido e CTA de volta ao início. O erro grave mostra um código `KCM-...` copiável para o suporte. Essas páginas não são indexadas.
- **Avisos no topo, sem tirar a pessoa da tela:** sem conexão, manutenção, excesso de tentativas (com contagem regressiva) e conexão restaurada. O aviso fica visível ao rolar.
- **Sessão expirada:** em tela que exige login, a pessoa vai ao `/signin` com o diabinho dormindo e volta ao ponto de origem depois de entrar; em tela pública aparece um aviso com o botão "Entrar", só se a sessão expirou durante o uso. O rascunho de quem estava com a conta continua no aparelho, mas, depois de recarregar, só aparece quando a mesma conta entrar de novo; a cópia do perfil guardada no navegador é apagada.
- **Limite conhecido:** o servidor ainda responde 200 para endereços inexistentes (soft 404); o status 404 real fica para uma etapa futura. Ver [StatusPages](./Features/done/StatusPages/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).
- **Como testar:** `/not-found` ou `/rota/inexistente` (404), `/forbidden` (403), `/error?code=KCM-TEST-1234` (erro grave) e `/signin?reason=expired&returnUrl=%2Fprofile` (sessão expirada). Os avisos do banner e o passo a passo completo estão em [README-TECNICO.md](./README-TECNICO.md#testar-as-páginas-e-avisos-de-status-statuspages).

### Marca, loading e easter eggs

- **Logo da marca:** silhueta de pessoa com chifres e rabinho, no degradê carmim, sem rosto e com fundo transparente. Aparece na aba do navegador, no ícone do iPhone e no app instalado (PWA). No header e no rodapé fica o diabinho com tridente parado (componente `app-brand-mark`), que ganha vida no hover e ganha o acessório da data comemorativa (gorro de Natal, bandeiras, laços etc.) nos dias de campanha. O diabinho do loading não é o logo; ele fica como mascote, nos momentos de pausa: loading festivo, páginas de status, hover da marca e easter egg.
- **Diabinho animado no hover:** ao passar o mouse (ou focar com o teclado) na marca do header ou do rodapé, o ícone parado vira o diabinho animado, e só o tridente balança. Em toque e com movimento reduzido, fica o ícone parado.
- **Loading entre telas:** sempre o spinner sóbrio, para não distrair durante a navegação. O diabinho aparece só no loading de abertura (no modo festivo), inclusive no recarregamento depois de erro de chunk.
- **Easter eggs:** duplo clique na marca do header abre o loading em tela cheia. Na página Sobre, só o ícone de coração do cabeçalho abre o mascote (o título não abre mais). Ele alterna entre o chicote e o tridente: cada abertura mostra a arma diferente da anterior, mesmo depois de recarregar a página (a última fica em `localStorage`, `kcm:mascot-figure-last`); a primeira de todas é sorteada. O loading continua sempre com o chicote.
- **Campanhas no ícone da marca:** em datas importantes (Dia Internacional da Mulher, Consciência Negra, Orgulho LGBTQIA+, entre outras), o tooltip do ícone da marca (header e rodapé) mostra o nome da campanha; fora delas, mostra o título do app. No celular, que não tem hover, basta tocar no ícone: o texto aparece num balão e some sozinho depois de `uiMotion.tapTooltipDisplayMs` (padrão 5 s, em `ui-behavior.json`). Para adicionar uma campanha: (1) abra `frontend/src/assets/i18n/brand-campaigns/{pt-BR,en-US,es-ES}.json`; (2) crie a chave `brandCampaignMMDD` (dia, todo ano), `brandCampaignMM` (mês inteiro) ou `brandCampaignMMDD_2` (segunda campanha no mesmo dia), com o texto nos 3 idiomas; (3) rode `npm run check:i18n`. O dia vale mais que o mês, e não precisa mexer em código.

### Ações de Conta e Nuvem

| Ação da pessoa | Efeito no negócio |
| -------------- | ----------------- |
| **Cadastrar** | Cria a conta em estado pendente, aguardando ativação por e-mail |
| **Ativar** | Habilita a conta para autenticação e uso dos recursos em nuvem |
| **Entrar / Sair** | Inicia sessão autenticada com renovação ou encerra a sessão ativa; sair apaga deste navegador o rascunho e a cópia do perfil da conta |
| **Salvar checklist** | Cria ou substitui a cópia sincronizada da conta na nuvem |
| **Apagar checklist on-line** | Remove a cópia da nuvem preservando o rascunho local do navegador |
| **Publicar link** | Gera URL somente leitura com prazo de validade; o primeiro link exige o checklist completo e salvo |
| **Revogar link** | Invalida o link na hora na réplica que atendeu (nas demais réplicas, pelo L1, em até 5 min) |

O e-mail de ativação e o de senha temporária são os canais oficiais dessas duas jornadas. Detalhes funcionais em [Documento funcional de autenticação e sync](./others/Backend/DOCUMENTO_FUNCIONAL_AUTENTICACAO_E_SYNC.md).

---

## Roadmap — Evolução do Produto e Futuras Funcionalidades

O **KinkConsentManager** está sendo construído de forma incremental para evoluir de um checklist individual para uma plataforma completa de acordos consensuais, personalização e gestão de dinâmicas entre parceiros.

### Já Entregue (Base Atual — V1 & V2)

- Checklist em três edições (Mínima, com 51 perguntas; Simplificada, com 222 perguntas de escala; Completa, com 241), escala de 6 níveis na Mínima e na Completa e Não/Talvez/Sim na Simplificada, *Dual-Role* e 4 modos de preenchimento;
- Privacidade local com criptografia no navegador e exportação *client-side* (PNG, PDF, XLSX, CSV, JSON e impressão);
- Suporte a 3 idiomas (`pt-BR`, `en-US`, `es-ES`), 3 temas e acessibilidade audiovisual;
- Conta opcional (*opt-in*) com ativação e recuperação por e-mail, login social (Google e Microsoft) com vínculo de mais de um provedor na mesma conta pelo perfil (opcional, desligado por padrão; Microsoft via MSAL — [ContasVinculadasMultiplas](./Features/done/ContasVinculadasMultiplas/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)), alteração de senha, exclusão definitiva de conta e aceite versionado dos Termos de Uso (LGPD), sincronização cifrada na nuvem e compartilhamento por link somente leitura com revogação;
- Perfil do usuário em `/profile` (`UserKinkProfiles` 0..1, `GET`/`PUT api/v1/profile`) com papéis, tolerância à dor, experiências, relacionamento, locais e interesses ([checklist](./Features/done/PerfilUsuario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md));
- Inclusão **opt-in** do perfil no share público e nos exports (PDF/PNG/XLSX/CSV/Print) via snapshot Zero-PII (`IncludeProfile` + `ProfileSnapshotJson`) — [PerfilNoShareExport](./Features/done/PerfilNoShareExport/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) (92%; smoke E2E pendente);
- Endurecimento de segurança da API (Onda 7): rate limiting dedicado por IP (`auth` e `shared-public` com `Retry-After`), cabeçalhos de proteção (`Permissions-Policy`, CSP restritiva e `Cache-Control: no-store`/`Referrer-Policy: no-referrer`/`X-Robots-Tag: noindex, nofollow` na rota pública), Swagger bloqueado em `Production` e redação de dados sensíveis/tokens nos logs;
- Formulário público de contato em `/contact` ([seção 6](#6-formulário-público-de-contato-contact-alias-contato)): mensagem em texto simples, proteção contra abuso e sem formulários de terceiros. Anexo de imagem fica para o futuro.
- Glossário público em `/glossary` ([seção 7](#7-glossário-público-glossary-aliases-glossario-e-glosario)), com conteúdo gerado por IA ainda não revisado.

### Adoção na Política de Privacidade — Categorias de Provedores (LGPD / GDPR)

Por decisão de produto e governança adotada em `25/12/2026`, a Política de Privacidade nos 3 idiomas (`pt-BR`, `en-US`, `es-ES` e documentos `.md` embutidos no backend via `npm run legal:docs`) descreve os operadores de infraestrutura por **categorias e finalidades**, sem fixar nomes de fornecedores de infraestrutura (hospedagem em nuvem, segurança de rede, banco de dados gerenciado, cache temporário ou monitoramento/logs técnicos) nem códigos de região:

- **Conformidade:** alinhado à LGPD (art. 9º, V) e ao GDPR (art. 13(1)(e)), que permitem informar categorias claras de destinatários/operadores junto com a finalidade do tratamento.
- **Baixa manutenção jurídica:** trocar fornecedor ou região de hospedagem, banco de dados, cache ou observabilidade não exige alterar o texto legal a cada mudança de arquitetura.
- **Transparência e transferência internacional:** o texto mantém explícito que o cache temporário de links compartilhados guarda apenas cópia cifrada e metadados técnicos mínimos (expiração de até 1 hora), e que os provedores podem operar no **Brasil ou no exterior**, sob medidas contratuais e técnicas de proteção.
- **Login social explícito:** provedores escolhidos conscientemente pelo usuário (como Google e Microsoft) continuam nomeados.
- **Direito de acesso do titular:** a política informa que a lista atualizada de provedores de infraestrutura pode ser solicitada a qualquer momento pelo canal de suporte.

### Próximas Funcionalidades Planejadas (Em Evolução)

0. **Links de compartilhamento — multi-links pagos**
   - Free = 1 link único (já em `UserKinkChecklistShares`); pagos = N links com rótulo/expiração ([roadmap](./Features/done/LinksCompartilhamento/ROADMAP.md)).

1. **Evolução do Perfil e Conta**
   - Smoke E2E ao vivo do perfil no share/export; cobertura adicional de retenção/privacidade da Onda 9 LGPD.
   - Preferências pessoais persistidas (idioma, tema, acessibilidade, estilo de visualização — ondas posteriores).
   - **Questionários filtrados por perfil e subcategoria:** uso dos metadados de `participantRoles` e `groupId` já preparados no schema para exibir apenas perguntas e blocos relevantes ao perfil da pessoa.

2. **Criação e Personalização dos Próprios Checklists (*Custom Builder*)**
   - Editor visual para criar novos checklists do zero ou personalizar checklists existentes.
   - Liberdade para adicionar, editar, reordenar e remover categorias, perguntas, descrições explicativas e opções de resposta.
   - Suporte a múltiplos checklists salvos por conta/usuário e cadastro de traduções personalizadas por idioma definido pelo autor (detalhado em [Especificação futura de checklist personalizável](./Features/peding/EditorChecklist/CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md)).

3. **Geração de Contratos Personalizados**
   - Motor assistido de geração de **contratos D/s e acordos de cena personalizados** a partir das respostas do checklist, limites declarados, *safewords*, protocolos e preferências de *aftercare*.
   - Personalização de cláusulas, papéis envolvidos, regras de revisão periódica e exportação do contrato formatado para leitura, registro e assinatura consensual entre as partes.

4. **Novidades de Ecossistema, Compatibilidade e Segurança Avançada**
   - **Gestão de Play Partners e Comparação de Compatibilidade:** cruzamento visual entre checklists de parceiros para destacar interesses em comum, curiosidades compartilhadas e alertar sobre limites rígidos sem expor itens desnecessários.
   - **Criptografia Zero-Knowledge de Ponta a Ponta (E2E) na Nuvem:** evolução do armazenamento e do compartilhamento para que apenas quem detém a chave ou link completo consiga decifrar os dados.
   - **Novos Templates e Ferramentas no Explore:** expansão da área de ferramentas em `/explore` com modelos temáticos prontos, guias interativos de negociação de cena e histórico versionado de acordos.

---

## Especificações Funcionais e Documentação Relacionada

| Tema | Documento |
| ---- | --------- |
| Visão do produto e roadmap conceitual | [Blueprint.md](./Blueprint.md) |
| Funcionalidades na arquitetura | [ARCHITECTURE.md — seção 11](./ARCHITECTURE.md#11-funcionalidades-de-negócio) |
| Páginas de status (404, 403, erro grave, banner de rede e sessão expirada) | [Progresso](./Features/done/StatusPages/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Levantamento](./Features/done/StatusPages/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/StatusPages/PLANO_IMPLEMENTACAO_FRONTEND.md) |
| SEO e indexação no Google (sitemap, robots, meta, prerender) | [Progresso](./Features/done/SeoIndexacao/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Levantamento](./Features/done/SeoIndexacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/SeoIndexacao/PLANO_IMPLEMENTACAO.md) |
| Edições do checklist (Mínima, Simplificada e Completa), Explore e escolha da edição | [Progresso](./Features/done/RevisaoCompletudeChecklist/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Levantamento](./Features/done/RevisaoCompletudeChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/RevisaoCompletudeChecklist/PLANO_IMPLEMENTACAO.md) · [Simplificada](./Features/ModoSimTalvezNao/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Checklist V1 | [Levantamento funcional V1](./Features/done/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Enumeradores numéricos do checklist (catálogo `3.0`, respostas e rascunho v3) | [Progresso](./Features/done/EnumeradoresChecklist/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Levantamento](./Features/done/EnumeradoresChecklist/LEVANTAMENTO_E_PLANO.md) · [Plano](./Features/done/EnumeradoresChecklist/PLANO_IMPLEMENTACAO.md) |
| Checklist dinâmico (UIDs, formatos v2 e v3 e respostas padrão do perfil) | [Progresso](./Features/done/ChecklistDinamicoPreparacao/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Levantamento](./Features/done/ChecklistDinamicoPreparacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano BE](./Features/done/ChecklistDinamicoPreparacao/PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano FE](./Features/done/ChecklistDinamicoPreparacao/PLANO_IMPLEMENTACAO_FRONTEND.md) |
| Salvamento on-line (uma cópia por conta) | [Levantamento de salvamento on-line](./Features/done/SalvamentoOnline/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Compartilhamento por link (V1) | [Levantamento de compartilhamento](./Features/done/CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Histórico de checklists (current + limite por plano) | [Levantamento](./Features/done/HistoricoChecklists/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/HistoricoChecklists/PLANO_IMPLEMENTACAO.md) · [Roadmap](./Features/done/HistoricoChecklists/ROADMAP.md) |
| Links de compartilhamento (tabela + limite por plano) | [Levantamento](./Features/done/LinksCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/LinksCompartilhamento/PLANO_IMPLEMENTACAO.md) · [Roadmap](./Features/done/LinksCompartilhamento/ROADMAP.md) |
| Perfil do usuário (`UserKinkProfile` + enums de conta) | [Levantamento](./Features/done/PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano BE](./Features/done/PerfilUsuario/PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano FE](./Features/done/PerfilUsuario/PLANO_IMPLEMENTACAO_FRONTEND.md) · [Checklist](./Features/done/PerfilUsuario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Perfil no share/export (opt-in + snapshot) | [Levantamento](./Features/done/PerfilNoShareExport/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/PerfilNoShareExport/PLANO_IMPLEMENTACAO.md) · [BE](./Features/done/PerfilNoShareExport/PLANO_IMPLEMENTACAO_BACKEND.md) · [FE](./Features/done/PerfilNoShareExport/PLANO_IMPLEMENTACAO_FRONTEND.md) · [Checklist](./Features/done/PerfilNoShareExport/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Alterar senha + exclusão de conta (LGPD) | [Levantamento](./Features/done/ALTERAR_SENHA_E_EXCLUSAO_CONTA/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO.md) · [BE](./Features/done/ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO_BACKEND.md) · [FE](./Features/done/ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO_FRONTEND.md) · [Checklist](./Features/done/ALTERAR_SENHA_E_EXCLUSAO_CONTA/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Ativação e recuperação de senha por e-mail | [Levantamento de ativação e recuperação](./Features/done/AtivacaoContaERecuperacaoSenha/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Auth, sync e share | [Documento funcional](./others/Backend/DOCUMENTO_FUNCIONAL_AUTENTICACAO_E_SYNC.md) · [Catálogo da feature](./Features/done/BACKEND_AUTENTICACAO_E_RESPOSTAS.md) |
| Checklist personalizável e filtros por perfil (roadmap) | [Especificação futura](./Features/peding/EditorChecklist/CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md) |
| Backup, replicação e failover do banco (Supabase → Neon) | [Levantamento](./Features/peding/BackupReplicacaoFailoverBanco/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/peding/BackupReplicacaoFailoverBanco/PLANO_IMPLEMENTACAO.md) · [Progresso](./Features/peding/BackupReplicacaoFailoverBanco/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Melhorias de experiência já incorporadas | [CHANGELOG.md](./CHANGELOG.md) |
| Stack, execução, testes e operação | [README-TECNICO.md](./README-TECNICO.md) |
