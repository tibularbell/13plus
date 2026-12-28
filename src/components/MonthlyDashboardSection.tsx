import { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Coins,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Share2,
  Target,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ClaimAuditRecord,
  PpRecallRecord,
  RepRoundSummaryRecord,
  SharedTeamSnapshotRecord,
  createSharedSnapshotCloud,
  encodeOfflineSnapshotParam,
} from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';
import ExecutiveReportModal, {
  ExecutiveReportData,
  exportExecutiveWorkbook,
} from './ExecutiveReportModal';
import HcodeComparisonPanel from './HcodeComparisonPanel';
import { BatchOpportunitySummary } from './OpportunityScannerPanel';

export const DEMO_REP_ROUNDS: Omit<
  RepRoundSummaryRecord,
  'id' | 'savedByUid' | 'savedByName' | 'updatedAtIso'
>[] = [
  {
    repNo: 'REP-6909-001',
    monthKey: '2026-09',
    sourceName: 'nhso_rep_256909_batch1.csv',
    totalCount: 142,
    paidCount: 118,
    partialCount: 8,
    rejectCount: 16,
    totalClaimAmt: 38400,
    totalPaidAmt: 31850,
    totalDeniedAmt: 6550,
    topRejectCodes: 'E-101 (6), C-301 (5), C-402 (5)',
  },
  {
    repNo: 'REP-6910-001',
    monthKey: '2026-10',
    sourceName: 'nhso_rep_256910_batch1.csv',
    totalCount: 168,
    paidCount: 148,
    partialCount: 7,
    rejectCount: 13,
    totalClaimAmt: 45920,
    totalPaidAmt: 40740,
    totalDeniedAmt: 5180,
    topRejectCodes: 'C-410 (5), C-204 (4), C-501 (4)',
  },
  {
    repNo: 'REP-6911-001',
    monthKey: '2026-11',
    sourceName: 'nhso_rep_256911_batch1.csv',
    totalCount: 184,
    paidCount: 169,
    partialCount: 6,
    rejectCount: 9,
    totalClaimAmt: 51200,
    totalPaidAmt: 47690,
    totalDeniedAmt: 3510,
    topRejectCodes: 'C-410 (3), C-601 (3), C-501 (3)',
  },
];

interface MonthlyDashboardSectionProps {
  claims: ClaimAuditRecord[];
  repRounds: RepRoundSummaryRecord[];
  recalls?: PpRecallRecord[];
  isCloudSynced: boolean;
  syncScopeLabel: string;
  facilityLabel?: string;
  hcode?: string;
  user?: User | null;
  monthlyGoalBaht: number;
  onChangeMonthlyGoalBaht: (next: number) => void;
  recoverableRecallBaht?: number;
  overdueRecallCount?: number;
  opportunitySummary?: BatchOpportunitySummary;
  onDeleteRepRound: (id: string) => Promise<void> | void;
  onLoadDemoRepHistory: () => Promise<void> | void;
  onGoToRepImporter: () => void;
  onGoToQueue: () => void;
  onGoToRecall?: () => void;
  onGoToOpportunityScanner?: () => void;
}

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export function formatThaiMonthLabel(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return monthKey || 'ไม่ระบุเดือน';
  const ceYear = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const beYear = ceYear < 2400 ? ceYear + 543 : ceYear;
  const monthName = THAI_SHORT_MONTHS[monthIdx] || m[2];
  return `${monthName} ${beYear}`;
}

