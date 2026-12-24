import { useEffect, useState } from 'react';
import AdminHeader from '../components/AdminHeader';
import {
  fetchAdminVoucherDetail,
  fetchAdminVouchers,
  issueAdminVoucher,
  lookupAdminVoucher,
  redeemAdminVoucher,
  revokeAdminVoucher,
} from '../services/adminApi';

function formatMoney(amountMinor = 0, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
  }).format((amountMinor || 0) / 100);
}

export default function Vouchers() {
  const [vouchers, setVouchers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [issuedCode, setIssuedCode] = useState('');

  const [issueForm, setIssueForm] = useState({
    amountMinor: 500000,
    currency: 'NGN',
    recipientEmail: '',
    note: '',
  });
  const [lookupCode, setLookupCode] = useState('');
  const [selected, setSelected] = useState(null);
  const [redeemForm, setRedeemForm] = useState({ code: '', amountMinor: 100000, externalReference: '' });
  const [revokeReason, setRevokeReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadVouchers(targetPage = page) {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminVouchers({ page: targetPage, limit: 20 });
      setVouchers(res?.data || []);
      setPagination(res?.pagination || { page: targetPage, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Unable to load vouchers.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadVouchers(page);
  }, [page]);

  async function handleIssue(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFeedback('');
    setIssuedCode('');
    try {
      const res = await issueAdminVoucher({
        amountMinor: Number(issueForm.amountMinor),
        currency: issueForm.currency,
        recipientEmail: issueForm.recipientEmail.trim(),
        note: issueForm.note.trim(),
        idempotencyKey: `voucher-issue-${Date.now()}`,
      });
      setIssuedCode(res?.data?.code || '');
      setFeedback(res?.message || 'Voucher issued.');
      setIssueForm({ amountMinor: 500000, currency: 'NGN', recipientEmail: '', note: '' });
      await loadVouchers(1);
    } catch (err) {
      setError(err.message || 'Unable to issue voucher.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLookup(e) {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await lookupAdminVoucher(lookupCode.trim());
      if (res?.data?.voucher?.id) {
        await openVoucher(res.data.voucher.id);
      }
    } catch (err) {
      setError(err.message || 'Voucher not found.');
    } finally {
      setBusy(false);
    }
  }

  async function openVoucher(id) {
    setError('');
    try {
      const res = await fetchAdminVoucherDetail(id);
      setSelected(res?.data || null);
    } catch (err) {
      setError(err.message || 'Unable to load voucher ledger.');
    }
  }

  async function handleRedeem(e) {
    e.preventDefault();
    if (!selected?.voucher?.id) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await redeemAdminVoucher(selected.voucher.id, {
        code: redeemForm.code.trim(),
        amountMinor: Number(redeemForm.amountMinor),
        externalReference: redeemForm.externalReference.trim(),
        idempotencyKey: `voucher-redeem-${Date.now()}`,
      });
      setFeedback('Voucher redeemed.');
      setRedeemForm({ code: '', amountMinor: 100000, externalReference: '' });
      await Promise.all([openVoucher(selected.voucher.id), loadVouchers(page)]);
    } catch (err) {
      setError(err.message || 'Unable to redeem voucher.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(e) {
    e.preventDefault();
    if (!selected?.voucher?.id) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await revokeAdminVoucher(selected.voucher.id, revokeReason.trim() || 'Revoked by admin');
      setFeedback(res?.message || 'Voucher revoked.');
      setRevokeReason('');
      await Promise.all([openVoucher(selected.voucher.id), loadVouchers(page)]);
    } catch (err) {
      setError(err.message || 'Unable to revoke voucher.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminHeader>
      <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#737373]">Commerce</p>
            <h1 className="text-2xl font-medium tracking-tight mt-1">Vouchers</h1>
          </div>
          <form onSubmit={handleLookup} className="flex gap-2">
            <input
              type="text"
              placeholder="Lookup code (SNTT-…)"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              className="border border-[#d4d4d4] bg-white px-3 py-2 text-sm"
            />
            <button type="submit" disabled={busy} className="px-4 py-2 bg-[#141414] text-white text-sm">
              Lookup
            </button>
          </form>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
        {feedback && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{feedback}</div>}
        {issuedCode && (
          <div className="p-4 bg-amber-50 border border-amber-300 text-amber-900 text-sm">
            <strong>New Voucher Code (shown once):</strong> <code className="ml-2 font-mono">{issuedCode}</code>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <form onSubmit={handleIssue} className="bg-white border border-[#e5e5e5] p-5 space-y-4">
              <h2 className="text-sm font-medium uppercase tracking-[0.12em] text-[#737373]">Issue Voucher</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <label className="block">
                  <span className="text-xs text-[#737373]">Amount (minor units, e.g. 500000 = ₦5,000)</span>
                  <input
                    type="number"
                    required
                    min={100}
                    value={issueForm.amountMinor}
                    onChange={(e) => setIssueForm((f) => ({ ...f, amountMinor: e.target.value }))}
                    className="mt-1 w-full border border-[#d4d4d4] px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-[#737373]">Recipient Email</span>
                  <input
                    type="email"
                    required
                    value={issueForm.recipientEmail}
                    onChange={(e) => setIssueForm((f) => ({ ...f, recipientEmail: e.target.value }))}
                    className="mt-1 w-full border border-[#d4d4d4] px-3 py-2"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs text-[#737373]">Note</span>
                  <input
                    type="text"
                    value={issueForm.note}
                    onChange={(e) => setIssueForm((f) => ({ ...f, note: e.target.value }))}
                    className="mt-1 w-full border border-[#d4d4d4] px-3 py-2"
                  />
                </label>
              </div>
              <button type="submit" disabled={busy} className="px-4 py-2 bg-[#141414] text-white text-sm">
                Issue Voucher
              </button>
            </form>

            <div className="bg-white border border-[#e5e5e5] overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e5e5e5] text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                  <tr>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Remaining</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f0]">
                  {loading ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-[#737373]">Loading vouchers…</td>
                    </tr>
                  ) : vouchers.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-[#737373]">No vouchers issued yet.</td>
                    </tr>
                  ) : (
                    vouchers.map((v) => (
                      <tr
                        key={v.id}
                        onClick={() => openVoucher(v.id)}
                        className={`cursor-pointer hover:bg-[#fafaf9] ${
                          selected?.voucher?.id === v.id ? 'bg-[#f5f5f4]' : ''
                        }`}
                      >
                        <td className="px-4 py-3">{v.recipientEmail || v.id}</td>
                        <td className="px-4 py-3">{formatMoney(v.remainingAmountMinor, v.currency)}</td>
                        <td className="px-4 py-3 capitalize">{v.status || 'active'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#e5e5e5] p-5 space-y-4">
            <h2 className="text-sm font-medium uppercase tracking-[0.12em] text-[#737373]">Voucher Ledger</h2>
            {!selected?.voucher ? (
              <p className="text-sm text-[#737373]">Select or look up a voucher to view its ledger, redeem, or revoke.</p>
            ) : (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="font-medium">{selected.voucher.recipientEmail || selected.voucher.id}</p>
                  <p className="text-[#737373]">
                    Remaining: {formatMoney(selected.voucher.remainingAmountMinor, selected.voucher.currency)}
                  </p>
                  <p className="text-[#737373] capitalize">Status: {selected.voucher.status || 'active'}</p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-[0.12em] text-[#737373] mb-1">Ledger</p>
                  {(selected.ledger || []).length === 0 ? (
                    <p className="text-xs text-[#737373]">No ledger entries.</p>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {selected.ledger.map((entry, idx) => (
                        <li key={entry.id || idx} className="flex justify-between">
                          <span className="capitalize">{entry.entryType}</span>
                          <span>{formatMoney(entry.amountMinor, selected.voucher.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <form onSubmit={handleRedeem} className="pt-3 border-t border-[#e5e5e5] space-y-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-[#737373]">Redeem</p>
                  <input
                    type="text"
                    required
                    placeholder="Voucher code"
                    value={redeemForm.code}
                    onChange={(e) => setRedeemForm((f) => ({ ...f, code: e.target.value }))}
                    className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Amount (minor)"
                    value={redeemForm.amountMinor}
                    onChange={(e) => setRedeemForm((f) => ({ ...f, amountMinor: e.target.value }))}
                    className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="External reference"
                    value={redeemForm.externalReference}
                    onChange={(e) => setRedeemForm((f) => ({ ...f, externalReference: e.target.value }))}
                    className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs"
                  />
                  <button type="submit" disabled={busy} className="w-full py-1.5 bg-[#141414] text-white text-xs">
                    Redeem Amount
                  </button>
                </form>

                <form onSubmit={handleRevoke} className="pt-3 border-t border-[#e5e5e5] space-y-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-[#737373]">Revoke</p>
                  <input
                    type="text"
                    placeholder="Reason (e.g. Reported lost)"
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    className="w-full border border-[#d4d4d4] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy || selected.voucher.status === 'revoked'}
                    className="w-full py-1.5 border border-red-600 text-red-700 text-xs disabled:opacity-40"
                  >
                    Revoke Voucher
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminHeader>
  );
}
