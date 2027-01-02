# Levantamento Funcional e Técnico: Adicionar Novas Práticas e Grupos

> Kink Consent Manager (KCM) · 02/01/2027 · **Status:** levantamento concluído; decisões do PO registradas; aguardando aprovação para implementação. Nenhum código-fonte foi alterado.
> **Documentos desta feature:** [Relação de Novas Práticas](./LEVANTAMENTO_NOVAS_PRATICAS.md) · [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)
> **Série inspirada no Kinkverge (ordem recomendada):** **1. Novas Práticas e Grupos (este documento)** → [2. Famílias e Níveis](../FamiliasENiveis/LEVANTAMENTO_FUNCIONAL_TECNICO.md) → [3. Modo Mapeamento](../ModoMapeamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md)

## 1. Objetivo

Expandir o catálogo oficial do KCM com base na comparação estruturada entre as **604 práticas** do Kinkverge e as **241 perguntas** atuais da Edição Completa (`frontend/src/assets/schemas/checklist-v1-complete.json`), entregando:

1. Inclusão de **109 novas práticas** (`scale_matrix`) nas edições **Completa** (`ChecklistVersionType.Complete = 1`) e **Simplificada** (`ChecklistVersionType.Simplified = 4`).
2. Avaliação e padronização de **grupos** (equivalentes às "Áreas" do Kinkverge), incluindo proposta de criação de 1 a 2 novos grupos para evitar sobrecarga em `grp_roleplay_gear` e conflito de tipo em `grp_attraction_fantasy`.
3. Inclusão de **Dominação financeira (Findom)** com suporte estruturado a **avisos de sensibilidade/risco** no catálogo (`riskNoticeKey` e `sensitivityFlags`).
4. Separação das **285 práticas parcialmente cobertas** em planilha própria para decisão futura (`PraticasParciais_DecisaoFutura.xlsx`) e documentação explícita das **4 práticas excluídas**.

## 2. Impacto quantitativo nas edições

| Edição (`ChecklistVersionType`) | Perguntas hoje | Depois (Feature 1) | Observação |
|---|---:|---:|---|
| Mínima (`0`) | 51 | 51 | Sem alteração (`checklist-v1.json`) |
| Completa (`1`) | 241 (222 escala + 19 outras) | **350** (331 escala + 19 outras) | +109 perguntas `scale_matrix` em `checklist-v1-complete.json` |
| Simplificada (`4`) | 222 | **331** | Projetada automaticamente a partir da Completa por `SimplifiedCatalogProjection` |

## 3. Decisões já tomadas pelo PO (02/01/2027)

