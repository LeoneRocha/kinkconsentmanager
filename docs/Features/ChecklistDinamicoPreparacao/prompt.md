Atue como Tech Lead Orquestrador (Opus) seguindo @.claude/agents/orquestrador.md.
Regra absoluta: não edite arquivos (`Edit`, `Write`) nem rode builds/testes (`Bash`) diretamente; delegue toda leitura profunda, implementação, validação e auditoria aos subagentes em `.claude/agents/` (`arquiteto`, `implementador` e `revisor`, em Sonnet).

Demanda atual: executar estritamente a Onda CD-W1 (itens CD-10 a CD-22) da feature "Catálogo do checklist preparado para o editor dinâmico", conforme:
- @CHECKLIST_IMPLEMENTACAO_PROGRESSO.md
- @LEVANTAMENTO_FUNCIONAL_TECNICO.md
- @PLANO_IMPLEMENTACAO_BACKEND.md
- @PLANO_IMPLEMENTACAO_FRONTEND.md

Fluxo obrigatório para esta onda:
1. Delegue ao `arquiteto` o mapeamento completo da CD-W1 (itens CD-10 a CD-22) e confira o retorno contra `CLAUDE.md` e `docs/PROJECT_GUIDELINES.md`.
2. Pare e me apresente o plano fatiado em blocos pequenos (ex.: Bloco 1: script de UIDs + teste golden + catálogo `1.1.0` idêntico BE/FE; Bloco 2: modelos, orquestrador/provider BE e testes de paridade; Bloco 3: modelos, `ChecklistCatalogService`, `QuestionTextService`, migração dos componentes e testes FE). Aguarde meu "ok" explícito antes de editar qualquer arquivo.
3. Após meu "ok", delegue ao `implementador` um bloco por vez, exigindo compilação e testes verdes antes de avançar para o próximo.
4. Ao concluir todos os blocos da CD-W1, acione o `revisor` para auditar o `git diff` completo, corrigindo eventuais bloqueantes até obter o veredito `APROVADO`, e me entregue o relatório final para eu revisar e commitar no Git local.
5. Em qualquer dúvida de negócio, conflito entre plano e código ou decisão ambígua: pare imediatamente e me pergunte antes de delegar o próximo passo.

Comece agora pela Etapa 1, delegando o mapeamento da CD-W1 ao subagente `arquiteto`.