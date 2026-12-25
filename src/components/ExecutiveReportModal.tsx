import { FileSpreadsheet, Printer, X } from 'lucide-react';
import {
  ClaimAuditRecord,
  PpRecallRecord,
  RepRoundSummaryRecord,
} from '../services/workspaceSync';
import { downloadMultiSheetExcel } from '../utils/exportHelpers';
import { BatchOpportunitySummary } from './OpportunityScannerPanel';

export interface ExecutiveReportData {
  facilityLabel: string;
  hcode: string;
  selectedMonthLabel: string;
  monthlyGoalBaht: number;
  totalClaimAmt: number;
  totalPaidAmt: number;
  totalDeniedAmt: number;
  payRatePct: number;
  rejectRatePct: number;
  pendingRejectCount: number;
  resolvedRejectCount: number;
  overdueRecallCount: number;
  recoverableRecallBaht: number;
  topRejectCodes: Array<{ code: string; count: number }>;
  monthlySeries: Array<{
    monthKey: string;
    monthLabel: string;
    claimAmt: number;
    paidAmt: number;
    deniedAmt: number;
    rejectPct: number;
  }>;
  repRounds: RepRoundSummaryRecord[];
  claims: ClaimAuditRecord[];
  recalls: PpRecallRecord[];
  opportunitySummary?: BatchOpportunitySummary;
}

interface ExecutiveReportModalProps {
  open: boolean;
  onClose: () => void;
  data: ExecutiveReportData;
}

