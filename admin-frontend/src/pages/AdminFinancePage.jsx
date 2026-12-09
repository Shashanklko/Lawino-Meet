import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  TrendingUp,
  CreditCard,
  Building,
  Scale,
  RefreshCw,
  ArrowDownLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Search,
  Filter,
  Layers,
  FileSpreadsheet,
  AlertTriangle,
  RotateCcw,
  Send,
  User,
  Wallet,
  Download,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';

const formatINR = (val) => (Number(val) || 0).toLocaleString('en-IN');

const ThreeDBarChart = ({ bars }) => {
  const maxVal = Math.max(1, ...bars.map((b) => Number(b.value) || 0));
  const chartHeight = 125;
  const baseY = 165;
  const barWidth = 54;
  const depthX = 14;
  const depthY = 9;
  const startX = 72;
  const gap = 114;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox="0 0 780 215" className="w-full max-w-4xl mx-auto h-auto select-none">
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = baseY - ratio * chartHeight;
          const tickVal = Math.round(maxVal * ratio);
          return (
            <g key={idx}>
              <line x1="56" y1={y} x2="755" y2={y} stroke="#2e2826" strokeDasharray="3 3" />
              <text x="48" y={y + 3} textAnchor="end" fill="#78716c" fontSize="9" fontFamily="monospace">
                ₹{tickVal.toLocaleString('en-IN')}
              </text>
            </g>
          );
        })}

        {/* 3D Floor */}
        <polygon
          points={`56,${baseY} 755,${baseY} ${755 + depthX},${baseY - depthY} ${56 + depthX},${baseY - depthY}`}
          fill="#181311"
          stroke="#2e2826"
        />

        {bars.map((bar, i) => {
          const val = Number(bar.value) || 0;
          const h = Math.max(val > 0 ? 6 : 2, (val / maxVal) * chartHeight);
          const x = startX + i * gap;
          const topY = baseY - h;

          const front = `${x},${topY} ${x + barWidth},${topY} ${x + barWidth},${baseY} ${x},${baseY}`;
          const top = `${x},${topY} ${x + depthX},${topY - depthY} ${x + barWidth + depthX},${topY - depthY} ${x + barWidth},${topY}`;
          const side = `${x + barWidth},${topY} ${x + barWidth + depthX},${topY - depthY} ${x + barWidth + depthX},${baseY - depthY} ${x + barWidth},${baseY}`;

          return (
            <g key={bar.label} className="transition-opacity hover:opacity-90">
              <polygon points={side} fill={bar.sideColor} />
              <polygon points={top} fill={bar.topColor} />
              <polygon points={front} fill={bar.frontColor} />
              <text
                x={x + barWidth / 2 + depthX / 2}
                y={topY - depthY - 6}
                textAnchor="middle"
                fill="#fef3c7"
                fontSize="10.5"
                fontWeight="bold"
                fontFamily="monospace"
              >
                ₹{formatINR(val)}
              </text>
              <text
                x={x + barWidth / 2}
                y={baseY + 20}
                textAnchor="middle"
                fill="#e7e5e4"
                fontSize="10"
                fontWeight="bold"
                fontFamily="sans-serif"
              >
                {bar.label}
              </text>
              <text
                x={x + barWidth / 2}
                y={baseY + 34}
                textAnchor="middle"
                fill="#78716c"
                fontSize="8.5"
                fontFamily="monospace"
              >
                {bar.sublabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const AdminFinancePage = () => {
  const [activeTab, setActiveTab] = useState('OVERVIEW');
  const [financeData, setFinanceData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [firms, setFirms] = useState([]);
  const [advocates, setAdvocates] = useState([]);
  const [selectedFirmId, setSelectedFirmId] = useState('');
  const [selectedAdvocateId, setSelectedAdvocateId] = useState('');
  const [searchTxn, setSearchTxn] = useState('');
  const [searchEscrow, setSearchEscrow] = useState('');
  const [companyLedger, setCompanyLedger] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [searchCompanyLedger, setSearchCompanyLedger] = useState('');
  const [periodMode, setPeriodMode] = useState('YEARLY'); // 'ALL' | 'YEARLY' | 'QUARTERLY' | 'MONTHLY'
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedQuarter, setSelectedQuarter] = useState(() => Math.floor(new Date().getMonth() / 3) + 1);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [lastUpdated, setLastUpdated] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  // Escrow Action Modal
  const [escrowModal, setEscrowModal] = useState(null); // { type: 'RELEASE' | 'ROLLBACK', escrow: item }
  const [escrowReason, setEscrowReason] = useState('');

  const loadFinance = async (silent = false) => {
    if (!silent) setLoading(true);
    const [finRes, firmsRes, advsRes, ledgerRes, wdRes] = await Promise.allSettled([
      adminApi.getFinanceOverview(),
      adminApi.getFirms(),
      adminApi.getAdvocates(),
      adminApi.getCompanyLedger(),
      adminApi.getWithdrawals(),
    ]);
    if (finRes.status === 'fulfilled' && finRes.value?.success) {
      setFinanceData(finRes.value.data);
    }
    if (firmsRes.status === 'fulfilled' && Array.isArray(firmsRes.value?.data)) {
      setFirms(firmsRes.value.data);
      if (firmsRes.value.data.length > 0) {
        setSelectedFirmId((prev) => prev || firmsRes.value.data[0].publicId);
      }
    }
    if (advsRes.status === 'fulfilled' && Array.isArray(advsRes.value?.data)) {
      setAdvocates(advsRes.value.data);
      if (advsRes.value.data.length > 0) {
        setSelectedAdvocateId((prev) => prev || advsRes.value.data[0].publicId);
      }
    }
    if (ledgerRes.status === 'fulfilled' && Array.isArray(ledgerRes.value?.data)) {
      setCompanyLedger(ledgerRes.value.data);
    }
    if (wdRes.status === 'fulfilled' && Array.isArray(wdRes.value?.data)) {
      setWithdrawals(wdRes.value.data);
    }
    setLastUpdated(new Date());
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    loadFinance();
    const timer = setInterval(() => loadFinance(true), 15000);
    return () => clearInterval(timer);
  }, []);

  const handleApproveRefund = async (refundId) => {
    await adminApi.approveRefund(refundId, 'Authorized by Finance Admin after advocate attendance check.');
    setToastMessage(`Refund ${refundId} approved. Gateway settlement dispatched to client account.`);
    loadFinance();
    setTimeout(() => setToastMessage(''), 3500);
  };

  const handleExecuteEscrowAction = async (e) => {
    e.preventDefault();
    if (!escrowModal) return;

    const { type, escrow } = escrowModal;
    if (type === 'RELEASE') {
      await adminApi.releaseEscrowToLawyer(
        escrow.id,
        escrow.appointmentId,
        escrow.netBeneficiary,
        escrowReason || 'Admin verified session completion and released fee to advocate'
      );
      setToastMessage(`Escrow ${escrow.id} (₹${formatINR(escrow.netBeneficiary)}) successfully released to ${escrow.beneficiary}.`);
    } else {
      await adminApi.rollbackEscrowToClient(
        escrow.id,
        escrow.appointmentId,
        escrow.grossAmount,
        escrowReason || 'Admin verified cancellation and rolled back fee 100% to client'
      );
      setToastMessage(`Escrow ${escrow.id} (₹${formatINR(escrow.grossAmount)}) rolled back 100% to client ${escrow.client}.`);
    }

    setEscrowModal(null);
    setEscrowReason('');
    loadFinance();
    setTimeout(() => setToastMessage(''), 3500);
  };

  if (loading || !financeData) {
    return <div className="py-20 text-center text-xs text-stone-400 font-mono">Loading Finance &amp; Escrow Ledgers...</div>;
  }

  const { platformRevenue, transactions = [], refunds = [], escrows = [], appointments = [] } = financeData;

  const summarizeFinance = (list) => {
    const paidList = list.filter((a) => a.paymentStatus && a.paymentStatus !== 'UNPAID');
    let totalCharged = 0;
    let totalRefunded = 0;
    let netRevenue = 0;
    let netLawyerEarn = 0;
    let inEscrowLawyer = 0;
    let platformFeeTotal = 0;
    let platformGstTotal = 0;

    paidList.forEach((a) => {
      const fee = Number(a.fee) || 0;
      const pFee = Number(a.platformFee) || 0;
      const pGst = Number(a.platformGst) || 0;
      const charged = Number(a.totalCharge ?? (fee + pFee + pGst)) || 0;
      const refunded = a.refundAmount != null
        ? Number(a.refundAmount)
        : (a.paymentStatus === 'REFUNDED' ? charged : 0);

      totalCharged += charged;
      totalRefunded += refunded;
      netRevenue += Math.max(0, charged - refunded);

      if (a.paymentStatus === 'REFUNDED') {
        return;
      }

      platformFeeTotal += pFee;
      platformGstTotal += pGst;

      if (a.status === 'COMPLETED') {
        netLawyerEarn += fee;
      } else if (a.status === 'CANCELLED') {
        netLawyerEarn += Math.max(0, fee - refunded);
      } else {
        inEscrowLawyer += fee;
      }
    });

    const grossLawyerRevenue = netLawyerEarn + inEscrowLawyer;

    return {
      totalCount: list.length,
      paidCount: paidList.length,
      totalCharged,
      totalRefunded,
      netRevenue,
      netLawyerEarn,
      grossLawyerRevenue,
      inEscrowLawyer,
      platformFeeTotal,
      platformGstTotal,
      platformTotal: platformFeeTotal + platformGstTotal,
    };
  };

  const filteredCompanyLedger = companyLedger.filter((entry) => {
    const q = searchCompanyLedger.trim().toLowerCase();
    if (!q) return true;
    return (
      (entry.username || '').toLowerCase().includes(q) ||
      (entry.userRole || '').toLowerCase().includes(q) ||
      (entry.referenceId || '').toLowerCase().includes(q) ||
      (entry.description || '').toLowerCase().includes(q) ||
      (entry.status || '').toLowerCase().includes(q)
    );
  });

  const exportCompanyLedgerCsv = () => {
    const escapeCsv = (val) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const headers = [
      'Date & Time',
      'Reference ID',
      'Account / User',
      'Ledger Type',
      'Amount (INR)',
      'Status',
      'Payment Method',
      'Balance After (INR)',
      'Description',
    ];
    const rows = filteredCompanyLedger.map((e) => [
      e.createdAt ? new Date(e.createdAt).toLocaleString('en-IN') : '',
      e.referenceId || e.publicId || '',
      e.username || e.userPublicId || '',
      e.userRole || '',
      Number(e.amount || 0).toFixed(2),
      e.status || '',
      e.paymentMethod || '',
      e.balanceAfter != null ? Number(e.balanceAfter).toFixed(2) : '',
      e.description || '',
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `lawinomeet-company-ledger-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const overallSummary = summarizeFinance(appointments);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const quarterLabels = ['Q1 (Jan–Mar)', 'Q2 (Apr–Jun)', 'Q3 (Jul–Sep)', 'Q4 (Oct–Dec)'];

  const getItemDate = (item) => {
    const raw = item?.requestedAt || item?.scheduledDate || item?.createdAt;
    const d = raw ? new Date(raw) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  };

  const yearSet = new Set([new Date().getFullYear()]);
  appointments.forEach((a) => {
    const d = getItemDate(a);
    if (d) yearSet.add(d.getFullYear());
  });
  withdrawals.forEach((w) => {
    const d = getItemDate(w);
    if (d) yearSet.add(d.getFullYear());
  });
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  const matchesSelectedPeriod = (item, mode = periodMode, yr = selectedYear, q = selectedQuarter, mo = selectedMonth) => {
    if (mode === 'ALL') return true;
    const d = getItemDate(item);
    if (!d) return false;
    if (d.getFullYear() !== Number(yr)) return false;
    if (mode === 'YEARLY') return true;
    if (mode === 'QUARTERLY') return Math.floor(d.getMonth() / 3) + 1 === Number(q);
    if (mode === 'MONTHLY') return d.getMonth() === Number(mo);
    return true;
  };

  const isWithdrawalPaid = (w) => w.status === 'SUCCESS' || w.status === 'COMPLETED';

  const periodAppointments = appointments.filter((a) => matchesSelectedPeriod(a));
  const periodSummary = summarizeFinance(periodAppointments);
  const periodWithdrawalsPaid = withdrawals
    .filter((w) => isWithdrawalPaid(w) && matchesSelectedPeriod(w))
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);

  const periodLabel =
    periodMode === 'ALL'
      ? 'All Time'
      : periodMode === 'YEARLY'
      ? `Year ${selectedYear}`
      : periodMode === 'QUARTERLY'
      ? `${quarterLabels[selectedQuarter - 1]} ${selectedYear}`
      : `${monthNames[selectedMonth]} ${selectedYear}`;

  const periodBreakdownRows = (() => {
    if (periodMode === 'QUARTERLY') {
      return [1, 2, 3, 4].map((q) => {
        const appts = appointments.filter((a) => matchesSelectedPeriod(a, 'QUARTERLY', selectedYear, q, selectedMonth));
        const wd = withdrawals
          .filter((w) => isWithdrawalPaid(w) && matchesSelectedPeriod(w, 'QUARTERLY', selectedYear, q, selectedMonth))
          .reduce((s, w) => s + (Number(w.amount) || 0), 0);
        return { key: `Q${q}`, label: `${quarterLabels[q - 1]} ${selectedYear}`, summary: summarizeFinance(appts), withdrawalsPaid: wd };
      });
    }
    if (periodMode === 'MONTHLY') {
      return monthNames.map((mName, idx) => {
        const appts = appointments.filter((a) => matchesSelectedPeriod(a, 'MONTHLY', selectedYear, selectedQuarter, idx));
        const wd = withdrawals
          .filter((w) => isWithdrawalPaid(w) && matchesSelectedPeriod(w, 'MONTHLY', selectedYear, selectedQuarter, idx))
          .reduce((s, w) => s + (Number(w.amount) || 0), 0);
        return { key: mName, label: `${mName} ${selectedYear}`, summary: summarizeFinance(appts), withdrawalsPaid: wd };
      });
    }
    return availableYears.map((yr) => {
      const appts = appointments.filter((a) => matchesSelectedPeriod(a, 'YEARLY', yr, selectedQuarter, selectedMonth));
      const wd = withdrawals
        .filter((w) => isWithdrawalPaid(w) && matchesSelectedPeriod(w, 'YEARLY', yr, selectedQuarter, selectedMonth))
        .reduce((s, w) => s + (Number(w.amount) || 0), 0);
      return { key: String(yr), label: `Year ${yr}`, summary: summarizeFinance(appts), withdrawalsPaid: wd };
    });
  })();

  const firmAppts = appointments.filter((a) => selectedFirmId && a.firmPublicId === selectedFirmId);
  const firmSummary = summarizeFinance(firmAppts);

  const advAppts = appointments.filter((a) => selectedAdvocateId && a.lawyerUserPublicId === selectedAdvocateId);
  const advSummary = summarizeFinance(advAppts);

  const filteredTransactions = transactions.filter((tx) =>
    (tx.client || '').toLowerCase().includes(searchTxn.toLowerCase()) ||
    (tx.beneficiary || '').toLowerCase().includes(searchTxn.toLowerCase()) ||
    (tx.id || '').toLowerCase().includes(searchTxn.toLowerCase())
  );

  const filteredEscrows = escrows.filter((esc) =>
    (esc.client || '').toLowerCase().includes(searchEscrow.toLowerCase()) ||
    (esc.beneficiary || '').toLowerCase().includes(searchEscrow.toLowerCase()) ||
    (esc.id || '').toLowerCase().includes(searchEscrow.toLowerCase()) ||
    (esc.appointmentId || '').toLowerCase().includes(searchEscrow.toLowerCase())
  );

  const totalEscrowHeld = escrows
    .filter((e) => e.status === 'HELD_IN_ESCROW')
    .reduce((sum, e) => sum + (Number(e.grossAmount) || 0), 0);

  const totalEscrowReleased = escrows
    .filter((e) => e.status === 'RELEASED_TO_LAWYER')
    .reduce((sum, e) => sum + (Number(e.netBeneficiary) || 0), 0);

  const totalEscrowRolledBack = escrows
    .filter((e) => e.status === 'ROLLED_BACK_TO_CLIENT')
    .reduce((sum, e) => sum + (Number(e.grossAmount) || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast Alert */}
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

      {/* Header */}
      <div className="pb-4 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-serif font-bold text-cream-100 flex items-center space-x-2">
            <DollarSign className="w-5 h-5 text-amber-500" />
            <span>Platform Finance, Escrow Vault &amp; Settlements</span>
          </h2>
          <p className="text-xs text-stone-400 font-sans mt-0.5">
            Live client-to-escrow-to-lawyer fund movements, statutory 10% platform fee + GST ledger, and company accounting export.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {lastUpdated && (
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/70 px-2.5 py-1 rounded-full">
              ● Live • {lastUpdated.toLocaleTimeString('en-IN')}
            </span>
          )}
          <button
            type="button"
            onClick={() => loadFinance(true)}
            className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 text-xs font-mono flex items-center space-x-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-1 border-b border-stone-800 pb-2 text-xs overflow-x-auto">
        {[
          { id: 'OVERVIEW', label: '1. Overview (3D Chart)' },
          { id: 'ESCROW', label: '2. Escrow Vault & Fund Flow' },
          { id: 'REVENUE', label: '3. Platform Revenue' },
          { id: 'FIRM', label: '4. Firm Finance' },
          { id: 'ADVOCATE', label: '5. Advocate Finance' },
          { id: 'TRANSACTIONS', label: '6. Transactions Ledger' },
          { id: 'REFUNDS', label: '7. Refund Management' },
          { id: 'COMPANY_LEDGER', label: '8. Company Ledger & Export' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl font-medium transition cursor-pointer shrink-0 ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-[#941B2B] to-[#731522] text-white shadow-xs font-semibold'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/60'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* =====================================================================
          TAB 1: OVERVIEW (3D BAR CHART)
          ====================================================================== */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-4">
          {/* Period Filter Bar (All Time / Yearly / Quarterly / Monthly) */}
          <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL', label: 'All Time' },
                { id: 'YEARLY', label: 'Yearly' },
                { id: 'QUARTERLY', label: 'Quarterly' },
                { id: 'MONTHLY', label: 'Monthly' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPeriodMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition cursor-pointer ${
                    periodMode === m.id
                      ? 'bg-amber-600 text-stone-950 font-bold'
                      : 'bg-stone-900 text-stone-300 hover:bg-stone-800 border border-stone-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {periodMode !== 'ALL' && (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              )}
              {periodMode === 'QUARTERLY' && (
                <select
                  value={selectedQuarter}
                  onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                  className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                >
                  {quarterLabels.map((qLabel, idx) => (
                    <option key={qLabel} value={idx + 1}>
                      {qLabel}
                    </option>
                  ))}
                </select>
              )}
              {periodMode === 'MONTHLY' && (
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-amber-500"
                >
                  {monthNames.map((mName, idx) => (
                    <option key={mName} value={idx}>
                      {mName}
                    </option>
                  ))}
                </select>
              )}
              <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-stone-900 border border-stone-700 text-amber-300">
                Showing: {periodLabel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Gross Charged</span>
              <p className="text-lg font-serif font-bold text-sky-400 mt-0.5">
                ₹{formatINR(periodSummary.totalCharged)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                {periodSummary.paidCount} paid bookings
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Net Revenue</span>
              <p className="text-lg font-serif font-bold text-emerald-400 mt-0.5">
                ₹{formatINR(periodSummary.netRevenue)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                Charged minus refunds
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Lawyer Earned</span>
              <p className="text-lg font-serif font-bold text-amber-400 mt-0.5">
                ₹{formatINR(periodSummary.grossLawyerRevenue)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                Settled ₹{formatINR(periodSummary.netLawyerEarn)} + Escrow ₹{formatINR(periodSummary.inEscrowLawyer)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Platform (Fee + GST)</span>
              <p className="text-lg font-serif font-bold text-rose-300 mt-0.5">
                ₹{formatINR(periodSummary.platformTotal)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                Fee ₹{formatINR(periodSummary.platformFeeTotal)} + GST ₹{formatINR(periodSummary.platformGstTotal)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Total Refunded</span>
              <p className="text-lg font-serif font-bold text-pink-400 mt-0.5">
                ₹{formatINR(periodSummary.totalRefunded)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                Deducted from Gross
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Withdrawals Paid</span>
              <p className="text-lg font-serif font-bold text-purple-300 mt-0.5">
                ₹{formatINR(periodWithdrawalsPaid)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                Approved payouts
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-800">
              <div>
                <h3 className="font-serif font-bold text-sm text-cream-100">
                  3D Revenue, Refund &amp; Payout Overview ({periodLabel})
                </h3>
                <p className="text-[11px] text-stone-400">
                  Live totals after deducting refunds: Gross Charged, Net Revenue, Lawyer Earned, Platform (Fee + GST), Refunds, and Withdrawals Paid.
                </p>
              </div>
              <span className="text-[10px] font-mono text-stone-400">
                {periodSummary.totalCount} bookings in period • {companyLedger.length} ledger entries
              </span>
            </div>

            <ThreeDBarChart
              bars={[
                {
                  label: 'Gross Charged',
                  sublabel: `${periodSummary.paidCount} paid`,
                  value: periodSummary.totalCharged,
                  frontColor: '#3b82f6',
                  topColor: '#60a5fa',
                  sideColor: '#2563eb',
                },
                {
                  label: 'Net Revenue',
                  sublabel: 'After refunds',
                  value: periodSummary.netRevenue,
                  frontColor: '#10b981',
                  topColor: '#34d399',
                  sideColor: '#059669',
                },
                {
                  label: 'Lawyer Earned',
                  sublabel: 'Settled + Escrow',
                  value: periodSummary.grossLawyerRevenue,
                  frontColor: '#f59e0b',
                  topColor: '#fbbf24',
                  sideColor: '#d97706',
                },
                {
                  label: 'Platform Net',
                  sublabel: 'Fee + GST',
                  value: periodSummary.platformTotal,
                  frontColor: '#941B2B',
                  topColor: '#c83246',
                  sideColor: '#69121e',
                },
                {
                  label: 'Refunded',
                  sublabel: 'Client refunds',
                  value: periodSummary.totalRefunded,
                  frontColor: '#ec4899',
                  topColor: '#f472b6',
                  sideColor: '#db2777',
                },
                {
                  label: 'Withdrawals',
                  sublabel: 'Paid payouts',
                  value: periodWithdrawalsPaid,
                  frontColor: '#8b5cf6',
                  topColor: '#a78bfa',
                  sideColor: '#7c3aed',
                },
              ]}
            />
          </div>

          {/* Yearly / Quarterly / Monthly Breakdown Table */}
          <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <h3 className="font-serif font-bold text-sm text-cream-100">
                {periodMode === 'QUARTERLY'
                  ? `Quarterly Breakdown (${selectedYear})`
                  : periodMode === 'MONTHLY'
                  ? `Monthly Breakdown (${selectedYear})`
                  : 'Yearly Financial Breakdown'}
              </h3>
              <span className="text-[10px] font-mono text-stone-400">
                Platform Net = Platform Fee + GST (after full refunds)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-[10px] font-mono uppercase text-stone-400 bg-stone-950/60">
                    <th className="py-2 px-3">Period</th>
                    <th className="py-2 px-3">Paid</th>
                    <th className="py-2 px-3">Gross Charged</th>
                    <th className="py-2 px-3">Refunded</th>
                    <th className="py-2 px-3">Net Revenue</th>
                    <th className="py-2 px-3">Lawyer Earned</th>
                    <th className="py-2 px-3">Platform Fee</th>
                    <th className="py-2 px-3">GST</th>
                    <th className="py-2 px-3">Platform Net</th>
                    <th className="py-2 px-3">Withdrawals Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80 font-mono text-[11px]">
                  {periodBreakdownRows.map((row) => (
                    <tr key={row.key} className="hover:bg-stone-800/40 transition">
                      <td className="py-2 px-3 font-sans font-semibold text-cream-100">{row.label}</td>
                      <td className="py-2 px-3 text-stone-300">{row.summary.paidCount}</td>
                      <td className="py-2 px-3 text-sky-400">₹{formatINR(row.summary.totalCharged)}</td>
                      <td className="py-2 px-3 text-pink-400">₹{formatINR(row.summary.totalRefunded)}</td>
                      <td className="py-2 px-3 text-emerald-400 font-bold">₹{formatINR(row.summary.netRevenue)}</td>
                      <td className="py-2 px-3 text-amber-400">₹{formatINR(row.summary.grossLawyerRevenue)}</td>
                      <td className="py-2 px-3 text-stone-300">₹{formatINR(row.summary.platformFeeTotal)}</td>
                      <td className="py-2 px-3 text-stone-300">₹{formatINR(row.summary.platformGstTotal)}</td>
                      <td className="py-2 px-3 text-rose-300 font-bold">₹{formatINR(row.summary.platformTotal)}</td>
                      <td className="py-2 px-3 text-purple-300">₹{formatINR(row.withdrawalsPaid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: ESCROW VAULT & FUND FLOW (PRIMARY ESCROW MANAGEMENT)
          ====================================================================== */}
      {activeTab === 'ESCROW' && (
        <div className="space-y-6">
          {/* Visual Fund Flow Diagram */}
          <div className="p-5 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-sm text-cream-100 flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Escrow Retainer Pipeline &amp; Fund Flow Architecture</span>
                </h3>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Client funds are protected in the LawinoMeet Escrow Vault until consultation completion or authorized cancellation.
                </p>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                Escrow Protected
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              {/* Stage 1: Client Wallet */}
              <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 text-xs space-y-2 relative">
                <div className="flex items-center space-x-2 text-stone-300">
                  <Wallet className="w-4 h-4 text-amber-400" />
                  <span className="font-bold uppercase tracking-wider text-[10px]">1. Client Wallet</span>
                </div>
                <p className="text-[11px] text-stone-400">
                  Funds deducted from client when booking is confirmed. Transferred directly into secure platform escrow.
                </p>
                <div className="text-[10px] font-mono text-amber-400 pt-1 border-t border-stone-800 flex items-center justify-between">
                  <span>Trigger: Slot Reservation</span>
                  <span>100% Prepaid</span>
                </div>
              </div>

              {/* Stage 2: Escrow Vault (Current Held) */}
              <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-800/50 text-xs space-y-2 relative">
                <div className="flex items-center space-x-2 text-amber-200">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span className="font-bold uppercase tracking-wider text-[10px]">2. Escrow Vault (In Custody)</span>
                </div>
                <p className="text-[11px] text-stone-300">
                  Total Active Held: <strong className="text-amber-400 font-mono text-sm">₹{formatINR(totalEscrowHeld)}</strong>
                </p>
                <div className="text-[10px] font-mono text-stone-400 pt-1 border-t border-amber-900/40 flex items-center justify-between">
                  <span>Admin Authority:</span>
                  <span className="text-emerald-400 font-semibold">Release OR Rollback</span>
                </div>
              </div>

              {/* Stage 3: Settlement */}
              <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 text-xs space-y-2">
                <div className="flex items-center space-x-2 text-emerald-400">
                  <Scale className="w-4 h-4" />
                  <span className="font-bold uppercase tracking-wider text-[10px]">3. Final Settlement</span>
                </div>
                <p className="text-[11px] text-stone-400">
                  • <strong>On Completion:</strong> 90% credited to Lawyer, 10% platform commission retained.
                  <br />
                  • <strong>On Cancellation:</strong> 100% rolled back to Client wallet.
                </p>
                <div className="text-[10px] font-mono text-emerald-400 pt-1 border-t border-stone-800 flex items-center justify-between">
                  <span>Released: ₹{formatINR(totalEscrowReleased)}</span>
                  <span>Refunded: ₹{formatINR(totalEscrowRolledBack)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Escrow Search & Table */}
          <div className="rounded-2xl border border-stone-800 bg-[#221C1A] overflow-hidden shadow-sm space-y-3 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif font-bold text-sm text-cream-100">
                  Active Consultation Escrows ({filteredEscrows.length})
                </h3>
                <p className="text-[11px] text-stone-400">
                  Review retained fees. Use the buttons below to either rollback to client or move forward to lawyer.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-stone-500" />
                <input
                  type="text"
                  placeholder="Search by client, counsel, or ID..."
                  value={searchEscrow}
                  onChange={(e) => setSearchEscrow(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-800 bg-stone-900/80 text-[10px] font-mono uppercase tracking-wider text-stone-400">
                    <th className="py-3 px-4">Escrow Ref / Appointment</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Beneficiary Counsel</th>
                    <th className="py-3 px-4">Gross Held</th>
                    <th className="py-3 px-4">Lawyer Entitled (90%)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Escrow Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80">
                  {filteredEscrows.map((esc) => {
                    const isHeld = esc.status === 'HELD_IN_ESCROW';
                    return (
                      <tr key={esc.id} className="hover:bg-stone-800/40 transition">
                        <td className="py-3 px-4 font-mono">
                          <p className="font-bold text-cream-100">{esc.id}</p>
                          <p className="text-[10px] text-stone-500">{esc.appointmentId}</p>
                        </td>
                        <td className="py-3 px-4 font-serif font-bold text-cream-100">{esc.client}</td>
                        <td className="py-3 px-4 text-stone-300 font-sans">{esc.beneficiary}</td>
                        <td className="py-3 px-4 font-mono font-bold text-amber-400">
                          ₹{formatINR(esc.grossAmount)}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                          ₹{formatINR(esc.netBeneficiary)}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border font-semibold ${
                            esc.status === 'RELEASED_TO_LAWYER'
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : esc.status === 'ROLLED_BACK_TO_CLIENT'
                              ? 'bg-rose-950 text-rose-300 border-rose-800'
                              : 'bg-amber-950 text-amber-300 border-amber-800'
                          }`}>
                            {esc.status === 'RELEASED_TO_LAWYER' ? 'Settled to Lawyer' : esc.status === 'ROLLED_BACK_TO_CLIENT' ? 'Rolled Back' : 'Held in Escrow'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isHeld ? (
                            <div className="flex items-center justify-end space-x-2">
                              {/* BUTTON 1: Rollback to Client */}
                              <button
                                type="button"
                                onClick={() => setEscrowModal({ type: 'ROLLBACK', escrow: esc })}
                                className="px-2.5 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 text-[11px] font-mono border border-rose-800 flex items-center space-x-1 transition cursor-pointer"
                                title="Refund 100% fee to client wallet"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Rollback to Client</span>
                              </button>

                              {/* BUTTON 2: Move Forward to Lawyer */}
                              <button
                                type="button"
                                onClick={() => setEscrowModal({ type: 'RELEASE', escrow: esc })}
                                className="px-2.5 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 text-[11px] font-mono border border-emerald-800 flex items-center space-x-1 transition cursor-pointer"
                                title="Release fee (90%) to lawyer wallet"
                              >
                                <Send className="w-3 h-3" />
                                <span>Release to Lawyer</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-mono text-stone-500">Action Finalized</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredEscrows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-stone-500 font-mono">
                        No active escrow retainers found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: PLATFORM REVENUE
          ====================================================================== */}
      {activeTab === 'REVENUE' && (
        <div className="space-y-5">
          {/* Revenue Top Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Total 10% Platform Commission</span>
              <p className="text-2xl font-serif font-bold text-amber-400 mt-1">
                ₹{formatINR(platformRevenue?.totalCommissionEarned)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">Net platform consultation margin</p>
            </div>

            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Commission This Month (MTD)</span>
              <p className="text-2xl font-serif font-bold text-cream-50 mt-1">
                ₹{formatINR(platformRevenue?.commissionThisMonth)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">Current billing cycle</p>
            </div>

            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Gross Consultation Volume</span>
              <p className="text-2xl font-serif font-bold text-cream-50 mt-1">
                ₹{formatINR(platformRevenue?.grossConsultationVolume)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">Total client payments processed</p>
            </div>

            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Gateway Processing (2%)</span>
              <p className="text-2xl font-serif font-bold text-rose-300 mt-1">
                ₹{formatINR(platformRevenue?.paymentGatewayProcessingFees)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">Razorpay &amp; HDFC bank rails</p>
            </div>
          </div>

          {/* Monthly Revenue Trend & Channel Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3">
              <h3 className="font-serif font-bold text-sm text-cream-100">Monthly Commission Growth (10% Take Rate)</h3>
              <div className="space-y-2">
                {platformRevenue?.monthlyTrends?.map((tr, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-between text-xs">
                    <span className="font-mono text-stone-300">{tr.month}</span>
                    <div className="flex items-center space-x-4">
                      <span className="text-stone-500 font-mono">Gross: ₹{formatINR(tr.gross)}</span>
                      <span className="font-mono font-bold text-amber-400">10%: ₹{formatINR(tr.commission)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3">
              <h3 className="font-serif font-bold text-sm text-cream-100">Revenue by Booking Channel</h3>
              <div className="space-y-2.5">
                {platformRevenue?.revenueByChannel?.map((ch, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-stone-900 border border-stone-800 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-200">{ch.channel}</span>
                      <span className="font-bold text-amber-400 font-mono">{ch.share}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-stone-400 font-mono">
                      <span>Volume: ₹{formatINR(ch.volume)}</span>
                      <span>Commission: ₹{formatINR(ch.commission)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: FIRM FINANCE
          ====================================================================== */}
      {activeTab === 'FIRM' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <label className="text-xs text-stone-400 font-mono uppercase">Select Partner Firm:</label>
              <select
                value={selectedFirmId}
                onChange={(e) => setSelectedFirmId(e.target.value)}
                className="bg-stone-900 border border-stone-700 text-cream-100 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-amber-500"
              >
                {firms.length === 0 ? (
                  <option value="">No registered firms found</option>
                ) : (
                  firms.map((f) => (
                    <option key={f.publicId} value={f.publicId}>
                      {f.firmName} {f.city ? `(${f.city})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Net Revenue</span>
              <p className="text-2xl font-serif font-bold text-cream-50 mt-1">₹{formatINR(firmSummary.netRevenue)}</p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">
                {firmSummary.paidCount} paid · {firmSummary.totalCount} total consultations
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Net Lawyer Earn</span>
              <p className="text-2xl font-serif font-bold text-emerald-400 mt-1">₹{formatINR(firmSummary.netLawyerEarn)}</p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">
                In escrow: ₹{formatINR(firmSummary.inEscrowLawyer)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Platform (Fee + GST)</span>
              <p className="text-2xl font-serif font-bold text-amber-400 mt-1">₹{formatINR(firmSummary.platformTotal)}</p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">
                Fee ₹{formatINR(firmSummary.platformFeeTotal)} + GST ₹{formatINR(firmSummary.platformGstTotal)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: ADVOCATE FINANCE
          ====================================================================== */}
      {activeTab === 'ADVOCATE' && (
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <label className="text-xs text-stone-400 font-mono uppercase">Select Advocate:</label>
            <select
              value={selectedAdvocateId}
              onChange={(e) => setSelectedAdvocateId(e.target.value)}
              className="bg-stone-900 border border-stone-700 text-cream-100 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-amber-500"
            >
              {advocates.length === 0 ? (
                <option value="">No advocates found</option>
              ) : (
                advocates.map((a) => (
                  <option key={a.publicId} value={a.publicId}>
                    {a.fullName} {a.barCouncilNumber ? `(${a.barCouncilNumber})` : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Net Revenue</span>
              <p className="text-2xl font-serif font-bold text-cream-50 mt-1">₹{formatINR(advSummary.netRevenue)}</p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">
                {advSummary.paidCount} paid · {advSummary.totalCount} total consultations
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Net Lawyer Earn</span>
              <p className="text-2xl font-serif font-bold text-emerald-400 mt-1">₹{formatINR(advSummary.netLawyerEarn)}</p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">
                In escrow: ₹{formatINR(advSummary.inEscrowLawyer)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Platform (Fee + GST)</span>
              <p className="text-2xl font-serif font-bold text-amber-400 mt-1">₹{formatINR(advSummary.platformTotal)}</p>
              <p className="text-[10px] text-stone-500 font-mono mt-1">
                Fee ₹{formatINR(advSummary.platformFeeTotal)} + GST ₹{formatINR(advSummary.platformGstTotal)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: TRANSACTIONS AUDIT LEDGER
          ====================================================================== */}
      {activeTab === 'TRANSACTIONS' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-stone-800 bg-[#221C1A] overflow-hidden shadow-sm">
            <div className="p-4 border-b border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif font-bold text-sm text-cream-100">
                  Comprehensive Platform Financial Transactions ({filteredTransactions.length})
                </h3>
                <p className="text-[11px] text-stone-400 font-sans">
                  Real-time double-entry ledger matching Razorpay payment gateway capture events with microservice wallets.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-stone-500" />
                <input
                  type="text"
                  placeholder="Filter transactions..."
                  value={searchTxn}
                  onChange={(e) => setSearchTxn(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-800 bg-stone-900/80 text-[10px] font-mono uppercase tracking-wider text-stone-400">
                    <th className="py-3 px-4">Txn ID / Date</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Beneficiary</th>
                    <th className="py-3 px-4">Gross Amount</th>
                    <th className="py-3 px-4">10% Platform Cut</th>
                    <th className="py-3 px-4">Net Payout</th>
                    <th className="py-3 px-4">Gateway Ref</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-stone-800/40 transition">
                      <td className="py-3 px-4 font-mono">
                        <p className="font-bold text-cream-100">{tx.id}</p>
                        <p className="text-[10px] text-stone-500">{tx.date}</p>
                      </td>
                      <td className="py-3 px-4 font-serif font-bold text-cream-100">{tx.client}</td>
                      <td className="py-3 px-4 text-stone-300">
                        <p>{tx.beneficiary}</p>
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-stone-900 border border-stone-800 text-stone-400">
                          {tx.channel}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-cream-100">
                        ₹{formatINR(tx.grossAmount)}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-amber-400">
                        ₹{formatINR(tx.platformCommission)}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                        ₹{formatINR(tx.netBeneficiary)}
                      </td>
                      <td className="py-3 px-4 font-mono text-[10px] text-stone-400">
                        <p>{tx.gateway}</p>
                        <p className="text-stone-500">{tx.gatewayRef}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 6: REFUND MANAGEMENT
          ====================================================================== */}
      {activeTab === 'REFUNDS' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl border border-stone-800 bg-stone-900/60 text-[11px] text-stone-400 flex items-start space-x-2.5">
            <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong className="text-cream-100">Statutory Refund Compliance Policy:</strong> Refunds are authorized only when appointment logs confirm verified cancellation, mutual advocate agreement, or WebRTC signaling failure. Payment gateway records are audited prior to disbursement.
            </div>
          </div>

          <div className="rounded-2xl border border-stone-800 bg-[#221C1A] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-800 bg-stone-900/80 text-[10px] font-mono uppercase tracking-wider text-stone-400">
                    <th className="py-3 px-4">Refund ID</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Beneficiary Counsel</th>
                    <th className="py-3 px-4">Gross Claim</th>
                    <th className="py-3 px-4">Reason &amp; Policy</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80">
                  {refunds.map((r) => (
                    <tr key={r.id} className="hover:bg-stone-800/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-cream-100">{r.id}</td>
                      <td className="py-3 px-4 font-serif font-bold text-cream-100">{r.client || r.clientName}</td>
                      <td className="py-3 px-4 text-stone-300">{r.beneficiary || r.beneficiaryName}</td>
                      <td className="py-3 px-4 font-mono font-bold text-rose-300">
                        ₹{formatINR(r.refundAmount || r.amount)}
                      </td>
                      <td className="py-3 px-4 text-stone-400 max-w-xs truncate">{r.reason}</td>
                      <td className="py-3 px-4">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800 font-bold">
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {r.status === 'UNDER_REVIEW' || r.status === 'PENDING_APPROVAL' ? (
                          <button
                            type="button"
                            onClick={() => handleApproveRefund(r.id)}
                            className="px-3 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 text-[11px] font-mono border border-emerald-800 transition cursor-pointer"
                          >
                            Authorize Payout
                          </button>
                        ) : (
                          <span className="text-[11px] font-mono text-stone-500">Processed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {refunds.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-stone-500 font-mono">
                        No pending refund claims.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 8: COMPANY LEDGER & EXCEL EXPORT
          ====================================================================== */}
      {activeTab === 'COMPANY_LEDGER' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Company Ledger Entries</span>
              <p className="text-lg font-serif font-bold text-cream-100 mt-0.5">
                {filteredCompanyLedger.length}
              </p>
              <p className="text-[10px] text-stone-500 font-mono">Wallet, platform fee, GST, refund &amp; payout records</p>
            </div>
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Platform Fee + GST Recorded</span>
              <p className="text-lg font-serif font-bold text-emerald-400 mt-0.5">
                ₹{formatINR(overallSummary.platformTotal)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono">
                Fee ₹{formatINR(overallSummary.platformFeeTotal)} + GST ₹{formatINR(overallSummary.platformGstTotal)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#221C1A] border border-stone-800">
              <span className="text-[10px] font-mono uppercase text-stone-400">Refunds Recorded</span>
              <p className="text-lg font-serif font-bold text-pink-400 mt-0.5">
                ₹{formatINR(overallSummary.totalRefunded)}
              </p>
              <p className="text-[10px] text-stone-500 font-mono">Separate accounting export ready</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#221C1A] border border-stone-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-stone-800">
              <div>
                <h3 className="font-serif font-bold text-sm text-cream-100">
                  Complete Company Accounting Ledger (Platform Fees, GST, Refunds, Settlements &amp; Payouts)
                </h3>
                <p className="text-[11px] text-stone-400">
                  Separate master financial record for company audit, tax filing, and Excel export.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchCompanyLedger}
                    onChange={(e) => setSearchCompanyLedger(e.target.value)}
                    placeholder="Filter user, type, ref..."
                    className="pl-8 pr-3 py-1.5 bg-stone-900 border border-stone-700 rounded-lg text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={exportCompanyLedgerCsv}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 text-xs font-mono font-bold flex items-center space-x-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Excel (.CSV)</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-800 text-[10px] font-mono uppercase text-stone-400 bg-stone-950/60">
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Reference</th>
                    <th className="py-2.5 px-3">Account</th>
                    <th className="py-2.5 px-3">Ledger Type</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80">
                  {filteredCompanyLedger.map((entry) => (
                    <tr key={entry.publicId} className="hover:bg-stone-800/40 transition">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-stone-400 whitespace-nowrap">
                        {entry.createdAt ? new Date(entry.createdAt).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-cream-100">
                        {entry.referenceId || entry.publicId}
                      </td>
                      <td className="py-2.5 px-3 text-stone-200 font-medium">
                        {entry.username || entry.userPublicId}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-900 border border-stone-700 text-amber-300">
                          {entry.userRole || 'LEDGER'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-400 whitespace-nowrap">
                        ₹{formatINR(entry.amount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                          {entry.status || 'COMPLETED'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-stone-400 max-w-md truncate" title={entry.description}>
                        {entry.description || '—'}
                      </td>
                    </tr>
                  ))}
                  {filteredCompanyLedger.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-stone-500 font-mono">
                        No company ledger transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Escrow Confirmation Modal (Rollback to Client OR Release to Lawyer) */}
      {escrowModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1E1917] border border-stone-700 rounded-2xl max-w-md w-full p-5 text-xs text-stone-300 shadow-2xl space-y-4">
            <div className="flex items-start justify-between pb-2 border-b border-stone-800">
              <div>
                <h3 className={`font-serif font-bold text-sm ${
                  escrowModal.type === 'RELEASE' ? 'text-emerald-400' : 'text-rose-400'
                }`}>
                  {escrowModal.type === 'RELEASE' ? 'Release Escrow to Lawyer' : 'Rollback Escrow to Client'}
                </h3>
                <p className="text-[11px] text-stone-400 font-mono">
                  {escrowModal.escrow.id} &bull; Appointment: {escrowModal.escrow.appointmentId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEscrowModal(null)}
                className="text-stone-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-xl bg-stone-900 border border-stone-800 space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-stone-500">Client:</span>
                <span className="font-bold text-cream-100">{escrowModal.escrow.client}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Beneficiary Counsel:</span>
                <span className="font-bold text-cream-100">{escrowModal.escrow.beneficiary}</span>
              </div>
              <div className="flex justify-between border-t border-stone-800 pt-1">
                <span className="text-stone-500">
                  {escrowModal.type === 'RELEASE' ? 'Net Payout to Counsel (90%):' : 'Refund to Client (100%):'}
                </span>
                <span className={`font-bold text-sm ${
                  escrowModal.type === 'RELEASE' ? 'text-emerald-400' : 'text-rose-400'
                }`}>
                  ₹{formatINR(escrowModal.type === 'RELEASE' ? escrowModal.escrow.netBeneficiary : escrowModal.escrow.grossAmount)}
                </span>
              </div>
            </div>

            <form onSubmit={handleExecuteEscrowAction} className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono text-stone-400 uppercase mb-1">
                  Reason / Administrative Note:
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder={
                    escrowModal.type === 'RELEASE'
                      ? 'e.g. Consultation confirmed successfully completed by both parties...'
                      : 'e.g. Session cancelled / advocate unavailable, 100% refund approved...'
                  }
                  value={escrowReason}
                  onChange={(e) => setEscrowReason(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-xl p-2.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setEscrowModal(null)}
                  className="px-3.5 py-1.5 rounded-xl border border-stone-700 text-stone-400 hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!escrowReason.trim()}
                  className={`px-4 py-1.5 rounded-xl text-white font-bold text-xs flex items-center space-x-1 cursor-pointer ${
                    escrowModal.type === 'RELEASE'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-700 hover:bg-rose-600'
                  }`}
                >
                  {escrowModal.type === 'RELEASE' ? (
                    <>
                      <Send className="w-3 h-3" />
                      <span>Confirm Release to Lawyer</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-3 h-3" />
                      <span>Confirm Rollback to Client</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
