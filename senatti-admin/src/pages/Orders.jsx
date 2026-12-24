import { useCallback, useEffect, useState } from 'react';
import AdminHeader from '../components/AdminHeader';
import { useAuth } from '../context/AuthContext';
import {
  fetchAdminOrderDetail,
  fetchAdminOrders,
  fetchAdminPayments,
  refundAdminOrder,
  updateAdminOrderStatus,
} from '../services/adminApi';

function formatNaira(minor) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(Number(minor || 0) / 100);
}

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

const STATUS_BADGE = {
  pending_payment: 'bg-[#f4efe4] text-[#6d5932]',
  paid: 'bg-[#eef5ef] text-[#2c5e3b]',
  processing: 'bg-[#eef3f8] text-[#2a4a6d]',
  shipped: 'bg-[#eef3f8] text-[#2a4a6d]',
  delivered: 'bg-[#eef5ef] text-[#2c5e3b]',
  cancelled: 'bg-[#f5f5f4] text-[#525252]',
  refunded: 'bg-[#fdf3f3] text-[#7a2e2e]',
  succeeded: 'bg-[#eef5ef] text-[#2c5e3b]',
  pending: 'bg-[#f4efe4] text-[#6d5932]',
  failed: 'bg-[#fdf3f3] text-[#7a2e2e]',
};

const NEXT_STATUS_OPTIONS = {
  paid: ['processing', 'shipped'],
  processing: ['shipped'],
  shipped: ['delivered'],
};

