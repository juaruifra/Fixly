import { Router } from 'express';

/** Registra únicamente las operaciones HTTP de este agente. */
export function createFaqRoutes(controller) {
  const router = Router();
  router.post('/faq', controller.generateQuestions);
  router.post('/chat', controller.answerQuestion);
  return router;
}
