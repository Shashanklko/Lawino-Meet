import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, ExternalLink, RefreshCw, Search, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { adminApi } from '../api/adminApi';

const stamp = (value) => (value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : null);

export const PlatformAdminVerificationsPage = () => {
  const [advocates, setAdvocates] = useState([]);
  const [filter, setFilter] = useState('PENDING');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [decisionModal, setDecisionModal] = useState(null); // { advocate, status }
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAdvocates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getAdvocates();
      setAdvocates(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load advocate profiles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdvocates();
  }, [loadAdvocates]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return advocates.filter((adv) => {
      if (filter !== 'ALL' && (adv.verificationStatus || 'PENDING') !== filter) return false;
      if (!q) return true;
      return [adv.fullName, adv.username, adv.barCouncil, adv.enrollmentNumber, adv.qualification, adv.city]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [advocates, filter, query]);

  const pendingCount = useMemo(
    () => advocates.filter((a) => (a.verificationStatus || 'PENDING') === 'PENDING').length,
    [advocates]
  );

  const openDecision = (advocate, status) => {
    setDecisionModal({ advocate, status });
    setReason('');
  };

  const handleSubmitDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    setSubmitting(true);
    setError('');
    try {
      await adminApi.updateAdvocateVerification(
        decisionModal.advocate.publicId,
        decisionModal.status,
        reason.trim() || (decisionModal.status === 'VERIFIED' ? 'Bar Council credentials verified.' : 'Verification rejected.')
      );
      setNotice(
        decisionModal.status === 'VERIFIED'
          ? `Verified ${decisionModal.advocate.fullName || decisionModal.advocate.username} and sent notification.`
          : `Updated ${decisionModal.advocate.fullName || decisionModal.advocate.username} to ${decisionModal.status} and sent notification.`
      );
      setDecisionModal(null);
      await loadAdvocates();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update verification status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6 py-2">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#861b2b]">Platform compliance</p>
          <h1 className="font-serif text-3xl font-bold text-slate-900">Profile Verifications</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Inspect advocate profiles that need verification. Approving or rejecting sends an instant notification to that advocate.
          </p>
        </div>
        <button
          onClick={loadAdvocates}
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
            placeholder="Search by advocate name, username, Bar Council, or roll ID..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-[#861b2b]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'PENDING', label: `Needs Verification (${pendingCount})` },
            { key: 'VERIFIED', label: 'Verified' },
            { key: 'REJECTED', label: 'Rejected' },
            { key: 'ALL', label: 'All Profiles' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                filter === tab.key
                  ? 'bg-[#861b2b] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading advocate profiles...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No advocate profiles match this filter.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((adv) => {
              const status = adv.verificationStatus || 'PENDING';
              return (
                <div key={adv.publicId} className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-slate-50/60">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-bold text-slate-900">
                        {adv.fullName || adv.username}
                      </span>
                      <span className="font-mono text-xs text-slate-500">@{adv.username}</span>
                      {status === 'PENDING' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          <ShieldAlert size={12} /> Needs Verification
                        </span>
                      )}
                      {status === 'VERIFIED' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 size={12} /> Verified
                        </span>
                      )}
                      {status === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                          <XCircle size={12} /> Rejected
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                      <span><strong>Bar Council:</strong> {adv.barCouncil || 'Not submitted'}</span>
                      <span><strong>Enrollment ID:</strong> {adv.enrollmentNumber || 'Not submitted'}</span>
                      <span><strong>Year:</strong> {adv.enrollmentYear || '—'}</span>
                      {adv.experienceYears != null && <span><strong>Experience:</strong> {adv.experienceYears} yrs</span>}
                      {adv.city && <span><strong>City:</strong> {adv.city}</span>}
                    </div>

                    {adv.verificationNotes && (
                      <p className="text-xs text-slate-600"><strong>Notes:</strong> {adv.verificationNotes}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                      {adv.verificationRequestedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock3 size={12} /> Requested {stamp(adv.verificationRequestedAt)}
                        </span>
                      )}
                      {adv.verificationDriveLink && (
                        <a
                          href={adv.verificationDriveLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#861b2b] hover:underline"
                        >
                          View Proof Link <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {status !== 'VERIFIED' && (
                      <button
                        onClick={() => openDecision(adv, 'VERIFIED')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <ShieldCheck size={14} /> Verify &amp; Notify
                      </button>
                    )}
                    {status !== 'REJECTED' && (
                      <button
                        onClick={() => openDecision(adv, 'REJECTED')}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-serif text-xl font-bold text-slate-900">
              {decisionModal.status === 'VERIFIED' ? 'Verify Advocate Credentials' : 'Reject Verification'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {decisionModal.advocate.fullName || decisionModal.advocate.username} (@{decisionModal.advocate.username})
            </p>
            <form onSubmit={handleSubmitDecision} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {decisionModal.status === 'VERIFIED' ? 'Verification Note (optional)' : 'Reason for Rejection'}
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required={decisionModal.status === 'REJECTED'}
                  placeholder={
                    decisionModal.status === 'VERIFIED'
                      ? 'Bar Council credentials verified against statutory roll.'
                      : 'Specify missing or mismatched proof so advocate can resubmit.'
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#861b2b]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                    decisionModal.status === 'VERIFIED'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting ? 'Saving...' : decisionModal.status === 'VERIFIED' ? 'Confirm & Notify Advocate' : 'Reject & Notify'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
