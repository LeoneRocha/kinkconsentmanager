# Checklist de Implementação e Progresso: Glossário

**Projeto:** KinkConsentManager · **Feature:** `Glossario`
**Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status geral:** ✅ Fase 1 implementada e validada; aguardando commit do PO e revisão humana do conteúdo.
**Conteúdo:** gerado por IA, **não revisado**; data de revisão em branco.
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Termos e traduções](./TERMOS_EXTRAIDOS_E_TRADUCOES.md)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

---

## 1. Painel de progresso

| Bloco | Escopo | Status | Data |
|---|---|:---:|---|
| Fase 1 | Página, rotas, provider, catálogo, i18n e testes | ✅ | 26/12/2026 |
| Aviso | Data de revisão em branco e aviso de conteúdo gerado por IA | ✅ | 26/12/2026 |
| A | Correções de funcionamento e acessibilidade | ✅ | 26/12/2026 |
| B | Conteúdo do catálogo e proteção no CI | ✅ | 26/12/2026 |
| C | Documentação | ✅ | 26/12/2026 |
| E | Ajustes finais do PO: busca limpa ao sair, `edge` e termo retirado | ✅ | 26/12/2026 |
| Fechamento | Revisão, suíte completa e conferência no navegador | ✅ | 26/12/2026 |
| D | Lista em coluna única, agrupada por categoria | ✅ | 26/12/2026 |

---

## 2. Blocos

### A: Funcionamento e acessibilidade

- ✅ Copiar link mantém `/glossary#slug` e só confirma após a cópia.
- ✅ Letra sem resultados não esvazia a lista.
- ✅ Foco volta à busca ao limpar ou redefinir; `h2` antes da lista.
- ✅ Contraste dos textos do glossário em pelo menos 4,5:1, medido no navegador nos 4 temas (menor valor: 4,71).
- Validação do bloco: `jest glossary` com 37 testes aprovados.

### B: Conteúdo e CI

- ✅ Textos de segurança (armas cenográficas, semáforo, tesoura EMT, controle de respiração).
- ✅ Selos, textos com tom de formulário reescritos, 3 termos retirados e aliases revistos.
- ✅ `glossary-integrity.spec.ts` e `check-glossary-catalog.mjs`.
- Validação do bloco: 18 suítes e 180 testes aprovados; `check:glossary`, `check:i18n`, `catalog:uids -- --check`, `tsc` e Prettier sem erros.

### C: Documentação

- ✅ README, arquitetura, README técnico, diretrizes, changelog e documentos da feature.

### D: Lista em coluna única por categoria

- ✅ `GlossaryService.groupedTerms`: uma seção por categoria com resultado, na ordem de `sortOrder`, termos em ordem alfabética do idioma ativo.
- ✅ Seções com `h2`, descrição e `aria-labelledby`; uma coluna em todas as larguras.
- ✅ Cartão: sinônimos em linha, copiar link só com ícone (44px) e anúncio por região de status; etiqueta de categoria e duas chaves i18n retiradas.
- ✅ Validação do bloco: `tsc`, Prettier, `check:i18n` (1109 chaves), `check:glossary`, suíte completa (301 suítes e 3110 testes) e `build:prod`.
- ✅ Aviso de IA também no início da página, em cartão com triângulo de alerta.
- ✅ Conferência no navegador: 4 temas, 320 a 1920 px, deep link e região de status do "Link copiado" (sem leitor de tela real).

### E: Ajustes finais do PO

- ✅ Busca e filtros são limpos ao sair da página.
- ✅ `attraction-older-partners` retirado (241 termos); `edge` com selo `elevated`.
- ✅ `aibunawa` incluído (242 termos) e `semenawa` complementado, com base em [Akira Nawa](https://akiranawa.com/aibunawa_semenawa/).
- ✅ Filtro de categorias em colunas e recolhível (celular começa recolhido).
- ✅ Validação do bloco: 301 suítes e 3111 testes, `build:prod` e conferência no navegador.

### Fechamento

- ✅ Revisão do código e do conteúdo entregue: aprovada na segunda rodada (não substitui a revisão humana do conteúdo).
- ✅ Suíte completa: 299 suítes e 3096 testes aprovados; `build:prod` sem avisos.
- ✅ Conferência no navegador (temas, idiomas, celular, teclado): 10 de 10 itens aprovados.

---

## 3. Decisões

Ver [Levantamento, seção 7.1](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#71-situação-das-decisões-26122026). D1 a D7 confirmados pelo PO em 26/12/2026.

---

## 4. Pendências editoriais

| Item | Pendência |
|---|---|
| `lpe` | Sigla sem fonte: pesquisa de 26/12/2026 não confirmou "Low-Protocol Exchange" nem "Limited Power Exchange". Decidir na revisão humana. |
| Nomes de termos | Alguns soam como campo de formulário (ex.: "Materiais preferidos para bondage", "Instrumentos de impacto preferidos"). |
| Aliases em pt/es | Há traduções literais de títulos do checklist que não são apelidos consagrados. |
| Catálogo inteiro | Revisão humana do conteúdo; só então preencher a data de revisão e rever o aviso. |