export default function Orders() {
  const { clearSession } = useAuth();
  const [tab, setTab] = useState('orders');

  const [orders, setOrders] = useState([]);
  const [orderPagination, setOrderPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [orderPage, setOrderPage] = useState(1);
  const [orderStatus, setOrderStatus] = useState('');
  const [orderSearch, setOrderSearch] = useState('');

  const [payments, setPayments] = useState([]);
  const [paymentPagination, setPaymentPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [paymentPage, setPaymentPage] = useState(1);
  const [paymentStatus, setPaymentStatus] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminOrders({
        page: orderPage,
        limit: 20,
        status: orderStatus,
        search: orderSearch,
      });
      setOrders(res.data || []);
      setOrderPagination(res.pagination || { page: orderPage, totalPages: 0, total: 0 });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
        return;
      }
      setError(err.message || 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [orderPage, orderStatus, orderSearch, clearSession]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminPayments({
        page: paymentPage,
        limit: 20,
        status: paymentStatus,
        search: paymentSearch,
      });
      setPayments(res.data || []);
      setPaymentPagination(res.pagination || { page: paymentPage, totalPages: 0, total: 0 });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
        return;
      }
      setError(err.message || 'Unable to load payments.');
    } finally {
      setLoading(false);
    }
  }, [paymentPage, paymentStatus, paymentSearch, clearSession]);

  useEffect(() => {
    if (tab === 'orders') loadOrders();
    else loadPayments();
  }, [tab, loadOrders, loadPayments]);

  const openOrderDetail = async (orderId) => {
    setDetailLoading(true);
    setError('');
    try {
      const res = await fetchAdminOrderDetail(orderId);
      setSelectedOrder(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load order details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusTransition = async (orderId, nextStatus) => {
    setActionBusy(true);
    setError('');
    setNotice('');
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      setNotice(`Order updated to ${nextStatus}.`);
      await Promise.all([loadOrders(), openOrderDetail(orderId)]);
    } catch (err) {
      setError(err.message || 'Failed to update order status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRefund = async (orderId) => {
    if (!window.confirm('Issue a full Paystack refund for this order?')) return;
    setActionBusy(true);
    setError('');
    setNotice('');
    try {
      await refundAdminOrder(orderId);
      setNotice('Order refunded.');
      await Promise.all([loadOrders(), openOrderDetail(orderId)]);
    } catch (err) {
      setError(err.message || 'Refund failed.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminHeader>
      <main className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#737373]">Commerce</p>
            <h1 className="text-3xl text-[#141414] mt-1">Orders &amp; Payments</h1>
          </div>
          <div className="flex border border-[#d4d4d4] bg-white">
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                tab === 'orders' ? 'bg-[#141414] text-white' : 'text-[#525252] hover:text-[#141414]'
              }`}
            >
              Orders ({orderPagination.total || 0})
            </button>
            <button
              type="button"
              onClick={() => setTab('payments')}
              className={`px-4 py-2 text-xs font-medium cursor-pointer ${
                tab === 'payments' ? 'bg-[#141414] text-white' : 'text-[#525252] hover:text-[#141414]'
              }`}
            >
              Paystack Ledger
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

        {tab === 'orders' ? (
          <section className="border border-[#e5e5e5] bg-white">
            <div className="p-4 border-b border-[#e5e5e5] flex flex-col sm:flex-row gap-3">
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setOrderPage(1);
                }}
                placeholder="Search order #, customer name or email…"
                className="flex-1 border border-[#d4d4d4] px-3 py-2 text-sm focus:outline-none focus:border-[#141414]"
              />
              <select
                value={orderStatus}
                onChange={(e) => {
                  setOrderStatus(e.target.value);
                  setOrderPage(1);
                }}
                className="border border-[#d4d4d4] px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#141414]"
              >
                <option value="">All statuses</option>
                <option value="pending_payment">Pending Payment</option>
                <option value="paid">Paid</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>

            {loading ? (
              <p className="p-6 text-sm text-[#737373]">Loading orders…</p>
            ) : orders.length === 0 ? (
              <p className="p-6 text-sm text-[#737373]">No matching orders found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Order</th>
                      <th className="px-5 py-3 font-medium">Customer</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Voucher</th>
                      <th className="px-5 py-3 font-medium">Total</th>
                      <th className="px-5 py-3 font-medium">Created</th>
                      <th className="px-5 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efefef]">
                    {orders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#fafafa]">
                        <td className="px-5 py-3 font-medium text-[#141414]">{o.orderNumber}</td>
                        <td className="px-5 py-3 text-[#525252]">
                          <div>{o.customerEmail || o.guestEmail || 'Guest'}</div>
                          {(o.customerFirstName || o.customerLastName) && (
                            <div className="text-xs text-[#8a8a8a]">
                              {[o.customerFirstName, o.customerLastName].filter(Boolean).join(' ')}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 text-[11px] uppercase tracking-[0.08em] ${
                              STATUS_BADGE[o.status] || 'bg-[#f5f5f4] text-[#525252]'
                            }`}
                          >
                            {o.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-[#525252]">
                          {o.voucherDiscountMinor > 0 ? `-${formatNaira(o.voucherDiscountMinor)}` : '—'}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#141414]">
                          {formatNaira(o.totalMinor)}
                        </td>
                        <td className="px-5 py-3 text-[#737373]">{formatDateTime(o.createdAt)}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openOrderDetail(o.id)}
                            className="border border-[#d4d4d4] px-3 py-1 text-xs font-medium hover:border-[#141414] cursor-pointer"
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

            {orderPagination.totalPages > 1 && (
              <div className="px-5 py-3 border-t border-[#e5e5e5] flex items-center justify-between text-xs text-[#525252]">
                <span>
                  Page {orderPagination.page} of {orderPagination.totalPages} ({orderPagination.total} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!orderPagination.hasPreviousPage}
                    onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                    className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!orderPagination.hasNextPage}
                    onClick={() => setOrderPage((p) => p + 1)}
                    className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="border border-[#e5e5e5] bg-white">
            <div className="p-4 border-b border-[#e5e5e5] flex flex-col sm:flex-row gap-3">
              <input
                type="search"
                value={paymentSearch}
                onChange={(e) => {
                  setPaymentSearch(e.target.value);
                  setPaymentPage(1);
                }}
                placeholder="Search Paystack reference, order #, or email…"
                className="flex-1 border border-[#d4d4d4] px-3 py-2 text-sm focus:outline-none focus:border-[#141414]"
              />
              <select
                value={paymentStatus}
                onChange={(e) => {
                  setPaymentStatus(e.target.value);
                  setPaymentPage(1);
                }}
                className="border border-[#d4d4d4] px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#141414]"
              >
                <option value="">All payment statuses</option>
                <option value="pending">Pending</option>
                <option value="succeeded">Succeeded</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>

            {loading ? (
              <p className="p-6 text-sm text-[#737373]">Loading payment ledger…</p>
            ) : payments.length === 0 ? (
              <p className="p-6 text-sm text-[#737373]">No payment records found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Reference</th>
                      <th className="px-5 py-3 font-medium">Order</th>
                      <th className="px-5 py-3 font-medium">Customer</th>
                      <th className="px-5 py-3 font-medium">Amount</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Paid At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efefef]">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#fafafa]">
                        <td className="px-5 py-3 font-mono text-xs text-[#141414]">
                          {p.providerReference}
                        </td>
                        <td className="px-5 py-3 text-[#141414]">{p.orderNumber || '—'}</td>
                        <td className="px-5 py-3 text-[#525252]">{p.customerEmail || 'Guest'}</td>
                        <td className="px-5 py-3 font-medium text-[#141414]">
                          {formatNaira(p.amountMinor)}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 text-[11px] uppercase tracking-[0.08em] ${
                              STATUS_BADGE[p.status] || 'bg-[#f5f5f4] text-[#525252]'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-[#737373]">
                          {formatDateTime(p.paidAt || p.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {paymentPagination.totalPages > 1 && (
              <div className="px-5 py-3 border-t border-[#e5e5e5] flex items-center justify-between text-xs text-[#525252]">
                <span>
                  Page {paymentPagination.page} of {paymentPagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!paymentPagination.hasPreviousPage}
                    onClick={() => setPaymentPage((p) => Math.max(1, p - 1))}
                    className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!paymentPagination.hasNextPage}
                    onClick={() => setPaymentPage((p) => p + 1)}
                    className="border border-[#d4d4d4] px-3 py-1 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {(detailLoading || selectedOrder) && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#e5e5e5] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
              {detailLoading ? (
                <p className="text-sm text-[#737373]">Loading order details…</p>
              ) : (
                <>
                  <div className="flex items-start justify-between border-b border-[#e5e5e5] pb-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#737373]">
                        Order Record
                      </p>
                      <h2 className="text-2xl text-[#141414] mt-0.5">
                        {selectedOrder.order.orderNumber}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="text-xs border border-[#d4d4d4] px-2.5 py-1 hover:border-[#141414] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="bg-[#f8f8f7] p-3.5 space-y-1">
                      <p className="uppercase tracking-[0.12em] text-[#737373]">Customer</p>
                      <p className="font-medium text-[#141414]">
                        {selectedOrder.customer
                          ? `${selectedOrder.customer.firstName} ${selectedOrder.customer.lastName}`
                          : selectedOrder.order.shippingAddressSnapshot?.recipientName || 'Guest'}
                      </p>
                      <p className="text-[#525252]">
                        {selectedOrder.customer?.email || selectedOrder.order.guestEmail || '—'}
                      </p>
                      <p className="text-[#525252]">
                        {selectedOrder.order.shippingAddressSnapshot?.phone || '—'}
                      </p>
                    </div>

                    <div className="bg-[#f8f8f7] p-3.5 space-y-1">
                      <p className="uppercase tracking-[0.12em] text-[#737373]">Shipping Address</p>
                      <p className="text-[#141414]">
                        {selectedOrder.order.shippingAddressSnapshot?.line1}
                        {selectedOrder.order.shippingAddressSnapshot?.line2
                          ? `, ${selectedOrder.order.shippingAddressSnapshot.line2}`
                          : ''}
                      </p>
                      <p className="text-[#525252]">
                        {[
                          selectedOrder.order.shippingAddressSnapshot?.city,
                          selectedOrder.order.shippingAddressSnapshot?.state,
                          selectedOrder.order.shippingAddressSnapshot?.country,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373] mb-2">
                      Line Items
                    </p>
                    <div className="border border-[#e5e5e5] divide-y divide-[#efefef] text-xs">
                      {selectedOrder.items.map((item) => (
                        <div key={item.id} className="p-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="font-medium text-[#141414]">
                              {item.productNameSnapshot} ({item.sizeSnapshot}) &times; {item.quantity}
                            </p>
                            <p className="text-[#737373]">SKU: {item.skuSnapshot}</p>
                            {item.measurements && (
                              <p className="text-[#525252] mt-1 font-mono">
                                Measurements: {JSON.stringify(item.measurements)}
                              </p>
                            )}
                          </div>
                          <p className="font-medium text-[#141414]">
                            {formatNaira(item.lineTotalMinor)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[#e5e5e5] pt-3 text-xs space-y-1">
                    <div className="flex justify-between text-[#525252]">
                      <span>Subtotal</span>
                      <span>{formatNaira(selectedOrder.order.subtotalMinor)}</span>
                    </div>
                    <div className="flex justify-between text-[#525252]">
                      <span>Shipping</span>
                      <span>{formatNaira(selectedOrder.order.shippingMinor)}</span>
                    </div>
                    {selectedOrder.order.voucherDiscountMinor > 0 && (
                      <div className="flex justify-between text-[#2c5e3b]">
                        <span>
                          Voucher{' '}
                          {selectedOrder.voucher ? `(****${selectedOrder.voucher.codeLastFour})` : ''}
                        </span>
                        <span>-{formatNaira(selectedOrder.order.voucherDiscountMinor)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-medium text-[#141414] pt-1 border-t border-[#efefef]">
                      <span>Total</span>
                      <span>{formatNaira(selectedOrder.order.totalMinor)}</span>
                    </div>
                    {selectedOrder.payment && (
                      <div className="flex justify-between text-[#737373] pt-1">
                        <span>Paystack Ref: {selectedOrder.payment.providerReference}</span>
                        <span>Payment: {selectedOrder.payment.status}</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-[#e5e5e5] pt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {(NEXT_STATUS_OPTIONS[selectedOrder.order.status] || []).map((nextStatus) => (
                        <button
                          key={nextStatus}
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleStatusTransition(selectedOrder.order.id, nextStatus)}
                          className="bg-[#141414] text-white px-3.5 py-2 text-xs font-medium uppercase tracking-[0.08em] hover:bg-[#2a2a2a] disabled:opacity-50 cursor-pointer"
                        >
                          Mark {nextStatus}
                        </button>
                      ))}
                    </div>

                    {['paid', 'processing', 'shipped', 'delivered'].includes(
                      selectedOrder.order.status
                    ) && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleRefund(selectedOrder.order.id)}
                        className="border border-[#7a2e2e] text-[#7a2e2e] px-3.5 py-2 text-xs font-medium hover:bg-[#fdf3f3] disabled:opacity-50 cursor-pointer"
                      >
                        Refund Order
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </AdminHeader>
  );
}
