# Plano de Implementação — Backup, replicação e failover do banco

**Projeto:** KinkConsentManager  
**Data:** 13/12/2026  
**Status:** planejado. Implementação só depois das decisões do levantamento.  
**Levantamento:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Progresso:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

Este plano segue a recomendação da seção 6 do levantamento: backup portátil cifrado, secundário por replicação lógica, corte com ponteiro e rollback por fase, motor sem host, CLI primeiro.

---

## 1. Princípios de código

- Um pipeline, vários hosts. A CLI, o WebJob, o Windows Service e o desktop chamam `IDatabaseLifecycleRunner`.
- O orquestrador não monta SQL de produto. O catálogo diz schema, tabelas e ordem.
- Cada passo é idempotente: se o journal já marcou a fase, o passo só confere e segue.
- Falha recuperável volta `OperationResult`, grava o journal e dispara a compensação da fase. Exceção fica para bug ou pré-condição impossível.
- Conexão direta em dump, restore, migration, lock de sessão e replicação. Hostname Neon com `-pooler` é recusado nessas operações.
- Log sem senha, sem connection string completa e sem conteúdo de linha.
- Clean code: uma classe por passo, nomes de fase iguais aos do journal, sem `BeginTransaction` manual fora do executor já usado no Core.
- A API de produto não referencia o host. No máximo, um modo manutenção fino, se a decisão D-07 for confirmada com janela congelada em vez de parada total.

---

## 2. Contratos

Nomes em inglês, como o restante do backend.

| Contrato | Responsabilidade |
|---|---|
| `IDatabaseLifecycleRunner` | Executa um comando e devolve o journal final |
| `IDatabaseEndpoint` | Abre conexão direta, informa host/porta/database sem expor senha no texto de log |
| `ISchemaCatalog` | Schema, tabelas em ordem de FK, lista de migrations esperada |
| `ILifecycleStep` | `CanSkip`, `Execute`, `Verify`, `Compensate` |
| `ILogicalDump` | `pg_dump` e `pg_restore` do schema |
| `IBackupStore` | Gravar, ler, cifrar, conferir hash, aplicar retenção |
| `IReplicationChannel` | Criar publicação e assinatura, medir atraso, promover, remover |
| `IVerificationGate` | Contagem por tabela, hash amostral ou completo, sequences, histórico de migrations |
| `IOperationJournal` | Persistir fase, retomar, recusar execução duplicada |
| `ILifecycleLock` | Um corte por vez |
| `ICutoverPointer` | Informar o endpoint promovido. Não grava segredo de nuvem |
| `ISchemaCatalog` do produto | `KinkConsentSchemaCatalog`: `kink_consent` e as 7 tabelas + histórico |

Comandos:

| Comando | Efeito |
|---|---|
| `BackupDatabase` | Dump + cifra + manifesto |
| `RestoreDatabase` | Restore no destino indicado |
| `PrepareReplica` | Schema no destino + publicação + assinatura + destino só leitura |
| `WatchReplica` | Lê atraso e slot; não promove |
| `CutoverDatabase` | Congela, catch-up final, verifica, libera o ponteiro |
| `FailoverDatabase` | Promove o secundário quando o primário não é o caminho de escrita |
| `RollbackCutover` | Executa só o rollback permitido pela fase atual |

---

## 3. Estrutura de pastas no primeiro corte

```text
backend/Core/KinkConsentManager.Core/
  Domain/
    DatabaseLifecycle/
      IDatabaseLifecycleRunner.cs
      ISchemaCatalog.cs
      DatabaseLifecycleOptions.cs
      LifecyclePhase.cs
      OperationResult.cs
  Infrastructure/
    DatabaseLifecycle/
      PostgreSqlEndpoint.cs
      PgDumpLogicalDump.cs
      PostgreSqlReplicationChannel.cs
      FileOperationJournal.cs
      AesGcmBackupStore.cs
      PostgreSqlLifecycleLock.cs
  Service/
    DatabaseLifecycle/
      DatabaseLifecycleOrchestrator.cs
      Steps/
        PrecheckStep.cs
        BackupStep.cs
        PrepareTargetStep.cs
        CatchUpStep.cs
        FreezeWritesStep.cs
        VerifyStep.cs
        SequenceAlignStep.cs
        SwitchPointerStep.cs
        SmokeStep.cs
      Commands/
        BackupDatabaseCommand.cs
        CutoverDatabaseCommand.cs
        FailoverDatabaseCommand.cs
        RollbackCutoverCommand.cs
backend/Core/KinkConsentManager.Core.Tests/
  DatabaseLifecycle/
backend/Tools/
  KinkConsentManager.DatabaseLifecycle.Cli/
```

