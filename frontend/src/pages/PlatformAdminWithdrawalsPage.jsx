import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, IndianRupee, RefreshCw, Search, XCircle } from 'lucide-react';
import { adminApi } from '../api/adminApi';

const stamp = (value) => (value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const statusBadge = (status) => {
  if (status === 'SUCCESS') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'FAILED') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
};

const statusLabel = (status) => {
  if (status === 'SUCCESS') return 'Approved & Paid';
  if (status === 'FAILED') return 'Rejected (Refunded)';
  return 'Pending Approval';
};

export const PlatformAdminWithdrawalsPage = () => {
  const [withdrawals, setWithdrawals] = useState([]);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeDecision, setActiveDecision] = useState(null); // { item, action }
  const [payoutReference, setPayoutReference] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadWithdrawals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getWithdrawals({ status: statusFilter });
      setWithdrawals(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load withdrawal requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadWithdrawals();
  }, [loadWithdrawals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return withdrawals;
    return withdrawals.filter((w) =>
      [w.referenceId, w.username, w.userPublicId, w.description, w.paymentMethod]
        .some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [withdrawals, query]);

  const openDecisionModal = (item, action) => {
    setActiveDecision({ item, action });
    setPayoutReference('');
    setNotes('');
  };

  const handleSubmitDecision = async (e) => {
    e.preventDefault();
    if (!activeDecision) return;
    setSubmitting(true);
    setError('');
    try {
      await adminApi.updateWithdrawalStatus(activeDecision.item.publicId, {
        action: activeDecision.action,
        payoutReference: payoutReference.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setNotice(
        activeDecision.action === 'APPROVE'
          ? `Withdrawal ${activeDecision.item.referenceId} approved and marked as paid.`
          : `Withdrawal ${activeDecision.item.referenceId} rejected and ₹${Number(activeDecision.item.amount || 0).toLocaleString('en-IN')} returned to wallet.`
      );
      setActiveDecision(null);
      await loadWithdrawals();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update withdrawal status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6 py-2">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#861b2b]">Platform finance</p>
          <h1 className="font-serif text-3xl font-bold text-slate-900">Withdrawal Approvals</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Review user withdrawal requests, send the payout manually via bank or UPI, and approve to mark the transaction successful.
          </p>
        </div>
        <button
          onClick={loadWithdrawals}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </header>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[240px] flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by reference ID, user, bank or UPI details..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-[#861b2b]"
          />
        </div>
        <div className="flex items-center gap-2">
          {['PENDING', 'SUCCESS', 'FAILED', 'ALL'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                statusFilter === status
                  ? 'bg-[#861b2b] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {status === 'ALL' ? 'All' : status === 'PENDING' ? 'Pending' : status === 'SUCCESS' ? 'Approved' : 'Rejected'}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading withdrawal requests...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No withdrawal requests found for this filter.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div key={item.publicId} className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-slate-50/60">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-800">{item.referenceId}</span>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(item.status)}`}>
                      {item.status === 'PENDING' && <Clock3 size={12} />}
                      {item.status === 'SUCCESS' && <CheckCircle2 size={12} />}
                      {item.status === 'FAILED' && <XCircle size={12} />}
                      {statusLabel(item.status)}
                    </span>
                    {item.userRole && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {item.userRole}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {item.username || item.userPublicId}
                  </p>
                  <p className="text-xs text-slate-600">{item.description}</p>
                  <p className="text-[11px] text-slate-400">
                    Requested {stamp(item.createdAt)} • Method: {item.paymentMethod || 'BANK'}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="inline-flex items-center font-serif text-lg font-bold text-slate-900">
                      <IndianRupee size={15} />
                      {Number(item.amount || 0).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-slate-400">Manual payout</p>
                  </div>

                  {item.status === 'PENDING' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openDecisionModal(item, 'APPROVE')}
                        className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Approve & Mark Paid
                      </button>
                      <button
                        onClick={() => openDecisionModal(item, 'REJECT')}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {activeDecision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-serif text-xl font-bold text-slate-900">
              {activeDecision.action === 'APPROVE' ? 'Approve Manual Payout' : 'Reject Withdrawal Request'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {activeDecision.item.referenceId} • ₹{Number(activeDecision.item.amount || 0).toLocaleString('en-IN')} for{' '}
              {activeDecision.item.username || activeDecision.item.userPublicId}
            </p>
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              {activeDecision.item.description}
            </p>

            <form onSubmit={handleSubmitDecision} className="mt-4 space-y-3">
              {activeDecision.action === 'APPROVE' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Bank UTR / UPI Transaction Reference (optional)
                  </label>
                  <input
                    type="text"
                    value={payoutReference}
                    onChange={(e) => setPayoutReference(e.target.value)}
                    placeholder="e.g. UTR1234567890"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#861b2b]"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {activeDecision.action === 'APPROVE' ? 'Admin Note (optional)' : 'Rejection Reason (optional)'}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    activeDecision.action === 'APPROVE'
                      ? 'Sent manually via NEFT/UPI'
                      : 'Incorrect bank/UPI details — funds returned to wallet'
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#861b2b]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveDecision(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                    activeDecision.action === 'APPROVE'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting
                    ? 'Saving...'
                    : activeDecision.action === 'APPROVE'
                    ? 'Confirm Paid & Approve'
                    : 'Reject & Refund Wallet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
