import mongoose from "mongoose";
import { categoryRepository } from "../repositories/category.repository.js";
import { AppError } from "../utils/app-error.js";
import { generateSlug } from "../utils/slug.util.js";
import { escapeSearchRegex, normalizeCatalogSearchText } from "../utils/catalog-search.util.js";

// Rechaza identificadores mal formados antes de consultar MongoDB.
function validateId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError("Invalid category id", 400);
  }
}

// Solo aceptamos campos editables; slug y deletedAt los controla el servidor.
function sanitizeInput(data, { requireName = false } = {}) {
  // El servicio valida también las llamadas que no vienen de una ruta HTTP.
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new AppError("Category data must be an object", 400);
  }

  const allowed = ["name", "description", "active"];
  const categoryData = Object.fromEntries(
    Object.entries(data).filter(([key]) => allowed.includes(key)),
  );

  // Crear exige nombre; al editar permitimos enviar solo los campos que cambian.
  if (requireName && !Object.hasOwn(categoryData, "name")) {
    throw new AppError("name is required", 400);
  }

  if (Object.hasOwn(categoryData, "name")) {
    // Quitamos espacios sobrantes y rechazamos nombres vacíos.
    if (typeof categoryData.name !== "string") {
      throw new AppError("name must be a string", 400);
    }
    categoryData.name = categoryData.name.trim();
    if (!categoryData.name) throw new AppError("name cannot be empty", 400);
  }

  if (Object.hasOwn(categoryData, "description")) {
    // La descripción puede faltar, pero no puede tener un tipo inesperado.
    if (typeof categoryData.description !== "string") {
      throw new AppError("description must be a string", 400);
    }
    categoryData.description = categoryData.description.trim();
  }

  // Solo aceptamos true o false para activar o desactivar la categoría.
  if (
    Object.hasOwn(categoryData, "active") &&
    typeof categoryData.active !== "boolean"
  ) {
    throw new AppError("active must be a boolean", 400);
  }

  return categoryData;
}

// Detecta la colisión del índice único de slug, incluso si dos altas coinciden.
function isSlugDuplicate(error) {
  return (
    error?.code === 11000 &&
    (error.keyPattern?.slug === 1 || error.message?.includes("slug_1"))
  );
}

// Busca un slug libre y añade un sufijo si ya existe, por ejemplo categoria_2.
async function createWithUniqueSlug(data) {
  const base = generateSlug(data.name) || "category";
  let suffix = 1;

  while (true) {
    const slug = suffix === 1 ? base : `${base}_${suffix}`;
    if (await categoryRepository.existsBySlug(slug)) {
      suffix += 1;
      continue;
    }

    try {
      return await categoryRepository.create({ ...data, slug });
    } catch (error) {
      if (!isSlugDuplicate(error)) throw error;
      suffix += 1;
    }
  }
}

// Recupera la categoría o responde con el error 404 usado por la API.
async function getExistingOrThrow(id) {
  const category = await categoryRepository.findById(id);
  if (!category) throw new AppError("Category not found", 404);
  return category;
}

export const categoryService = {
  listPaginated: (rawParams) => {
    if (rawParams === null || typeof rawParams !== "object" || Array.isArray(rawParams)) {
      throw new AppError("Query parameters must be an object", 400);
    }

    const allowedKeys = new Set(["search", "status", "limit", "offset"]);
    const unexpected = Object.keys(rawParams).find((key) => !allowedKeys.has(key));
    if (unexpected) throw new AppError(`Unexpected query parameter: ${unexpected}`, 400);

    for (const key of ["search", "status", "limit", "offset"]) {
      if (rawParams[key] !== undefined && typeof rawParams[key] !== "string") {
        throw new AppError(`${key} must be provided once as a string`, 400);
      }
    }

    const search = rawParams.search === undefined
      ? ""
      : normalizeCatalogSearchText(rawParams.search.trim());
    if ([...search].length > 100) {
      throw new AppError("search must be at most 100 characters", 400);
    }

    const status = rawParams.status ?? "all";
    if (!["all", "active", "inactive", "deleted"].includes(status)) {
      throw new AppError("Invalid category status", 400);
    }

    const limit = rawParams.limit === undefined ? 12 : Number(rawParams.limit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      throw new AppError("limit must be an integer between 1 and 50", 400);
    }

    const offset = rawParams.offset === undefined ? 0 : Number(rawParams.offset);
    if (!Number.isSafeInteger(offset) || offset < 0) {
      throw new AppError("offset must be a non-negative safe integer", 400);
    }

    return categoryRepository.findPaginated({
      search,
      searchRegex: search ? escapeSearchRegex(search) : null,
      status,
      limit,
      offset,
    });
  },
  // El repositorio construye la consulta con los filtros administrativos.
  list: (filters) => categoryRepository.findAll(filters),
  // Esta lista se reserva para asignar categorías a servicios nuevos.
  listAvailable: () => categoryRepository.findAvailable(),
  // La web usa el slug en la URL y solo puede abrir categorías disponibles.
  async getAvailableBySlug(slug) {
    const category = await categoryRepository.findAvailableBySlug(slug);
    if (!category) throw new AppError("Category not found", 404);
    return category;
  },
  async getById(id) {
    validateId(id);
    return getExistingOrThrow(id);
  },
  create: (data) =>
    createWithUniqueSlug(sanitizeInput(data, { requireName: true })),
  async update(id, data) {
    validateId(id);
    const updates = sanitizeInput(data);
    if (updates.name !== undefined) {
      updates.searchText = normalizeCatalogSearchText(updates.name);
    }
    const category = await categoryRepository.updateById(id, updates);
    if (category) return category;

    // updateById solo modifica categorías no eliminadas.
    const existing = await getExistingOrThrow(id);
    if (existing.deletedAt != null) {
      throw new AppError(
        "Cannot edit a deleted category. Restore it before editing.",
        409,
      );
    }
    throw new AppError("Category not found", 404);
  },
  async remove(id) {
    validateId(id);

    const existing = await getExistingOrThrow(id);
    if (existing.deletedAt != null) {
      throw new AppError("Category is already deleted", 409);
    }

    // Solo los servicios no eliminados impiden la restricción de borrado.
    const serviceCount =
      await categoryRepository.countActiveServicesByCategory(id);
    if (serviceCount > 0) {
      throw new AppError(
        `Cannot delete category while ${serviceCount} services are associated with it.`,
        409,
      );
    }

    const category = await categoryRepository.softDeleteById(id, new Date());
    if (category) return;

    throw new AppError("Category could not be deleted", 409);
  },
  async restore(id) {
    validateId(id);
    const category = await categoryRepository.restoreById(id);
    if (category) return category;

    const existing = await getExistingOrThrow(id);
    if (existing.deletedAt == null) {
      throw new AppError("Category is not deleted", 409);
    }
    throw new AppError("Category could not be restored", 409);
  },
  async setActive(id, active) {
    validateId(id);
    // El servicio mantiene esta comprobación aunque la ruta ya la realice.
    if (typeof active !== "boolean") {
      throw new AppError("active must be a boolean", 400);
    }
    const category = await categoryRepository.setActiveById(id, active);
    if (category) return category;

    const existing = await getExistingOrThrow(id);
    if (existing.deletedAt != null) {
      throw new AppError(
        "Cannot edit a deleted category. Restore it before editing.",
        409,
      );
    }
    throw new AppError("Category not found", 404);
  },
};