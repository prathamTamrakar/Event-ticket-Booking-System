import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useAuth } from '../hooks/useAuth';

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <Layout>
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="mt-6">
          <Link
            to={isAuthenticated ? '/' : '/login'}
            className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            {isAuthenticated ? 'Back to Discover Events' : 'Go to Sign in'}
          </Link>
        </div>
      </div>
    </Layout>
  );
}
