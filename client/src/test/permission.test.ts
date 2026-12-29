import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAnyPermission, usePermission, useRole } from '../hooks/usePermission';
import { useAuthStore } from '../stores/authStore';

beforeEach(() => useAuthStore.setState({ user: null, token: null, hasHydrated: true, sessionVerified: true }));

describe('RBAC hooks', () => {
  it('denies permissions when no user is authenticated', () => {
    const { result } = renderHook(() => usePermission('event:create'));
    expect(result.current).toBe(false);
  });

  it('checks permission and role values from the authenticated user', () => {
    act(() => useAuthStore.setState({ user: { id: '1', name: 'Manager', email: 'm@example.test', roles: ['EVENT_MANAGER'], permissions: ['event:create', 'event:view'] }, token: 'token' }));
    const permission = renderHook(() => usePermission('event:create'));
    const missing = renderHook(() => usePermission('user:manage'));
    const anyPermission = renderHook(() => useAnyPermission(['analytics:view', 'event:update']));
    const role = renderHook(() => useRole(['ADMIN', 'EVENT_MANAGER']));
    expect(permission.result.current).toBe(true);
    expect(missing.result.current).toBe(false);
    expect(anyPermission.result.current).toBe(false);
    expect(role.result.current).toBe(true);
  });
});
