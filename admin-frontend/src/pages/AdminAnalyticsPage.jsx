import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Download } from 'lucide-react';
import { adminApi } from '../api/adminApi';

export const AdminAnalyticsPage = () => {
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [stats, setStats] = useState({
    totalClients: 0,
    activeAdvocates: 0,
    registeredFirms: 0,
    totalAppointments: 0,
    pendingWithdrawals: 0,
  });
  const [appointments, setAppointments] = useState([]);

  useEffect(() => {
    Promise.allSettled([adminApi.getOverviewStats(), adminApi.getAppointments()]).then(([statsRes, apptsRes]) => {
      if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
        setStats(statsRes.value.data);
      }
      if (apptsRes.status === 'fulfilled' && Array.isArray(apptsRes.value?.data)) {
        setAppointments(apptsRes.value.data);
      }
    });
  }, []);

  const totalBookings = appointments.length;
  const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;
  const confirmedCount = appointments.filter((a) => ['CONFIRMED', 'IN_PROGRESS', 'COMPLETION_REQUESTED', 'COMPLETED'].includes(a.status)).length;
  const cancelledCount = appointments.filter((a) => a.status === 'CANCELLED').length;
  const rejectedCount = appointments.filter((a) => a.status === 'REJECTED').length;
  const completionRate = totalBookings > 0 ? `${((completedCount / totalBookings) * 100).toFixed(1)}%` : '0%';
  const grossVolume = appointments.reduce((sum, a) => sum + (Number(a.totalCharge ?? a.fee) || 0), 0);
  const platformFeeTotal = appointments.reduce((sum, a) => sum + (Number(a.platformFee) || Math.round((Number(a.fee) || 0) * 0.1)), 0);

  const handleExportCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Metric,Value\n' +
      `Total Registered Clients,${stats.totalClients}\n` +
      `Verified Advocates,${stats.activeAdvocates}\n` +
      `Registered Law Firms,${stats.registeredFirms}\n` +
      `Total Appointments,${totalBookings}\n` +
      `Completed Consultations,${completedCount}\n` +
      `Cancelled Consultations,${cancelledCount}\n` +
      `Rejected Requests,${rejectedCount}\n` +
      `Gross Consultation Volume (INR),${grossVolume}\n` +
      `Platform Fee 10% (INR),${platformFeeTotal}\n`;

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `LawinoMeet_Platform_Analytics_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {downloadSuccess && (
        <div className="p-3.5 px-4 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Platform analytics telemetry exported as CSV successfully.</span>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800">
        <div>
          <h2 className="text-lg font-serif font-bold text-cream-100 flex items-center space-x-2">
            <BarChart3 className="w-5 h-5 text-amber-500" />
            <span>Platform Analytics &amp; Performance Telemetry</span>
          </h2>
          <p className="text-xs text-stone-400 font-sans mt-0.5">
            Live metrics from registered users, consultation bookings, and platform revenue.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-cream-100 font-medium text-xs flex items-center space-x-1.5 transition cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-amber-400" />
          <span>Export Analytics Report (.CSV)</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800 font-mono">
          <span className="text-[10px] text-stone-400 uppercase">Registered Clients</span>
          <p className="text-2xl font-serif font-bold text-cream-100 mt-1">{stats.totalClients}</p>
          <p className="text-[10px] text-stone-500 font-sans mt-1">From user-service database</p>
        </div>

        <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800 font-mono">
          <span className="text-[10px] text-stone-400 uppercase">Registered Advocates</span>
          <p className="text-2xl font-serif font-bold text-cream-100 mt-1">{stats.activeAdvocates}</p>
          <p className="text-[10px] text-stone-500 font-sans mt-1">Active advocate profiles</p>
        </div>

        <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800 font-mono">
          <span className="text-[10px] text-stone-400 uppercase">Completion Rate</span>
          <p className="text-2xl font-serif font-bold text-emerald-400 mt-1">{completionRate}</p>
          <p className="text-[10px] text-stone-500 font-sans mt-1">{completedCount} of {totalBookings} bookings</p>
        </div>

        <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800 font-mono">
          <span className="text-[10px] text-stone-400 uppercase">Platform Fee (10%)</span>
          <p className="text-2xl font-serif font-bold text-amber-400 mt-1">₹{platformFeeTotal.toLocaleString('en-IN')}</p>
          <p className="text-[10px] text-stone-500 font-sans mt-1">Gross volume ₹{grossVolume.toLocaleString('en-IN')}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-[#221C1A] border border-stone-800 p-5 space-y-3">
        <h3 className="font-serif font-bold text-sm text-cream-100">Consultation Status Breakdown</h3>
        <div className="space-y-2 text-xs font-mono">
          <div className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex justify-between">
            <span className="text-stone-300">Total Bookings</span>
            <span className="font-bold text-cream-100">{totalBookings}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex justify-between">
            <span className="text-stone-300">Confirmed / In-Progress / Completed</span>
            <span className="font-bold text-emerald-400">{confirmedCount}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex justify-between">
            <span className="text-stone-300">Cancelled</span>
            <span className="font-bold text-stone-400">{cancelledCount}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex justify-between">
            <span className="text-stone-300">Rejected</span>
            <span className="font-bold text-stone-400">{rejectedCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
