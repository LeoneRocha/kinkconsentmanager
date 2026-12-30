# CHANGELOG — KinkConsentManager

Documento consolidando alterações funcionais, UI/UX, exportação/impressão, qualidade Sonar e entregas do backend V2 do **KinkConsentManager**.

> **Documentação relacionada:** [Índice Geral](./README.md) · [Arquitetura](./ARCHITECTURE.md) · [Diretrizes do Projeto](./PROJECT_GUIDELINES.md) · [Blueprint](./Blueprint.md)

---

## Pipeline do Azure DevOps dividida em templates (`2026-12-30`)

- **Organização:** o `azure-pipelines.yml` passa a mostrar o fluxo geral e usa 20 templates em `ci-cd/azure-devops/templates/`, um por assunto. Os jobs de CI chamam passos separados de npm, testes, SonarCloud, .NET, pacote e artefatos, e os deploys ZIP têm arquivos próprios. A regra de liberação dos seis deploys, o build e push de imagem Docker, o deploy de container no Web App, o teste HTTP após o deploy, o scan do Snyk e a publicação dos artefatos passam a ficar, cada um, em um único arquivo.
- **Títulos padronizados:** estágios, jobs e passos passam a aparecer no formato `Prefixo - Ação`, com número e fase nos estágios, como `1. CI - Build e Test`. Só o `displayName` mudou; os nomes internos usados pelas condições de deploy continuam iguais. Regra: [padrão dos títulos](../ci-cd/README.md#padrão-dos-títulos). Falta validar os títulos no Azure DevOps.
- **Sem mudança de comportamento:** gatilhos, variáveis, nomes internos, dependências, condições, scripts e ordem dos passos são os mesmos; a equivalência foi conferida localmente contra a versão anterior. O Azure DevOps executou a primeira etapa na `main` (run #20261230.1) e aceitou os templates da segunda (run #20261230.2), cujo resultado ainda está pendente. Referência: [MELHORIA_PIPELINE_TEMPLATES.md](../ci-cd/docs/MELHORIA_PIPELINE_TEMPLATES.md).

---

## Perguntas unificadas, retiradas e incluída, textos revistos e estilo da exportação lembrado (`2026-12-29`)

- **Sexo por telefone unificado:** "Sexo por telefone na parceria" saiu do catálogo. "Sexo por telefone com outras pessoas" passou a se chamar "Sexo por telefone" e fica com as respostas dos dois. A resposta antiga da parceria vale nessa pergunta só se ela não tiver escala em nenhum papel; com as duas respondidas, vale a que permanece. Nunca se mistura papel, e a troca não conta como descarte. Sem migration (`schemaVersion` 3.1).
- **Bondage visível retirada:** "Bondage visível para outras pessoas" saiu do catálogo. Respostas a essa pergunta deixam de aparecer e não são transferidas. A dica de Exibicionismo passou a citar cena de bondage.
- **Nome de cena retirado:** "Nome ou persona de cena" saiu do catálogo por ser redundante. A resposta antiga é descartada, sem transferência.
- **Humilhação, três perguntas retiradas:** "Humilhação sobre o tamanho do pênis" e "Humilhação por desempenho sexual" saíram porque "Humilhação sexual" já as cobre, e a dica dela passou a citar desempenho sexual e tamanho do pênis. "Humilhação verbal diante de outras pessoas" saiu por repetir "humilhação verbal" e "humilhação pública", que não mudam. As respostas antigas são descartadas, sem transferência.
- **Emasculação retirada:** a pergunta saiu do catálogo por decisão de conteúdo. A resposta antiga é descartada, sem transferência.
- **"Abrir mão da privacidade" retirada:** a pergunta saiu do catálogo por decisão de conteúdo. A resposta antiga é descartada, sem transferência.
- **Humilhação erótica incluída:** nova pergunta de escala, com papéis de dar e receber (`item_erotic_humiliation`), sobre provocações com palavras sexuais não degradantes. Não entra no glossário.
- **Cinco perguntas novas:** elogio e aprovação (`item_praise_kink`), jogo primal (`item_primal_play`), sexting (`item_sexting`), esfregar os corpos sem penetração (`item_grinding`) e cena com mais de uma pessoa dominante (`item_co_topping`). São de escala, entram na Completa e na Simplificada e não criam termo novo no glossário.
- **Dicas ampliadas:** 14 perguntas passam a cobrir outros termos e práticas nos 3 idiomas (hotwife, soft swap, pony play, sploshing, cock warming e outros), entre elas quatro da Mínima (`item_pet_play`, `item_ds_dynamic`, `item_body_worship` e `item_cuffs_light`). Títulos, ids e UIDs não mudam, e as respostas continuam valendo. Os termos do glossário que repetiam a dica antiga acompanham.
- **Glossário ampliado:** passa de 242 para 258 termos (consentimento, comunicação, eventos, papéis, estados e convivência). "Topspace" entrou como sinônimo do termo "Top space", que já existia.
- **Arquivos de exemplo:** o JSON da Completa de 29/12 passa a ter as 241 respostas, e há um novo da Simplificada com 222 (`kink-consent-checklist-simplificada-2026-12-29.json`). O de 27/12 fica como amostra de arquivo antigo.
- **"Prostituição / ser cedido(a)" vira "Empréstimo encenado":** novo título e nova dica nos 3 idiomas, também no glossário. É a mesma pergunta (`item_rp_paid_lent`), e as respostas continuam valendo. "Leilão encenado" não muda.
- **"Estupro encenado" com pergunta própria:** nova pergunta de escala de alto risco (`item_rape_play`), só na Completa e na Simplificada, com papéis de dar e receber. A pergunta de CNC (`item_cnc_roleplay`, na Mínima e na Completa) mantém o título, a dica e as respostas anteriores.
- **"Não respondido" no lugar de "Não se aplica" na Simplificada:** na tela de preenchimento, o texto ao lado da pergunta ou do papel pulado, a leitura em voz alta e as dicas do botão Pular dizem "Não respondido"; a legenda da tela continua "Pular". Prévia, exportações (imagem, PDF, XLSX e CSV), impressão e link público deixam de mostrar "Não se aplica". A pergunta pulada aparece como "Não respondido", com um só item na legenda e um só filtro no link. O valor gravado, o JSON de backup, o progresso e a conclusão não mudam: a pulada continua contando como respondida. Completa e Mínima não mudam.
- **Orgasmo arruinado explicado:** título e dica (`item_ruined_orgasms`) passam a dizer que é uma forma de negação de orgasmo, em que o estímulo para ou é retirado no clímax. As respostas continuam valendo.
- **Avisos de cuidado reforçados:** as dicas de empréstimo encenado, parceiro(a) com outra pessoa, exibicionismo, esfregar os corpos e poses de exposição, e o termo "safe call" do glossário, ganharam avisos de limites, proteção, parada ou gravação.
- **Importar backup de outra edição:** com respostas no checklist atual, importar um arquivo de outra edição (ex.: Simplificada sobre a Completa) deixa de ser recusado. O app avisa que o progresso atual será perdido e importa se a pessoa confirmar. A subida para a Completa não muda. "Restaurar backup" passa a aparecer também para a conta logada com respostas; importar na mesma edição agora pede confirmação; e um arquivo sem respostas aproveitáveis é recusado sem apagar nada. Se o salvamento anterior não terminar em 15 segundos, a importação desiste com aviso, sem mudar nada.
- **Estilo da exportação lembrado:** a tela de exportação lembra o último estilo do resumo (Moderna ou Clássica), com escopo por conta ou visitante (`kcm_export_layout_v1`). Sem escolha anterior, nada vem marcado. O logout preserva a escolha, e a exclusão da conta a apaga. O link exibido já sai com `?layout=` do estilo lembrado. A página pública não muda.
- **Catálogo:** a Completa passa de 242 para 241 perguntas (de 223 para 222 de escala) e de 344 para 343 UIDs. A Simplificada passa de 223 para 222. A Mínima continua com 51 perguntas.
- **Publicação:** a API vai sempre primeiro, e o frontend logo em seguida. Há perguntas novas, e a API antiga descartaria em silêncio as respostas delas. Efeito menor aceito: se a produção já tem as perguntas novas anteriores, até o frontend entrar no ar o app antigo pode mostrar a resposta de "na parceria" com o título "com outras pessoas".
- **Efeitos no status:** a API nova espera 241 respostas na Completa e 222 na Simplificada, incluindo "Humilhação erótica", as cinco perguntas novas e "Estupro encenado".
  - Um checklist já concluído continua concluído enquanto não for recalculado. Ao ser salvo de novo sem as perguntas novas respondidas, ou ao tentar gerar o primeiro link, volta para "Em andamento" e perde a data de conclusão.
  - Um link ativo continua ativo e mostra as respostas salvas, sem a pergunta retirada; sem data de conclusão, a página exibe a data em que foi aberta. Ele ainda pode ser regenerado e ter as opções alteradas. Um primeiro link só é gerado depois de responder as perguntas novas.
  - O app antigo não mostra as perguntas novas: entre a publicação da API e a do frontend, quem salvar não consegue concluir.
  - Quem só não tinha respondido as perguntas retiradas, e já respondeu as novas, precisa salvar de novo para o status virar concluído.

---

## Tela "Painel" passa a ser "Explore" (`2026-12-26`)

- **Rota:** `/dashboard` passa a ser `/explore`. O endereço antigo continua funcionando e redireciona, preservando query string e fragmento.
- **Textos:** menu, rodapé, título da tela, botão da landing e "Voltar ao Explore" nos 3 idiomas (em espanhol, "Explora").
- **Ferramentas:** novo cartão **Glossário**, ao lado do Checklist, com link para `/glossary`.
- **Sem mudança:** o restante da tela. A rota segue fora do índice de busca.

---

## Glossário público, Fase 1 (`2026-12-26`)

- **Página `/glossary`** (aliases `/glossario` e `/glosario`), no menu e no rodapé: busca sem acentos e por sinônimos, categorias, índice alfabético, link por termo e selos de atenção. A busca não sai do navegador e é limpa ao sair da página.
- **Lista:** coluna única agrupada por categoria, com nome e descrição de cada uma; o cartão do termo mostra os sinônimos em uma linha e o copiar link só com ícone, sem a etiqueta de categoria.
- **Categorias:** filtro em colunas alinhadas, que a pessoa pode recolher; no celular começa recolhido e mostra a categoria ativa.
- **Catálogo:** `glossary-v1.json` com 242 termos em 23 categorias, nos 3 idiomas, atrás do provider `GLOSSARY_CATALOG_PROVIDER`.
- **Aviso:** conteúdo gerado por IA, **não revisado**, com data de revisão em branco.
- **Correções antes da entrega:** link copiado mantém `/glossary#slug`, letra sem resultados deixa de esvaziar a lista, foco volta à busca e contraste ajustado.
- **Checklist:** o texto de armas cenográficas passa a admitir só réplicas.
- **Integridade:** `glossary-integrity.spec.ts` e `npm.cmd run check:glossary`.
- **Situação:** validada; falta a revisão humana do conteúdo ([progresso](./Features/done/Glossario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)).

---

## Conclusão do Preenchimento Rápido e "mesma resposta nos dois" (`2026-12-26`)

- **Conclusão:** a resposta que completa o checklist abre "Checklist concluído!", em qualquer pergunta, desde que nenhuma outra esteja com um lado vazio. Antes, ela só abria ao responder a última, e quem chegava à última navegando ficava sem caminho.
- **Última pergunta:** passa a ter "Anterior" e "Próximo", como as outras. "Revisar respostas" e "Finalizar e Exportar" saem dela e ficam só na tela de conclusão (decisão do PO). Com pendências, "Próximo" leva à primeira pergunta pendente.
- **"Usar a mesma resposta nos dois":** desligada (botão, atalho `=` e dica). Continua implementada; para reativar, `quickFill.sameAnswerEnabled: true` em `ui-behavior.json` e novo build.

---

## Toque, acessibilidade e impressão do Clássico (`2026-12-26`)

- **Rolagem no toque:** arrastar o dedo a partir de opções, nomes e ícones com tooltip volta a rolar a página. Os tooltips deixam de abrir por toque longo, em todo o app; o hover não muda.
- **Explicação dos papéis:** o botão é anunciado como "Explicação: Top"; o texto completo fica no tooltip e no modal. No Preenchimento Rápido, o ícone tem área de toque mínima de 44x44.
- **Contagem do salvamento:** temporizador com rótulo próprio, sem anúncio a cada segundo.
- **Impressão do Clássico:** respostas escritas longas não deixam mais a primeira página só com cabeçalho e legenda. Tela, PNG e PDF gerado pelo app não mudam.

---

## Rótulos Top/Bottom, explicação dos papéis e confirmações (`2026-12-26`)

- **Papéis D/s:** as escalas passam a exibir `Top` e `Bottom` nos três idiomas, também na prévia e nas exportações; o perfil não muda.
- **Explicação dos papéis:** nos quatro modos, um botão ao lado do nome do papel tem tooltip e abre a explicação no clique ou toque. No Preenchimento Rápido é o próprio ícone do papel. Os ícones das opções da escala seguem respondendo e ganham tooltip com o nome da opção.
- **Confirmações no Preenchimento Rápido:** "Limpar" (`0`) e "Usar a mesma resposta nos dois" (`=`) pedem confirmação; a substituição só é citada quando há resposta diferente do outro lado, e respostas iguais avançam direto.
- **Chave de acessibilidade:** `kcm_a11y_v1` passa a `kcm_accessibility_v1`; o valor do visitante e o de cada conta são migrados sem misturar.
- Detalhes em [MELHORIA_ROTULOS_NEUTROS_TOP_BOTTOM_ESCALAS.md](./Improvements/MELHORIA_ROTULOS_NEUTROS_TOP_BOTTOM_ESCALAS.md).

---

## Contagem até o próximo salvamento automático (`2026-12-26`)

- **Contagem:** ao lado do botão "Salvamento automático", quando ligado, uma etiqueta mostra `m:ss` até o próximo salvamento (com login, até o envio após uma alteração). "Salvo às" não muda.
- **Intervalo:** passa a recomeçar depois de cada salvamento bem-sucedido, automático ou manual. Uma falha não interrompe o ciclo, e sem alteração nada é gravado.

---

## Dados do navegador separados por conta e visitante (`2026-12-25`)

- **Chaves:** preferências, navegação, rascunho e perfil passam a ter o sufixo `_user_<id>` ou `_anonymous`; contas no mesmo navegador não se sobrescrevem. Nova chave global `kcm_storage_scope_hint_v1`, só com o id numérico.
- **Migração:** chaves sem sufixo vão para o visitante ou, no rascunho, para o dono declarado; o cache de perfil antigo é descartado.
- **Sair:** apaga o rascunho e o perfil da conta e mantém as preferências dela; tema, idioma e acessibilidade voltam aos do visitante. Excluir a conta apaga tudo o que é dela no navegador.
- **Rascunho do visitante preterido:** quando o da conta é mais recente, o do visitante fica guardado e não é levado para essa conta depois; só volta a valer se o visitante o alterar.
- **Edição lembrada:** a edição marcada e a em uso continuam após recarregar, mesmo sem respostas.
- **Risco aceito pelo PO:** uma aba antiga pode regravar o rascunho de uma conta excluída em outra aba.
- Detalhes em [MELHORIA_ESCOPO_CHAVES_CACHE_NAVEGADOR.md](./Improvements/done/MELHORIA_ESCOPO_CHAVES_CACHE_NAVEGADOR.md) e [ARCHITECTURE.md §5.9](./ARCHITECTURE.md).

---

## Revisão das traduções das perguntas (`2026-12-25`)

- **Termo em inglês:** o texto entre parênteses passa a ser sempre idêntico ao título em `en-US`; acabaram as 9 exceções. Em `en-US`, `item_foot_fetish` passa a "Foot fetish" e `item_dirty_talk`, a "Dirty talk".
- **`item_rp_breeding`:** deixa de ser só fantasia de gravidez e passa a "Gozar dentro (Breeding)" / "Eyacular dentro (Breeding)", com aviso de gravidez e ISTs. Decisão do PO; muda o sentido de respostas já dadas.
- **Descrições em `pt-BR` e `es-ES`:** alinhadas ao inglês onde o sentido divergia, incluindo avisos de segurança (eletroestimulação, injeções, suspensão, sangue e cinzeiro humano).
- **Validação (com os rótulos da escala, abaixo):** `test:ci` com **270/270 suítes e 2613/2613 testes**; `build:prod` sem avisos; `dotnet test` com **1347 Core + 156 API**; telas, PDF e PNG conferidos; no XLSX, só o conteúdo.

---

## Rótulos da escala: interesse e recusa (`2026-12-25`)

- **`curious`:** "Curiosidade / Talvez" passa a "Interesse / Curiosidade" (`en-US` "Interested / Curious", `es-ES` "Interés / Curiosidad"), com ícone de bússola no lugar da interrogação e uma nota na legenda do preenchimento: não é um sim e ainda pede conversa.
- **`not_applicable`:** "Não se aplica" passa a "Não se aplica / Não responder" (`en-US` "N/A / Prefer not to answer", `es-ES` "No aplica / No responder"), só nas perguntas de escala.
- **`enjoy`:** "Gosto / Apreciado" passa a "Gosto" (`en-US` "Enjoy", `es-ES` "Me gusta"), para não se confundir com "Favorito".
- **Compatibilidade:** níveis, valores e ordem não mudam; respostas salvas continuam válidas e passam a exibir os novos rótulos, também na exportação. O ícone mudou nas quatro cópias do catálogo (frontend e backend).

---

## Termo original em inglês nas perguntas de escala (`2026-12-25`)

- **Títulos:** as perguntas de escala das edições Mínima e Completa passam a mostrar, em `pt-BR` e `es-ES`, o termo original em inglês entre parênteses no fim do título. Os 10 títulos iguais ao inglês (ex.: "Pet play") ficam sem parênteses.
- **Decisões do PO:** títulos que misturavam os idiomas foram invertidos ("Chicote de tiras (Flogger)"); a podolatria usa "Foot fetish"; `item_gear_cross_dressing` passa a "Roupas de outro gênero" / "Ropa de otro género".
- **Traduções corrigidas a pedido do PO:** `item_cnc_roleplay`, `item_blood_cutting` e `item_rp_medical` nos dois idiomas; `item_edging`, `item_body_slapping` e `item_genital_slapping` em `es-ES`.
- **Ordem das perguntas:** a ordem alfabética dentro dos grupos acompanha os novos títulos, na tela e na exportação.
- **Títulos no celular (até 767px):** fonte reduzida para quebrar menos linhas: Preenchimento Rápido de 18 para 16px, Visualização Clássica de 14,4 para 13px e Página Única e Guiado de 15 para 14px. Desktop e exportação não mudam.
- **Sem mudança:** `en-US`, textos de ajuda, ids, schemas e perguntas de outros tipos.
- **Regra:** registrada em [PROJECT_GUIDELINES.md §4.2](./PROJECT_GUIDELINES.md) e coberta por `scale-question-english-term.spec.ts`.
- **Validação (`frontend/`):** `tsc` do app e dos testes sem erros; Prettier e `check:i18n` conformes; `test:ci` com **270/270 suítes e 2610/2610 testes**; `build:prod` sem avisos.

---

## Centralização do cache em 2 níveis reutilizável (`2026-12-25`)

- **Motor:** `IResilientMultiTierCacheService` com perfis em `MultiTierCache` (`Defaults` + `Profiles`); o compartilhamento passou a ser um perfil, mantendo as chaves legadas `ChecklistSharing:MultiTierCache` (D1). Registro de dependências dividido em extensões por categoria.
- **Login:** perfil `AuthIdentityLookup` implementado e **desligado**; não ligar antes de resolver os bloqueios registrados no [levantamento](./Features/CentralizacaoMultiTierCacheReutilizavel/LEVANTAMENTO_FUNCIONAL_TECNICO.md).
- **Interruptores:** `MultiTierCache:Defaults:Enabled=false` desliga todos os perfis e `Defaults:L2Distributed:Enabled=false` desliga o L2 de todos, mesmo com `Enabled: true` nos perfis ou chaves legadas.
- **Chave legada:** aviso único na subida quando ela difere da chave nova (sem valores).
- **Risco aceito pelo PO:** login simultâneo à troca de senha pode regravar a senha antiga (anterior à feature).
- **Validação (`Release`):** `dotnet build` com **0 avisos**; `dotnet test` com **1289 Core + 156 API = 1445/1445**.

---

## Cache resiliente em 2 níveis no compartilhamento — v0.6 (`2026-12-25`)

- **Configuração (`appsettings.json` e `appsettings.Development.json` local):** estrutura v0.6 em `CacheConfig` (mantendo `Enabled = true`, `FallbackToMemoryOnConnectionFailure = true`, `Logging:Enabled = false` e `ProviderOptions` default + `KeyPrefix = "kcm"` e `TimeoutSeconds = 2`) e `ChecklistSharing:MultiTierCache` (`Protection` com `Zstd = 3`, `MinBytesToCompress = 1024`, `AesGcm = 2`; `L1Memory` `300s`; `L2Distributed` `Redis` `3600s`, `ReadTimeoutMilliseconds = 300`, `WriteTimeoutMilliseconds = 1000`, circuit breaker `3`/`30s`). Seção `Serilog` mantida intacta por regra do PO (`25/12/2026`).
- **Backend (`CacheResilienteCompartilhamento` v0.6):** `SharedChecklistCacheService` atualizado com chave `share:v3:{sha256}` (e `checklist:share:v2:{token:N}` no modo legado), proteção única (`ProtectedCacheEntry`) cifrada uma vez com chave exclusiva de 32 bytes Base64 em `Protection:CryptographyKey` (`fail-closed`), Redis L2 exigindo TLS (`rediss://` em URI ou `ssl=True` no formato clássico), circuit breaker compartilhado entre leitura/escrita e remoção sempre tentando L2 com 1 retry e sem breaker, promoção L2→L1 sem consulta ao banco (`D11`), tempos fixos (`D2`/`D3`), logs estruturados (`RN-27`) e invalidação isolada após commit com `CancellationToken.None` em todos os fluxos (`PUT`, `PATCH`, mudança de status, `DELETE` incluindo vencidos, exclusão de conta, troca de login e backfill job) sem `SetAsync` em escrita (`RN-02`).
- **Guia App Service (`CRC-27`):** `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` atualizado para o conjunto v0.6.
- **Correções da revisão:** `ChecklistSharing:Cache:Enabled=false` passa a desligar L1 e L2 (D7); `redis://...?ssl=true` e `CustomDistributed` preenchido desligam o L2; só `AesGcm` com `Zstd` ou `None`; cache desligado sem o serviço de proteção; releitura do PATCH sem cancelamento após o commit; `SharedChecklistCacheStartupCheck` emite os logs na subida e aquece o Redis em segundo plano.
- **Segunda revisão:** o L2 exige o esquema efetivo `rediss` (`SslScheme`, senão `Scheme`) e `SupportedSchemes` com `rediss`; `ICacheService` é resolvido só no aquecimento e a falha dele sai como `Error`.
- **Timeout do L2:** a falha tardia da tarefa abandonada é observada, para mensagem, host e porta do Redis não chegarem ao log global (RN-23/RN-27).
- **Validação oficial (`Release`):** `dotnet build` com **0 Aviso(s), 0 Erro(s)**; `dotnet test` com **1265 Core + 156 API = 1421/1421 aprovados**.
- **Docs transversais:** `PROJECT_GUIDELINES.md`, `README.md` (`CRC-30`) e achado §12 de `ProtecaoCompartilhamentoExportacao` (`CRC-31`) atualizados.
- **Pendências externas/manuais:** commit manual e movimentação da pasta para `done/` (`CRC-33`); publicação com os segredos em produção (`CRC-26`, pulada por decisão do PO).

---

## Pergunta sobre amputação removida da Completa (`2026-12-25`)

- **Remoção:** a pergunta `item_attraction_amputees` ("Pessoas com amputação") saiu da edição Completa, por decisão do PO (tema sensível e incomum). A Mínima não muda.
- **Respostas e padrões do perfil:** respostas já salvas e padrões do perfil dessa pergunta deixam de aparecer e são descartados ao salvar, sem erro.
- **Totais da Completa:** 185 perguntas (eram 186), 14 grupos, 88 opções (eram 91), 287 UIDs (eram 291), 16 perguntas elegíveis ao perfil (eram 17) e 8 perguntas convertidas de escala para escolha única (eram 9). O grupo "Atração física e fantasia" passa a ter 8 perguntas (eram 9).
- **Mínima:** 51 perguntas, 9 grupos, 91 UIDs e 6 elegíveis ao perfil, sem alteração.
- **Catálogo flexível:** a validação aceita incluir ou remover perguntas e opções, como preparação para o editor de checklist. Pergunta ou opção removida deixa de aparecer ao carregar, sem erro, e a resposta só é apagada quando o dono salva; pergunta incluída aparece como não respondida nos checklists existentes. As quantidades vêm do catálogo, sem número fixo no script, e os ids removidos entram em `RETIRED_IDS`.

---

## Backup com conta vazia e seções do preenchimento (`2026-12-24`)

- **Restaurar backup com conta:** o passo 0 de `/checklist` também aparece para quem está na conta e ainda não tem respostas (o pré-preenchimento do perfil não conta). Some quando há respostas e enquanto a conta não foi consultada sem falha, para não substituir um checklist salvo. Sem conta, nada muda. Texto `exportStep3Hint` ajustado nos 3 idiomas.
- **Importar sem respostas:** se ainda não há respostas suas, o backup entra direto. Um arquivo da Completa não pede confirmação, e um arquivo da Mínima com a Completa aberta começa um novo checklist da Mínima antes de importar. Se isso não for possível (falha, sincronização em erro ou respostas salvas na conta por outro aparelho), aparece um aviso e nada muda. Com respostas suas, nada muda no comportamento.
- **Respostas da conta que o app não consegue abrir:** nesse caso a opção de restaurar backup continua oculta, para não substituir o checklist salvo.
- **Entrar na conta com o mesmo conteúdo do navegador:** quando o rascunho guardado neste navegador é igual ao checklist da conta, as respostas agora aparecem na tela antes de o rascunho ser apagado. Antes a tela podia ficar vazia, e uma edição substituiria o que estava salvo.
- **Importação com envio lento ou com falha:** a tela de preenchimento só abre depois do envio (no máximo 15 segundos de espera), sem aviso de conflito falso. Se o envio falhar, aparece o aviso de falha, as respostas continuam na tela e são reenviadas. Se o envio ainda não terminou quando a tela abre, o aviso diz que as respostas estão sendo salvas na conta, e o que for alterado nesse meio tempo é enviado em seguida. Alterações ainda não enviadas deixaram de ser dadas como salvas ao trocar de tela.
- **Seções do preenchimento:** modo de visualização, progresso e legenda continuam abertos ou fechados ao voltar à tela (`kcm_checklist_chrome_v1`, só neste navegador). A chave é apagada na exclusão da conta (`R-GOV-ACCOUNT-DELETION`).

---

## Contas na mesma aba, várias abas e setas no Guiado (`2026-12-25`)

- **Privacidade (LGPD):** quando outra conta entra na mesma aba depois de uma sessão expirada, as respostas, o rascunho local e o link da anterior são descartados; a mesma conta mantém o que não foi enviado.
- **Sessão encerrada:** respostas atrasadas de link, "Iniciar novo" e exclusão não se aplicam à conta seguinte.
- **Várias abas:** a renovação da sessão é feita uma aba por vez, com um prazo único de 8 s para a espera e a requisição.
- **Sessão que chega depois da tela:** a conta é consultada e reconciliada antes de qualquer envio; sem consulta, nada substitui as respostas da conta.
- **Salvar e limpar:** nada é enviado enquanto a conta é consultada; "Limpar tudo" desiste se a sessão mudar.
- **Modo Guiado:** `←` e `→` mudam de passo, com dica na tela (oculta em aparelhos de toque); chave `stepperShortcutHint` nos 3 idiomas.
- **Telas com recorte:** conteúdo, cabeçalho, rodapé, avisos e Preenchimento Rápido respeitam as áreas seguras laterais.
- **Baseline (frontend):** Jest 269 suítes / 2591 testes (92,93% Statements / 81,25% Branches / 93,40% Functions / 92,81% Lines); 932 chaves i18n. Backend inalterado.
- **QA:** a rodada de 25/12/2026 aprovou 22 cenários e a regressão; os riscos foram corrigidos nesta rodada e a reexecução parcial foi aprovada.

## Importação, limpeza e novo preenchimento com conta (`2026-12-25`)

- **Conflito falso:** conteúdo igual ao da conta não abre mais "duas versões" quando o rascunho não tem `origin`; a importação JSON passou a preservar `origin` e `reviewStatus`.
- **Importação descartada:** quem mantém as respostas da conta vê que o arquivo não foi aplicado, em vez de "Backup restaurado".
- **"Limpar tudo":** espera o envio em curso, só anuncia depois da exclusão confirmada e avisa a falha.
- **Login:** resposta alterada durante o envio continua pendente e é reenviada.
- **"Iniciar novo":** consulta a conta antes de substituir o registro e não apaga em silêncio respostas que a tela não mostrou.
- **Preenchimento durante a restauração:** as perguntas só aparecem depois que a conta responde; se a consulta falhar ou passar de 15 s, o preenchimento fica pausado com "Tentar novamente".
- **Conta desconhecida:** com a consulta em falha, nenhum envio de respostas sobrescreve o registro.
- **Saída da conta:** consulta ou salvamento em curso é descartado no logout ou na troca de conta.
- **Backup JSON:** entrada só com `origin`/`reviewStatus` não conta como resposta.
- **i18n:** `accountLoadError`, `importKeptAccount`, `clearError` e `checklistStartNewUnseenMessage` nos 3 idiomas.
- **Baseline (frontend):** Jest 268 suítes / 2547 testes (92,80% Statements / 81,03% Branches / 93,28% Functions / 92,68% Lines); 931 chaves i18n. Backend inalterado nesta rodada.
- **QA:** a rodada de 25/12/2026 reprovou; a reexecução está pendente. O cenário 9 (mudança feita menos de 2,5 s antes de sair da tela) é comportamento aceito pelo PO.

---

## Proteção no compartilhamento do checklist (`2026-12-24`)

- **Controle por link (`allowPartnerExport`):** o dono pode desligar exportação, impressão e seleção/cópia de texto para quem abrir cada link compartilhado (padrão `true`, inclusive em links existentes e quando o campo está ausente). A escolha pertence ao link e não afeta `/checklist/export` do próprio dono.
- **Backend:** coluna `AllowPartnerExport` em `kink_consent.UserKinkChecklistShares` (`HasDefaultValue(true)` + `HasSentinel(true)`), migration `AddShareAllowPartnerExport` (aplicada em 24/12/2026 com `dotnet ef database update`); campo em `GenerateChecklistShareRequestDto`, `ChecklistShareDto`, `SharedChecklistPublicDto` e `UserKinkChecklistDto`; propagação em `SharedChecklistCacheService`/`SharedChecklistCacheEntry`; alternância sem trocar token, sem recapturar perfil quando só a exportação muda e com reset explícito no reaproveitamento de linha do plano gratuito; chaves `Checklist.SharePartnerExportAllowed`/`Blocked` nos 3 `.resx`.
- **Frontend:** opção na criação e no link ativo em `ExportSharePanelComponent` (efeito imediato, reversão visual em falha e selo de estado); `SharedChecklistPageComponent` com `partnerExportBlocked`, remoção da etapa de exportação e `.shared-page__offscreen-host`, proteção dos 5 métodos, `@media print` com aviso, atalho `Ctrl+P`/`Cmd+P`, diretiva `appContentProtection` (`copy`, `contextmenu`, `dragstart`) e `user-select: none` na pré-visualização; 9 chaves i18n novas e frase em `helpSecShareBody` nos 3 idiomas.
- **Limitação explícita:** proteção de dissuasão; não impede captura de tela nem leitura via DevTools.
- **Baseline:** Jest 267 suítes / 2507 testes (92,72% Statements / 80,84% Branches / 93,24% Functions / 92,59% Lines); NUnit 1149 Core + 154 API; 927 chaves i18n.
- **Pendente manual/externo:** testes manuais em desktop/mobile/PWA/leitor de tela (`PCE-41`, `PCE-42`) e revisão/stage/movimentação para `done/` (`PCE-52`).

---

## Alinhamento das perguntas, Sonar e pastas de `docs/` (`2026-12-24`)

- **Perguntas de escolha:** as opções começam na mesma coluna das perguntas de escala e de texto. Em espaço estreito, o título continua acima. Escala e texto não mudaram.
- **Texto en-US:** a pergunta "Bastinado" passa a se chamar "Foot whipping"; pt-BR e es-ES continuam "Bastinado".
- **Rodapé (3 idiomas):** o aviso termina em "para sua segurança e privacidade". A Política de Privacidade continua explicando que o sistema consegue abrir a cópia on-line.
- **Restaurar backup:** virou o passo 0 da tela inicial, antes da edição, e só aparece para quem não está na conta; com conta, as respostas já ficam salvas on-line. O texto da exportação acompanha.
- **Painel:** o texto de abertura agora diz "Escolha uma ferramenta abaixo para utilizar.", nos três idiomas.
- **Ícone informativo:** voltou ao Preenchimento Rápido e fica logo ao lado do título em todos os modos e tamanhos de tela; abre a explicação da pergunta.
- **Modo Clássico:** as escalas de "Dar" e "Receber" começam abaixo do título, próximas uma da outra, com o cabeçalho alinhado.
- **Telas pequenas e toque (`2026-12-25`):** no Modo Clássico as bolinhas cabem a partir de 320px e ganham área de toque mais alta; realces de passagem do mouse não ficam presos após o toque; os botões de informação e leitura das perguntas têm 44px no toque.
- **Perguntas de escolha e texto (`2026-12-25`):** em escolha única, múltipla e texto livre, o controle fica abaixo da pergunta e ocupa toda a largura do cartão: 2 colunas a partir de 22rem de controle (3 nas de três opções a partir de 36rem) e 1 coluna abaixo disso. A opção que sobraria sozinha numa linha ocupa a linha inteira. "Não se aplica" e "Prefiro não responder" ficam lado a lado, num bloco mais discreto; no texto livre, o contador fica junto do campo.
- **Modo Clássico (revisto em `2026-12-25`):** as colunas "Dar" e "Receber" voltaram a dividir a largura da linha, centralizadas; juntas à esquerda ficaram compactadas demais. O ícone informativo continua ao lado do título.
- **Fotos e vídeos durante a cena e nomes reais:** nova opção "Sim, concordo" nas duas perguntas, nos três idiomas. A Completa passa a 91 opções e 291 UIDs; os UIDs existentes não mudaram. Publicar o backend antes do frontend.
- **Múltipla escolha:** "Sistema de Safeword" (Mínima e Completa) e "Proteção e saúde sexual" (Completa) passam de escolha única a múltipla escolha. A resposta única já salva vira uma lista de um item ao carregar, inclusive com "Outro" e nas respostas padrão do perfil; a API aceita os dois formatos. A dica do safeword sugere incluir um sinal não verbal. Sem migration e com os mesmos UIDs. Publicar o backend antes do frontend.
- **Ícones dos papéis no Preenchimento Rápido:** desenhos próprios para Dar (pessoa em pé com o braço estendido; a versão com o símbolo do BDSM fica no catálogo como `give-symbol`), Receber (pessoa em pé de mãos abertas), Dominante (chicote) e Submisso(a/e) (coleira com elo), em três tons da cor do tema.
- **Ícones definidos no catálogo:** cada grupo da Mínima e da Completa informa os seus em `icons`. Os de escala já usam; os de escolha e texto usam `null`. Uma pergunta também pode definir o seu; sem ele, vale o do grupo. Perguntas de exemplo já têm ícone próprio (safeword, cuidados posteriores, alergias, gatilhos, materiais de bondage, instrumentos de impacto, coleira e guia; na Completa, também fotos e vídeos, duração de bondage e voyeurismo), com novos nomes (`shield`, `care`, `medical`, `mind`, `link`, `tools`, `camera`, `timer`, `eye`) desenhados pela fonte de ícones. O desenho não tem mais quadro colorido atrás e segue a cor do tema. "Em Mim" e "Em Parceiro(a/e)" ganharam figuras próprias, sem indicação de gênero. A mão com chicote e a figura ajoelhada são variantes (`flogger`, `kneeling`), usadas em perguntas de dominação e submissão: dinâmica D/s, disciplina consensual e, na Completa, Mestre(a) e escravo(a).
- **Catálogo de ícones por tema:** 82 ícones em `CHECKLIST_ICON_CATALOG`, com os tipos de pergunta, os papéis e um tema por grupo, para o editor de checklist carregar no futuro. Doze desenhos novos (cordas, mãos atadas, palmatória, chicote e outros). Os ícones das perguntas atuais não mudaram.
- **SVG em arquivo externo:** os ícones dos papéis e o logo da Microsoft viram arquivos `.svg`; os mascotes animados passam a `.component.svg`, como a marca e o loading. Sem mudança visual; um teste impede desenho novo dentro de HTML ou TypeScript.
- **Ordem dos grupos:** novo campo `orderGroup` em cada grupo do catálogo (Mínima e Completa). Os grupos de escolha e texto aparecem antes dos de escala em todas as telas e exportações, nos três idiomas; "Atração física e fantasia" sai do meio das escalas e passa a ser o terceiro da Completa. Dentro de cada parte, a ordem continua a mesma. Sem migration; as respostas não mudam.
- **Barra de progresso:** a parte forte mostra onde a pessoa está e recua ao voltar; o total respondido (número, tom claro e valor para leitor de tela) não muda. Segue a pergunta no Preenchimento Rápido, a categoria no Guiado e a rolagem no Clássico e na Página Única.
- **Sonar, frontend:** `Object.hasOwn`, `dataset`, `\d`, `toHaveLength`, ordenação separada do `map` e import sem uso removido; um teste do catálogo passou a conferir o conteúdo carregado.
- **Sonar, backend:** a validação de cada resposta foi dividida em três métodos (escala e recusa; origem e revisão; "Outro"), sem mudar as regras; testes com `Assert.EnterMultipleScope`.
- **Documentação:** features concluídas em `Features/done/`, planejadas em `Features/peding/` e rejeitadas em `Features/rejected/`; guias de qualidade e de pacotes em `SonarAndUpdate/`; documentos do backend, marca, exemplos e referências em `others/`. Links dos documentos principais atualizados.

## Preenchimento Rápido: "Dar" e "Receber" na mesma tela (`2026-12-24`)

- **Um passo por pergunta:** os dois papéis aparecem juntos, cada um com título, ícone e frase que explica o lado (Completa: 186 passos, antes 344).
- **Teclas:** `1` a `6` respondem o primeiro papel e `Q W E R T Y` o segundo; repetir desmarca, `=` usa a mesma resposta nos dois e `0` limpa os dois. Tecla mantida pressionada é ignorada.
- **Avanço:** só com os dois papéis respondidos; o aviso diz qual falta. A regra de conclusão e de progresso não mudou.
- **Celular e tablet:** um lado aberto por vez abaixo de 600px; lado a lado a partir daí. Em aparelho só de toque, teclas e dica de atalhos não aparecem.
- **Restaurar backup:** o botão saiu de `/checklist/export`, que só baixa o backup; a restauração continua na tela inicial do checklist.
- **Revisão:** `Enter` ou `Espaço` mantido não repete mais ações; atalhos ignorados com menu ou diálogo aberto; teclado numérico sem `NumLock` navega; escalas em 2 colunas; anúncio com o nome do papel; sem tooltip do "Próximo" no toque; explicação do modo atualizada na tela inicial.
- **Correções:** o PDF Clássico repetia a resposta com "Outro" preenchido; campos de texto com 16px em aparelhos de toque (sem zoom no iPhone); recusas com alvo de 44px.
- **Recusas no Preenchimento Rápido:** a opção marcada usa a cor do tema também nas perguntas de texto; nos outros modos continua verde.
- **QA no navegador, atalhos:** não agem mais com o painel de acessibilidade ou o menu do celular abertos (agora diálogos não modais nomeados); `Insert` do teclado numérico sem `NumLock` não limpa; `Enter` ou `Espaço` mantido não repete a marcação na múltipla escolha.
- **QA no navegador, foco e rolagem:** escolher o modo com clique ou toque leva o foco à pergunta; em telas a partir de 1024px o bloco do topo deixa de ser fixo só no Preenchimento Rápido; ao trocar de pergunta, a página mostra o título se ele estiver escondido.
- **Sem mudança** no backend, no catálogo, no formato das respostas e nas demais exportações. Detalhes em [PreenchimentoRapidoDarReceber](./Features/PreenchimentoRapidoDarReceber/README.md).
- **Baseline:** Jest 266 suítes / 2441 testes; 917 chaves i18n.

## "Não se aplica" e "Prefiro não responder" (`2026-12-24`)

- **Perguntas sem escala:** escolha única, múltipla e texto ganharam as duas recusas, exclusivas, num bloco "Outras respostas". Contam como respondidas e aparecem no link público e nas exportações.
- **Minimização:** ao recusar, o texto livre e o "Outro" saem do estado, do envio e das exportações.
- **Conversão:** a escala antiga "Não se aplica" das nove perguntas convertidas vira a recusa de mesmo nome.
- **Contrato:** campo `optOut` (`ChecklistOptOutType`), sem migration. **Deploy: backend antes do frontend.** Detalhes em [OpcoesDeRecusa](./Features/done/OpcoesDeRecusa/README.md).
- **Preenchimento Rápido:** as recusas seguem a numeração (até 9); as dicas de singular saíram, pois sempre há ao menos três opções.
- **Correção:** na escolha única, digitar em "Outro" e sair do campo apagava a resposta. O defeito era anterior às opções de recusa.
- **Baseline:** Jest 259 suítes / 2168 testes; NUnit 1121 Core + 153 API; 908 chaves i18n.

## Correções da revisão e do QA (`2026-12-24`)

- **Conflito só de modo ou de versão:** no `409`, o app compara as respostas com a conta antes de perguntar. Iguais: adota a versão remota sem diálogo, vale o modo mais recente e reenvia uma única vez só se o modo do aparelho for o mais novo. Diferentes: o diálogo continua.
- **Modo remoto:** só é adotado quando há resposta com conteúdo real (entrada só com metadados não conta).
- **Revogação do link:** a falha ao revogar depois de gravar não vira erro nem conflito de versão; registra só o tipo do erro e o cache é sempre invalidado.
- **Tablet (768 a 1023 px):** o bloco de visualização, progresso, categorias e legenda deixa de ser fixo; o desktop não mudou. O salto por categoria desconta só o que está fixo.
- **Celular:** "Voltar ao topo" oculto abaixo de 768 px em todos os modos de preenchimento.
- **Acessibilidade e texto:** a múltipla escolha tem um único grupo rotulado; a dica de atalhos com uma opção só cita a tecla 1.
- **Testes:** o teste de falha na leitura do modo salvo força a decifragem a falhar e confere que o log leva só o tipo do erro.
- **Baseline:** Jest 256 suítes / 2107 testes; NUnit 1081 Core + 153 API; 906 chaves i18n.

## Autosave, modo na conta e opções em cartões (`2026-12-23`)

- **Correção (crítica):** o salvamento automático apagava o checklist on-line quando ele não tinha respostas (`DELETE` cerca de 3 s após abrir o preenchimento). Agora nunca exclui: ao remover a última resposta envia o documento vazio com a versão esperada; a exclusão só ocorre por ação explícita.
- **Modo de preenchimento na conta:** salvo no `answersJson` (`viewMode` e `viewModeUpdatedAt`), vale o mais recente entre aparelhos; valor inválido é ignorado. Sem migration.
- **Escolha única:** clicar de novo (ou Espaço) desmarca.
- **Preenchimento Rápido:** dica de atalhos por tipo de pergunta e navegação por setas entre as opções de escolha única.
- **Opções em cartões:** escolha única e múltipla em grade conforme a largura, com seleção em verde.
- **Link compartilhado:** ao esvaziar o checklist (salvamento sem nenhuma resposta), o link ativo é revogado e o cache do link é invalidado; o checklist vazio continua na conta.
- **Teclas numéricas no Preenchimento Rápido:** repetir o número da resposta marcada (escala ou escolha única) desmarca e não avança.
- **Baseline:** Jest 256 suítes / 2097 testes; NUnit 1078 Core + 153 API; 904 chaves i18n.

## Ordem alfabética das perguntas e ajustes de UX (`2026-12-23`)

- **Ordem:** na Mínima e na Completa, as perguntas de cada grupo seguem a ordem alfabética do idioma em todas as telas, no link compartilhado (idioma do visitante) e nas exportações. A Safeword deixa de ficar no topo de Segurança. O PO aprovou a mudança de ordem no layout Clássico. Detalhes em [OrdenacaoAlfabeticaPerguntas](./Features/done/OrdenacaoAlfabeticaPerguntas/README.md).
- **Modo "Visão Completa"** passa a se chamar **"Página Única"** (só texto; o valor `full` não mudou). O selo do cartão desse modo virou "Visão completa" (en-US "Full view", es-ES "Vista completa").
- **Painel:** com preenchimento em andamento, o botão continua no modo que a pessoa usava; cartão cresce no hover.
- **Início do checklist:** título e subtítulo novos, ação principal com contorno forte, "Migrar e continuar neste modo" no carrossel e selo "Bom no celular" no Preenchimento Rápido.
- **Correções:** "Voltar ao topo" não cobre o "Próximo" no celular; contraste AA nos botões verdes e no hover do botão principal do Escuro Vermelho; rodapé respeita a área segura.
- **Baseline:** Jest 255 suítes / 2045 testes; 901 chaves i18n. Backend sem alteração.

## Perguntas de escala convertidas em escolha única (`2026-12-23`)

- **Catálogo Completo:** nove perguntas (fotos e vídeos, marcas visíveis, nomes reais e seis de atração e fantasia) passam a escolha única com opções próprias, elegíveis ao perfil (8 para 17). A Mínima não mudou.
- **Grupo:** "Tempo máximo de contenção" saiu de Bondage e Contenção (17) para Segurança, Saúde e Aftercare (9), com os mesmos UIDs.
- **Respostas antigas:** conversão conservadora ao carregar, sem criar resposta afirmativa.
- **Textos:** dicas revistas nas três culturas.
- **Catálogo:** Completa com 89 opções e 289 UIDs.
- **Baseline:** Jest 252 suítes / 2000 testes; NUnit 1046 Core + 151 API; 901 chaves i18n.
- **Deploy:** backend antes do frontend. Detalhes em [PerguntasEscolhaUnica](./Features/done/PerguntasEscolhaUnica/README.md).

## Ajuste pós-entrega da interface do checklist (`2026-12-23`)

- **Painel:** seção "Ferramentas" com um cartão Checklist (escolher edição ou Preenchimento Rápido).
- **Início do checklist:** passo 1 com a edição (marca e desmarca) e passo 2 com o modo; continuar e migrar usam o último modo; iniciar novo disponível na migração.
- **Aparência:** botões em pílula, contorno verde na seleção (também na exportação), selos de progresso, tokens por tema.
- **Navegação:** rolagem ao topo, foco no conteúdo e botão "Voltar ao topo"; "Ir para o painel" na landing.
- **Textos:** revisados nas três culturas.
- **Baseline:** Jest 250 suítes / 1921 testes; 901 chaves i18n. Backend sem alteração.

## Fechamento da RevisaoCompletudeChecklist (`2026-12-23`)

- **Feature concluída:** QA logado e visitante aprovados com as edições Mínima e Completa; `UserCustom` e `TemplateCustom` recusados no checklist base.
- **Catálogo:** Mínima com 91 UIDs; Completa com 14 grupos, 186 perguntas, 60 opções e 260 UIDs.
- **Baseline:** Jest 247 suítes / 1881 testes; NUnit 1018 Core + 151 API; 882 chaves i18n.
- **Deploy:** aplicar a migration `AddChecklistVersionType` pela Direct Connection (5432).
- **Documentação:** pasta movida para [done/RevisaoCompletudeChecklist](./Features/done/RevisaoCompletudeChecklist/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md), com as pendências conhecidas registradas no progresso.

## Etapa 6 da RevisaoCompletudeChecklist: painel "Checklists" (`2026-12-23`)

- **Painel:** "Ferramentas" virou "Checklists", com um cartão por edição (Mínimo e Completo), selo "Em uso" e progresso.
- **Ações:** Começar, Continuar, Iniciar novo (também em outra edição, com confirmação) e "Continuar e migrar", que mantém as respostas, não tem volta e abre o checklist. Não há descida.
- **Configuração:** `checklistVersions.offered` em `ui-behavior.json` (padrão `[0, 1]`), validado no prebuild.
- **Acessibilidade:** o cartão não é mais um link; cada ação é um botão com rótulo que inclui a edição.

## Etapa 4 da RevisaoCompletudeChecklist: duas edições preenchíveis (`2026-12-23`)

- **Edições:** o checklist passa a ter a Mínima (`checklist-v1.json`, `versionType` 0) e a Completa (`checklist-v1-complete.json`, `versionType` 1), no frontend e no backend. O catálogo ativo é por edição (`ChecklistCatalogService.activate`); carregar outra edição no perfil ou no link não troca o checklist em preenchimento.
- **Subida e início:** Mínima para Completa mantém as respostas e não volta; iniciar direto na Completa descarta a Mínima, com confirmação. A importação confirma a subida e recusa a descida. O autosave é exclusivo e o progresso, a exportação e o link seguem a edição.
- **Backend:** respostas lidas e validadas pela edição; `PUT` de app antigo é mesclado; descida recusada; aviso de versão só para edição que o app não preenche.
- **Textos:** `orderLanguage` por grupo em `i18n/questions/groups/{lang}.json` (vale se definido, senão `order`).
- **Perfil (RC-64):** elegíveis 6 na Mínima e 8 na Completa (`item_safer_sex_barriers` e `item_bondage_duration`); padrões validados contra a Completa; na subida o perfil preenche só as perguntas novas vazias.
- **Ferramentas:** `npm.cmd run catalog:uids -- --check` confere os dois arquivos e a regra de elegibilidade ao perfil.
- **Pendência (resolvida na Etapa 6, acima):** cartões "Mínimo" e "Completo" no painel "Checklists".

## Marca com versões das datas comemorativas (`2026-12-21`)

- **Marca em SVG inline:** o `<img src="brand-mark.svg">` do header e do rodapé virou o componente `app-brand-mark`, com 16 versões do diabinho (padrão, Natal, Ano Novo, Namorados, Halloween, Dia do Fetiche, BDSM Day, Orgulho, Trans, Lésbica, Bissexual, Consciência Negra, Dia da Mulher, violência contra mulheres, AIDS e trabalhadoras e trabalhadores do sexo). Acessórios são peças isoladas em `shared/components/brand-mark/pieces/`.
- **Escolha da data:** `BrandVersionService` e `core/config/brand-versions.json` (campanhas), somados às temporadas de `loading-seasons.json`. Precedência: dia exato, temporada, mês, padrão. Em 11-20 a marca mostra a Consciência Negra e o tooltip lista as duas campanhas. Vale nos modos sóbrio e festivo; o hover continua com o diabinho animado e o tridente.
- **Quadro e acessibilidade:** `viewBox` `-6 -9 100 100` na marca e no trident do hover (o diabinho padrão fica cerca de 2% menor). A marca é decorativa (`aria-hidden`); o link segue anunciando o nome do app. Sem texto novo em i18n.
- **Referência:** `public/brand-mark.svg` fica no projeto, sem uso nos templates.
- **Ajustes D14 a D16:** laço do Dia da Mulher rosa `#ec4899`; bandeira do Orgulho vira Progress Pride (chevron na peça `flag`, input `chevron`); chave `brandCampaign0612` nos três idiomas, e o tooltip de 06-12 mostra só o Dia dos Namorados.

## Aquecimento da API desligado por padrão (`2026-12-19`)

- **Custo:** o site não chama mais `GET /health` na abertura, para a API poder dormir quando não há uso. `apiWarmup.enabled` passou a `false` em `ui-behavior.json`.
- **Para religar:** `KCM_API_WARMUP_ENABLED=true` no build ou `apiWarmup.enabled: true` no JSON. Efeito de ficar desligado: a primeira ação que usa a API pode demorar mais quando ela estiver dormindo.

## Revisão institucional, onda 6: rodapé, avisos, erros e API (`2026-12-19`)

- **Textos** de `common`, erros de conta e de login, avisos de salvamento e mensagens da API (`.resx`) reescritos nos 3 idiomas, conforme `docs/Improvements/done/RevisaoInstitucional/PROPOSTA_RODAPE_API_ONDA6.md`. As páginas de Status não mudaram.
- **Fatos corrigidos:** o aviso do rodapé não promete mais criptografia; apagar as respostas com conta também apaga a cópia on-line e o link.
- **Login:** aceita letras, números, ponto, sublinhado e hífen, com a mesma regra na tela e na API. Antes, a API recusava o ponto que a tela aceitava.
- **Senha:** a tela usa a mesma lista de símbolos da API. Antes, aceitava símbolos que a API recusava, como `~`.

## Revisão institucional, onda 5: Suporte e avisos nas telas (`2026-12-19`)

- **Textos reescritos nos 3 idiomas** em Suporte, Exportar, Perfil, Painel, Login e início do checklist, conforme `docs/Improvements/done/RevisaoInstitucional/PROPOSTA_SUPORTE_AVISOS_ONDA5.md`. O es-ES de Exportar e Perfil, que estava em parte em inglês, foi traduzido.
- **Fatos corrigidos:** "Iniciar novo" com conta também apaga a cópia on-line e o link; o link sempre mostra um nome; trocar a senha desconecta todos os aparelhos, inclusive o atual.
- **Rótulos:** "Exportar JSON" e "Importar JSON" viraram "Baixar backup (JSON)" e "Restaurar backup (JSON)"; no Perfil, "Salvar e compartilhar perfil" virou "Salvar informações".
- **Privacidade:** a explicação de como atualizar o perfil no link citava um botão que a tela não mostra. Texto corrigido e `.md` do backend regenerados.

## Bloco 4: tabela única de aceites e conteúdo apresentado (`2026-12-19`)

- **Tabela única (pedido do PO):** `UserKinkAcceptedTermArchives` foi eliminada. `UserKinkAcceptedTerms` ganhou `OriginalUserKinkId`, `ArchiveReason`, `ArchivedAtUtc` e `AccountDeletedAtUtc`; `UserKinkId` passou a ser opcional (só o aceite vigente o preenche) e a FK passou a `SetNull`. Substituir a versão ou apagar a conta **solta a própria linha** (sem copiar nem apagar) em vez de duplicá-la. Índices parciais em `OriginalUserKinkId` e `LoginSnapshot`. Plano: [PLANO_UNIFICACAO_TABELAS_ACEITE](./Improvements/done/others/PLANO_UNIFICACAO_TABELAS_ACEITE.md).
- **`TermsDocumentVersions` eliminada:** o texto embutido (`TermsSnapshots` + catálogo) já era a fonte; a tabela, o repositório, `TermsDocumentSeeder`, `TermsDocumentSeedHostedService` e `TermsDocumentConflictException` saíram. O que liga o aceite ao texto continua na linha: `TermsLanguage`, `TermsContentSha256` e `TermsPublishedAtUtc`.
- **Conteúdo apresentado no aceite:** o backend embute os `.md` atuais dos Termos e da Política (`Infrastructure/Resources/LegalDocuments`, 6 arquivos gerados do frontend por `npm run legal:docs`, com `legal:docs:check`) e cada aceite grava, comprimido na própria linha, o documento único apresentado (`AcceptedContentCompressed` + `AcceptedContentCompression`; `TermsContentSha256` passa a ser o hash do conteúdo gravado). Table splitting: login, refresh e leituras de usuário não carregam o conteúdo. Serviço interno de leitura com conferência de hash; nenhum endpoint, DTO ou log o expõe.
- **Proteção contra grafo antigo:** o `DbContext` também protege o conteúdo e cobre o caso "grafo lido antes da substituição e gravado depois"; só `RecordAcceptanceAsync` e `HardDeleteWithCascadeAsync` podem gravar o aceite.
- **Subida:** `TermsStartupCheck` substitui o serviço de carga: registra as versões efetivas dos Termos e falha com mensagem clara se faltar algum dos seis `.md`.
- **Migration `UnifyTermsAcceptanceTables`:** copia os arquivados para a tabela única (`INSERT ... SELECT`, conferindo as quantidades) e só então elimina as duas tabelas; o `Down` as recria e devolve os arquivados. Aplicar antes do deploy da API.

---

## Onda 4: textos do Sobre, da Ajuda e do Download (`2026-12-19`)

- **Sobre e Ajuda:** textos reescritos nos 3 idiomas conforme `docs/Improvements/done/RevisaoInstitucional/PROPOSTA_SOBRE_AJUDA_DOWNLOAD_ONDA4.md`. A Ajuda ganhou três seções: entrar com Google ou Microsoft, preencher o perfil e apagar a conta.
- **Download:** instalação pelo navegador (Chrome ou Edge) e novo passo a passo do iPhone (`data-testid="download-iphone"`). Os botões Android e iOS ("Em breve") e a seção de avaliações continuam, à espera dos apps.
- **Perfil:** "Tu perfil" e "Guardar perfil" em es-ES; o aviso ao desvincular não manda mais criar senha, o que não é possível em contas só do Google ou da Microsoft.
- **Termos 1.1.0:** data de publicação `2026-12-19` e `TermsOfUse:MinimumRequiredVersion = 1.0.0`: quem já aceitou a 1.0.0 não aceita de novo nesta etapa.
- **Landing e SEO:** "desejos" virou "práticas e fetiches", com limites e consentimento; nova `og-image.png`.

---

## Onda 3: textos da Landing e do SEO (`2026-12-19`)

- **Landing e SEO:** textos de `pages/landing` e `pages/seo` (pt-BR, en-US, es-ES) reescritos conforme `docs/Improvements/done/RevisaoInstitucional/PROPOSTA_LANDING_SEO_ONDA3.md` (seções 1 e 5): sem "criptografia", "grátis", "link seguro" nem promessas de comparação automática; escala de seis níveis; "Instalar" no botão do topo; título e descrição de SEO nos limites do spec de paridade.
- **Nota dos depoimentos:** nova chave `landingStoryQuotesNote` (3 idiomas), exibida abaixo do carrossel em `landing-story-band` (`data-testid="landing-story-quotes-note"`) e lida em voz alta nos slides que têm citação.
- **`index.html` e `site.webmanifest`:** descrições, `keywords`, alt das imagens sociais, JSON-LD (`description` e `featureList`; `offers.price` e `isAccessibleForFree` mantidos), falha de inicialização e `<noscript>` alinhados aos novos textos. CSP sem hash de script ou style inline: nenhuma atualização necessária.
- **Leitura em voz alta:** `joinInfoSpeechParts` e `joinSpeechParts` (Termos) unificadas em `joinSpeechParts` (`core/utils/speech-text.util.ts`): sem ponto duplo e com "?" e "!" preservados.
- **Testes:** novos specs de `landing-story-band` e de `joinSpeechParts`; `index-html.spec.ts` confere o título e a descrição contra `seoLandingTitle`/`seoLandingDescription` e valida o JSON-LD.

---

## Termos 1.1.0: novo aceite de todos (Bloco 3, opção C1, `2026-12-18`)

- **Backend:** `V1_1_0` no enum; `TermsVersions` como único ponto de versões e datas de publicação (1.0.0 nula; 1.1.0 = `2026-12-18` UTC); `TermsOfUse:CurrentVersion = 1.1.0` e novo `TermsOfUse:MinimumRequiredVersion = 1.1.0`, validados na subida (`TermsOfUseOptionsValidator`, `ValidateOnStart`). `HasAcceptedCurrentTerms` agora significa "aceitou versão igual ou superior à mínima exigida" e é calculado com as opções em todos os caminhos que devolvem `UserKinkDto` (o valor fixo `V1_0_0` saiu do mapper, que passa a deixar o campo falso).
- **Aceite:** versão explícita diferente da vigente é recusada em `/account/terms/accept` e no cadastro (`Account.TermsAcceptFailed`); versão ausente grava a vigente. `AcceptTerms` copia o aceite anterior para `UserKinkAcceptedTermArchives` (`SupersededByNewVersion`) no mesmo `SaveChanges` que grava o novo; repetir o aceite da mesma versão não arquiva nem altera a prova original.
- **Exclusão x aceite:** `RecordAcceptanceAsync` e `HardDeleteWithCascadeAsync` usam transação curta com bloqueio da linha do usuário (`UserKinkRowLock`, `FOR UPDATE` no PostgreSQL), fechando a corrida apontada na revisão do Bloco 1.
- **Snapshots:** `TermsSnapshots/1.1.0/{pt-BR,en-US,es-ES}.json`, cópia exata dos JSON do frontend. Testes de paridade com o frontend (hash, data de publicação, hash fixo da 1.0.0, versão dos environments).
- **Frontend:** `currentVersion: '1.1.0'` nos environments. Guard, redirecionamento e modal seguem usando `hasAcceptedCurrentTerms`; quem aceitou a 1.0.0 vai uma vez a `/terms/accept`. Sem texto novo e sem cache local do usuário (a sessão é restaurada por `/auth/refresh`).
- **Revisão:** o `DbContext` impede que um grafo antigo regrave o aceite (login/refresh concorrente com o aceite da 1.1.0); evidência usa o snapshot embutido quando o banco falta/falha/diverge; versão não declarada grava evidência nula; desanexa linha que falhou na carga (`ITermsDocumentVersionRepository.Detach`); log de subida com as versões efetivas.
- **Sem migration nova.** `appsettings.json` ganhou `MinimumRequiredVersion`; o `appsettings.Development.json` local pode ter valor próprio.
- **Publicação:** ver "Como publicar" em `docs/Improvements/done/others/PLANO_REGISTRO_ACEITE_TERMOS.md`.

---

## Texto dos Termos versionado e idioma/hash no aceite (Bloco 2.2, `2026-12-18`)

- **Backend:** tabela `TermsDocumentVersions` (texto canônico comprimido por versão e idioma, SHA-256, algoritmo gravado na linha, índice único por tipo, versão e idioma); `TermsContentCanonicalizer` (única função de hash, independente de ordem das chaves e de CRLF/LF); `ITermsDocumentService`; carga inicial idempotente (`TermsDocumentSeeder` + `TermsDocumentSeedHostedService`) das cópias 1.0.0 embutidas, que falha com erro claro se o hash divergir e nunca sobrescreve. Sem endpoint novo.
- **Aceite:** `UserKinkAcceptedTerm` ganhou `TermsLanguage`, `TermsContentSha256` e `TermsPublishedAtUtc` (opcionais), gravados no cadastro e em `AcceptTerms` e copiados para o arquivo na exclusão. `termsLanguage` (opcional, só `pt-BR`/`en-US`/`es-ES`) entra em `AcceptTermsRequestDto` e `RegisterUserKinkRequestDto`; ausente ou inválido grava nulo, sem recusar o aceite.
- **Frontend:** cadastro e `/terms/accept` enviam o idioma realmente exibido.
- **Migration:** `AddTermsDocumentVersions` (PostgreSQL): só a tabela nova, seu índice e as 3 colunas opcionais. Não aplicada em nenhum banco.
- **Deploy:** as migrations (`AddUserKinkAcceptedTermArchives` e `AddTermsDocumentVersions`) precisam ser aplicadas **antes** do deploy da API. **Os Blocos 2 e 3 precisam ir ao ar juntos:** até o Bloco 3, o aceite gravaria o hash da 1.0.0 enquanto a tela já mostra o texto novo.
- **Revisão do Bloco 1:** se o `SaveChanges` da exclusão falha e a conta já não existe, o repositório confere o arquivo e grava a cópia se faltar (conta ainda existente relança; falha na cópia sobe); testes com interceptor; "Desvincular todos" confere o arquivo; comentários que diziam "todos os dados" corrigidos; `terms-acceptance-page` desconecta o `ResizeObserver` ao liberar a caixa; aviso no script `resequence-and-repair-indexes.postgresql.sql` (não usar em `UserKinks`).

---

## Registro do aceite dos Termos preservado na exclusão da conta (`2026-12-18`)

- **Backend:** nova tabela `UserKinkAcceptedTermArchives` (sem FK para o usuário), entidade `UserKinkAcceptedTermArchive` e enum `TermsArchiveReasonType`. `UserKinkRepository.HardDeleteWithCascadeAsync` copia o aceite para o arquivo no mesmo `SaveChanges` que apaga a conta; sem aceite, não arquiva; segunda chamada não duplica; em exclusão concorrente só trata como "já feito" quando a conta comprovadamente não existe mais.
- **Migration:** `AddUserKinkAcceptedTermArchives` (PostgreSQL) cria só a tabela e seus índices. Ainda não aplicada em nenhum banco.
- **Docs:** exceção explícita à `R-GOV-ACCOUNT-DELETION` em `PROJECT_GUIDELINES.md` (§1.7 e §6) e tabela nova em `ARCHITECTURE.md`.
- **Textos:** mensagens de exclusão (`Account.Deleted` e i18n do perfil, 3 idiomas) avisam que o registro do aceite continua guardado. Plano em `docs/Improvements/done/others/PLANO_REGISTRO_ACEITE_TERMOS.md`.

---

## StatusPages — 404, 403, erro grave, banner de rede e sessão expirada (`2026-12-17`)

- **Páginas novas:** `**` mostra o 404 no mesmo endereço (sem redirect), `/forbidden` (403, com `roleGuard` só de UX) e `/error?code=KCM-...` (erro grave com código copiável e trava anti-loop). Todas com noindex via `data.seo`; painel estático de falha de bootstrap no `index.html`.
- **Mascote:** `app-mascot` com 7 poses SVG, `aria-label` i18n e `prefers-reduced-motion`. Textos em `assets/i18n/pages/status/` nos três idiomas.
- **Rede e API:** `resilienceInterceptor` (antes do `authInterceptor`) trata status 0, 429 com `Retry-After`, 503 e 5xx; `NetworkStatusService` e `ResilienceService` guardam o estado. O `app-status-banner` fica sticky abaixo do header (offline, manutenção, 429 com contagem regressiva anunciada pelo leitor de tela só no início e no fim, sessão expirada e restaurado).
- **Sessão expirada:** em rota protegida vai a `/signin?returnUrl=...&reason=expired` com o diabinho dormindo; em rota pública só mostra o banner, e apenas quando a sessão expira durante o uso (no bootstrap a dica é limpa em silêncio). `returnUrl` passa por `sanitizeReturnUrl`.
- **Acessibilidade e tema:** novo token `--kcm-on-accent` garante contraste AA do texto sobre o acento em todos os temas e no alto contraste; foco do h1 ao abrir 404, 403 e erro; CTAs com foco visível.
- **Papéis:** `AppRole` e `AuthUser.roles?` existem só no frontend; a API ainda não envia `roles`.
- **Pendência:** 404 HTTP real (SP-43, SEO B7). O host ainda responde 200 (soft 404).

### Ajustes de UI (`2026-12-17`)

- **Loading de navegação sóbrio:** o fallback entre rotas usa sempre o spinner (`variant="spinner"`), inclusive no modo festivo. O diabinho fica no loading inicial (e após reload por erro de chunk) e no easter egg.
- **Easter egg da página Sobre:** o bloco do mascote no fim da página saiu. O gatilho passou a ser o título e o ícone do cabeçalho, agora um botão com `aria-label`/`title` `aboutMeetMascotCta`, foco visível e a mesma micro-animação (movimento reduzido abre direto).
- **Diabinho no hover da marca:** no header (`.app-shell__brand-badge`) e no rodapé (`.app-shell__footer-brand-link`, que troca `.app-shell__footer-brand-icon` por `.app-shell__footer-brand-devil`), hover e `:focus-visible` trocam o ícone pelo diabinho animado, em CSS puro, só com `(hover: hover)` e sem movimento reduzido.
- **Página 403:** o link de suporte passou a ter alvo de toque mínimo de 44px.
- **Marca do header e do rodapé separada do favicon:** `.app-shell__brand-icon` e `.app-shell__footer-brand-icon` usam `public/brand-mark.svg`, com o diabinho com tridente da v3, que era o publicado. O favicon e os ícones de instalação seguem com a v6.
- **Logo v6 (atual):** a mesma silhueta da v5, sem olhos e sem boca, com fundo transparente em todos os formatos. A v5 (com rosto) foi guardada em `docs/others/brand/favicon-history/`.
- **Logo v5:** volta a silhueta de pessoa com chifres e rabinho da v1, no mesmo degradê carmim, agora com olhos e boca, sem caixa, sem borda e sem aura, com fundo transparente em todos os formatos (`favicon.svg`, `.ico`, PNG 32×32, `apple-touch-icon.png` com o desenho em 80% e `icon-192/512.png` em 70%). A v4 foi guardada em `docs/others/brand/favicon-history/`.
- **Logo sóbrio (v4):** o diabinho com tridente deixou de ser o logo. `favicon.svg`, `favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png` e `icon-192/512.png` agora são uma cabeça redonda com dois chifres, sem rosto, em `#e11d48`, legível em 16 px. O diabinho segue como mascote (loading festivo, páginas de status, hover da marca e easter egg). O conjunto anterior (v3, tridente) foi guardado em `docs/others/brand/favicon-history/`.
- **Rota `/not-found`:** endereço fixo da página 404 para testes e links (`APP_ROUTE_SEGMENTS.notFound`), com noindex e fora do sitemap. A rota curinga `**` continua mostrando a 404 em qualquer endereço inexistente, sem redirect.
- **`favicon-32x32.png`, `apple-touch-icon.png`, `favicon.ico` e ícones do PWA (`icon-192.png`, `icon-512.png`):** gerados a partir do `favicon.svg` com tridente. Os do PWA (`any maskable`) têm fundo escuro opaco em toda a área e o desenho em 62% do quadro, dentro da zona segura do recorte. O `.ico` tem 16, 32 e 48 px em PNG com fundo transparente, como o anterior. O de 32×32 tem fundo transparente. O de 180×180 tem fundo escuro opaco (o iOS pinta a transparência de preto), com margem, e o iOS arredonda os cantos. Os PNG antigos, com a silhueta, foram guardados em `docs/others/brand/favicon-history/`.
- **Campanhas no tooltip da marca:** o `title` do ícone da marca (header e rodapé) mostra a campanha do dia (`brandCampaignMMDD`, mês `brandCampaignMM`, sufixo `_N`), definida só nos JSON de `assets/i18n/brand-campaigns/`; lista inicial com datas LGBTQIA+, mulheres, Consciência Negra, BDSM, AIDS e trabalhadoras/es do sexo. `BrandCampaignService` + testes.
- **Variante tridente do diabinho:** `app-devil-figure` ganhou `variant` (`whip` padrão, para o loading; `trident`). No tridente só a arma balança, com pivô na mão. O hover da marca no header e no rodapé usa o tridente, e o `favicon.svg` virou o diabinho com tridente parado, no mesmo `viewBox` (`-6 -7 98 98`), sem salto de tamanho no hover. As versões anteriores do ícone foram guardadas em `docs/others/brand/favicon-history/`.
- **Mascote da página Sobre alterna a arma:** a cada abertura o easter egg sorteia chicote ou tridente (50%), com título fixo (`mascotEasterEggTitle`: "Diabinho Pervertido", "Perverted Imp", "Diablillo Pervertido", no lugar de "Diabinho do Chicote"). O loading continua com o chicote.
- **Ícone da marca (`public/favicon.svg`):** a silhueta antiga deu lugar ao diabinho do loading em pose parada (sem animação e sem os efeitos do chicote), com fundo transparente, sem moldura e com o rosto no centro vertical para alinhar com o título. Vale para a aba do navegador e para o header e o rodapé. `favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png` e os ícones do PWA (`icon-192/512.png`) ainda usam o desenho antigo.

## Perfil — contas vinculadas múltiplas, MSAL e bloqueio do "Próximo" (`2026-12-16`)

- **Trocar o login preserva os vínculos:** `ChangeLoginAsync` não remove mais as contas externas. `ExternalLogins.Clear()` só roda em "Desvincular todos".
- **Vários provedores na mesma conta:** o perfil permite vincular Google e Microsoft juntos quando `Authentication:ExternalLinking:MultipleProvidersEnabled` (API) e `KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED` (frontend) estão ligados. O padrão é `false`; com a chave desligada, vincular um 2º provedor retorna `403` (`Auth.ExternalMultipleLinksDisabled`).
- **Desvincular:** botão "Desvincular" por provedor e novo "Desvincular todos" (`DELETE api/v1/account/external-logins`). Na última forma de login de conta sem senha, desvincular exclui a conta, com a mesma confirmação da exclusão de conta: digitar `DELETE`, marcar a confirmação e entrar de novo no provedor (token de até 5 minutos). A sessão e o cookie de refresh são encerrados. Os dois `DELETE` usam o rate limit `ExternalAuth`.
- **MSAL:** o vínculo e a reautenticação Microsoft no perfil usam `@azure/msal-browser` em popup (cache em memória, chunk sob demanda), ligados por `KCM_MICROSOFT_MSAL_ENABLED` e `KCM_MICROSOFT_MSAL_CLIENT_ID`. O login da tela inicial não muda. A CSP do `nginx.conf` libera `login.microsoftonline.com` e `login.live.com`. Configuração no [guia do Entra](./Features/done/ContasVinculadasMultiplas/GUIA_CONFIGURACAO_MSAL_ENTRA.md).
- **Checklist — "Próximo" bloqueado sem resposta:** no passo a passo e no preenchimento rápido, o botão fica com aparência desabilitada (`aria-disabled`), explica o motivo em tooltip e mostra um alerta ao ser clicado sem resposta. O avanço automático continua.
- **Texto de privacidade das respostas padrão:** o painel do perfil deixa de dizer que as respostas não aparecem no link compartilhado; agora explica que só as respostas padrão do perfil ficam fora.

## Checklist — API sempre em v3, sem cabeçalho de formato (`2026-12-14`)

- **Remoção do `X-KCM-Answers-Format`:** `GET`, `PUT`, `start-new` e o link público respondem sempre em v3. O formato é identificado só pelo conteúdo JSON (`formatVersion`/`schemaVersion`). O frontend não envia mais cabeçalhos customizados no checklist.
- **Quebra para clientes antigos:** cliente em cache que não envia o cabeçalho passava a receber v1 (mapa por ID legado) e agora recebe v3 chaveado por `questionUid`. O frontend atual lê v1, v2 e v3.
- **Pré-preenchimento sempre ativo:** todo `start-new` tenta o pré-preenchimento do perfil, sem depender do formato pedido.
- **Backend:** saem `ChecklistAnswersFormatHeader`, `ToView`, `ToStringsView`, `ToLegacyView` e `ToPublicView(format)`; entra `ToPublicJson()`. `ChecklistAnswersFormatType` fica só como formato detectado na leitura; `PersistOnRead`, backfill e `AcceptLegacyWrites` não mudam. `CancellationToken` passa a ser sempre o último parâmetro.
- **Enumeradores com sufixo `Type`:** todos os enums terminam em `Type` (por exemplo `ChecklistScaleLevelType`), sem mudar valores nem nomes de membros. `AccountKind` e `PlanTier` ficam de fora porque coincidem com nomes de propriedades e colunas persistidas.

## Enumeradores numéricos no checklist — catálogo `3.0`, respostas e rascunho v3 (`2026-12-14`)

- **Catálogo `3.0`:** `type`, `origin`, `rolePairId`, `participantRoles` e `id`/`value` das escalas viram números, com enumeradores de base 0 congelados. A leitura aceita `1.0.0`, `1.1.0`, `2.0` e `3.0`.
- **Respostas v3:** `formatVersion` 3 grava escalas, `origin` e `reviewStatus` como números. O cabeçalho `X-KCM-Answers-Format: 3` pede v3; `2` continua pedindo v2; o link público aceita `2` e rebaixa `3`. A leitura aceita v1, v2 e v3.
- **Rascunho JSON v3:** a exportação grava `formatVersion` 3 com escalas numéricas; a importação aceita 1, 2 e 3.
- **Zero válido:** parsers e helpers comparam com `null` e `undefined` explícitos, nunca por falsy.
- **Ferramentas:** `npm.cmd run catalog:uids` gera UIDs só onde faltam e propaga o catálogo; `npm.cmd run catalog:uids -- --check` valida sem gravar e sai com código 1 em divergência.

## Checklist dinâmico — Ondas CD-W2 a CD-W5: formato v2, pré-preenchimento e endurecimento (`2026-12-14`)

- **Onda CD-W2 (leitura v1 e v2):** `ChecklistAnswersDocument` lê os dois formatos. O v2 é chaveado por `questionUid` com `legacyId`, `origin` e `reviewStatus`. A completude usa o documento e `prefilled` não conta como respondida. `OtherOptionValue` aceita `other` e `__other__`. No frontend, `ItemResponseValue` carrega UIDs e `ChecklistAnswersPayloadService` faz o parse v1 e v2 em um único lugar.
- **Onda CD-W3 (gravação v2 e compatibilidade):** o `PUT` grava sempre v2. O cabeçalho `X-KCM-Answers-Format: 2` ativa a resposta v2; sem ele, a resposta sai em v1 via `ToLegacyView`. A conversão ao abrir fica atrás de `ChecklistFormat:PersistOnRead` (padrão desligado). O link público não expõe `origin` nem `reviewStatus`. O rascunho JSON exporta `formatVersion: 2`.
- **Onda CD-W4 (perfil, pré-preenchimento e revisão):** `ChecklistDefaults` fica no `MetadataProtected` do perfil, chaveado por `questionUid`, só nas 6 perguntas elegíveis. O início de checklist com o cabeçalho v2 pré-preenche como cópia (`origin` `base`, `reviewStatus` `prefilled`). O painel "Respostas padrão do checklist" fica só em memória, sem cache `localStorage`. Visitante e modo local não recebem pré-preenchimento. O badge "Pré-preenchida do perfil" aparece na pergunta, "Próximo" marca as revisadas e o progresso conta só respondidas ou revisadas.
- **Onda CD-W5 (endurecimento):** `ChecklistAnswersFormatBackfillJob` converte em lote, com `ChecklistAnswersBackfill` desligado e em `DryRun` por padrão. O job não altera `Version` nem `UpdatedAt`, e os logs trazem só contagens. `StartNewUserKinkChecklistRequestValidator` valida versão (`IsSupportedVersion`) e idioma, o que fecha a PEND-08. O redator de dados sensíveis passa a cobrir `Answers`, `AnswersJson`, `ChecklistDefaults`, `OtherText`, `CustomText` e `QuestionUid`.
- **Pendências:** medição de requisições sem cabeçalho (CD-62) e remoção de `ToLegacyView`/`AcceptLegacyWrites` (CD-63) estão bloqueadas; o ensaio de rollback (CD-45) e o roteiro final de `CHECK.txt` (CD-65) seguem em andamento.

---

## Checklist dinâmico — versão de schema `2.0` e rascunho JSON no formato 2 (`2026-12-13`)

- **Versão `2.0`:** o catálogo passa a `schemaVersion: "2.0"` (formato `major.minor`) com `supersedes: ["1.0.0", "1.1.0"]`; UIDs e golden inalterados. Backend e frontend aceitam `^\d+\.\d+(\.\d+)?$`, gravam `"2.0"` e continuam lendo `1.0.0` e `1.1.0` (rascunho local, autosave cifrado, checklist salva e importação JSON).
- **CD-47 (antecipado a pedido do usuário):** o backup/rascunho JSON é exportado com `formatVersion: 2`, `questionUid` + `legacyId` e `selectedOptionUid(s)`, mantendo o mapa chaveado pelo ID legado. A importação aceita o formato antigo (sem `formatVersion`, `1.x`) e o novo (`2.x`); o UID prevalece em divergências. `schemaVersion` com major fora de `1.x`/`2.x` é rejeitado.

---

## Checklist dinâmico — Onda CD-W1: catálogo, UIDs e orquestradores (`2026-12-13`)

- **Catálogo `1.1.0` com UIDs estáveis:** UIDs `group_<guid>`, `question_<guid>` e `option_<guid>` (GUID v4 aleatório) gerados uma única vez e congelados, com `languageStringKey` igual ao ID legado, `order` da pergunta, `origin`, `profileEligible` (as 6 perguntas elegíveis ao perfil) e `supersedes: ["1.0.0"]` (renomeado para `2.0` depois; ver entrada acima). Backend e frontend usam cópias idênticas, verificadas por paridade ampliada. Script de manutenção `npm run catalog:uids` (com `--check`) e teste *golden* em [`checklist-uid-golden.json`](../frontend/src/app/core/models/__tests__/checklist-uid-golden.json).
- **Backend:** orquestrador [`ChecklistSchemaCatalog`](../backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/ChecklistSchemaCatalog.cs) com [`ChecklistCatalogParser`](../backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/ChecklistCatalogParser.cs), interface do provider em `Domain/Interfaces/Services` e resolver de chaves [`ChecklistAnswerKeyResolver`](../backend/Core/KinkConsentManager.Core/Service/Services/ChecklistAnswerKeyResolver.cs) (UID e ID legado). `EmbeddedChecklistSchemaCatalog` foi removido; a DI e o `DependencyInjectionGraphTests` acompanham a mudança.
- **Frontend:** [`ChecklistCatalogService`](../frontend/src/app/core/services/checklist-catalog.service.ts) orquestra adapters (`ChecklistCatalogAdapter` com `StaticJsonCatalogAdapter`), com normalização, validação, ordenação, cache e *fallback*. [`AnswerKeyResolver`](../frontend/src/app/core/services/answer-key-resolver.service.ts) resolve chaves por UID e ID legado. `ISchemaRepository` permanece como fachada de compatibilidade.
- **Consumidores migrados:** stepper, trilho, classic, full, quick-fill, exportações e página compartilhada passam a usar o orquestrador; as ordenações isoladas foram removidas.
- **Estado persistido:** `activeGroupUid` é gravado no estado do checklist, com o índice mantido apenas como *fallback*.
- **Versões na API e `activeGroupUid` transitório:** o upsert aceita só versões do catálogo (`2.0`, `1.0.0`, `1.1.0`; `1.0` e `1.1` normalizadas) e retorna 400 (`SchemaVersionUnsupported`) para as demais; o `activeGroupUid` passa a ser regravado imediatamente no `initializeSchema`.
- **Textos de perguntas:** [`QuestionTextService`](../frontend/src/app/core/services/question-text.service.ts) com provider [`I18nQuestionTextProvider`](../frontend/src/app/core/services/question-text-providers/i18n-question-text.provider.ts) (evolui `QuestionTranslationsService`), usando `languageStringKey`. Teste guard proíbe `TranslateService` direto para perguntas, opções e grupos.
- **Pendência:** o aviso de fallback de texto só em desenvolvimento ainda não foi implementado.
- Validação E2E em Docker (importação sem login, rascunho legado, fluxo logado, exportação formato 2 e ida e volta) aprovada; pendências registradas no checklist de progresso.

---

## Menu de acessibilidade com nome explícito (`2026-12-13`)

- O menu do cabeçalho deixa a abreviação `a11y` e passa a se chamar [`HeaderAccessibilityMenuComponent`](../frontend/src/app/layouts/app-header/components/header-accessibility-menu/header-accessibility-menu.component.ts) (`app-header-accessibility-menu`). Classes, ids e o atributo de leitura ao passar o mouse usam `accessibility`. As chaves de tradução do painel, legendas e leitura em voz alta também passam de `a11y*` para `accessibility*` em `pt-BR`, `en-US` e `es-ES`. O texto visível continua o mesmo: **Acessibilidade e leitura audiovisual**.

---

## Verificação de build, pacote criptográfico e saída da API (`2026-12-13`)

- [`Directory.Packages.props`](../backend/Directory.Packages.props) fixa `Microsoft.Bcl.Cryptography` em `10.0.16`, versão corrigida do aviso NU1903 / GHSA-jhxf-6qff-p2jg.
- [`Program.cs`](../backend/APIs/KinkConsentManager.API/Program.cs) marca código de saída `1` quando uma fase de startup ou execução falha, para o processo e o container não encerrarem como sucesso depois de um erro fatal.
- O check oficial do Prettier no frontend volta a passar: [`.prettierrc`](../frontend/.prettierrc) usa `endOfLine: "auto"` para o checkout Windows com `core.autocrlf`, e os arquivos que ainda tinham diferença real de formatação foram alinhados.

---

## Rótulos de download na exportação (`2026-12-13`)

- Na barra [`ExportActionsToolbarComponent`](../frontend/src/app/features/export/components/export-actions-toolbar/export-actions-toolbar.component.ts), os botões passam a **Baixar em imagem**, **Baixar PDF**, **Baixar Excel** e **Baixar CSV**. O verbo **Baixar** fica no lugar de misturar **Baixar** e **Exportar**, e **PNG** vira **imagem** para quem não reconhece o formato. JSON de backup continua como **Exportar JSON**.

---

## Entrada simplificada em `/checklist` (`2026-12-13`)

- A tela [`ChecklistModeSelectorComponent`](../frontend/src/app/features/checklist/components/checklist-mode-selector/checklist-mode-selector.component.ts) passa a oferecer, abaixo do subtítulo, uma mensagem e o botão **Começar a preencher** (ou **Continuar a preencher** quando já há progresso) no mesmo padrão visual de `.mode-selector__cta`, abrindo o **Modo Clássico**. Com progresso salvo, o atalho também mostra **Iniciar novo**, igual aos cards do carrossel.
- O carrossel dos quatro modos fica na seção **Modos de preenchimento**, para quem quiser outro formato. Textos em `pt-BR`, `en-US` e `es-ES`.

---

## Documentação — Backup, replicação e failover do banco (`2026-12-13`)

- Levantamento das alternativas de backup, réplica secundária, corte Supabase → Neon e rollback, ainda **sem implementação**.
- Pasta: [BackupReplicacaoFailoverBanco](./Features/peding/BackupReplicacaoFailoverBanco/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [plano](./Features/peding/BackupReplicacaoFailoverBanco/PLANO_IMPLEMENTACAO.md) · [progresso](./Features/peding/BackupReplicacaoFailoverBanco/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).
- A API continua no PostgreSQL/Supabase até o corte descrito nesse plano.

---

## 0.0.6 Endurecimento de API: Rate Limit, Cabeçalhos e Redação de Logs (Onda 7) (`2026-12-12`)

- **Rate limiting dedicado por endpoint e `ForwardedHeaders` restrito (`O7-01`):**
  - Novas políticas nomeadas configuráveis via enum [`ApiRateLimitPolicyType`](../backend/Core/KinkConsentManager.Core/Domain/Options/ApiRateLimitingOptions.cs) e lista genérica `RateLimiting:Policies` (`EndpointRateLimitPolicyOptions`) em `ApiRateLimitingExtensions`: `auth` (`10 req/min` por IP em `register`, `login`, `activate/resend`, `password/forgot` e `refresh`) e `shared-public` (`30 req/min` por IP em `GET /api/v1/shared-checklists/{token}`), respondendo `429 Too Many Requests` com cabeçalho `Retry-After`.
  - Ajustes Roslyn/SonarCloud aplicados em `ApiRateLimitingExtensions` (`Dictionary<...>`) e `ApiSecurityHeadersMiddleware` (`headers.ContentSecurityPolicy`).
  - Seção `ForwardedHeaders` (`KnownProxies`/`KnownNetworks`) formalizada em `appsettings.json` e documentada no [Guia de Variáveis](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).
- **Cabeçalhos de segurança e bloqueio de documentação em `Production` (`O7-02`, `O7-03`):**
  - Novo middleware `ApiSecurityHeadersMiddleware` emitindo `Permissions-Policy` e `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (preservando a UI de documentação fora de `Production`), além de `Cache-Control: no-store`, `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex, nofollow` na rota pública `/api/v1/shared-checklists/*` (inclusive em respostas `404` e `429`).
  - [`WebApplicationExtensions`](../backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationExtensions.cs) mantém Swagger/OpenAPI/Scalar/ReDoc/RapiDoc bloqueados (`404`) em `Production` e acessíveis fora de produção.
- **Redação de logs no Serilog e proteção EF Core (`O7-04`):**
  - Novo `SensitiveDataRedactionEnricher` acoplado ao [`Program.cs`](../backend/APIs/KinkConsentManager.API/Program.cs), mascarando segmentos `/shared-checklists/{token}` e propriedades `ShareToken`, `Subject`, `AnswersJson`, `Metadata`, `Email` e `Login` (em raiz, estruturas, dicionários e sequências) com `[REDACTED]`.
  - `EnableSensitiveDataLogging(false)` definido explicitamente em [`DatabaseExtensions`](../backend/Core/KinkConsentManager.Core/Service/API/DI/DatabaseExtensions.cs).
- **Verificação:** Backend Release build (`0 Erro(s)`), `KinkConsentManager.Core.Tests` (`482/482`) e `KinkConsentManager.API.Tests` (`111/111`) aprovados. · [Onda 7](./Features/done/ProtecaoDadosPerfilChecklistLogin/ondas/ONDA_07_RATE_LIMIT_CABECALHOS_E_LOGS.md)

---

## 0.0.5 Aceitação dos Termos de Uso (Onda 9 LGPD) — Backend e Frontend (`2026-12-12`)

- **Modelo 0..1 e auditoria LGPD sem exposição de e-mail:**
  - Nova entidade [`UserKinkAcceptedTerm`](../backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkAcceptedTerm.cs) (`UserKink.AcceptedTerm`) na tabela `kink_consent."UserKinkAcceptedTerms"` ([migration `20261213005845_AddUserKinkAcceptedTerms`](../backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/20261213005845_AddUserKinkAcceptedTerms.cs)) com índice único em `UserKinkId`, configuração em [`UserKinkAcceptedTermConfiguration`](../backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/UserKinkAcceptedTermConfiguration.cs) e colunas compactas `: short` (`smallint`): [`TermsConsentType`](../backend/Core/KinkConsentManager.Core/Domain/Enums/TermsConsentType.cs), [`TermsAcceptanceSourceType`](../backend/Core/KinkConsentManager.Core/Domain/Enums/TermsAcceptanceSourceType.cs) e [`TermsConsentVersionType`](../backend/Core/KinkConsentManager.Core/Domain/Enums/TermsConsentVersionType.cs).
  - No **cadastro por e-mail** ([`AuthenticationService`](../backend/Core/KinkConsentManager.Core/Service/Services/AuthenticationService.cs)), quando `TermsOfUse:Enabled` está ativo e o usuário marca o aceite, grava `ConsentVersion`, `AcceptedAtUtc`, `AcceptedIp`, `Source = EmailRegistration`, `LoginSnapshot` em texto claro para auditoria e `EmailHashSnapshot` (apenas hash — sem e-mail em texto claro ou cifrado reversível).
  - No **aceite pós-login externo / atualização de versão** via `POST /api/v1/account/terms/accept` ([`AccountService`](../backend/Core/KinkConsentManager.Core/Service/Services/AccountService.cs) + [`TermsConsentHelper`](../backend/Core/KinkConsentManager.Core/Service/Security/TermsConsentHelper.cs)), registra ou atualiza no lugar (`UpdateAsync`) sem `LoginSnapshot` nem `EmailHashSnapshot`; logins subsequentes retornam `hasAcceptedCurrentTerms = true` em `UserKinkDto`.
  - **Exclusão definitiva de conta e governança (`R-GOV-ACCOUNT-DELETION`):** revisada a exclusão em cascata ([`UserKinkRepository.HardDeleteWithCascadeAsync`](../backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkRepository.cs)) cobrindo todas as 7 tabelas do usuário (incluindo `UserKinkAcceptedTerms`), com teste de regressão em [`UserKinkRepositoryTests`](../backend/Core/KinkConsentManager.Core.Tests/Infrastructure/UserKinkRepositoryTests.cs) e nova regra obrigatória formalizada em [PROJECT_GUIDELINES.md](./PROJECT_GUIDELINES.md); `O9-02` (`account/export`) marcada como pulada (`D-13`), pois o checklist já possui exportação.
- **Frontend Angular (fluxo reutilizável, guard extensível e toggle global):**
  - Componente reutilizável [`TermsContentComponent`](../frontend/src/app/shared/components/terms-content/terms-content.component.ts) compartilhado entre a página de termos, o modal de leitura no cadastro por e-mail ([`TermsReaderDialogComponent`](../frontend/src/app/shared/components/terms-reader-dialog/terms-reader-dialog.component.ts)) e a tela centralizada pós-login `/terms/accept` ([`TermsAcceptancePageComponent`](../frontend/src/app/features/info/pages/terms-acceptance-page/terms-acceptance-page.component.ts) via [`TermsAcceptanceModalService`](../frontend/src/app/core/services/terms-acceptance-modal.service.ts)).
  - Guard extensível [`termsAcceptanceGuard`](../frontend/src/app/core/guards/terms-acceptance.guard.ts) (rotas protegidas configuradas em [`terms-acceptance-routes.ts`](../frontend/src/app/core/guards/terms-acceptance-routes.ts)) impede usuários autenticados sem aceite vigente de entrar em `/dashboard`, `/checklist`, `/checklist/fill`, `/checklist/export`, `/profile` e novas rotas protegidas, redirecionando direto para `/terms/accept?returnUrl=...`.
  - Toggle global de ativação/desativação dos termos via `environment.termsAcceptance` e token `TERMS_ACCEPTANCE_CONFIG` em [`terms-acceptance.config.ts`](../frontend/src/app/core/services/terms-acceptance.config.ts) (espelhado no backend por `TermsOfUse:Enabled`), com chaves i18n sincronizadas em `pt-BR`, `en-US` e `es-ES`.
- **Verificação:** Backend Release build (`0 Erro(s)`), `KinkConsentManager.Core.Tests` (`471/471`), `KinkConsentManager.API.Tests` (`97/97`), Frontend `tsc` + `check:i18n` (`738` chaves) + `test:ci` (`143/143` suítes, `625/625` testes) + `build:prod`, builds Docker e stacks Docker Compose verificados verdes. · [Onda 9 LGPD](./Features/done/ProtecaoDadosPerfilChecklistLogin/ondas/ONDA_09_LGPD.md)

---

## 0.0.4 Compatibilidade de downloads no iPhone/iOS (PDF, PNG, XLSX, CSV, JSON) (`2026-12-07`)

- **Entrega de arquivos no iOS/iPadOS ([`FileDownloadService`](../frontend/src/app/features/export/services/file-download.service.ts)):**
  - Revogação postergada de `objectUrl` (`60s` em vez de síncrona no `finally`), evitando invalidação do `Blob` antes de o WebKit iniciar o download.
  - Conversão de `Data URL` (`data:image/png;base64,...`) para `Blob` em dispositivos iOS/iPadOS, contornando restrições de tamanho/URL no `<a download>`.
  - Uso prioritário da **Web Share API** (`navigator.share({ files })` quando suportada) para abrir a folha nativa de compartilhamento do iOS (*Salvar em Arquivos* / *Salvar Imagem*), com fallback para nova aba (`window.open(..., '_blank', 'noopener')`) ou `<a download>`.
- **PNG dentro do limite de `<canvas>` do WebKit ([`PngExportService`](../frontend/src/app/features/export/services/png-export.service.ts)):** `pixelRatio` ajustado dinamicamente no iOS/iPadOS para respeitar o teto de `12.000.000` pixels e `4096px` por dimensão.
- **Fallback de PDF na main thread ([`PdfExportService`](../frontend/src/app/features/export/services/pdf-export.service.ts)):** quando `getBlob` está disponível no `pdfmake`, o PDF é roteado pelo [`FileDownloadService`](../frontend/src/app/features/export/services/file-download.service.ts) em vez de `created.download()`.

---

## 0.0.3 Suporte: Sugestões e reportes (Tally + Notion) — frontend (`2026-12-07`)

- **Página** `/support/feedback` com gate por senha de convite (`environment.supportFeedback`), embeds Tally só após unlock e sync operacional via Notion.
- **Config:** `enabled`, `invitePassword`, `suggestion`/`bugReport` (`enabled` + `embedUrl`); inject de build `KCM_SUPPORT_FEEDBACK_*`; link no footer só com feature on; CSP `frame-src` inclui `tally.so`.
- **Docs:** [LEVANTAMENTO](./Features/done/SuporteFeedbackTallyNotion/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO](./Features/done/SuporteFeedbackTallyNotion/PLANO_IMPLEMENTACAO.md).

---

## 0.0.2 Landing e login minimalistas — Entrar único + Google genérico (`2026-12-07`)

- **CTA único “Entrar”:** header e footer deixam de exibir “Criar conta”; o hero da landing usa “Entrar” apontando para `/signin` (mesmo fluxo do botão do topo). Cadastro permanece acessível via “Não tem cadastro? Clique aqui” na tela de login e via login social (conta criada sob demanda).
- **Ordem no login:** “Não tem cadastro? Clique aqui” passa a aparecer **antes** do divisor “ou” e dos botões Google/Microsoft.
- **Google genérico:** `GoogleIdentityClient` renderiza o botão GIS em `size: medium` + `continue_with`, desativando o botão personalizado (“Fazer login como…”) — alinhado ao Microsoft. No perfil, conta vinculada continua mostrando status “Vinculado”; se não vinculada, o botão de vínculo permanece genérico.
- **CTA final da landing:** seção “Da dúvida à sessão segura…” fica só com **INICIAR checklist** (removido “Instalar / Download”); copy do corpo sem menção ao Chrome.

---

## 0.0.1 Compressão com definição única no `appsettings` (`2026-12-06`)

- **Seção `Compression`:** novo [`ApplicationCompressionOptions`](../backend/Core/KinkConsentManager.Core/Domain/DTOs/Compression/ApplicationCompressionOptions.cs) (`Algorithm`, `Level`; padrão `Zstd`/`Optimal`) registrado por [`AddApplicationCompression`](../backend/Core/KinkConsentManager.Core/Service/API/DI/ApplicationCompressionExtensions.cs) — uma única definição para toda a aplicação.
- **Consumidores:** [`ChecklistPayloadProtector`](../backend/Core/KinkConsentManager.Core/Service/Security/ChecklistPayloadProtector.cs) (`AnswersJson`) e [`ProfileJsonPayloadSerializer`](../backend/Core/KinkConsentManager.Core/Domain/Models/ProfileJsonPayloadSerializer.cs) (`Metadata` do perfil e `ProfileSnapshotJson` do share, antes fixo em Zstd/Optimal) passam a ler a mesma configuração; `Compression:Algorithm = None` desliga a compressão em todos.
- **Breaking de configuração:** `ChecklistProtection:CompressionAlgorithm` e `ChecklistProtection:CompressionLevel` foram removidos; usar `Compression__Algorithm` / `Compression__Level` ([guia de variáveis](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)). `ChecklistProtection:EnableCompress` permanece como flag do checklist.

---

## 0.0 Otimização de `/profile` — Prefetch no Login, Cache Criptografado e Comparação Form vs. Cache (`2026-12-06`)

- **Prefetch assíncrono no login e restauração de sessão:** [`SigninPageComponent`](../frontend/src/app/features/dashboard/pages/signin-page/signin-page.component.ts) dispara [`UserProfileStateService.prefetchOnLoginAsync()`](../frontend/src/app/core/services/user-profile-state.service.ts) de forma assíncrona após autenticar, aquecendo o cache antes da navegação para `/profile`.
- **Cache em duas camadas (Angular Signals + navegador criptografado):** [`UserProfileStateService`](../frontend/src/app/core/services/user-profile-state.service.ts) passa a manter o `UserProfileDto` completo em memória (`profile()`, `isLoaded()`, `hasError()`) e, quando o perfil existe, persiste uma cópia cifrada com Web Crypto AES-GCM 256-bit em `localStorage` (`USER_PROFILE_ENCRYPTED_CACHE_KEY` via `BrowserStorageRepository` / `CryptoService`), vinculada ao `userId` autenticado. Quando a API retorna `404`, apenas o estado em memória é marcado como carregado (`null`), sem gravar blob no navegador.
- **Consumo do cache em `/profile` sem consultas repetidas à API:** [`ProfilePageComponent`](../frontend/src/app/features/profile/pages/profile-page/profile-page.component.ts) hidrata o formulário diretamente do cache (memória ou `localStorage` descriptografado), evitando novas chamadas `GET /api/v1/profile` ao abrir ou revisitar `/profile`; em falha anterior de carga, permite nova tentativa via `ensureLoadedAsync({ retryOnError: true })`.
- **Atualização do cache somente em sucesso e limpeza no logout:** o retorno de `PUT /api/v1/profile` atualiza ambas as camadas de cache via `updateCachedProfile()`; falhas de salvamento preservam o cache anterior. Logout ([`HeaderUserMenuComponent`](../frontend/src/app/layouts/app-header/components/header-user-menu/header-user-menu.component.ts), [`DashboardPageComponent`](../frontend/src/app/features/dashboard/pages/dashboard-page/dashboard-page.component.ts)) e exclusão de conta ([`DeleteAccountPanelComponent`](../frontend/src/app/features/profile/components/delete-account-panel/delete-account-panel.component.ts)) chamam `clearCache()`.
- **Botões Salvar condicionais (Form vs. Cache):** [`profile-form-diff.helpers.ts`](../frontend/src/app/features/profile/utils/profile-form-diff.helpers.ts) normaliza e compara o snapshot atual do formulário contra o snapshot em cache (`hasChanges()` / `canSave()`), mantendo os botões `profile-save` e `profile-share-save` desabilitados enquanto não houver alterações reais.

---

## 0. Perfil no share e nos exports (`2026-12-05`)

- **Backend:** `IncludeProfile` + `ProfileSnapshotJson` (jsonb) em `UserKinkChecklistShares`; modelo `SharedProfileSnapshot` Zero-PII; generate/regenerate com opt-in; GET público com `profile` opcional; cache L2 invalida ao mudar snapshot; migration `20261205221807_AddShareIncludeProfileSnapshot`.
- **API/tests:** unit (`UserKinkChecklistShareProfileTests`) + integration (`ShareProfileApiIntegrationTests`) cobrem CA-01..CA-04 e CA-08 (422 sem perfil, imutabilidade até regenerate, ausência de login/email/AccountKind/PlanTier).
- **Frontend:** toggle no `export-share-panel` e na export autenticada; seção `profile-interests-preview` na shared page; PDF/PNG/XLSX/CSV/Print com bloco de perfil **após** o checklist; i18n export (`pt-BR`/`en-US`/`es-ES`).
- **Status:** PX-B0..PX-F4 verdes (92%); falta smoke E2E ao vivo e arquivar em `Feito/` — [PerfilNoShareExport](./Features/done/PerfilNoShareExport/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

---

## 0.1 Share: desativar = exclusão física (`2026-12-05`)

- `DELETE /api/v1/checklists/current/share` e o replace do plano free passam a **remover** a linha em `UserKinkChecklistShares` (sem soft-delete `IsActive=false`).
- Migration `PurgeInactiveChecklistShares` limpa registros já revogados.
- Free continua com no máximo **1** link ativo; pago permanece preparado para N.
- UI: botão “Excluir link” (pt/en/es).

---

## 0.2 Redução de idiomas (`en-US`, `pt-BR`, `es-ES`) (`2026-12-05`)

- **Política atual:** o produto suporte **somente** `pt-BR`, `en-US` e `es-ES` por enquanto (sem revisores humanos para outras culturas).
- Catálogo FE/BE, menu do header, `SupportedCultures`, allow-list de checklist e `check:i18n` passam a aceitar só essas três culturas.
- Removidos dicionários JSON e satélites `.resx` de `pt-PT`, `zh-CN`, `ja-JP`, `de-DE`, `fr-FR`, `ru-RU` e `it-IT`.
- Detecção do navegador: qualquer `pt` / `pt-*` → `pt-BR` (antes `pt-PT` para não-BR).
- Docs alinhados: `README`, `README-TECNICO`, `ARCHITECTURE`, `PROJECT_GUIDELINES`, `Blueprint`.

---

## 0.3 Perfil do usuário B0–F3 (`2026-12-05`)

- **Backend:** tabela `kink_consent.UserKinkProfiles` (0..1 por `UserKink`), `Metadata` jsonb tipado (`UserKinkProfileMetadata`), enums `*Kind` com `JsonStringEnumMemberName`, `AccountKind`/`PlanTier` em `UserKink` (defaults General/Free), migration `AddUserProfileAndAccountEnums`.
- **API:** `GET`/`PUT /api/v1/profile` (`ProfilesController` + CQRS + FluentValidation + `ProfileMessages.resx`); 404 até o primeiro save; Id estável no upsert.
- **Frontend:** feature `profile/` em `/profile` com `authGuard`, `ProfileApiService`, formulário completo (nick, papéis, dor, experiências, relacionamento/locais/interesses Kind+CustomText), i18n `pages/profile` (`pt-BR`/`en-US`/`es-ES`), link Perfil no menu autenticado.
- **Conta:** área reservada na página (Alterar senha / Apagar conta desabilitados) — implementação na trilha [ALTERAR_SENHA_E_EXCLUSAO_CONTA](./Features/done/ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO.md).
- **Docs:** planos/checklist Perfil marcados como implementados; ARCHITECTURE / README-TECNICO / PROJECT_GUIDELINES / README alinhados; este arquivo renomeado de `CHANGELOG_MELHORIAS.md` para `CHANGELOG.md`.
- **Referência:** [PerfilUsuario](./Features/done/PerfilUsuario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

---

## 0.4 Links de compartilhamento F0 (`2026-12-05`)

- **Tabela dedicada** `kink_consent.UserKinkChecklistShares` com backfill dos tokens legados embutidos em `UserKinkCheclists`.
- **`Label` obrigatório** (`varchar(120)`): na criação recebe data/hora UTC (`yyyy-MM-dd HH:mm UTC`).
- **F2a — metadados pago:** create/regenerate **sem expiração por padrão** (free e pago); pago pode escolher preset no `POST` ou via `PATCH` (`Label` + `ExpiresAtUtc`, presets `none`/`30`/`60`/`90`/`custom`); free que pede expiração → 403.
- **Plano free = 1 link ativo** via `IChecklistSharePlanLimitService` + FluentValidation; create vs replace decididos **só no service** (sem flag no request).
- Rotas: `POST`/`PATCH`/`DELETE /api/v1/checklists/current/share` e `GET /api/v1/shared-checklists/{token}`.
- FE: confirm de regenerate (free = 1 link); edição Label/Expires só com `canEditShareMetadata`.
- Docs: [LinksCompartilhamento](./Features/done/LinksCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md).

---

## 1. Visão Geral da Base Atual (`v1.2.4` — `2026-11-29`)

- **Aplicação:** SPA **100% client-side** em Angular `^22.3.0` (componentes standalone, Signals, `OnPush`, zoneless) com TypeScript `~6.0.2`.
- **Interface & Ícones:** `@angular/material` `^22.3.0`, `@angular/cdk` `^22.3.0`, `@fortawesome/fontawesome-free` `^7.3.1` (`@fortawesome/free-solid-svg-icons`, `@fortawesome/free-brands-svg-icons`), `sweetalert2` `^11.26.26`, `@popperjs/core` `^2.11.8` e fonte arredondada `Nunito`.
- **Temas:** arquitetura modular baseada em tokens (`core/themes/`) com **3 presets fixos** selecionáveis no cabeçalho (**Sóbrio Preto & Branco com azul e degradê**, **Claro Vermelho** e **Escuro Vermelho**), autodetecção inicial do tema do dispositivo/navegador (`prefers-color-scheme`) quando não há escolha salva e base preparada para customização futura pelo usuário.
- **Botões Padronizados:** botões de formulário e ação seguem verde quando habilitados (`--kcm-btn-enabled-*`) e cinza quando desabilitados (`--kcm-btn-disabled-*`) em todos os temas (mudando apenas em Alto Contraste WCAG AAA), enquanto botões de navegação e entrada (*Voltar ao Checklist*, *Começar neste modo →*, *Importar JSON* e *Acessar Checklist →*) adotam estilo transparente e vazado alinhado ao tema ativo.
- **Rotas Modulares:** `/dashboard` (padrão), `/checklist` (escolha de modo), `/checklist/fill` (preenchimento protegido por `checklistFillGuard`) e `/checklist/export` (prévia e exportação).
- **Schema & Internacionalização:** `checklist-v1.json` com **6 escalas** (incluindo **`not_applicable` — *Não se aplica***) + metadados **`participantRoles`** e **`groupId`** em todos os grupos e perguntas preparando futuros questionários específicos; `@ngx-translate/core` `^18.1.0` com autodetecção inicial do idioma do navegador (`navigator.languages` / `navigator.language`) via `provideAppInitializer`, dicionários modulares em [`frontend/src/assets/i18n/`](../frontend/src/assets/i18n/) (`common/`, `groups/`, `questions/` e `pages/`) e recursos da API em [`backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`](../backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/). **Culturas atuais (por enquanto):** `pt-BR`, `en-US`, `es-ES`. `npm.cmd run check:i18n` valida paridade das chaves de UI nessas culturas.
- **Web Workers, Exportação & Impressão:** Web Worker unificado em `core/workers/` (`pdfmake` `^0.3.15` vetorial, **XLSX OOXML nativo** com layouts Moderno e Clássico desacoplados, **CSV** RFC-4180 + BOM e validação de rascunho **JSON Draft**), além de `html-to-image` `^1.11.13` (PNG), modo nativo de impressão (`window.print()` + `@media print`) e delay configurável por variável de ambiente (`WORKER_LOADING_DELAY_MS`, padrão `3000ms`).
- **Acessibilidade Audiovisual:** `AccessibilityService` (leitura por foco `(focusin)` + Web Speech API + legendas visuais ao vivo + WCAG AAA), `alt` traduzido em imagens e `[attr.title]` padronizado nos templates HTML.
- **Testes:** Jest `^30.5.2` + `jest-preset-angular` `^17.0.3` + `jsdom` `^28.0.0` — **96 suítes aprovadas (96/96)** e **377 testes aprovados (377/377)**.

---

## 2. Identidade Visual, Ícones, Tema e Responsividade

### 2.1 Reformulação Completa dos Ícones Públicos e da Barra Superior
- Substituído o ícone antigo de engrenagem (e o escudo anterior na barra superior) por uma silhueta estilizada de **usuário com cabeça, ombros, chifres curvados e cauda** nas cores dark/carmesim da marca.
- Arquivos atualizados em [`frontend/public/`](../frontend/public):
  - [`favicon.svg`](../frontend/public/favicon.svg)
  - [`favicon.ico`](../frontend/public/favicon.ico) (multi-resolução 16×16, 32×32 e 48×48)
  - [`favicon-32x32.png`](../frontend/public/favicon-32x32.png) (32×32)
  - [`apple-touch-icon.png`](../frontend/public/apple-touch-icon.png) (180×180)
  - [`icon-192.png`](../frontend/public/icon-192.png) (192×192)
  - [`icon-512.png`](../frontend/public/icon-512.png) (512×512)
  - [`og-image.png`](../frontend/public/og-image.png) (1200×630 para Open Graph / compartilhamento)
- Atualizados a meta tag `og:image:alt` em [`index.html`](../frontend/src/index.html) e o emblema superior da aplicação em [`app.component.html`](../frontend/src/app/app.component.html) e [`app.component.scss`](../frontend/src/app/app.component.scss).

### 2.2 Padronização de Título, Espaçamento e Tema Escuro
- **Título contextualizado:** mantido `KinkConsentManager` na barra superior global da aplicação, exibindo **`Checklist`** em `.checklist-header__title` ([`checklist-header.component.ts`](../frontend/src/app/features/checklist/components/checklist-header/checklist-header.component.ts), [`checklist-page.component.ts`](../frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.ts)) e nas visualizações de prévia, impressão, PNG e PDF ([`i18n.service.ts`](../frontend/src/app/core/services/i18n.service.ts)).
- **Contraste em modo escuro:** textos mantidos em branco e tons neutros claros, reservando o vermelho para bordas, acentos, fundos sutis e indicadores visuais em [`styles.scss`](../frontend/src/styles.scss).
- **Largura responsiva:** área útil configurada para ocupar `100%` em dispositivos móveis (`< 768px`) e `90%` sem `max-width` fixo em telas médias/grandes (`>= 768px`) em [`app.component.scss`](../frontend/src/app/app.component.scss).
- **Espaçamento de componentes Material:** adicionado espaçamento interno consistente entre ícones/rótulos nos botões Material e switches (`mat-mdc-button`, `mat-mdc-slide-toggle`) em [`styles.scss`](../frontend/src/styles.scss).

---

## 3. Experiência Inicial e Modos de Preenchimento (`/checklist`)

### 3.1 Tela Inicial de Escolha do Modo e Importação JSON (`ChecklistModeSelectorComponent`)
- Criado o componente [`ChecklistModeSelectorComponent`](../frontend/src/app/features/checklist/components/checklist-mode-selector/checklist-mode-selector.component.ts) exibido ao acessar `/checklist` antes da abertura direta do formulário:
  - Apresenta os 4 modos de preenchimento ordenados com descrição detalhada e bloco **Como preencher**:
    1. **Preenchimento Rápido** (`quick_fill` — *Recomendado*) — fluxo focado um item por vez com atalhos de teclado (`1–6`, `0`, `↑/↓`).
    2. **Guiado (Passos)** (`stepper` — *Por etapas*) — categoria por vez com trilha visual de etapas, validação de conclusão e Revisão Final.
    3. **Modo Clássico** (`classic`) — folha compacta tradicional em múltiplos blocos com círculos coloridos clicáveis.
    4. **Visão Completa** (`full`) — todas as categorias abertas em uma única página com navegação rápida.
  - **Retomada automática:** quando há respostas salvas localmente (`answeredCount > 0`), exibe um banner com o progresso encontrado e altera o botão para **Continuar neste modo**.
  - **Importação direta na entrada:** card dedicado **Importar JSON** que valida arquivos `.json` via `JsonDraftService`, restaura o rascunho, salva no autosave criptografado e abre o checklist com notificação `MatSnackBar`.

### 3.2 Preenchimento Rápido Inline e Popups de Descrição (`i`)
- O **Preenchimento Rápido** deixou de ser apenas uma modal e passou a operar como modo inline selecionável dentro do checklist ([`ChecklistPageComponent`](../frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.ts)).
- Ícones informativos (`i`) exibem popup explicativo da prática via `ConfirmDialogComponent` ao serem clicados.

### 3.3 Passo a Passo Circular com Validação e Revisão Final
- Trilha superior reformulada para nós circulares horizontais com anel duplo e conectores no componente [`ChecklistStepRailComponent`](../frontend/src/app/features/checklist/components/checklist-stepper/checklist-step-rail.component.ts) integrado ao [`ChecklistStepperComponent`](../frontend/src/app/features/checklist/components/checklist-stepper/checklist-stepper.component.ts):
  - **Amarelo:** passo atual ativo.
  - **Vermelho + alerta:** tentativa de avançar sem preencher todos os itens do passo atual.
  - **Verde:** passo completamente respondido.
- **Revisão Final** em painéis expansíveis (abertos por padrão) permitindo ajustar qualquer item antes de avançar.

---

## 4. Cabeçalho, Fixação no Topo e Fluxo de Salvamento

### 4.1 Simplificação e Posicionamento no `ChecklistHeaderComponent`
- Removido o campo de busca e consolidados os controles de **modo de visualização**, toggle **Apenas não respondidos** e botão **Limpar tudo** em uma única linha compacta dentro do painel **Visualização, Filtros e Ações** ([`checklist-header.component.html`](../frontend/src/app/features/checklist/components/checklist-header/checklist-header.component.html)).
- Movida a barra de ações (**Salvar**, **Exportar**, toggle **Salvamento automático** e horário do último salvamento criptografado) para logo abaixo do painel de filtros, alinhada à esquerda em linha horizontal a partir de `768px` ([`checklist-header.component.scss`](../frontend/src/app/features/checklist/components/checklist-header/checklist-header.component.scss)).

### 4.2 Estados Condicionais de Salvar e Exportar
- **Botão Salvar:** permanece cinza e desabilitado quando não há alterações pendentes (`!hasUnsavedChanges()`) e fica verde apenas quando existem alterações não salvas; o autosave periódico também só grava quando há alterações pendentes e respeita o toggle **Salvamento automático**.
- **Botões Exportar / Ir para Revisão / Finalizar e Exportar:** permanecem cinza e desabilitados até que 100% dos itens estejam respondidos, ficando verdes quando o checklist é concluído.

### 4.3 Bloco Sticky Unificado com Rolagem Externa do Navegador
- Em telas `>= 768px`, cabeçalho + **Progresso** (+ trilha circular de **Steps** no modo Guiado) + **Legenda da Escala** permanecem fixos em um único contêiner `position: sticky` logo abaixo da barra superior da aplicação, usando a **rolagem externa nativa do navegador** sem criar barras de rolagem internas ([`checklist-page.component.html`](../frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.html), [`checklist-page.component.scss`](../frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.scss)).
- A **Legenda da Escala** (`<app-legend-bar>`) foi movida do cabeçalho para logo abaixo da trilha de steps e antes do `role="tabpanel"` em [`checklist-step-rail.component.html`](../frontend/src/app/features/checklist/components/checklist-stepper/checklist-step-rail.component.html) (e abaixo do progresso nos demais modos).

---

## 5. Experiência de Prévia, Exportação e Impressão (`/export`)

### 5.1 Fluxo Guiado em 3 Seções
- **Seção 1 — Escolha do estilo:** título alinhado ao padrão das demais seções (badge + título) e cards de opção **Visualização Moderna** / **Visualização Clássica** com ícone, descrição e estado selecionado, em [`export-page.component.html`](../frontend/src/app/features/export/pages/export-page/export-page.component.html).
- **Seção 2 — Exporte seu checklist:** os botões de exportação visual/tabular (**PNG**, **PDF**, **Imprimir**, **CSV**, **XLSX**) ficam cinza/desabilitados até a escolha do estilo e ficam verdes assim que o resumo é exibido, na [`ExportActionsToolbarComponent`](../frontend/src/app/features/export/components/export-actions-toolbar/export-actions-toolbar.component.html).
- **Seção 3 — Backup e Restore:** botões **Exportar JSON** e **Importar JSON** movidos para a seção dedicada `ExportBackupRestoreComponent`, deixando a seção 2 mais limpa e organizada.

### 5.2 Exportações, Impressão e Nomenclatura de Arquivos
- **Novo modo Imprimir (`Imprimir` / `Print`):** adicionado à [`ExportActionsToolbarComponent`](../frontend/src/app/features/export/components/export-actions-toolbar/export-actions-toolbar.component.html) e tratado em [`ExportPageComponent.onPrint()`](../frontend/src/app/features/export/pages/export-page/export-page.component.ts) com regras `@media print` em [`styles.scss`](../frontend/src/styles.scss) e [`export-page.component.scss`](../frontend/src/app/features/export/pages/export-page/export-page.component.scss) (fundo branco, preservação exata de cores e ocultação de barras/botões).
- **Exportação PNG & PDF:** removida a exibição redundante de "Versão do Schema" nas prévias/PDF e ajustada a nomenclatura padrão de arquivos para incluir o layout escolhido:
  `kink-consent-checklist-<modern|classic>-YYYY-MM-DD.<ext>`.
- **PDF Classic alinhado ao PNG Classic (`R-GOV-CLASSIC-LAYOUT`):** [`pdf-classic-layout.builder.ts`](../frontend/src/app/core/workers/pdf-classic-layout.builder.ts) gera a Visualização Clássica em paisagem com 4 colunas, legenda ○/● e bolinhas por papel (mesmo padrão do PNG). Layout travado por testes em [`pdf-classic-layout.builder.spec.ts`](../frontend/src/app/core/workers/pdf-classic-layout.builder.spec.ts) e **não deve ser alterado sem aprovação explícita**.

---

## 6. Evoluções Consolidadas Recentes (`v1.2.4` — `2026-11-25`)

### 6.1 Painel Inicial (`/dashboard`) e Arquitetura de Rotas Modulares
- **Registro global e modularização por página:** criado [`app-routes.config.ts`](../frontend/src/app/core/routes/app-routes.config.ts) (`APP_ROUTE_SEGMENTS`, `APP_ROUTE_URLS`, `APP_ROUTE_COMMANDS`, `APP_ROUTE_TITLES`) mantendo zero acoplamento com componentes para preservar 100% do *lazy loading*. Cada rota possui definição modular em seu diretório (`dashboard-page.routes.ts`, `checklist-start-page.routes.ts`, `checklist-page.routes.ts`, `export-page.routes.ts`).
- **Nova rota `/dashboard`:** [`DashboardPageComponent`](../frontend/src/app/features/dashboard/pages/dashboard-page/dashboard-page.component.ts) passou a ser a rota inicial padrão com a seção **Ferramentas** e o cartão inicial do **Checklist** (indicando progresso salvo quando existir).
- **Separação `/checklist` -> `/checklist/fill` -> `/checklist/export`:**
  - `/checklist` exibe a seleção de modo e importação JSON (`ChecklistStartPageComponent`).
  - `/checklist/fill` executa o preenchimento protegido por [`checklistFillGuard`](../frontend/src/app/features/checklist/guards/checklist-fill.guard.ts) (exigindo modo confirmado ou respostas restauradas) e mantém apenas o botão **Voltar ao Checklist**.
  - `/checklist/export` aninhado sob `CHECKLIST_ROUTES` para prévia e exportação.
- **Navegação pelo cabeçalho superior:** removidos os botões redundantes *Voltar ao Dashboard* / *Dashboard* nas páginas do checklist; clicar em `.app-shell__brand-title` ou no bloco `.app-shell__brand` em [`AppHeaderComponent`](../frontend/src/app/layouts/app-header/app-header.component.ts) navega diretamente para `/dashboard` e fecha popovers abertos.

### 6.2 Web Worker Unificado, Exportação XLSX Modular e Atraso Configurável
- **Organização em `core/workers/`:** consolidados todos os processadores e fábrica de worker em [`background-tasks.worker.ts`](../frontend/src/app/core/workers/background-tasks.worker.ts) (`draft-import.processor.ts`, `csv-export.processor.ts`, `pdf-document.builder.ts`, `pdf-export.processor.ts` e submódulos XLSX).
- **Exportação Excel (`.xlsx`) modular e desacoplada (`core/workers/` + `core/workers/xlsx/`):**
  - Dividida entre [`xlsx-export.processor.ts`](../frontend/src/app/core/workers/xlsx-export.processor.ts), escritor OOXML [`ooxml-zip.writer.ts`](../frontend/src/app/core/workers/xlsx/ooxml-zip.writer.ts), construtor de estilos [`xlsx-styles.builder.ts`](../frontend/src/app/core/workers/xlsx/xlsx-styles.builder.ts), serializador de planilha [`xlsx-worksheet.serializer.ts`](../frontend/src/app/core/workers/xlsx/xlsx-worksheet.serializer.ts) e processadores dedicados por layout:
    - [`xlsx-modern-layout.processor.ts`](../frontend/src/app/core/workers/xlsx/xlsx-modern-layout.processor.ts): cores pastel claras para escalas, texto preto em negrito e cabeçalhos sem fundo escuro.
    - [`xlsx-classic-layout.processor.ts`](../frontend/src/app/core/workers/xlsx/xlsx-classic-layout.processor.ts): folha em paisagem com 3 colunas lado a lado espelhando a prévia clássica da tela, usando marcadores `●`/`○` coloridos e zero preenchimento de fundo.
- **Overlay de progresso e delay por variável de ambiente:** [`AppImportLoadingOverlayComponent`](../frontend/src/app/shared/components/import-loading-overlay/import-loading-overlay.component.ts) e [`BackgroundTaskWorkerService`](../frontend/src/app/core/services/background-task-worker.service.ts) com modos de progresso (`virtual`, `synchronized`, `hybrid`), estado concluído verde (`100%` + `fa-check`) e temporização padrão de `3000ms` configurável no build por [`ui-behavior-config-updater.js`](../frontend/scripts/ui-behavior-config-updater.js) (grava `core/config/ui-behavior.json`) via variáveis `WORKER_LOADING_DELAY_MS`, `WORKER_LOADING_START_DELAY_MS` e `WORKER_LOADING_COMPLETION_DELAY_MS`.

### 6.3 Acessibilidade Audiovisual (`alt`, `title` e Leitura por Foco)
- **Leitura automática por foco:** [`AccessibilityService`](../frontend/src/app/core/services/accessibility.service.ts) ganhou `extractAccessibleText()` (priorizando `aria-label` → `alt` → `title` → `img[alt]` interno → `aria-labelledby` → texto normalizado) e `announceElement()`, integrados a `(focusin)` em [`App`](../frontend/src/app/app.component.ts) quando áudio ou legendas visuais estão ativados (ignorando regiões `aria-live`).
- **`AppIconComponent` acessível:** [`app-icon.component.ts`](../frontend/src/app/shared/components/app-icon/app-icon.component.ts) e [`.html`](../frontend/src/app/shared/components/app-icon/app-icon.component.html) passaram a aceitar `title` com fallback em `ariaLabel`, expondo `[attr.title]`, `role="img"`, `[attr.aria-label]` e elemento `<title>` em SVGs.
- **Cobertura completa nos 31 templates HTML:** substituído `alt=""` do logotipo `favicon.svg` em [`app-header.component.html`](../frontend/src/app/layouts/app-header/app-header.component.html) por `[attr.alt]` e `[attr.title]` traduzidos, e adicionados `[attr.title]` descritivos em botões, links, ícones `<i>`, cartões, abas, inputs, seletores de escala e textos em toda a aplicação.

### 6.4 Sistema Modular de Temas por Tokens e 3 Presets Fixos
- **Catálogo em `core/themes/`:** criados [`theme-preset.model.ts`](../frontend/src/app/core/themes/theme-preset.model.ts) (`ThemeId`, `ThemeColorTokens`, `ThemePresetDefinition`), [`theme-presets.config.ts`](../frontend/src/app/core/themes/theme-presets.config.ts) (`THEME_CSS_VAR_MAP`, `THEME_PRESETS`, `isThemeId`, `getThemePreset`) e [`theme-presets.config.spec.ts`](../frontend/src/app/core/themes/theme-presets.config.spec.ts).
- **Três opções fixas no cabeçalho:**
  1. **Sóbrio (Preto & Branco)** (`sober`): visual preto e branco de alto contraste com detalhes em azul (`#1d4ed8` / `#1e40af`), paleta `mat.$azure-palette` e degradês sutis (`--kcm-accent-gradient`, `--kcm-surface-gradient`).
  2. **Claro (Vermelho)** (`light`): visual claro com acentos em vermelho (`#dc2626`).
  3. **Escuro (Vermelho)** (`dark`): visual escuro acessível com acentos em vermelho (`#dc2626`).
- **Base preparada para customização futura:** [`ThemeService`](../frontend/src/app/core/services/theme.service.ts) e [`UserPreferencesRepository`](../frontend/src/app/core/repositories/user-preferences.repository.ts) suportam `'sober' | 'light' | 'dark'` com `setCustomColorTokens()` / `clearCustomColorTokens()`, respeitando sempre a precedência de `html.app-high-contrast` (WCAG AAA) em [`styles.scss`](../frontend/src/styles.scss).
- **Menu popover de temas:** [`AppHeaderComponent`](../frontend/src/app/layouts/app-header/app-header.component.html) substituído por menu `role="menu"` com amostras visuais dos 3 temas, descrições bilíngues (`pt-BR.json` / `en-US.json`) e anúncios de acessibilidade.

### 6.5 Ordenação dos Modos e Padronização Visual de Botões
- **Nova ordem dos modos de preenchimento:** reordenados em [`ChecklistModeSelectorComponent`](../frontend/src/app/features/checklist/components/checklist-mode-selector/checklist-mode-selector.component.ts), [`ChecklistHeaderComponent`](../frontend/src/app/features/checklist/components/checklist-header/checklist-header.component.ts) e [`ChecklistStartPageComponent`](../frontend/src/app/features/checklist/pages/checklist-start-page/checklist-start-page.component.ts) para **1. Preenchimento Rápido** (`quick_fill`, destacado como **Recomendado**), **2. Guiado (Passos)** (`stepper`, selo *Por etapas*), **3. Modo Clássico** (`classic`) e **4. Visão Completa** (`full`).
- **Padrão verde/cinza nos botões de formulário:** definidos os tokens `--kcm-btn-enabled-*` (verde `#16a34a` / `#15803d`) e `--kcm-btn-disabled-*` (cinza) em [`styles.scss`](../frontend/src/styles.scss) e [`_variables.scss`](../frontend/src/styles/_variables.scss) aplicados de forma uniforme em todos os botões de ação e formulário nos 3 temas (`sober`, `light` e `dark`), adaptando-se exclusivamente em Alto Contraste (`html.app-high-contrast` / `html.app-dark.app-high-contrast`).
- **Botões de navegação e entrada transparentes/vazados:** os botões **Voltar ao Checklist** ([`checklist-page.component.html`](../frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.html), [`export-actions-toolbar.component.html`](../frontend/src/app/features/export/components/export-actions-toolbar/export-actions-toolbar.component.html)), **Importar JSON** e **Começar neste modo →** ([`checklist-mode-selector.component.scss`](../frontend/src/app/features/checklist/components/checklist-mode-selector/checklist-mode-selector.component.scss)) e **Acessar Checklist →** ([`dashboard-page.component.scss`](../frontend/src/app/features/dashboard/pages/dashboard-page/dashboard-page.component.scss)) utilizam contorno vazado (`transparent`, `--kcm-text-primary`, `--kcm-border-strong` e `:hover` alinhado ao tema ativo).

### 6.6 Autodetecção Inicial de Idioma do Navegador e Tema do Dispositivo
- **Idioma padrão pelo navegador no bootstrap:** removido o `lang: 'pt-BR'` fixo de [`app.config.ts`](../frontend/src/app/app.config.ts) e adicionado `provideAppInitializer` para inicializar [`ThemeService`](../frontend/src/app/core/services/theme.service.ts) e aguardar `I18nService.initialize()` antes da renderização inicial.
- **Lista ordenada de idiomas (`navigator.languages`):** [`LocaleCatalogService.resolveBrowserPreferredLocale()`](../frontend/src/app/core/services/locale-catalog.service.ts) agora inspeciona `navigator.languages` em ordem de preferência (com fallback para `navigator.language`) para escolher `'pt-BR'` ou `'en-US'`, enquanto [`I18nService`](../frontend/src/app/core/services/i18n.service.ts) expõe `isBrowserDefault`, `initialize()` e `clearSavedLanguage()`.
- **Tema inicial pelo dispositivo/navegador:** [`ThemeService`](../frontend/src/app/core/services/theme.service.ts) detecta `(prefers-color-scheme: dark)` no carregamento quando não há tema persistido em `UserPreferencesRepository`, resolve `matchMedia` via `globalThis` / `document.defaultView`, expõe `isSystemDefault` e escuta alterações ao vivo tanto via `addEventListener('change', ...)` quanto via fallback legado `addListener(...)`.

### 6.7 Nova Escala "Não se aplica" (`not_applicable`) e Metadados de Role/Categoria
- **6ª opção na escala (`not_applicable`):** adicionada em [`checklist-schema.model.ts`](../frontend/src/app/core/models/checklist-schema.model.ts), [`checklist-v1.json`](../frontend/src/assets/schemas/checklist-v1.json) (`order: 1`, primeira opção à esquerda antes de *Limite Rígido*, `#546E7A`, `fa-solid fa-circle-minus`), [`checklist-state.service.ts`](../frontend/src/app/core/services/checklist-state.service.ts) (`VALID_SCALE_IDS`), [`_variables.scss`](../frontend/src/styles/_variables.scss), `pt-BR.json` (*"Não se aplica"*), `en-US.json` (*"Not Applicable (N/A)"*) e atalhos `1–6` no Preenchimento Rápido, com ajuste responsivo dos círculos em [`classic-kink-sheet.component.scss`](../frontend/src/app/features/checklist/components/classic-kink-sheet/classic-kink-sheet.component.scss).
- **Preparação de roles e categorias por pergunta (sem filtro ativo na UI):** adicionados `ParticipantRoleId` / `ALL_PARTICIPANT_ROLES` (`top`, `bottom`, `switch`, `dominant`, `submissive`, `sadist`, `masochist`, `fetishist`, `rigger`, `bunny`, `other`), catálogo `participantRoles` + `groupId` em **todos os 8 grupos e 51 itens** de `checklist-v1.json`, traduções `participantRoles` nos dicionários + `I18nService.getParticipantRoleLabel()`, validação em [`schema-integrity.spec.ts`](../frontend/src/app/core/models/__tests__/schema-integrity.spec.ts) e especificação futura em [ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md](./Features/peding/EditorChecklist/CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md).

### 6.8 Correção de Template e Verificação Consolidada
- **Saneamento HTML:** removido fragmento duplicado ao final de [`toast-container.component.html`](../frontend/src/app/shared/components/toast-container/toast-container.component.html) que causava falha `NG5002`.

---

## 7. Internacionalização e Verificação de Qualidade

- **Simetria i18n:** **66/66** chaves estáticas de UI sincronizadas entre `pt-BR.json` e `en-US.json` via `npm.cmd run check:i18n` (`0` ausentes), além de paridade recursiva em `groups/` e `questions/`.
- **Validação final executada após as últimas alterações (`2026-11-25`):**
  - `npx.cmd prettier --check`: formatação limpa em todos os arquivos editados.
  - `npm.cmd run build` e `npm.cmd run build:prod`: **concluídos com sucesso (`0` erros e `0` avisos)**.
  - `npm.cmd run test:ci`: **73 suítes aprovadas (73/73)**, **301 testes aprovados (301/301)**, cobertura global de **91,79% Statements / 91,54% Lines / 92,23% Functions / 75,43% Branches**.

---

## 8. Principais Arquivos Criados e Modificados

| Área | Arquivo | Papel |
| ---- | ------- | ----- |
| Schema & Contratos | [`checklist-schema.model.ts`](../frontend/src/app/core/models/checklist-schema.model.ts) / [`checklist-v1.json`](../frontend/src/assets/schemas/checklist-v1.json) / [`schema-integrity.spec.ts`](../frontend/src/app/core/models/__tests__/schema-integrity.spec.ts) | 6ª escala `not_applicable`, catálogo `ParticipantRoleId`, `participantRoles` e `groupId` por item/grupo |
| Bootstrap & Autodetecção | [`app.config.ts`](../frontend/src/app/app.config.ts) / [`i18n.service.ts`](../frontend/src/app/core/services/i18n.service.ts) / [`locale-catalog.service.ts`](../frontend/src/app/core/services/locale-catalog.service.ts) | `provideAppInitializer` para tema/idioma iniciais e detecção automática via `navigator.languages` / `navigator.language` |
| Shell & Acessibilidade | [`app.component.ts`](../frontend/src/app/app.component.ts) / [`.html`](../frontend/src/app/app.component.html) / [`accessibility.service.ts`](../frontend/src/app/core/services/accessibility.service.ts) | Leitor audiovisual por `(focusin)`, `extractAccessibleText()`, legendas ao vivo e skip-link |
| Cabeçalho & Temas UI | [`app-header.component.ts`](../frontend/src/app/layouts/app-header/app-header.component.ts) / [`.html`](../frontend/src/app/layouts/app-header/app-header.component.html) / [`.scss`](../frontend/src/app/layouts/app-header/app-header.component.scss) | Menu de 3 temas, navegação ao `/dashboard` via `.app-shell__brand-title`, `alt` em `favicon.svg` e painel a11y |
| Sistema de Temas | [`theme-presets.config.ts`](../frontend/src/app/core/themes/theme-presets.config.ts) / [`theme.service.ts`](../frontend/src/app/core/services/theme.service.ts) / [`user-preferences.repository.ts`](../frontend/src/app/core/repositories/user-preferences.repository.ts) | Presets `'sober'`, `'light'`, `'dark'`, autodetecção `prefers-color-scheme` (`addEventListener` + `addListener`), CSS vars `--kcm-*` e sobrescrita futura |
| Rotas & Dashboard | [`app-routes.config.ts`](../frontend/src/app/core/routes/app-routes.config.ts) / [`dashboard-page.component.ts`](../frontend/src/app/features/dashboard/pages/dashboard-page/dashboard-page.component.ts) / [`checklist-fill.guard.ts`](../frontend/src/app/features/checklist/guards/checklist-fill.guard.ts) | Rotas modulares (`/dashboard`, `/checklist`, `/checklist/fill`, `/checklist/export`), painel **Ferramentas** e CTA vazado |
| Assets Públicos | [`frontend/public/*`](../frontend/public/favicon.svg) | Ícone SVG, `.ico` multi-res, PNGs e `og-image.png` com silhueta de usuário |
| Entrada & Preenchimento | [`checklist-start-page.component.ts`](../frontend/src/app/features/checklist/pages/checklist-start-page/checklist-start-page.component.ts) / [`checklist-mode-selector.component.ts`](../frontend/src/app/features/checklist/components/checklist-mode-selector/checklist-mode-selector.component.ts) / [`checklist-page.component.ts`](../frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.ts) | Ordenação dos 4 modos (`Preenchimento Rápido` recomendado primeiro), importação JSON, bloco sticky unificado e botões vazados de navegação |
| Web Workers & XLSX | [`background-tasks.worker.ts`](../frontend/src/app/core/workers/background-tasks.worker.ts) / [`xlsx-modern-layout.processor.ts`](../frontend/src/app/core/workers/xlsx/xlsx-modern-layout.processor.ts) / [`ui-behavior-config-updater.js`](../frontend/scripts/ui-behavior-config-updater.js) | Processamento em background (PDF, XLSX Moderno/Clássico, CSV, JSON) e delay configurável por env |
| Prévia & Exportação | [`export-page.component.ts`](../frontend/src/app/features/export/pages/export-page/export-page.component.ts) / [`export-actions-toolbar.component.ts`](../frontend/src/app/features/export/components/export-actions-toolbar/export-actions-toolbar.component.ts) / `export-backup-restore.component.ts` | Rota `/checklist/export`, fluxo em 3 seções (estilo → exportação visual → Backup e Restore JSON), PNG/PDF/XLSX/CSV, **Imprimir** e **Voltar** vazado |
| Estilos Globais | [`styles.scss`](../frontend/src/styles.scss) / [`_variables.scss`](../frontend/src/styles/_variables.scss) | Temas Sóbrio/Claro/Escuro, padrão verde/cinza em botões de formulário, botões de navegação vazados, WCAG AAA e `@media print` |
| Traduções & Auditoria | `pt-BR.json` / `en-US.json` / [`check-i18n-keys.mjs`](../frontend/scripts/check-i18n-keys.mjs) | Dicionários bilíngues simétricos validados automaticamente |

---

## 9. Atualização de Pacotes Frontend (`2026-11-29`)

- **Angular alinhado em `22.3.0`:** `@angular/core` / `common` / `compiler` / `forms` / `platform-browser` / `router` / `compiler-cli` / `cli` / `build` / `material` / `cdk` declarados em `^22.3.0` (último estável no npm; tag GitHub `22.3.1` ainda sem publish).
- **Demais bumps seguros:** Font Awesome `^7.3.1`, `sweetalert2` `^11.26.26`, Prettier `^3.10.1`, `@types/node` `^26.6.11`, `@types/pdfmake` `^0.3.5`, `tslib` `^2.8.1`.
- **Travas mantidas:** TypeScript `~6.0.2` (peer do compiler-cli; **não** TS 7), `jsdom` `^28.0.0` (não subir para 31 neste ciclo).
- **Validação:** `tsc` app/spec `0` erros, `test:coverage` **377/377**, `build:prod` OK, `npm audit --omit=dev` **0** vulnerabilidades.
- **Evidência:** [2026-11-29-ConjuntoHomologado-Frontend.md](./SonarAndUpdate/Frontend/UpdatePackages/2026-11-29-ConjuntoHomologado-Frontend.md).

---

## 10. Atualização / Revalidação de Pacotes Backend (`2026-11-29`)

- **Inventário CPM:** `dotnet list package --outdated` só reportou majors retidas (AspNetCore/Serilog `11.0.0`, EF/Npgsql `11.0.0`, NUnit `5.0.0`); **nenhum patch seguro pendente** em `Directory.Packages.props`.
- **EF Core:** mantido em **`9.0.23`** + Npgsql **`9.0.4`** — teto da linha 9.x e pin explícito do `SmartCoreHub.Core.SDK 20261120.2351.0` (não foi possível subir para EF `10.0.15`/`11.0.0` sem ciclo de SDK).
- **Validação:** `dotnet build -c Release` 0 erros/0 avisos; `dotnet test` **248/248** (212 Core + 36 API); `dotnet list package --vulnerable --include-transitive` **0**.
- **Evidência:** [2026-11-29-ConjuntoHomologado.md](./SonarAndUpdate/Backend/UpdatePackages/2026-11-29-ConjuntoHomologado.md).

---

## 11. Backend V2, Qualidade Sonar e Cache de Share (`2026-11-29`)

### 11.1 API .NET 10 — Auth, Sync e Compartilhamento Público
- **Backend ativo em `backend/`:** solução `KinkConsentManager.sln` (.NET 10) com API REST v1 (Auth JWT HS512, upsert/get checklist criptografado, generate/revoke share token e rota pública `[AllowAnonymous]` por token).
- **Privacidade em repouso:** `AnswersJson` comprimido (Zstd) + AES-256-GCM via `ChecklistProtection` / `SmartCoreHub.Core.SDK`.
- **Variáveis de ambiente:** mapeamento completo App Service ↔ `appsettings.json` em [GUIA_VARIAVEIS_APP_SERVICE.md](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md), incluindo `CacheConfig`, `ChecklistSharing:Cache` e `PerformanceTuning`.

### 11.2 Cache em Memória do Share Público
- **`ICacheService` (provider Memory)** via `AddSdkCachingFromConfiguration` e seção `CacheConfig`.
- **`ISharedChecklistCacheService`:** serviço dedicado (`SharedChecklistCacheService`) para TryGet/Set/Invalidate; repositório só consulta o banco; `UserKinkChecklistService` orquestra o cache.
- **`ChecklistSharing:Cache`:** `Enabled` + `ExpirationMinutes` (padrão `5`); chave `checklist:share:{token}`; invalidação em upsert / revoke / regenerate / delete.
- Entrada serializável `SharedChecklistCacheEntry` (evita cache de entidades EF rastreadas).

### 11.3 EF Core — `AsNoTracking` / `AsNoTrackingWithIdentityResolution`
- Leituras de repositório passam a usar `AsNoTracking` (ou `AsNoTrackingWithIdentityResolution` em grafos); deletes/revokes mantêm tracking onde o EF exige identidade.

### 11.4 Sonar Monorepo e Redução de Code Smells
- **Escopos isolados:** `frontend/sonar-project.properties` e `backend/sonar-project.properties` com `projectBaseDir` / `sources` separados no CI (Azure DevOps, GitHub, GitLab).
- **Frontend:** redução de complexidade cognitiva e excesso de parâmetros em workers (`draft-import`, `pdf-*`, `xlsx-*`, flatten) via extração de funções e objetos de parâmetros.
- **Backend:** smells Sonar (S3776, S107, etc.) mitigados com `DependenciesCollection` (`AuthenticationServiceDependencies`, `UserKinkChecklistServiceDependencies` — construtor de 8 parâmetros → persistence + validation + logger), `Assert.Multiple` / `EnterMultipleScope`, `[GeneratedRegex]`, Mapperly sem herança desnecessária, constantes estáticas e helpers de pooling.

---

## 12. Idiomas adicionais (`zh-CN`, `ja-JP`, `de-DE`, `fr-FR`, `ru-RU`, `it-IT`)

- **Frontend:** catálogo, detecção do navegador e menu de idioma passam a cobrir chinês simplificado, japonês, alemão, francês, russo e italiano, além de `pt-BR`, `en-US` e `es-ES`.
- **Backend:** culturas em [`appsettings.json`](../backend/APIs/KinkConsentManager.API/appsettings.json) e no validador do checklist; duração de e-mail com rótulos próprios e plural russo (1 / 2–4 / 5+).
- **Paridade:** `npm.cmd run check:i18n` (**389** chaves em **9** módulos) e `schema-integrity.spec.ts` comparam os nove locales; os testes de recursos exigem as mesmas chaves em cada cultura satélite.

Diretórios, com um arquivo `{cultura}.json` ou `{Nome}.{cultura}.resx` em cada pasta:

```text
frontend/src/assets/i18n/
├── common/
├── questions/
│   └── groups/
└── pages/
    ├── auth/
    ├── dashboard/
    ├── checklist/start/
    ├── checklist/fill/
    ├── checklist/shared/
    ├── export/
    ├── profile/
    └── info/
        ├── help/
        └── privacy/

backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/
├── AuthMessages.resx
├── ChecklistMessages.resx
├── ProfileMessages.resx
└── ValidationMessages.resx
```

O `.resx` sem cultura é o inglês. Os satélites usam `pt-BR`, `pt-PT`, `es-ES`, `zh-CN`, `ja-JP`, `de-DE`, `fr-FR`, `ru-RU` e `it-IT`.

---

## 13. Português de Portugal (`pt-PT`)

- **Frontend e API:** `pt-PT` entra no catálogo, no menu e na lista de culturas do checklist, ao lado de `pt-BR`.
- **Deteção:** `pt-BR` continua no Brasil. `pt`, `pt-PT` e os outros `pt-*` (Angola, Moçambique, Cabo Verde, Guiné-Bissau, São Tomé e Príncipe, Macau e Timor-Leste) usam o português de Portugal.
- **Textos:** dicionários, recursos `.resx` e os oito HTML de `tamplateemail/pt-PT` usam vocabulário europeu (palavra-passe, registo, guardar, ligação). O distintivo do menu é `BR` para o Brasil e `PT` para Portugal.
