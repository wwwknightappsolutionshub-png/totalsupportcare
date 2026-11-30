import { Navigate } from "react-router-dom";
import { useAdminUser } from "./useAdminUser";

export function PermissionGate({ module: moduleKey, children, fallback = "/admin" }) {
  const user = useAdminUser();
  if (!user) return <Navigate to="/admin/login" replace />;
  if (user.role === "owner") return children;
  const perms = user.permissions || {};
  if (!perms[moduleKey]) {
    return <Navigate to={fallback} replace />;
  }
  return children;
}