import { lazy } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";

import MainLayout from "@/layouts/MainLayout";
import PublicLayout from "@/layouts/PublicLayout";
import { AppProvider } from "@/providers/AppProvider";
import RequireAuth from "@/routes/RequireAuth";

// Las pantallas se cargan cuando se visitan para no enviar todo al inicio.
const ServiceList = lazy(() => import("@/pages/services/ServiceList"));
const ServiceCreate = lazy(() => import("@/pages/services/ServiceCreate"));
const ServiceEdit = lazy(() => import("@/pages/services/ServiceEdit"));
const CategoryList = lazy(() => import("@/pages/categories/CategoryList"));
const CategoryCreate = lazy(() => import("@/pages/categories/CategoryCreate"));
const CategoryEdit = lazy(() => import("@/pages/categories/CategoryEdit"));
const VariantList = lazy(() => import("@/pages/variants/VariantList"));
const VariantCreate = lazy(() => import("@/pages/variants/VariantCreate"));
const VariantEdit = lazy(() => import("@/pages/variants/VariantEdit"));
const RoleList = lazy(() => import("@/pages/roles/RoleList"));
const RoleCreate = lazy(() => import("@/pages/roles/RoleCreate"));
const RoleEdit = lazy(() => import("@/pages/roles/RoleEdit"));
const UserList = lazy(() => import("@/pages/users/UserList"));
const UserCreate = lazy(() => import("@/pages/users/UserCreate"));
const UserEdit = lazy(() => import("@/pages/users/UserEdit"));
const WorkerList = lazy(() => import("@/pages/workers/WorkerList"));
const WorkerCreate = lazy(() => import("@/pages/workers/WorkerCreate"));
const WorkerEdit = lazy(() => import("@/pages/workers/WorkerEdit"));
const Login = lazy(() => import("@/pages/auth/Login"));
const Register = lazy(() => import("@/pages/auth/Register"));
const Home = lazy(() => import("@/pages/public/Home"));
const ShopList = lazy(() => import("@/pages/public/ShopList"));
const ShopDetail = lazy(() => import("@/pages/public/ShopDetail"));
const Account = lazy(() => import("@/pages/auth/Account"));
const AccountProfiles = lazy(() => import("@/pages/auth/AccountProfiles"));
const AccountPassword = lazy(() => import("@/pages/auth/AccountPassword"));

// Los datos de administración solo se cargan dentro de las rutas ADMIN.
function AdminDataProvider() {
  const { pathname } = useLocation();
  const isCategoryManagementRoute = pathname.startsWith("/categories");

  return (
    <AppProvider
      loadCategoriesOnMount={!isCategoryManagementRoute}
      loadServicesOnMount={!isCategoryManagementRoute}
    >
      <Outlet />
    </AppProvider>
  );
}

export function AppRouter() {
  return (
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<ShopList />} />
          <Route path="/shop/:slug" element={<ShopDetail />} />
          <Route element={<RequireAuth />}>
            <Route path="/account" element={<Account />} />
            <Route path="/account/profiles" element={<AccountProfiles />} />
            <Route path="/account/password" element={<AccountPassword />} />
          </Route>
        </Route>
        <Route element={<RequireAuth adminOnly />}>
          <Route element={<MainLayout />}>
            <Route element={<AdminDataProvider />}>
              <Route path="/services" element={<ServiceList />} />
              <Route path="/services/new" element={<ServiceCreate />} />
              <Route path="/services/:id/edit" element={<ServiceEdit />} />
              <Route path="/categories" element={<CategoryList />} />
              <Route path="/categories/new" element={<CategoryCreate />} />
              <Route path="/categories/:id/edit" element={<CategoryEdit />} />
              <Route path="/variants" element={<VariantList />} />
              <Route path="/variants/new" element={<VariantCreate />} />
              <Route path="/variants/:id/edit" element={<VariantEdit />} />
              <Route path="/roles" element={<RoleList />} />
              <Route path="/roles/new" element={<RoleCreate />} />
              <Route path="/roles/:id/edit" element={<RoleEdit />} />
              <Route path="/users" element={<UserList />} />
              <Route path="/users/new" element={<UserCreate />} />
              <Route path="/users/:id/edit" element={<UserEdit />} />
              <Route path="/workers" element={<WorkerList />} />
              <Route path="/workers/new" element={<WorkerCreate />} />
              <Route path="/workers/:id/edit" element={<WorkerEdit />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
  );
}
