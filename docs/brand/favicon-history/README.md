# Histórico do ícone da marca

Versões anteriores do `frontend/public/favicon.svg`, guardadas como backup. Ficam fora de `public/` para não serem publicadas.

| Arquivo | O que é |
| --- | --- |
| `favicon-v1-user-silhouette.svg` | Ícone original da branch: silhueta de usuário com chifres e cauda, sobre fundo escuro arredondado. |
| `favicon-32x32-v1-user-silhouette.png` | PNG 32×32 original da branch (silhueta de usuário), do `<link rel="icon" sizes="32x32">`. |
| `apple-touch-icon-v1-user-silhouette.png` | PNG 180×180 original da branch (silhueta de usuário), do `<link rel="apple-touch-icon">`. |
| `favicon-v1-user-silhouette.ico` | ICO original da branch (16, 32 e 48 px, silhueta de usuário). |
| `icon-192-v1-user-silhouette.png` e `icon-512-v1-user-silhouette.png` | Ícones do PWA originais da branch (silhueta de usuário). |
| `favicon-v2-devil-whip.svg` | Diabinho do loading com chicote, parado, com fundo transparente e o rosto alinhado ao título. |
| `favicon-v3-devil-trident.svg`, `.ico`, `favicon-32x32-v3-devil-trident.png`, `apple-touch-icon-v3-devil-trident.png`, `icon-192-v3-devil-trident.png` e `icon-512-v3-devil-trident.png` | Conjunto v3: diabinho com tridente parado (mesmo `viewBox` do `app-devil-figure variant="trident"`). PNG 32 e ICO com fundo transparente; iPhone e PWA com fundo escuro opaco. |
| `favicon-v4-sober-horns.svg`, `.ico`, `favicon-32x32-v4-sober-horns.png`, `apple-touch-icon-v4-sober-horns.png`, `icon-192-v4-sober-horns.png` e `icon-512-v4-sober-horns.png` | Conjunto v4: logo sóbrio, cabeça redonda com dois chifres, sem rosto, em `#e11d48`. iPhone e PWA com fundo escuro opaco. |
| `favicon-v5-silhouette-face.svg`, `.ico`, `favicon-32x32-v5-silhouette-face.png`, `apple-touch-icon-v5-silhouette-face.png`, `icon-192-v5-silhouette-face.png` e `icon-512-v5-silhouette-face.png` | Conjunto v5: silhueta da v1 com olhos e boca, sem caixa, borda nem aura, com fundo transparente em todos os formatos. |
| `devil-figure.component.v1-whip-only.angular-template.svg` | Template Angular do `app-devil-figure` antes da variante tridente (só chicote). Tem bindings do Angular, então não abre como SVG solto. |

O header e o rodapé usam `frontend/public/brand-mark.svg`, cópia da v3 (diabinho com tridente), separada do favicon. O favicon atual (v6) é a silhueta da v1 (pessoa com chifres e rabinho, mesmo degradê carmim) sem rosto, sem caixa, sem borda e sem aura. Todos os formatos têm fundo transparente: `favicon-32x32.png` e `favicon.ico` (16, 32 e 48 px) no quadro todo, `apple-touch-icon.png` (180×180) com o desenho em 80% e `icon-192.png`/`icon-512.png` (PWA, `maskable`) em 70%. O diabinho segue como mascote do app, não como logo.
