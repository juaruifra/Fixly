
// Prepara los datos comerciales que necesitan los agentes de IA.
// Recibe el detalle del servicio y sus variantes disponibles.
export function buildAiContext(detail, variants) {
  return {
    service: {
      slug: detail.slug,
      name: detail.name,
      description: detail.description ?? "",
      category: {
        name: detail.category.name,
      },
      priceFrom: detail.priceFrom,
    },

    // Enviamos únicamente los campos necesarios de cada variante.
    // No incluimos imágenes ni otros datos ajenos a la consulta.
    variants: variants.map((variant) => ({
      name: variant.name,
      description: variant.description ?? "",
      duration: variant.duration,
      price: variant.price,
    })),
  };
}
