import { useCallback, useEffect, useState } from 'react';
import AdminHeader from '../components/AdminHeader';
import { useAuth } from '../context/AuthContext';
import {
  fetchAdminCustomerDetail,
  fetchAdminCustomers,
  updateAdminCustomerStatus,
} from '../services/adminApi';

function formatNaira(minor) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(Number(minor || 0) / 100);
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export default function Customers() {
  const { clearSession } = useAuth();

  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminCustomers({ page, limit: 20, search, isActive: activeFilter });
      setCustomers(res.data || []);
      setPagination(res.pagination || { page, totalPages: 0, total: 0 });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
        return;
      }
      setError(err.message || 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [page, search, activeFilter, clearSession]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openDetail = async (customerId) => {
    setError('');
    try {
      const res = await fetchAdminCustomerDetail(customerId);
      setDetail(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load customer profile.');
    }
  };

  const toggleStatus = async (customerId, nextActive) => {
    setBusy(true);
    setError('');
    try {
      await updateAdminCustomerStatus(customerId, nextActive);
      await Promise.all([loadCustomers(), openDetail(customerId)]);
    } catch (err) {
      setError(err.message || 'Failed to update customer status.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminHeader>
      <main className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#737373]">Commerce</p>
          <h1 className="text-3xl text-[#141414] mt-1">Customer Directory</h1>
        </div>

        {error && (
          <div className="border border-[#e5b8b8] bg-[#fdf3f3] px-4 py-3 text-sm text-[#7a2e2e]">
            {error}
          </div>
        )}

        <section className="border border-[#e5e5e5] bg-white">
          <div className="p-4 border-b border-[#e5e5e5] flex flex-col sm:flex-row gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or phone…"
              className="flex-1 border border-[#d4d4d4] px-3 py-2 text-sm"
            />
            <select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(1);
              }}
              className="border border-[#d4d4d4] px-3 py-2 text-sm bg-white"
            >
              <option value="">All accounts</option>
              <option value="true">Active</option>
              <option value="false">Suspended</option>
            </select>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-[#737373]">Loading customers…</p>
          ) : customers.length === 0 ? (
            <p className="p-6 text-sm text-[#737373]">No customers found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Orders</th>
                    <th className="px-5 py-3 font-medium">Total Spent</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Joined</th>
                    <th className="px-5 py-3 font-medium text-right">Record</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efefef]">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#fafafa]">
                      <td className="px-5 py-3 font-medium text-[#141414]">
                        {c.firstName} {c.lastName}
                      </td>
                      <td className="px-5 py-3 text-[#525252]">{c.email}</td>
                      <td className="px-5 py-3 text-[#141414]">{c.orderCount}</td>
                      <td className="px-5 py-3 font-medium text-[#141414]">
                        {formatNaira(c.totalSpentMinor)}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] uppercase tracking-[0.08em] ${
                            c.isActive
                              ? 'bg-[#eef5ef] text-[#2c5e3b]'
                              : 'bg-[#fdf3f3] text-[#7a2e2e]'
                          }`}
                        >
                          {c.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-[#737373]">{formatDate(c.createdAt)}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openDetail(c.id)}
                          className="border border-[#d4d4d4] px-3 py-1 text-xs hover:border-[#141414] cursor-pointer"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="px-5 py-3 border-t border-[#e5e5e5] flex items-center justify-between text-xs text-[#525252]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        {detail && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#e5e5e5] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
              <div className="flex items-start justify-between border-b border-[#e5e5e5] pb-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#737373]">
                    Customer Profile
                  </p>
                  <h2 className="text-2xl text-[#141414]">
                    {detail.customer.firstName} {detail.customer.lastName}
                  </h2>
                  <p className="text-xs text-[#525252]">
                    {detail.customer.email} {detail.customer.phone ? `• ${detail.customer.phone}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="border border-[#d4d4d4] px-2.5 py-1 text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373] mb-2">
                  Saved Shipping Addresses ({detail.addresses.length})
                </p>
                {detail.addresses.length === 0 ? (
                  <p className="text-xs text-[#737373]">No saved addresses.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {detail.addresses.map((a) => (
                      <div key={a.id} className="bg-[#f8f8f7] p-3">
                        <p className="font-medium text-[#141414]">
                          {a.label} {a.isDefault ? '(Default)' : ''}
                        </p>
                        <p className="text-[#525252]">{a.recipientName} • {a.phone}</p>
                        <p className="text-[#525252]">
                          {a.line1}, {a.city}, {a.state}, {a.country}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373] mb-2">
                  Order History ({detail.orders.length})
                </p>
                {detail.orders.length === 0 ? (
                  <p className="text-xs text-[#737373]">No orders yet.</p>
                ) : (
                  <div className="border border-[#e5e5e5] divide-y divide-[#efefef] text-xs">
                    {detail.orders.map((o) => (
                      <div key={o.id} className="p-3 flex items-center justify-between">
                        <div>
                          <p className="font-medium text-[#141414]">{o.orderNumber}</p>
                          <p className="text-[#737373]">{formatDate(o.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium text-[#141414]">{formatNaira(o.totalMinor)}</p>
                          <p className="uppercase text-[10px] text-[#525252]">{o.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-[#e5e5e5] pt-4 flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => toggleStatus(detail.customer.id, !detail.customer.isActive)}
                  className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                    detail.customer.isActive
                      ? 'border border-[#7a2e2e] text-[#7a2e2e] hover:bg-[#fdf3f3]'
                      : 'bg-[#141414] text-white'
                  }`}
                >
                  {detail.customer.isActive ? 'Suspend Account' : 'Reactivate Account'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </AdminHeader>
  );
}
