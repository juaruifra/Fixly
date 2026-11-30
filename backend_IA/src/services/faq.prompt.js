import { base } from './shared.prompt.js';

/** Instrucciones específicas de este agente y formato de salida solicitado. */
const tasks = {
  faq: 'Genera exactamente cinco preguntas distintas y útiles que puedas responder con los ' +
    'datos disponibles o consejos generales claramente identificados. Respuestas de máximo ' +
    '350 caracteres. Formato {"questions":[{"question":"...","answer":"..."}]}.',
  chat: 'Responde a la consulta actual considerando el historial solo como referencia. Si no ' +
    'está relacionada con el servicio, responde que solo puedes ayudar con ese servicio. ' +
    'Máximo 700 caracteres. Formato {"answer":"..."}.'
};

/** Separa las instrucciones del sistema de los datos enviados por el cliente. */
export function buildMessages(kind, input) {
  return [
    {
      role: 'system',
      content: `${base}\n${tasks[kind]}`
    }, {
      role: 'user',
      content: JSON.stringify({
        context: input.context,
        ...(kind === 'chat'
          ? {
            history: input.history,
            question: input.question
          }
          : {})
      })
    }
  ];
}