O catálogo do produto fica em `Domain/DatabaseLifecycle/KinkConsentSchemaCatalog.cs`.

A extração para `SmartCoreHub.Core.SDK` é a onda W6, depois dos testes e de um ensaio real. Até lá o motor mora no Core para não publicar contrato instável no NuGet.

---

## 4. Ondas

| Onda | Entrega | Depende de |
|---|---|---|
| W0 | Decisões D-01 a D-12 confirmadas ou ajustadas | Levantamento |
| W1 | Contratos, opções, journal, lock, catálogo, testes de fase | W0 |
| W2 | Backup e restore cifrados, pré-checagem de conexão direta e de `pg_dump` | W1 |
| W3 | Réplica lógica, atraso, destino só leitura, sequences | W2 |
| W4 | Corte, failover explícito, rollback por fase, CLI | W3 |
| W5 | Ensaio Supabase → Neon em ambiente de teste, smoke da API | W4 |
| W6 | Extrair motor para o SDK; Core fica com o catálogo | W5 |
| W7 | Hosts extras: WebJob ou job agendado, Windows Service, desktop | W4; podem andar depois de W6 |
| W8 | Documentação operacional, variáveis, CHANGELOG | W5 |

W7 não bloqueia o corte. O corte precisa da CLI.

---

## 5. Detalhe das ondas

### W1 — Esqueleto à prova de retomada

- `DatabaseLifecycleOptions` com validação: origem e destino distintos, caminhos, limite de atraso, confirmação explícita.
- Journal em arquivo JSON, um arquivo por execução, escrita atômica (arquivo temporário + rename).
- Lock com chave própria, diferente da chave do assistente de migração de dados.
- Testes: retomada, journal corrompido recusa seguir, lock ocupado recusa a segunda execução.

### W2 — Backup e restore

Pré-checagem, nesta ordem:

1. Origem responde.
2. Conexão não é pooler de transação nem hostname `-pooler`.
3. `pg_dump` e `pg_restore` existem e respondem `--version`.
4. Schema `kink_consent` existe.
5. Lista de migrations da origem está legível.

Backup:

1. `pg_dump` formato custom, `--schema=kink_consent`, conexão direta.
2. SHA-256 do arquivo em claro, antes da cifra, guardado no manifesto. O arquivo em claro é apagado depois da cifra.
3. Manifesto: instante UTC, versão do `pg_dump`, migrations, contagem por tabela, hash. Sem linhas e sem senha.
4. Cifra AES-GCM com chave de ambiente.

Restore:

1. Exige destino explícito e diferente da origem.
2. Recusa restore se o destino já tiver dados de produto, salvo flag `AllowOverwrite` confirmada.
3. Depois do restore, o gate confere contagens contra o manifesto.

### W3 — Réplica

1. Destino recebe as migrations EF pela conexão direta, se ainda não estiverem aplicadas.
2. Histórico de migrations da origem e do destino precisa coincidir. Divergência aborta.
3. Na origem: papel com `REPLICATION`, `wal_level = logical`. Se ainda não estiver lógico, o processo para e pede a habilitação no painel — não altera `wal_level` sozinho, porque no Neon isso reinicia o compute e não volta atrás.
4. `CREATE PUBLICATION` só com as tabelas do catálogo.
5. No destino: `CREATE SUBSCRIPTION` com conexão direta da origem.
6. Destino em só leitura.
7. `WatchReplica` grava atraso. Acima do limite, o corte não começa.
8. Sequences só são acertadas na promoção, não durante a réplica de leitura.

Neon:

- Subscriber usa hostname sem `-pooler`.
- Se o Neon for publisher e houver IP Allow, o IP do subscriber entra na lista.
- Slot inativo ou removido vira falha de `WatchReplica`, com instrução de refazer a assinatura.
- Restore de branch invalida slots: o passo de pré-checagem detecta assinatura sem slot e recusa promover.

### W4 — Corte, failover e rollback

Corte (`CutoverDatabase`):

1. Pré-checagem e backup fresco, mesmo que já exista backup do dia.
2. Atraso abaixo do limite.
3. Congelar escrita. Caminho preferido: API em manutenção, `/ready` fora de rotação, escrita recusada. Caminho alternativo, se manutenção ainda não existir: operador para a API e a CLI exige essa confirmação.
4. Esperar atraso zero ou abaixo do limite de corte.
5. Verificar contagens, hashes e migrations.
6. Parar a assinatura, acertar sequences, tirar o destino do modo só leitura.
7. Devolver o endpoint do destino. A CLI imprime o host e o database, nunca a senha. O operador ou o host grava `ConnectionStrings:DefaultConnection`.
8. Smoke: `/ready`, login, leitura do checklist, share público de um token de teste.
9. Origem permanece só leitura até o fim da janela de rollback.

