# Análise: loading do diabinho preso em loop no celular em /dashboard (após a atualização de 17/12/2026)

> Data do relato: 17/12/2026 (quinta), por volta de 02h52 (horário de Brasília).
> Data desta análise: 17/12/2026, por volta de 09h35 (horário de Brasília), com o repositório local do PC VADER-EXECUTOR ligado.
> Escopo: investigação e documentação. **Nenhum código foi alterado**, nada foi commitado.
> Versão analisada: repositório local C:\git\kinkconsentmanager, branch main em 0e34de8 (17/12/2026 02:29 -03), igual a origin/main, sem alterações pendentes. Site no ar publicado pelo deploy de 17/12/2026 02:48 (-03).
> Relato do usuário: depois da nova atualização com o loading animado do diabinho ("Loading... Kneel, server. We have guests arriving…"), abrir https://kinkconsentmanager.com/dashboard no celular fica travado na tela de loading, "não atualiza e nem entra". No **modo anônimo** o site volta a funcionar.

## 1. Resumo

**Veredito: sim, existem bugs reais confirmados no código e na configuração.** O sintoma relatado não é um loop da animação nem um travamento da lógica de login. É o **splash estático do index.html** (o diabinho desenhado em HTML/CSS antes do Angular iniciar) que **nunca é substituído**, porque o JavaScript principal do app não chega a executar. E, quando ele não executa, nada mostra a tela de erro.

Foram confirmados três defeitos que se combinam:

| # | Defeito | Onde | Efeito |
|---|---|---|---|
| B1 | O HTML das rotas da SPA (ex.: /dashboard) pode ser guardado em cache pelo navegador | frontend/public/staticwebapp.config.json, linhas 9–28 | Depois de um deploy, o navegador normal pode usar um index.html antigo, que aponta para um main-*.js que não existe mais |
| B2 | Se o main-*.js falha ao carregar (404, MIME errado, travado), ninguém trata o erro | frontend/src/index.html (sem onerror nem watchdog) e frontend/src/main.ts, linhas 9–19 | O splash do diabinho fica na tela para sempre; recarregar repete o mesmo HTML antigo |
| B3 | A trava contra loop de reload por falha de chunk depende só do sessionStorage e, se não conseguir gravar, recarrega sempre | frontend/src/app/core/utils/chunk-reload.helper.ts, linhas 45–50 e 83–102 | Loop infinito de recargas em /dashboard, sempre mostrando o splash (só quando o sessionStorage não persiste) |

**Causa mais provável do relato (B1 + B2):** o navegador normal do celular guardou o index.html de um deploy anterior. Esse HTML pede o main-*.js antigo, que o deploy novo removeu (404). O app não inicia, o splash fica parado e atualizar não resolve enquanto o HTML antigo continuar vindo do cache. O modo anônimo começa sem cache, baixa o HTML novo e funciona.

Evidência nova encontrada no PC: o build local frontend/dist/kinkconsentmanager/browser (17/12/2026 02:01, horário do PC) aponta para main-WUMEUWMP.js. Hoje esse arquivo responde **404** em produção, e os chunks desse build também (chunk-D2dLfdhq.js, chunk-2qyO5Zo-.js, chunk-gCQ79Yts.js, chunk-hxXbtdbe.js, chunk-DIY-9vlD.js = 404). Ou seja, cada deploy troca os nomes com hash e **remove os arquivos do deploy anterior**. Um HTML antigo guardado fica sem o seu main.

**Limite da confirmação:** os defeitos B1, B2 e B3 estão confirmados no código, na configuração e por reprodução em navegador headless. Que o aparelho do Leone estava exatamente com um HTML antigo em cache **não foi verificado no aparelho** (ver seção 7).

## 2. Sintoma e passos para reproduzir

**Sintoma:** no celular, /dashboard mostra o diabinho com "Loading... Kneel, server. We have guests arriving…" e não sai disso, mesmo atualizando. No modo anônimo abre normalmente. A captura enviada pelo usuário (relógio 2:48) mostra exatamente esse splash, em tema escuro, sem cabeçalho nem conteúdo.

**Reprodução de B2 (determinística):**

