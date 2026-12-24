import { useEffect, useState } from 'react';
import AdminHeader from '../components/AdminHeader';
import {
  fetchAdminOrder,
  fetchAdminOrders,
  refundAdminOrder,
  updateAdminOrderStatus,
} from '../services/adminApi';

const STATUS_OPTIONS = ['', 'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];
const FULFILLMENT_TRANSITIONS = ['processing', 'shipped', 'delivered'];

function formatMoney(amountMinor = 0, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
  }).format((amountMinor || 0) / 100);
}

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function loadOrders(targetPage = page, targetStatus = statusFilter) {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminOrders({ page: targetPage, limit: 20, status: targetStatus });
      setOrders(res?.data || []);
      setPagination(res?.pagination || { page: targetPage, totalPages: 1, total: (res?.data || []).length });
    } catch (err) {
      setError(err.message || 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders(page, statusFilter);
  }, [page, statusFilter]);

  async function openOrder(id) {
    setDetailLoading(true);
    setFeedback('');
    setError('');
    try {
      const res = await fetchAdminOrder(id);
      setSelected(res?.data || null);
    } catch (err) {
      setError(err.message || 'Unable to load order details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleStatusUpdate(orderId, nextStatus) {
    setActionBusy(true);
    setFeedback('');
    setError('');
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      setFeedback(`Order status updated to ${nextStatus}.`);
      await Promise.all([openOrder(orderId), loadOrders(page, statusFilter)]);
    } catch (err) {
      setError(err.message || 'Unable to update order status.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRefund(orderId) {
    if (!window.confirm('Initiate a Paystack refund for this order?')) return;
    setActionBusy(true);
    setFeedback('');
    setError('');
    try {
      const res = await refundAdminOrder(orderId);
      setFeedback(res?.message || 'Refund initiated.');
      await Promise.all([openOrder(orderId), loadOrders(page, statusFilter)]);
    } catch (err) {
      setError(err.message || 'Unable to refund order.');
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <AdminHeader>
      <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#737373]">Commerce</p>
            <h1 className="text-2xl font-medium tracking-tight mt-1">Orders</h1>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="border border-[#d4d4d4] bg-white px-3 py-2 text-sm"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt || 'all'} value={opt}>
                  {opt ? opt.replace(/_/g, ' ') : 'All statuses'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
        {feedback && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{feedback}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-[#e5e5e5]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f0]">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#737373]">Loading orders…</td>
                    </tr>
                  ) : orders.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#737373]">No orders found.</td>
                    </tr>
                  ) : (
                    orders.map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => openOrder(order.id)}
                        className={`cursor-pointer hover:bg-[#fafaf9] ${
                          selected?.order?.id === order.id ? 'bg-[#f5f5f4]' : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-medium">{order.orderNumber || order.id}</td>
                        <td className="px-4 py-3 capitalize">{(order.status || '').replace(/_/g, ' ')}</td>
                        <td className="px-4 py-3">{formatMoney(order.totalMinor, order.currency)}</td>
                        <td className="px-4 py-3 text-[#737373]">
                          {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-[#e5e5e5] flex items-center justify-between text-xs text-[#737373]">
                <span>Page {pagination.page} of {pagination.totalPages}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 border border-[#d4d4d4] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-2.5 py-1 border border-[#d4d4d4] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#e5e5e5] p-5 space-y-4">
            <h2 className="text-sm font-medium uppercase tracking-[0.12em] text-[#737373]">Order Detail</h2>
            {detailLoading ? (
              <p className="text-sm text-[#737373]">Loading details…</p>
            ) : !selected?.order ? (
              <p className="text-sm text-[#737373]">Select an order to view items, payment, and fulfillment actions.</p>
            ) : (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="font-medium text-base">{selected.order.orderNumber || selected.order.id}</p>
                  <p className="text-[#737373] capitalize">Status: {(selected.order.status || '').replace(/_/g, ' ')}</p>
                  <p className="text-[#737373]">Total: {formatMoney(selected.order.totalMinor, selected.order.currency)}</p>
                  {selected.payment?.status && (
                    <p className="text-[#737373]">Payment: {selected.payment.status}</p>
                  )}
                </div>

                <div>
                  <p className="text-xs uppercase tracking-[0.12em] text-[#737373] mb-2">Items</p>
                  {(selected.items || []).length === 0 ? (
                    <p className="text-xs text-[#737373]">No line items.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {selected.items.map((item) => (
                        <li key={item.id} className="flex justify-between gap-2">
                          <span>{item.productName || item.sku || 'Item'} × {item.quantity}</span>
                          <span>{formatMoney(item.lineTotalMinor ?? item.unitPriceMinor, selected.order.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="pt-2 border-t border-[#e5e5e5] space-y-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-[#737373]">Fulfillment</p>
                  <div className="flex flex-wrap gap-2">
                    {FULFILLMENT_TRANSITIONS.map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        disabled={actionBusy || selected.order.status === nextStatus}
                        onClick={() => handleStatusUpdate(selected.order.id, nextStatus)}
                        className="px-3 py-1.5 text-xs border border-[#141414] hover:bg-[#141414] hover:text-white disabled:opacity-40 capitalize"
                      >
                        Mark {nextStatus}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#e5e5e5]">
                  <button
                    type="button"
                    disabled={actionBusy || selected.order.status === 'refunded'}
                    onClick={() => handleRefund(selected.order.id)}
                    className="w-full px-3 py-2 text-xs border border-red-600 text-red-700 hover:bg-red-50 disabled:opacity-40"
                  >
                    Refund Order via Paystack
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminHeader>
  );
}
