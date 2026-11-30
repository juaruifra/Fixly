import { validateBody } from '../utils/validation.js';

/** Recibe HTTP, valida la entrada y delega al servicio; no llama directamente a la IA. */
export function createRecommendationsController(service) {
  /** Valida el contrato de recommendations y devuelve el resultado JSON. */
  async function generateRecommendations(req, res, next) {
    try {
      const input = validateBody(req.body, 'recommendations');
      const result = await service.generateRecommendations(input);
      res.json(result);
    } catch (error) {
      // El middleware central convierte el error en una respuesta HTTP.
      next(error);
    }
  }

  return { generateRecommendations };
}
