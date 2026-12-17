Explicação simples, sem termos técnicos. A validação e a revisão ainda estão rodando em segundo plano.

O que estava acontecendo
Pense no site como um restaurante. Quando você abre o site, o navegador recebe primeiro um cardápio, a página inicial. O cardápio diz qual "prato" buscar na cozinha: o programa de verdade, que monta as telas. Enquanto o prato não chega, aparece o diabinho animado dizendo "Loading…".

Cada vez que publicamos uma versão nova, a cozinha joga fora os pratos antigos e faz pratos novos, com nomes novos.

Encontramos três problemas.

1. O celular guardava um cardápio velho.

O navegador do celular guarda cópias das páginas para abrir mais rápido. A página inicial estava marcada como "não guarde", mas /dashboard e as outras páginas não estavam.
Então o celular podia abrir um cardápio antigo, que pedia um prato que já foi jogado fora.
2. Ninguém avisava quando o prato não chegava.

Quando o programa não chegava, o diabinho ficava girando para sempre. Não havia nenhum "garçom" de olho para dizer "deu problema, tente de novo".
Pior: o navegador guardava o "prato não existe" por 4 horas. Por isso, atualizar a página não adiantava.
No modo anônimo funcionava porque ele começa sem nada guardado: pega o cardápio novo e o prato novo.
3. Em casos raros, a página podia recarregar sem parar.

Existe uma trava para recarregar a página só uma vez quando um pedaço do programa falha. Essa trava anota num "caderninho" do navegador que já tentou.
Se o navegador não deixa escrever no caderninho (alguns bloqueiam), a trava achava que nunca tinha tentado e recarregava sem parar.
O que foi ajustado
1. Cardápio sempre novo.

Agora todas as páginas vão marcadas como "não guarde". As peças pesadas, como imagens e programa, continuam podendo ser guardadas, para o site seguir rápido.
2. Um "garçom vigia" na tela de carregamento.

Criamos um arquivinho separado que fica de olho na abertura do site:
Se o programa não chegar, ele pede uma cópia nova (apagando o "não existe" guardado) e recarrega uma única vez.
Se mesmo assim falhar, ou se ficar mais de 20 segundos carregando, ele troca o diabinho pelo aviso "Não foi possível iniciar o aplicativo", com o botão "Tentar novamente". Nesse caso ele não recarrega sozinho, para não entrar em loop.
Ele anota a tentativa no endereço da página, e não no caderninho do navegador, que pode estar bloqueado.
Ele é um arquivo separado porque a versão do site que roda no Docker bloqueia código escrito direto dentro da página, por segurança.
3. A trava agora é "na dúvida, não recarrega".

Se não conseguir anotar no caderninho, ela não recarrega e mostra o aviso de falha, em vez de entrar em loop.
O que fica com você, fora do código
Cloudflare: configurar para não guardar páginas de "não existe" (404). Hoje elas ficam guardadas por 4 horas.
Publicação automática: hoje qualquer envio ao GitHub, até só de documentação, publica uma versão nova e troca os nomes dos pratos. Dá para configurar para publicar só quando o site muda de verdade.
Agora mesmo, no seu celular: limpar o cache do site no navegador normal resolve na hora.