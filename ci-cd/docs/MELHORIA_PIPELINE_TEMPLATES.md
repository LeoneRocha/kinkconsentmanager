# Melhoria da pipeline: divisão em templates

> **Links relacionados:** [Pipeline](../azure-devops/azure-pipelines.yml) · [README de CI/CD](../README.md) · [Guia Azure DevOps -> Azure](../azure-devops/GUIA_AZURE_DEVOPS_AZURE.md) · [Guia do Variable Group](../azure-devops/GUIA_VARIABLE_GROUP_CI_VARS.md)

Referência para implementar, revisar e testar a divisão do `azure-pipelines.yml` em arquivos de template.

| Item | Valor |
|---|---|
| Objetivo | Facilitar a leitura e a manutenção, **sem mudar o comportamento** |
| Versão de base | commit `fc879200`, 1250 linhas |
| Inspiração | Organização de templates do SmartCoreHub |
| Andamento | Ver a [seção 10](#10-andamento) |

## 1. Por que mudar

A pipeline inteira está em um arquivo de 1250 linhas, com 10 estágios. Isso traz dois problemas:

- **Leitura difícil:** CI, imagens Docker e seis tipos de deploy ficam misturados.
- **Repetição:** a mesma alteração precisa ser feita em vários lugares, e é fácil esquecer um.

| Trecho repetido | Cópias na versão de base |
|---|---|
| Regra que libera o deploy após a aprovação | 6 |
| Regra "imagem Docker pronta ou estágio pulado" | 3 |
| Build e push de imagem Docker | 2 |
| Deploy de container no Web App | 2 |
| Teste HTTP após o deploy | 4 |
| Scan do Snyk | 2 |
| Análise e Quality Gate do SonarCloud | 2 |
| Empacotamento e publicação dos artefatos | 2 |

Além das repetições, os jobs de CI reuniam muitos assuntos em um só arquivo. A segunda etapa separa cada assunto (npm, testes, SonarCloud, .NET, pacote e deploys ZIP) em um template próprio. A terceira padroniza os títulos que aparecem na tela do Azure DevOps.

## 2. O que muda e o que não muda

**Muda:** o conteúdo é distribuído em 20 templates (8 na primeira etapa e 12 na segunda), o arquivo principal passa a mostrar o fluxo geral e os jobs de CI passam a mostrar a sequência de assuntos.

**Não muda:**

- gatilhos, filtros de path, parâmetros e variáveis;
- nomes internos de estágios, jobs e steps, dependências e condições;
- o `displayName` dos parâmetros do **Run pipeline**;
- service connections, environment `production` e Variable Group;
- artefatos, caches, scripts e a ordem dos passos.

Na primeira e na segunda etapa, o `displayName` também não mudou. Na terceira, só o `displayName` de estágios, jobs e passos muda, conforme o [padrão dos títulos](../README.md#padrão-dos-títulos).

Correções de bugs e melhorias de comportamento ficam fora desta entrega (ver [seção 9](#9-problemas-que-já-existiam)).

## 3. Estrutura final

```text
ci-cd/azure-devops/
├── azure-pipelines.yml              # fluxo geral
└── templates/                       # pasta plana
    │   # jobs de CI
    ├── ci-frontend.yml              # job de CI do frontend
    ├── ci-backend.yml               # job de CI do backend
    │   # passos do CI do frontend
    ├── npm-install.yml              # Node.js, cache e npm ci
    ├── jest.yml                     # testes e cobertura
    ├── sonar-cli.yml                # SonarCloud do frontend
    │   # passos do CI do backend
    ├── dotnet-restore.yml           # .NET SDK, cache e restore
    ├── sonar-dotnet-prepare.yml     # preparação do SonarCloud
    ├── nunit-results.yml            # resultados e cobertura
    ├── dotnet-publish.yml           # publish e validação da API
    │   # passos usados pelos dois jobs de CI
    ├── snyk-scan.yml                # scan de dependências
    ├── sonar-finish.yml             # análise e Quality Gate
    ├── publish-package.yml          # pacote ZIP, compose e artefatos
    │   # estágios de CD
    ├── cd-docker-image-stage.yml    # estágio: build, smoke test e push de imagem
    ├── cd-azure-stage.yml           # estágio: molde dos deploys no Azure
    │   # passos dos deploys
    ├── deploy-frontend-zip.yml      # ZIP do frontend no Web App
    ├── deploy-backend-zip.yml       # ZIP da API no Web App
    ├── deploy-webapp-container.yml  # container no Web App
    ├── deploy-static-web-app.yml    # Static Web App
    ├── deploy-container-app.yml     # Container Apps
    └── smoke-http.yml               # teste HTTP após o deploy
```

Sequência de cada job de CI (nomes dos templates sem extensão; os demais itens são passos escritos no próprio arquivo):

| Job | Ordem |
|---|---|
| Frontend | checkout, `npm-install`, auditoria npm, `snyk-scan`, build Angular, `jest`, validação da SPA, `publish-package`, `sonar-cli`, `ResolveCdFlags` |
| Backend | checkout, `dotnet-restore`, `snyk-scan`, `sonar-dotnet-prepare`, build, testes, `sonar-finish`, `nunit-results`, `dotnet-publish`, `publish-package`, `ResolveBackendCdFlags` |

**Permanece no arquivo principal:**

- cabeçalho, `trigger`, `pr`, `parameters` e `variables`, com o Variable Group por último, pois ele sobrescreve os valores padrão;
- o estágio `CI_Build_Quality`, que chama os dois templates de CI;
- o estágio `CD_Approval_Production` completo, que é único e mostra todas as flags;
- os smoke tests de container, passados ao template em `smokeSteps`.

**Permanece nos arquivos de CI:**

- `checkout`;
- no frontend, a auditoria npm, o build Angular e a validação da saída da SPA;
- no backend, o build e os testes .NET;
- os steps `ResolveCdFlags` e `ResolveBackendCdFlags`, cujos nomes não podem mudar.

## 4. Fluxo dos estágios

```text
CI_Build_Quality
├── CD_Docker_Image ───────────┐
├── CD_Docker_Image_Backend ───┤
└── CD_Approval_Production ────┴── deploys
```

| Estágio (nome interno) | Título visível | Template | Depende também de |
|---|---|---|---|
| `CI_Build_Quality` | `1. CI - Build e Test` | `ci-frontend` e `ci-backend` | nenhum |
| `CD_Docker_Image` | `2. CI - Build - Imagem Docker UI` | `cd-docker-image-stage` | CI |
| `CD_Docker_Image_Backend` | `2. CI - Build - Imagem Docker API` | `cd-docker-image-stage` | CI |
| `CD_Approval_Production` | `3. CD - Aprovação - Liberar publicação` | nenhum | CI |
| `CD_Deploy_Azure` | `4. CD - Deploy - UI (App Service, ZIP)` | `cd-azure-stage` | CI e aprovação |
| `CD_Deploy_Azure_Static_Web_App` | `4. CD - Deploy - UI (Static Web App)` | `cd-azure-stage` | CI e aprovação |
| `CD_Deploy_Azure_Backend` | `4. CD - Deploy - API (App Service, ZIP)` | `cd-azure-stage` | CI e aprovação |
| `CD_Deploy_Azure_Docker_Frontend` | `4. CD - Deploy - UI (App Service, Docker)` | `cd-azure-stage` | CI, aprovação e `CD_Docker_Image` |
| `CD_Deploy_Azure_Docker_Backend` | `4. CD - Deploy - API (App Service, Docker)` | `cd-azure-stage` | CI, aprovação e `CD_Docker_Image_Backend` |
| `CD_Deploy_Azure_ContainerApps_Backend` | `4. CD - Deploy - API (Container App)` | `cd-azure-stage` | CI, aprovação e `CD_Docker_Image_Backend` |

## 5. Contrato dos templates

Os parâmetros são `string` e obrigatórios, salvo indicação. As linhas de origem são da versão de base.

### 5.1 `ci-frontend.yml` e `ci-backend.yml` (jobs)

Sem parâmetros. Origem: linhas 203-427 e 429-633. Chamam os templates de passos das seções 5.7 a 5.16. Preservam os jobs `BuildAndTestFrontend` e `BuildAndTestBackend` e os steps `ResolveCdFlags` e `ResolveBackendCdFlags`, cujas saídas controlam todo o CD.

### 5.2 `cd-docker-image-stage.yml` (stages)

Origem: linhas 638-687 e 692-753.

| Parâmetro | Uso |
|---|---|
| `name`, `displayName` | Identificação do estágio |
| `enableOutput` | Saída do CI que liga o estágio, no formato `Job.Step.variavel` |
| `jobName`, `jobDisplayName` | Identificação do job |
| `repository`, `dockerfile`, `buildContext` | Dados da imagem |
| `buildArguments` (padrão `''`) | Só gera a chave `arguments` quando preenchido; o backend não usa |
| `smokeSteps` (`stepList`) | Smoke test executado entre o build e o push |

### 5.3 `cd-azure-stage.yml` (stages)

Molde dos seis deploys. É o único arquivo com a regra que exige CI concluído, aprovação concedida ou dispensada, flag ligada e branch `main`. A regra aparece em duas variantes, sem e com imagem Docker, que devem ser alteradas juntas.

| Parâmetro | Uso |
|---|---|
| `name`, `displayName` | Identificação do estágio |
| `enableOutput` | Saída do CI que liga o deploy |
| `dockerStage` (padrão `''`) | Estágio de imagem do qual o deploy depende |
| `dockerBuildOutput` (padrão `''`) | Saída do CI que informa se a imagem é gerada neste run |
| `jobName`, `jobDisplayName` | Identificação do job |
| `steps` (`stepList`) | Passos do deploy, incluindo o `checkout` |

Quando `dockerStage` é informado, o template acrescenta a dependência e a regra "imagem pronta ou estágio pulado".

### 5.4 `deploy-webapp-container.yml` (steps)

Origem: linhas 1065-1095 e 1132-1162.

| Parâmetro | Uso |
|---|---|
| `component` | `Frontend` ou `Backend` (não `UI`/`API`), usado só nas mensagens do log |
| `appName`, `repository` | Web App de destino e imagem |
| `buildPushFlag` | Flag que decide entre a tag do build e `latest` |
| `imageVariable` | Variável que guarda a imagem escolhida |
| `smokeEnabledVariable`, `smokeUrl`, `smokePath` (padrão `''`), `smokeCurlOptions` | Repassados a `smoke-http.yml` |

### 5.5 `smoke-http.yml` (steps)

Origem: linhas 840-848, 1020-1028, 1087-1095 e 1154-1162.

| Parâmetro | Uso |
|---|---|
| `enabledVariable` | Nome da variável que liga o teste |
| `url` | Endereço, com a expressão de shell completa |
| `path` (padrão `''`) | Caminho adicional, como `/health` |
| `curlOptions` | Opções do `curl`, diferentes entre frontend e backend |

O teste do Static Web App não usa este template, porque ignora URL vazia.

### 5.6 `deploy-static-web-app.yml` e `deploy-container-app.yml` (steps)

Sem parâmetros. Origem: linhas 877-957 e 1200-1249. O segundo mantém `checkout: self`, porque usa arquivos do repositório.

Os templates das seções 5.7 a 5.17 são todos de `steps`.

### 5.7 `npm-install.yml`

Sem parâmetros. Usado no frontend. Instala o Node.js (`$(nodeVersion)`), restaura o cache do npm e executa o `npm ci`, com ou sem `--legacy-peer-deps`, conforme `useLegacyPeerDeps`.

### 5.8 `snyk-scan.yml`

Usado no frontend e no backend. Só roda com `enableSnykScan=true`.

| Parâmetro | Uso |
|---|---|
| `targetFile` | `package.json` ou solution analisada |
| `projectName` (padrão `''`) | Só gera a chave `projectName` quando preenchido. O backend não informa, porque o Snyk rejeita `.sln` com `--project-name` (SNYK-CLI-0004) |

### 5.9 `jest.yml`

Sem parâmetros. Usado no frontend. Executa `test:ci`, publica o JUnit, gera o relatório com o ReportGenerator e publica a cobertura.

### 5.10 `sonar-cli.yml`

Sem parâmetros. Usado no frontend. Faz o `SonarCloudPrepare` no modo CLI, com as propriedades e exclusões do frontend, e chama `sonar-finish.yml`.

### 5.11 `sonar-dotnet-prepare.yml`

Sem parâmetros. Usado no backend, antes do build. Contém as exclusões de análise e de cobertura do SonarCloud do backend.

### 5.12 `sonar-finish.yml`

Sem parâmetros. Executa a análise e publica o Quality Gate. Chamado por `sonar-cli.yml` e por `ci-backend.yml`, depois dos testes.

### 5.13 `dotnet-restore.yml`

Sem parâmetros. Usado no backend. Instala o .NET SDK, restaura o cache do NuGet e faz o restore da solution.

### 5.14 `nunit-results.yml`

Sem parâmetros. Usado no backend, depois do SonarCloud. Publica os TRX, gera o relatório e publica a cobertura.

### 5.15 `dotnet-publish.yml`

Sem parâmetros. Usado no backend. Publica a API e valida a existência da DLL e do `web.config`.

### 5.16 `publish-package.yml`

Usado no frontend e no backend. Compacta o pacote, copia o compose de produção e publica os dois artefatos.

| Parâmetro | Uso |
|---|---|
| `component` | `UI` ou `API`, usado no título do passo de compactação. Os títulos de publicação usam o nome do artefato |
| `rootFolderOrFile` | Pasta compactada |
| `archiveName` | Nome do arquivo ZIP |
| `packageFolder`, `packageArtifact` | Pasta de preparo e nome do artefato do ZIP |
| `composeSourceFolder`, `composeFile` | Origem e nome do arquivo compose |
| `composeFolder`, `composeArtifact` | Pasta de preparo e nome do artefato do compose |

Os templates de deploy usam o nome do artefato e o do ZIP. Ao mudar `packageArtifact` ou `archiveName`, altere também quem os lê:

- `drop-webapp`: `deploy-frontend-zip.yml` e `deploy-static-web-app.yml`;
- `drop-backend-api`: `deploy-backend-zip.yml`.

### 5.17 `deploy-frontend-zip.yml` e `deploy-backend-zip.yml`

Sem parâmetros. Origem: linhas dos estágios `CD_Deploy_Azure` e `CD_Deploy_Azure_Backend` da versão de base. Contêm `checkout: none`, o download do artefato, o deploy e a chamada a `smoke-http.yml`. O de backend também remove `WEBSITE_RUN_FROM_PACKAGE` quando o método é `zipDeploy`.

## 6. Regras de implementação

1. **Caminho:** use sempre o caminho absoluto do repositório, `/ci-cd/azure-devops/templates/<arquivo>.yml`.
2. **Avaliação:** `${{ }}` é resolvido antes do run, e `$( )`, durante. Passe `'$(variavel)'` como texto. Não use `${{ variables.x }}` nem `${{ if }}` com flags do Variable Group, que ainda não existem nesse momento.
3. **Condicionais:** `${{ if }}` só como chave YAML, nunca dentro de um bloco `|`.
4. **Parâmetros do arquivo principal** não chegam aos templates. Use `$(nodeVersion)` e `$(dotnetVersion)`, como já é feito.
5. **Segredos:** nunca como parâmetro. Os blocos `env` acompanham o passo.
6. **Condições e scripts:** copie sem simplificar.
7. **Comentários úteis** acompanham o trecho movido. Cada template começa com um comentário curto, em português, sobre finalidade e uso.
8. **Formato:** UTF-8 sem BOM, sem âncoras YAML.
9. **Títulos:** siga o [padrão dos títulos](../README.md#padrão-dos-títulos). O título fica fixo no template; só vira parâmetro quando muda de uma chamada para outra e não dá para derivar de outro parâmetro.

## 7. Riscos

| Risco | Efeito | Prevenção |
|---|---|---|
| Renomear estágio, job ou step de saída | Deploy pulado sem erro | Nomes preservados; teste T1 |
| Perder dependência ou condição | Deploy pulado ou liberado indevidamente | Testes T1 e T4 |
| Caminho de template errado | Pipeline não inicia | Regra 1; testes T2 e T7 |
| Parâmetro ausente ou com nome errado | Pipeline não inicia | Testes T2 e T7 |
| Indentação alterada em script | Falha durante o passo | Comparação exata no T1 |
| Segredo exposto | Vazamento em log | Regra 5; teste T5 |

## 8. Testes e critérios de aceite

### 8.1 Locais, antes do commit

| Teste | O que verifica | Aceite |
|---|---|---|
| **T1. Equivalência** | Expande os templates e compara com a versão de base, com `--ignore-display-names` | Zero diferenças |
| **T2. Contrato** | Parâmetros ausentes, desconhecidos ou de tipo errado; templates inexistentes ou sem uso | Nenhuma ocorrência |
| **T3. Detecção** | Altera uma cópia de propósito (condição, script, nome de step e dependência) | O comparador acusa todas |
| **T4. Regras de deploy** | Confere dependências e condições dos 6 deploys | Iguais à base |
| **T5. Segredos** | Procura segredos em parâmetros ou valores novos no YAML | Nenhum |
| **T6. Documentação** | Links e referências à nova estrutura | Todos válidos |
| **T10. Títulos** | `check-titles.mjs` expande a pipeline, lista os títulos e confere o padrão, os passos sem título, o uso de travessão e os nomes internos contra a base | Nenhum problema |

O comparador lê a base com `git show fc879200:ci-cd/azure-devops/azure-pipelines.yml` e ignora apenas comentários, ordem de chaves e tipo de quebra de linha. Com `--ignore-display-names`, ignora também a chave `displayName` de estágio, job e passo, e nenhuma outra; sem a opção, a terceira etapa acusa as trocas de título. A ordem das listas e o texto de scripts e condições precisam ser idênticos.

Esses testes provam que a estrutura é a mesma. Eles **não** provam que o Azure DevOps aceita os arquivos; isso depende dos testes abaixo.

### 8.2 No Azure DevOps, feitos pelo responsável

| Teste | Como fazer | Aceite |
|---|---|---|
| **T7. Validação** | Enviar um branch com todos os arquivos. No editor da pipeline, selecionar o branch e usar **Validate** | Sem erros |
| **T8. CI no branch** | **Run pipeline** no branch | `CI_Build_Quality` verde; estágios de CD pulados, pois exigem `main` |
| **T9. Primeiro run na `main`** | Acompanhar após o merge | Mesmos estágios de antes, conforme as flags ligadas |

Opcional: a API de preview (`POST {org}/{projeto}/_apis/pipelines/{id}/preview?api-version=7.1`, com `previewRun: true`) devolve o YAML final. Para escolher o branch, informe `resources.repositories.self.refName` como `refs/heads/<branch>` no corpo; sem isso, ela usa o branch padrão. Compare o resultado da `main` com o do branch antes do merge.

### 8.3 Como voltar atrás

Reverta o commit da divisão. Nenhuma configuração do Azure DevOps ou do Azure é alterada, então não há mais nada a desfazer.

## 9. Problemas que já existiam

Encontrados na leitura do código e ainda não confirmados em um run. Não fazem parte desta entrega, para que qualquer falha no teste tenha uma causa clara. As linhas são da versão de base.

| # | Problema | Linhas | Prioridade |
|---|---|---|---|
| 1 | Se a auditoria do npm falhar, o CI termina como `SucceededWithIssues`. Os deploys exigem `Succeeded` e são pulados, mesmo após a aprovação | 247, 806 | Alta |
| 2 | O token manual do Static Web App nunca é usado: a comparação ocorre entre valores iguais, e o fluxo sempre cai no login OIDC | 885 | Alta |
| 3 | A imagem Docker do frontend não recebe todas as configurações usadas no build ZIP | 273-283, 663 | Média |
| 4 | A senha do Docker Hub entra no texto do script, em vez de ir por `env` | 1248 | Média |
| 5 | O teste do Container Apps só reconhece `true` em minúsculas | 1247 | Baixa |

## 10. Andamento

| Bloco | Entrega | Situação |
|---|---|---|
| 0 | Documento de referência | Concluído |
| 1 | Comparador local | Concluído |
| 2 | Templates de CI | Concluído |
| 3 | Template de imagens Docker | Concluído |
| 4 | Molde e passos de deploy | Concluído |
| 5 | Guias atualizados | Concluído |
| 6 | Validação local (T1 a T6) | Concluído |
| 7 | Revisão final | Concluído |
| 8 | Azure DevOps: templates aceitos (T7) | Concluído no run #20261230.1, que montou os 10 estágios |
| 9 | Azure DevOps: resultado do run (T9) | Concluído no run #20261230.1 na `main`: CI, imagens Docker, Static Web App e Container Apps verdes; demais estágios pulados |

O T8 (run em branch) não foi feito: o run foi direto na `main`.

### Segunda etapa: mais 12 templates

A situação acima refere-se à primeira etapa. A segunda reaproveita a mesma base (`fc879200`) e os mesmos testes da seção 8.

| Bloco | Entrega | Situação |
|---|---|---|
| 1 | Templates do CI do frontend | Concluído |
| 2 | Templates do CI do backend | Concluído |
| 3 | Templates dos deploys ZIP | Concluído |
| 4 | Guias atualizados | Concluído |
| 5 | Validação local (T1 a T6) | Concluído |
| 6 | Revisão | Concluído |
| 7 | Azure DevOps: templates aceitos (T7) | Concluído no run #20261230.2 |
| 8 | Azure DevOps: resultado do run (T9) | Pendente, com o responsável |

### Terceira etapa: padrão dos títulos

| Bloco | Entrega | Situação |
|---|---|---|
| 1 | Títulos de estágios, jobs e passos | Concluído |
| 2 | Padrão documentado e guias atualizados | Concluído |
| 3 | Validação local | Concluído |
| 4 | Revisão | Concluído |
| 5 | Azure DevOps (T7 a T9) | Pendente, com o responsável |
