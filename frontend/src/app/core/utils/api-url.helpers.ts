import { trimTrailingSlashes } from './url-path.helpers';

function isStaticAssetUrl(url: string): boolean {
  return url.startsWith('./assets/') || url.startsWith('/assets/') || url.startsWith('assets/');
}

/**
 * Indica se a URL da requisição pertence à API configurada (exclui assets estáticos e i18n).
 */
export function isTargetApiUrl(url: string, apiBaseUrl: string): boolean {
  if (!url || isStaticAssetUrl(url)) {
    return false;
  }

  const normalizedBase = trimTrailingSlashes(apiBaseUrl.trim());
  if (normalizedBase.length > 0) {
    return (
      url === normalizedBase || url.startsWith(`${normalizedBase}/`) || url.startsWith('/api/')
    );
  }

  return url.startsWith('/api/') || url.startsWith('api/');
}
