import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import AppShell from '../components/AppShell';
import ProtectedRoute from '../components/ProtectedRoute';
import { useAuthStore } from '../stores/authStore';

const manager = {
  id: 'manager-1',
  name: 'Test Manager',
  email: 'manager@example.test',
  roles: ['EVENT_MANAGER'] as const,
  permissions: ['event:view', 'event:create'] as const,
};

beforeEach(() => {
  useAuthStore.setState({
    user: manager as never,
    token: 'test-token',
    hasHydrated: true,
    sessionVerified: true,
  });
});

describe('Zustand selector regression', () => {
  it('renders the application shell without unstable-snapshot render loops', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<p>Dashboard content</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('HyperReserve')).toBeInTheDocument();
    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
    expect(screen.getByText('Test Manager')).toBeInTheDocument();
  });

  it('renders an authorized protected route without an unstable-snapshot error', () => {
    render(
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route element={<ProtectedRoute permission="event:view" />}>
            <Route path="/events" element={<p>Events are visible</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Events are visible')).toBeInTheDocument();
  });
});
