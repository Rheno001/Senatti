import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import wordmark from '../assets/wordmark.svg';

export default function AdminHeader() {
  const { admin, logout } = useAuth();
  const { pathname } = useLocation();

  const isWaitlist = pathname === '/';
  const isEmails = pathname.startsWith('/emails');

  return (
    <header className="border-b border-rule bg-ivory">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 min-h-18 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <Link to="/" className="flex items-center gap-3" aria-label="Senatti Admin">
            <img src={wordmark} alt="Senatti" className="w-28 sm:w-32 h-auto" />
            <span className="hidden sm:inline-block h-4 w-px bg-rule" aria-hidden="true" />
            <span className="hidden sm:inline-block text-[11px] uppercase tracking-[0.18em] text-soft font-medium">
              Admin
            </span>
          </Link>

          <nav aria-label="Admin sections" className="flex items-center gap-4 sm:gap-6 ml-2">
            <Link
              to="/"
              className={`text-xs uppercase tracking-[0.14em] py-1.5 border-b transition-colors ${
                isWaitlist
                  ? 'border-burgundy text-ink font-medium'
                  : 'border-transparent text-soft hover:text-ink'
              }`}
            >
              Waitlist
            </Link>
            <Link
              to="/emails"
              className={`text-xs uppercase tracking-[0.14em] py-1.5 border-b transition-colors ${
                isEmails
                  ? 'border-burgundy text-ink font-medium'
                  : 'border-transparent text-soft hover:text-ink'
              }`}
            >
              Waitlist Emails
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-4 ml-auto">
          <span className="hidden md:inline text-xs text-soft">{admin?.email}</span>
          <button
            type="button"
            onClick={logout}
            className="border border-[#817368] px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-burgundy hover:text-ivory hover:border-burgundy transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
