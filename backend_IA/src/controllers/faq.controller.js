import { validateBody } from '../utils/validation.js';

/** Recibe HTTP, valida la entrada y delega al servicio; no llama directamente a la IA. */
export function createFaqController(service) {
  /** Valida el contrato de faq y devuelve el resultado JSON. */
  async function generateQuestions(req, res, next) {
    try {
      const input = validateBody(req.body, 'faq');
      const result = await service.generateQuestions(input);
      res.json(result);
    } catch (error) {
      // El middleware central convierte el error en una respuesta HTTP.
      next(error);
    }
  }

  /** Valida el contrato de chat y devuelve el resultado JSON. */
  async function answerQuestion(req, res, next) {
    try {
      const input = validateBody(req.body, 'chat');
      const result = await service.answerQuestion(input);
      res.json(result);
    } catch (error) {
      // El middleware central convierte el error en una respuesta HTTP.
      next(error);
    }
  }

  return { generateQuestions, answerQuestion };
}
