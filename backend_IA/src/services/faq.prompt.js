import { base } from './shared.prompt.js';

/**
 * El mismo agente tiene dos tareas: preparar cinco preguntas frecuentes
 * y responder las consultas personalizadas del cliente.
 * Cada tarea conserva el formato JSON que espera su servicio.
 */
const tasks = {
  faq: [
    'Genera exactamente cinco preguntas frecuentes distintas con sus respuestas.',
    'Formula preguntas que haría una persona antes de contratar el servicio.',
    'Prioriza alcance, precio, duración, elección de variante y preparación.',
    'Evita preguntas sobre nombres de categorías o datos internos del catálogo.',
    'No repitas la misma información como si fueran preguntas diferentes.',
    'Si hay una sola variante, no inventes otras para poder compararlas.',
    'Si faltan datos, puedes explicar qué conviene confirmar antes de contratar.',
    'Responde con frases naturales y completas, de máximo 350 caracteres.',
    'Formato: {"questions":[{"question":"...","answer":"..."}]}.'
  ].join('\n'),
  chat: [
    'Responde a la pregunta actual con una frase completa, clara y concisa.',
    'Usa el historial para resolver referencias como «esa opción» o «¿y cuánto dura?».',
    'Si el historial contradice el contexto, da prioridad a los datos del contexto.',
    'Si la referencia es ambigua, pide una aclaración relacionada con el servicio.',
    'Si la consulta es ajena al servicio, explica amablemente que solo puedes',
    'ayudar con el servicio actual y ofrece volver a ese tema.',
    'No respondas únicamente con una cifra ni inventes datos que falten.',
    'Si falta información, responde que no consta y sugiere confirmarla.',
    'No conviertas una pregunta del cliente en un hecho del catálogo.',
    'Máximo 700 caracteres. Formato: {"answer":"..."}.'
  ].join('\n')
};

/**
 * Construye los mensajes que se envían al proveedor de IA.
 * @param {string} kind - Tarea del agente: faq o chat.
 * @param {object} input - Contexto validado y, en el chat, pregunta e historial.
 * @returns {Array<object>} Mensajes de sistema y usuario separados.
 */
export function buildMessages(kind, input) {
  const data = { context: input.context };

  // Las FAQ no necesitan información de una conversación previa.
  if (kind === 'chat') {
    data.history = input.history;
    data.question = input.question;
  }

  return [
    { role: 'system', content: `${base}\n${tasks[kind]}` },
    { role: 'user', content: JSON.stringify(data) }
  ];
}
