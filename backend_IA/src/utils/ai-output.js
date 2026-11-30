import { AppError } from './app-error.js';

/** Convierte texto del modelo en JSON, tolerando un bloque Markdown exterior. */
export function parseJson(raw) {
  try {
    return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    throw new AppError('La IA devolvió JSON inválido.', 502, true);
  }
}

/** La estructura inválida es un fallo del proveedor, no del cliente HTTP. */
export function invalid() {
  throw new AppError('La IA devolvió una estructura inesperada.', 502, true);
}

export function text(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    invalid();
  }
  // Ajustamos únicamente la presentación del símbolo, sin cambiar el importe.
  // No intentamos deducir si la cifra es verdadera o pertenece al catálogo.
  return value.trim().replace(/€[ \t\u00a0\u202f]*(\d+(?:[.,]\d+)*)/g, '$1 €');
}

/** Comprueba cantidad exacta, campos permitidos y títulos/preguntas distintos. */
export function validateItems(items, count, first, second) {
  if (!Array.isArray(items) || items.length !== count) {
    invalid();
  }
  const result = items.map(item => ({
    [first]: text(item?.[first], 200),
    [second]: text(item?.[second], 600)
  }));
  if (new Set(result.map(item => item[first].toLowerCase())).size !== count) {
    invalid();
  }
  return result;
}
