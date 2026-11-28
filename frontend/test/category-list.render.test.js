import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";


test("DataTable manual presenta las filas remotas sin controles locales", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  const previousSessionStorage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null };

  try {
    const { default: DataTable } = await server.ssrLoadModule("/src/components/common/DataTable.jsx");
    const rows = Array.from({ length: 14 }, (_, index) => ({ id: index, name: `Categoría ${index + 1}` }));
    const columns = [{ accessorKey: "name", header: "Nombre" }];
    const manualMarkup = renderToStaticMarkup(createElement(DataTable, {
      columns,
      data: rows,
      manual: true,
      ariaLabel: "Categorías paginadas",
    }));

    assert.match(manualMarkup, /Categoría 14/);
    assert.doesNotMatch(manualMarkup, /type="search"|Anterior|Siguiente|Filas/);
    assert.match(manualMarkup, /Categorías paginadas/);

    const defaultMarkup = renderToStaticMarkup(createElement(DataTable, { columns, data: rows }));
    assert.match(defaultMarkup, /type="search"/);
    assert.match(defaultMarkup, /Anterior/);
    assert.match(defaultMarkup, /Siguiente/);
  } finally {
    globalThis.sessionStorage = previousSessionStorage;
    await server.close();
  }
});

test("getPaginatedCategories llama al endpoint aislado con los parámetros y signal", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  const previousSessionStorage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null };

  try {
    const { getPaginatedCategories } = await server.ssrLoadModule("/src/services/categoryService.js");
    const { apiService } = await server.ssrLoadModule("/src/services/apiService.js");
    const previousAdapter = apiService.defaults.adapter;
    const controller = new AbortController();
    let captured;
    apiService.defaults.adapter = async (config) => {
      captured = config;
      return { data: { items: [], total: 0, limit: 4, offset: 8 }, status: 200, config, headers: {} };
    };

    try {
      const page = await getPaginatedCategories({ search: "pintura", status: "inactive", limit: 4, offset: 8 }, controller.signal);
      assert.deepEqual(page, { items: [], total: 0, limit: 4, offset: 8 });
      assert.equal(captured.url, "/categories/paginated");
      assert.deepEqual(captured.params, { search: "pintura", status: "inactive", limit: 4, offset: 8 });
      assert.equal(captured.signal, controller.signal);
    } finally {
      apiService.defaults.adapter = previousAdapter;
    }
  } finally {
    globalThis.sessionStorage = previousSessionStorage;
    await server.close();
  }
});