1. Chrome headless com emulação de Pixel 7, tema escuro, pt-BR.
2. Interceptar o main-*.js e responder 404 (ou text/html, ou nunca responder).
3. Abrir https://kinkconsentmanager.com/dashboard.
4. Resultado: o splash continua visível aos 3 s, 10 s e 20 s, sem painel de falha.

**Reprodução de B1 + B2 (HTML antigo em cache):**

1. Mesmo ambiente.
2. Interceptar o documento /dashboard e devolver um index.html antigo, igual ao atual mas apontando para main-OLDHASH1.js (que dá 404 em produção).
3. Abrir /dashboard e depois recarregar.
4. Resultado: splash preso, e continua preso depois do reload ("não atualiza e nem entra").

**Reprodução de B3:**

1. Mesmo ambiente, com sessionStorage bloqueado (lança erro ao acessar).
2. Interceptar o chunk lazy do dashboard (chunk-CpHkQGGs.js) e responder 404.
3. Abrir /dashboard.
4. Resultado: cerca de 73 recargas do documento em 20 s, sempre no splash.

## 3. Ambiente

- **Site:** SPA Angular, hospedada no Azure Static Web Apps atrás do Cloudflare (server: cloudflare).
- **Repositório local (PC):** C:\git\kinkconsentmanager, main = origin/main = 0e34de8, git status limpo (só arquivos ignorados, como frontend/dist e node_modules). Nenhum stash. Os arquivos envolvidos são idênticos aos analisados antes (mesmo hash git):
  - frontend/src/index.html: 1ddfb43
  - frontend/src/main.ts: 1c9ccb8
  - frontend/src/app/app.component.ts: f5ef3fe
  - frontend/src/app/core/utils/chunk-reload.helper.ts: 7430975
  - frontend/public/staticwebapp.config.json: 777e580 (igual também na cópia em frontend/dist)
- **Teste:** Google Chrome 157 headless com Playwright-core, perfil Pixel 7, a partir da caixa de trabalho do assistente. Não foi testado em um Android real.
- **Produção reconferida em 17/12/2026 09:34 (-03):** mesmo deploy das 02:48, mesmo main-S4AKXVKT.js, mesmos cabeçalhos.

## 4. Evidências

### 4.1 Linha do tempo (horário de Brasília)

| Hora | Evento |
|---|---|
| 00:31–00:45 | Commits 3028b75, 4904589, 131180e, f404242: loading animado do diabinho |
| 01:23 | 29b6510: adiciona o painel de falha de bootstrap no index.html, resiliência e páginas de status |
| 02:01 (relógio do PC) | Build local em frontend/dist, apontando para main-WUMEUWMP.js |
| 02:29 | Último commit no main (0e34de8) |
| 02:48:31 | Last-Modified de todos os arquivos em produção (deploy atual, main-S4AKXVKT.js) |
| 02:48 (relógio do celular) | Captura do usuário com o splash do diabinho parado |
| ~02:52 | Relato do bug |

### 4.2 Cabeçalhos HTTP em produção (17/12/2026, 02:54 e de novo 09:34 -03)

| URL | Status | Cache-Control |
|---|---|---|
| / | 200 | no-store, no-cache, must-revalidate |
| /index.html | 200 | no-store, no-cache, must-revalidate |
| /dashboard | 200 | **public, must-revalidate, max-age=30** |
| /signin | 200 | **public, must-revalidate, max-age=30** |
| /profile | 200 | **public, must-revalidate, max-age=30** |
| /checklist, /about | 200 | **public, must-revalidate, max-age=30** |

- Um main-*.js inexistente (ex.: main-WUMEUWMP.js, main-OLDHASH1.js) responde **404 text/html**.
- main-S4AKXVKT.js e os chunks: public, max-age=14400, must-revalidate, text/javascript.
- sw.js, ngsw.json, ngsw-worker.js, service-worker.js, registerSW.js: 404.

### 4.3 Resultados dos testes de reprodução (Pixel 7, tema escuro)

