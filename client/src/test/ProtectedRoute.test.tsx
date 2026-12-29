import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import ProtectedRoute from '../components/ProtectedRoute';
import { useAuthStore } from '../stores/authStore';

beforeEach(() => useAuthStore.setState({ user: null, token: null, hasHydrated: true, sessionVerified: true }));

describe('ProtectedRoute', () => {
  it('redirects anonymous users to login', () => {
    render(<MemoryRouter initialEntries={['/private']}><Routes><Route path="/login" element={<p>Login screen</p>} /><Route element={<ProtectedRoute />}><Route path="/private" element={<p>Private screen</p>} /></Route></Routes></MemoryRouter>);
    expect(screen.getByText('Login screen')).toBeInTheDocument();
  });

  it('redirects users without a required permission to 403', () => {
    useAuthStore.setState({ user: { id: '2', name: 'Customer', email: 'c@example.test', roles: ['CUSTOMER'], permissions: ['event:view'] }, token: 'token' });
    render(<MemoryRouter initialEntries={['/admin']}><Routes><Route path="/403" element={<p>Forbidden screen</p>} /><Route element={<ProtectedRoute permission="user:manage" />}><Route path="/admin" element={<p>Admin screen</p>} /></Route></Routes></MemoryRouter>);
    expect(screen.getByText('Forbidden screen')).toBeInTheDocument();
  });

  it('renders the route when the permission is present', () => {
    useAuthStore.setState({ user: { id: '3', name: 'Admin', email: 'a@example.test', roles: ['ADMIN'], permissions: ['user:manage'] }, token: 'token' });
    render(<MemoryRouter initialEntries={['/admin']}><Routes><Route path="/403" element={<p>Forbidden screen</p>} /><Route element={<ProtectedRoute permission="user:manage" />}><Route path="/admin" element={<p>Admin screen</p>} /></Route></Routes></MemoryRouter>);
    expect(screen.getByText('Admin screen')).toBeInTheDocument();
  });
});
