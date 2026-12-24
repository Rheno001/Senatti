import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminHeader from '../components/AdminHeader';
import { useAuth } from '../context/AuthContext';
import { fetchAdminOverview } from '../services/adminApi';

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

const ORDER_STATUS_BADGE = {
  pending_payment: 'bg-[#f4efe4] text-[#6d5932]',
  paid: 'bg-[#eef5ef] text-[#2c5e3b]',
  processing: 'bg-[#eef3f8] text-[#2a4a6d]',
  shipped: 'bg-[#eef3f8] text-[#2a4a6d]',
  delivered: 'bg-[#eef5ef] text-[#2c5e3b]',
  cancelled: 'bg-[#f5f5f4] text-[#525252]',
  refunded: 'bg-[#fdf3f3] text-[#7a2e2e]',
};

export default function Overview() {
  const { clearSession } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await fetchAdminOverview();
        if (active) setData(res.data);
      } catch (err) {
        if (!active) return;
        if (err.status === 401 || err.status === 403) {
          clearSession();
          return;
        }
        setError(err.message || 'Unable to load dashboard overview.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [clearSession]);

  return (
    <AdminHeader>
      <main className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#737373]">
              House of Senatti
            </p>
            <h1 className="text-3xl text-[#141414] mt-1">Executive Overview</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/orders"
              className="border border-[#d4d4d4] bg-white px-3.5 py-2 text-xs font-medium text-[#141414] hover:border-[#141414] transition-colors"
            >
              Manage Orders
            </Link>
            <Link
              to="/vouchers"
              className="border border-[#d4d4d4] bg-white px-3.5 py-2 text-xs font-medium text-[#141414] hover:border-[#141414] transition-colors"
            >
              Issue Voucher
            </Link>
            <Link
              to="/emails"
              className="bg-[#141414] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2a2a2a] transition-colors"
            >
              Compose Campaign
            </Link>
          </div>
        </div>

        {error && (
          <div className="border border-[#e5b8b8] bg-[#fdf3f3] px-4 py-3 text-sm text-[#7a2e2e]">
            {error}
          </div>
        )}

        {loading && !data ? (
          <div className="border border-[#e5e5e5] bg-white p-8 text-sm text-[#737373]">
            Loading overview metrics…
          </div>
        ) : data ? (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="border border-[#e5e5e5] bg-white p-5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373]">Net Revenue</p>
                <p className="text-2xl font-medium text-[#141414] mt-2">
                  {formatNaira(data.revenue.netRevenueMinor)}
                </p>
                <p className="text-xs text-[#737373] mt-1">
                  Refunded: {formatNaira(data.revenue.refundedMinor)}
                </p>
              </div>

              <div className="border border-[#e5e5e5] bg-white p-5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373]">
                  Orders &amp; Fulfillment
                </p>
                <p className="text-2xl font-medium text-[#141414] mt-2">{data.orders.total}</p>
                <p className="text-xs text-[#737373] mt-1">
                  Pending fulfillment: {data.orders.pendingFulfillment}
                </p>
              </div>

              <div className="border border-[#e5e5e5] bg-white p-5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373]">
                  Active Voucher Liability
                </p>
                <p className="text-2xl font-medium text-[#141414] mt-2">
                  {formatNaira(data.vouchers.remainingLiabilityMinor)}
                </p>
                <p className="text-xs text-[#737373] mt-1">
                  {data.vouchers.activeCount} active voucher(s)
                </p>
              </div>

              <div className="border border-[#e5e5e5] bg-white p-5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373]">
                  Customers &amp; Waitlist
                </p>
                <p className="text-2xl font-medium text-[#141414] mt-2">
                  {data.audience.totalCustomers}
                </p>
                <p className="text-xs text-[#737373] mt-1">
                  Waitlist: {data.audience.eligibleWaitlist} eligible / {data.audience.totalWaitlist}
                </p>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 border border-[#e5e5e5] bg-white">
                <div className="px-5 py-4 border-b border-[#e5e5e5] flex items-center justify-between">
                  <h2 className="text-lg text-[#141414]">Recent Orders</h2>
                  <Link to="/orders" className="text-xs text-[#525252] underline hover:text-[#141414]">
                    View all
                  </Link>
                </div>
                {data.orders.recent.length === 0 ? (
                  <p className="p-5 text-sm text-[#737373]">No orders recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                        <tr>
                          <th className="px-5 py-3 font-medium">Order</th>
                          <th className="px-5 py-3 font-medium">Customer</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                          <th className="px-5 py-3 font-medium">Total</th>
                          <th className="px-5 py-3 font-medium">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#efefef]">
                        {data.orders.recent.map((o) => (
                          <tr key={o.id} className="hover:bg-[#fafafa]">
                            <td className="px-5 py-3 font-medium text-[#141414]">{o.orderNumber}</td>
                            <td className="px-5 py-3 text-[#525252]">
                              {o.customerEmail || 'Guest'}
                            </td>
                            <td className="px-5 py-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] uppercase tracking-[0.08em] ${
                                  ORDER_STATUS_BADGE[o.status] || 'bg-[#f5f5f4] text-[#525252]'
                                }`}
                              >
                                {o.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-[#141414]">{formatNaira(o.totalMinor)}</td>
                            <td className="px-5 py-3 text-[#737373]">{formatDate(o.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="border border-[#e5e5e5] bg-white">
                <div className="px-5 py-4 border-b border-[#e5e5e5] flex items-center justify-between">
                  <h2 className="text-lg text-[#141414]">Inventory &amp; Low Stock</h2>
                  <Link to="/products" className="text-xs text-[#525252] underline hover:text-[#141414]">
                    Products
                  </Link>
                </div>
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#f8f8f7] p-3">
                      <p className="text-[#737373]">Active Products</p>
                      <p className="text-lg font-medium text-[#141414] mt-0.5">
                        {data.inventory.activeProducts}
                      </p>
                    </div>
                    <div className="bg-[#f8f8f7] p-3">
                      <p className="text-[#737373]">Available / Reserved</p>
                      <p className="text-lg font-medium text-[#141414] mt-0.5">
                        {data.inventory.availableUnits} / {data.inventory.reservedUnits}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#737373] mb-2">
                      Low Stock Alerts (&le; 3 units)
                    </p>
                    {data.inventory.lowStockAlerts.length === 0 ? (
                      <p className="text-xs text-[#737373]">All active variants are well stocked.</p>
                    ) : (
                      <ul className="divide-y divide-[#efefef] text-xs">
                        {data.inventory.lowStockAlerts.map((item) => (
                          <li key={item.variantId} className="py-2 flex items-center justify-between">
                            <div>
                              <p className="font-medium text-[#141414]">
                                {item.productName} ({item.size})
                              </p>
                              <p className="text-[#737373]">{item.sku}</p>
                            </div>
                            <span
                              className={`px-2 py-0.5 font-medium ${
                                item.availableQty === 0
                                  ? 'bg-[#fdf3f3] text-[#7a2e2e]'
                                  : 'bg-[#f4efe4] text-[#6d5932]'
                              }`}
                            >
                              {item.availableQty} left
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </AdminHeader>
  );
}