| Cenário | Resultado | Conclusão |
|---|---|---|
| Perfil limpo (equivale ao anônimo), /dashboard | Dashboard abre em menos de 2 s | Base |
| Desktop limpo | Abre normal | Base |
| kcm_session_hint_v1=true + refresh 401 | Chama POST /auth/refresh e abre o dashboard deslogado | Descartado |
| hint + refresh 500 | Abre o dashboard, hint preservado | Descartado |
| hint + refresh OK | Abre o dashboard logado | Descartado |
| hint + refresh OK + termos pendentes | Vai para /terms/accept?returnUrl=/dashboard, sem travar | Descartado |
| hint + API sem resposta | Loading por até ~8 s (SESSION_RESTORE_TIMEOUT_MS), depois abre | Descartado |
| hint + refresh com formato inesperado / sessão antiga kcm_auth_session_v1 | Abre normal | Descartado |
| localStorage com valores corrompidos (tema, idioma, acessibilidade, checklist, bags) | Abre normal | Descartado |
| IndexedDB travado; localStorage e sessionStorage bloqueados | Abre normal | Descartado |
| **main-S4AKXVKT.js 404** | **Splash preso mais de 25 s, sem painel de falha** | **B2 reproduzido** |
| **main devolvido como text/html** | **Splash preso** | **B2 reproduzido** |
| **main sem resposta** | **Splash preso** | **B2 reproduzido** |
| **HTML antigo em /dashboard apontando para main inexistente + reload** | **Splash preso, inclusive depois de recarregar** | **B1 + B2 reproduzidos** |
| Chunk lazy do dashboard 404 ou text/html | 1 reload automático, depois cai na landing / | Recuperado, não fica no loading |
| **Chunk do dashboard 404 + sessionStorage bloqueado** | **Loop infinito de recargas (~73 em 20 s), sempre no splash** | **B3 reproduzido** |

### 4.4 Service Worker

Descartado. Não há Service Worker publicado (sw.js, ngsw-worker.js e ngsw.json dão 404), o bundle não referencia navigator.serviceWorker e o histórico do git não tem nenhum arquivo de Service Worker.

## 5. Fluxo de inicialização hoje

1. O navegador baixa o HTML. O splash .kcm-boot-loader (linha 383 do index.html) aparece dentro de app-root, só com HTML e CSS. No modo festive (data-kcm-loader="festive", linha 2) ele mostra o diabinho e a frase "Kneel, server. We have guests arriving…".
2. O navegador baixa e executa o script type="module" main-*.js, inserido pelo build no fim do body.
3. O Angular renderiza app-root e troca o splash pelo overlay inicial do app (data-testid="initial-loading").
4. Em frontend/src/app/app.component.ts, o overlay inicial some quando a primeira navegação termina (linhas 97–111) e o tempo mínimo passou (linhas 160–172; initialMinDisplayMs de 1500 ms no modo festive, fora de páginas indexáveis). A condição está em tryHideInitialLoading (linhas 193–207).
5. Se o bootstrap falha, frontend/src/main.ts (linhas 9–19) tenta um reload único em caso de erro de chunk e, se não recarregar, adiciona kcm-boot-loader--failed, que mostra o painel .kcm-boot-failure (linha 473 do index.html).

**Onde quebra:** o passo 5 só existe se o main-*.js carregou e executou. Se o passo 2 falha (arquivo removido pelo deploy, MIME errado, rede travada), nenhum código nosso roda, o passo 3 nunca acontece e o splash do passo 1 fica para sempre. Não há onerror no script nem temporizador de segurança no index.html.

## 6. Bugs confirmados, em detalhe

### B1. HTML das rotas da SPA pode ficar em cache (configuração)

Arquivo: frontend/public/staticwebapp.config.json

- Linhas 2–8: navigationFallback reescreve as rotas da SPA para /index.html.
- Linhas 22–27: a regra de no-store vale só para a rota "/index.html".

~~~json
{
  "route": "/index.html",
  "headers": {
    "Cache-Control": "no-store, no-cache, must-revalidate"
  }
}
~~~

As rotas atendidas pelo fallback (/dashboard, /signin, /profile, /checklist, /about...) não recebem essa regra e saem com o padrão do Azure SWA: public, must-revalidate, max-age=30 (seção 4.2). Assim o navegador pode guardar o HTML dessas rotas.

