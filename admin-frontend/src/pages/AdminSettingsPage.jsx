import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Save,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Clock,
  DollarSign,
  Percent,
  BellRing,
  AlertTriangle,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';

export const AdminSettingsPage = () => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updateReason, setUpdateReason] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Editable Form fields
  const [commissionRate, setCommissionRate] = useState(10);
  const [gstRate, setGstRate] = useState(18);
  const [expiryHours, setExpiryHours] = useState(48);
  const [clientConfirmHours, setClientConfirmHours] = useState(24);
  const [cancelHours, setCancelHours] = useState(2);
  const [freeCancellationsPerMonth, setFreeCancellationsPerMonth] = useState(1);
  const [standardCancelRefundPercent, setStandardCancelRefundPercent] = useState(90);
  const [lateCancelRefundPercent, setLateCancelRefundPercent] = useState(80);
  const [minWithdrawal, setMinWithdrawal] = useState(1000);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    'Platform is currently under maintenance. New appointment bookings and checkouts are temporarily paused while ongoing hearings continue safely.'
  );

  const loadSettings = async () => {
    setLoading(true);
    const res = await adminApi.getSettings();
    if (res.success && res.data) {
      const d = res.data;
      setSettings(d);
      setCommissionRate(d.platformCommissionPercent ?? 10);
      setGstRate(d.platformGstPercent ?? 18);
      setExpiryHours(d.appointmentResponseExpiryHours ?? 48);
      setClientConfirmHours(d.clientCompletionConfirmHours ?? 24);
      setCancelHours(d.cancellationFreeWindowHours ?? 2);
      setFreeCancellationsPerMonth(d.freeCancellationsPerMonth ?? 1);
      setStandardCancelRefundPercent(d.standardCancelRefundPercent ?? 90);
      setLateCancelRefundPercent(d.lateCancelRefundPercent ?? 80);
      setMinWithdrawal(d.minimumWithdrawalAmount ?? 1000);
      setMaintenanceMode(Boolean(d.maintenanceMode));
      if (d.maintenanceMessage) {
        setMaintenanceMessage(d.maintenanceMessage);
      }
    } else {
      setErrorMessage(res.message || 'Could not load settings from server.');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!updateReason.trim()) {
      setErrorMessage('Please enter a short reason for this change.');
      return;
    }

    setSaving(true);
    setErrorMessage('');
    try {
      const payload = {
        platformCommissionPercent: Number(commissionRate),
        platformGstPercent: Number(gstRate),
        appointmentResponseExpiryHours: Number(expiryHours),
        clientCompletionConfirmHours: Number(clientConfirmHours),
        cancellationFreeWindowHours: Number(cancelHours),
        freeCancellationsPerMonth: Number(freeCancellationsPerMonth),
        standardCancelRefundPercent: Number(standardCancelRefundPercent),
        lateCancelRefundPercent: Number(lateCancelRefundPercent),
        minimumWithdrawalAmount: Number(minWithdrawal),
        maintenanceMode: Boolean(maintenanceMode),
        maintenanceMessage: maintenanceMessage.trim(),
      };

      const res = await adminApi.updateSettings(payload, updateReason.trim());
      const broadcastInfo =
        res.maintenanceBroadcastCount > 0
          ? ` Sent alert notification to ${res.maintenanceBroadcastCount} users (Clients, Lawyers & Firms).`
          : '';
      setToastMessage(`Settings saved and applied live across the platform.${broadcastInfo}`);
      setUpdateReason('');
      await loadSettings();
      setTimeout(() => setToastMessage(''), 5000);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Failed to save platform settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !settings) {
    return <div className="py-20 text-center text-xs text-stone-400 font-mono">Loading Platform Settings...</div>;
  }

  // Live ₹100 sample preview
  const sampleFee = 100;
  const samplePlatformFee = (sampleFee * (Number(commissionRate) || 0)) / 100;
  const sampleGst = (samplePlatformFee * (Number(gstRate) || 0)) / 100;
  const sampleTotal = sampleFee + samplePlatformFee + sampleGst;
  const sampleStdRefund = (sampleFee * (Number(standardCancelRefundPercent) || 0)) / 100;
  const sampleLateRefund = (sampleFee * (Number(lateCancelRefundPercent) || 0)) / 100;

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="p-3.5 px-4 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button type="button" onClick={() => setToastMessage('')} className="text-emerald-400 font-bold ml-2">
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 px-4 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage('')} className="text-rose-400 font-bold ml-2">
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="pb-4 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-serif font-bold text-cream-100 flex items-center space-x-2">
            <Sliders className="w-5 h-5 text-amber-500" />
            <span>Platform Rules &amp; Settings</span>
          </h2>
          <p className="text-xs text-stone-400 font-sans mt-0.5">
            Any change saved here is stored in the database and takes effect immediately for bookings, fees, refunds, and withdrawals.
          </p>
        </div>
        {settings?.updatedAt && (
          <span className="text-[10px] font-mono text-stone-400 bg-stone-900 border border-stone-800 px-3 py-1 rounded-full">
            Last saved: {new Date(settings.updatedAt).toLocaleString('en-IN')}
          </span>
        )}
      </div>

      {/* Super Admin Notice */}
      <div className="p-3 rounded-xl border border-purple-900/40 bg-purple-950/30 text-[11px] text-purple-200 flex items-start space-x-2.5">
        <Lock className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-cream-100">Live Platform Control:</strong> Updating these rules affects new bookings, client checkout totals, refund splits, and lawyer payouts right away.
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Fee & GST Rules */}
          <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3 text-xs">
            <div className="flex items-center space-x-2 pb-2 border-b border-stone-800">
              <DollarSign className="w-4 h-4 text-amber-500" />
              <h3 className="font-serif font-bold text-sm text-cream-100">
                Platform Fee &amp; GST
              </h3>
            </div>
            <p className="text-stone-400 text-[11px] leading-relaxed">
              Total charged to client = Lawyer Fee + Platform Fee + GST on Platform Fee. The lawyer keeps 100% of their fee.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Platform Fee (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  GST on Platform Fee (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-950/70 border border-stone-800 text-[11px] font-mono text-stone-300">
              Example on ₹100 lawyer fee: ₹100 + ₹{samplePlatformFee.toFixed(2)} fee + ₹{sampleGst.toFixed(2)} GST ={' '}
              <span className="text-emerald-400 font-bold">₹{sampleTotal.toFixed(2)} total</span>
            </div>
          </div>

          {/* 2. Refund Ratio & Cancellation Rules */}
          <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3 text-xs">
            <div className="flex items-center space-x-2 pb-2 border-b border-stone-800">
              <Percent className="w-4 h-4 text-emerald-500" />
              <h3 className="font-serif font-bold text-sm text-cream-100">
                Cancellation &amp; Refund Ratios
              </h3>
            </div>
            <p className="text-stone-400 text-[11px] leading-relaxed">
              Refund applies to the lawyer fee only (Platform Fee &amp; GST stay non-refundable for client cancellations; lawyer/platform fault gives 100% full refund).
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Cancel Cutoff (Hours Before)
                </label>
                <input
                  type="number"
                  min="1"
                  max="72"
                  value={cancelHours}
                  onChange={(e) => setCancelHours(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Free Cancels / Month
                </label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={freeCancellationsPerMonth}
                  onChange={(e) => setFreeCancellationsPerMonth(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Before Cutoff Refund (%) [1:9]
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={standardCancelRefundPercent}
                  onChange={(e) => setStandardCancelRefundPercent(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Within Cutoff Refund (%) [2:8]
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={lateCancelRefundPercent}
                  onChange={(e) => setLateCancelRefundPercent(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-950/70 border border-stone-800 text-[11px] font-mono text-stone-300">
              On ₹100 fee: Before {cancelHours}h = ₹{sampleStdRefund.toFixed(0)} client / ₹{(100 - sampleStdRefund).toFixed(0)} lawyer • Within {cancelHours}h = ₹{sampleLateRefund.toFixed(0)} client / ₹{(100 - sampleLateRefund).toFixed(0)} lawyer
            </div>
          </div>

          {/* 3. Booking & Meeting Timers */}
          <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3 text-xs">
            <div className="flex items-center space-x-2 pb-2 border-b border-stone-800">
              <Clock className="w-4 h-4 text-amber-500" />
              <h3 className="font-serif font-bold text-sm text-cream-100">
                Booking &amp; Meeting Confirmation Timers
              </h3>
            </div>
            <p className="text-stone-400 text-[11px] leading-relaxed">
              Set how long lawyers have to accept a booking, and how long clients have to confirm a meeting is completed before auto-payout.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Lawyer Reply Time Limit (Hours)
                </label>
                <input
                  type="number"
                  min="1"
                  max="168"
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Client Confirm Meeting Done (Hours)
                </label>
                <input
                  type="number"
                  min="1"
                  max="168"
                  value={clientConfirmHours}
                  onChange={(e) => setClientConfirmHours(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          {/* 4. Minimum Withdrawal Limit */}
          <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3 text-xs">
            <div className="flex items-center space-x-2 pb-2 border-b border-stone-800">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <h3 className="font-serif font-bold text-sm text-cream-100">
                Minimum Withdrawal Amount
              </h3>
            </div>
            <p className="text-stone-400 text-[11px] leading-relaxed">
              Smallest wallet amount a lawyer or law firm can request to withdraw to their bank or UPI account.
            </p>
            <div>
              <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                Minimum Withdrawal (₹ INR)
              </label>
              <input
                type="number"
                min="100"
                step="50"
                value={minWithdrawal}
                onChange={(e) => setMinWithdrawal(e.target.value)}
                className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 font-mono font-bold focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>

        {/* Maintenance Mode Toggle Card */}
        <div className="p-4 rounded-2xl bg-[#221C1A] border border-rose-900/40 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h4 className="font-serif font-bold text-sm text-rose-300 flex items-center space-x-2">
                <BellRing className="w-4 h-4 text-rose-400" />
                <span>Platform Maintenance Mode (Notifies Everyone)</span>
              </h4>
              <p className="text-[11px] text-stone-400 mt-0.5">
                When turned ON, new bookings and checkouts are paused, and an alert notification is sent to every Client, Lawyer, and Law Firm.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-700"></div>
            </label>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
              Maintenance Alert Message (Sent to All Users)
            </label>
            <input
              type="text"
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        {/* Mandatory Reason & Submission */}
        <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3 text-xs">
          <div>
            <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
              Reason for Updating Settings (Required for Audit Log)
            </label>
            <textarea
              rows={2}
              required
              placeholder="e.g. Updated GST rate, adjusted refund ratio, or turned on maintenance mode for server upgrade..."
              value={updateReason}
              onChange={(e) => setUpdateReason(e.target.value)}
              className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={!updateReason.trim() || saving}
              className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:opacity-90 disabled:opacity-40 text-stone-950 font-bold text-xs flex items-center space-x-1.5 shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving & Applying...' : 'Save & Apply Settings'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
