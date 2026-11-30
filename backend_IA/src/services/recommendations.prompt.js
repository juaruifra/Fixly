import { base } from './shared.prompt.js';

/** Instrucciones específicas de este agente y formato de salida solicitado. */
const tasks = {
  recommendations: 'Genera exactamente tres recomendaciones distintas para elegir o preparar este ' +
    'servicio, usando las variantes reales cuando proceda. Título breve y descripción de ' +
    'máximo 350 caracteres. Formato ' +
    '{"recommendations":[{"title":"...","description":"..."}]}.'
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
