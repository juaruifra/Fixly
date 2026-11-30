const example = {
  service: {
    slug: 'limpieza_de_hogar',
    name: 'Limpieza de hogar',
    description: 'Limpieza doméstica',
    category: {
      name: 'Limpieza'
    },
    priceFrom: 40
  },
  variants: [
    {
      name: 'Básica',
      description: 'Limpieza general',
      duration: 120,
      price: 40
    }
  ]
};

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Fixly IA',
    version: '1.0.0'
  },
  paths: Object.fromEntries([
    'faq', 'chat', 'recommendations'
  ].map(kind => [
    `/api/ai/${kind}`, {
      post: {
        summary: {
          faq: 'Generar cinco preguntas y respuestas',
          chat: 'Responder una pregunta propia',
          recommendations: 'Generar tres recomendaciones'
        }[kind],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: [
                  'service', 'variants', ...(kind === 'chat'
                    ? [
                      'question', 'sessionId'
                    ]
                    : [])
                ],
                properties: {
                  service: {
                    type: 'object'
                  },
                  variants: {
                    type: 'array',
                    items: {
                      type: 'object'
                    }
                  },
                  ...(kind === 'chat'
                    ? {
                      question: {
                        type: 'string',
                        maxLength: 300
                      },
                      sessionId: {
                        type: 'string'
                      },
                      history: {
                        type: 'array',
                        items: {
                          type: 'object'
                        }
                      }
                    }
                    : {})
                }
              },
              example: {
                ...example,
                ...(kind === 'chat'
                  ? {
                    question: '¿Qué modalidad es más económica?',
                    sessionId: 'postman-session-12345',
                    history: []
                  }
                  : {})
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Resultado JSON'
          },
          400: {
            description: 'Entrada inválida'
          },
          429: {
            description: 'Límite alcanzado'
          },
          502: {
            description: 'Respuesta IA inválida'
          },
          503: {
            description: 'Proveedor no disponible'
          },
          504: {
            description: 'Tiempo agotado'
          }
        }
      }
    }
  ]))
};
export { example };
