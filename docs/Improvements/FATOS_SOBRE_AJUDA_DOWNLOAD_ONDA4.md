# Onda 4 (B4 Sobre, B5 Ajuda, B7 Download): fatos conferidos no código (18/12/2026)

Levantamento do `arquiteto`, somente leitura. V = confere, F = falso ou enganoso, I = não confirmável no código. Não contradiz [FATOS_PRIVACIDADE_ONDA1.md](done/RevisaoInstitucional/FATOS_PRIVACIDADE_ONDA1.md).

## 1. Pontos que mudam o conteúdo

1. **D5 no Sobre:** `aboutToolsBody` diz "sim/talvez/não". A escala tem 6 níveis (ver [FATOS_LANDING_SEO_ONDA3.md](done/RevisaoInstitucional/FATOS_LANDING_SEO_ONDA3.md)).
2. **"Links protegidos" (Sobre) e "link seguro" (Ajuda):** o link é somente leitura e qualquer pessoa com o endereço vê, sem conta e sem senha. A proteção por senha (feature `ProtecaoCompartilhamentoExportacao`) está em 0%. Dizer o efeito real.
3. **Download:** "Apps nativos em breve", botões "Download para Android/iOS" desabilitados com "Em breve" e a seção "O que as pessoas descobrem" (4 cartões com 5 estrelas, "Avaliações reais das lojas…", "App Store e Google Play") não têm plano documentado. Risco parecido com o D6.
4. **Instalação:** só existe app web instalável pelo navegador (`site.webmanifest`, `display: standalone`). O botão dispara a instalação só no Chrome e no Edge (`beforeinstallprompt`, `pwa-install.service.ts`). Não há instrução para iPhone (Safari).
5. **Não existe service worker nem modo offline.** Nenhum texto pode prometer "funciona sem internet".
6. **Ajuda promete "futuras novidades, como checklists e contratos personalizados":** é roadmap (`docs/README.md:171-178`), sem prazo.
7. **Temas:** o código tem 4 (`sober`, `light`, `dark-mono`, `dark-red`); o `docs/README.md:78` diz 3. Não citar número.
8. **Modos de preenchimento:** 4 (Rápido, Guiado/Por etapas, Clássico, Visão Completa). Usar os nomes da tela.
9. **Salvamento:** sem conta, só no aparelho; com conta, salvamento on-line ligado por padrão, com interruptor; desligar não apaga o que já foi salvo.
10. **Exportar:** "Baixar em imagem", "Baixar PDF", "Imprimir", "Baixar Excel", "Baixar CSV", "Exportar JSON", "Importar JSON". Tudo gerado no aparelho. Link: só com conta, checklist salvo on-line e completo. Botões "Gerar novo link" (apaga o anterior no plano grátis) e "Excluir link". Validade: 1, 7, 30, 60, 90 dias, data própria ou "Sem expiração".
11. **Ativação e recuperação:** link de ativação (24 h na configuração) e senha temporária (30 min na configuração) só valem para contas criadas com e-mail. Contas Google/Microsoft não têm e-mail nem senha.

## 2. Chaves

### Sobre (`pages/info/about`, 13 chaves)

| Chave | Status | Observação |
|---|---|---|
| `aboutPageTitle` | V | Marca correta |
| `aboutPageSubtitle` | V | "Acordos": contrato é roadmap; evitar como produto entregue |
| `aboutMissionBody` | V | Frase única com ~45 palavras; "threads" é estrangeirismo |
| `aboutToolsBody` | **F (D5) e parcial** | Escala, "links protegidos", "sincronização opcional" (com conta, vem ligada por padrão) |
| `aboutPracticeBody` | V | "Painel" vs "Dashboard" na interface; "ajuda a manter confiança ao longo do tempo" é promessa de resultado: suavizar |
| `aboutClosing`, `aboutSeeLandingCta`, `aboutSeeHelpCta` | V | — |
| `aboutSeePrivacyCta` | V | Padronizar maiúsculas com a Ajuda ("Ler Política de Privacidade") |
| `aboutMeetMascotCta` | V | Só `aria-label`/`title` do botão-coração; manter curto |

