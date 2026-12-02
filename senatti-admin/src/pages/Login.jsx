import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import wordmark from '../assets/wordmark.svg';

export default function Login() {
  const { admin, checking, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!checking && admin) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-ivory text-ink flex flex-col justify-center items-center px-5 py-12">
      <div className="w-full max-w-md border border-rule bg-ivory p-8 sm:p-10">
        <div className="mb-8 pb-6 border-b border-rule text-center">
          <img
            src={wordmark}
            alt="Senatti"
            className="mx-auto w-36 h-auto"
          />
          <p className="mt-4 text-[11px] uppercase tracking-[0.2em] text-soft font-medium">
            House Administration
          </p>
        </div>

        <h1 className="text-3xl sm:text-4xl text-ink mb-2">Admin sign in</h1>
        <p className="text-sm text-soft mb-6 leading-relaxed">
          Sign in with your authorized Senatti administrator credentials to view the waitlist.
        </p>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs uppercase tracking-[0.12em] text-soft mb-1.5">
              Email address
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@senatti.co"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              className="w-full h-11 px-3 bg-transparent border border-[#a89c90] text-ink text-sm focus:outline-2 focus:outline-gold focus:outline-offset-2"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs uppercase tracking-[0.12em] text-soft mb-1.5">
              Password
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              className="w-full h-11 px-3 bg-transparent border border-[#a89c90] text-ink text-sm focus:outline-2 focus:outline-gold focus:outline-offset-2"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs leading-relaxed px-3 py-2.5 bg-[#fdf3f3] text-[#7a2d2d] border-l-2 border-[#c0665e]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-11 bg-burgundy text-ivory text-sm font-medium tracking-wide hover:bg-[#513632] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
