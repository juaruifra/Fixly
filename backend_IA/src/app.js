import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { readConfig } from './config/env.js';
import { swaggerSpec } from './config/swagger.js';
import { createProvider } from './services/provider.service.js';
import { createAiRuntime } from './services/ai-runtime.service.js';
import { createFaqService } from './services/faq.service.js';
import { createFaqController } from './controllers/faq.controller.js';
import { createRecommendationsService } from './services/recommendations.service.js';
import { createRecommendationsController } from './controllers/recommendations.controller.js';
import { createFaqRoutes } from './routes/faq.routes.js';
import { createRecommendationsRoutes } from './routes/recommendations.routes.js';
import { rateLimit } from './middlewares/rate-limit.middleware.js';

export function createApp(config = readConfig(), complete = createProvider(config)) {
  const app = express();

  // Confía en el API Gateway cuando la conexión procede de loopback.
  // Permite obtener la IP original del cliente mediante X-Forwarded-For.
  app.set('trust proxy', 'loopback');

  // Configuración común de seguridad y tamaño de entrada.
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({
    limit: '48kb'
  }));
  // Health permite verificar el arranque sin gastar tokens.
  app.get(
    '/health',
    (_req, res) => res.json({
      ok: true,
      app: 'Fixly IA',
      provider: config.provider,
      model: config.model,
      configured: Boolean(config.key)
    })
  );
  
  // Permite acceder a Swagger directamente desde el backend IA
  // o a través del API Gateway.
  app.use(
    ['/api/docs', '/api/ai/docs'],
    helmet({
      contentSecurityPolicy: {
        directives: {
          styleSrc: [
            "'self'", "'unsafe-inline'"
          ],
          upgradeInsecureRequests: null
        }
      }
    }),
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
  );

  // Una sola instancia de infraestructura para los dos agentes.
  const runtime = createAiRuntime(config, complete);
  const faqController = createFaqController(createFaqService(runtime));
  const recommendationsController = createRecommendationsController(
    createRecommendationsService(runtime)
  );

  // El límite HTTP se aplica una sola vez, antes de cualquiera de las rutas.
  app.use('/api/ai', rateLimit());
  app.use('/api/ai', createFaqRoutes(faqController));
  app.use('/api/ai', createRecommendationsRoutes(recommendationsController));
  // Las rutas desconocidas y los errores se gestionan centralmente.
  app.use((_req, res) => res.status(404).json({
    message: 'Ruta no encontrada.'
  }));
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({
      message: status === 500
        ? 'Error interno.'
        : err.type === 'entity.parse.failed'
          ? 'JSON inválido.'
          : err.type === 'entity.too.large' ? 'Petición demasiado grande.' : err.message
    });
  });
  return app;
}
