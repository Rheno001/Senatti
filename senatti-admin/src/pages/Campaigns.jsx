import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AdminHeader from '../components/AdminHeader';
import {
  createEmailCampaign,
  fetchCampaignDetails,
  fetchCampaignHistory,
  fetchWaitlistSubscribers,
  previewCampaignEmail,
  retryCampaignFailed,
  sendTestCampaignEmail,
} from '../services/adminApi';

const RECIPIENT_PAGE_SIZE = 10;
const HISTORY_PAGE_SIZE = 12;

function formatFullName(firstName, lastName) {
  const parts = [firstName, lastName]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '—';
}

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `camp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const STATUS_BADGES = {
  queued: 'bg-[#f4efe4] text-[#6d5524] border-[#d6c299]',
  sending: 'bg-[#f4efe4] text-[#6d5524] border-[#d6c299]',
  completed: 'bg-[#eef5ef] text-[#2d5a3a] border-[#bfd8c5]',
  partial: 'bg-[#fdf8ed] text-[#6b4f12] border-[#d6b877]',
  failed: 'bg-[#fdf3f3] text-[#7a2d2d] border-[#dfc1c1]',
  pending: 'bg-[#f4efe4] text-[#6d5524] border-[#d6c299]',
  accepted: 'bg-[#eef3f8] text-[#284b6e] border-[#bdd1e4]',
  delivered: 'bg-[#eef5ef] text-[#2d5a3a] border-[#bfd8c5]',
  bounced: 'bg-[#fdf3f3] text-[#7a2d2d] border-[#dfc1c1]',
};

function StatusBadge({ status }) {
  const cls = STATUS_BADGES[status] || 'bg-[#efeae1] text-soft border-rule';
  return (
    <span className={`inline-block text-[11px] uppercase tracking-[0.1em] px-2 py-0.5 border ${cls}`}>
      {status}
    </span>
  );
}

export default function Campaigns() {
  const { admin, clearSession } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialRecipientId = searchParams.get('recipientId') || '';
  const [activeTab, setActiveTab] = useState('compose');

  // Recipient selection state
  const [mode, setMode] = useState(initialRecipientId ? 'individual' : 'all');
  const [selectedMap, setSelectedMap] = useState(() =>
    initialRecipientId ? { [initialRecipientId]: true } : {}
  );
  const [individualId, setIndividualId] = useState(initialRecipientId);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [debouncedRecipientSearch, setDebouncedRecipientSearch] = useState('');
  const [recipientPage, setRecipientPage] = useState(1);
  const [eligibleList, setEligibleList] = useState([]);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [recipientPagination, setRecipientPagination] = useState({
    page: 1,
    limit: RECIPIENT_PAGE_SIZE,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [recipientsLoading, setRecipientsLoading] = useState(true);

  // Composer state
  const [subject, setSubject] = useState('Private update on Collection 001 — Becoming');
  const [message, setMessage] = useState(
    'Hi {{first_name}},\n\nThank you for your patience and continued interest in **Senatti**.\n\nWe are writing to share an update from the House regarding **Collection 001 — Becoming**. Visit [senatti.co](https://senatti.co) to revisit the collection.'
  );
  const [sampleSubscriberId, setSampleSubscriberId] = useState(initialRecipientId || '');
  const [idempotencyKey, setIdempotencyKey] = useState(generateIdempotencyKey);
  const messageRef = useRef(null);

  // Link insertion inline controls
  const [showLinkBar, setShowLinkBar] = useState(false);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('https://');

  // Preview state
  const [previewMode, setPreviewMode] = useState('desktop');
  const [previewData, setPreviewData] = useState({ subject: '', html: '' });
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Action feedback & modals
  const [actionAlert, setActionAlert] = useState(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState(false);

  // Campaign history & detail state
  const [history, setHistory] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPagination, setHistoryPagination] = useState({
    page: 1,
    limit: HISTORY_PAGE_SIZE,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState(null);
  const [campaignDetails, setCampaignDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status === 401 || err?.status === 403) {
        clearSession();
        return true;
      }
      return false;
    },
    [clearSession]
  );

  // Clear recipientId query param after initial load so switching modes stays natural
  useEffect(() => {
    if (initialRecipientId) {
      setSearchParams({}, { replace: true });
    }
  }, [initialRecipientId, setSearchParams]);

  // Debounce recipient search
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedRecipientSearch(recipientSearch.trim());
      setRecipientPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [recipientSearch]);

  // Load eligible recipients
  useEffect(() => {
    let active = true;
    async function loadEligible() {
      setRecipientsLoading(true);
      try {
        const res = await fetchWaitlistSubscribers({
          page: recipientPage,
          limit: RECIPIENT_PAGE_SIZE,
          search: debouncedRecipientSearch,
          eligibleOnly: true,
        });
        if (!active) return;
        setEligibleList(res.data ?? []);
        setEligibleCount(res.summary?.eligibleSignups ?? 0);
        setRecipientPagination(
          res.pagination ?? {
            page: recipientPage,
            limit: RECIPIENT_PAGE_SIZE,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
          }
        );
      } catch (err) {
        if (!active) return;
        handleAuthError(err);
      } finally {
        if (active) setRecipientsLoading(false);
      }
    }
    loadEligible();
    return () => {
      active = false;
    };
  }, [recipientPage, debouncedRecipientSearch, handleAuthError]);

  // Live preview using the backend's fixed branded template
  useEffect(() => {
    if (!subject.trim() || !message.trim()) {
      setPreviewData({ subject: subject.trim(), html: '' });
      return;
    }

    let active = true;
    const t = window.setTimeout(async () => {
      setPreviewLoading(true);
      setPreviewError('');
      try {
        const res = await previewCampaignEmail({
          subject: subject.trim(),
          message: message.trim(),
          sampleSubscriberId: sampleSubscriberId || undefined,
        });
        if (!active) return;
        setPreviewData(res.data);
      } catch (err) {
        if (!active) return;
        if (!handleAuthError(err)) {
          setPreviewError(err.message || 'Unable to generate preview.');
        }
      } finally {
        if (active) setPreviewLoading(false);
      }
    }, 260);

    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [subject, message, sampleSubscriberId, handleAuthError]);

  // Load campaign history
  const loadHistory = useCallback(
    async (pageNum = historyPage) => {
      setHistoryLoading(true);
      try {
        const res = await fetchCampaignHistory({ page: pageNum, limit: HISTORY_PAGE_SIZE });
        setHistory(res.data ?? []);
        setHistoryPagination(
          res.pagination ?? {
            page: pageNum,
            limit: HISTORY_PAGE_SIZE,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
          }
        );
      } catch (err) {
        handleAuthError(err);
      } finally {
        setHistoryLoading(false);
      }
    },
    [historyPage, handleAuthError]
  );

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory(historyPage);
    }
  }, [activeTab, historyPage, loadHistory]);

  // Load and poll selected campaign details while sending/queued
  const loadCampaignDetails = useCallback(
    async (id, { silent = false } = {}) => {
      if (!id) return;
      if (!silent) setDetailsLoading(true);
      try {
        const res = await fetchCampaignDetails(id);
        setCampaignDetails(res.data);
      } catch (err) {
        handleAuthError(err);
      } finally {
        if (!silent) setDetailsLoading(false);
      }
    },
    [handleAuthError]
  );

  useEffect(() => {
    if (!selectedCampaignId) {
      setCampaignDetails(null);
      return;
    }
    loadCampaignDetails(selectedCampaignId);
  }, [selectedCampaignId, loadCampaignDetails]);

  useEffect(() => {
    const status = campaignDetails?.campaign?.status;
    if (!selectedCampaignId || (status !== 'queued' && status !== 'sending')) {
      return;
    }
    const interval = window.setInterval(() => {
      loadCampaignDetails(selectedCampaignId, { silent: true });
      if (activeTab === 'history') {
        loadHistory(historyPage);
      }
    }, 2000);
    return () => window.clearInterval(interval);
  }, [selectedCampaignId, campaignDetails?.campaign?.status, activeTab, historyPage, loadCampaignDetails, loadHistory]);

  const selectedIds = useMemo(
    () => Object.keys(selectedMap).filter((id) => selectedMap[id]),
    [selectedMap]
  );

  const resolvedSubscriberIds = useMemo(() => {
    if (mode === 'all') return [];
    if (mode === 'individual') return individualId ? [individualId] : [];
    return selectedIds;
  }, [mode, individualId, selectedIds]);

  const intendedRecipientCount = useMemo(() => {
    if (mode === 'all') return eligibleCount;
    if (mode === 'individual') return individualId ? 1 : 0;
    return selectedIds.length;
  }, [mode, eligibleCount, individualId, selectedIds]);

  const allVisibleSelected =
    eligibleList.length > 0 && eligibleList.every((sub) => Boolean(selectedMap[sub.id]));

  function toggleVisibleSelectAll() {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (allVisibleSelected) {
        for (const sub of eligibleList) {
          delete next[sub.id];
        }
      } else {
        for (const sub of eligibleList) {
          next[sub.id] = true;
        }
      }
      return next;
    });
  }

  function toggleRecipientCheckbox(id) {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  }

  function insertTextAtCursor(snippet, wrapSelection = false) {
    const el = messageRef.current;
    if (!el) {
      setMessage((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? message.length;
    const end = el.selectionEnd ?? message.length;
    const selectedText = message.slice(start, end);

    let replacement = snippet;
    if (wrapSelection) {
      replacement = selectedText ? `**${selectedText}**` : '**bold text**';
    }

    const updated = message.slice(0, start) + replacement + message.slice(end);
    setMessage(updated);

    window.requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + replacement.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  function handleInsertLink(e) {
    e.preventDefault();
    const label = linkLabel.trim() || 'Visit Senatti';
    const url = linkUrl.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setActionAlert({
        type: 'error',
        message: 'Link URL must begin with https:// or http://.',
      });
      return;
    }
    insertTextAtCursor(`[${label}](${url})`);
    setShowLinkBar(false);
    setLinkLabel('');
    setLinkUrl('https://');
  }

  async function handleSendTest() {
    setActionAlert(null);
    if (!subject.trim() || !message.trim()) {
      setActionAlert({
        type: 'error',
        message: 'Please enter both a subject and a message before sending a test email.',
      });
      return;
    }

    setSendingTest(true);
    try {
      const res = await sendTestCampaignEmail({
        subject: subject.trim(),
        message: message.trim(),
      });
      setActionAlert({
        type: 'success',
        message: res.message || `Test email sent to ${admin?.email}.`,
      });
    } catch (err) {
      if (!handleAuthError(err)) {
        setActionAlert({
          type: 'error',
          message: err.message || 'Unable to send test email.',
        });
      }
    } finally {
      setSendingTest(false);
    }
  }

  function openSendConfirmation() {
    setActionAlert(null);
    if (!subject.trim() || !message.trim()) {
      setActionAlert({
        type: 'error',
        message: 'Subject and message are required.',
      });
      return;
    }
    if (intendedRecipientCount === 0) {
      setActionAlert({
        type: 'error',
        message:
          mode === 'individual'
            ? 'Please choose a waitlist recipient.'
            : mode === 'selected'
              ? 'Please select at least one waitlist recipient.'
              : 'There are currently no eligible waitlist subscribers.',
      });
      return;
    }
    setShowConfirmModal(true);
  }

  async function handleConfirmSend() {
    if (sendingCampaign) return;
    setSendingCampaign(true);
    setActionAlert(null);

    try {
      const res = await createEmailCampaign({
        subject: subject.trim(),
        message: message.trim(),
        mode,
        subscriberIds: resolvedSubscriberIds,
        idempotencyKey,
      });

      setShowConfirmModal(false);
      setIdempotencyKey(generateIdempotencyKey());

      const createdCampaign = res.data?.campaign;
      setActionAlert({
        type: 'success',
        message: res.message || 'Campaign queued for delivery.',
      });
      setActiveTab('history');
      await loadHistory(1);
      setHistoryPage(1);
      if (createdCampaign?.id) {
        setSelectedCampaignId(createdCampaign.id);
      }
    } catch (err) {
      setShowConfirmModal(false);
      if (!handleAuthError(err)) {
        setActionAlert({
          type: 'error',
          message: err.message || 'Unable to launch campaign.',
        });
      }
    } finally {
      setSendingCampaign(false);
    }
  }

  async function handleRetryFailed(campaignId) {
    if (retrying) return;
    setRetrying(true);
    try {
      const res = await retryCampaignFailed(campaignId);
      setActionAlert({
        type: 'success',
        message: res.message || 'Retry started for failed recipients.',
      });
      await loadCampaignDetails(campaignId);
      await loadHistory(historyPage);
    } catch (err) {
      if (!handleAuthError(err)) {
        setActionAlert({
          type: 'error',
          message: err.message || 'Unable to retry failed recipients.',
        });
      }
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="min-h-screen bg-ivory text-ink flex flex-col">
      <AdminHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-12">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-soft font-medium mb-2">
              House Correspondence
            </p>
            <h1 className="text-4xl sm:text-5xl text-ink">Waitlist emails</h1>
          </div>

          <div className="inline-flex border border-rule bg-[#efeae1] p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('compose')}
              className={`px-4 py-2 text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                activeTab === 'compose'
                  ? 'bg-burgundy text-ivory font-medium'
                  : 'text-soft hover:text-ink'
              }`}
            >
              Compose campaign
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2 text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-burgundy text-ivory font-medium'
                  : 'text-soft hover:text-ink'
              }`}
            >
              Campaign history
            </button>
          </div>
        </div>

        {actionAlert && (
          <div
            role="alert"
            className={`mb-6 px-4 py-3 text-xs leading-relaxed border-l-2 flex items-center justify-between gap-4 ${
              actionAlert.type === 'success'
                ? 'bg-[#eef5ef] text-[#2d5a3a] border-[#5a9e6e]'
                : 'bg-[#fdf3f3] text-[#7a2d2d] border-[#c0665e]'
            }`}
          >
            <span>{actionAlert.message}</span>
            <button
              type="button"
              onClick={() => setActionAlert(null)}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'compose' ? (
          <div className="space-y-8">
            {/* Step 1: Recipient Selection */}
            <section className="border border-rule bg-ivory">
              <div className="p-5 sm:p-6 border-b border-rule flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-soft font-medium">
                    Step 1
                  </p>
                  <h2 className="text-2xl text-ink mt-1">Select eligible recipients</h2>
                  <p className="text-xs text-soft mt-1">
                    Only non-unsubscribed, non-bounced subscribers are eligible ({eligibleCount}{' '}
                    eligible total).
                  </p>
                </div>

                <div className="border border-rule bg-[#efeae1] px-4 py-2.5 text-right shrink-0">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-soft">
                    Intended recipients
                  </p>
                  <p className="text-2xl font-serif-house text-ink">
                    {intendedRecipientCount.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="p-5 sm:p-6 border-b border-rule grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('all')}
                  className={`p-4 border text-left transition-colors cursor-pointer ${
                    mode === 'all'
                      ? 'border-burgundy bg-[#efeae1]'
                      : 'border-rule hover:border-[#a89c90]'
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.14em] font-medium text-ink">
                    All eligible users
                  </p>
                  <p className="text-xs text-soft mt-1">
                    Send to all {eligibleCount} eligible waitlist subscribers.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('selected')}
                  className={`p-4 border text-left transition-colors cursor-pointer ${
                    mode === 'selected'
                      ? 'border-burgundy bg-[#efeae1]'
                      : 'border-rule hover:border-[#a89c90]'
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.14em] font-medium text-ink">
                    Selected users ({selectedIds.length})
                  </p>
                  <p className="text-xs text-soft mt-1">
                    Choose multiple subscribers with checkboxes below.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('individual')}
                  className={`p-4 border text-left transition-colors cursor-pointer ${
                    mode === 'individual'
                      ? 'border-burgundy bg-[#efeae1]'
                      : 'border-rule hover:border-[#a89c90]'
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.14em] font-medium text-ink">
                    Individual user
                  </p>
                  <p className="text-xs text-soft mt-1">
                    Send a personalized email to one waitlist member.
                  </p>
                </button>
              </div>

              <div className="p-4 sm:px-6 border-b border-rule flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#f9f7f3]">
                <div className="flex items-center gap-3">
                  {mode === 'selected' && (
                    <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleVisibleSelectAll}
                        className="accent-[#3b2321] w-4 h-4"
                      />
                      Select all on page
                    </label>
                  )}
                  {mode === 'selected' && selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedMap({})}
                      className="text-xs underline text-soft hover:text-ink cursor-pointer"
                    >
                      Clear selection ({selectedIds.length})
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-72">
                  <input
                    type="search"
                    value={recipientSearch}
                    onChange={(e) => setRecipientSearch(e.target.value)}
                    placeholder="Search eligible by name or email..."
                    className="w-full h-9 px-3 bg-ivory border border-[#a89c90] text-xs text-ink focus:outline-2 focus:outline-gold focus:outline-offset-1"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-rule bg-[#efeae1] text-[11px] uppercase tracking-[0.14em] text-soft">
                      <th className="py-3 px-5 w-12 font-medium">
                        {mode === 'selected' ? 'Pick' : mode === 'individual' ? 'Pick' : '#'}
                      </th>
                      <th className="py-3 px-4 font-medium">Name</th>
                      <th className="py-3 px-4 font-medium">Email</th>
                      <th className="py-3 px-5 font-medium text-right">Preview</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {recipientsLoading ? (
                      <tr>
                        <td colSpan={4} className="py-8 px-5 text-center text-xs text-soft">
                          Loading eligible waitlist subscribers…
                        </td>
                      </tr>
                    ) : eligibleList.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 px-5 text-center text-xs text-soft">
                          No eligible subscribers match your search.
                        </td>
                      </tr>
                    ) : (
                      eligibleList.map((sub, idx) => {
                        const isChecked =
                          mode === 'selected'
                            ? Boolean(selectedMap[sub.id])
                            : mode === 'individual'
                              ? individualId === sub.id
                              : false;

                        return (
                          <tr key={sub.id} className="hover:bg-[#efeae1]/50 transition-colors">
                            <td className="py-3 px-5">
                              {mode === 'selected' ? (
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${sub.email}`}
                                  checked={isChecked}
                                  onChange={() => toggleRecipientCheckbox(sub.id)}
                                  className="accent-[#3b2321] w-4 h-4 cursor-pointer"
                                />
                              ) : mode === 'individual' ? (
                                <input
                                  type="radio"
                                  name="individual-recipient"
                                  aria-label={`Choose ${sub.email}`}
                                  checked={isChecked}
                                  onChange={() => {
                                    setIndividualId(sub.id);
                                    setSampleSubscriberId(sub.id);
                                  }}
                                  className="accent-[#3b2321] w-4 h-4 cursor-pointer"
                                />
                              ) : (
                                <span className="text-xs text-soft">
                                  {(recipientPagination.page - 1) * recipientPagination.limit +
                                    idx +
                                    1}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-medium text-ink">
                              {formatFullName(sub.firstName, sub.lastName)}
                            </td>
                            <td className="py-3 px-4 text-soft break-all">{sub.email}</td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSampleSubscriberId(sub.id)}
                                className={`text-xs underline underline-offset-4 cursor-pointer ${
                                  sampleSubscriberId === sub.id
                                    ? 'text-burgundy font-medium'
                                    : 'text-soft hover:text-ink'
                                }`}
                              >
                                {sampleSubscriberId === sub.id ? 'Previewing' : 'Preview as'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="p-3.5 sm:px-6 border-t border-rule flex items-center justify-between text-xs text-soft">
                <span>
                  Page {recipientPagination.totalPages === 0 ? 0 : recipientPagination.page} of{' '}
                  {recipientPagination.totalPages} ({recipientPagination.total} eligible matching)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={recipientsLoading || !recipientPagination.hasPreviousPage}
                    onClick={() => setRecipientPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 border border-rule text-ink disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={recipientsLoading || !recipientPagination.hasNextPage}
                    onClick={() => setRecipientPage((p) => p + 1)}
                    className="px-3 py-1 border border-rule text-ink disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>

            {/* Step 2 & 3: Subject, Controlled Editor, and Fixed Template Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <section className="border border-rule bg-ivory p-5 sm:p-6">
                <p className="text-[11px] uppercase tracking-[0.16em] text-soft font-medium">
                  Step 2
                </p>
                <h2 className="text-2xl text-ink mt-1 mb-5">Subject &amp; message</h2>

                <div className="space-y-5">
                  <div>
                    <label
                      htmlFor="campaign-subject"
                      className="block text-xs uppercase tracking-[0.12em] text-soft mb-1.5"
                    >
                      Email subject
                    </label>
                    <input
                      id="campaign-subject"
                      type="text"
                      maxLength={180}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Enter email subject..."
                      className="w-full h-11 px-3 bg-transparent border border-[#a89c90] text-sm text-ink focus:outline-2 focus:outline-gold focus:outline-offset-2"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="campaign-message"
                        className="block text-xs uppercase tracking-[0.12em] text-soft"
                      >
                        Email message
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => insertTextAtCursor('', true)}
                          className="px-2.5 py-1 border border-rule text-xs font-semibold hover:border-ink cursor-pointer"
                          title="Bold selected text"
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLinkBar((v) => !v)}
                          className="px-2.5 py-1 border border-rule text-xs hover:border-ink cursor-pointer"
                        >
                          Link
                        </button>
                        <button
                          type="button"
                          onClick={() => insertTextAtCursor('{{first_name}}')}
                          className="px-2.5 py-1 border border-rule text-xs hover:border-ink cursor-pointer"
                        >
                          + &#123;&#123;first_name&#125;&#125;
                        </button>
                        <button
                          type="button"
                          onClick={() => insertTextAtCursor('{{email}}')}
                          className="px-2.5 py-1 border border-rule text-xs hover:border-ink cursor-pointer"
                        >
                          + &#123;&#123;email&#125;&#125;
                        </button>
                      </div>
                    </div>

                    {showLinkBar && (
                      <form
                        onSubmit={handleInsertLink}
                        className="mb-2.5 p-3 border border-rule bg-[#efeae1] flex flex-col sm:flex-row gap-2"
                      >
                        <input
                          type="text"
                          value={linkLabel}
                          onChange={(e) => setLinkLabel(e.target.value)}
                          placeholder="Link text"
                          className="h-9 px-2.5 bg-ivory border border-[#a89c90] text-xs flex-1"
                        />
                        <input
                          type="url"
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder="https://senatti.co"
                          className="h-9 px-2.5 bg-ivory border border-[#a89c90] text-xs flex-1"
                        />
                        <button
                          type="submit"
                          className="h-9 px-3 bg-burgundy text-ivory text-xs cursor-pointer"
                        >
                          Insert
                        </button>
                      </form>
                    )}

                    <textarea
                      ref={messageRef}
                      id="campaign-message"
                      rows={11}
                      maxLength={10000}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write your message using paragraphs, **bold**, and [links](https://senatti.co)..."
                      className="w-full p-3 bg-transparent border border-[#a89c90] text-sm leading-relaxed text-ink focus:outline-2 focus:outline-gold focus:outline-offset-2"
                    />

                    <p className="text-[11px] text-soft mt-2 leading-relaxed">
                      Fixed Senatti template applied automatically. Supports blank-line paragraphs,{' '}
                      <code>**bold**</code>, <code>[label](https://url)</code>,{' '}
                      <code>&#123;&#123;first_name&#125;&#125;</code>, and{' '}
                      <code>&#123;&#123;email&#125;&#125;</code>. Raw HTML is escaped for safety.
                    </p>
                  </div>

                  <div className="pt-4 border-t border-rule flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      disabled={sendingTest || sendingCampaign}
                      onClick={handleSendTest}
                      className="px-4 py-2.5 border border-[#817368] text-xs uppercase tracking-[0.12em] font-medium text-ink hover:bg-[#efeae1] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {sendingTest ? 'Sending test…' : `Send test to ${admin?.email}`}
                    </button>

                    <button
                      type="button"
                      disabled={sendingCampaign || sendingTest}
                      onClick={openSendConfirmation}
                      className="flex-1 px-5 py-2.5 bg-burgundy text-ivory text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#513632] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {sendingCampaign
                        ? 'Queueing campaign…'
                        : `Review & send (${intendedRecipientCount})`}
                    </button>
                  </div>
                </div>
              </section>

              {/* Step 3: Live Fixed Branded Preview */}
              <section className="border border-rule bg-ivory p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-soft font-medium">
                      Step 3
                    </p>
                    <h2 className="text-2xl text-ink mt-1">Fixed template preview</h2>
                  </div>

                  <div className="inline-flex border border-rule bg-[#efeae1] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('desktop')}
                      className={`px-3 py-1 text-[11px] uppercase tracking-[0.12em] cursor-pointer ${
                        previewMode === 'desktop' ? 'bg-burgundy text-ivory' : 'text-soft'
                      }`}
                    >
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('mobile')}
                      className={`px-3 py-1 text-[11px] uppercase tracking-[0.12em] cursor-pointer ${
                        previewMode === 'mobile' ? 'bg-burgundy text-ivory' : 'text-soft'
                      }`}
                    >
                      Mobile
                    </button>
                  </div>
                </div>

                <div className="mb-3 px-3.5 py-2.5 border border-rule bg-[#efeae1] text-xs">
                  <span className="text-soft uppercase tracking-[0.12em] mr-2">Subject:</span>
                  <span className="text-ink font-medium">
                    {previewData.subject || subject || '—'}
                  </span>
                </div>

                {previewError && (
                  <p className="text-xs text-[#7a2d2d] mb-3">{previewError}</p>
                )}

                <div className="border border-rule bg-[#e9e4dc] p-3 flex justify-center overflow-x-auto">
                  {previewData.html ? (
                    <iframe
                      title="Senatti email preview"
                      sandbox=""
                      srcDoc={previewData.html}
                      style={{
                        width: previewMode === 'mobile' ? '375px' : '100%',
                        height: '520px',
                        border: '0',
                        background: '#f4f1eb',
                      }}
                    />
                  ) : (
                    <div className="h-[520px] flex items-center justify-center text-xs text-soft">
                      {previewLoading
                        ? 'Rendering preview…'
                        : 'Enter a subject and message to preview the branded email.'}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        ) : (
          /* Campaign History Screen */
          <section className="border border-rule bg-ivory">
            <div className="p-5 sm:p-6 border-b border-rule flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl text-ink">Campaign history</h2>
                <p className="text-xs text-soft mt-1">
                  Accepted by Resend indicates the provider queued the email; Confirmed Delivered
                  updates when Resend webhook events arrive.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadHistory(historyPage)}
                className="px-3.5 py-1.5 border border-rule text-xs text-ink hover:border-ink cursor-pointer"
              >
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-rule bg-[#efeae1] text-[11px] uppercase tracking-[0.14em] text-soft">
                    <th className="py-3.5 px-5 font-medium">Subject</th>
                    <th className="py-3.5 px-4 font-medium">Scope</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-4 font-medium text-right">Intended</th>
                    <th className="py-3.5 px-4 font-medium text-right">Accepted</th>
                    <th className="py-3.5 px-4 font-medium text-right">Delivered</th>
                    <th className="py-3.5 px-4 font-medium text-right">Failed</th>
                    <th className="py-3.5 px-4 font-medium">Created</th>
                    <th className="py-3.5 px-5 font-medium text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {historyLoading && history.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 px-6 text-center text-xs text-soft">
                        Loading campaign history…
                      </td>
                    </tr>
                  ) : history.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 px-6 text-center text-xs text-soft">
                        No campaigns have been sent yet.
                      </td>
                    </tr>
                  ) : (
                    history.map((c) => (
                      <tr key={c.id} className="hover:bg-[#efeae1]/60 transition-colors">
                        <td className="py-3.5 px-5 font-medium text-ink max-w-xs truncate">
                          {c.subject}
                        </td>
                        <td className="py-3.5 px-4 text-xs uppercase tracking-[0.08em] text-soft">
                          {c.recipientScope}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">{c.totalRecipients}</td>
                        <td className="py-3.5 px-4 text-right">{c.acceptedCount}</td>
                        <td className="py-3.5 px-4 text-right">{c.deliveredCount}</td>
                        <td className="py-3.5 px-4 text-right text-[#7a2d2d]">
                          {c.failedCount}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-soft whitespace-nowrap">
                          {formatDateTime(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedCampaignId(c.id)}
                            className="text-xs underline underline-offset-4 text-burgundy hover:text-ink cursor-pointer"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-4 sm:px-6 border-t border-rule flex items-center justify-between text-xs text-soft">
              <span>
                Page {historyPagination.totalPages === 0 ? 0 : historyPagination.page} of{' '}
                {historyPagination.totalPages} ({historyPagination.total} campaigns)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={historyLoading || !historyPagination.hasPreviousPage}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-1.5 border border-rule text-ink disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={historyLoading || !historyPagination.hasNextPage}
                  onClick={() => setHistoryPage((p) => p + 1)}
                  className="px-3.5 py-1.5 border border-rule text-ink disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Send Confirmation Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-campaign-title"
        >
          <div className="w-full max-w-md bg-ivory border border-rule p-6 sm:p-8 shadow-xl">
            <p className="text-[11px] uppercase tracking-[0.18em] text-soft">Confirm campaign</p>
            <h2 id="confirm-campaign-title" className="text-3xl text-ink mt-2 mb-4">
              Send to {intendedRecipientCount}{' '}
              {intendedRecipientCount === 1 ? 'recipient' : 'recipients'}?
            </h2>

            <div className="border border-rule bg-[#efeae1] p-4 text-xs space-y-2 mb-5">
              <p>
                <span className="text-soft uppercase tracking-[0.1em]">Subject:</span>{' '}
                <strong className="text-ink">{subject.trim()}</strong>
              </p>
              <p>
                <span className="text-soft uppercase tracking-[0.1em]">Scope:</span>{' '}
                <span className="text-ink capitalize">{mode}</span> ({intendedRecipientCount}{' '}
                eligible waitlist {intendedRecipientCount === 1 ? 'user' : 'users'})
              </p>
              <p className="text-soft pt-1">
                Unsubscribed and bounced addresses are excluded automatically, and a one-click
                unsubscribe link is included in the email footer.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={sendingCampaign}
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 border border-rule text-xs text-ink hover:border-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingCampaign}
                onClick={handleConfirmSend}
                className="px-5 py-2 bg-burgundy text-ivory text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#513632] disabled:opacity-50 cursor-pointer"
              >
                {sendingCampaign ? 'Sending…' : 'Confirm & send'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Campaign Detail Drawer / Modal */}
      {selectedCampaignId && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="campaign-detail-title"
        >
          <div className="w-full max-w-4xl max-h-[90vh] bg-ivory border border-rule flex flex-col shadow-xl">
            <div className="p-5 sm:p-6 border-b border-rule flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-soft">
                  Campaign details
                </p>
                <h2 id="campaign-detail-title" className="text-2xl sm:text-3xl text-ink mt-1">
                  {campaignDetails?.campaign?.subject || 'Loading…'}
                </h2>
                {campaignDetails?.campaign && (
                  <p className="text-xs text-soft mt-1">
                    Created by {campaignDetails.campaign.createdByEmail || 'Admin'} on{' '}
                    {formatDateTime(campaignDetails.campaign.createdAt)}
                    {campaignDetails.campaign.completedAt
                      ? ` · Completed ${formatDateTime(campaignDetails.campaign.completedAt)}`
                      : ''}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedCampaignId(null)}
                className="px-3 py-1 border border-rule text-xs text-ink hover:border-ink cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {detailsLoading && !campaignDetails ? (
                <p className="text-xs text-soft">Loading campaign breakdown…</p>
              ) : campaignDetails ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="border border-rule bg-[#efeae1] p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-soft">Status</p>
                      <div className="mt-2">
                        <StatusBadge status={campaignDetails.campaign.status} />
                      </div>
                    </div>
                    <div className="border border-rule bg-[#efeae1] p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-soft">Intended</p>
                      <p className="text-2xl font-serif-house mt-1">
                        {campaignDetails.campaign.totalRecipients}
                      </p>
                    </div>
                    <div className="border border-rule bg-[#efeae1] p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-soft">
                        Accepted (Resend)
                      </p>
                      <p className="text-2xl font-serif-house mt-1">
                        {campaignDetails.campaign.acceptedCount}
                      </p>
                    </div>
                    <div className="border border-rule bg-[#efeae1] p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-soft">
                        Confirmed Delivered
                      </p>
                      <p className="text-2xl font-serif-house mt-1">
                        {campaignDetails.campaign.deliveredCount}
                      </p>
                    </div>
                    <div className="border border-rule bg-[#efeae1] p-3.5">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-soft">
                        Failed / Bounced
                      </p>
                      <p className="text-2xl font-serif-house mt-1 text-[#7a2d2d]">
                        {campaignDetails.campaign.failedCount + campaignDetails.campaign.bouncedCount}
                      </p>
                    </div>
                  </div>

                  {campaignDetails.campaign.failedCount > 0 &&
                    campaignDetails.campaign.status !== 'sending' &&
                    campaignDetails.campaign.status !== 'queued' && (
                      <div className="flex items-center justify-between gap-4 p-4 border border-rule bg-[#fdf8ed]">
                        <p className="text-xs text-[#6b4f12]">
                          {campaignDetails.campaign.failedCount} recipient(s) failed to send.
                          Retrying only processes failed rows and will not resend accepted or
                          delivered emails.
                        </p>
                        <button
                          type="button"
                          disabled={retrying}
                          onClick={() => handleRetryFailed(campaignDetails.campaign.id)}
                          className="px-4 py-2 bg-burgundy text-ivory text-xs uppercase tracking-[0.12em] shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {retrying ? 'Retrying…' : 'Retry failed'}
                        </button>
                      </div>
                    )}

                  <div className="border border-rule overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-rule bg-[#efeae1] uppercase tracking-[0.12em] text-soft">
                          <th className="py-3 px-4 font-medium">Recipient</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium">Provider ID / Note</th>
                          <th className="py-3 px-4 font-medium text-right">Sent</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {campaignDetails.recipients.map((rec) => (
                          <tr key={rec.id}>
                            <td className="py-2.5 px-4">
                              <span className="font-medium text-ink">
                                {rec.recipientFirstName || '—'}
                              </span>{' '}
                              <span className="text-soft">({rec.recipientEmail})</span>
                            </td>
                            <td className="py-2.5 px-4">
                              <StatusBadge status={rec.status} />
                            </td>
                            <td className="py-2.5 px-4 text-soft break-all">
                              {rec.errorMessage || rec.providerId || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right text-soft whitespace-nowrap">
                              {formatDateTime(rec.sentAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
