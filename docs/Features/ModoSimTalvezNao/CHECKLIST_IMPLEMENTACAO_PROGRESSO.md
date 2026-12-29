# Progresso: Edição Simplificada e novas perguntas da Completa

> **Referências:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Termos](./TERMOS_FALTANTES_EDICAO_COMPLETA.md)
> **Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado
> **Atualizado em:** 27/12/2026 (Q1 concluído)

**Regras de execução**

- Marcar 🟨 ao começar cada bloco e ✅ ao terminar, com a data em Obs.
- Um subagente por vez: `implementador` → `auxiliar` → `revisor`. `ux` só com aprovação do PO.
- Testes entram no mesmo bloco do código. Commit é manual, feito pelo PO.

## 1. Dependências

```mermaid
flowchart LR
    P0["P0: aprovação do PO"] --> B1["B1: edição 4 e catálogo"]
    B1 --> B2["B2: matriz de troca"] --> B3["B3: níveis aceitos"] --> B4["B4: pré-preenchimento"] --> B5["B5: link incompleto"] --> B6["B6: integração"]
    B5 --> C1["C1: 57 perguntas"]
    B6 --> F1["F1: enum e regra"]
    F1 --> F2["F2: projeção"] --> F3["F3: rótulos"] --> F4["F4: troca e sincronização"] --> F5["F5: cartão"] --> F6["F6: respostas e Pular"] --> F7["F7: link e exportação"] --> F8["F8: textos e ativação"]
    C1 --> Q1["Q1: validação final"]
    F8 --> Q1
```

## 2. Visão geral

| Bloco | Tema | Depende de | Status | Obs. |
|---|---|---|---|---|
| P0 | Decisões e documentos | — | ✅ | 27/12/2026: D3 e plano aprovados |
| B1 | Edição 4 e catálogo projetado | P0 | ✅ | 27/12/2026 |
| B2 | Matriz de troca de edição | B1 | ✅ | 27/12/2026 |
| B3 | Níveis aceitos na Simplificada | B2 | ✅ | 27/12/2026 |
| B4 | Pré-preenchimento ao migrar | B3 | ✅ | 27/12/2026 |
| B5 | Link com checklist incompleto | B4 | ✅ | 27/12/2026 |
| B6 | Integração do backend | B5 | ✅ | 27/12/2026 |
| C1 | 57 perguntas novas | B5 | ✅ | 27/12/2026: Completa 242 |
| F1 | Enum e regra de troca | B6 | ✅ | 27/12/2026 |
| F2 | Projeção do catálogo | F1 | ✅ | 27/12/2026 |
| F3 | Rótulos | F2 | ✅ | 27/12/2026 |
| F4 | Troca, importação e sincronização | F3 | ✅ | 27/12/2026 |
| F5 | Cartão da edição | F4 | ✅ | 27/12/2026; offered ainda [0, 1] |
| F6 | Três respostas e link Pular | F5 | ✅ | 27/12/2026 |
| F7 | Link, prévia e exportação | F6 | ✅ | 27/12/2026 |
| F8 | Textos e ativação | F7 | ✅ | 27/12/2026; offered [0, 4, 1] |
| Q1 | Validação final e documentação | C1, F8 | ✅ | 27/12/2026: suíte, UX, QA e revisão aprovadas; publicação fica com o PO |

## 3. Itens

### P0: Decisões

- [x] P0.1 D1, D2 e D4 a D10 definidas pelo PO
- [x] P0.2 Termos mapeados: 57 perguntas novas, com textos nos três idiomas
- [x] P0.3 PO confirma D3 (um trio por papel)
- [x] P0.4 PO aprova o plano

### Backend

- [x] B1.1 `Simplified = 4` no fim do enum
- [x] B1.2 `SimplifiedCatalogProjection` e registro no provider
- [x] B1.3 Projeção aplicada em `BuildSet` antes do índice
- [x] B2.1 `ChecklistVersionTransitions` com teste das nove combinações
- [x] B2.2 Recusa em `UpsertCurrentAsync` antes do validador
- [x] B2.3 `PUT` sem `versionType` recusado sobre a Simplificada
- [x] B2.4 Mensagem generalizada nos três idiomas
- [x] B3.1 Níveis 2 e 5 recusados na Simplificada, nos dois papéis
- [x] B3.2 Checklist todo pulado conta como completo
- [x] B4.1 Pré-preenchimento usa os UIDs da edição de origem
- [x] B5.1 Leitura do link sem exigir `Completed`, nos três pontos
- [x] B5.2 Checklist sem respostas continua em 404
- [x] B5.3 Opções e regeneração liberadas com link ativo
- [x] B5.4 Primeiro link continua exigindo completude
- [x] B5.5 Testes antigos ajustados
- [x] B6.1 Quatro fluxos de integração
- [x] B6.2 Build e testes em Release verdes

