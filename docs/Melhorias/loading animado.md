Prompt para o Claude Code: novo loading animado (Kink Consent Manager)


Contexto
Você está no repositório do Kink Consent Manager (site kinkconsentmanager.com). Quero substituir o indicador de loading atual do frontend por uma animação temática, leve e acessível. Identidade visual: fundo escuro #0f172a, vermelho #dc2626, claro #f8fafc. Público adulto, tom BDSM/kink elegante e bem-humorado, sem nudez nem nada explícito.

Passo 1: investigar antes de mudar
- Encontre TODOS os pontos onde existe loading: o carregamento inicial (index.html/splash, antes do bundle JS), o fallback de rotas lazy (Suspense ou equivalente) e os spinners de botões e chamadas à API.
- Me mostre a lista com os caminhos dos arquivos e o plano antes de editar.
- Atenção: já houve um bug de tela preta no carregamento mobile (veja docs/bug/ANALISE_TELA_PRETA_CARREGAMENTO_MOBILE.md). O novo loading não pode piorar isso. O splash inicial deve aparecer mesmo antes do JS carregar, então use HTML + CSS inline no index.html, sem depender do framework.

Passo 2: criar um componente de loading com duas variantes, selecionáveis por prop ou config
Variante A, "Diabinho do chicote" (padrão):
- Um boneco em SVG de traço simples (estilo stick figure arredondado, linha #f8fafc): cabeça com dois chifres pequenos vermelhos, corpo, braços e pernas, e uma cauda de diabo com ponta em seta, vermelha.
- Loop de cerca de 1,6 s: o braço do chicote sobe por trás da cabeça, desce num arco rápido, e o chicote (um path curvo) se estica e "estala" na ponta.
- O estalo é um flash curto na ponta (círculo vermelho escalando de 0 a 1 com opacidade 1 a 0) mais 3 ou 4 linhas de impacto radiais.
- Detalhes secundários: a cauda balança suavemente e o corpo dá um pequeno "quique" no estalo.
- Abaixo, o texto opcional "Carregando…" (i18n) com três pontinhos animados.

Variante B, "Abstrata":
- Um chicote/corda em SVG que desenha um laço com stroke-dasharray/stroke-dashoffset, se aperta num nó e estala, com o mesmo flash vermelho. Depois desfaz e repete.
- Alternativa aceitável: algemas/anéis entrelaçados pulsando.

Requisitos técnicos
- Apenas SVG inline + CSS (keyframes). Sem bibliotecas novas (nada de Lottie, GSAP ou framer-motion) e sem imagens externas.
- Animar só transform e opacity (e stroke-dashoffset na variante B), para rodar fluido em celular fraco. Use transform-origin correto nos membros (ombro, quadril, base da cauda).
- Tamanho total do componente abaixo de 6 KB.
- Acessibilidade: role="status", aria-live="polite" e texto acessível "Carregando" traduzido. Com @media (prefers-reduced-motion: reduce), mostre o boneco parado com um pulso de opacidade bem sutil, ou estático.
- i18n: o texto precisa existir nos três idiomas do sistema, e SÓ neles: pt-BR "Carregando…", en-US "Loading…", es-ES "Cargando…". Siga o padrão de i18n que já existe no projeto.
- Responsivo: ~96 px no mobile e ~128 px no desktop, centralizado, com fundo #0f172a para evitar flash branco.
- O spinner pequeno de botões pode continuar simples: crie uma versão mini (só a ponta do chicote estalando, 16 a 20 px) ou mantenha o atual. Me diga o que você recomenda.
- Arquivos em UTF-8 sem BOM, conferindo os acentos.

Passo 3: integrar
- Use o componente no fallback de rotas e nos estados de carregamento de página.
- Coloque a versão HTML/CSS equivalente da variante A no splash do index.html e remova o splash assim que o app montar.
- Não altere lógica de negócio, rotas nem API.

Passo 4: validar
- Rode o build e os testes afetados. Se houver testes de snapshot ou de UI do loading, atualize-os.
- Não rode fluxos que enviem e-mail.
- Me entregue: a lista de arquivos alterados, o tamanho final do SVG/CSS, e como testar no celular (incluindo prefers-reduced-motion).

Regras
- NÃO faça commit, push nem PR. Eu reviso e commito.
- Não imprima segredos nem abra arquivos de credenciais.
- Se tiver dúvida de design, siga a variante A como padrão e anote as alternativas.