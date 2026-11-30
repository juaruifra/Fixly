import { buildMessages } from './faq.prompt.js';
import { parseJson, text, validateItems } from '../utils/ai-output.js';

/** Valida cinco preguntas y respuestas; no certifica su veracidad semántica. */
export function parseFaq(raw) {
  return { questions: validateItems(parseJson(raw)?.questions, 5, 'question', 'answer') };
}

/** El chat devuelve exclusivamente texto, nunca instrucciones ejecutables. */
export function parseChat(raw) {
  return { answer: text(parseJson(raw)?.answer, 1000) };
}

/** Agente FAQ: genera preguntas sugeridas y responde consultas personalizadas. */
export function createFaqService(runtime) {
  // Las cinco respuestas se generan juntas y se guardan en caché.
  function generateQuestions(input) {
    return runtime.generate({
      kind: 'faq',
      input,
      messages: buildMessages('faq', input),
      maxTokens: 1800,
      // Solo se guardan respuestas con estructura válida.
      parse: parseFaq
    });
  }

  // El historial llega validado desde el controlador; no se persiste en servidor.
  function answerQuestion(input) {
    return runtime.generate({
      kind: 'chat',
      input,
      messages: buildMessages('chat', input),
      maxTokens: 800,
      parse: parseChat,
      cacheable: false
    });
  }

  return { generateQuestions, answerQuestion };
}
