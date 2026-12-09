import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, CalendarDays, Clock3, FileSearch, MessageSquareText, RefreshCw, Search, ShieldCheck, UserRound, Video } from 'lucide-react';
import { appointmentApi } from '../api/appointmentApi';
import { meetingApi } from '../api/meetingApi';

const stamp = (value) => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : null;
const dateOnly = (value) => value ? new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Not scheduled';
const titleCase = (value) => (value || 'Unknown').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function buildTimeline(appointment, meeting, profiles) {
  const events = [
    ['requestedAt', 'Appointment requested', 'appointment'],
    ['acceptedAt', 'Appointment accepted', 'appointment'],
    ['rejectedAt', 'Appointment declined', 'appointment'],
    ['cancelledAt', 'Appointment cancelled', 'appointment'],
    ['paidAt', 'Payment confirmed', 'payment'],
    ['completionRequestedAt', 'Completion submitted by lawyer', 'appointment'],
    ['clientConfirmedAt', 'Completion confirmed by client', 'appointment'],
    ['completedAt', 'Appointment marked complete', 'appointment'],
    ['settledAt', 'Settlement recorded', 'payment'],
  ].flatMap(([field, label, kind]) => appointment[field] ? [{ at: appointment[field], label, kind, id: field }] : []);

  if (meeting?.roomCreatedAt) events.push({ at: meeting.roomCreatedAt, label: 'Meeting room created', kind: 'meeting', id: 'room-created' });
  (meeting?.participantSessions || []).forEach((session) => {
    const who = profiles[session.userPublicId]?.fullName || session.username || titleCase(session.role);
    if (session.joinedAt) events.push({ at: session.joinedAt, label: `${who} joined the meeting`, kind: 'participant', id: `${session.sessionPublicId}-joined` });
    if (session.leftAt) events.push({ at: session.leftAt, label: `${who} left the meeting`, kind: 'participant', id: `${session.sessionPublicId}-left` });
  });
  if (meeting?.actualStartedAt) events.push({ at: meeting.actualStartedAt, label: 'Meeting became active', kind: 'meeting', id: 'meeting-started' });
  if (meeting?.actualEndedAt) events.push({ at: meeting.actualEndedAt, label: 'Meeting room ended', kind: 'meeting', id: 'meeting-ended' });

  return events.sort((a, b) => new Date(a.at) - new Date(b.at));
}

const TimelineIcon = ({ kind }) => {
  const Icon = kind === 'meeting' ? Video : kind === 'payment' ? ShieldCheck : kind === 'participant' ? UserRound : Activity;
  return <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f5f1eb] text-[#861b2b]"><Icon size={16} /></span>;
};

