import { Building, Download, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ClaimAuditRecord } from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';

interface HcodeComparisonRow {
  hcode: string;
  label: string;
  totalClaims: number;
  pendingClaims: number;
  resolvedClaims: number;
  estimatedBaht: number;
  isDemo?: boolean;
}

const DEMO_CUP_UNITS: HcodeComparisonRow[] = [
  {
    hcode: '11001',
    label: 'รพ.สต.บ้านใหม่ (ตัวอย่าง CUP)',
    totalClaims: 28,
    pendingClaims: 4,
    resolvedClaims: 24,
    estimatedBaht: 12450,
    isDemo: true,
  },
  {
    hcode: '11002',
    label: 'รพ.สต.หนองบัว (ตัวอย่าง CUP)',
    totalClaims: 19,
    pendingClaims: 6,
    resolvedClaims: 13,
    estimatedBaht: 8120,
    isDemo: true,
  },
  {
    hcode: '11003',
    label: 'รพ.สต.ท่าช้าง (ตัวอย่าง CUP)',
    totalClaims: 34,
    pendingClaims: 3,
    resolvedClaims: 31,
    estimatedBaht: 16890,
    isDemo: true,
  },
];

function extractHcodeFromClaim(claim: ClaimAuditRecord, fallbackHcode: string): string {
  try {
    if (claim.payloadPreview) {
      const parsed = JSON.parse(claim.payloadPreview) as Record<string, unknown>;
      const personal = parsed?.personal as Record<string, unknown> | undefined;
      const found = String(personal?.HCODE ?? '').trim();
      if (/^\d{4,9}$/.test(found)) return found;
    }
  } catch {
    // fallback below
  }
  return fallbackHcode || 'ไม่ระบุ';
}

interface HcodeComparisonPanelProps {
  claims: ClaimAuditRecord[];
  currentHcode: string;
  facilityLabel: string;
}

export default function HcodeComparisonPanel({
  claims,
  currentHcode,
  facilityLabel,
}: HcodeComparisonPanelProps) {
  const [showDemoCup, setShowDemoCup] = useState(false);

  const realRows = useMemo<HcodeComparisonRow[]>(() => {
    const map = new Map<string, HcodeComparisonRow>();
    for (const c of claims) {
      const code = extractHcodeFromClaim(c, currentHcode);
      const existing = map.get(code) ?? {
        hcode: code,
        label: code === currentHcode ? `${facilityLabel} (หน่วยปัจจุบัน)` : `หน่วยบริการ ${code}`,
        totalClaims: 0,
        pendingClaims: 0,
        resolvedClaims: 0,
        estimatedBaht: 0,
      };
      existing.totalClaims += 1;
      if (c.status === 'pending_fix') existing.pendingClaims += 1;
      if (c.status === 'resolved' || c.status === 'ready_to_send') existing.resolvedClaims += 1;
      existing.estimatedBaht += Number.isFinite(c.estimatedBaht) ? c.estimatedBaht : 0;
      map.set(code, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.totalClaims - a.totalClaims);
  }, [claims, currentHcode, facilityLabel]);

  const rows = useMemo(() => {
    if (showDemoCup || realRows.length === 0) {
      const existingCodes = new Set(realRows.map((r) => r.hcode));
      const extras = showDemoCup
        ? DEMO_CUP_UNITS.filter((d) => !existingCodes.has(d.hcode))
        : [];
      return [...realRows, ...extras];
    }
    return realRows;
  }, [realRows, showDemoCup]);

  const hasMultiFacility = rows.length > 1;

  function handleExportCsv() {
    const headers = [
      'HCODE',
      'ชื่อหน่วยบริการ',
      'เคสทั้งหมด',
      'ค้างแก้ไข',
      'ปิด/พร้อมส่ง',
      'อัตราสำเร็จ (%)',
      'มูลค่าประมาณการ (บาท)',
    ];
    const csvRows = rows.map((r) => {
      const pct = r.totalClaims > 0 ? Math.round((r.resolvedClaims / r.totalClaims) * 100) : 0;
      return [r.hcode, r.label, r.totalClaims, r.pendingClaims, r.resolvedClaims, pct, r.estimatedBaht];
    });
    downloadCsv('cup-hcode-comparison.csv', headers, csvRows);
  }

  return (
    <div className="mb-8 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Building className="w-4 h-4 text-[#06444E] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              เปรียบเทียบผลงานหลายหน่วยบริการตามรหัส HCODE (CUP Hub)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ดึงรหัส HCODE จากข้อมูลเคสจริงในคิวงานอัตโนมัติ หรือแสดงตัวอย่าง 3 รพ.สต.ลูกข่ายเพื่อดูมุมมองเปรียบเทียบเครือข่าย
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
          <button
            type="button"
            onClick={() => setShowDemoCup((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#06444E]/30 bg-white hover:bg-[#06444E]/5 text-[#06444E] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {showDemoCup ? 'ซ่อนหน่วยตัวอย่าง CUP' : 'แสดงตัวอย่างเทียบ 3 รพ.สต.'}
            </span>
          </button>

          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-[#F8FAFB] hover:bg-slate-100 disabled:opacity-45 text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งออก CSV</span>
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-6 rounded-lg bg-[#F8FAFB] border border-slate-200 text-center text-xs text-slate-500">
          ยังไม่มีข้อมูลเคสในคิวงานสำหรับเปรียบเทียบ HCODE — กด &ldquo;แสดงตัวอย่างเทียบ 3 รพ.สต.&rdquo; เพื่อดูตารางเปรียบเทียบเครือข่าย CUP ได้ทันที
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4">HCODE</th>
                <th className="py-2.5 px-4">หน่วยบริการ</th>
                <th className="py-2.5 px-4 text-right">ทั้งหมด</th>
                <th className="py-2.5 px-4 text-right">ค้างแก้</th>
                <th className="py-2.5 px-4 text-right">ปิด/พร้อมส่ง</th>
                <th className="py-2.5 px-4 w-44">อัตราปิดเคส (%)</th>
                <th className="py-2.5 px-4 text-right">มูลค่าประมาณการ (฿)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const pct = r.totalClaims > 0 ? Math.round((r.resolvedClaims / r.totalClaims) * 100) : 0;
                return (
                  <tr
                    key={r.hcode}
                    className={`hover:bg-slate-50/70 ${r.hcode === currentHcode ? 'bg-[#06444E]/5' : ''}`}
                  >
                    <td className="py-2.5 px-4 font-mono font-bold text-[#06444E] whitespace-nowrap">
                      {r.hcode}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {r.label}
                      {r.isDemo && (
                        <span className="ml-2 text-[10px] font-normal px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                          ตัวอย่าง
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{r.totalClaims}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700 font-semibold">
                      {r.pendingClaims}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                      {r.resolvedClaims}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 80 ? 'bg-emerald-600' : pct >= 55 ? 'bg-[#06444E]' : 'bg-amber-500'
                            }`}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-slate-800 w-9 text-right tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {r.estimatedBaht.toLocaleString('th-TH')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!hasMultiFacility && rows.length === 1 && !showDemoCup && (
        <p className="text-[11px] text-slate-500">
          ตอนนี้มีข้อมูลจาก HCODE เดียว ({rows[0].hcode}) — หากนำเข้าไฟล์จาก รพ.สต.ลูกข่ายอื่นหรือกดปุ่มแสดงตัวอย่าง ระบบจะจัดอันดับเทียบให้ทันทีครับ
        </p>
      )}
    </div>
  );
}
