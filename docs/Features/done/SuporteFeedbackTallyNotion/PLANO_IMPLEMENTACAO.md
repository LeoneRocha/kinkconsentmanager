# Plano de Implementação — Suporte: Sugestões e Reportes (Tally + Notion)

**Projeto:** KinkConsentManager  
**Documento:** Índice dos planos técnicos  
**Versão:** 1.0  
**Data:** 7 de Dezembro de 2026  
**Status:** ✅ Frontend implementado (SF-F0–SF-F4 no working directory; sem commit)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## Decisão de arquitetura F0 (fechada)

| Tema | Escolha |
| :--- | :--- |
| **Gate de senha** | Validação **somente no frontend**, comparando com `environment.supportFeedback.invitePassword` |
| **Feature on/off** | `environment.supportFeedback.enabled` (+ flags por formulário) |
| **Embeds Tally** | URLs/IDs também em `environment.supportFeedback` |
| **Backend / API unlock** | **Fora do F0** — sem endpoint de unlock, sem ticket HttpOnly |
| **Destino das respostas** | Tally → Notion (integração nativa); KCM **não** persiste submissions |

> A senha no bundle Angular é **semi-secreta** (inspecionável). No F0 isso é aceito de propósito: o gate reduz uso casual/spam; não é controle criptográfico. Evolução futura (API + hash) fica documentada no levantamento como pós-F0.

---

## Planos por camada

| Camada | Documento | Ondas |
| :--- | :--- | :--- |
| **Frontend** | [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md) | SF-F0 → SF-F4 |
| **Backend** | — | **N/A no F0** |
| **Ops (Tally/Notion)** | Checklist operacional no plano FE §7 e levantamento §11 | Paralelo a SF-F2+ |

---

## Visão das dependências

```mermaid
flowchart TD
  F0["SF-F0 Environment + rotas + i18n"]
  F1["SF-F1 Gate de senha"]
  F2["SF-F2 Página + embeds Tally"]
  F3["SF-F3 Footer + CSP"]
  F4["SF-F4 QA"]

  F0 --> F1 --> F2 --> F3 --> F4
  Ops["Ops: criar forms Tally + Notion"] -.-> F2
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **SF-F0** | Interface `supportFeedback` no `environment`, rotas, i18n, feature flag | — |
| **SF-F1** | UI do gate + comparação com `invitePassword` + sessão local | SF-F0 |
| **SF-F2** | Página liberada, abas Sugestão/Reporte, iframes Tally | SF-F1 + forms publicados |
| **SF-F3** | Link no footer Suporte; CSP `tally.so`; build inject (opcional) | SF-F2 |
| **SF-F4** | Specs Jest, `check:i18n`, `tsc`, `build:prod`, smoke manual | SF-F3 |

---

## Sequência sugerida

1. Fechar IDs/URLs dos dois formulários Tally e databases Notion (ops).
2. SF-F0: contrato de config no `environment` (+ prod) e chaves i18n.
3. SF-F1 → SF-F2: gate e embeds (sem backend).
4. SF-F3: footer + nginx CSP.
5. SF-F4 + smoke com senha de convite real → checklist de progresso → arquivar em `Feito/` quando 100%.

---

## Fora de escopo (F0)

- API `.NET` de unlock / rate-limit de senha.
- Persistência de feedback no Neon.
- Webhooks Tally → KCM.
- Tradução completa dos forms Tally em 3 idiomas.
- Admin UI no produto para ler sugestões (Notion cobre).