export function exportExecutiveWorkbook(data: ExecutiveReportData) {
  const goalPct =
    data.monthlyGoalBaht > 0
      ? Number(((data.totalPaidAmt / data.monthlyGoalBaht) * 100).toFixed(1))
      : 0;
  const oppBaht = data.opportunitySummary?.totalPotentialBaht ?? 0;

  const summaryRows: Array<Array<string | number | boolean>> = [
    ['รายงานสรุปผลงานเบิกจ่าย PP & 13Plus (ผู้บริหาร)', ''],
    ['หน่วยบริการ / HCODE', `${data.facilityLabel} (${data.hcode || '-'})`],
    ['ช่วงเดือนที่ออกรายงาน', data.selectedMonthLabel],
    ['วันที่ออกรายงาน', new Date().toLocaleDateString('th-TH')],
    ['', ''],
    ['ตัวชี้วัดหลัก (KPI)', 'มูลค่า / สัดส่วน'],
    ['เป้ายอดเบิกรายเดือนที่ตั้งไว้ (บาท)', data.monthlyGoalBaht],
    ['ยอดส่งขอเบิกรวมจาก REP (บาท)', data.totalClaimAmt],
    ['ยอดอนุมัติจ่ายจริงจาก สปสช. (บาท)', data.totalPaidAmt],
    ['ความสำเร็จเทียบเป้าหมาย (%)', `${goalPct}%`],
    ['อัตราจ่ายสำเร็จเทียบยอดขอเบิก (%)', `${data.payRatePct.toFixed(1)}%`],
    ['ยอดถูกตัด / Reject (บาท)', data.totalDeniedAmt],
    ['อัตรา Reject / แก้ไข (%)', `${data.rejectRatePct.toFixed(1)}%`],
    ['งานค้างแก้ Reject ในคิว (ใบ)', data.pendingRejectCount],
    ['คิวนัดติดตาม PP ที่ยังค้าง/เลยกำหนด (ราย)', data.overdueRecallCount],
    ['รายได้ที่ติดตามคืนได้จากคิวนัด PP (บาท)', data.recoverableRecallBaht],
    ['โอกาสเบิก PP เพิ่มใน Visit เดิมที่สแกนพบ (บาท)', oppBaht],
  ];

  const repRows: Array<Array<string | number | boolean>> = [
    [
      'เดือน',
      'เลขที่รอบ REP',
      'ไฟล์ต้นทาง',
      'จำนวนใบ',
      'ผ่านเต็ม',
      'จ่ายบางส่วน',
      'Reject',
      'ขอเบิก (บาท)',
      'จ่ายจริง (บาท)',
      'ถูกตัด (บาท)',
      'Error หลัก',
      'ผู้บันทึก',
    ],
    ...data.repRounds.map((r) => [
      r.monthKey,
      r.repNo,
      r.sourceName,
      r.totalCount,
      r.paidCount,
      r.partialCount,
      r.rejectCount,
      r.totalClaimAmt,
      r.totalPaidAmt,
      r.totalDeniedAmt,
      r.topRejectCodes,
      r.savedByName,
    ]),
  ];

  const claimRows: Array<Array<string | number | boolean>> = [
    [
      'SEQ',
      'CID (Masked)',
      'วันที่รับบริการ',
      'รหัสกิจกรรม PP',
      'ICD-10',
      'สถานะ',
      'Error',
      'Warning',
      'ประมาณการ (บาท)',
      'สรุปสาเหตุ',
      'บันทึกการแก้ไข',
      'ผู้รับผิดชอบ',
    ],
    ...data.claims.map((c) => [
      c.seq,
      c.cidMasked,
      c.dateServ,
      c.activityCode,
      c.diagCode,
      c.status,
      c.errorCount,
      c.warningCount,
      c.estimatedBaht,
      c.summary,
      c.resolutionNote,
      c.resolvedByName || c.createdByName,
    ]),
  ];

  const recallRows: Array<Array<string | number | boolean>> = [
    [
      'ผู้รับบริการ / HN',
      'CID (Masked)',
      'พื้นที่ / ช่องทางติดต่อ',
      'หมวดหมู่',
      'รหัส PP ที่นัด',
      'วันครบกำหนดนัด',
      'สถานะ',
      'ประมาณการรายได้ (บาท)',
      'หมายเหตุ',
    ],
    ...data.recalls.map((rc) => [
      rc.patientLabel,
      rc.cidMasked,
      rc.phoneHint,
      rc.category,
      rc.activityCode,
      rc.dueDate,
      rc.status,
      rc.estimatedBaht,
      rc.note,
    ]),
  ];

  const oppRows: Array<Array<string | number | boolean>> = [
    [
      'SEQ',
      'CID (Masked)',
      'วันที่รับบริการ',
      'เพศ',
      'อายุ (ปี)',
      'กลุ่มอายุ',
      'รหัส PP เดิม',
      'รหัสที่แนะนำเบิกเพิ่ม',
      'รายได้ส่วนเพิ่ม (บาท)',
      'เหตุผล',
    ],
    ...(data.opportunitySummary?.visits
      .filter((v) => v.missedItems.length > 0)
      .map((v) => [
        v.seq,
        v.cidMasked,
        v.dateServ,
        v.sexLabel,
        v.ageYears ?? '-',
        v.ageGroup,
        v.existingCodes.join(', '),
        v.missedItems.map((m) => `${m.code} (${m.name})`).join(' | '),
        v.potentialBaht,
        v.missedItems.map((m) => m.reason).join(' / '),
      ]) ?? []),
  ];

  downloadMultiSheetExcel(`PP-13Plus-Executive-${data.hcode || 'report'}.xlsx`, [
    { sheetName: '1_สรุปผู้บริหาร', rows: summaryRows, colWidths: [42, 28] },
    {
      sheetName: '2_ประวัติ_REP',
      rows: repRows,
      colWidths: [12, 18, 26, 10, 10, 12, 10, 14, 14, 14, 24, 18],
    },
    {
      sheetName: '3_คิวแก้_Reject',
      rows: claimRows,
      colWidths: [20, 18, 14, 14, 10, 14, 8, 8, 14, 34, 30, 18],
    },
    {
      sheetName: '4_ติดตามนัด_PP',
      rows: recallRows,
      colWidths: [24, 18, 22, 12, 14, 14, 14, 16, 30],
    },
    {
      sheetName: '5_โอกาสเบิกเพิ่ม',
      rows: oppRows,
      colWidths: [18, 18, 14, 10, 10, 18, 18, 32, 16, 40],
    },
  ]);
}

