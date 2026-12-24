import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import wordmark from '../assets/wordmark.svg';

const NAV_ITEMS = [
  { to: '/', label: 'Waitlist', match: (p) => p === '/' },
  { to: '/emails', label: 'Waitlist Emails', match: (p) => p.startsWith('/emails') },
  { to: '/products', label: 'Shop Products', match: (p) => p.startsWith('/products') },
  { to: '/orders', label: 'Orders', match: (p) => p.startsWith('/orders') },
  { to: '/vouchers', label: 'Vouchers', match: (p) => p.startsWith('/vouchers') },
];

const NAV_SECTIONS = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', match: (p) => p === '/' },
    ],
  },
  {
    title: 'Commerce',
    items: [
      { to: '/orders', label: 'Orders & Payments', match: (p) => p.startsWith('/orders') },
      { to: '/products', label: 'Products & Stock', match: (p) => p.startsWith('/products') },
      { to: '/vouchers', label: 'Vouchers & Ledger', match: (p) => p.startsWith('/vouchers') },
      { to: '/customers', label: 'Customers', match: (p) => p.startsWith('/customers') },
    ],
  },
  {
    title: 'Audience & System',
    items: [
      { to: '/waitlist', label: 'Waitlist', match: (p) => p.startsWith('/waitlist') },
      { to: '/emails', label: 'Email Campaigns', match: (p) => p.startsWith('/emails') },
      { to: '/records', label: 'Records & Team', match: (p) => p.startsWith('/records') },
    ],
  },
];

export default function AdminHeader({ children }) {
  const { admin, logout } = useAuth();
  const { pathname } = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f8f8f7] text-[#141414] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#e5e5e5] flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-6 border-b border-[#e5e5e5] flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
              <img src={wordmark} alt="Senatti" className="w-24 h-auto" />
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#737373] font-medium">
                Admin
              </span>
            </Link>
            <button
              type="button"
              className="lg:hidden text-xs text-[#737373] hover:text-[#141414]"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              ✕
            </button>
          </div>

          <nav aria-label="Admin sidebar" className="p-4 space-y-5">
            {NAV_SECTIONS.map((section) => (
              <div key={section.title} className="space-y-1">
                <p className="px-3 pb-1 text-[10px] uppercase tracking-[0.16em] text-[#8a8a8a] font-medium">
                  {section.title}
                </p>
                {section.items.map((item) => {
                  const active = item.match(pathname);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center px-3 py-2 text-sm transition-colors ${
                        active
                          ? 'bg-[#141414] text-white font-medium'
                          : 'text-[#525252] hover:bg-[#f2f2f0] hover:text-[#141414]'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#e5e5e5] space-y-3">
          <div className="px-2">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#8a8a8a]">Signed in as</p>
            <p className="text-xs text-[#141414] font-medium truncate mt-0.5">{admin?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full border border-[#d4d4d4] px-3 py-2 text-xs font-medium text-[#141414] hover:bg-[#141414] hover:text-white hover:border-[#141414] transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#e5e5e5] px-5 sm:px-8 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="border border-[#d4d4d4] px-3 py-1.5 text-xs font-medium text-[#141414]"
            aria-label="Open menu"
          >
            Menu
          </button>
          <img src={wordmark} alt="Senatti" className="w-24 h-auto" />
        </header>

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
