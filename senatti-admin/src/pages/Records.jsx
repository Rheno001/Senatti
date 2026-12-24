import { useCallback, useEffect, useState } from 'react';
import AdminHeader from '../components/AdminHeader';
import { useAuth } from '../context/AuthContext';
import {
  createAdminUser,
  fetchAdminEmailLogs,
  fetchAdminUsers,
  updateAdminUser,
} from '../services/adminApi';

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function Records() {
  const { admin: currentAdmin, clearSession } = useAuth();
  const [tab, setTab] = useState('emails');

  const [logs, setLogs] = useState([]);
  const [logPagination, setLogPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [logPage, setLogPage] = useState(1);
  const [logStatus, setLogStatus] = useState('');
  const [logSearch, setLogSearch] = useState('');

  const [admins, setAdmins] = useState([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminEmailLogs({
        page: logPage,
        limit: 25,
        status: logStatus,
        search: logSearch,
      });
      setLogs(res.data || []);
      setLogPagination(res.pagination || { page: logPage, totalPages: 0, total: 0 });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
        return;
      }
      setError(err.message || 'Unable to load email logs.');
    } finally {
      setLoading(false);
    }
  }, [logPage, logStatus, logSearch, clearSession]);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminUsers();
      setAdmins(res.data || []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
        return;
      }
      setError(err.message || 'Unable to load admin team.');
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    if (tab === 'emails') loadLogs();
    else loadAdmins();
  }, [tab, loadLogs, loadAdmins]);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    setNotice('');
    try {
      await createAdminUser({ fullName, email, password });
      setFullName('');
      setEmail('');
      setPassword('');
      setNotice('Admin user created.');
      await loadAdmins();
    } catch (err) {
      setError(err.message || 'Failed to create admin user.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleAdmin = async (adminUser) => {
    setError('');
    setNotice('');
    try {
      await updateAdminUser(adminUser.id, { isActive: !adminUser.isActive });
      setNotice(`Admin ${adminUser.email} ${adminUser.isActive ? 'deactivated' : 'activated'}.`);
      await loadAdmins();
    } catch (err) {
      setError(err.message || 'Failed to update admin status.');
    }
  };

  return (
    <AdminHeader>
      <main className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#737373]">
              Audience &amp; System
            </p>
            <h1 className="text-3xl text-[#141414] mt-1">Records &amp; Admin Team</h1>
          </div>
          <div className="flex border border-[#d4d4d4] bg-white">
            <button
              type="button"
              onClick={() => setTab('emails')}
              className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                tab === 'emails' ? 'bg-[#141414] text-white' : 'text-[#525252]'
              }`}
            >
              Email Logs
            </button>
            <button
              type="button"
              onClick={() => setTab('team')}
              className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                tab === 'team' ? 'bg-[#141414] text-white' : 'text-[#525252]'
              }`}
            >
              Admin Team
            </button>
          </div>
        </div>

        {error && (
          <div className="border border-[#e5b8b8] bg-[#fdf3f3] px-4 py-3 text-sm text-[#7a2e2e]">
            {error}
          </div>
        )}
        {notice && (
          <div className="border border-[#b9d6be] bg-[#eef5ef] px-4 py-3 text-sm text-[#2c5e3b]">
            {notice}
          </div>
        )}

        {tab === 'emails' ? (
          <section className="border border-[#e5e5e5] bg-white">
            <div className="p-4 border-b border-[#e5e5e5] flex flex-col sm:flex-row gap-3">
              <input
                type="search"
                value={logSearch}
                onChange={(e) => {
                  setLogSearch(e.target.value);
                  setLogPage(1);
                }}
                placeholder="Search recipient email…"
                className="flex-1 border border-[#d4d4d4] px-3 py-2 text-sm"
              />
              <select
                value={logStatus}
                onChange={(e) => {
                  setLogStatus(e.target.value);
                  setLogPage(1);
                }}
                className="border border-[#d4d4d4] px-3 py-2 text-sm bg-white"
              >
                <option value="">All statuses</option>
                <option value="sent">Sent</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            {loading ? (
              <p className="p-6 text-sm text-[#737373]">Loading email logs…</p>
            ) : logs.length === 0 ? (
              <p className="p-6 text-sm text-[#737373]">No email logs found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Recipient</th>
                      <th className="px-5 py-3 font-medium">Type</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Provider ID</th>
                      <th className="px-5 py-3 font-medium">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efefef]">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#fafafa]">
                        <td className="px-5 py-3 text-[#141414]">{log.recipient}</td>
                        <td className="px-5 py-3 text-xs text-[#525252]">{log.emailType}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 text-[11px] uppercase ${
                              log.status === 'sent'
                                ? 'bg-[#eef5ef] text-[#2c5e3b]'
                                : log.status === 'failed'
                                  ? 'bg-[#fdf3f3] text-[#7a2e2e]'
                                  : 'bg-[#f4efe4] text-[#6d5932]'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-[#737373]">
                          {log.providerId || '—'}
                        </td>
                        <td className="px-5 py-3 text-xs text-[#737373]">
                          {formatDateTime(log.sentAt || log.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {logPagination.totalPages > 1 && (
              <div className="px-5 py-3 border-t border-[#e5e5e5] flex items-center justify-between text-xs text-[#525252]">
                <span>
                  Page {logPagination.page} of {logPagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!logPagination.hasPreviousPage}
                    onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                    className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!logPagination.hasNextPage}
                    onClick={() => setLogPage((p) => p + 1)}
                    className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateAdmin}
              className="border border-[#e5e5e5] bg-white p-5 space-y-3"
            >
              <h2 className="text-lg text-[#141414]">Add Admin User</h2>
              <div>
                <label className="block text-xs text-[#525252] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-[#d4d4d4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#525252] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#d4d4d4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#525252] mb-1">
                  Password (min 12 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#d4d4d4] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="w-full bg-[#141414] text-white py-2.5 text-xs font-medium uppercase tracking-[0.1em] hover:bg-[#2a2a2a] cursor-pointer"
              >
                {creating ? 'Creating…' : 'Create Admin'}
              </button>
            </form>

            <div className="lg:col-span-2 border border-[#e5e5e5] bg-white overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Last Login</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efefef]">
                  {admins.map((a) => (
                    <tr key={a.id} className="hover:bg-[#fafafa]">
                      <td className="px-5 py-3 font-medium text-[#141414]">
                        {a.fullName || '—'}
                      </td>
                      <td className="px-5 py-3 text-[#525252]">{a.email}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] uppercase ${
                            a.isActive
                              ? 'bg-[#eef5ef] text-[#2c5e3b]'
                              : 'bg-[#fdf3f3] text-[#7a2e2e]'
                          }`}
                        >
                          {a.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#737373]">
                        {formatDateTime(a.lastLoginAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {a.id !== currentAdmin?.id ? (
                          <button
                            type="button"
                            onClick={() => handleToggleAdmin(a)}
                            className="border border-[#d4d4d4] px-3 py-1 text-xs hover:border-[#141414] cursor-pointer"
                          >
                            {a.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        ) : (
                          <span className="text-xs text-[#8a8a8a]">Current</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </AdminHeader>
  );
}
