import { ArrowLeft, Eye, Printer, ShieldCheck, Target, TrendingUp } from 'lucide-react';
import { SharedTeamSnapshotRecord } from '../services/workspaceSync';
import { formatThaiMonthLabel } from './MonthlyDashboardSection';

interface ReadOnlySnapshotViewProps {
  snapshot: SharedTeamSnapshotRecord;
  onExitReadOnly: () => void;
}

export default function ReadOnlySnapshotView({
  snapshot,
  onExitReadOnly,
}: ReadOnlySnapshotViewProps) {
  const goalPct =
    snapshot.monthlyGoalBaht > 0
      ? Math.min(100, Math.round((snapshot.totalPaidAmt / snapshot.monthlyGoalBaht) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFB] text-slate-900">
      {/* Top Read-Only Banner */}
      <div className="bg-[#06444E] text-white border-b border-teal-900/40 no-print">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-100 border border-emerald-400/30 font-semibold">
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              โหมดอ่านอย่างเดียว (Read-Only Snapshot)
            </span>
            <span className="text-teal-100">
              แชร์โดย {snapshot.ownerName} · ปิดบังข้อมูลผู้ป่วยทั้งหมด (Zero PII)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>พิมพ์ PDF</span>
            </button>
            <button
              type="button"
              onClick={onExitReadOnly}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white text-[#06444E] hover:bg-slate-100 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เปิดระบบจัดการเต็มรูปแบบ</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Executive Snapshot Card */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#06444E] mb-1">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>รายงานสรุปผลงาน PP &amp; 13Plus (มุมมองสำหรับทีมและผู้บริหาร)</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900">
                {snapshot.facilityLabel}{' '}
                {snapshot.hcode && (
                  <span className="font-mono text-lg text-[#06444E]">
                    (HCODE {snapshot.hcode})
                  </span>
                )}
              </h1>
            </div>
            <div className="text-xs text-slate-500 sm:text-right">
              <div>
                ช่วงข้อมูล: <strong className="text-slate-900">{snapshot.selectedMonthLabel}</strong>
              </div>
              <div>
                อัปเดตล่าสุด:{' '}
                {new Date(snapshot.createdAtIso).toLocaleString('th-TH', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </div>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFB]">
              <div className="text-xs text-slate-500">ยอดขอเบิกรวม (REP)</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {snapshot.totalClaimAmt.toLocaleString('th-TH')} ฿
              </div>
              <div className="mt-1 text-xs text-slate-500">
                เป้าหมายเดือนละ {snapshot.monthlyGoalBaht.toLocaleString('th-TH')} ฿
              </div>
            </div>

            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40">
              <div className="text-xs text-emerald-900">ยอดอนุมัติจ่ายจริง</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {snapshot.totalPaidAmt.toLocaleString('th-TH')} ฿
              </div>
              <div className="mt-1 text-xs text-emerald-800 inline-flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pay Rate {snapshot.payRatePct.toFixed(1)}%</span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-red-200 bg-red-50/40">
              <div className="text-xs text-red-900">ยอดถูกตัด / Reject</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700">
                {snapshot.totalDeniedAmt.toLocaleString('th-TH')} ฿
              </div>
              <div className="mt-1 text-xs text-red-800">
                Reject Rate {snapshot.rejectRatePct.toFixed(1)}% · ค้างแก้{' '}
                {snapshot.pendingRejectCount} ใบ
              </div>
            </div>

            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40">
              <div className="text-xs text-amber-900">โอกาสเพิ่มยอดเบิก &amp; ติดตามนัด</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-800">
                +
                {(snapshot.recoverableRecallBaht + snapshot.opportunityPotentialBaht).toLocaleString(
                  'th-TH'
                )}{' '}
                ฿
              </div>
              <div className="mt-1 text-xs text-amber-900">
                นัดตกหล่น {snapshot.overdueRecallCount} ราย · Visit เดิม{' '}
                {snapshot.opportunityPotentialBaht.toLocaleString('th-TH')}฿
              </div>
            </div>
          </div>

          {/* Target Achievement Bar */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFB] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                <Target className="w-4 h-4 text-[#06444E]" aria-hidden="true" />
                ความคืบหน้ายอดจ่ายจริงเทียบเป้ารายเดือน
              </span>
              <span className="font-mono font-bold text-[#06444E] tabular-nums">{goalPct}%</span>
            </div>
            <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-[#06444E] rounded-full transition-all"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          {/* Bottom Split: Monthly Breakdown + Top Reject Codes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900">
                สรุปยอดเบิกและยอดจ่ายจริงรายเดือน
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-4">เดือน</th>
                      <th className="py-2 px-4 text-right">จำนวนใบ</th>
                      <th className="py-2 px-4 text-right">ขอเบิก (฿)</th>
                      <th className="py-2 px-4 text-right">จ่ายจริง (฿)</th>
                      <th className="py-2 px-4 text-right">ถูกตัด (฿)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {snapshot.monthlySeries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center text-slate-400">
                          ไม่มีข้อมูลรายเดือนใน Snapshot นี้
                        </td>
                      </tr>
                    ) : (
                      snapshot.monthlySeries.map((m) => (
                        <tr key={m.monthKey}>
                          <td className="py-2 px-4 font-semibold">
                            {formatThaiMonthLabel(m.monthKey)}
                          </td>
                          <td className="py-2 px-4 text-right font-mono tabular-nums">
                            {m.totalCount}
                          </td>
                          <td className="py-2 px-4 text-right font-mono tabular-nums">
                            {m.claimAmt.toLocaleString('th-TH')}
                          </td>
                          <td className="py-2 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                            {m.paidAmt.toLocaleString('th-TH')}
                          </td>
                          <td className="py-2 px-4 text-right font-mono text-red-700 tabular-nums">
                            {m.deniedAmt.toLocaleString('th-TH')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-4 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold text-slate-900">รหัส Error หลักจากไฟล์ REP</div>
              {snapshot.topRejectCodes.length === 0 ? (
                <div className="text-xs text-slate-400">ไม่พบรหัส Error สะสม</div>
              ) : (
                <div className="space-y-2">
                  {snapshot.topRejectCodes.map((err) => (
                    <div key={err.code} className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-slate-800">{err.code}</span>
                      <span className="font-mono text-slate-600 tabular-nums">{err.count} เคส</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
