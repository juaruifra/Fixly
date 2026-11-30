import { base } from './shared.prompt.js';

/**
 * El asesor ayuda a tomar decisiones, no crea nuevas ofertas comerciales.
 * Si solo hay una variante, puede dar consejos sobre preparación y dudas
 * que conviene resolver, sin fingir que existen otras modalidades.
 */
const task = [
  'Genera exactamente tres recomendaciones útiles y diferentes entre sí.',
  'Ayuda a elegir una variante real, organizar el tiempo o preparar el servicio.',
  'Si hay varias variantes, compara únicamente sus diferencias documentadas.',
  'Si solo hay una variante, no inventes planes, paquetes ni otras modalidades.',
  'Puedes sugerir qué confirmar antes de contratar o cómo prepararse de forma segura.',
  'Identifica los consejos generales como orientativos en su descripción.',
  'No sugieras plazos numéricos, requisitos ni garantías que no estén documentados.',
  'Si falta el plazo de reserva, aconseja confirmar la disponibilidad sin fijar horas.',
  'No conviertas el mismo precio o duración en tres recomendaciones repetidas.',
  'Evita publicidad vacía, superlativos y afirmaciones sin respaldo en el contexto.',
  'Usa títulos breves y descripciones naturales de máximo 350 caracteres.',
  'Formato: {"recommendations":[{"title":"...","description":"..."}]}.'
].join('\n');

/**
 * Prepara los mensajes del asesor sin incluir historial ni preguntas de chat.
 * @param {string} kind - Identificador de la tarea de recomendaciones.
 * @param {object} input - Contexto comercial validado por el controlador.
 * @returns {Array<object>} Instrucciones y datos separados.
 */
export function buildMessages(kind, input) {
  return [
    { role: 'system', content: `${base}\n${task}` },
    { role: 'user', content: JSON.stringify({ context: input.context }) }
  ];
}
