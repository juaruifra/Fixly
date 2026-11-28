import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";

import app from "../src/app.js";
import { Category } from "../src/models/category.model.js";
import { Service } from "../src/models/service.model.js";
import { userRepository } from "../src/repositories/user.repository.js";
import { revokedTokenRepository } from "../src/repositories/revoked-token.repository.js";
import { createAccessToken } from "../src/utils/jwt.util.js";

const testUri = process.env.MONGODB_TEST_URI;

test(
  "Categorías paginadas mantienen permisos, estados, búsqueda y conteo",
  { skip: !testUri && "Configura MONGODB_TEST_URI con una base local fixly_test_." },
  async (t) => {
    const parsedUri = new URL(testUri);
    const databaseName = decodeURIComponent(parsedUri.pathname).replace(/^\/+/, "");
    assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(parsedUri.hostname));
    assert.match(databaseName, /^fixly_test_[a-z0-9_]+$/i);

    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET ||= randomUUID().replaceAll("-", "");

    const adminId = new mongoose.Types.ObjectId();
    const clientId = new mongoose.Types.ObjectId();
    const originalFindUser = userRepository.findById;
    const originalFindAuthUser = userRepository.findByIdForAuth;
    const originalIsRevoked = revokedTokenRepository.isRevoked;

    userRepository.findById = async (id) => {
      if (String(id) === String(adminId)) {
        return { _id: adminId, name: "Admin", email: "admin@example.invalid", active: true, deletedAt: null, role: { name: "ADMIN", active: true, deletedAt: null } };
      }
      if (String(id) === String(clientId)) {
        return { _id: clientId, name: "Cliente", email: "client@example.invalid", active: true, deletedAt: null, role: { name: "CLIENT", active: true, deletedAt: null } };
      }
      return null;
    };
    userRepository.findByIdForAuth = userRepository.findById;
    revokedTokenRepository.isRevoked = async () => false;

    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 3000 });
    let server;
    try {
      await mongoose.connection.dropDatabase();
      await Promise.all([Category.syncIndexes(), Service.syncIndexes()]);
      const suffix = randomUUID().replaceAll("-", "").slice(0, 8);

      const active = await Category.create({ name: `Limpieza ${suffix}`, slug: `limpieza_${suffix}` });
      const inactive = await Category.create({ name: `Pintura ${suffix}`, slug: `pintura_${suffix}`, active: false });
      const deleted = await Category.create({ name: `Fontanería ${suffix}`, slug: `fontaneria_${suffix}`, active: false, deletedAt: new Date() });
      await Service.create({ name: `Servicio limpieza ${suffix}`, slug: `servicio_limpieza_${suffix}`, category: active._id });
      await Service.create({ name: `Servicio eliminado ${suffix}`, slug: `servicio_eliminado_${suffix}`, category: active._id, deletedAt: new Date() });

      server = app.listen(0, "127.0.0.1");
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.once("listening", resolve);
      });
      const baseUrl = `http://127.0.0.1:${server.address().port}`;
      const adminHeaders = { Authorization: `Bearer ${createAccessToken(adminId)}` };
      const clientHeaders = { Authorization: `Bearer ${createAccessToken(clientId)}` };

      await t.test("requiere ADMIN", async () => {
        assert.equal((await fetch(`${baseUrl}/api/categories/paginated`)).status, 401);
        assert.equal((await fetch(`${baseUrl}/api/categories/paginated`, { headers: clientHeaders })).status, 403);
      });

      await t.test("aplica defaults y conserva serviceCount", async () => {
        const response = await fetch(`${baseUrl}/api/categories/paginated`, { headers: adminHeaders });
        assert.equal(response.status, 200);
        const page = await response.json();
        assert.equal(page.limit, 12);
        assert.equal(page.offset, 0);
        assert.equal(page.total, 3);
        const found = page.items.find((item) => item._id === String(active._id));
        assert.equal(found.serviceCount, 2);
        assert.equal("searchText" in found, false);
      });

      await t.test("filtra estado, búsqueda y paginación", async () => {
        const activeResponse = await fetch(`${baseUrl}/api/categories/paginated?status=active&limit=1&offset=0`, { headers: adminHeaders });
        assert.equal(activeResponse.status, 200);
        const activePage = await activeResponse.json();
        assert.equal(activePage.total, 1);
        assert.equal(activePage.items.length, 1);
        assert.equal(activePage.items[0]._id, String(active._id));

        const deletedResponse = await fetch(`${baseUrl}/api/categories/paginated?status=deleted&limit=2&offset=0`, { headers: adminHeaders });
        assert.equal(deletedResponse.status, 200);
        const deletedPage = await deletedResponse.json();
        assert.equal(deletedPage.total, 1);
        assert.equal(deletedPage.items[0]._id, String(deleted._id));

        const searchResponse = await fetch(`${baseUrl}/api/categories/paginated?search=limpieza&status=all&limit=2&offset=0`, { headers: adminHeaders });
        assert.equal(searchResponse.status, 200);
        const searchPage = await searchResponse.json();
        assert.equal(searchPage.total, 1);
        assert.equal(searchPage.items[0]._id, String(active._id));
      });

      await t.test("rechaza parámetros inválidos y offset fuera de rango", async () => {
        assert.equal((await fetch(`${baseUrl}/api/categories/paginated?status=otra`, { headers: adminHeaders })).status, 400);
        assert.equal((await fetch(`${baseUrl}/api/categories/paginated?limit=51`, { headers: adminHeaders })).status, 400);
        assert.equal((await fetch(`${baseUrl}/api/categories/paginated?offset=-1`, { headers: adminHeaders })).status, 400);
        assert.equal((await fetch(`${baseUrl}/api/categories/paginated?search=${"a".repeat(101)}`, { headers: adminHeaders })).status, 400);
        const farResponse = await fetch(`${baseUrl}/api/categories/paginated?limit=2&offset=100`, { headers: adminHeaders });
        assert.equal(farResponse.status, 200);
        assert.deepEqual((await farResponse.json()).items, []);
      });
    } finally {
      if (server) await new Promise((resolve) => server.close(resolve));
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
      userRepository.findById = originalFindUser;
      userRepository.findByIdForAuth = originalFindAuthUser;
      revokedTokenRepository.isRevoked = originalIsRevoked;
    }
  },
);
