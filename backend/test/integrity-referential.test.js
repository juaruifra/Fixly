import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import { categoryRepository } from "../src/repositories/category.repository.js";
import { categoryService } from "../src/services/category.service.js";
import { roleRepository } from "../src/repositories/role.repository.js";
import { roleService } from "../src/services/role.service.js";
import { serviceRepository } from "../src/repositories/service.repository.js";
import { serviceService } from "../src/services/service.service.js";
import { variantRepository } from "../src/repositories/variant.repository.js";
import { variantService } from "../src/services/variant.service.js";
import { userRepository } from "../src/repositories/user.repository.js";
import { userService } from "../src/services/user.service.js";
import { profileService } from "../src/services/profile.service.js";
import { imageService } from "../src/services/image.service.js";
import { imageRepository } from "../src/repositories/image.repository.js";

const id = () => new mongoose.Types.ObjectId();

function restoreMethods(groups) {
  for (const [owner, name, original] of groups) owner[name] = original;
}

test("Categorías y servicios bloquean borrado solo con hijos no eliminados", async () => {
  const categoryId = id();
  const originals = [
    [categoryRepository, "findById", categoryRepository.findById],
    [categoryRepository, "countActiveServicesByCategory", categoryRepository.countActiveServicesByCategory],
    [categoryRepository, "softDeleteById", categoryRepository.softDeleteById],
    [serviceRepository, "findById", serviceRepository.findById],
    [variantRepository, "countActiveByService", variantRepository.countActiveByService],
    [serviceRepository, "softDeleteById", serviceRepository.softDeleteById],
  ];

  try {
    categoryRepository.findById = async () => ({ _id: categoryId, deletedAt: null });
    categoryRepository.countActiveServicesByCategory = async () => 1;
    await assert.rejects(categoryService.remove(categoryId), (error) => error.status === 409);

    categoryRepository.countActiveServicesByCategory = async () => 0;
    categoryRepository.softDeleteById = async () => ({ _id: categoryId });
    await categoryService.remove(categoryId);

    const serviceId = id();
    serviceRepository.findById = async () => ({ _id: serviceId, deletedAt: null });
    variantRepository.countActiveByService = async () => 2;
    await assert.rejects(serviceService.remove(serviceId), (error) => error.status === 409);

    variantRepository.countActiveByService = async () => 0;
    serviceRepository.softDeleteById = async () => ({ _id: serviceId });
    await serviceService.remove(serviceId);
  } finally {
    restoreMethods(originals);
  }
});

test("Las restauraciones rechazan padres inexistentes o eliminados", async () => {
  const categoryId = id();
  const serviceId = id();
  const variantId = id();
  const originals = [
    [serviceRepository, "findById", serviceRepository.findById],
    [categoryRepository, "findById", categoryRepository.findById],
    [variantRepository, "findById", variantRepository.findById],
  ];

  try {
    serviceRepository.findById = async () => ({
      _id: serviceId,
      deletedAt: new Date(),
      category: categoryId,
    });
    categoryRepository.findById = async () => ({ _id: categoryId, deletedAt: new Date() });
    await assert.rejects(serviceService.restore(serviceId), (error) => error.status === 409);

    categoryRepository.findById = async () => null;
    await assert.rejects(serviceService.restore(serviceId), (error) => error.status === 404);

    variantRepository.findById = async () => ({
      _id: variantId,
      deletedAt: new Date(),
      service: serviceId,
    });
    serviceRepository.findById = async () => ({
      _id: serviceId,
      deletedAt: new Date(),
      category: { _id: categoryId, deletedAt: null },
    });
    await assert.rejects(variantService.restore(variantId), (error) => error.status === 409);
  } finally {
    restoreMethods(originals);
  }
});

test("ADMIN y CLIENT conservan su nombre y no pueden desactivarse ni eliminarse", async () => {
  const roleId = id();
  const originals = [
    [roleRepository, "findById", roleRepository.findById],
    [roleRepository, "updateById", roleRepository.updateById],
    [roleRepository, "setActiveById", roleRepository.setActiveById],
    [roleRepository, "softDeleteById", roleRepository.softDeleteById],
  ];

  try {
    roleRepository.findById = async () => ({
      _id: roleId,
      name: "ADMIN",
      description: "Administración",
      active: true,
      deletedAt: null,
    });
    roleRepository.updateById = async (_id, data) => data;

    await assert.rejects(roleService.update(roleId, { name: "SUPERADMIN" }), (error) => error.status === 409);
    await assert.rejects(roleService.setActive(roleId, false), (error) => error.status === 409);
    await assert.rejects(roleService.remove(roleId), (error) => error.status === 409);
    assert.deepEqual(await roleService.update(roleId, { description: "Acceso administrativo" }), { description: "Acceso administrativo" });
  } finally {
    restoreMethods(originals);
  }
});