export default function MonthlyDashboardSection({
  claims,
  repRounds,
  recalls = [],
  isCloudSynced,
  syncScopeLabel,
  facilityLabel = 'หน่วยบริการปฐมภูมิ / รพ.',
  hcode = '11001',
  user = null,
  monthlyGoalBaht,
  onChangeMonthlyGoalBaht,
  recoverableRecallBaht = 0,
  overdueRecallCount = 0,
  opportunitySummary,
  onDeleteRepRound,
  onLoadDemoRepHistory,
  onGoToRepImporter,
  onGoToQueue,
  onGoToRecall,
  onGoToOpportunityScanner,
}: MonthlyDashboardSectionProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [busyDemo, setBusyDemo] = useState(false);
  const [execModalOpen, setExecModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    for (const r of repRounds) {
      if (/^\d{4}-\d{2}$/.test(r.monthKey)) keys.add(r.monthKey);
    }
    for (const c of claims) {
      if (/^\d{4}-\d{2}/.test(c.dateServ)) keys.add(c.dateServ.slice(0, 7));
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [repRounds, claims]);

  const filteredRounds = useMemo(() => {
    if (selectedMonth === 'all') return repRounds;
    return repRounds.filter((r) => r.monthKey === selectedMonth);
  }, [repRounds, selectedMonth]);

  const filteredClaims = useMemo(() => {
    if (selectedMonth === 'all') return claims;
    return claims.filter((c) => c.dateServ.startsWith(selectedMonth));
  }, [claims, selectedMonth]);

  const kpis = useMemo(() => {
    const totalClaimAmt = filteredRounds.reduce((s, r) => s + r.totalClaimAmt, 0);
    const totalPaidAmt = filteredRounds.reduce((s, r) => s + r.totalPaidAmt, 0);
    const totalDeniedAmt = filteredRounds.reduce((s, r) => s + r.totalDeniedAmt, 0);
    const totalItems = filteredRounds.reduce((s, r) => s + r.totalCount, 0);
    const rejectItems = filteredRounds.reduce((s, r) => s + r.rejectCount + r.partialCount, 0);
    const payRate = totalClaimAmt > 0 ? (totalPaidAmt / totalClaimAmt) * 100 : 0;
    const rejectRate = totalItems > 0 ? (rejectItems / totalItems) * 100 : 0;

    const pendingClaims = filteredClaims.filter((c) => c.status === 'pending_fix').length;
    const resolvedClaims = filteredClaims.filter(
      (c) => c.status === 'resolved' || c.status === 'ready_to_send'
    ).length;

    return {
      totalClaimAmt,
      totalPaidAmt,
      totalDeniedAmt,
      totalItems,
      rejectItems,
      payRate,
      rejectRate,
      pendingClaims,
      resolvedClaims,
      queueTotal: filteredClaims.length,
    };
  }, [filteredRounds, filteredClaims]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      {
        monthKey: string;
        roundCount: number;
        totalCount: number;
        rejectOrPartialCount: number;
        claimAmt: number;
        paidAmt: number;
        deniedAmt: number;
      }
    >();

    for (const r of repRounds) {
      const key = /^\d{4}-\d{2}$/.test(r.monthKey) ? r.monthKey : 'unknown';
      const cur = map.get(key) ?? {
        monthKey: key,
        roundCount: 0,
        totalCount: 0,
        rejectOrPartialCount: 0,
        claimAmt: 0,
        paidAmt: 0,
        deniedAmt: 0,
      };
      cur.roundCount += 1;
      cur.totalCount += r.totalCount;
      cur.rejectOrPartialCount += r.rejectCount + r.partialCount;
      cur.claimAmt += r.totalClaimAmt;
      cur.paidAmt += r.totalPaidAmt;
      cur.deniedAmt += r.totalDeniedAmt;
      map.set(key, cur);
    }

    const sorted = Array.from(map.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
    const maxClaimAmt = Math.max(1, monthlyGoalBaht, ...sorted.map((m) => m.claimAmt));

    return sorted.map((m, idx) => {
      const rejectPct = m.totalCount > 0 ? (m.rejectOrPartialCount / m.totalCount) * 100 : 0;
      const payPct = m.claimAmt > 0 ? (m.paidAmt / m.claimAmt) * 100 : 0;
      const goalAchievePct = monthlyGoalBaht > 0 ? (m.paidAmt / monthlyGoalBaht) * 100 : 0;
      const prev = idx > 0 ? sorted[idx - 1] : null;
      const prevRejectPct =
        prev && prev.totalCount > 0 ? (prev.rejectOrPartialCount / prev.totalCount) * 100 : null;
      const rejectDeltaPct = prevRejectPct !== null ? rejectPct - prevRejectPct : null;
      return {
        ...m,
        rejectPct,
        payPct,
        goalAchievePct,
        rejectDeltaPct,
        widthScalePct: Math.max(12, Math.round((m.claimAmt / maxClaimAmt) * 100)),
      };
    });
  }, [repRounds, monthlyGoalBaht]);

  const planVsActual = useMemo(() => {
    const activeMonths =
      selectedMonth === 'all' ? Math.max(1, monthlySeries.length) : 1;
    const totalTargetBaht = monthlyGoalBaht * activeMonths;
    const paidVsTargetPct =
      totalTargetBaht > 0 ? (kpis.totalPaidAmt / totalTargetBaht) * 100 : 0;
    const claimVsTargetPct =
      totalTargetBaht > 0 ? (kpis.totalClaimAmt / totalTargetBaht) * 100 : 0;
    const remainingGapBaht = Math.max(0, totalTargetBaht - kpis.totalPaidAmt);
    return {
      activeMonths,
      totalTargetBaht,
      paidVsTargetPct,
      claimVsTargetPct,
      remainingGapBaht,
    };
  }, [selectedMonth, monthlySeries.length, monthlyGoalBaht, kpis.totalPaidAmt, kpis.totalClaimAmt]);

  const aggregatedErrorCodes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of filteredRounds) {
      const tokens = r.topRejectCodes.split(',');
      for (const t of tokens) {
        const match = /([EC]-\d{3})/i.exec(t);
        if (!match) continue;
        const code = match[1].toUpperCase();
        const numMatch = /\((\d+)\)/.exec(t);
        const qty = numMatch ? Number(numMatch[1]) : 1;
        counts.set(code, (counts.get(code) ?? 0) + qty);
      }
    }
    return Array.from(counts.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filteredRounds]);

  const clinicAnalytics = useMemo(() => {
    const labelMap: Record<string, string> = {
      anc: 'ANC / แม่และเด็ก',
      child: 'เด็ก / วัคซีน / พัฒนาการ',
      cancer: 'คัดกรองมะเร็ง (HPV/FIT/เต้านม)',
      ncd: 'NCD / ผู้สูงอายุ / ADL',
      fp: 'คุมกำเนิด / TB / คัดกรองเฉพาะ',
      other: 'กิจกรรม PP อื่นๆ',
    };

    const resolveGroup = (activityCode: string): string => {
      const code = activityCode.trim();
      if (/^3001[1-6]|^1400|^Z34/i.test(code)) return 'anc';
      if (/^3000|^3001[7-9]|^EPI|^Z001/i.test(code)) return 'child';
      if (/^3002|^3003|^HPV|^FIT|^Z12/i.test(code)) return 'cancer';
      if (/^3005|^3004|^DM|^HT|^ADL/i.test(code)) return 'ncd';
      if (/^3007|^3006|^TB|^FP/i.test(code)) return 'fp';
      return 'other';
    };

    const map = new Map<
      string,
      {
        key: string;
        label: string;
        totalClaims: number;
        resolvedClaims: number;
        pendingClaims: number;
        estimatedBaht: number;
        recallTotal: number;
        recallOverdue: number;
      }
    >();

    for (const c of filteredClaims) {
      const key = resolveGroup(c.activityCode);
      const cur = map.get(key) ?? {
        key,
        label: labelMap[key] || labelMap.other,
        totalClaims: 0,
        resolvedClaims: 0,
        pendingClaims: 0,
        estimatedBaht: 0,
        recallTotal: 0,
        recallOverdue: 0,
      };
      cur.totalClaims += 1;
      if (c.status === 'resolved' || c.status === 'ready_to_send') cur.resolvedClaims += 1;
      if (c.status === 'pending_fix') cur.pendingClaims += 1;
      cur.estimatedBaht += Number.isFinite(c.estimatedBaht) ? c.estimatedBaht : 0;
      map.set(key, cur);
    }

    for (const r of recalls) {
      const key = r.category === 'tb' ? 'fp' : r.category;
      const cur = map.get(key) ?? {
        key,
        label: labelMap[key] || labelMap.other,
        totalClaims: 0,
        resolvedClaims: 0,
        pendingClaims: 0,
        estimatedBaht: 0,
        recallTotal: 0,
        recallOverdue: 0,
      };
      cur.recallTotal += 1;
      if (r.status === 'overdue') cur.recallOverdue += 1;
      map.set(key, cur);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.totalClaims + b.recallTotal - (a.totalClaims + a.recallTotal)
    );
  }, [filteredClaims, recalls]);

  const staffAnalytics = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        total: number;
        pending: number;
        resolved: number;
        estimatedBaht: number;
      }
    >();

    for (const c of filteredClaims) {
      const name = (c.resolvedByName || c.createdByName || 'ไม่ระบุชื่อ').trim();
      const cur = map.get(name) ?? {
        name,
        total: 0,
        pending: 0,
        resolved: 0,
        estimatedBaht: 0,
      };
      cur.total += 1;
      if (c.status === 'pending_fix') cur.pending += 1;
      if (c.status === 'resolved' || c.status === 'ready_to_send') cur.resolved += 1;
      cur.estimatedBaht += Number.isFinite(c.estimatedBaht) ? c.estimatedBaht : 0;
      map.set(name, cur);
    }

    return Array.from(map.values()).sort((a, b) => b.resolved - a.resolved || b.total - a.total);
  }, [filteredClaims]);

  function handleExportDashboardCsv() {
    const headers = [
      'เดือน (ค.ศ.)',
      'เดือน (พ.ศ.)',
      'เลขที่รอบ REP',
      'ไฟล์ต้นทาง',
      'จำนวนรายการทั้งหมด',
      'จ่ายครบ',
      'จ่ายบางส่วน',
      'ถูก Reject',
      'ยอดขอเบิก (บาท)',
      'ยอดจ่ายจริง (บาท)',
      'ยอดถูกตัด (บาท)',
      'อัตราจ่าย (%)',
      'รหัส Error หลัก',
      'ผู้บันทึก',
    ];
    const rows = filteredRounds.map((r) => [
      r.monthKey,
      formatThaiMonthLabel(r.monthKey),
      r.repNo,
      r.sourceName,
      r.totalCount,
      r.paidCount,
      r.partialCount,
      r.rejectCount,
      r.totalClaimAmt,
      r.totalPaidAmt,
      r.totalDeniedAmt,
      r.totalClaimAmt > 0 ? ((r.totalPaidAmt / r.totalClaimAmt) * 100).toFixed(1) : '0.0',
      r.topRejectCodes,
      r.savedByName,
    ]);
    downloadCsv(`13plus-monthly-rep-dashboard-${selectedMonth}.csv`, headers, rows);
  }

  const executiveData: ExecutiveReportData = useMemo(
    () => ({
      facilityLabel,
      hcode,
      selectedMonthLabel:
        selectedMonth === 'all' ? 'ทุกเดือนที่มีข้อมูล' : formatThaiMonthLabel(selectedMonth),
      monthlyGoalBaht,
      totalClaimAmt: kpis.totalClaimAmt,
      totalPaidAmt: kpis.totalPaidAmt,
      totalDeniedAmt: kpis.totalDeniedAmt,
      payRatePct: kpis.payRate,
      rejectRatePct: kpis.rejectRate,
      pendingRejectCount: kpis.pendingClaims,
      resolvedRejectCount: kpis.resolvedClaims,
      overdueRecallCount,
      recoverableRecallBaht,
      topRejectCodes: aggregatedErrorCodes,
      monthlySeries: monthlySeries.map((m) => ({
        monthKey: m.monthKey,
        monthLabel: formatThaiMonthLabel(m.monthKey),
        claimAmt: m.claimAmt,
        paidAmt: m.paidAmt,
        deniedAmt: m.deniedAmt,
        rejectPct: m.rejectPct,
      })),
      repRounds: filteredRounds,
      claims: filteredClaims,
      recalls,
      opportunitySummary,
    }),
    [
      facilityLabel,
      hcode,
      selectedMonth,
      monthlyGoalBaht,
      kpis,
      overdueRecallCount,
      recoverableRecallBaht,
      aggregatedErrorCodes,
      monthlySeries,
      filteredRounds,
      filteredClaims,
      recalls,
      opportunitySummary,
    ]
  );

  async function handleGenerateShareLink() {
    setShareBusy(true);
    setShareCopied(false);
    try {
      const baseSnapshot: Omit<
        SharedTeamSnapshotRecord,
        'id' | 'ownerUid' | 'ownerName' | 'createdAtIso'
      > = {
        facilityLabel,
        hcode,
        selectedMonthLabel: executiveData.selectedMonthLabel,
        monthlyGoalBaht,
        totalClaimAmt: kpis.totalClaimAmt,
        totalPaidAmt: kpis.totalPaidAmt,
        totalDeniedAmt: kpis.totalDeniedAmt,
        payRatePct: Number(kpis.payRate.toFixed(1)),
        rejectRatePct: Number(kpis.rejectRate.toFixed(1)),
        pendingRejectCount: kpis.pendingClaims,
        overdueRecallCount,
        recoverableRecallBaht,
        opportunityPotentialBaht: opportunitySummary?.totalPotentialBaht ?? 0,
        monthlySeries: monthlySeries.map((m) => ({
          monthKey: m.monthKey,
          claimAmt: m.claimAmt,
          paidAmt: m.paidAmt,
          deniedAmt: m.deniedAmt,
          totalCount: m.totalCount,
          rejectOrPartialCount: m.rejectOrPartialCount,
        })),
        topRejectCodes: aggregatedErrorCodes,
      };

      const origin = `${window.location.origin}${window.location.pathname}`;
      let generatedUrl = '';
      if (user && user.emailVerified) {
        try {
          const shareId = await createSharedSnapshotCloud(user, baseSnapshot);
          generatedUrl = `${origin}?snapshotId=${encodeURIComponent(shareId)}`;
        } catch {
          // Fallback cleanly to self-contained URL snapshot if offline or unverified
        }
      }
      if (!generatedUrl) {
        const offlineRec: SharedTeamSnapshotRecord = {
          ...baseSnapshot,
          id: 'offline-link',
          ownerUid: user?.uid || '',
          ownerName: user?.displayName || 'เจ้าหน้าที่หน่วยบริการ',
          createdAtIso: new Date().toISOString(),
        };
        const encoded = encodeOfflineSnapshotParam(offlineRec);
        generatedUrl = `${origin}?snapshot=${encodeURIComponent(encoded)}`;
      }
      setShareUrl(generatedUrl);
      try {
        await navigator.clipboard.writeText(generatedUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2400);
      } catch {
        // ignore clipboard unavailability
      }
    } finally {
      setShareBusy(false);
    }
  }

  async function handleDemoClick() {
    setBusyDemo(true);
    try {
      await onLoadDemoRepHistory();
    } finally {
      setBusyDemo(false);
    }
  }

  return (
    <section id="dashboard" className="py-12 lg:py-16 border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header & Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              00. แดชบอร์ดสรุปผลงานรายเดือน (Monthly Claim &amp; REP Analytics)
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              สรุปยอดขอเบิก ยอดอนุมัติจ่ายจริง และอัตรา Reject รายเดือน
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              ติดตามแนวโน้มรายรับ PP ของหน่วยบริการจากประวัติรอบ REP ที่บันทึกไว้ ({syncScopeLabel}) พร้อมเทียบเดือนก่อนหน้าเพื่อลดอัตรา Reject ต่อเนื่อง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="กรองตามเดือน"
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-[#06444E]"
            >
              <option value="all">ทุกเดือนที่มีข้อมูล ({repRounds.length} รอบ)</option>
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatThaiMonthLabel(mk)} ({mk})
                </option>
              ))}
            </select>

            {repRounds.length === 0 && (
              <button
                type="button"
                disabled={busyDemo}
                onClick={() => void handleDemoClick()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#06444E]/30 bg-[#06444E]/5 hover:bg-[#06444E]/10 text-[#06444E] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>โหลดข้อมูลตัวอย่าง 3 เดือน</span>
              </button>
            )}

            <button
              type="button"
              disabled={filteredRounds.length === 0}
              onClick={handleExportDashboardCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => exportExecutiveWorkbook(executiveData)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Excel แยกแผ่นงาน (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => setExecModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>รายงาน PDF หน้าเดียว</span>
            </button>

            <button
              type="button"
              disabled={shareBusy}
              onClick={() => void handleGenerateShareLink()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{shareBusy ? 'กำลังสร้างลิงก์...' : 'ลิงก์แชร์อ่านอย่างเดียว'}</span>
            </button>
          </div>
        </div>

        {shareUrl && (
          <div className="mb-6 rounded-xl border border-[#06444E]/25 bg-[#06444E]/5 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 no-print">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#06444E]">
                ลิงก์สรุปผลงานสำหรับแชร์ทีม / ผู้บริหาร (โหมดอ่านอย่างเดียว · ไม่แสดงข้อมูลส่วนบุคคลผู้ป่วย)
              </div>
              <div className="text-[11px] font-mono text-slate-600 truncate mt-0.5">
                {shareUrl}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareUrl);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] text-white cursor-pointer"
              >
                {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{shareCopied ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์'}</span>
              </button>
            </div>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="p-5 rounded-xl border border-slate-200 bg-[#F8FAFB]">
            <div className="text-xs font-medium text-slate-500">ยอดขอเบิกรวม (REP)</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {kpis.totalClaimAmt.toLocaleString('th-TH')} ฿
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              {kpis.totalItems.toLocaleString('th-TH')} รายการ · {filteredRounds.length} รอบไฟล์ REP
            </div>
          </div>

          <div className="p-5 rounded-xl border border-emerald-200 bg-emerald-50/40">
            <div className="text-xs font-medium text-emerald-800">ยอดอนุมัติจ่ายจริง</div>
            <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
              {kpis.totalPaidAmt.toLocaleString('th-TH')} ฿
            </div>
            <div className="text-xs text-emerald-800 mt-1 tabular-nums inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>อัตราอนุมัติจ่าย {kpis.payRate.toFixed(1)}%</span>
            </div>
          </div>

          <div className="p-5 rounded-xl border border-red-200 bg-red-50/40">
            <div className="text-xs font-medium text-red-800">ยอดถูกตัด / Reject</div>
            <div className="text-2xl font-bold text-red-700 tabular-nums mt-1">
              {kpis.totalDeniedAmt.toLocaleString('th-TH')} ฿
            </div>
            <div className="text-xs text-red-800 mt-1 tabular-nums">
              อัตรา Reject/ถูกตัด {kpis.rejectRate.toFixed(1)}% ({kpis.rejectItems} ใบ)
            </div>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 bg-[#F8FAFB]">
            <div className="text-xs font-medium text-slate-500">สถานะคิวแก้ Reject ทีม</div>
            <div className="text-2xl font-bold text-[#06444E] tabular-nums mt-1">
              ค้างแก้ {kpis.pendingClaims} ใบ
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              แก้ไขพร้อมส่ง/ปิดงานแล้ว {kpis.resolvedClaims} จาก {kpis.queueTotal} ใบ
            </div>
          </div>
        </div>

        {/* Plan vs Actual REP Target Comparison */}
        <div className="mb-8 p-5 sm:p-6 rounded-xl border border-slate-200 bg-[#F8FAFB]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
            <div className="flex items-start gap-2.5">
              <Target className="w-5 h-5 text-[#06444E] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  เทียบเป้ายอดเบิกรายเดือน (Simulator) กับยอดจ่ายจริง (REP)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  คำนวณจากเป้าหมาย {monthlyGoalBaht.toLocaleString('th-TH')} ฿/เดือน × {planVsActual.activeMonths} เดือน = เป้ารวม{' '}
                  <strong className="text-slate-900">{planVsActual.totalTargetBaht.toLocaleString('th-TH')} ฿</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <label htmlFor="dash-goal-input" className="text-xs font-medium text-slate-600">
                ปรับเป้ารายเดือน (฿):
              </label>
              <input
                id="dash-goal-input"
                type="number"
                min={0}
                step={5000}
                value={monthlyGoalBaht}
                onChange={(e) => onChangeMonthlyGoalBaht(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 px-2.5 py-1.5 text-xs font-mono font-bold text-[#06444E] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
              />
              {onGoToRecall && (
                <button
                  type="button"
                  onClick={onGoToRecall}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    ตามกลุ่มเป้าหมาย ({overdueRecallCount} เลยกำหนด · +{recoverableRecallBaht.toLocaleString('th-TH')} ฿)
                  </span>
                </button>
              )}
              {onGoToOpportunityScanner &&
                opportunitySummary &&
                opportunitySummary.totalPotentialBaht > 0 && (
                  <button
                    type="button"
                    onClick={onGoToOpportunityScanner}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                  >
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      สแกนเพิ่มยอด Visit เดิม (+
                      {opportunitySummary.totalPotentialBaht.toLocaleString('th-TH')} ฿)
                    </span>
                  </button>
                )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3 text-xs">
            <div className="p-3.5 rounded-lg bg-white border border-slate-200">
              <div className="text-slate-500">ความคืบหน้ายอดจ่ายจริง vs เป้า</div>
              <div className="text-lg font-bold text-[#06444E] font-mono tabular-nums mt-0.5">
                {planVsActual.paidVsTargetPct.toFixed(1)}% ({kpis.totalPaidAmt.toLocaleString('th-TH')} / {planVsActual.totalTargetBaht.toLocaleString('th-TH')} ฿)
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-white border border-slate-200">
              <div className="text-slate-500">ยอดส่งเบิกรวม vs เป้า</div>
              <div className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {planVsActual.claimVsTargetPct.toFixed(1)}% ({kpis.totalClaimAmt.toLocaleString('th-TH')} ฿)
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-white border border-slate-200">
              <div className="text-slate-500">ส่วนต่างที่ยังขาดจากเป้าหมาย</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  planVsActual.remainingGapBaht === 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {planVsActual.remainingGapBaht === 0
                  ? 'บรรลุเป้าหมายแล้ว'
                  : `ขาดอีก ${planVsActual.remainingGapBaht.toLocaleString('th-TH')} ฿`}
              </div>
            </div>
          </div>

          <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                planVsActual.paidVsTargetPct >= 100 ? 'bg-emerald-600' : 'bg-[#06444E]'
              }`}
              style={{ width: `${Math.min(100, Math.round(planVsActual.paidVsTargetPct))}%` }}
            />
          </div>
        </div>

        {/* Clinic PP Group & Staff Performance Analytics */}
        {(clinicAnalytics.length > 0 || staffAnalytics.length > 0) && (
          <div className="mb-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#06444E]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-slate-900">
                    แยกผลงานตามคลินิก / กลุ่มบริการ PP
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500">
                  รวมคิวตรวจแก้ &amp; นัดติดตามกลุ่มเป้าหมาย
                </span>
              </div>

              <div className="space-y-3">
                {clinicAnalytics.map((grp) => {
                  const pct =
                    grp.totalClaims > 0
                      ? Math.round((grp.resolvedClaims / grp.totalClaims) * 100)
                      : 0;
                  return (
                    <div key={grp.key} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">{grp.label}</span>
                        <div className="flex flex-wrap items-center gap-2.5 tabular-nums text-slate-600">
                          {grp.totalClaims > 0 && (
                            <span>
                              คิว {grp.totalClaims} ใบ (ปิด/พร้อมส่ง {grp.resolvedClaims} ·{' '}
                              <strong className="text-[#06444E]">{pct}%</strong>)
                            </span>
                          )}
                          {grp.estimatedBaht > 0 && (
                            <span className="font-mono font-semibold text-emerald-700">
                              ~{grp.estimatedBaht.toLocaleString('th-TH')} ฿
                            </span>
                          )}
                          {grp.recallTotal > 0 && (
                            <span
                              className={
                                grp.recallOverdue > 0
                                  ? 'text-amber-700 font-medium'
                                  : 'text-slate-500'
                              }
                            >
                              นัด {grp.recallTotal}
                              {grp.recallOverdue > 0 ? ` (เลยกำหนด ${grp.recallOverdue})` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#06444E] transition-all"
                          style={{
                            width: `${
                              grp.totalClaims > 0
                                ? Math.max(6, pct)
                                : grp.recallOverdue > 0
                                  ? 25
                                  : 60
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#06444E]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-slate-900">
                    ผลงานทีมเจ้าหน้าที่ (ตามผู้บันทึก/ปิดเคส)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {staffAnalytics.length} คน
                </span>
              </div>

              {staffAnalytics.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  ยังไม่มีรายการในคิวงาน Reject สำหรับสรุปรายเจ้าหน้าที่
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {staffAnalytics.slice(0, 6).map((st) => {
                    const rate = st.total > 0 ? Math.round((st.resolved / st.total) * 100) : 0;
                    return (
                      <div key={st.name} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {st.name}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            ค้างแก้ {st.pending} · ปิด/พร้อมส่ง {st.resolved} จาก {st.total} ใบ
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-mono font-bold text-[#06444E] tabular-nums">
                            {rate}%
                          </div>
                          <div className="text-[11px] font-mono text-emerald-700 tabular-nums">
                            {st.estimatedBaht.toLocaleString('th-TH')} ฿
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        <HcodeComparisonPanel
          claims={filteredClaims}
          currentHcode={hcode || ''}
          facilityLabel={facilityLabel || 'หน่วยบริการ'}
        />

        {repRounds.length === 0 ? (
          <div className="border border-slate-200 rounded-xl bg-[#F8FAFB] p-8 sm:p-10 text-center space-y-3">
            <BarChart3 className="w-9 h-9 text-slate-300 mx-auto" aria-hidden="true" />
            <div className="text-base font-bold text-slate-800">
              ยังไม่มีประวัติรอบไฟล์ REP ที่บันทึกไว้สำหรับกราฟรายเดือน
            </div>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              นำเข้าไฟล์ REP ในแท็บ &ldquo;นำเข้า REP เทียบยอดจ่าย&rdquo; แล้วกด &ldquo;บันทึกรอบ REP ลงประวัติรายเดือน&rdquo; หรือทดลองโหลดประวัติ 3 เดือนตัวอย่างเพื่อดูแนวโน้มรายรับทันที
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 no-print">
              <button
                type="button"
                disabled={busyDemo}
                onClick={() => void handleDemoClick()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>โหลดประวัติตัวอย่าง 3 เดือน (ก.ย.–พ.ย. 69)</span>
              </button>
              <button
                type="button"
                onClick={onGoToRepImporter}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ไปนำเข้าไฟล์ REP จริง</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Month-over-Month Bar Comparison */}
            <div className="lg:col-span-7 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    เปรียบเทียบยอดจ่ายจริง vs ยอดถูกตัด รายเดือน
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    แถบสีเขียว = ยอดอนุมัติจ่ายจริง · แถบสีแดง = ยอดถูกตัด/Reject (ความยาวเทียบยอดขอเบิกรวม)
                  </p>
                </div>
                <span className="text-[11px] font-medium text-slate-500 shrink-0">
                  {isCloudSynced ? 'ซิงก์ Cloud แล้ว' : 'เก็บในเครื่อง'}
                </span>
              </div>

              <div className="space-y-4">
                {monthlySeries.slice(-6).map((m) => {
                  const paidPctOfBar = m.claimAmt > 0 ? (m.paidAmt / m.claimAmt) * 100 : 0;
                  const deniedPctOfBar = Math.max(0, 100 - paidPctOfBar);
                  const deltaDown = m.rejectDeltaPct !== null && m.rejectDeltaPct <= 0;

                  return (
                    <div key={m.monthKey} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 w-20">
                            {formatThaiMonthLabel(m.monthKey)}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {m.totalCount} ใบ · เบิก {m.claimAmt.toLocaleString('th-TH')} ฿
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 tabular-nums">
                          <span className="font-semibold text-emerald-700">
                            จ่าย {m.paidAmt.toLocaleString('th-TH')} ฿ ({m.payPct.toFixed(1)}%)
                          </span>
                          {monthlyGoalBaht > 0 && (
                            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#06444E]/10 text-[#06444E]">
                              เป้า {m.goalAchievePct.toFixed(0)}%
                            </span>
                          )}
                          <span className="font-medium text-red-700">
                            Reject {m.rejectPct.toFixed(1)}%
                          </span>
                          {m.rejectDeltaPct !== null && (
                            <span
                              className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                                deltaDown ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {deltaDown ? (
                                <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                              )}
                              {Math.abs(m.rejectDeltaPct).toFixed(1)}%
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full flex rounded-full overflow-hidden transition-all"
                          style={{ width: `${m.widthScalePct}%` }}
                        >
                          <div
                            className="h-full bg-emerald-600"
                            style={{ width: `${paidPctOfBar}%` }}
                            title={`อนุมัติจ่าย ${m.paidAmt.toLocaleString('th-TH')} บาท`}
                          />
                          {deniedPctOfBar > 0 && (
                            <div
                              className="h-full bg-red-500"
                              style={{ width: `${deniedPctOfBar}%` }}
                              title={`ถูกตัด/Reject ${m.deniedAmt.toLocaleString('th-TH')} บาท`}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Top Reject Codes & Quick Actions */}
            <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  รหัส Error ที่พบบ่อยในรอบ REP ที่เลือก
                </h3>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              </div>

              {aggregatedErrorCodes.length === 0 ? (
                <div className="p-4 rounded-lg bg-slate-50 text-xs text-slate-500 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>ไม่พบรหัส Error สะสมในช่วงเดือนที่เลือก</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {aggregatedErrorCodes.map((err) => {
                    const maxErr = aggregatedErrorCodes[0].count || 1;
                    const pct = Math.max(12, Math.round((err.count / maxErr) * 100));
                    return (
                      <div key={err.code} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold text-slate-800">{err.code}</span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            {err.count} ครั้ง
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={onGoToRepImporter}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>นำเข้าไฟล์ REP รอบใหม่</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToQueue}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>เปิดคิวแก้ Reject ({kpis.pendingClaims})</span>
                </button>
              </div>
            </div>

            {/* Bottom Full Width: Saved REP Rounds Table */}
            <div className="lg:col-span-12 border border-slate-200 rounded-xl bg-white overflow-hidden">
              <div className="px-5 py-3.5 bg-[#F8FAFB] border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  ประวัติรอบ REP ที่บันทึกไว้ ({filteredRounds.length} รอบ)
                </h3>
                <span className="text-xs text-slate-500">
                  ใช้สำหรับเทียบผลงานข้ามเดือนและปิดรอบบัญชี PP
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">เดือน</th>
                      <th className="py-2.5 px-4 font-semibold">เลขที่รอบ REP</th>
                      <th className="py-2.5 px-4 font-semibold">ไฟล์ต้นทาง</th>
                      <th className="py-2.5 px-4 font-semibold text-right">จำนวนใบ</th>
                      <th className="py-2.5 px-4 font-semibold text-right">ขอเบิก (฿)</th>
                      <th className="py-2.5 px-4 font-semibold text-right">อนุมัติจ่าย (฿)</th>
                      <th className="py-2.5 px-4 font-semibold text-right">ถูกตัด (฿)</th>
                      <th className="py-2.5 px-4 font-semibold">Error หลัก</th>
                      <th className="py-2.5 px-4 font-semibold">ผู้บันทึก</th>
                      <th className="py-2.5 px-4 font-semibold text-right no-print">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRounds.map((round) => {
                      const rejPct =
                        round.totalCount > 0
                          ? (((round.rejectCount + round.partialCount) / round.totalCount) * 100).toFixed(
                              1
                            )
                          : '0.0';
                      return (
                        <tr key={round.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                            {formatThaiMonthLabel(round.monthKey)}
                          </td>
                          <td className="py-2.5 px-4 font-mono font-semibold text-[#06444E] whitespace-nowrap">
                            {round.repNo}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 max-w-[180px] truncate">
                            {round.sourceName}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                            {round.totalCount} (ตัด/แก้ {round.rejectCount + round.partialCount} · {rejPct}%)
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {round.totalClaimAmt.toLocaleString('th-TH')}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                            {round.totalPaidAmt.toLocaleString('th-TH')}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-red-700 tabular-nums">
                            {round.totalDeniedAmt.toLocaleString('th-TH')}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600 max-w-[200px] truncate">
                            {round.topRejectCodes}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                            {round.savedByName}
                          </td>
                          <td className="py-2.5 px-4 text-right no-print">
                            <button
                              type="button"
                              onClick={() => void onDeleteRepRound(round.id)}
                              className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                              aria-label={`ลบรอบ ${round.repNo}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      <ExecutiveReportModal
        open={execModalOpen}
        onClose={() => setExecModalOpen(false)}
        data={executiveData}
      />
    </section>
  );
}
