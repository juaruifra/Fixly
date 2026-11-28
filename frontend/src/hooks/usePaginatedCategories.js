import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { getPaginatedCategories } from "@/services/categoryService";
import { parseCategoryListQuery, updateCategoryListQuery } from "@/features/categories/categoryListQuery";

/**
 * Obtiene páginas administrativas de categorías desde los filtros de URL.
 * Mantiene esta respuesta independiente del listado completo de AppProvider.
 *
 * @returns {Object} Filtros, estado de página, error de URL, update, clear y refresh.
 */
export function usePaginatedCategories() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [state, setState] = useState({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const queryString = searchParams.toString();
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;
  let filters;
  let queryError = "";

  try {
    filters = parseCategoryListQuery(searchParams);
  } catch (error) {
    queryError = error.message;
  }

  const requestKey = filters ? JSON.stringify(filters) : null;

  useEffect(() => {
    if (requestKey === null) return undefined;
    const controller = new AbortController();
    const params = JSON.parse(requestKey);
    setState({ key: requestKey, status: "loading" });

    getPaginatedCategories(params, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        if (page.total > 0 && params.offset >= page.total) {
          const lastOffset = Math.floor((page.total - 1) / params.limit) * params.limit;
          setSearchParams(updateCategoryListQuery(searchParamsRef.current, { offset: lastOffset }));
          return;
        }
        setState({ key: requestKey, status: "ready", page });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key: requestKey, status: "error", error: error.message });
      });

    return () => controller.abort();
  }, [requestKey, attempt, queryString, setSearchParams]);

  const update = useCallback((changes) => {
    setSearchParams(updateCategoryListQuery(searchParams, changes));
  }, [searchParams, setSearchParams]);
  const clear = useCallback(() => setSearchParams(new URLSearchParams()), [setSearchParams]);
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);

  return {
    filters,
    queryError,
    pageState: state.key === requestKey ? state : { status: "loading" },
    update,
    clear,
    refresh,
  };
}
