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

## 2. O que muda e o que não muda

**Muda:** o conteúdo é distribuído em 8 templates, e o arquivo principal passa a mostrar o fluxo geral.

**Não muda:**

- gatilhos, filtros de path, parâmetros e variáveis;
- nomes de estágios, jobs e steps, `displayName`, dependências e condições;
- service connections, environment `production` e Variable Group;
- artefatos, caches, scripts e a ordem dos passos.

Correções de bugs e melhorias de comportamento ficam fora desta entrega (ver [seção 9](#9-problemas-que-já-existiam)).

## 3. Estrutura final

```text
ci-cd/azure-devops/
├── azure-pipelines.yml              # fluxo geral
└── templates/
    ├── ci-frontend.yml              # job de CI do frontend
    ├── ci-backend.yml               # job de CI do backend
    ├── cd-docker-image-stage.yml    # estágio: build, smoke test e push de imagem
    ├── cd-azure-stage.yml           # estágio: molde dos deploys no Azure
    ├── deploy-webapp-container.yml  # passos: container no Web App
    ├── deploy-static-web-app.yml    # passos: Static Web App
    ├── deploy-container-app.yml     # passos: Container Apps
    └── smoke-http.yml               # passo: teste HTTP após o deploy
```

**Permanece no arquivo principal:**

- cabeçalho, `trigger`, `pr`, `parameters` e `variables`, com o Variable Group por último, pois ele sobrescreve os valores padrão;
- o estágio `CI_Build_Quality`, que chama os dois templates de CI;
- o estágio `CD_Approval_Production` completo, que é único e mostra todas as flags;
- os passos dos dois deploys ZIP, curtos e diferentes entre si;
- os smoke tests de container, passados ao template em `smokeSteps`.

## 4. Fluxo dos estágios

```text
CI_Build_Quality
├── CD_Docker_Image ───────────┐
├── CD_Docker_Image_Backend ───┤
└── CD_Approval_Production ────┴── deploys
```

| Estágio | Template | Depende também de |
|---|---|---|
| `CI_Build_Quality` | `ci-frontend` e `ci-backend` | nenhum |
| `CD_Docker_Image` | `cd-docker-image-stage` | CI |
| `CD_Docker_Image_Backend` | `cd-docker-image-stage` | CI |
| `CD_Approval_Production` | nenhum | CI |
| `CD_Deploy_Azure` | `cd-azure-stage` | CI e aprovação |
| `CD_Deploy_Azure_Static_Web_App` | `cd-azure-stage` | CI e aprovação |
| `CD_Deploy_Azure_Backend` | `cd-azure-stage` | CI e aprovação |
| `CD_Deploy_Azure_Docker_Frontend` | `cd-azure-stage` | CI, aprovação e `CD_Docker_Image` |
| `CD_Deploy_Azure_Docker_Backend` | `cd-azure-stage` | CI, aprovação e `CD_Docker_Image_Backend` |
| `CD_Deploy_Azure_ContainerApps_Backend` | `cd-azure-stage` | CI, aprovação e `CD_Docker_Image_Backend` |

## 5. Contrato dos templates

Os parâmetros são `string` e obrigatórios, salvo indicação. As linhas de origem são da versão de base.

### 5.1 `ci-frontend.yml` e `ci-backend.yml` (jobs)

Sem parâmetros. Origem: linhas 203-427 e 429-633. Preservam os jobs `BuildAndTestFrontend` e `BuildAndTestBackend` e os steps `ResolveCdFlags` e `ResolveBackendCdFlags`, cujas saídas controlam todo o CD.

### 5.2 `cd-docker-image-stage.yml` (stages)

Origem: linhas 638-687 e 692-753.

| Parâmetro | Uso |
|---|---|
| `name`, `displayName` | Identificação do estágio |
| `enableOutput` | Saída do CI que liga o estágio, no formato `Job.Step.variavel` |
| `jobName`, `jobDisplayName` | Identificação do job |
| `repository`, `dockerfile`, `buildContext` | Dados da imagem |
| `buildArguments` (padrão `''`) | Só gera a chave `arguments` quando preenchido; o backend não usa |
| `pushDisplayName` | Nome do passo de push |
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
| `component` | `Frontend` ou `Backend`, usado nos nomes e mensagens |
| `appName`, `repository` | Web App de destino e imagem |
| `buildPushFlag` | Flag que decide entre a tag do build e `latest` |
| `imageVariable` | Variável que guarda a imagem escolhida |
| `smokeDisplayName`, `smokeEnabledVariable`, `smokeUrl`, `smokePath` (padrão `''`), `smokeCurlOptions` | Repassados a `smoke-http.yml` |

### 5.5 `smoke-http.yml` (steps)

Origem: linhas 840-848, 1020-1028, 1087-1095 e 1154-1162.

| Parâmetro | Uso |
|---|---|
| `displayName` | Nome do passo |
| `enabledVariable` | Nome da variável que liga o teste |
| `url` | Endereço, com a expressão de shell completa |
| `path` (padrão `''`) | Caminho adicional, como `/health` |
| `curlOptions` | Opções do `curl`, diferentes entre frontend e backend |

O teste do Static Web App não usa este template, porque ignora URL vazia.

### 5.6 `deploy-static-web-app.yml` e `deploy-container-app.yml` (steps)

Sem parâmetros. Origem: linhas 877-957 e 1200-1249. O segundo mantém `checkout: self`, porque usa arquivos do repositório.

## 6. Regras de implementação

1. **Caminho:** use sempre o caminho absoluto do repositório, `/ci-cd/azure-devops/templates/<arquivo>.yml`.
2. **Avaliação:** `${{ }}` é resolvido antes do run, e `$( )`, durante. Passe `'$(variavel)'` como texto. Não use `${{ variables.x }}` nem `${{ if }}` com flags do Variable Group, que ainda não existem nesse momento.
3. **Condicionais:** `${{ if }}` só como chave YAML, nunca dentro de um bloco `|`.
4. **Parâmetros do arquivo principal** não chegam aos templates. Use `$(nodeVersion)` e `$(dotnetVersion)`, como já é feito.
5. **Segredos:** nunca como parâmetro. Os blocos `env` acompanham o passo.
6. **Condições e scripts:** copie sem simplificar.
7. **Comentários úteis** acompanham o trecho movido. Cada template começa com um comentário curto, em português, sobre finalidade e uso.
8. **Formato:** UTF-8 sem BOM, sem âncoras YAML.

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
| **T1. Equivalência** | Expande os templates e compara com a versão de base | Zero diferenças |
| **T2. Contrato** | Parâmetros ausentes, desconhecidos ou de tipo errado; templates inexistentes ou sem uso | Nenhuma ocorrência |
| **T3. Detecção** | Altera uma cópia de propósito (condição, script, nome de step e dependência) | O comparador acusa todas |
| **T4. Regras de deploy** | Confere dependências e condições dos 6 deploys | Iguais à base |
| **T5. Segredos** | Procura segredos em parâmetros ou valores novos no YAML | Nenhum |
| **T6. Documentação** | Links e referências à nova estrutura | Todos válidos |

O comparador lê a base com `git show fc879200:ci-cd/azure-devops/azure-pipelines.yml` e ignora apenas comentários, ordem de chaves e tipo de quebra de linha. A ordem das listas e o texto de scripts e condições precisam ser idênticos.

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
| 8 | Validação no Azure DevOps (T7 a T9) | Pendente, com o responsável |
