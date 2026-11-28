import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import ErrorState from "@/components/common/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import CategoryForm from "@/features/categories/components/CategoryForm";
import { useCategories } from "@/hooks/useCategories";

export default function CategoryEdit() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = location.state?.returnTo || "/categories";
  const [category, setCategory] = useState(null);
  const { getCategoryById, updateCategory, loading, submitting } =
    useCategories();

  useEffect(() => {
    // La ficha se carga por ID aunque no esté en el listado compartido.
    getCategoryById(id).then(setCategory);
  }, [getCategoryById, id]);

  // Evitamos actualizar la categoría si solo cambiaron sus imágenes.
  async function update(data, imageManager) {
    // Comparamos solo campos editables para no enviar un PATCH innecesario.
    const hasCategoryChanges =
      data.name !== category.name ||
      (data.description ?? "") !== (category.description ?? "") ||
      data.active !== category.active;

    if (hasCategoryChanges) {
      const updated = await updateCategory(id, data);
      // Si falla la categoría, no empezamos a guardar imágenes.
      if (!updated) return;
      setCategory(updated);
    }

    // La edición de imágenes empieza cuando la categoría ya está al día.
    if (await imageManager.syncImages(id)) navigate(returnTo, { replace: true });
  }

  if (loading) {
    return (
      <section role="status" aria-label="Cargando formulario de categoría">
        <Skeleton className="mb-6 h-4 w-36" />
        <div className="page-header compact space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="card form-card space-y-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-9 w-32" />
        </div>
      </section>
    );
  }

  if (!category) {
    return (
      <section>
        <ErrorState
          title="Categoría no disponible"
          message="No se encontró la categoría solicitada."
        />
        <Link className="back-link" to={returnTo}>
          Volver a categorías
        </Link>
      </section>
    );
  }

  if (category.deletedAt) {
    // Primero hay que restaurar una categoría para poder editarla.
    return (
      <section>
        <ErrorState
          title="Categoría eliminada"
          message="Restaura la categoría antes de editarla."
        />
        <Link className="back-link" to={returnTo}>
          Volver al listado para restaurar
        </Link>
      </section>
    );
  }

  return (
    <section>
      <Link className="back-link" to={returnTo}>
        ← Volver a categorías
      </Link>
      <div className="page-header compact">
        <div>
          <p className="eyebrow">EDITAR</p>
          <h1>Editar categoría</h1>
          <p className="muted">Actualiza los datos de la categoría.</p>
        </div>
      </div>
      <CategoryForm
        initialValues={category}
        entityId={id}
        onSubmit={update}
        submitLabel="Guardar cambios"
        submitting={submitting}
      />
    </section>
  );
}