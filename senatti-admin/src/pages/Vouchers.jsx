import { useCallback, useEffect, useState } from 'react';
import AdminHeader from '../components/AdminHeader';
import { useAuth } from '../context/AuthContext';
import {
  fetchAdminVoucherDetail,
  fetchAdminVouchers,
  issueAdminVoucher,
  lookupAdminVoucher,
  redeemAdminVoucher,
  revokeAdminVoucher,
} from '../services/adminApi';

function formatMoney(minor, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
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

const STATUS_BADGE = {
  active: 'bg-[#eef5ef] text-[#2c5e3b]',
  redeemed: 'bg-[#eef3f8] text-[#2a4a6d]',
  revoked: 'bg-[#fdf3f3] text-[#7a2e2e]',
  expired: 'bg-[#f5f5f4] text-[#525252]',
};

export default function Vouchers() {
  const { clearSession } = useAuth();

  const [vouchers, setVouchers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [issuedCodeBanner, setIssuedCodeBanner] = useState('');

  // Issue form
  const [amountNaira, setAmountNaira] = useState('50000');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [note, setNote] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [issuing, setIssuing] = useState(false);

  // Lookup by code
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState(null);

  // Detail modal
  const [detail, setDetail] = useState(null);
  const [redeemCode, setRedeemCode] = useState('');
  const [redeemNaira, setRedeemNaira] = useState('');
  const [redeemRef, setRedeemRef] = useState('');
  const [revokeReason, setRevokeReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadVouchers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminVouchers({ page, limit: 20, status, search });
      setVouchers(res.data || []);
      setPagination(res.pagination || { page, totalPages: 0, total: 0 });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSession();
        return;
      }
      setError(err.message || 'Unable to load vouchers.');
    } finally {
      setLoading(false);
    }
  }, [page, status, search, clearSession]);

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  const handleIssue = async (e) => {
    e.preventDefault();
    setIssuing(true);
    setError('');
    setIssuedCodeBanner('');
    try {
      const amountMinor = Math.round(Number(amountNaira) * 100);
      const idempotencyKey = crypto.randomUUID ? crypto.randomUUID() : `v-${Date.now()}`;
      const res = await issueAdminVoucher({
        amountMinor,
        currency: 'NGN',
        recipientEmail: recipientEmail.trim() || undefined,
        note: note.trim() || undefined,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
        idempotencyKey,
      });
      if (res.data?.code) {
        setIssuedCodeBanner(res.data.code);
      }
      setRecipientEmail('');
      setNote('');
      setExpiresAt('');
      await loadVouchers();
    } catch (err) {
      setError(err.message || 'Unable to issue voucher.');
    } finally {
      setIssuing(false);
    }
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    setError('');
    setLookupResult(null);
    if (!lookupCode.trim()) return;
    try {
      const res = await lookupAdminVoucher(lookupCode.trim());
      setLookupResult(res.data.voucher);
    } catch (err) {
      setError(err.message || 'Voucher lookup failed.');
    }
  };

  const openDetail = async (voucherId) => {
    setError('');
    try {
      const res = await fetchAdminVoucherDetail(voucherId);
      setDetail(res.data);
      setRedeemCode('');
      setRedeemNaira('');
      setRedeemRef('');
      setRevokeReason('');
    } catch (err) {
      setError(err.message || 'Unable to load voucher ledger.');
    }
  };

  const handleRedeem = async (e) => {
    e.preventDefault();
    if (!detail?.voucher) return;
    setBusy(true);
    setError('');
    try {
      await redeemAdminVoucher(detail.voucher.id, {
        code: redeemCode.trim(),
        amountMinor: Math.round(Number(redeemNaira) * 100),
        externalReference: redeemRef.trim(),
        idempotencyKey: crypto.randomUUID ? crypto.randomUUID() : `redeem-${Date.now()}`,
      });
      await Promise.all([loadVouchers(), openDetail(detail.voucher.id)]);
    } catch (err) {
      setError(err.message || 'Voucher redemption failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (e) => {
    e.preventDefault();
    if (!detail?.voucher || !revokeReason.trim()) return;
    setBusy(true);
    setError('');
    try {
      await revokeAdminVoucher(detail.voucher.id, revokeReason.trim());
      await Promise.all([loadVouchers(), openDetail(detail.voucher.id)]);
    } catch (err) {
      setError(err.message || 'Voucher revocation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminHeader>
      <main className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#737373]">Commerce</p>
          <h1 className="text-3xl text-[#141414] mt-1">Vouchers &amp; Monetary Ledger</h1>
        </div>

        {error && (
          <div className="border border-[#e5b8b8] bg-[#fdf3f3] px-4 py-3 text-sm text-[#7a2e2e]">
            {error}
          </div>
        )}

        {issuedCodeBanner && (
          <div className="border border-[#b9d6be] bg-[#eef5ef] px-4 py-4 text-sm text-[#2c5e3b] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="font-medium">Voucher issued — copy this code now (shown once only):</p>
              <p className="font-mono text-base mt-1 text-[#141414]">{issuedCodeBanner}</p>
            </div>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(issuedCodeBanner)}
              className="border border-[#2c5e3b] px-3 py-1.5 text-xs font-medium hover:bg-[#2c5e3b] hover:text-white cursor-pointer"
            >
              Copy Code
            </button>
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleIssue}
            className="border border-[#e5e5e5] bg-white p-5 space-y-3"
          >
            <h2 className="text-lg text-[#141414]">Issue New Voucher</h2>
            <div>
              <label className="block text-xs text-[#525252] mb-1">Amount (NGN)</label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={amountNaira}
                onChange={(e) => setAmountNaira(e.target.value)}
                className="w-full border border-[#d4d4d4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#525252] mb-1">
                Recipient Email (optional lock)
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="client@example.com"
                className="w-full border border-[#d4d4d4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#525252] mb-1">Expires At (optional)</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full border border-[#d4d4d4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#525252] mb-1">Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VIP gift / store credit"
                className="w-full border border-[#d4d4d4] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={issuing}
              className="w-full bg-[#141414] text-white py-2.5 text-xs font-medium uppercase tracking-[0.1em] hover:bg-[#2a2a2a] disabled:opacity-50 cursor-pointer"
            >
              {issuing ? 'Issuing…' : 'Issue Voucher'}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-4">
            <form
              onSubmit={handleLookup}
              className="border border-[#e5e5e5] bg-white p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
            >
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Lookup voucher by code (e.g. SNTT-XXXX-XXXX-XXXX-XXXX)"
                className="flex-1 border border-[#d4d4d4] px-3 py-2 text-sm font-mono"
              />
              <button
                type="submit"
                className="border border-[#141414] px-4 py-2 text-xs font-medium hover:bg-[#141414] hover:text-white cursor-pointer"
              >
                Lookup Code
              </button>
            </form>

            {lookupResult && (
              <div className="border border-[#e5e5e5] bg-white p-4 text-xs flex items-center justify-between">
                <div>
                  <p className="font-medium text-[#141414]">
                    ****{lookupResult.codeSuffix} &mdash;{' '}
                    {formatMoney(lookupResult.remainingAmountMinor, lookupResult.currency)} remaining
                  </p>
                  <p className="text-[#737373]">
                    Status: {lookupResult.status} | Recipient: {lookupResult.recipientEmail || 'Any'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openDetail(lookupResult.id)}
                  className="border border-[#d4d4d4] px-3 py-1 hover:border-[#141414] cursor-pointer"
                >
                  Open Ledger
                </button>
              </div>
            )}

            <div className="border border-[#e5e5e5] bg-white">
              <div className="p-4 border-b border-[#e5e5e5] flex flex-col sm:flex-row gap-3">
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by recipient email or last 4…"
                  className="flex-1 border border-[#d4d4d4] px-3 py-2 text-sm"
                />
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                  className="border border-[#d4d4d4] px-3 py-2 text-sm bg-white"
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="redeemed">Redeemed</option>
                  <option value="revoked">Revoked</option>
                  <option value="expired">Expired</option>
                </select>
              </div>

              {loading ? (
                <p className="p-6 text-sm text-[#737373]">Loading vouchers…</p>
              ) : vouchers.length === 0 ? (
                <p className="p-6 text-sm text-[#737373]">No vouchers found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                      <tr>
                        <th className="px-4 py-3 font-medium">Suffix</th>
                        <th className="px-4 py-3 font-medium">Balance</th>
                        <th className="px-4 py-3 font-medium">Recipient</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Created</th>
                        <th className="px-4 py-3 font-medium text-right">Ledger</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#efefef]">
                      {vouchers.map((v) => (
                        <tr key={v.id} className="hover:bg-[#fafafa]">
                          <td className="px-4 py-3 font-mono text-xs">****{v.codeSuffix}</td>
                          <td className="px-4 py-3">
                            <span className="font-medium text-[#141414]">
                              {formatMoney(v.remainingAmountMinor, v.currency)}
                            </span>
                            <span className="text-xs text-[#8a8a8a] block">
                              of {formatMoney(v.initialAmountMinor, v.currency)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#525252]">
                            {v.recipientEmail || 'Any'}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] uppercase tracking-[0.08em] ${
                                STATUS_BADGE[v.status] || 'bg-[#f5f5f4]'
                              }`}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#737373]">
                            {formatDate(v.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openDetail(v.id)}
                              className="border border-[#d4d4d4] px-3 py-1 text-xs hover:border-[#141414] cursor-pointer"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {pagination.totalPages > 1 && (
                <div className="px-4 py-3 border-t border-[#e5e5e5] flex items-center justify-between text-xs text-[#525252]">
                  <span>
                    Page {pagination.page} of {pagination.totalPages}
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
            </div>
          </div>
        </section>

        {detail && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#e5e5e5] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
              <div className="flex items-start justify-between border-b border-[#e5e5e5] pb-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#737373]">
                    Voucher Ledger
                  </p>
                  <h2 className="text-2xl text-[#141414] font-mono">
                    ****{detail.voucher.codeSuffix}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDetail(null)}
                  className="border border-[#d4d4d4] px-2.5 py-1 text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs bg-[#f8f8f7] p-3.5">
                <div>
                  <p className="text-[#737373]">Remaining</p>
                  <p className="font-medium text-sm text-[#141414]">
                    {formatMoney(detail.voucher.remainingAmountMinor, detail.voucher.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[#737373]">Status</p>
                  <p className="font-medium text-sm text-[#141414] uppercase">
                    {detail.voucher.status}
                  </p>
                </div>
                <div>
                  <p className="text-[#737373]">Expires</p>
                  <p className="font-medium text-sm text-[#141414]">
                    {formatDate(detail.voucher.expiresAt)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373] mb-2">
                  Immutable Audit Entries
                </p>
                <div className="border border-[#e5e5e5] divide-y divide-[#efefef] text-xs">
                  {detail.ledger.map((entry) => (
                    <div key={entry.id} className="p-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium uppercase text-[#141414]">{entry.entryType}</p>
                        <p className="text-[#737373]">
                          {entry.note || '—'} {entry.externalReference ? `(${entry.externalReference})` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-[#141414]">
                          {formatMoney(entry.amountMinor, detail.voucher.currency)}
                        </p>
                        <p className="text-[#8a8a8a]">{formatDate(entry.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {detail.voucher.status === 'active' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#e5e5e5] pt-4">
                  <form onSubmit={handleRedeem} className="space-y-2">
                    <p className="text-xs font-medium text-[#141414]">Manual Redemption</p>
                    <input
                      type="text"
                      required
                      value={redeemCode}
                      onChange={(e) => setRedeemCode(e.target.value)}
                      placeholder="Presented code"
                      className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs font-mono"
                    />
                    <input
                      type="number"
                      min="1"
                      required
                      value={redeemNaira}
                      onChange={(e) => setRedeemNaira(e.target.value)}
                      placeholder="Amount (NGN)"
                      className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={redeemRef}
                      onChange={(e) => setRedeemRef(e.target.value)}
                      placeholder="External reference (e.g. POS-001)"
                      className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full bg-[#141414] text-white py-2 text-xs font-medium cursor-pointer"
                    >
                      Redeem
                    </button>
                  </form>

                  <form onSubmit={handleRevoke} className="space-y-2">
                    <p className="text-xs font-medium text-[#7a2e2e]">Revoke Voucher</p>
                    <input
                      type="text"
                      required
                      value={revokeReason}
                      onChange={(e) => setRevokeReason(e.target.value)}
                      placeholder="Reason for revocation"
                      className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full border border-[#7a2e2e] text-[#7a2e2e] py-2 text-xs font-medium hover:bg-[#fdf3f3] cursor-pointer"
                    >
                      Permanently Revoke
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </AdminHeader>
  );
}
