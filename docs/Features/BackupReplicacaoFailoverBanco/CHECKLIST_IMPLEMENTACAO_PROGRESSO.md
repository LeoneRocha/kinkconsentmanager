# Checklist de Implementação e Progresso — Backup, replicação e failover do banco

**Atualizado em:** 13/12/2026  
**Legenda:** ⬜ Pendente · 🟨 Parcial · ✅ Concluído · 🔍 Revisar · ⏭️ Fora deste pacote

**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./PLANO_IMPLEMENTACAO.md)

## Visão geral

| Onda | Tema | Status |
|---|---|---|
| W0 | Decisões do levantamento | ⬜ aguardando confirmação |
| W1 | Contratos, journal, lock, catálogo | ⬜ |
| W2 | Backup e restore cifrados | ⬜ |
| W3 | Réplica lógica e vigia de atraso | ⬜ |
| W4 | Corte, failover, rollback, CLI | ⬜ |
| W5 | Ensaio Supabase → Neon | ⬜ |
| W6 | Extração do motor para o SDK | ⏭️ depois do ensaio |
| W7 | WebJob, Windows Service, desktop | ⏭️ depois da CLI |
| W8 | Documentação e variáveis | 🟨 levantamento e plano escritos; docs de produto na conclusão |

## Decisões

| ID | Decisão | Status | Obs. |
|---|---|---|---|
| D-01 | Backup portátil cifrado em todo corte | ⬜ | Proposta no levantamento |
| D-02 | Secundário quente por replicação lógica | ⬜ | Proposta |
| D-03 | Sem dual-write na API | ⬜ | Proposta: recusar |
| D-04 | Failover explícito, com confirmação | ⬜ | Proposta |
| D-05 | Motor no Core primeiro; SDK depois do ensaio | ⬜ | Proposta |
| D-06 | CLI como primeiro host | ⬜ | Proposta |
| D-07 | Migração com réplica e janela curta congelada | ⬜ | Proposta |
| D-08 | Secundário permanente fora do único branch Neon | ⬜ | Proposta |
| D-09 | Migrations no destino antes da réplica; histórico conferido | ⬜ | Proposta |
| D-10 | Origem preservada só leitura na janela de rollback | ⬜ | Proposta |
| D-11 | Limite de atraso da réplica | ⬜ | Valor ainda aberto |
| D-12 | Secundário sempre ligado ou catch-up em janelas | ⬜ | Aberta; depende de custo |

## Itens

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| DOC-01 | [x] | Pasta `docs/Features/BackupReplicacaoFailoverBanco` | ✅ | 13/12/2026 |
| DOC-02 | [x] | Levantamento com alternativas, recomendação, rollback e decisões | ✅ | Sem código |
| DOC-03 | [x] | Plano de implementação por ondas | ✅ | |
| DOC-04 | [x] | Este checklist | ✅ | |
| DOC-05 | [ ] | Atualizar ARCHITECTURE, README, README-TECNICO, CHANGELOG, diretrizes e guia de variáveis | ⬜ | Na conclusão da implementação |
| W0-01 | [ ] | Confirmar D-01 a D-12 | ⬜ | Bloqueia código |
| W1-01 | [ ] | Contratos do runner, catálogo, journal, lock e opções | ⬜ | |
| W1-02 | [ ] | `KinkConsentSchemaCatalog` com as 7 tabelas e o histórico | ⬜ | Ordem de FK |
| W1-03 | [ ] | Testes de retomada, journal inválido e lock ocupado | ⬜ | |
| W2-01 | [ ] | Pré-checagem: conexão direta, `pg_dump`, schema, migrations | ⬜ | Recusar `-pooler` e pooler de transação |
| W2-02 | [ ] | Backup `pg_dump` do schema, hash, cifra e manifesto | ⬜ | Apagar dump em claro depois da cifra |
| W2-03 | [ ] | Restore só no destino explícito, com conferência do manifesto | ⬜ | |
| W2-04 | [ ] | Testes de hash divergente e de destino igual à origem | ⬜ | |
| W3-01 | [ ] | Migrations EF no destino pela conexão direta | ⬜ | |
| W3-02 | [ ] | Gate de migrations iguais entre origem e destino | ⬜ | |
| W3-03 | [ ] | Publicação só das tabelas do catálogo; assinatura no destino | ⬜ | Não alterar `wal_level` sozinho |
| W3-04 | [ ] | Destino só leitura até a promoção | ⬜ | |
| W3-05 | [ ] | Vigia de atraso e de slot | ⬜ | Neon: slot inativo ou apagado por restore |
| W3-06 | [ ] | Testes do canal de replicação com dublê | ⬜ | |
| W4-01 | [ ] | Comando de corte: backup fresco, freeze, verificação, sequences, ponteiro | ⬜ | |
| W4-02 | [ ] | Failover com confirmação explícita | ⬜ | |
| W4-03 | [ ] | Rollback por fase, inclusive recusa depois de escrita nova no destino | ⬜ | |
| W4-04 | [ ] | CLI com `backup`, `replica`, `watch`, `cutover`, `failover`, `rollback` | ⬜ | Saída sem senha |
| W4-05 | [ ] | Redação: journal e log sem connection string completa | ⬜ | |
| W4-06 | [ ] | Clean: temporário apagado; origem não é dropada | ⬜ | |
| W5-01 | [ ] | Ensaio de backup e restore Supabase → Neon de teste | ⬜ | |
| W5-02 | [ ] | Ensaio de réplica, corte e smoke `/ready`, login, sync e share | ⬜ | |
| W5-03 | [ ] | Ensaio de rollback para a origem ainda só leitura | ⬜ | |
| W5-04 | [ ] | API no Neon com hostname pooled; CLI e migration na direta | ⬜ | |
| W5-05 | [ ] | Corte de produção | ⬜ | Só depois do ensaio verde e da janela combinada |
| W6-01 | [ ] | Mover motor, contratos e testes para `SmartCoreHub.Core.SDK` | ⏭️ | Catálogo e smoke ficam no produto |
| W7-01 | [ ] | Job agendado de backup e vigia | ⏭️ | Sem promoção automática |
| W7-02 | [ ] | Windows Service com o mesmo runner | ⏭️ | |
| W7-03 | [ ] | Desktop fino sobre o mesmo runner | ⏭️ | |
| W8-01 | [ ] | Guia de variáveis: pooled na API, direta no ciclo de vida | ⬜ | |
| W8-02 | [ ] | CHANGELOG e arquitetura atualizados depois do ensaio | ⬜ | |

## Verificação desta entrega documental

| Checagem | Status |
|---|---|
| Três documentos pedidos estão na pasta nova | ✅ |
| Alternativas de backup, réplica, corte e host comparadas | ✅ |
| Caminho Supabase → Neon descrito com rollback | ✅ |
| Motor desacoplado do host e preparado para o SDK | ✅ |
| Código da feature ainda não iniciado | ✅ |
| `dotnet test` | ⏭️ sem mudança de código |
