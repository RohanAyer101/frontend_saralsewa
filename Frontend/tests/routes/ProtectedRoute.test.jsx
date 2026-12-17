import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { useAuthMock, openAuthMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  openAuthMock: vi.fn()
}));

vi.mock('../../src/context/AuthContext.jsx', () => ({
  useAuth: useAuthMock
}));

vi.mock('../../src/context/ModalContext.jsx', () => ({
  useModal: () => ({ openAuth: openAuthMock })
}));

import ProtectedRoute from '../../src/routes/ProtectedRoute.jsx';

function renderGuarded(roles) {
  return render(
    <MemoryRouter>
      <ProtectedRoute roles={roles}>
        <div>Secret Portal</div>
      </ProtectedRoute>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    useAuthMock.mockReset();
    openAuthMock.mockReset();
  });

  it('shows a session-check spinner while auth is bootstrapping', () => {
    useAuthMock.mockReturnValue({ user: null, authReady: false });
    renderGuarded(['ADMIN']);
    expect(screen.getByText(/checking your session/i)).toBeInTheDocument();
    expect(screen.queryByText('Secret Portal')).not.toBeInTheDocument();
  });

  it('prompts anonymous visitors to sign in and opens the login modal', () => {
    useAuthMock.mockReturnValue({ user: null, authReady: true });
    renderGuarded(['ADMIN']);
    expect(screen.getByText(/authentication required/i)).toBeInTheDocument();
    expect(screen.getByText(/admin console is protected/i)).toBeInTheDocument();
    expect(openAuthMock).toHaveBeenCalledWith('LOGIN');
    expect(screen.queryByText('Secret Portal')).not.toBeInTheDocument();
  });

  it('denies access when the signed-in role is not allowed', () => {
    useAuthMock.mockReturnValue({ user: { id: 'u1', role: 'CUSTOMER' }, authReady: true });
    renderGuarded(['ADMIN']);
    expect(screen.getByText(/access denied/i)).toBeInTheDocument();
    expect(screen.queryByText('Secret Portal')).not.toBeInTheDocument();
  });

  it('renders children when the role matches', () => {
    useAuthMock.mockReturnValue({ user: { id: 'u2', role: 'ADMIN' }, authReady: true });
    renderGuarded(['ADMIN']);
    expect(screen.getByText('Secret Portal')).toBeInTheDocument();
  });

  it('allows any authenticated user when no roles are specified', () => {
    useAuthMock.mockReturnValue({ user: { id: 'u3', role: 'PROVIDER' }, authReady: true });
    renderGuarded(undefined);
    expect(screen.getByText('Secret Portal')).toBeInTheDocument();
  });
});
