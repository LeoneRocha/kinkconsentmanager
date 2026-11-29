/**
 * Remove barras finais sem regex (evita ReDoS / S5852 do Sonar).
 */
export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charAt(end - 1) === '/') {
    end -= 1;
  }
  return end === value.length ? value : value.slice(0, end);
}

/**
 * Remove barras iniciais e finais sem regex (evita ReDoS / S5852 do Sonar).
 */
export function trimSurroundingSlashes(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value.charAt(start) === '/') {
    start += 1;
  }
  while (end > start && value.charAt(end - 1) === '/') {
    end -= 1;
  }
  return start === 0 && end === value.length ? value : value.slice(start, end);
}

/**
 * Detecta URL absoluta http(s) sem regex com quantificadores aninhados.
 */
export function isAbsoluteHttpUrl(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.startsWith('https://') || lower.startsWith('http://');
}
