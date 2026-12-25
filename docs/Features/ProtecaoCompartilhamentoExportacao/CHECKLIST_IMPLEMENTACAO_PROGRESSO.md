# Checklist de Implementação e Progresso — Proteção no Compartilhamento do Checklist

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Versão:** 0.2 · **Criado em:** 18/12/2026 · **Revisado em:** 24/12/2026  
**Status geral:** ⬜ Implementação não iniciada (0 de 47 tarefas). Documentação revisada.  
**Próximo passo:** o PO responde às [decisões D1, D2, D4, D8 e D13](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#71-precisam-de-resposta-antes-de-começar).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada bloco, junto com o painel.

---

## 1. Ondas

```mermaid
flowchart LR
  DEC["Decisões do PO"] --> B0
  subgraph BE ["Backend"]
    B0["PCE-B0 Contratos"] --> B1["PCE-B1 Persistência"] --> B2["PCE-B2 Domínio e cache"] --> B3["PCE-B3 Testes"]
  end
  subgraph FE ["Frontend"]
    F0["PCE-F0 Modelos e textos"] --> F1["PCE-F1 Serviços"]
    F1 --> F2["PCE-F2 Opção do dono"] --> F4["PCE-F4 QA"]
    F1 --> F3["PCE-F3 Página compartilhada"] --> F4
  end
  B0 -.->|"contrato definido"| F0
  B3 --> INT["INT Integração e fechamento"]
  F4 --> INT
```

---

## 2. Painel

| Trilha | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| Documentação (PCE-W0) | 5 | 5 | ✅ |
| Decisões do PO | 1 | 0 | ⬜ |
| PCE-B0 Contratos | 5 | 0 | ⬜ |
| PCE-B1 Persistência | 3 | 0 | ⬜ |
| PCE-B2 Domínio e cache | 7 | 0 | ⬜ |
| PCE-B3 Testes backend | 4 | 0 | ⬜ |
| PCE-F0 Modelos e textos | 4 | 0 | ⬜ |
| PCE-F1 Serviços | 3 | 0 | ⬜ |
| PCE-F2 Opção do dono | 4 | 0 | ⬜ |
| PCE-F3 Página compartilhada | 6 | 0 | ⬜ |
| PCE-F4 QA frontend | 4 | 0 | ⬜ |
| INT Integração e fechamento | 6 | 0 | ⬜ |
| **Total sem a documentação** | **47** | **0** | **0%** |

---

## 3. Tarefas

### PCE-W0: documentação

- ✅ `PCE-01` Levantamento (18/12/2026)
- ✅ `PCE-02` Plano backend (18/12/2026)
- ✅ `PCE-03` Plano frontend (18/12/2026)
- ✅ `PCE-04` Checklist de progresso (18/12/2026)
- ✅ `PCE-47` Revisão dos quatro documentos contra o código (24/12/2026)

### Decisões

- ⬜ `PCE-48` Respostas do PO registradas no levantamento, seção 7, e planos ajustados se algum padrão mudar

### PCE-B0: contratos

- ⬜ `PCE-05` `UserKinkChecklistShare.AllowPartnerExport`, padrão `true`
- ⬜ `PCE-06` Campo opcional em `GenerateChecklistShareRequestDto`
- ⬜ `PCE-07` Campo em `ChecklistShareDto`, `SharedChecklistPublicDto` e `UserKinkChecklistDto`
- ⬜ `PCE-08` Duas chaves em `ChecklistMessageKeys`
- ⬜ `PCE-09` Textos nos 3 `.resx`

### PCE-B1: persistência

- ⬜ `PCE-10` Configuração EF com padrão e sentinela `true`, e teste do modelo (BE-T13)
- ⬜ `PCE-11` Migration `AddShareAllowPartnerExport`, com `Up` e `Down` conferidos
- ⬜ `PCE-12` Conferência no PostgreSQL: links existentes ficam `true` (BE-T11) e link criado bloqueado grava `false`

### PCE-B2: domínio e cache

- ⬜ `PCE-13` Criar link, inclusive com a linha reaproveitada no plano gratuito (BE-T14)
- ⬜ `PCE-14` Alternar em link ativo sem trocar o token; perfil e exportação juntos em uma gravação
- ⬜ `PCE-15` Regenerar mantém ou aplica o valor
- ⬜ `PCE-16` Leitura pública devolve o campo
- ⬜ `PCE-17` Cache copia o campo na ida e na volta, e é invalidado ao alternar
- ⬜ `PCE-18` `MapShareDto` e `MapToDto` devolvem o campo ao dono
- ⬜ `PCE-49` Mudar só a exportação não recaptura o perfil (BE-T15)

### PCE-B3: testes backend

- ⬜ `PCE-19` Serviço: BE-T01 a T06, T09, T10 e T14 a T16
- ⬜ `PCE-20` Cache: BE-T07 e T08
- ⬜ `PCE-21` Integração da API: criar, alternar e ler
- ⬜ `PCE-22` `dotnet build` e `dotnet test` da solução sem falhas; BE-T12

### PCE-F0: modelos e textos

- ⬜ `PCE-23` Campo nos modelos de `cloud-checklist.model.ts`
- ⬜ `PCE-24` Textos do dono em `pages/export`, 3 idiomas
- ⬜ `PCE-25` Textos da página em `pages/checklist/shared`, 3 idiomas
- ⬜ `PCE-50` Ajuda (`helpSecShareBody`), 3 idiomas

### PCE-F1: serviços

- ⬜ `PCE-26` `checklist-cloud-api.service.ts` envia o campo
- ⬜ `PCE-27` `checklist-cloud-autosave.service.ts` guarda o estado, com ausente igual a permitido (FE-T15)
- ⬜ `PCE-28` `checklist-autosave.service.ts` expõe o estado e repassa o campo

### PCE-F2: opção do dono

- ⬜ `PCE-29` Opção na criação do link
- ⬜ `PCE-30` Opção no link ativo, com efeito imediato e retorno ao valor salvo em caso de falha (FE-T14)
- ⬜ `PCE-31` `export-page` repassa o campo ao gerar, regenerar e alternar (FE-T16)
- ⬜ `PCE-32` Selo com o estado atual do link

### PCE-F3: página compartilhada

- ⬜ `PCE-33` `partnerExportBlocked`
- ⬜ `PCE-34` Etapa de exportação e cópia fora da tela não renderizadas
- ⬜ `PCE-35` Cinco métodos protegidos
- ⬜ `PCE-36` Aviso no `@media print` e interceptação do atalho
- ⬜ `PCE-37` Diretiva de proteção e CSS na pré-visualização
- ⬜ `PCE-38` Aviso na tela, subtítulo e etapa de estilo com textos de leitura

### PCE-F4: QA frontend

- ⬜ `PCE-39` FE-T01 a FE-T16
- ⬜ `PCE-40` `tsc` (app e spec), Prettier, `check:i18n`, `test:ci` e `build:prod`
- ⬜ `PCE-41` Manual em desktop e com leitor de tela
- ⬜ `PCE-42` Manual em Android, iPhone e PWA

### INT: integração e fechamento

- ⬜ `PCE-43` Dono bloqueia, a pessoa recarrega: sem exportação, impressão só com aviso, sem seleção
- ⬜ `PCE-44` Dono libera sem trocar o link, a pessoa recarrega: exportação volta
- ⬜ `PCE-45` Link criado antes da migration continua permitindo exportar
- ⬜ `PCE-46` `/checklist/export` sem regressão para o dono
- ⬜ `PCE-51` Documentos vivos: `README.md` (regra 8), `ARCHITECTURE.md` (seções 5.3, 5.5 e 11), `README-TECNICO.md` (contrato de share), `CHANGELOG.md` e números de testes e chaves i18n
- ⬜ `PCE-52` Revisão final, stage parcial conforme [GIT_STAGING_GUIDELINES.md](../../GIT_STAGING_GUIDELINES.md) e pasta movida para `done/` com autorização do PO

---

## 4. Critério de pronto

- [ ] CA-01 a CA-14 do [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-critérios-de-aceite) atendidos.
- [ ] Suítes de backend e frontend sem falhas, com o resultado registrado na seção 5.
- [ ] CA-09 e CA-10 conferidos em navegador real, pois o Jest não os cobre.
- [ ] Textos nos 3 idiomas, sem promessa de bloqueio absoluto.
- [ ] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`).

---

## 5. Notas

- **18/12/2026:** documentação inicial. Nenhum código alterado.
- **24/12/2026:** documentos revisados contra o commit `207d293b`. Nenhum código alterado. Os números PCE-01 a PCE-46 foram mantidos e alguns textos ajustados; PCE-47 a PCE-52 são novos. Principais correções:
  - o bloqueio poderia ser gravado como permitido por causa do padrão `true` no EF;
  - no plano gratuito, um link novo poderia herdar a escolha do anterior;
  - campo ausente poderia aparecer como bloqueado no frontend;
  - a opção de perfil do painel, usada como referência no plano, não aparece na tela;
  - textos em espanhol usavam "socio", que significa sócio de negócio.

---

## 6. Futuro, sem tarefas nesta entrega

- Captura de tela no celular: levantamento, [seção 5](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#5-requisito-3-captura-de-tela-no-celular).
- Criptografia ponta a ponta: levantamento, [seção 6](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#6-requisito-4-criptografia-ponta-a-ponta).
- Marca d'água (D9).
- Validade do link no cache, correção separada: levantamento, [seção 12](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-achado-fora-do-escopo-validade-do-link-e-cache).
