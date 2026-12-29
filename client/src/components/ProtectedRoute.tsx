import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Permission, RoleName } from '../types';
import { useAuthStore } from '../stores/authStore';
import { useShallow } from 'zustand/react/shallow';
import { Spinner } from './ui';

interface Props {
  permission?: Permission;
  anyPermission?: Permission[];
  roles?: RoleName[];
  children?: ReactNode;
}

export default function ProtectedRoute({ permission, anyPermission, roles, children }: Props) {
  const location = useLocation();
  const { token, user, hasHydrated, sessionVerified } = useAuthStore(useShallow((state) => ({ token: state.token, user: state.user, hasHydrated: state.hasHydrated, sessionVerified: state.sessionVerified })));
  if (!hasHydrated || !sessionVerified) return <Spinner label="Restoring session…" />;
  if (!token || !user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (permission && !(user.permissions || []).includes(permission)) return <Navigate to="/403" replace />;
  if (anyPermission && !anyPermission.some((item) => (user.permissions || []).includes(item))) return <Navigate to="/403" replace />;
  if (roles && !roles.some((role) => (user.roles || []).includes(role))) return <Navigate to="/403" replace />;
  return children ? <>{children}</> : <Outlet />;
}
