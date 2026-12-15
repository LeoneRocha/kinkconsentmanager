import { HttpErrorResponse } from '@angular/common/http';

/** Código HTTP de erro de validação (422) do PUT do perfil. */
const UNPROCESSABLE_ENTITY = 422;

/** Retorna o texto sem espaços nas extremidades, ou `null` se não for string ou estiver vazio. */
function pickText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

/**
 * Extrai a mensagem já localizada pela API de um erro 422 do PUT do perfil
 * (`errors[0].description|message` ou `message`). Devolve `null` para outros erros ou sem mensagem.
 */
export function extractProfileValidationMessage(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== UNPROCESSABLE_ENTITY) {
    return null;
  }
  const body: unknown = error.error;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  const record = body as Record<string, unknown>;
  const errors = record['errors'];
  if (Array.isArray(errors) && errors.length > 0) {
    const first = errors[0] as Record<string, unknown> | null;
    if (first && typeof first === 'object') {
      const text = pickText(first['description'] ?? first['message'] ?? first['defaultMessage']);
      if (text) {
        return text;
      }
    }
  }
  return pickText(record['message']);
}
