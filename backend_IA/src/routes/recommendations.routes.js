import { Router } from 'express';

/** Registra únicamente las operaciones HTTP de este agente. */
export function createRecommendationsRoutes(controller) {
  const router = Router();
  router.post('/recommendations', controller.generateRecommendations);
  return router;
}