export default function ExecutiveReportModal({
  open,
  onClose,
  data,
}: ExecutiveReportModalProps) {
  if (!open) return null;

  const goalPct =
    data.monthlyGoalBaht > 0
      ? Math.min(999, Math.round((data.totalPaidAmt / data.monthlyGoalBaht) * 100))
      : 0;
  const oppBaht = data.opportunitySummary?.totalPotentialBaht ?? 0;

  function handlePrintOnePagePdf() {
    document.body.classList.add('print-executive-only');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('print-executive-only');
      }, 300);
    }, 60);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="รายงานสรุปผู้บริหาร 1 หน้า"
    >
      <div className="executive-print-sheet w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
        {/* Modal Action Bar (hidden when printing) */}
        <div className="px-5 py-3.5 bg-[#06444E] text-white flex flex-wrap items-center justify-between gap-2 no-print">
          <div>
            <div className="text-sm font-bold">
              ตัวอย่างรายงานสรุปผู้บริหาร 1 หน้า (Executive One-Pager)
            </div>
            <div className="text-[11px] text-teal-100">
              จัดรูปแบบพอดีกระดาษ A4 พร้อมพิมพ์ / Save as PDF และส่งออก Excel แยก 5 แผ่นงาน
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportExecutiveWorkbook(data)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ส่งออก Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handlePrintOnePagePdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white text-[#06444E] hover:bg-slate-100 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>พิมพ์ / บันทึก PDF หน้าเดียว</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-teal-100 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="ปิดรายงาน"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Executive Content */}
        <div className="p-6 sm:p-8 space-y-5 text-slate-900">
          {/* Official Header */}
          <div className="border-b-2 border-[#06444E] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold tracking-wider uppercase text-[#06444E]">
                รายงานสรุปผลการเบิกจ่ายส่งเสริมสุขภาพป้องกันโรค (PP · 13Plus สปสช.)
              </div>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                {data.facilityLabel}{' '}
                <span className="font-mono text-base text-[#06444E]">
                  (HCODE: {data.hcode || '11001'})
                </span>
              </h3>
            </div>
            <div className="text-xs text-slate-600 sm:text-right">
              <div>
                ช่วงข้อมูล: <strong className="text-slate-900">{data.selectedMonthLabel}</strong>
              </div>
              <div>พิมพ์เมื่อ: {new Date().toLocaleDateString('th-TH', { dateStyle: 'medium' })}</div>
            </div>
          </div>

          {/* 4 Headline Financial KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 p-3 bg-slate-50/70">
              <div className="text-[11px] text-slate-500">เป้ายอดเบิกประจำเดือน</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                {data.monthlyGoalBaht.toLocaleString('th-TH')} ฿
              </div>
              <div className="text-[11px] text-[#06444E] font-semibold">
                จ่ายจริงคิดเป็น {goalPct}% ของเป้า
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200 p-3 bg-emerald-50/50">
              <div className="text-[11px] text-emerald-900">ยอดอนุมัติจ่ายจริง (REP)</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-700">
                {data.totalPaidAmt.toLocaleString('th-TH')} ฿
              </div>
              <div className="text-[11px] text-emerald-800">
                Pay Rate {data.payRatePct.toFixed(1)}% (จากขอเบิก {data.totalClaimAmt.toLocaleString('th-TH')} ฿)
              </div>
            </div>

            <div className="rounded-lg border border-red-200 p-3 bg-red-50/50">
              <div className="text-[11px] text-red-900">ยอดถูกตัด / Reject</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-red-700">
                {data.totalDeniedAmt.toLocaleString('th-TH')} ฿
              </div>
              <div className="text-[11px] text-red-800">
                Reject Rate {data.rejectRatePct.toFixed(1)}% · ค้างแก้ {data.pendingRejectCount} ใบ
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 p-3 bg-amber-50/50">
              <div className="text-[11px] text-amber-900">ศักยภาพรายได้รอเก็บเพิ่ม</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-amber-800">
                +{(data.recoverableRecallBaht + oppBaht).toLocaleString('th-TH')} ฿
              </div>
              <div className="text-[11px] text-amber-900">
                นัดตกหล่น {data.recoverableRecallBaht.toLocaleString('th-TH')}฿ · Visit เดิม {oppBaht.toLocaleString('th-TH')}฿
              </div>
            </div>
          </div>

          {/* Middle Two Columns: Monthly Trend Table + Top Reject & Action Items */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7 border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900">
                สรุปแนวโน้มรายเดือนจากไฟล์ REP ({data.monthlySeries.length} เดือน)
              </div>
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-1.5 px-3">เดือน</th>
                    <th className="py-1.5 px-3 text-right">ขอเบิก (฿)</th>
                    <th className="py-1.5 px-3 text-right">จ่ายจริง (฿)</th>
                    <th className="py-1.5 px-3 text-right">ถูกตัด (฿)</th>
                    <th className="py-1.5 px-3 text-right">Reject</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.monthlySeries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 px-3 text-center text-slate-400">
                        ยังไม่มีรอบ REP ที่บันทึกไว้
                      </td>
                    </tr>
                  ) : (
                    data.monthlySeries.slice(-6).map((m) => (
                      <tr key={m.monthKey}>
                        <td className="py-1.5 px-3 font-semibold">{m.monthLabel}</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                          {m.claimAmt.toLocaleString('th-TH')}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                          {m.paidAmt.toLocaleString('th-TH')}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-red-700">
                          {m.deniedAmt.toLocaleString('th-TH')}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                          {m.rejectPct.toFixed(1)}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="sm:col-span-5 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-900">
                สาเหตุ Reject หลัก & สถานะคิวงานทีม
              </div>
              {data.topRejectCodes.length === 0 ? (
                <div className="text-[11px] text-slate-500">ไม่มีรหัส Error สะสมในรอบที่เลือก</div>
              ) : (
                <div className="space-y-1.5">
                  {data.topRejectCodes.slice(0, 5).map((e) => (
                    <div key={e.code} className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-slate-800">{e.code}</span>
                      <span className="font-mono text-slate-600 tabular-nums">{e.count} เคส</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-2 border-t border-slate-100 text-[11px] space-y-1 text-slate-700">
                <div>
                  • เคสค้างแก้ไข Reject:{' '}
                  <strong className="text-amber-800">{data.pendingRejectCount} ราย</strong> (แก้แล้ว{' '}
                  {data.resolvedRejectCount} ราย)
                </div>
                <div>
                  • คิวติดตามนัดกลุ่มเสี่ยง PP ค้าง/เลยกำหนด:{' '}
                  <strong className="text-[#06444E]">{data.overdueRecallCount} ราย</strong>
                </div>
                <div>
                  • โอกาสเพิ่มยอดเบิกใน Batch ล่าสุด:{' '}
                  <strong className="text-emerald-700">
                    +{oppBaht.toLocaleString('th-TH')} บาท
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Signature Footer */}
          <div className="pt-5 mt-2 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-slate-600">
            <div className="text-center space-y-6">
              <div>ผู้จัดทำรายงาน / ผู้รับผิดชอบงาน 13Plus</div>
              <div className="border-b border-dotted border-slate-400 w-48 mx-auto pt-4" />
              <div className="text-[11px]">(.......................................................)</div>
            </div>
            <div className="text-center space-y-6">
              <div>ผู้รับทราบ / ผู้อำนวยการหน่วยบริการ</div>
              <div className="border-b border-dotted border-slate-400 w-48 mx-auto pt-4" />
              <div className="text-[11px]">(.......................................................)</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
