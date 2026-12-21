import { Link } from 'react-router-dom';
import { RiCompass3Line } from 'react-icons/ri';

export default function NotFoundPage() {
  return (
    <div className="container mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <div className="mb-4 text-6xl text-royal-900 dark:text-blue-400" aria-hidden="true">
        <RiCompass3Line />
      </div>
      <div className="mb-2 font-heading text-5xl font-black text-royal-900 dark:text-blue-400">404</div>
      <h1 className="mb-2 font-heading text-2xl font-extrabold text-slate-900 dark:text-white">Page Not Found</h1>
      <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link to="/" className="btn btn-primary">
        ← Back to Home
      </Link>
    </div>
  );
}
