import { Link } from 'react-router-dom';
import { RiForbidLine } from 'react-icons/ri';

export default function ForbiddenPage({ message = 'You do not have permission to access this page.' }) {
  return (
    <div className="container mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <div className="mb-4 text-6xl text-red-500" aria-hidden="true">
        <RiForbidLine />
      </div>
      <div className="mb-2 font-heading text-5xl font-black text-royal-900 dark:text-blue-400">403</div>
      <h1 className="mb-2 font-heading text-2xl font-extrabold text-slate-900 dark:text-white">Access Denied</h1>
      <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">{message}</p>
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
