import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Eye, Send } from 'lucide-react';
import { adminApi } from '../api/adminApi';

export const AdminNotificationsPage = () => {
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementBody, setAnnouncementBody] = useState('');
  const [targetAudience, setTargetAudience] = useState('ALL_USERS');
  const [targetUserPublicId, setTargetUserPublicId] = useState('');

  const [previewOpen, setPreviewOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentAlerts, setSentAlerts] = useState([]);
  const [incomingAlerts, setIncomingAlerts] = useState([]);
  const [toastMessage, setToastMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const loadData = async () => {
    const [notifRes, auditRes] = await Promise.allSettled([
      adminApi.getNotifications(),
      adminApi.getAuditLogs(),
    ]);
    if (notifRes.status === 'fulfilled' && Array.isArray(notifRes.value?.data)) {
      setIncomingAlerts(notifRes.value.data);
    }
    if (auditRes.status === 'fulfilled' && Array.isArray(auditRes.value?.data)) {
      const broadcasts = auditRes.value.data
        .filter((log) => log.action === 'ADMIN_BROADCAST_SENT')
        .map((log) => ({
          id: log.id,
          title: log.reason || 'Platform Broadcast',
          audience: log.entityId || 'ALL_USERS',
          date: log.timestamp ? new Date(log.timestamp).toLocaleString('en-IN') : '',
          deliveredLabel: log.details || '',
        }));
      setSentAlerts(broadcasts);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSendAnnouncement = async (e) => {
    e.preventDefault();
    if (!announcementTitle.trim() || !announcementBody.trim()) return;
    if (targetAudience === 'SPECIFIC_USER' && !targetUserPublicId.trim()) {
      setErrorMessage('Please enter a User Public ID for targeted notification.');
      return;
    }
    setSending(true);
    setErrorMessage('');
    try {
      const res = await adminApi.broadcastNotification({
        title: announcementTitle.trim(),
        message: announcementBody.trim(),
        targetAudience,
        targetUserPublicId: targetUserPublicId.trim(),
      });
      const count = res?.data?.deliveredCount ?? 0;
      setToastMessage(`Notification dispatched to ${count} recipient(s) [${targetAudience.replace(/_/g, ' ')}].`);
      setAnnouncementTitle('');
      setAnnouncementBody('');
      setTargetUserPublicId('');
      setPreviewOpen(false);
      await loadData();
      setTimeout(() => setToastMessage(''), 4000);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Failed to dispatch notification.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="p-3.5 px-4 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
          <button type="button" onClick={() => setToastMessage('')} className="text-emerald-400 font-bold ml-2">
            ✕
          </button>
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 px-4 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-200 text-xs">
          {errorMessage}
        </div>
      )}

      <div className="pb-4 border-b border-stone-800">
        <h2 className="text-lg font-serif font-bold text-cream-100 flex items-center space-x-2">
          <Bell className="w-5 h-5 text-amber-500" />
          <span>Administrative Notifications &amp; Global Broadcasts</span>
        </h2>
        <p className="text-xs text-stone-400 font-sans mt-0.5">
          Send global announcements to all users or target a specific user, and inspect live incoming admin alerts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Broadcast Dispatcher Form */}
        <div className="p-5 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-4 text-xs">
          <div className="flex items-center space-x-2 pb-2 border-b border-stone-800">
            <Send className="w-4 h-4 text-amber-500" />
            <h3 className="font-serif font-bold text-sm text-cream-100">Compose Platform Notification</h3>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); setPreviewOpen(true); }} className="space-y-3">
            <div>
              <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">Target Audience</label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="ALL_USERS">Global — All Users (Clients, Advocates, Law Firms)</option>
                <option value="CLIENTS_ONLY">Clients Only</option>
                <option value="ADVOCATES_ONLY">Advocates Only</option>
                <option value="FIRMS_ONLY">Law Firms Only</option>
                <option value="SPECIFIC_USER">Particular Person (by User Public ID)</option>
              </select>
            </div>

            {targetAudience === 'SPECIFIC_USER' && (
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">User Public ID</label>
                <input
                  type="text"
                  required
                  value={targetUserPublicId}
                  onChange={(e) => setTargetUserPublicId(e.target.value)}
                  placeholder="Paste user publicId UUID..."
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono focus:outline-none focus:border-amber-500"
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">Title</label>
              <input
                type="text"
                required
                value={announcementTitle}
                onChange={(e) => setAnnouncementTitle(e.target.value)}
                placeholder="e.g. Scheduled Maintenance / Verification Update"
                className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={announcementBody}
                onChange={(e) => setAnnouncementBody(e.target.value)}
                placeholder="Write the official notice..."
                className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-stone-950 font-bold text-xs flex items-center space-x-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview &amp; Send</span>
              </button>
            </div>
          </form>
        </div>

        {/* Live Admin Inbox + Broadcast History */}
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <h3 className="font-serif font-bold text-sm text-cream-100">Incoming Admin Alerts</h3>
              <span className="text-[10px] font-mono text-stone-400">{incomingAlerts.length} Notifications</span>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {incomingAlerts.length === 0 ? (
                <p className="text-[11px] text-stone-500">No incoming admin notifications yet.</p>
              ) : (
                incomingAlerts.map((n) => (
                  <div key={n.publicId} className="p-3 rounded-xl bg-stone-900 border border-stone-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-amber-300 text-xs">{n.title}</span>
                      <span className="text-[9px] font-mono text-stone-500">
                        {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : ''}
                      </span>
                    </div>
                    <p className="text-stone-300 text-[11px]">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <h3 className="font-serif font-bold text-sm text-cream-100">Broadcast Audit History</h3>
              <span className="text-[10px] font-mono text-stone-400">{sentAlerts.length} Sent</span>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {sentAlerts.length === 0 ? (
                <p className="text-[11px] text-stone-500">No broadcasts dispatched yet.</p>
              ) : (
                sentAlerts.map((al) => (
                  <div key={al.id} className="p-3 rounded-xl bg-stone-900 border border-stone-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-serif font-bold text-cream-100 text-xs">{al.title}</span>
                      <span className="text-[9px] font-mono text-stone-500">{al.date}</span>
                    </div>
                    <p className="text-[10px] font-mono text-stone-400">Audience: {al.audience}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {previewOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1E1917] border border-amber-800 rounded-3xl max-w-md w-full p-6 text-xs text-stone-300 shadow-2xl space-y-4">
            <div className="pb-2 border-b border-stone-800">
              <span className="text-[10px] font-mono text-amber-400 uppercase font-bold">Broadcast Preview</span>
              <h3 className="font-serif font-bold text-base text-cream-50">{announcementTitle}</h3>
            </div>
            <div className="p-3.5 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
              <p className="text-stone-200 font-sans leading-relaxed">{announcementBody}</p>
              <div className="pt-2 border-t border-stone-800 text-[10px] font-mono text-stone-400">
                Target: <strong className="text-cream-100">{targetAudience.replace(/_/g, ' ')}</strong>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-stone-700 text-stone-400 hover:bg-stone-800"
              >
                Back to Edit
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={handleSendAnnouncement}
                className="px-5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-stone-950 font-bold disabled:opacity-50"
              >
                {sending ? 'Sending...' : 'Confirm & Send Live'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