Comparação: frontend/nginx.conf já faz o certo. O location = /index.html (linhas 97–99) e o location / do roteamento SPA (linhas 163–172, try_files ... /index.html) usam no-store, no-cache, must-revalidate, com o comentário "nunca armazenar em cache para garantir atualizacao imediata de hashes". A configuração do SWA não replica isso para o fallback.

Ponto em aberto: max-age=30 é curto. Para o HTML antigo continuar sendo usado depois disso, o navegador precisa reaproveitar a cópia guardada por outro caminho, por exemplo aba restaurada ou descartada pelo Android, voltar/avançar, bfcache, ou um "atualizar" dentro da janela de 30 s logo após o deploy (o deploy foi às 02:48 e o relato às ~02:52). Isso combina com o horário, mas precisa ser confirmado no aparelho.

### B2. Falha ao carregar o main-*.js deixa o splash preso para sempre

Arquivos: frontend/src/index.html e frontend/src/main.ts

- O index.html não tem onerror no script principal nem um watchdog que detecte que o app não iniciou.
- frontend/src/main.ts, linhas 9–19:

~~~ts
bootstrapApplication(App, appConfig).catch((err: unknown) => {
  console.error(err);
  const reloaded = reloadOnceOnChunkError(
    err,
    createSessionStorageChunkReloadGuard(globalThis.sessionStorage),
  );
  if (!reloaded) {
    document.querySelector('.kcm-boot-loader')?.classList.add('kcm-boot-loader--failed');
  }
});
~~~

Esse tratamento foi incluído no commit 29b6510 (17/12/2026 01:23), mas só cobre falhas **depois** que o main carregou. Uma falha ao **baixar** o próprio main (404 após deploy, resposta HTML, travamento) não dispara nada, e o painel de falha nunca aparece.

Reproduzido: main 404, main como text/html, main sem resposta e HTML antigo apontando para main inexistente. Em todos, o splash ficou preso, igual à captura do usuário.

### B3. Trava anti-loop de chunk falha aberta quando o sessionStorage não persiste

Arquivo: frontend/src/app/core/utils/chunk-reload.helper.ts

- Linhas 45–50: se a última tentativa não for lida, recarrega e grava o instante.
- Linhas 83–102: createSessionStorageChunkReloadGuard. Na leitura, qualquer erro vira "sem registro anterior" (retorna null). Na escrita, qualquer erro é ignorado ("storage indisponível: segue sem registro").