Renderização: template fixo, chave a chave. **O spec `about-page.component.spec.ts` lê o JSON real** com `toContain`: mudar o texto é seguro; não remover nem renomear chaves.

### Ajuda (`pages/info/help`, 16 chaves)

| Chave | Status | Observação |
|---|---|---|
| `helpPageSubtitle` | V | "Tudo o que você precisa" é absoluto |
| `helpSecFillBody` | V com ressalva | Falta o interruptor do salvamento on-line; "protege na nuvem" → "salvo na sua conta" (o servidor consegue abrir) |
| `helpSecAccountBody` | V parcial | "Seguro" (link) e "checklists e contratos personalizados" (roadmap) |
| `helpSecRecoveryBody` | V para e-mail | Não vale para Google/Microsoft |
| `helpSecShareBody` | V parcial | Faltam CSV e imprimir; "renovado/cancelado" → "Gerar novo link"/"Excluir link" |
| `helpSecA11yBody` | V | Já simplificado; falta "reduzir animações" |
| `helpSecContactBody`, `helpSecContactEmailCta` | V | E-mail mostrado pelo componente; o formulário Tally + Notion não é citado |

Renderização: lista fixa no TS (5 seções) mais o card de contato. Spec usa textos inline (conta 6 cartões). Seção nova exige TS, HTML, spec e chaves.

### Download (`pages/download`, 16 chaves)

| Chave | Status | Observação |
|---|---|---|
| `downloadPageTitle` | V | Usada no `<h1>` e como rótulo da lista |
| `downloadPageLead` | I/F parcial | "Apps nativos em breve" sem plano; só cita Chrome |
| `downloadIosLabel`, `downloadAndroidLabel`, `downloadComingSoon` | I | Botões desabilitados; "Em breve" usado em 3 lugares |
| `downloadCompatLabel` | V, jargão | "Instalar modo compatibilidade" → algo como "Instalar o app pelo navegador" |
| `downloadCompatMeta`, `downloadCompatBody` | V parcial | Só Chrome; não prometer offline |
| `downloadChromeHint*` | I | Nomes dos itens de menu variam por versão |
| `downloadAlreadyInstalled`, `downloadInstallAccepted` | V | — |
| `downloadReviewsTitle`, `downloadReviewsLead`, `downloadReviewsPlaceholderMeta` | F/I | Avaliações que não existem; lojas onde o app não está |

Renderização: template fixo. Spec usa textos inline. Remover seções ou adicionar passos para iPhone exige HTML, TS e spec.

## 3. Jargão a trocar

pt-BR: "sincronização/sincronizar", "nuvem" (só como apoio), "armazenamento local", "mapeamento", "threads", "performance", "links protegidos", "link seguro", "renovado", "cancelado", "Download", "modo compatibilidade". en-US: "sync", "on-device", "compatibility mode", "protected links". es-ES: "llenado" (América Latina) → "relleno"; "mapeo", "lío", "Descargar".

## 4. Perguntas pendentes ao PO

1. Download: remover "Apps nativos em breve" e os botões Android/iOS, ou manter sem prazo?
2. Download: retirar a seção de avaliações ou só reescrever?
3. Download: acrescentar instrução para iPhone (exige chave nova, HTML e spec)?
4. Download: trocar "Instalar modo compatibilidade" por "Instalar o app pelo navegador" nas 3 culturas?
5. Sobre e Ajuda: remover "futuras novidades" ou dizer "estamos planejando", sem prazo?
6. Ajuda: criar seções novas (apagar conta, login Google/Microsoft, perfil, formulário de suporte)?
7. Ajuda: citar "24 horas" e "30 minutos"?
8. "Painel" ou "Dashboard"?
9. Temas: evitar o número e atualizar o `docs/README.md` depois?
