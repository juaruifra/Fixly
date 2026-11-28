const allowedKeys = new Set(["search", "status", "limit", "offset"]);
const statuses = new Set(["all", "active", "inactive", "deleted"]);

/**
 * Lee filtros administrativos de la URL y aplica defaults antes de pedir datos.
 *
 * @param {URLSearchParams} params - Parámetros de la ruta actual.
 * @returns {{search:string,status:string,limit:number,offset:number}} Filtros válidos.
 * @throws {Error} Cuando la URL contiene claves, valores repetidos o rangos inválidos.
 */
export function parseCategoryListQuery(params) {
  for (const key of params.keys()) {
    if (!allowedKeys.has(key) || params.getAll(key).length !== 1) {
      throw new Error("La dirección contiene parámetros desconocidos o repetidos.");
    }
  }

  const search = (params.get("search") ?? "").trim();
  if ([...search].length > 100) throw new Error("La búsqueda no puede superar 100 caracteres.");

  const status = params.get("status") ?? "all";
  if (!statuses.has(status)) throw new Error("El estado de categoría no es válido.");

  const limit = params.has("limit") ? Number(params.get("limit")) : 12;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    throw new Error("El límite debe estar entre 1 y 50.");
  }

  const offset = params.has("offset") ? Number(params.get("offset")) : 0;
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new Error("El offset debe ser un entero no negativo.");
  }

  return { search, status, limit, offset };
}

/**
 * Copia la query y aplica cambios; filtros/limit reinician la página salvo que
 * el llamador indique offset de forma expresa.
 *
 * @param {URLSearchParams} current - Query actual.
 * @param {Object} changes - Filtros que se reemplazarán.
 * @returns {URLSearchParams} Query nueva, sin mutar la original.
 */
export function updateCategoryListQuery(current, changes) {
  const next = new URLSearchParams(current);
  if (!Object.hasOwn(changes, "offset")) next.delete("offset");
  for (const [key, value] of Object.entries(changes)) {
    const text = String(value ?? "");
    if (text === "" || (key === "status" && text === "all") || (key === "limit" && text === "12") || (key === "offset" && text === "0")) {
      next.delete(key);
    } else {
      next.set(key, text);
    }
  }
  return next;
}