~~~ts
read: () => {
  try {
    const raw = Number(storage.getItem(CHUNK_RELOAD_STORAGE_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  } catch {
    return null;
  }
},
~~~

Se o sessionStorage não puder ser lido ou gravado, cada falha de chunk dispara um novo reload, sem limite. Reproduzido com sessionStorage bloqueado: ~73 recargas em 20 s em /dashboard. Com sessionStorage normal, a trava funciona (1 reload e depois a landing). Por isso B3 é um bug real, mas menos provável como causa do relato: o sessionStorage normalmente funciona tanto no navegador normal quanto no anônimo.

O mesmo vale para reloadToUrlOnceOnChunkError (linhas 65–77), usado pelo handler de navegação, e para o ErrorHandler global, que usam a mesma trava.

### O que não é a causa (descartado)

- **Service Worker / cache de PWA:** não existe (seção 4.4).
- **Sessão, autenticação e guards do /dashboard:** /dashboard usa só termsAcceptanceGuard (frontend/src/app/features/dashboard/pages/dashboard-page/dashboard-page.routes.ts, linha 10), que espera sessionReady com timeout de 8 s (terms-acceptance.guard.ts, linha 17; SESSION_RESTORE_TIMEOUT_MS = 8000 em auth.service.ts, linha 53). Todos os cenários de sessão antiga, refresh 401/500/travado, termos pendentes e storage corrompido abriram a página (no máximo ~8 s de loading).
- **localStorage corrompido ou IndexedDB travado:** não travaram o loading.
- **Overlay inicial do Angular (app.component.ts):** só existe depois que o app iniciou. No cenário reproduzido o app nem iniciou, então o que fica na tela é o splash do index.html.

## 7. Por que acontece no navegador normal do celular e não no modo anônimo

- O modo anônimo começa sem cache HTTP, sem cookies e sem storage do perfil normal. Ele baixa o index.html atual, que aponta para main-S4AKXVKT.js, e o site abre.
- O navegador normal guarda cache HTTP e restaura abas. Se ele usar um HTML de um deploy anterior (B1), esse HTML pede um main-*.js que não existe mais (404), e o splash fica preso sem tratamento (B2).
- / costuma se recuperar, porque vem com no-store. /dashboard é justamente uma das rotas que saem com max-age=30.
- A sessão ou o login salvo, que também diferenciam normal e anônimo, não reproduziram o problema.

**Como confirmar no aparelho do Leone:**

1. Com o celular no cabo e o Chrome do desktop em chrome://inspect, abrir /dashboard no navegador normal do celular e olhar a aba Network: ver qual main-*.js o documento pede e se ele dá 404, e se o documento /dashboard aparece como "(disk cache)" ou "(memory cache)".
2. No celular, limpar **somente o cache** (ou os dados do site) do navegador normal e abrir /dashboard de novo. Se abrir, confirma a hipótese do HTML antigo em cache.
3. Comparar / e /dashboard no navegador normal: se / abre e /dashboard não, reforça B1 (diferença de cache entre as duas rotas).

## 8. Plano de correção (priorizado, para implementar depois)

1. **(Alta) Não deixar o HTML das rotas da SPA em cache.** Em frontend/public/staticwebapp.config.json, fazer o HTML servido pelo fallback (/dashboard, /signin etc.) sair com Cache-Control: no-store, no-cache, must-revalidate, como já faz o frontend/nginx.conf no location /. Se o Azure SWA não aplicar cabeçalho de rota ao fallback, usar uma regra no Cloudflare para respostas HTML. Adicionar teste/checagem de cabeçalho de /dashboard no pós-deploy.
2. **(Alta) Watchdog no index.html.** Um script inline pequeno (a CSP atual do SWA não bloqueia inline; conferir se isso muda) ou onerror no script principal: se depois de ~10–15 s o .kcm-boot-loader ainda estiver no DOM, mostrar o painel .kcm-boot-failure. O botão "Tentar novamente" deve recarregar buscando HTML novo (location.replace com ?_r=timestamp), com a trava anti-loop no parâmetro da URL, não no sessionStorage.
3. **(Média) Recuperação automática de main antigo.** No watchdog, buscar /index.html com cache: 'reload'; se o main-*.js referenciado for diferente do que falhou, redirecionar para a URL atual com o parâmetro de recarga.
4. **(Média) Trava anti-loop de chunk que falha fechada.** Em chunk-reload.helper.ts, se não for possível ler ou gravar a marca da tentativa, **não** recarregar e mostrar o painel de falha. Complementar com marcador na URL.
5. **(Baixa) Reduzir a janela de arquivos removidos.** Manter os assets do deploy anterior por algum tempo, ou publicar em duas fases, para que um HTML antigo ainda encontre o seu main-*.js.
6. **(Imediato, para o usuário)** No celular, limpar o cache do site no navegador normal e abrir /dashboard de novo.

## 9. Checklist de aceite

- [ ] /dashboard, /signin, /profile e /checklist respondem com Cache-Control: no-store, no-cache, must-revalidate.
- [ ] Com o main-*.js em 404, o splash é trocado pelo painel "Não foi possível iniciar o aplicativo" em até ~15 s, com opção de tentar de novo buscando HTML novo.
- [ ] Com HTML antigo em cache apontando para main inexistente, a página se recupera sozinha ou mostra o painel, sem ficar presa.
- [ ] Com chunk 404 e sessionStorage bloqueado, não há loop de recargas.
- [ ] /dashboard abre normalmente no celular, no navegador normal e no anônimo, depois de um deploy.
- [ ] Textos novos só em pt-BR, en-US e es-ES.

## 10. Perguntas abertas

- O navegador do celular do Leone estava com uma aba antiga de /dashboard restaurada, ou ele abriu o link do zero? Isso ajuda a explicar como o HTML antigo foi reaproveitado apesar do max-age=30.
- Houve mais de um deploy do frontend entre 02:01 e 02:48? O build local das 02:01 (main-WUMEUWMP.js) é diferente do publicado às 02:48 (main-S4AKXVKT.js).