Failover (`FailoverDatabase`):

1. Medir se a origem ainda aceita conexão.
2. Se aceitar, colocar a origem em só leitura antes de promover.
3. Se não aceitar, promover com o último LSN aplicado e registrar no journal que pode haver perda até esse ponto.
4. Mesmo gate de sequences e smoke.
5. Confirmação explícita obrigatória (`RequireExplicitConfirm`).

Rollback (`RollbackCutover`):

- Até `Frozen` inclusive, antes de `PointerSwitched`: compensar na ordem inversa e liberar a origem.
- Depois de `PointerSwitched` e antes de escrita nova no destino: reapontar para a origem.
- Depois de escrita nova: o comando recusa e lista as duas saídas (replicação reversa ou restore). Não executa nenhuma sem um segundo comando explícito.

Clean:

- Arquivo temporário de dump apagado ao fim do backup, com sucesso ou falha depois da cifra.
- Publicação e assinatura da migração só são removidas por comando separado, depois da janela.
- A origem não é dropada por nenhum comando deste plano.

### W5 — Ensaio

Ambiente de ensaio, não produção:

1. Backup do Supabase de teste.
2. Projeto Neon de teste, conexão direta nas migrations.
3. Réplica, corte, smoke da API apontando para o Neon.
4. Rollback para o Supabase ainda só leitura.
5. Novo corte e, só então, liberar escrita no Neon.
6. Conferir que URI `postgresql://` do Neon passa pelo normalizador já existente da API.
7. Conferir que a API com hostname `-pooler` atende request, e que a CLI recusa esse hostname.

Produção só depois desse ensaio verde e da janela combinada.

### W6 — SDK

Levar para `SmartCoreHub.Core.SDK`:

- contratos, pipeline, journal, lock, dump, replicação, backup store, opções.

Deixar no produto:

- `KinkConsentSchemaCatalog`
- smoke de login, sync e share
- nomes de configuração do host

O SDK não referencia `KinkConsentManager`. Testes do motor passam a viver no repositório do SDK; o produto mantém testes do catálogo e um teste de integração do runner.

### W7 — Outros hosts

Cada host é um projeto fino:

| Host | Entrada | Saída |
|---|---|---|
| CLI | argumentos `backup`, `replica`, `watch`, `cutover`, `failover`, `rollback` | código de saída + journal |
| WebJob / job agendado | `backup` e `watch` | log e alerta se o atraso passar do limite |
| Windows Service | mesmo agendamento, com parada limpa | igual ao job |
| Desktop | botões e confirmação das mesmas ações | journal na tela |

Nenhum host promove failover sem a confirmação da D-04.

### W8 — Documentos

Atualizar, na conclusão:

- `docs/ARCHITECTURE.md` — persistência com ponteiro, backup e réplica
- `docs/README.md` e `docs/README-TECNICO.md`
- `docs/CHANGELOG.md`
- `docs/PROJECT_GUIDELINES.md` — conexão direta nas operações de ciclo de vida; processo fora da API
- `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` — `DefaultConnection` no Neon, pooled para a API, direta para migration
- este checklist

---

## 6. Testes

| Camada | O que prova |
|---|---|
| Unitário | Cada passo: sucesso, falha, skip idempotente, compensação |
| Orquestrador | Ordem das fases, retomada, lock, rollback permitido e rollback recusado |
| Catálogo | As 7 tabelas e o histórico, na ordem de FK |
| Endpoint | URI Neon e Supabase normalizada; `-pooler` e porta de pooler recusados nas operações de sessão |
| Manifesto | Hash diverge → restore recusado |
| Redação | Journal e log não contêm senha nem connection string completa |
| Smoke explícito | PostgreSQL real, marcado como os smokes atuais, fora do `dotnet test` padrão |

Não usar banco de produção nos testes automáticos.

---

## 7. Ordem de implementação sugerida

1. W0 — confirmar decisões.
2. W1 e W2 — backup já entrega valor antes da réplica: há artefato para voltar.
3. W3 — secundário quente.
4. W4 — corte e rollback.
5. W5 — ensaio Supabase → Neon.
6. W8 parcial — guia de variáveis do corte.
7. W6 e W7 — SDK e outros hosts, sem misturar com o primeiro corte de produção.

---

## 8. Pronto quando

- A CLI faz backup, restore, réplica, corte, failover e rollback no ensaio.
- O rollback de cada fase do levantamento foi exercitado.
- A API sobe no Neon com a connection string pooled e as migrations continuam na direta.
- O checklist desta pasta está atualizado.
- A extração para o SDK pode começar sem mudar o contrato do runner.
