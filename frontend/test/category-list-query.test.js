import assert from "node:assert/strict";
import test from "node:test";

import { parseCategoryListQuery, updateCategoryListQuery } from "../src/features/categories/categoryListQuery.js";

test("Categorías lee defaults y parámetros aplicados de URL", () => {
  assert.deepEqual(parseCategoryListQuery(new URLSearchParams()), {
    search: "", status: "all", limit: 12, offset: 0,
  });
  assert.deepEqual(parseCategoryListQuery(new URLSearchParams("search=%20pintura%20&status=deleted&limit=4&offset=8")), {
    search: "pintura", status: "deleted", limit: 4, offset: 8,
  });
});

test("Categorías rechaza URL desconocida, repetida o fuera de rango", () => {
  for (const query of ["extra=1", "status=all&status=deleted", "status=other", "limit=51", "offset=-1", `search=${"a".repeat(101)}`]) {
    assert.throws(() => parseCategoryListQuery(new URLSearchParams(query)), query);
  }
});

test("cambiar filtros reinicia offset y mantener límite conserva su valor", () => {
  const current = new URLSearchParams("search=limpieza&status=inactive&limit=24&offset=48");
  const changed = updateCategoryListQuery(current, { status: "active" });
  assert.equal(changed.get("status"), "active");
  assert.equal(changed.get("offset"), null);
  assert.equal(changed.get("limit"), "24");
  const cleared = updateCategoryListQuery(changed, { search: "", status: "all", limit: 24, offset: 0 });
  assert.equal(cleared.get("search"), null);
  assert.equal(cleared.get("status"), null);
  assert.equal(cleared.get("limit"), "24");
  assert.equal(cleared.get("offset"), null);
});