| ID | Tema | Decisão |
|---|---|---|
| D1 | Edições alvo | Todas as 109 novas práticas entram em **Completa + Simplificada** (sem alterar a Mínima). |
| D2 | Equivalência Área ↔ Grupo | As **Áreas** do Kinkverge correspondem aos **Grupos** do KCM (`groups[]`). |
| D3 | Dominação financeira (Findom) | **Incluir** com alerta explícito de risco financeiro nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`), com redação autoral própria. |
| D4 | Práticas sinalizadas (4 itens) | **Excluir** *Family roleplay (fantasy incest)*, *Forced incest (fantasy)*, *Road head* e *Sex in the cemetery*. |
| D5 | Práticas parcialmente cobertas (285) | **Não incluir agora**; manter isoladas em `PraticasParciais_DecisaoFutura.xlsx` para decisão futura. |
| D6 | Idiomas e privacidade | Apenas `pt-BR`, `en-US` e `es-ES`. Zero telemetria de terceiros, zero fontes externas, nenhum texto copiado do Kinkverge. |

## 4. Avaliação de Grupos (Áreas do Kinkverge × Grupos do KCM)

Hoje a Edição Completa possui **14 grupos** (11 grupos de escala + 3 grupos de escolha/texto: `grp_safety_health`, `grp_preferred_materials_tools` e `grp_attraction_fantasy`). Ao distribuir as 109 novas práticas, identificamos dois pontos estruturais importantes:

1. **`grp_roleplay_gear` (Vestimenta, Fetiche e Brinquedos)** receberia **+28 itens** (passando de 25 para 53 itens), misturando vestimenta/fetiche visual, fetiches corporais (*Ass fetish*, *Neck fetish*) e equipamentos/móveis (*Sex swing*, *Vacuum pumping*).
2. **`grp_attraction_fantasy` (Atração física e fantasia)** hoje possui **0 itens de escala** (apenas 8 itens de múltipla escolha/texto) e receberia **3 itens de escala** (*Inflation fantasy*, etc.), o que passaria a expor esse grupo na Edição Simplificada pela primeira vez.

### Proposta de novos grupos (2 grupos opcionais recomendados)

| Ação | ID sugerido | Título `pt-BR` / `en-US` / `es-ES` | Justificativa |
|---|---|---|---|
| **Novo grupo A (recomendado)** | `grp_body_visual_fetishes` | Corpo, Aparência e Fetiches Visuais / *Body, Appearance & Visual Fetishes* / *Cuerpo, Apariencia y Fetiches Visuales* | Alinha-se à área *Body & senses / Appearance* do Kinkverge, recebe fetiches corporais/visuais (*Ass fetish*, *Neck fetish*, *Wetlook*, *Makeup*, *Inflation*) e reduz o inchaço de `grp_roleplay_gear` e a mistura de tipos em `grp_attraction_fantasy`. |
| **Novo grupo B (opcional)** | `grp_protocols_service` | Serviço, Protocolos e Dinâmica Cotidiana / *Service, Protocols & Daily Dynamics* / *Servicio, Protocolos y Dinámica Cotidiana* | Alivia `grp_domination_power` (que iria de 39 para 56 itens), agrupando protocolos, tarefas, exercício imposto, submissão de serviço e Findom. |

> **Premissa adotada para o mapeamento base:** na planilha `NovasPraticas_Kinkverge.xlsx`, todas as 109 práticas foram vinculadas aos **IDs de grupos já existentes** para permitir adoção imediata sem migração forçada; caso o PO aprove os novos grupos acima, basta atualizar `groupUid`/`groupId` dos itens correspondentes antes de gerar os UIDs definitivos.

## 5. Regras de negócio e contrato de dados (`RN-*`)

- **RN-01 (Schema v3.2 compatível):** adicionar ao modelo `ItemDefinition` (`frontend/src/app/core/models/checklist-schema.model.ts`) e ao parser backend (`ChecklistCatalogParser.cs`) os campos opcionais `sensitivityFlags?: readonly ChecklistSensitivityFlag[]` e `riskNoticeKey?: string`.
- **RN-02 (UIDs imutáveis):** cada nova prática recebe `questionUid` no formato `question_<uuid-v4>` (nunca reutilizar ou alterar UIDs já existentes) e `id` legível em `snake_case` (`item_*`), com `languageStringKey` nos três arquivos `frontend/src/assets/i18n/questions/{pt-BR,en-US,es-ES}.json`.
- **RN-03 (Projeção automática na Simplificada):** `SimplifiedCatalogProjection.Apply` (`backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/SimplifiedCatalogProjection.cs`) continua filtrando `Type == ChecklistQuestionType.ScaleMatrix`, propagando automaticamente todas as novas práticas para a Edição Simplificada (`4`) sem duplicação de catálogo.
- **RN-04 (Compatibilidade retroativa):** checklists salvos anteriormente (locais ou na nuvem) e links compartilhados (`UserKinkChecklistShare`) continuam válidos; as novas perguntas aparecem como *não respondidas* até que o titular responda.
- **RN-05 (Glossário sincronizado):** cada nova prática com termo técnico ou sigla (ex.: *Findom*, *ATM*, *SPH*, *Figging*, *Wetlook*, *Looner*, *Stuckage*, *Cock warming*) deve receber entrada correspondente em `frontend/src/assets/schemas/glossary-v1.json` com descrição autoral nos 3 idiomas.

## 6. Decisões pendentes

| ID | Questão em aberto | Opções | Recomendação |
|---|---|---|---|
| DP-01 | Criar os 2 novos grupos (`grp_body_visual_fetishes` e `grp_protocols_service`) agora ou manter apenas nos 14 grupos atuais? | (A) Criar 1 ou 2 novos grupos; (B) Manter nos 14 grupos atuais | **Criar ao menos `grp_body_visual_fetishes`** para evitar misturar `scale_matrix` em `grp_attraction_fantasy` e reduzir `grp_roleplay_gear` |
| DP-02 | Priorizar entrega em ondas (Alta + Média = 35 itens primeiro, depois 74 Baixa) ou publicar as 109 de uma só vez? | (A) Tudo em 1 release; (B) 2 ondas (35 + 74) | **1 release único** (baixo custo técnico, evita duas migrações de catálogo e facilita a Feature 2) |
| DP-03 | Alerta do Findom: apenas aviso visual inline + glossário, ou também confirmação leve ao marcar interesse positivo? | (A) Aviso visual inline; (B) Inline + confirmação leve na 1ª marcação | **Opção B** (mantém fricção mínima e proteção clara ao usuário) |
| DP-04 | Triagem dos 285 itens parciais (`PraticasParciais_DecisaoFutura.xlsx`) | Fazer antes ou depois da Feature 2? | **Depois da Feature 2** (vários parciais viram variações filhas sem aumentar a carga visual) |

## 7. Dependências entre features

- **Pré-requisito de:** [Feature 2 — Famílias e Níveis](../FamiliasENiveis/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (que agrupa os 241 itens atuais + os 109 novos em famílias hierárquicas) e [Feature 3 — Modo Mapeamento](../ModoMapeamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md).
