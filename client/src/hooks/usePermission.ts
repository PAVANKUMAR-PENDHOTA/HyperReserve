import { useAuthStore } from '../stores/authStore';
import type { Permission, RoleName } from '../types';

export function usePermission(permission: Permission): boolean {
  return useAuthStore((state) => Boolean(state.user?.permissions?.includes(permission)));
}

export function useAnyPermission(permissions: Permission[]): boolean {
  return useAuthStore((state) => permissions.some((permission) => state.user?.permissions?.includes(permission)));
}

export function useRole(roles: RoleName[]): boolean {
  return useAuthStore((state) => roles.some((role) => state.user?.roles?.includes(role)));
}