test("Usuarios protegen cuenta propia, último administrador y roles no disponibles", async () => {
  const adminId = id();
  const ownId = id();
  const clientRoleId = id();
  const originals = [
    [userRepository, "findById", userRepository.findById],
    [userRepository, "countOperationalAdmins", userRepository.countOperationalAdmins],
    [userRepository, "setActiveById", userRepository.setActiveById],
    [userRepository, "softDeleteById", userRepository.softDeleteById],
  ];

  try {
    userRepository.findById = async (value) => value === ownId
      ? { _id: ownId, active: true, deletedAt: null, role: { _id: adminId, name: "ADMIN", active: true, deletedAt: null } }
      : null;
    userRepository.countOperationalAdmins = async () => 1;

    await assert.rejects(userService.remove(ownId, ownId), (error) => error.status === 409);
    await assert.rejects(userService.setActive(ownId, false, ownId), (error) => error.status === 409);

    userRepository.findById = async () => ({
      _id: adminId,
      active: true,
      deletedAt: null,
      role: { _id: adminId, name: "ADMIN", active: true, deletedAt: null },
    });
    await assert.rejects(userService.remove(adminId, ownId), (error) => error.status === 409);

    const deletedUser = {
      _id: id(),
      active: false,
      deletedAt: new Date(),
      role: { _id: clientRoleId, name: "CLIENT", active: false, deletedAt: null },
    };
    userRepository.findById = async () => deletedUser;
    await assert.rejects(userService.restore(deletedUser._id), (error) => error.status === 409);
  } finally {
    restoreMethods(originals);
  }
});

test("Restaurar variante con servicio físicamente inexistente devuelve 404", async () => {
  const variantId = id();
  const originalFindById = variantRepository.findById;

  try {
    variantRepository.findById = async () => ({
      _id: variantId,
      deletedAt: new Date(),
      service: null,
    });
    await assert.rejects(variantService.restore(variantId), (error) => error.status === 404);
  } finally {
    variantRepository.findById = originalFindById;
  }
});

test("Perfiles requieren propietario existente e imágenes no pueden apuntar a entidades eliminadas", async () => {
  const ownerId = id();
  const imageId = id();
  const originals = [
    [userRepository, "findById", userRepository.findById],
    [imageRepository, "findById", imageRepository.findById],
    [imageRepository, "findRelatedEntity", imageRepository.findRelatedEntity],
  ];

  try {
    userRepository.findById = async () => null;
    await assert.rejects(profileService.list(ownerId), (error) => error.status === 404);

    imageRepository.findById = async () => ({
      _id: imageId,
      entityType: "category",
      entityId: id(),
    });
    imageRepository.findRelatedEntity = async () => ({ deletedAt: new Date() });
    await assert.rejects(imageService.update(imageId, { alt: "Nueva descripción" }), (error) => error.status === 409);
  } finally {
    restoreMethods(originals);
  }
});

test("Las actualizaciones efectivas incrementan tokenVersion y nombre/correo no", () => {
  const userId = id();
  assert.deepEqual(
    userRepository.updateById(userId, { name: "Nuevo nombre" }).getUpdate(),
    { $set: { name: "Nuevo nombre" } },
  );
  const clientRoleId = id();
  assert.deepEqual(
    userRepository.updateById(userId, { role: clientRoleId }).getUpdate(),
    { $set: { role: clientRoleId }, $inc: { tokenVersion: 1 } },
  );
  assert.deepEqual(
    userRepository.setActiveById(userId, false).getUpdate(),
    { $set: { active: false }, $inc: { tokenVersion: 1 } },
  );
  assert.deepEqual(
    userRepository.setActiveById(userId, true).getUpdate(),
    { $set: { active: true } },
  );
  const deleteUpdate = userRepository.softDeleteById(userId, new Date()).getUpdate();
  assert.equal(deleteUpdate.$set.active, false);
  assert.ok(deleteUpdate.$set.deletedAt instanceof Date);
  assert.deepEqual(deleteUpdate.$inc, { tokenVersion: 1 });
});
