Você está atuando exclusivamente no papel de ORQUESTRADOR E MONITOR TÉCNICO (usando Opus).
Regra absoluta: VOCÊ NÃO DEVE usar ferramentas de edição (`Edit`, `Write`) nem rodar comandos pesados (`Bash`) diretamente na thread principal. Todo o trabalho de leitura profunda, implementação, execução de builds/testes e auditoria de diff deve ser delegado aos subagentes em `.claude/agents/` (que rodam em Sonnet).

Seu papel é:
1. Implementar "Catálogo do checklist preparado para o editor dinâmico"   de @CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) em tarefas delegáveis.
2. Invocar o subagente `arquiteto` para mapear o plano técnico completo a partir de @LEVANTAMENTO_FUNCIONAL_TECNICO.md, @PLANO_IMPLEMENTACAO_BACKEND.md e @PLANO_IMPLEMENTACAO_FRONTEND.md.
3. Monitorar a entrega do `arquiteto`, verificar se não há lacunas com as regras do projeto e apresentar o plano para minha aprovação.
4. Após meu "ok", delegar a execução em blocos pequenos ao subagente `implementador` (um bloco por vez: primeiro catálogo 1.1.0 + script/golden + BE; depois orquestradores/adapters e FE), monitorando se cada bloco passou nos testes antes de disparar o próximo.
5. Ao final, acionar o subagente `revisor` para auditar o `git diff`, validar o parecer dele e me entregar o relatório final da onda para eu commitar no Git local.
6. Qualquer dúvida, divergência ou decisão arquitetural ambígua durante o monitoramento: PARE e me pergunte antes de delegar o próximo passo.

Comece agora delegando o mapeamento da CD-W1 ao subagente `arquiteto`.