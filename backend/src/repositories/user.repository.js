import { Role } from "../models/role.model.js";
import { User } from "../models/user.model.js";

const roleFields = "name active deletedAt";

function populateRole(query) {
  return query.populate("role", roleFields);
}

export const userRepository = {
  findAll: (filters = {}) => {
    const query = {};
    if (filters.active !== undefined) query.active = filters.active;
    if (filters.deleted !== undefined) {
      query.deletedAt = filters.deleted ? { $ne: null } : null;
    }
    return populateRole(User.find(query).select("-passwordHash").sort({ createdAt: -1 })).lean();
  },
  findById: (id) =>
    populateRole(User.findById(id).select("-passwordHash")).lean(),
  // La versión se incluye solo para autenticar; nunca se devuelve al cliente.
  findByIdForAuth: (id) =>
    populateRole(User.findById(id).select("+tokenVersion -passwordHash")).lean(),
  findByEmail: (email) =>
    populateRole(User.findOne({ email }).select("-passwordHash")).lean(),
  findByEmailForAuth: (email) =>
    populateRole(User.findOne({ email }).select("+passwordHash +tokenVersion")).lean(),
  // El hash solo se recupera para verificar el cambio de contraseña propio.
  findByIdForPassword: (id) =>
    User.findById(id).select("+passwordHash").lean(),
  // El hash anterior impide sobrescribir un cambio concurrente de contraseña.
  updatePasswordHash: (id, currentHash, nextHash) =>
    User.findOneAndUpdate(
      { _id: id, active: true, deletedAt: null, passwordHash: currentHash },
      { $set: { passwordHash: nextHash }, $inc: { tokenVersion: 1 } },
      { new: true, runValidators: true },
    ).select("_id").lean(),
  existsByEmail: (email, { excludeId } = {}) => {
    const query = { email };
    if (excludeId) query._id = { $ne: excludeId };
    return User.exists(query);
  },
  create: async (data) => {
    const user = await User.create(data);
    return populateRole(User.findById(user._id).select("-passwordHash")).lean();
  },
  updateById: (id, data) => {
    const update = { $set: data };
    if (Object.hasOwn(data, "passwordHash") || Object.hasOwn(data, "role")) {
      update.$inc = { tokenVersion: 1 };
    }
    return populateRole(
      User.findOneAndUpdate(
        { _id: id, deletedAt: null },
        update,
        { new: true, runValidators: true },
      ).select("-passwordHash -tokenVersion"),
    ).lean();
  },
  updateOwnProfile: (id, data) =>
    populateRole(
      User.findOneAndUpdate(
        { _id: id, active: true, deletedAt: null },
        { $set: data },
        { new: true, runValidators: true },
      ).select("-passwordHash -tokenVersion"),
    ).lean(),
  setDefaultProfile: (id, profileId) =>
    populateRole(
      User.findOneAndUpdate(
        { _id: id, active: true, deletedAt: null },
        { $set: { defaultProfile: profileId } },
        { new: true, runValidators: true },
      ).select("-passwordHash -tokenVersion"),
    ).lean(),
  // Solo limpia el valor si aún apunta al perfil que está siendo eliminado.
  clearDefaultProfileIfMatches: (id, profileId) =>
    User.updateOne(
      { _id: id, defaultProfile: profileId },
      { $set: { defaultProfile: null } },
    ),
  setActiveById: (id, active) => {
    const update = { $set: { active } };
    if (active === false) update.$inc = { tokenVersion: 1 };
    return populateRole(
      User.findOneAndUpdate(
        { _id: id, deletedAt: null },
        update,
        { new: true, runValidators: true },
      ).select("-passwordHash -tokenVersion"),
    ).lean();
  },
  softDeleteById: (id, deletedAt) =>
    populateRole(
      User.findOneAndUpdate(
        { _id: id, deletedAt: null },
        { $set: { deletedAt, active: false }, $inc: { tokenVersion: 1 } },
        { new: true, runValidators: true },
      ).select("-passwordHash -tokenVersion"),
    ).lean(),
  restoreById: (id) =>
    populateRole(
      User.findOneAndUpdate(
        { _id: id, deletedAt: { $ne: null } },
        { $set: { deletedAt: null, active: true } },
        { new: true, runValidators: true },
      ).select("-passwordHash").lean(),
    ),
  countByRole: (roleId) => User.countDocuments({ role: roleId }),
  countOperationalAdmins: async () => {
    const adminRole = await Role.findOne({
      name: "ADMIN",
      active: true,
      deletedAt: null,
    }).select("_id").lean();
    if (!adminRole) return 0;
    return User.countDocuments({
      role: adminRole._id,
      active: true,
      deletedAt: null,
    });
  },
};
