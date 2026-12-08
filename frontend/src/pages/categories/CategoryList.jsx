import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";

import DataTable from "@/components/common/DataTable";
import ErrorState from "@/components/common/ErrorState";
import Pagination from "@/components/common/Pagination";
import PageSizeSelector from "@/components/common/PageSizeSelector";
import { TableSkeleton } from "@/components/common/TableSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useCategories } from "@/hooks/useCategories";
import { usePaginatedCategories } from "@/hooks/usePaginatedCategories";
import { confirmServiceAction } from "@/utils/confirmAction";

const CATEGORY_FILTERS = [
  { value: "all", label: "Todas" },
  { value: "active", label: "Activas" },
  { value: "inactive", label: "Inactivas" },
  { value: "deleted", label: "Eliminadas" },
];

export default function CategoryList() {
  const location = useLocation();
  const paginated = usePaginatedCategories();
  const { filters, queryError, pageState, update, clear, refresh } = paginated;
  const [searchDraft, setSearchDraft] = useState(filters?.search ?? "");
  const {
    submitting,
    deleteCategory,
    restoreCategory,
    changeCategoryActive,
  } = useCategories();

  // El borrador de búsqueda se sincroniza al navegar atrás/adelante o cambiar URL.
  useEffect(() => {
    setSearchDraft(filters?.search ?? "");
  }, [location.search, filters?.search]);

  // Una navegación de URL durante el debounce cambia las dependencias y cancela
  // el temporizador, impidiendo que una búsqueda pendiente reescriba la ruta.
  useEffect(() => {
    if (!filters || queryError || searchDraft.trim() === filters.search) return undefined;
    const scheduledSearch = searchDraft.trim();
    const scheduledUrl = location.search;
    const timeout = setTimeout(() => {
      if (location.search === scheduledUrl) update({ search: scheduledSearch });
    }, 400);
    return () => clearTimeout(timeout);
  }, [filters?.search, location.search, queryError, searchDraft, update]);

  async function remove(category) {
    const confirmed = await confirmServiceAction({
      title: "Eliminar categoría",
      message: `¿Quieres eliminar “${category.name}”? No podrá eliminarse si conserva servicios no eliminados.`,
      confirmText: "Eliminar",
      danger: true,
    });
    if (confirmed && await deleteCategory(category._id)) refresh();
  }

  async function restore(category) {
    const confirmed = await confirmServiceAction({
      title: "Restaurar categoría",
      message: `¿Quieres restaurar “${category.name}”?`,
      confirmText: "Restaurar",
    });
    if (confirmed && await restoreCategory(category._id)) refresh();
  }

  function clearFilters() {
    setSearchDraft("");
    if (queryError || !filters) {
      clear();
      return;
    }
    update({ search: "", status: "all", limit: filters?.limit ?? 12, offset: 0 });
  }

  const returnTo = `${location.pathname}${location.search}`;

  const columns = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Nombre",
        cell: ({ row }) => (
          <div className="service-name-cell">
            <strong>{row.original.name}</strong>
            <span>{row.original.description || "Sin descripción."}</span>
          </div>
        ),
      },
      { accessorKey: "slug", header: "Slug" },
      {
        accessorKey: "serviceCount",
        header: "Servicios",
        cell: ({ getValue }) => getValue() ?? 0,
      },
      {
        accessorKey: "active",
        header: "Activa",
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <Switch
            checked={Boolean(row.original.active)}
            disabled={submitting || Boolean(row.original.deletedAt)}
            onCheckedChange={async (active) => {
              if (await changeCategoryActive(row.original._id, active)) refresh();
            }}
            aria-label={`${row.original.active ? "Desactivar" : "Activar"} ${row.original.name}`}
          />
        ),
      },
      {
        accessorKey: "deletedAt",
        header: "Eliminada",
        enableGlobalFilter: false,
        cell: ({ getValue }) => (
          <Badge variant="chip" tone={getValue() ? "danger" : "success"}>
            {getValue() ? "Sí" : "No"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "Acciones",
        enableGlobalFilter: false,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="service-table-actions">
            {row.original.deletedAt ? (
              <Button
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => restore(row.original)}
              >
                <RotateCcwIcon />
                Restaurar
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  nativeButton={false}
                  render={<Link to={`/categories/${row.original._id}/edit`} state={{ returnTo }} />}
                  aria-label={`Editar ${row.original.name}`}
                  title="Editar"
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={submitting}
                  onClick={() => remove(row.original)}
                  aria-label={`Eliminar ${row.original.name}`}
                  title="Eliminar"
                >
                  <Trash2Icon />
                </Button>
              </>
            )}
          </div>
        ),
      },
    ],
    [changeCategoryActive, refresh, remove, restore, returnTo, submitting],
  );

  const tableContent = pageState.status === "loading" ? (
    <TableSkeleton rows={6} columns={6} />
  ) : pageState.status === "error" ? (
    <ErrorState message={pageState.error} onRetry={refresh} />
  ) : (
    <DataTable
      manual
      ariaLabel="Tabla de categorías"
      columns={columns}
      data={pageState.page.items}
      emptyMessage="No hay categorías que coincidan."
      searchLabel="Buscar categorías"
      searchPlaceholder="Buscar categorías…"
      getRowClassName={(category) =>
        category.deletedAt
          ? "data-row-deleted"
          : !category.active
            ? "data-row-inactive"
            : undefined
      }
    />
  );

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Categorías</h1>
          <p className="muted">Organiza los servicios de Fixly.</p>
        </div>
        <Button nativeButton={false} render={<Link to="/categories/new" state={{ returnTo }} />}>
          <PlusIcon aria-hidden="true" />
          Crear categoría
        </Button>
      </div>

      {queryError ? (
        <ErrorState
          title="La dirección contiene filtros inválidos"
          message={queryError}
          onRetry={clearFilters}
        />
      ) : (
        <>
          <div className="category-list-toolbar">
            <label className="category-list-search">
              <span className="sr-only">Buscar categorías</span>
              <input
                type="search"
                value={searchDraft}
                maxLength={100}
                placeholder="Buscar categorías…"
                onChange={(event) => setSearchDraft(event.target.value)}
              />
            </label>
            <div className="service-record-filters" aria-label="Filtrar categorías por estado">
              {CATEGORY_FILTERS.map(({ value, label }) => (
                <Button
                  key={value}
                  variant={filters.status === value ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={filters.status === value}
                  onClick={() => update({ status: value })}
                >
                  {label}
                </Button>
              ))}
            </div>
            <PageSizeSelector
              value={filters.limit}
              onChange={(limit) => update({ limit, offset: 0 })}
            />
            {pageState.status === "ready" && (
              <span className="category-list-total">{pageState.page.total} categorías</span>
            )}
          </div>
          {tableContent}
          {pageState.status === "ready" && (
            <Pagination
              total={pageState.page.total}
              limit={filters.limit}
              offset={filters.offset}
              visibleCount={pageState.page.items.length}
              onOffsetChange={(offset) => update({ offset })}
              ariaLabel="Páginas de categorías"
            />
          )}
        </>
      )}

    </section>
  );
}