### Catálogo

- [x] C1.1 57 perguntas no catálogo da Completa
- [x] C1.2 Títulos e dicas nos três idiomas
- [x] C1.3 `catalog:uids` executado, sem mudança em UID existente
- [x] C1.4 `SPH` em `ACRONYMS` e contagens de teste revistas

### Frontend

- [x] F1.1 Enum, helpers e `isEditionUpgrade`
- [x] F2.1 `projectSimplifiedCatalog` aplicado em `load`
- [x] F2.2 Nível 0 mantido no schema e preservado nas respostas
- [x] F3.1 `scalesSimplified` em prévia, legenda e leitura em voz alta
- [x] F4.1 Migração 4→1 com retorno à edição de origem em falha
- [x] F4.2 Importação de JSON conforme a tabela
- [x] F4.3 Comparações com `>` removidas da sincronização
- [x] F4.4 Conflito entre as edições 0 e 4
- [x] F5.1 Cartão e notas de edição
- [x] F5.2 Configuração e script aceitam a edição 4
- [x] F6.1 `ScalePresentation` e `skip-question-link`
- [x] F6.2 Guiado e Página Única
- [x] F6.3 Clássico
- [x] F6.4 Rápido, com atalhos (o "sem avançar ao pular" foi substituído pelo bloco A1: Pular agora avança)
- [x] F7.1 Link compartilhado e filtros
- [x] F7.2 Painel de link com checklist incompleto
- [x] F7.3 Exportações com os rótulos da Simplificada
- [x] F8.1 Chaves novas e textos generalizados
- [x] F8.2 `offered: [0, 4, 1]`

### Q1: Validação final

- [x] Q1.1 Suíte completa de backend e frontend (atualizada em 29/12/2026: Release 1482+189; Jest 311/3342; i18n 1151; `catalog:uids`; `build:prod`)
- [x] Q1.2 Os dez critérios de aceite conferidos no app
- [x] Q1.3 Link criado antes das perguntas novas continua abrindo
- [x] Q1.4 Teclado, leitor de tela, celular e temas
- [x] Q1.5 Documentação viva atualizada
- [x] Q1.6 Publicação na ordem API, depois frontend (registrada; esta sessão não publicou)

## 4. Ajustes de 27/12/2026 (layout e correções antes do QA)

| Bloco | Tema | Status | Obs. |
|---|---|---|---|
| A1 | Layout: 3 colunas, botão Pular (por pergunta no Rápido, em grupo nos demais), rodapé do Guiado e documentação | ✅ | 27/12/2026. Specs, prettier e `check:i18n` do bloco verdes. O JSON de teste ficou com o `auxiliar` |
| A2 | Correções de sincronização e edição (A, B, C, D, F) | ✅ | 27/12/2026. Testes falharam antes e passam depois. Depois, no mesmo dia: o `409` com aparelho em 0 ou 4 reenvia na edição da conta, e a falha do `start-new` suspende o reenvio automático até uma ação da pessoa |
| A3 | Link público: resposta pré-preenchida não confirmada sai como não respondida (backend) | ✅ | 27/12/2026. Aprovado pelo PO. NUnit falhou antes; `dotnet test` Release verde. Vale também para a revogação: checklist só com pré-preenchidas revoga o link |
| A4 | Achados do revisor: Pular repetido, foco inicial do diálogo 0/4, documentação e miudezas | ✅ | 27/12/2026. Testes de Pular e de foco falharam antes. Toque no Clássico em 320px aprovado pelo `qa` em 29/12/2026 |
| A5 | Achados do QA: legenda da Simplificada, duplo clique no aviso de conclusão, Pular na mesma linha no celular e aviso na falha do `start-new` | ✅ | 27/12/2026. Layout no celular aprovado pelo `qa` em 29/12/2026 |

**Aprovações de 29/12/2026**

- `qa`: aprovado no navegador, com API simulada, em 320 e 390px, nos 3 idiomas, nos temas claro e escuro.
- `revisor`: parecer final APROVADO.
- API e banco reais não foram exercitados.

O Pular em grupo e o tratamento das pré-preenchidas no link foram aprovados pelo PO durante a execução.

- ✅ 29/12/2026: fechamento da Edição Simplificada. Textos `shareIncompleteActiveHint` e `sharedPageNotFoundMessage` ajustados nos 3 idiomas; roteiro `docs/QA/roteiros/ROTEIRO_CHECKLIST_EDICAO_SIMPLIFICADA.md` criado. Cenários de conta, migração 4→1 e link seguem pendentes de API real.
