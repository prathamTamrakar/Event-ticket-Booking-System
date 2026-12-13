import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useAuth } from '../hooks/useAuth';

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <Layout>
      <div className="mx-auto max-w-md py-16 text-center">
        <span className="inline-flex items-center rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-violet-700">
          404
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="mt-6">
          <Link
            to={isAuthenticated ? '/' : '/login'}
            className="inline-flex items-center rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700 transition-colors"
          >
            {isAuthenticated ? 'Back to Discover Events' : 'Go to Sign in'}
          </Link>
        </div>
      </div>
    </Layout>
  );
}
