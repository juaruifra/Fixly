import swaggerJSDoc from "swagger-jsdoc";

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Fixly API",
      version: "1.0.0",
      description:
        "API REST de Fixly. Las rutas administrativas requieren Bearer JWT y rol ADMIN; el catálogo público permanece abierto.",
    },
    servers: [
      {
        // Utiliza el mismo origen desde el que se accede a Swagger,
        // salvo que se configure explícitamente otro servidor.
        url: process.env.SWAGGER_SERVER_URL || "/",
        description: "Servidor de la API",
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        Image: {
          type: "object",
          properties: {
            _id: { type: "string", format: "objectid" },
            entityType: {
              type: "string",
              enum: ["category", "service", "variant", "profile"],
            },
            entityId: { type: "string", format: "objectid" },
            url: { type: "string", format: "uri", maxLength: 2048 },
            alt: { type: "string", maxLength: 250 },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        ImageInput: {
          type: "object",
          additionalProperties: false,
          required: ["entityType", "entityId", "url", "alt"],
          properties: {
            entityType: {
              type: "string",
              enum: ["category", "service", "variant"],
              example: "service",
            },
            entityId: {
              type: "string",
              format: "objectid",
              example: "65a1b2c3d4e5f67890123456",
            },
            url: {
              type: "string",
              format: "uri",
              maxLength: 2048,
              description:
                "URL pública HTTP o HTTPS. Usa una dirección real; la API no comprueba su disponibilidad.",
            },
            alt: {
              type: "string",
              maxLength: 250,
              example: "Profesional realizando una reparación",
            },
          },
        },
        ImagePatchInput: {
          type: "object",
          additionalProperties: false,
          minProperties: 1,
          properties: {
            url: { type: "string", format: "uri", maxLength: 2048 },
            alt: { type: "string", maxLength: 250 },
          },
        },
        // Forma completa de una categoría tal como la devuelve la API.
        Category: {
          type: "object",
          properties: {
            _id: { type: "string" },
            name: { type: "string", example: "Fontanería" },
            serviceCount: {
              type: "integer",
              description:
                "Número de servicios asociados, incluidos los eliminados.",
            },
            description: {
              type: "string",
              example: "Reparaciones e instalaciones de fontanería.",
            },
            slug: { type: "string", example: "fontaneria" },
            active: { type: "boolean", example: true },
            deletedAt: {
              type: "string",
              format: "date-time",
              nullable: true,
              example: null,
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        // Campos que el cliente puede enviar al crear o editar una categoría.
        CategoryInput: {
          type: "object",
          description:
            "Campos editables de la categoría. El slug se genera desde name; deletedAt lo gestiona la API.",
          required: ["name"],
          properties: {
            name: { type: "string", example: "Fontanería" },
            description: {
              type: "string",
              example: "Reparaciones e instalaciones de fontanería.",
            },
            active: { type: "boolean", example: true },
            slug: { type: "string", readOnly: true, example: "fontaneria" },
            deletedAt: { type: "string", readOnly: true, nullable: true },
          },
        },
        Service: {
          type: "object",
          properties: {
            _id: { type: "string" },
            name: { type: "string", example: "Montaje de muebles" },
            category: { $ref: "#/components/schemas/Category" },
            description: {
              type: "string",
              example: "Montaje de muebles y estanterías a domicilio.",
            },
            active: { type: "boolean", example: true },
            deletedAt: {
              type: "string",
              format: "date-time",
              nullable: true,
              example: null,
            },
            status: {
              type: "string",
              enum: ["draft", "published", "paused", "discontinued"],
              example: "published",
            },
            slug: { type: "string", example: "montaje_de_muebles" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        ServiceInput: {
          type: "object",
          description:
            "Campos editables del servicio, incluido status. category recibe el ObjectId de una categoría. El slug se genera desde name y deletedAt lo gestiona la API. Para actualizar únicamente status puede usarse PATCH /api/services/{id}/status.",
          required: ["name", "category"],
          properties: {
            name: { type: "string", example: "Instalación de lámparas" },
            category: {
              type: "string",
              format: "objectid",
              example: "65a1b2c3d4e5f67890123456",
            },
            description: {
              type: "string",
              example: "Instalación o sustitución de lámparas de techo.",
            },
            active: { type: "boolean", example: true },
            slug: {
              type: "string",
              readOnly: true,
              example: "instalacion_de_lamparas",
            },
            status: {
              type: "string",
              enum: ["draft", "published", "paused", "discontinued"],
              example: "published",
            },
            deletedAt: {
              type: "string",
              format: "date-time",
              nullable: true,
              readOnly: true,
            },
          },
        },
        Variant: {
          type: "object",
          properties: {
            _id: { type: "string" },
            service: { $ref: "#/components/schemas/Service" },
            name: { type: "string", example: "Limpieza de 2 horas" },
            description: {
              type: "string",
              maxLength: 500,
              example: "Limpieza completa de cocina y baño.",
            },
            sku: { type: "string", example: "LIM-VIV-2H-001" },
            auto: { type: "boolean", example: true },
            price: { type: "number", minimum: 0, example: 80 },
            duration: { type: "integer", minimum: 1, example: 120 },
            active: { type: "boolean", example: true },
            status: {
              type: "string",
              enum: ["draft", "published", "paused", "discontinued"],
            },
            requiresBooking: { type: "boolean", example: false },
            deletedAt: {
              type: "string",
              format: "date-time",
              nullable: true,
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        VariantInput: {
          type: "object",
          required: ["service", "name", "price", "duration"],
          properties: {
            service: { type: "string", format: "objectid" },
            name: { type: "string", example: "Limpieza de 2 horas" },
            description: {
              type: "string",
              maxLength: 500,
              example: "Limpieza completa de cocina y baño.",
            },
            sku: {
              type: "string",
              description: "Se ignora cuando auto es true.",
              example: "LIM-VIV-2H-001",
            },
            auto: { type: "boolean", default: true },
            price: { type: "number", minimum: 0, example: 80 },
            duration: { type: "integer", minimum: 1, example: 120 },
            active: { type: "boolean", default: true },
            status: {
              type: "string",
              enum: ["draft", "published", "paused", "discontinued"],
              default: "published",
            },
            requiresBooking: { type: "boolean", default: false },
          },
        },
        Role: {
          type: "object",
          properties: {
            _id: { type: "string" },
            name: { type: "string", example: "CLIENT" },
            description: { type: "string" },
            active: { type: "boolean" },
            deletedAt: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        RoleInput: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string", example: "CLIENT" },
            description: { type: "string" },
            active: { type: "boolean", default: true },
          },
        },
        User: {
          type: "object",
          properties: {
            _id: { type: "string" },
            name: { type: "string", example: "Ana García" },
            email: { type: "string", format: "email" },
            role: { $ref: "#/components/schemas/Role" },
            defaultProfile: {
              type: "string",
              format: "objectid",
              nullable: true,
              description: "ID del perfil predeterminado; null si no hay selección.",
            },
            active: { type: "boolean" },
            deletedAt: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        UserAdminInput: {
          type: "object",
          required: ["name", "email", "password", "role"],
          properties: {
            name: { type: "string" },
            email: { type: "string", format: "email" },
            password: {
              type: "string",
              writeOnly: true,
              minLength: 8,
              description: "Al menos 8 caracteres; máximo 72 bytes UTF-8.",
            },
            role: { type: "string", format: "objectid" },
          },
        },
        Profile: {
          type: "object",
          properties: {
            id: { type: "string", format: "objectid" },
            name: { type: "string", maxLength: 120 },
            avatar: {
              type: "object",
              nullable: true,
              properties: {
                url: { type: "string", format: "uri", maxLength: 2048 },
                alt: { type: "string", maxLength: 250 },
              },
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        ProfileInput: {
          type: "object",
          required: ["name"],
          additionalProperties: false,
          properties: {
            name: { type: "string", maxLength: 120 },
          },
        },
        ProfileAvatarInput: {
          type: "object",
          additionalProperties: false,
          required: ["url", "alt"],
          properties: {
            url: { type: "string", format: "uri", maxLength: 2048 },
            alt: { type: "string", maxLength: 250 },
          },
        },
        AuthResponse: {
          type: "object",
          properties: {
            user: { $ref: "#/components/schemas/User" },
            token: {
              type: "string",
              description: "JWT firmado con jti único y tokenVersion del usuario.",
            },
          },
        },
        Worker: {
          type: "object",
          properties: {
            _id: { type: "string" },
            name: { type: "string" },
            email: { type: "string", format: "email" },
              phone: {
                type: "string",
                maxLength: 30,
                description:
                  "Opcional. Entre 7 y 15 dígitos; admite espacios, paréntesis, guiones y un + inicial.",
              },
            active: { type: "boolean" },
            deletedAt: { type: "string", format: "date-time", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        WorkerInput: {
          type: "object",
          required: ["name", "email"],
          properties: {
            name: { type: "string" },
            email: {
              type: "string",
              format: "email",
              maxLength: 254,
              example: "trabajador@fixly.local",
            },
              phone: {
                type: "string",
                maxLength: 30,
                description:
                  "Opcional. Entre 7 y 15 dígitos; admite espacios, paréntesis, guiones y un + inicial.",
              },
            active: { type: "boolean", default: true },
          },
        },
        CartItem: {
          type: "object",
          required: ["variant", "quantity"],
          properties: {
            variant: { $ref: "#/components/schemas/Variant" },
            quantity: { type: "integer", minimum: 1 },
          },
        },
        Cart: {
          type: "object",
          properties: {
            _id: { type: "string" },
            user: { type: "string", format: "objectid" },
            items: {
              type: "array",
              items: { $ref: "#/components/schemas/CartItem" },
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        OrderItem: {
          type: "object",
          properties: {
            _id: { type: "string" },
            variant: { type: "string", format: "objectid" },
            sku: { type: "string" },
            serviceName: { type: "string" },
            variantName: { type: "string" },
            price: { type: "number", minimum: 0 },
            duration: { type: "integer", minimum: 1 },
            quantity: { type: "integer", minimum: 1 },
            subtotal: { type: "number", minimum: 0 },
          },
        },
        Order: {
          type: "object",
          properties: {
            _id: { type: "string" },
            user: { type: "string", format: "objectid" },
            items: {
              type: "array",
              items: { $ref: "#/components/schemas/OrderItem" },
            },
            total: { type: "number", minimum: 0 },
            status: {
              type: "string",
              enum: ["pending", "confirmed", "cancelled", "completed"],
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
        },
        HomeCategory: {
          type: "object",
          required: ["name", "slug", "image"],
          properties: {
            name: { type: "string", example: "Fontanería" },
            slug: { type: "string", example: "fontaneria" },
            image: {
              type: "object",
              nullable: true,
              description: "Primera imagen de la categoría o null si no tiene.",
              required: ["url", "alt"],
              properties: {
                url: { type: "string", format: "uri", maxLength: 2048 },
                alt: { type: "string", maxLength: 250 },
              },
            },
          },
        },
        ShopCategoryOption: {
          type: "object",
          required: ["name", "slug"],
          properties: {
            name: { type: "string", example: "Fontanería" },
            slug: { type: "string", example: "fontaneria" },
          },
        },
        ShopServiceImage: {
          type: "object",
          nullable: true,
          required: ["url", "alt"],
          properties: {
            url: { type: "string", format: "uri", maxLength: 2048 },
            alt: { type: "string", maxLength: 250 },
          },
        },
        ShopServiceCategory: {
          type: "object",
          required: ["name", "slug"],
          properties: {
            name: { type: "string", example: "Limpieza" },
            slug: { type: "string", example: "limpieza" },
          },
        },
        ShopServiceCard: {
          type: "object",
          required: ["name", "slug", "description", "category", "image", "priceFrom"],
          properties: {
            name: { type: "string", example: "Limpieza de hogar" },
            slug: { type: "string", example: "limpieza_de_hogar" },
            description: {
              type: "string",
              nullable: true,
              example: "Limpieza de espacios domésticos.",
            },
            category: { $ref: "#/components/schemas/ShopServiceCategory" },
            image: { $ref: "#/components/schemas/ShopServiceImage" },
            priceFrom: { type: "number", minimum: 0, example: 25 },
          },
        },
        ShopGalleryImage: {
          type: "object",
          required: ["url", "alt"],
          properties: {
            url: { type: "string", format: "uri", maxLength: 2048 },
            alt: { type: "string", maxLength: 250 },
          },
        },
        ShopServiceDetail: {
          type: "object",
          required: ["name", "slug", "description", "category", "images", "priceFrom"],
          properties: {
            name: { type: "string", example: "Limpieza de hogar" },
            slug: { type: "string", example: "limpieza_de_hogar" },
            description: {
              type: "string",
              nullable: true,
              example: "Limpieza de espacios domésticos.",
            },
            category: { $ref: "#/components/schemas/ShopServiceCategory" },
            images: {
              type: "array",
              items: { $ref: "#/components/schemas/ShopGalleryImage" },
            },
            priceFrom: { type: "number", minimum: 0, example: 25 },
          },
        },
        ShopVariantOption: {
          type: "object",
          required: ["name", "description", "duration", "price", "image"],
          properties: {
            name: { type: "string", example: "Limpieza profunda" },
            description: {
              type: "string",
              nullable: true,
              maxLength: 500,
              example: "Eliminación de suciedad incrustada.",
            },
            duration: { type: "integer", minimum: 1, example: 180 },
            price: { type: "number", minimum: 0, example: 125 },
            image: { $ref: "#/components/schemas/ShopServiceImage" },
          },
        },
        ShopServicesPage: {
          type: "object",
          required: ["items", "total", "limit", "offset"],
          properties: {
            items: {
              type: "array",
              items: { $ref: "#/components/schemas/ShopServiceCard" },
            },
            total: { type: "integer", minimum: 0, example: 24 },
            limit: { type: "integer", minimum: 1, maximum: 50, example: 12 },
            offset: { type: "integer", minimum: 0, example: 0 },
          },
        },
        ShopFilterOptions: {
          type: "object",
          required: ["categories", "priceRange"],
          properties: {
            categories: {
              type: "array",
              description: "Todas las categorías elegibles, independientes de los filtros recibidos.",
              items: { $ref: "#/components/schemas/ShopCategoryOption" },
            },
            priceRange: {
              type: "object",
              required: ["min", "max"],
              properties: {
                min: { type: "number", minimum: 0, nullable: true, example: 15 },
                max: { type: "number", minimum: 0, nullable: true, example: 200 },
              },
            },
          },
        },
      },
    },
  },
  apis: ["./src/routes/*.js"],
};

export const swaggerSpec = swaggerJSDoc(options);

// Los endpoints públicos se mantienen abiertos; el resto de rutas del catálogo requieren ADMIN.
const publicCatalogPaths = new Set([
  "/api/home/categories",
  "/api/shop/filters",
  "/api/shop/services",
  "/api/shopDetail/services/{slug}",
  "/api/shopDetail/services/{slug}/variants",
  "/api/categories/available",
  "/api/categories/slug/{slug}",
  "/api/services/public",
  "/api/services/slug/{slug}",
  "/api/variants/public",
  "/api/images/public/entity/{entityType}/{entityId}",
]);

for (const [path, pathItem] of Object.entries(swaggerSpec.paths || {})) {
  if (!/^\/api\/(home|shop|shopDetail|categories|services|variants|images)(\/|$)/.test(path)) continue;
  if (publicCatalogPaths.has(path)) continue;

  for (const method of ["get", "post", "patch", "delete"]) {
    if (pathItem[method]) pathItem[method].security = [{ BearerAuth: [] }];
  }
}
