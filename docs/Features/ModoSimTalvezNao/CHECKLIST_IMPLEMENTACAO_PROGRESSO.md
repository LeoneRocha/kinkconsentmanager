# Progresso: Edição Simplificada e novas perguntas da Completa

> **Referências:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Termos](./TERMOS_FALTANTES_EDICAO_COMPLETA.md)
> **Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado
> **Atualizado em:** 27/12/2026 (documentos revisados; código não iniciado)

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
| P0 | Decisões e documentos | — | 🟨 | Falta a aprovação do plano |
| B1 | Edição 4 e catálogo projetado | P0 | ⬜ | |
| B2 | Matriz de troca de edição | B1 | ⬜ | |
| B3 | Níveis aceitos na Simplificada | B2 | ⬜ | |
| B4 | Pré-preenchimento ao migrar | B3 | ⬜ | |
| B5 | Link com checklist incompleto | B4 | ⬜ | |
| B6 | Integração do backend | B5 | ⬜ | |
| C1 | 57 perguntas novas | B5 | ⬜ | |
| F1 | Enum e regra de troca | B6 | ⬜ | |
| F2 | Projeção do catálogo | F1 | ⬜ | |
| F3 | Rótulos | F2 | ⬜ | |
| F4 | Troca, importação e sincronização | F3 | ⬜ | |
| F5 | Cartão da edição | F4 | ⬜ | |
| F6 | Três respostas e link Pular | F5 | ⬜ | |
| F7 | Link, prévia e exportação | F6 | ⬜ | |
| F8 | Textos e ativação | F7 | ⬜ | |
| Q1 | Validação final e documentação | C1, F8 | ⬜ | |

## 3. Itens

### P0: Decisões

- [x] P0.1 D1, D2 e D4 a D10 definidas pelo PO
- [x] P0.2 Termos mapeados: 57 perguntas novas, com textos nos três idiomas
- [ ] P0.3 PO confirma D3 (um trio por papel)
- [ ] P0.4 PO aprova o plano

### Backend

- [ ] B1.1 `Simplified = 4` no fim do enum
- [ ] B1.2 `SimplifiedCatalogProjection` e registro no provider
- [ ] B1.3 Projeção aplicada em `BuildSet` antes do índice
- [ ] B2.1 `ChecklistVersionTransitions` com teste das nove combinações
- [ ] B2.2 Recusa em `UpsertCurrentAsync` antes do validador
- [ ] B2.3 `PUT` sem `versionType` recusado sobre a Simplificada
- [ ] B2.4 Mensagem generalizada nos três idiomas
- [ ] B3.1 Níveis 2 e 5 recusados na Simplificada, nos dois papéis
- [ ] B3.2 Checklist todo pulado conta como completo
- [ ] B4.1 Pré-preenchimento usa os UIDs da edição de origem
- [ ] B5.1 Leitura do link sem exigir `Completed`, nos três pontos
- [ ] B5.2 Checklist sem respostas continua em 404
- [ ] B5.3 Opções e regeneração liberadas com link ativo
- [ ] B5.4 Primeiro link continua exigindo completude
- [ ] B5.5 Testes antigos ajustados
- [ ] B6.1 Quatro fluxos de integração
- [ ] B6.2 Build e testes em Release verdes

### Catálogo

- [ ] C1.1 57 perguntas no catálogo da Completa
- [ ] C1.2 Títulos e dicas nos três idiomas
- [ ] C1.3 `catalog:uids` executado, sem mudança em UID existente
- [ ] C1.4 `SPH` em `ACRONYMS` e contagens de teste revistas

### Frontend

- [ ] F1.1 Enum, helpers e `isEditionUpgrade`
- [ ] F2.1 `projectSimplifiedCatalog` aplicado em `load`
- [ ] F2.2 Nível 0 mantido no schema e preservado nas respostas
- [ ] F3.1 `scalesSimplified` em prévia, legenda e leitura em voz alta
- [ ] F4.1 Migração 4→1 com retorno à edição de origem em falha
- [ ] F4.2 Importação de JSON conforme a tabela
- [ ] F4.3 Comparações com `>` removidas da sincronização
- [ ] F4.4 Conflito entre as edições 0 e 4
- [ ] F5.1 Cartão e notas de edição
- [ ] F5.2 Configuração e script aceitam a edição 4
- [ ] F6.1 `ScalePresentation` e `skip-question-link`
- [ ] F6.2 Guiado e Página Única
- [ ] F6.3 Clássico
- [ ] F6.4 Rápido, sem avançar ao pular, com atalhos
- [ ] F7.1 Link compartilhado e filtros
- [ ] F7.2 Painel de link com checklist incompleto
- [ ] F7.3 Exportações com os rótulos da Simplificada
- [ ] F8.1 Chaves novas e textos generalizados
- [ ] F8.2 `offered: [0, 4, 1]`

### Q1: Validação final

- [ ] Q1.1 Suíte completa de backend e frontend
- [ ] Q1.2 Os dez critérios de aceite conferidos no app
- [ ] Q1.3 Link criado antes das perguntas novas continua abrindo
- [ ] Q1.4 Teclado, leitor de tela, celular e temas
- [ ] Q1.5 Documentação viva atualizada
- [ ] Q1.6 Publicação na ordem API, depois frontend
