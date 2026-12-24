import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchWaitlistSubscribers, inviteWaitlistSubscriber } from '../services/adminApi';
import AdminHeader from '../components/AdminHeader';

const PAGE_SIZE = 15;

function formatFullName(firstName, lastName) {
  const parts = [firstName, lastName]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '—';
}

function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default function Dashboard() {
  const { clearSession } = useAuth();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [totalSignups, setTotalSignups] = useState(0);
  const [eligibleSignups, setEligibleSignups] = useState(0);
  const [subscribers, setSubscribers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invitingId, setInvitingId] = useState('');
  const [inviteLinks, setInviteLinks] = useState({});
  const [inviteErrors, setInviteErrors] = useState({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    async function loadWaitlist() {
      setLoading(true);
      setError('');
      try {
        const res = await fetchWaitlistSubscribers({
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch,
          status: statusFilter,
        });

        if (!active) return;
        setTotalSignups(res.summary?.totalSignups ?? 0);
        setEligibleSignups(res.summary?.eligibleSignups ?? 0);
        setSubscribers(res.data ?? []);
        setPagination(
          res.pagination ?? {
            page,
            limit: PAGE_SIZE,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
          }
        );
      } catch (err) {
        if (!active) return;
        if (err.status === 401 || err.status === 403) {
          clearSession();
          return;
        }
        setError(err.message || 'Unable to load waitlist data.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadWaitlist();
    return () => {
      active = false;
    };
  }, [page, debouncedSearch, statusFilter, clearSession]);

  const exportCsv = () => {
    const header = ['First Name', 'Last Name', 'Email', 'Status', 'Eligible', 'Signed Up'];
    const lines = [
      header.join(','),
      ...subscribers.map((s) =>
        [
          s.firstName || '',
          s.lastName || '',
          s.email || '',
          s.status || '',
          s.isEligible ? 'yes' : 'no',
          s.createdAt || '',
        ]
          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `senatti-waitlist-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sendInvite = async (subscriberId) => {
    setInvitingId(subscriberId);
    setInviteErrors((current) => ({ ...current, [subscriberId]: '' }));
    try {
      const response = await inviteWaitlistSubscriber(subscriberId);
      setInviteLinks((current) => ({ ...current, [subscriberId]: response.data?.developmentInviteUrl || '' }));
    } catch (requestError) {
      if (requestError.status === 401 || requestError.status === 403) clearSession();
      setInviteErrors((current) => ({ ...current, [subscriberId]: requestError.message }));
    } finally {
      setInvitingId('');
    }
  };

  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <AdminHeader>
      <main className="max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-soft font-medium mb-2">
              Collection 001 · Becoming
            </p>
            <h1 className="text-4xl sm:text-5xl text-ink">Waitlist overview</h1>
          </div>

          <Link
            to="/emails"
            className="inline-flex items-center justify-center bg-burgundy text-ivory px-5 py-2.5 text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#513632] transition-colors"
          >
            Compose waitlist email
          </Link>
        </div>

        {/* Summary metrics */}
        <section aria-label="Waitlist summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <div className="border border-rule bg-[#efeae1] p-6">
            <p className="text-[11px] uppercase tracking-[0.16em] text-soft font-medium">
              Total waitlist signups
            </p>
            <p className="mt-3 text-4xl sm:text-5xl font-serif-house text-ink">
              {loading && subscribers.length === 0 ? '—' : totalSignups.toLocaleString()}
            </p>
          </div>

          <div className="border border-rule bg-[#efeae1] p-6">
            <p className="text-[11px] uppercase tracking-[0.16em] text-soft font-medium">
              Eligible for email campaigns
            </p>
            <p className="mt-3 text-4xl sm:text-5xl font-serif-house text-ink">
              {loading && subscribers.length === 0 ? '—' : eligibleSignups.toLocaleString()}
            </p>
          </div>
        </section>

        {/* Search & Subscriber List */}
        <section aria-label="Waitlist subscribers" className="border border-rule bg-ivory">
          <div className="p-5 sm:p-6 border-b border-rule flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl text-ink">Subscribers</h2>
              <p className="text-xs text-soft mt-1">
                {debouncedSearch
                  ? `${pagination.total} matching ${pagination.total === 1 ? 'record' : 'records'}`
                  : 'Chronological list of waitlist registrations'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="h-10 px-3 bg-transparent border border-[#a89c90] text-sm text-ink"
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="unsubscribed">Unsubscribed</option>
              </select>
              <label htmlFor="subscriber-search" className="sr-only">
                Search by name or email
              </label>
              <input
                id="subscriber-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full sm:w-64 h-10 px-3 bg-transparent border border-[#a89c90] text-sm text-ink focus:outline-2 focus:outline-gold focus:outline-offset-2"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="h-10 px-3 border border-rule text-xs text-soft hover:text-ink transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={exportCsv}
                disabled={subscribers.length === 0}
                className="h-10 px-3 border border-rule text-xs text-ink hover:border-ink disabled:opacity-40 transition-colors cursor-pointer"
              >
                Export CSV
              </button>
            </div>
          </div>

          {error && (
            <div className="p-5 sm:p-6 border-b border-rule">
              <p
                role="alert"
                className="text-xs leading-relaxed px-3 py-2.5 bg-[#fdf3f3] text-[#7a2d2d] border-l-2 border-[#c0665e]"
              >
                {error}
              </p>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-rule bg-[#efeae1] text-[11px] uppercase tracking-[0.15em] text-soft">
                  <th className="py-3.5 px-5 sm:px-6 font-medium">Full name</th>
                  <th className="py-3.5 px-5 sm:px-6 font-medium">Email</th>
                  <th className="py-3.5 px-5 sm:px-6 font-medium">Eligibility</th>
                  <th className="py-3.5 px-5 sm:px-6 font-medium text-right">Signed up</th>
                  <th className="py-3.5 px-5 sm:px-6 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-soft">
                      Loading subscribers…
                    </td>
                  </tr>
                ) : subscribers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-soft">
                      {debouncedSearch
                        ? `No subscribers found matching "${debouncedSearch}".`
                        : 'No waitlist signups yet.'}
                    </td>
                  </tr>
                ) : (
                  subscribers.map((sub) => (
                    <tr key={sub.id} className="hover:bg-[#efeae1]/60 transition-colors">
                      <td className="py-3.5 px-5 sm:px-6 font-medium text-ink">
                        {formatFullName(sub.firstName, sub.lastName)}
                      </td>
                      <td className="py-3.5 px-5 sm:px-6 text-soft break-all">{sub.email}</td>
                      <td className="py-3.5 px-5 sm:px-6">
                        {sub.isEligible ? (
                          <span className="inline-block text-[11px] uppercase tracking-widest px-2 py-0.5 bg-[#eef5ef] text-[#2d5a3a] border border-[#bfd8c5]">
                            Eligible
                          </span>
                        ) : (
                          <span className="inline-block text-[11px] uppercase tracking-widest px-2 py-0.5 bg-[#f7eeee] text-[#7a2d2d] border border-[#dfc1c1]">
                            {sub.status === 'unsubscribed' ? 'Unsubscribed' : 'Bounced'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 sm:px-6 text-soft text-right whitespace-nowrap">
                        {formatDate(sub.createdAt)}
                      </td>
                      <td className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">
                        {sub.isEligible ? (
                          <div className="flex justify-end gap-3">
                            <Link
                              to={`/emails?recipientId=${sub.id}`}
                              className="text-xs underline underline-offset-4 text-burgundy hover:text-ink"
                            >
                              Send email
                            </Link>
                            {!sub.convertedAt && (
                              <button
                                type="button"
                                disabled={invitingId === sub.id}
                                onClick={() => sendInvite(sub.id)}
                                className="text-xs underline underline-offset-4 text-burgundy hover:text-ink disabled:opacity-50"
                              >
                                {invitingId === sub.id ? 'Inviting…' : 'Invite to shop'}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-soft">—</span>
                        )}
                        {inviteErrors[sub.id] && <p role="alert" className="mt-1 text-[11px] text-[#7a2d2d]">{inviteErrors[sub.id]}</p>}
                        {inviteLinks[sub.id] && <a className="mt-1 block text-[11px] underline" href={inviteLinks[sub.id]} target="_blank" rel="noreferrer">Open invitation link</a>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="p-4 sm:px-6 border-t border-rule flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-soft">
            <span>
              {pagination.total === 0
                ? 'Showing 0 records'
                : `Showing ${startItem}–${endItem} of ${pagination.total}`}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading || !pagination.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 border border-rule text-ink hover:border-ink disabled:opacity-40 disabled:cursor-default transition-colors cursor-pointer"
              >
                Previous
              </button>
              <span className="px-2">
                Page {pagination.totalPages === 0 ? 0 : pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={loading || !pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="px-3.5 py-1.5 border border-rule text-ink hover:border-ink disabled:opacity-40 disabled:cursor-default transition-colors cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </main>
    </AdminHeader>
  );
}
