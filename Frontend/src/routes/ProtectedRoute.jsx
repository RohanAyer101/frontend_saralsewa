import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useModal } from '../context/ModalContext.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { RiForbidLine, RiKeyLine, RiShieldKeyholeLine } from 'react-icons/ri';

function AuthRequired({ roles }) {
  const { openAuth } = useModal();

  useEffect(() => {
    openAuth('LOGIN');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const portalName = roles?.includes('ADMIN')
    ? 'Admin Console'
    : roles?.includes('PROVIDER')
      ? 'Technician Portal'
      : 'this page';

  return (
    <div className="container mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <div className="mb-4 text-6xl text-royal-900 dark:text-blue-400" aria-hidden="true">
        <RiShieldKeyholeLine />
      </div>
      <h1 className="mb-2 font-heading text-2xl font-extrabold text-slate-900 dark:text-white">
        Authentication Required
      </h1>
      <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
        {portalName} is protected. Please sign in with an authorized account to continue.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => openAuth('LOGIN')}>
          <RiKeyLine className="inline-icon" aria-hidden="true" /> Sign In
        </button>
        <Link to="/" className="btn btn-outline">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}

export default function ProtectedRoute({ roles, children }) {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-16">
        <Spinner label="Checking your session..." />
      </div>
    );
  }

  if (!user) return <AuthRequired roles={roles} />;

  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return (
      <div className="container mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
        <div className="mb-4 text-6xl text-red-500" aria-hidden="true">
          <RiForbidLine />
        </div>
        <div className="mb-2 font-heading text-5xl font-black text-royal-900 dark:text-blue-400">403</div>
        <h1 className="mb-2 font-heading text-2xl font-extrabold text-slate-900 dark:text-white">Access Denied</h1>
        <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
          Your account role ({user.role}) is not authorized to open this area. If you believe this is a mistake, contact
          the platform administrator.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/" className="btn btn-primary">
            ← Back to Home
          </Link>
          <Link to="/profile" className="btn btn-outline">
            My Profile
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
