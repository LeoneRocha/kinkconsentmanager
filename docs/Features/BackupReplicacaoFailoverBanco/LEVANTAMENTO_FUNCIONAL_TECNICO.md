# Levantamento Funcional e Técnico — Backup, replicação e failover do banco

**Projeto:** KinkConsentManager  
**Tema:** processo de backup, restauração, replicação e troca de banco (Supabase hoje → Neon amanhã), com banco secundário mantendo os dados para failover.  
**Data:** 13/12/2026  
**Status:** levantamento. Nenhum código desta feature foi implementado.  
**Escopo:** banco PostgreSQL da API (`schema kink_consent`). O checklist local do navegador (JSON) fica de fora.

**Documentos irmãos (mesma pasta):**

- [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

**Documentos do projeto a atualizar quando a implementação concluir:**

`docs/ARCHITECTURE.md`, `docs/CHANGELOG.md`, `docs/PROJECT_GUIDELINES.md`, `docs/README-TECNICO.md`, `docs/README.md`, `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md`.

> Este pacote só documenta alternativas, decisão recomendada e plano. A implementação começa depois da confirmação das decisões da seção 12.

---

## 1. Situação atual

| Peça | Como está hoje |
|---|---|
| Banco | PostgreSQL gerenciado no **Supabase** |
| Acesso da API | Uma única `ConnectionStrings:DefaultConnection` |
| Normalização | `PostgreSqlConnectionStringNormalizer` aceita URI `postgres://` / `postgresql://` e formato chave-valor |
| Pool | Defaults de pooling do Npgsql; pooler transacional do provedor **não** serve para DDL |
| Schema | Todas as tabelas e o histórico de migrations ficam em `kink_consent` |
| Migrations | EF Core 9, cadeia `Infrastructure/Migrations/PostgreSql`, conexão direta (`5432` / session), nunca pooler de transação |
| Startup | `Database:SkipInitialization`; resiliência e modo degradado já existem (`/health`, `/ready`) |
| Lock operacional | Já existe `pg_try_advisory_lock` no assistente de migração de dados |
| Jobs | `BackgroundService` só para limpeza de refresh token, opt-in e fora do caminho crítico da API |
| SDK | `SmartCoreHub.Core.SDK` já é a casa dos contratos genéricos (EF, transação, resiliência) |

Tabelas do produto, nesta ordem de dependência para cópia:

1. `UserKinks`
2. `UserKinkExternalLogins`
3. `UserKinkRefreshTokens`
4. `UserKinkAcceptedTerms`
5. `UserKinkProfiles`
6. `UserKinkCheclists`
7. `UserKinkChecklistShares`
8. `__EFMigrationsHistory` (no mesmo schema)

O que **não** pertence a este banco de produto: schemas do Supabase (`auth`, `storage`, `realtime`, `public` fora do isolamento), arquivos de Storage e qualquer dado que já viva só no navegador.

A API não tem segundo banco, ponteiro ativo/passivo, backup portátil nem procedimento de failover. Trocar de Supabase para Neon hoje seria operação manual, sem verificação automática e sem rollback combinado.

---

## 2. Objetivo

Ter um processo **simples, extensível e à prova de falha** que:

1. Faça **backup** portátil do banco de produto.
2. Mantenha um **banco secundário** com os mesmos dados, para failover.
3. **Migre** o banco primário (Supabase → Neon, e depois Neon → outro PostgreSQL) sem reescrever a API.
4. **Aponte** a aplicação para o banco promovido trocando o ponteiro de conexão, com janela de rollback.
5. Viva como biblioteca em `KinkConsentManager.Core`, desacoplada do host, para depois ir ao `SmartCoreHub.Core.SDK`.
6. Possa ser chamada por **CLI**, **WebJob**, **Windows Service**, **Worker** ou **aplicativo desktop**, sempre pelo mesmo contrato.

A API de produto continua com uma connection string de trabalho. O processo de ciclo de vida do banco não entra no request HTTP de login, sync ou share.

---

## 3. Fora de escopo

- Backup do rascunho local do checklist no navegador (já existe JSON de exportação).
- Replicar Auth, Storage ou Realtime do Supabase. O login do produto é da própria API.
- Dual-write na API (gravar em dois bancos a cada request).
- Failover automático sem confirmação no primeiro corte (risco de dois primários gravando ao mesmo tempo).
- Troca de provedor de e-mail, OIDC ou hosting da API.
- Cifrar de novo o conteúdo que já está cifrado (`KCM1`). O backup guarda o que o banco guarda; a proteção nova é do **arquivo** de backup.
- Ligar o processo dentro do App Service / Container App da API no primeiro corte.

---

## 4. O que cada provedor já oferece

Estas capacidades são do provedor. Elas complementam o processo; elas não migram o produto de um provedor para outro.

| Capacidade | Supabase | Neon | Serve para migrar Supabase → Neon? | Serve para failover entre provedores? |
|---|---|---|---|---|
| Backup diário / restauração pelo painel | Sim. Restaurar substitui o projeto e deixa a base indisponível durante o restore. | PITR por branch: cria uma cópia no instante escolhido, sem replay longo de WAL. | Não. O restore fica no mesmo provedor. | Não. |
| PITR | Add-on em plano pago. RPO típico de até ~2 minutos quando o WAL é arquivado. | Retenção configurável; branch no passado pode ser conferida antes de promover. | Não. | Só dentro do mesmo provedor. |
| Réplica de leitura | Read replica física, mesmo provedor, plano e compute elegíveis. | Branch é cópia isolada, não um subscriber contínuo de outro provedor. | Não. | Não, se o secundário precisa sobreviver à queda do provedor. |
| Replicação lógica | PostgreSQL padrão, se o papel e o `wal_level` permitirem. O slot de Realtime do próprio Supabase não deve ser removido. | Neon pode ser publisher ou subscriber. Habilitar muda `wal_level` para `logical`, é irreversível e reinicia o compute. Conexão do subscriber precisa ser **direta** (hostname sem `-pooler`). | Sim, com preparo. | Sim, se o secundário for outro PostgreSQL. |
| Dump lógico portátil | `pg_dump` / CLI do Supabase. | `pg_dump` pela conexão direta. | Sim. | Sim, como artefato de segurança. |

Limites do PostgreSQL que valem nos dois provedores:

- Replicação lógica copia **linhas de tabelas**. Não copia DDL, sequences em andamento, roles, nem views.
- Sequences precisam ser acertadas (`setval`) antes de abrir escrita no destino.
- Schema da origem e do destino precisa estar congelado e igual durante a replicação.
- Slot de replicação guarda WAL. Se o subscriber cair e o slot ficar parado, o disco do primário cresce.
- No Neon, slot inativo por cerca de **40 horas** pode ser removido. Restore de branch **apaga** slots; a assinatura precisa ser recriada.
- Enquanto um subscriber estiver ligado a um publisher Neon, o compute **não** escala a zero. Isso é custo contínuo, de propósito, se o secundário ficar sempre quente.

Fontes: [backups do Supabase](https://supabase.com/docs/guides/platform/backups), [read replicas do Supabase](https://supabase.com/docs/guides/platform/read-replicas/getting-started), [replicação lógica no Neon](https://neon.com/docs/guides/logical-replication-neon), [pooling do Neon](https://neon.com/docs/connect/connection-pooling), [restrições da replicação lógica](https://www.postgresql.org/docs/current/logical-replication-restrictions.html).

---

## 5. Alternativas

### 5.1 Como guardar uma cópia

| ID | Opção | Como funciona | Prós | Contras | Papel recomendado |
|---|---|---|---|---|---|
| A1 | Backup só do painel do provedor | Restore/PITR/branch dentro do mesmo serviço | Rápido, pouco código | Não sai do provedor; restore pode derrubar o projeto | Rede de segurança **depois** da migração, dentro do Neon |
| A2 | Dump lógico periódico (`pg_dump` formato custom, só o schema `kink_consent`) | Arquivo + manifesto (contagens, hash, versão de migration, instante) | Portátil, simples, serve de rollback por arquivo | RPO igual ao intervalo do job; restore demora mais que replicação | **Obrigatório** em todo corte e em rotina |
| A3 | Dump + criptografia do arquivo | AES-GCM sobre o artefato, chave fora do arquivo | O dump contém dados pessoais e envelopes; o arquivo não pode ficar em claro | Exige guarda da chave e retenção LGPD | **Obrigatório** junto com A2 |
| A4 | CDC externo (Debezium, fila) | Captura mudanças e publica | Desacoplado se o volume crescer muito | Infra nova, operação pesada para o volume atual | Fora do primeiro corte |

### 5.2 Como manter o secundário

| ID | Opção | Como funciona | Prós | Contras | Papel recomendado |
|---|---|---|---|---|---|
| B1 | Secundário frio: restore do último dump | Secundário só é montado no incidente | Barato | RPO alto; failover lento | Contingência mínima, não o desenho alvo |
| B2 | Replicação lógica contínua | Primário publica as tabelas de `kink_consent`; secundário assina e fica só leitura | RPO baixo; corte com atraso pequeno; funciona entre Supabase e Neon | Exige conexão direta, papéis `REPLICATION`, sequences manuais, schema igual | **Desenho alvo** do secundário |
| B3 | Réplica física / read replica do provedor | WAL byte a byte no mesmo provedor | Transparente para a API | Presa ao provedor; réplica física do Supabase não vira banco Neon | Só DR interno do provedor atual, não a migração |
| B4 | Dual-write na API | Cada save grava nos dois bancos | Parece simples no papel | Split-brain, falha parcial, request fica lento, rollback confuso | **Recusada** |
| B5 | Branch Neon como secundário | Depois que o Neon for o primário, um branch serve de cópia consultável | Instantâneo dentro do Neon | Não protege queda do Neon como provedor | Complemento interno, não o failover de provedor |

### 5.3 Como trocar o banco que a API usa

| ID | Opção | Como funciona | Prós | Contras | Papel recomendado |
|---|---|---|---|---|---|
| C1 | Troca manual da connection string | Operador edita o App Setting e reinicia | Zero código | Sem gate, sem journal, fácil apontar para banco defasado | Só emergência, com o mesmo checklist |
| C2 | Ponteiro de conexão + processo de corte | O processo valida atraso, congela escrita, acerta sequences, devolve o novo endpoint; o host aplica o segredo | Repetível, auditável, o mesmo fluxo serve WebJob, serviço e desktop | Precisa de modo manutenção ou parada curta da API | **Recomendado** |
| C3 | A API escolhe o banco sozinha no request | Health check troca o primário em runtime | Failover rápido | Dois processos podem promover juntos; pool, migrations e cache ficam inconsistentes | Fora do primeiro corte |
| C4 | DNS do banco | CNAME aponta ao primário | A API não muda config | TTL, cache de DNS e pool Npgsql seguram a conexão antiga | Pode ajudar depois; não é o mecanismo de corte |

### 5.4 Quem executa o processo

| ID | Host | Quando usar | O que o host faz | O que o host não faz |
|---|---|---|---|---|
| H1 | CLI (`dotnet` console) | Ensaio, corte, restore pontual | Lê config, chama o orquestrador, imprime o journal | Regra de backup ou SQL de negócio |
| H2 | WebJob / Container Apps Job agendado | Backup periódico e vigia de atraso da réplica | Agenda e identidade | Não promove failover sozinho no primeiro corte |
| H3 | Windows Service | Máquina sempre ligada, vigia contínua | Mesmo agendamento, com recuperação do serviço | Não embute a API |
| H4 | Aplicativo desktop | Operador vê fases, confirma corte e rollback | UI fina sobre o mesmo runner | Não duplica o pipeline |
| H5 | Dentro da API | Parece conveniente | A API já tem resiliência de startup | Concorre com request, recycle e escala; um deploy da API passaria a carregar dump e restore |

Recomendação de host: **H1 no primeiro corte**, H2 para backup agendado, H4 quando o operador quiser confirmar o failover na tela. H5 fica de fora.

---

## 6. Decisão recomendada

Combinar o que cada opção faz bem, sem misturar responsabilidades:

1. **Backup portátil (A2 + A3)** antes de qualquer corte, e em rotina. O painel do provedor (A1) continua como rede interna, não como plano de migração.
2. **Secundário quente por replicação lógica (B2)** do schema `kink_consent`, somente leitura, conexão direta.
3. **Migração com pouco tempo fora:** dump inicial ou cópia inicial da subscription, catch-up contínuo, janela curta com escrita congelada, conferência, troca do ponteiro, origem preservada só leitura durante a janela de rollback.
4. **Failover explícito (C2):** o processo promove o secundário só depois de atraso aceitável, origem marcada só leitura e sequences acertadas. A API não decide isso sozinha.
5. **Depois do Neon primário:** PITR/branch do Neon (A1 / B5) para erro humano dentro do Neon; o secundário em **outro** PostgreSQL (outro projeto Neon em outra região, ou outro provedor) cobre queda do provedor.
6. **Biblioteca sem host.** CLI, WebJob, Windows Service e desktop são adaptadores.

Fluxo alvo da migração Supabase → Neon:

```mermaid
flowchart TD
    Start["Operador inicia o corte"] --> Pre["Pré-checagem: conexão direta, schema, migrations, papel"]
    Pre --> Backup["Backup cifrado da origem + manifesto"]
    Backup --> Target["Destino Neon: migrations EF no schema kink_consent"]
    Target --> Replica["Publicação na origem e assinatura no Neon"]
    Replica --> Lag["Esperar atraso abaixo do limite"]
    Lag --> Freeze["Congelar escrita: manutenção ou API parada"]
    Freeze --> Final["Catch-up final, sequences, contagens e hashes"]
    Final --> Gate{"Conferência passou?"}
    Gate -->|"Não"| RollbackEarly["Rollback: origem continua primária; destino descartável"]
    Gate -->|"Sim"| Switch["Host aponta DefaultConnection para o Neon direto ou pooled, conforme o uso"]
    Switch --> Smoke["Smoke: /ready, login, sync, share"]
    Smoke --> Window["Janela de rollback: origem preservada, só leitura"]
    Window --> Close["Encerrar janela: dropar assinatura antiga só com confirmação"]
```

Failover depois que o secundário já replica o primário:

```mermaid
flowchart TD
    Incident["Primário indisponível ou corte planejado"] --> Check["Medir atraso e último LSN aplicado"]
    Check --> ReadOnly["Se a origem ainda responde: só leitura"]
    ReadOnly --> Promote["Parar assinatura, acertar sequences, liberar escrita no secundário"]
    Promote --> Point["Trocar o ponteiro da API"]
    Point --> Verify["Smoke e journal"]
    Verify --> Reverse["Opcional: replicação reversa para a origem antiga, para rollback"]
```

---

## 7. Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-01 | Operador dispara backup do schema `kink_consent` e recebe artefato + manifesto. |
| RF-02 | Restore aplica o artefato só no banco indicado como destino, nunca na origem por engano. |
| RF-03 | O processo prepara o destino com as migrations EF antes de copiar dados, ou restaura schema e dados juntos pelo dump — um caminho por operação, declarado no journal. |
| RF-04 | Réplica lógica mantém o secundário atualizado enquanto o primário recebe escrita. |
| RF-05 | O processo informa atraso da réplica (LSN / bytes pendentes) antes de qualquer promoção. |
| RF-06 | Corte congela escrita, faz o catch-up final, confere contagens e hashes por tabela, acerta sequences e só então libera a troca do ponteiro. |
| RF-07 | Failover promove o secundário para escrita e devolve o endpoint novo. A troca do segredo da API é passo do host, registrado no journal. |
| RF-08 | Rollback antes da troca: origem intacta, destino pode ser limpo. |
| RF-09 | Rollback depois da troca e **antes** de escrita nova no destino: reapontar para a origem, que ficou só leitura e íntegra. |
| RF-10 | Rollback depois de escrita nova no destino exige caminho explícito: replicação reversa ou restore do backup pós-corte. O processo não escolhe isso sozinho. |
| RF-11 | Operação interrompida retoma da última fase concluída. Repetir uma fase já concluída não duplica publicação, slot nem restore. |
| RF-12 | Duas execuções simultâneas da mesma operação são recusadas por lock. |
| RF-13 | O mesmo motor roda em CLI, WebJob, Windows Service e desktop. |
| RF-14 | Segredos, connection strings e conteúdo de linha não aparecem em log nem no manifesto em claro. |
| RF-15 | O processo não altera o contrato `api/v1`. Login, sync e share seguem iguais depois do corte. |

---

## 8. Requisitos técnicos

| ID | Requisito |
|---|---|
| RT-01 | Motor em biblioteca .NET, sem dependência de ASP.NET no núcleo do pipeline. O projeto `KinkConsentManager.Core` já referencia `Microsoft.AspNetCore.App`; a extração para o SDK deve nascer sem essa dependência. |
| RT-02 | Contratos estáveis: endpoint, catálogo de tabelas, backup, restore, replicação, verificação, journal, lock, rollback. |
| RT-03 | O produto só implementa o catálogo (`kink_consent`, ordem das tabelas, consultas de conferência). O motor não conhece `UserKink`. |
| RT-04 | Dump, restore, migration e replicação usam **conexão direta**. No Neon, hostname sem `-pooler`. No Supabase, porta direta / session, não o pooler de transação (`6543`). |
| RT-05 | A API em produção pode continuar na conexão pooled do Neon para o tráfego normal. O processo de ciclo de vida não. |
| RT-06 | `pg_dump` / `pg_restore` entram por adaptador de processo externo. Se a ferramenta não existir no host, a operação falha cedo, com mensagem clara, antes de mexer no destino. |
| RT-07 | Publicação lista as tabelas do catálogo. Não usa `FOR ALL TABLES`, para não puxar objeto fora do schema de produto. |
| RT-08 | Destino da réplica fica `default_transaction_read_only = on` até a promoção. |
| RT-09 | Lock: advisory lock no primário quando ele responde; lock de arquivo no journal quando a operação é local. Chave distinta da chave do assistente de migração de dados. |
| RT-10 | Journal persistido: fase, instante UTC, endpoint de origem e destino **sem senha**, contagens, hash do artefato, decisão de rollback. |
| RT-11 | Artefato de backup cifrado. Chave por variável de ambiente / cofre. Retenção configurável e alinhada à política de dados pessoais. |
| RT-12 | Logs com a mesma redação de dados sensíveis já usada na API. |
| RT-13 | Testes NUnit do pipeline com dublês: falha no meio, retomada, recusa de lock, rollback por fase. Smoke real contra PostgreSQL fica explícito, como os smokes atuais do Supabase. |
| RT-14 | Configuração por seção própria (`DatabaseLifecycle`), sem reutilizar `ConnectionStrings:DefaultConnection` como destino. Origem, destino e ponteiro ativo são nomes separados. |
| RT-15 | Nenhuma connection string real em Markdown, JSON versionado ou Compose. |

### 8.1 Conexões

| Uso | Supabase hoje | Neon depois |
|---|---|---|
| Tráfego da API | Pooler em session mode (`5432`) já documentado, ou direta | Hostname com `-pooler` |
| Migration EF, dump, restore, advisory lock de sessão, replicação | Direta / session | Hostname **sem** `-pooler` |
| Health e request normal | A connection string atual da API | A pooled, depois do corte |

O normalizador atual já converte URI do Neon (`postgresql://...neon.tech/...?sslmode=require`) para o formato Npgsql. Isso cobre a API. O processo de ciclo de vida deve recusar hostname com `-pooler` nas operações de sessão longa.

### 8.2 O que a replicação lógica não resolve sozinha

| Item | Tratamento no processo |
|---|---|
| Sequences de `Id` | Depois do catch-up e antes de abrir escrita: `setval` para `max(id)` |
| Tabela de histórico de migrations | Incluir na publicação **ou** aplicar migrations no destino antes da cópia e conferir a lista. O plano escolhe um caminho e o verifica. |
| DDL novo | Schema congelado durante o catch-up. Migration nova só depois do corte, nos dois lados se a réplica ainda existir. |
| Extensões e roles | Criadas no destino pelo provisionamento, não pela replicação |
| Slot parado | Alerta de atraso; no Neon, slot inativo demais é removido e a réplica precisa ser refeita |
| Branch / PITR no Neon | Recriar slot e assinatura depois do restore |

---

## 9. Arquitetura proposta

O motor é um pipeline de passos. Cada passo sabe executar, conferir se já terminou e compensar. O host só chama o runner.

```text
Host (CLI, WebJob, Windows Service, Worker, Desktop)
        │
        ▼
IDatabaseLifecycleRunner          ← única porta de entrada
        │
        ▼
DatabaseLifecycleOrchestrator     ← fases, journal, lock, rollback
        │
        ├── IDatabaseEndpoint      origem / destino, sempre sem logar senha
        ├── ISchemaCatalog         tabelas, ordem, schema, migrations
        ├── IBackupStore           gravar e ler artefato cifrado
        ├── ILogicalDump           pg_dump / pg_restore
        ├── IReplicationChannel    publication, subscription, lag, promote
        ├── IVerificationGate      contagem, hash, sequences, migrations
        ├── ICutoverPointer        devolver o endpoint; o host aplica o segredo
        └── IOperationJournal      fases e retomada
```

Padrões, cada um com um motivo:

| Padrão | Onde | Motivo |
|---|---|---|
| Strategy | Dump, replicação, backup do provedor | Trocar ferramenta sem mudar o orquestrador |
| Template Method | Passo do pipeline | Todo passo tem pré-condição, execução, verificação e compensação |
| Command | Backup, restore, replicate, cutover, failover, rollback | Host dispara uma intenção, não uma sequência solta de SQL |
| Adapter | Hosts e chamada a `pg_dump` | CLI, serviço e desktop não conhecem o pipeline por dentro |
| Factory | Escolha do provedor pela config | Novo provedor = novo adaptador |
| Options | `DatabaseLifecycle` | Limites de atraso, retenção, caminhos, nomes de endpoint |
| Result | Retorno de cada passo | Falha recuperável vira estado do journal, não exceção de controle |

Fases fixas do journal:

`Planned → Prechecked → BackupReady → TargetPrepared → CatchingUp → Frozen → Verified → PointerSwitched → SmokePassed → Completed`

Falha em qualquer fase anterior a `Frozen` aborta e deixa a origem como estava. Falha entre `Frozen` e `PointerSwitched` desfaz o congelamento e não troca o ponteiro. Falha depois de `PointerSwitched` **não** volta sozinha: o journal aponta o rollback da seção 7.

Clean no fim, e só com a fase correspondente concluída:

- remover publicação e assinatura temporárias da migração, se a réplica permanente não for essa;
- apagar arquivo temporário de dump;
- nunca apagar a origem na mesma execução do corte.

### 9.1 Onde o código nasce e para onde vai

Primeiro corte, dentro deste repositório, para validar o desenho com o catálogo real:

```text
backend/Core/KinkConsentManager.Core/
  Domain/DatabaseLifecycle/          contratos e catálogo do produto
  Infrastructure/DatabaseLifecycle/  PostgreSQL, pg_dump, journal em arquivo
  Service/DatabaseLifecycle/         orquestrador e comandos
backend/Tools/KinkConsentManager.DatabaseLifecycle.Cli/   host mínimo
```

Extração posterior para o SDK, quando o motor estiver estável:

```text
SmartCoreHub.Core.SDK
  DatabaseLifecycle/                 motor, contratos, pipeline, journal, lock
produto
  ISchemaCatalog + nomes de endpoint + smoke do produto
hosts
  CLI, WebJob, Windows Service, desktop — fora do SDK
```

O SDK recebe o motor genérico. O catálogo `kink_consent` e os smokes de login/sync/share ficam no produto.

### 9.2 Configuração (nomes, sem valores reais)

```text
DatabaseLifecycle:Enabled
DatabaseLifecycle:Source:ConnectionString          # direta
DatabaseLifecycle:Target:ConnectionString          # direta
DatabaseLifecycle:ActivePointer                    # Source | Target
DatabaseLifecycle:Backup:Directory
DatabaseLifecycle:Backup:EncryptionKey             # ambiente
DatabaseLifecycle:Backup:RetentionDays
DatabaseLifecycle:Replication:PublicationName
DatabaseLifecycle:Replication:SubscriptionName
DatabaseLifecycle:Replication:MaxLagBytes
DatabaseLifecycle:Cutover:RequireExplicitConfirm
DatabaseLifecycle:Journal:Path
```

`ConnectionStrings:DefaultConnection` continua sendo só o banco que a API usa agora. O corte atualiza esse valor no host, a partir do ponteiro.

---

## 10. Rollback

| Momento da falha | Estado dos bancos | Ação |
|---|---|---|
| Antes do backup terminar | Origem intacta, destino intocado ou só com schema | Abortar. Apagar artefato parcial. |
| Backup pronto, destino ainda não recebeu escrita de produto | Origem primária | Abortar. Destino pode ser recriado do zero. |
| Réplica em catch-up, escrita ainda liberada na origem | Origem primária, destino atrás ou alinhado | Parar assinatura. Origem segue. |
| Escrita congelada, conferência falhou | Origem íntegra, destino não promovido | Descongelar origem. Não trocar ponteiro. |
| Ponteiro trocado, smoke falhou, destino ainda sem escrita nova | Destino promovido, origem só leitura e alinhada | Reapontar a API para a origem, liberar escrita na origem, recongelar o destino. |
| Destino já recebeu escrita nova | Os dois divergem | Parar. Operador escolhe replicação reversa ou restore. O processo mostra a divergência e não executa rollback cego. |
| Restore de branch/PITR no Neon | Slots apagados | Recriar publicação, slot e assinatura antes de considerar a réplica saudável. |

A origem só pode ser desligada ou apagada em uma operação **separada**, depois da janela de rollback e com confirmação explícita.

---

## 11. Riscos

| ID | Risco | Mitigação |
|---|---|---|
| R-01 | Dump ou replicação pelo pooler falha de forma obscura | Recusar hostname pooled / porta de pooler de transação antes de começar |
| R-02 | Habilitar replicação lógica reinicia o compute e derruba conexões | Janela avisada; a API já tem retry e modo degradado |
| R-03 | Slot segura WAL e enche o disco, ou o Neon remove slot parado | Alerta de atraso e de slot inativo; réplica refeita se o slot sumir |
| R-04 | Sequence atrasada gera colisão de `Id` depois do corte | `setval` obrigatório no gate de verificação |
| R-05 | Dois primários com escrita | Destino só leitura até a promoção; confirmação explícita; lock |
| R-06 | Rollback depois de escrita nova no destino | Janela curta sem liberar escrita, ou replicação reversa já montada |
| R-07 | Arquivo de backup vaza dado pessoal | Cifra, retenção, pasta fora do Git, log sem conteúdo de linha |
| R-08 | Subscriber Neon impede scale-to-zero e sobe o custo | Decidir se o secundário fica sempre quente ou se o catch-up é periódico |
| R-09 | IP Allow do Neon bloqueia o subscriber | Liberar os IPs de saída do host que roda a assinatura; no Neon publisher, o subscriber usa conexão direta |
| R-10 | Processo rodando dentro da API compete com request e recycle | Host separado desde o primeiro corte |
| R-11 | `pg_dump` ausente na máquina do WebJob ou do desktop | Pré-checagem falha antes de qualquer escrita no destino |
| R-12 | Migrations diferentes entre origem e destino | Gate compara a lista de `__EFMigrationsHistory` antes de replicar |

---

## 12. Decisões para confirmar antes de implementar

| ID | Decisão proposta | Alternativa | Status |
|---|---|---|---|
| D-01 | Backup portátil cifrado é obrigatório em todo corte | Confiar só no painel do provedor | Proposta |
| D-02 | Secundário quente por replicação lógica | Secundário frio por restore | Proposta |
| D-03 | Dual-write na API fica fora | Implementar dual-write | Proposta: recusar dual-write |
| D-04 | Failover do primeiro corte é explícito, com confirmação | A API promove sozinha | Proposta |
| D-05 | Motor nasce no Core e extrai para o SDK depois de estável | Extrair para o SDK antes de qualquer uso real | Proposta |
| D-06 | Primeiro host é a CLI; WebJob, serviço e desktop vêm depois, no mesmo runner | Começar pelo desktop | Proposta |
| D-07 | Migração Supabase → Neon usa réplica lógica + janela curta congelada | Só dump/restore com a API parada o tempo todo | Proposta |
| D-08 | Depois do corte, o secundário permanente fica em outro PostgreSQL, não só num branch do mesmo projeto Neon | Branch Neon como único secundário | Proposta |
| D-09 | Destino da cópia recebe migrations EF antes da réplica; a publicação inclui as tabelas de produto. O histórico de migrations é conferido, e a escolha de publicá-lo ou reaplicá-lo fica registrada no plano | Publicar o banco inteiro | Proposta |
| D-10 | Janela de rollback preserva a origem só leitura; apagar a origem é operação separada | Apagar a origem no mesmo corte | Proposta |
| D-11 | RPO alvo da réplica: atraso máximo configurável, padrão a confirmar (sugestão inicial: poucos segundos em regime, limite duro antes do corte) | RPO de horas, só com dump | Proposta, valor a confirmar |
| D-12 | Secundário sempre ligado, aceitando o custo de compute Neon, ou catch-up em janelas | Definir depois de medir o primeiro mês | Aberta |

---

## 13. Critérios de aceite do levantamento

- As alternativas de backup, réplica, corte e host estão comparadas, com uma recomendação.
- O caminho Supabase → Neon está descrito com conexão direta, schema `kink_consent` e rollback por fase.
- O motor fica separado do host e preparado para o SDK.
- Nenhuma implementação de código foi feita neste pacote.
- As decisões da seção 12 ficam visíveis para confirmação antes do plano virar código.