export const PlatformAdminAppointmentsPage = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [selectedId, setSelectedId] = useState('');
  const [meetingAudit, setMeetingAudit] = useState(null);
  const [displayProfiles, setDisplayProfiles] = useState({});
  const detailRequestId = useRef(0);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundNotice, setRefundNotice] = useState('');

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await appointmentApi.getAdminAppointments({ status });
      const rows = Array.isArray(response?.data) ? response.data : [];
      setAppointments(rows);
      setSelectedId((current) => current && !rows.some((row) => row.publicId === current) ? '' : current);
    } catch (error) {
      setLoadError(error?.response?.data?.message || 'Could not load appointment records. Check admin access and try again.');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { loadAppointments(); }, [loadAppointments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return appointments.filter((item) => !q || [item.publicId, item.shortUid, item.clientUsername, item.lawyerUsername]
      .some((value) => String(value || '').toLowerCase().includes(q)));
  }, [appointments, query]);

  const selected = appointments.find((item) => item.publicId === selectedId);

  const handleManualFullRefund = async () => {
    if (!selected) return;
    setRefundSubmitting(true);
    setDetailError('');
    try {
      const res = await appointmentApi.adminManualFullRefund(
        selected.publicId,
        refundReason.trim() || selected.refundConcernReason || 'Platform/Lawyer error verified by Platform Admin'
      );
      const updated = res?.data;
      if (updated) {
        setAppointments((prev) => prev.map((row) => (row.publicId === updated.publicId ? { ...row, ...updated } : row)));
      }
      setRefundNotice(`Full refund of ₹${Number(updated?.refundAmount ?? selected.totalCharge ?? selected.fee ?? 0).toLocaleString('en-IN')} processed.`);
      setRefundReason('');
    } catch (err) {
      setDetailError(err?.response?.data?.message || 'Unable to process manual full refund.');
    } finally {
      setRefundSubmitting(false);
    }
  };

  const openDetail = async (appointment) => {
    setSelectedId(appointment.publicId);
    setMeetingAudit(null);
    setDisplayProfiles({});
    setDetailError('');
    setDetailLoading(true);
    const requestId = ++detailRequestId.current;
    try {
      const profileIds = [appointment.clientUserPublicId, appointment.lawyerUserPublicId].filter(Boolean);
      const [meetingResult, profileResult] = await Promise.allSettled([
        meetingApi.getAdminMeetingAudit(appointment.publicId),
        profileIds.length ? appointmentApi.getAdminDisplayProfiles(profileIds) : Promise.resolve({ data: [] }),
      ]);
      if (requestId !== detailRequestId.current) return;
      if (meetingResult.status === 'fulfilled') setMeetingAudit(meetingResult.value?.data || null);
      else setDetailError(meetingResult.reason?.response?.data?.message || 'Meeting audit is temporarily unavailable. Appointment data is still shown.');
      if (profileResult.status === 'fulfilled') {
        const profiles = Array.isArray(profileResult.value?.data) ? profileResult.value.data : [];
        setDisplayProfiles(Object.fromEntries(profiles.map((profile) => [profile.userPublicId, profile])));
      } else {
        setDetailError((current) => current || 'Profile names are unavailable; usernames remain visible.');
      }
    } finally {
      if (requestId === detailRequestId.current) setDetailLoading(false);
    }
  };

  const timeline = useMemo(() => selected ? buildTimeline(selected, meetingAudit, displayProfiles) : [], [selected, meetingAudit, displayProfiles]);
  const clientProfile = selected ? displayProfiles[selected.clientUserPublicId] : null;
  const lawyerProfile = selected ? displayProfiles[selected.lawyerUserPublicId] : null;

  return (
    <section className="space-y-6 py-2">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#861b2b]">Platform operations</p>
          <h1 className="font-serif text-3xl font-bold text-slate-900">Appointments</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">Review appointment milestones and meeting attendance using recorded service timestamps.</p>
        </div>
        <button onClick={loadAppointments} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </header>

      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.1fr)_minmax(380px,0.9fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <label className="relative min-w-[220px] flex-1">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, client or lawyer username" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#a74c59] focus:bg-white" />
            </label>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#a74c59]">
              {['ALL', 'PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETION_REQUESTED', 'COMPLETED', 'CANCELLED', 'REJECTED'].map((value) => <option key={value} value={value}>{value === 'ALL' ? 'All statuses' : titleCase(value)}</option>)}
            </select>
          </div>

          {loadError && <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{loadError}</div>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr><th className="px-4 py-3 font-semibold">Appointment</th><th className="px-4 py-3 font-semibold">Participants</th><th className="px-4 py-3 font-semibold">Scheduled</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && !appointments.length ? <tr><td colSpan="5" className="px-4 py-12 text-center text-slate-500">Loading appointment records…</td></tr> : null}
                {!loading && !filtered.length ? <tr><td colSpan="5" className="px-4 py-12 text-center text-slate-500">No appointments match this search.</td></tr> : null}
                {filtered.map((item) => (
                  <tr key={item.publicId} className={`cursor-pointer transition hover:bg-[#fbf8f4] ${selectedId === item.publicId ? 'bg-[#fbf5f3]' : ''}`} onClick={() => openDetail(item)}>
                    <td className="px-4 py-4"><div className="font-semibold text-slate-900">{item.shortUid || item.publicId?.slice(0, 10) || 'Appointment'}</div><div className="mt-1 max-w-48 truncate font-mono text-[11px] text-slate-400" title={item.publicId}>{item.publicId}</div></td>
                    <td className="px-4 py-4"><div className="text-slate-800">{item.clientUsername || 'Client unavailable'}</div><div className="mt-1 text-xs text-slate-500">with {item.lawyerUsername || 'Lawyer unavailable'}</div></td>
                    <td className="px-4 py-4"><div className="text-slate-800">{dateOnly(item.startTime || item.slot?.startTime)}</div><div className="mt-1 text-xs text-slate-500">{item.startTime || item.slot?.startTime ? new Date(item.startTime || item.slot?.startTime).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Time not set'}</div></td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{titleCase(item.appointmentStatus)}</span>
                      {item.refundConcernStatus === 'PENDING' && (
                        <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Concern Raised</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right"><FileSearch size={17} className="inline text-slate-400" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">{filtered.length} appointment{filtered.length === 1 ? '' : 's'} shown · Names are shown only when supplied by the appointment record; emails and message contents are excluded.</div>
        </section>

        <section className="min-h-[500px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {!selected ? (
            <div className="grid min-h-[500px] place-items-center p-8 text-center">
              <div><span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[#f7f0ed] text-[#861b2b]"><FileSearch size={24} /></span><h2 className="font-serif text-xl font-bold text-slate-900">Appointment activity</h2><p className="mt-2 max-w-sm text-sm text-slate-500">Select an appointment to inspect its scheduled times, meeting sessions, and recorded completion milestones.</p></div>
            </div>
          ) : (
            <>
              <div className="border-b border-slate-100 bg-[#fcfaf7] p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#861b2b]">Appointment record</p>
                <h2 className="mt-1 break-all font-mono text-base font-bold text-slate-900">{selected.publicId}</h2>
                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  <div><span className="text-xs text-slate-500">Client</span><p className="font-semibold text-slate-900">{clientProfile?.fullName || selected.clientUsername || 'Client unavailable'}</p><p className="text-xs text-slate-500">@{clientProfile?.username || selected.clientUsername || 'unknown'}</p></div>
                  <div><span className="text-xs text-slate-500">Lawyer</span><p className="font-semibold text-slate-900">{lawyerProfile?.fullName || selected.lawyerUsername || 'Lawyer unavailable'}</p><p className="text-xs text-slate-500">@{lawyerProfile?.username || selected.lawyerUsername || 'unknown'}</p></div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full bg-white px-3 py-1 text-xs text-slate-600 ring-1 ring-slate-200">{titleCase(selected.appointmentStatus)}</span><span className="rounded-full bg-white px-3 py-1 text-xs text-slate-600 ring-1 ring-slate-200">Payment: {titleCase(selected.paymentStatus)}</span><span className="rounded-full bg-white px-3 py-1 text-xs text-slate-600 ring-1 ring-slate-200">{titleCase(selected.consultationType)}</span></div>
              </div>

              <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><CalendarDays size={15} /> Scheduled appointment</div><p className="mt-3 text-sm font-semibold text-slate-900">{stamp(selected.startTime || selected.slot?.startTime) || 'Start time not set'}</p><p className="mt-1 text-xs text-slate-500">to {stamp(selected.endTime || selected.slot?.endTime) || 'End time not set'}</p></div>
                <div className="rounded-xl border border-slate-200 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><Video size={15} /> Actual meeting</div>{detailLoading ? <p className="mt-3 text-sm text-slate-500">Loading meeting record…</p> : meetingAudit?.roomPublicId ? <><p className="mt-3 text-sm font-semibold text-slate-900">{titleCase(meetingAudit.roomStatus)}</p><p className="mt-1 text-xs text-slate-500">Started {stamp(meetingAudit.actualStartedAt) || 'not recorded'}</p><p className="mt-1 text-xs text-slate-500">Ended {stamp(meetingAudit.actualEndedAt) || 'not recorded'}</p>{meetingAudit.durationSeconds != null && <p className="mt-2 text-xs font-medium text-slate-700">Room duration: {Math.floor(meetingAudit.durationSeconds / 60)}m {meetingAudit.durationSeconds % 60}s</p>}</> : <p className="mt-3 text-sm text-slate-500">No meeting room record is available for this appointment.</p>}</div>
              </div>

              {refundNotice && <div className="mx-5 mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{refundNotice}</div>}
              {detailError && <div className="mx-5 mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{detailError}</div>}
              {(selected.refundConcernStatus || (selected.paymentStatus && selected.paymentStatus !== 'UNPAID' && selected.paymentStatus !== 'REFUNDED')) && (
                <div className="mx-5 mb-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-amber-950">
                      Refund &amp; Concern Review {selected.refundConcernStatus ? `(${titleCase(selected.refundConcernStatus)})` : ''}
                    </span>
                    {selected.totalCharge != null && (
                      <span className="font-mono font-semibold text-slate-800">
                        Charged: ₹{Number(selected.totalCharge).toLocaleString('en-IN')}
                        {selected.refundAmount != null ? ` · Refunded: ₹${Number(selected.refundAmount).toLocaleString('en-IN')}` : ''}
                      </span>
                    )}
                  </div>
                  {selected.refundConcernReason && (
                    <p className="text-amber-900"><strong>Client concern:</strong> {selected.refundConcernReason}</p>
                  )}
                  {selected.paymentStatus !== 'REFUNDED' && selected.paymentStatus !== 'UNPAID' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={refundReason}
                        onChange={(e) => setRefundReason(e.target.value)}
                        placeholder="Admin note / verified platform or lawyer error..."
                        className="min-w-[200px] flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-[#861b2b]"
                      />
                      <button
                        type="button"
                        onClick={handleManualFullRefund}
                        disabled={refundSubmitting}
                        className="rounded-lg bg-[#861b2b] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#6e1522] disabled:opacity-50"
                      >
                        {refundSubmitting ? 'Processing...' : 'Initiate Full Refund'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="px-5 pb-5">
                <div className="mb-4 flex items-center justify-between"><h3 className="font-serif text-lg font-bold text-slate-900">Activity timeline</h3><span className="inline-flex items-center gap-1 text-xs text-slate-500"><Clock3 size={14} /> Server-recorded times</span></div>
                {detailLoading ? <div className="py-8 text-sm text-slate-500">Loading timeline…</div> : timeline.length ? <ol className="space-y-0">{timeline.map((event, index) => <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0"><div className="relative z-10"><TimelineIcon kind={event.kind} />{index < timeline.length - 1 && <span className="absolute left-1/2 top-10 h-[calc(100%-14px)] w-px -translate-x-1/2 bg-slate-200" />}</div><div className="min-w-0 pt-1"><p className="text-sm font-medium text-slate-800">{event.label}</p><time className="mt-1 block text-xs text-slate-500">{stamp(event.at)}</time></div></li>)}</ol> : <div className="rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">No timestamped activity has been recorded yet.</div>}
                {(selected.chatConversationPublicId || meetingAudit?.roomPublicId) && <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500"><div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700"><MessageSquareText size={14} /> Related records</div>{meetingAudit?.roomPublicId && <div>Meeting room: <span className="font-mono">{meetingAudit.roomPublicId}</span></div>}{selected.chatConversationPublicId && <div>Conversation reference: <span className="font-mono">{selected.chatConversationPublicId}</span> · message contents are not included</div>}</div>}
              </div>
            </>
          )}
        </section>
      </div>
    </section>
  );
};
