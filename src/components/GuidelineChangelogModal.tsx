import { AlertTriangle, CheckCircle2, Download, FileDiff, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { downloadCsv, downloadJson } from '../utils/exportHelpers';

interface GuidelineChangeEntry {
  id: string;
  versionFrom: '1.6' | '1.7';
  versionTo: '1.7' | '1.8';
  effectiveDate: string;
  dataset: string;
  field: string;
  severity: 'breaking' | 'enhancement';
  summary: string;
  actionRequired: string;
  detectFn?: (batchText: string) => number;
}

const CHANGELOG_ITEMS: GuidelineChangeEntry[] = [
  {
    id: 'chg_date_ce',
    versionFrom: '1.6',
    versionTo: '1.8',
    effectiveDate: '2569-11-23',
    dataset: 'personal / opd / prenatal',
    field: 'BIRTH, DATE_SERV, LMP, EDC',
    severity: 'breaking',
    summary: 'บังคับรูปแบบวันที่ ค.ศ. YYYY-MM-DD ทุกชุดข้อมูล ปฏิเสธปี พ.ศ. (25xx) ทันที',
    actionRequired: 'ใช้เครื่องมือซ่อม Batch อัตโนมัติแปลง พ.ศ. → ค.ศ. ก่อนส่งทุกครั้ง',
    detectFn: (txt) => (txt.match(/"2[456]\d{2}-\d{2}-\d{2}"/g) || []).length,
  },
  {
    id: 'chg_icd_nodot',
    versionFrom: '1.6',
    versionTo: '1.8',
    effectiveDate: '2569-11-23',
    dataset: 'diagnosis',
    field: 'DIAGCODE',
    severity: 'breaking',
    summary: 'ห้ามใส่จุดทศนิยมในรหัส ICD-10 (เช่น ต้องส่ง Z348 แทน Z34.8)',
    actionRequired: 'เปิดกฎ "ตัดจุด ICD-10" ในตัวซ่อมไฟล์ Batch',
    detectFn: (txt) => (txt.match(/"DIAGCODE"\s*:\s*"[A-Z]\d{2}\.\d+"/gi) || []).length,
  },
  {
    id: 'chg_rsa_sourceid',
    versionFrom: '1.7',
    versionTo: '1.8',
    effectiveDate: '2569-11-23',
    dataset: 'API Header',
    field: 'x-sourceid-key',
    severity: 'breaking',
    summary: 'เปลี่ยนการเข้ารหัส HCODE ใน Header เป็น RSA-OAEP (SHA-256) Base64',
    actionRequired: 'ทดสอบสร้าง Header ในแท็บโค้ด API & RSA-OAEP',
  },
  {
    id: 'chg_codesys_billgrcs',
    versionFrom: '1.7',
    versionTo: '1.8',
    effectiveDate: '2569-10-01',
    dataset: 'charge_item',
    field: 'CODESYS, BILLGRCS',
    severity: 'breaking',
    summary: 'ตรวจสอบความสอดคล้องของ CODESYS และหมวด BILLGRCS ร่วมกับรหัส PP',
    actionRequired: 'เติม CODESYS/BILLGRCS อัตโนมัติด้วยตารางอ้างอิงในระบบ',
    detectFn: (txt) => {
      try {
        const parsed = JSON.parse(txt);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        let missing = 0;
        for (const rec of list) {
          if (Array.isArray(rec?.charge_item)) {
            for (const c of rec.charge_item) {
              if (!c?.CODESYS || !c?.BILLGRCS) missing += 1;
            }
          }
        }
        return missing;
      } catch {
        return 0;
      }
    },
  },
  {
    id: 'chg_tmlt_6digit',
    versionFrom: '1.6',
    versionTo: '1.7',
    effectiveDate: '2569-07-01',
    dataset: 'charge_item / lab',
    field: 'ITEM_CODE / TMLT',
    severity: 'enhancement',
    summary: 'เพิ่มการเทียบตาราง TMLT 6 หลักสำหรับรายการคัดกรองแล็บ ANC, HPV DNA และ TB',
    actionRequired: 'ผูกรหัสภายใน HIS เข้ากับตารางจับคู่ TMLT/TMT ของทีม',
  },
  {
    id: 'chg_prenatal_ga',
    versionFrom: '1.6',
    versionTo: '1.7',
    effectiveDate: '2569-07-01',
    dataset: 'prenatal',
    field: 'GA_WEEK, LMP, EDC',
    severity: 'enhancement',
    summary: 'แนะนำให้ส่งแฟ้ม prenatal ครบทุกครั้งเมื่อเบิกหมวดฝากครรภ์ 30011–30014',
    actionRequired: 'ตรวจด้วย Validator เพื่อกันรหัส C-501 ขาดแฟ้มประกอบ',
  },
];

interface GuidelineChangelogModalProps {
  open: boolean;
  batchJsonText: string;
  onClose: () => void;
}

export default function GuidelineChangelogModal({
  open,
  batchJsonText,
  onClose,
}: GuidelineChangelogModalProps) {
  const [filterVer, setFilterVer] = useState<'all' | '1.8' | '1.7'>('all');

  const itemsWithImpact = useMemo(() => {
    return CHANGELOG_ITEMS.filter((item) => filterVer === 'all' || item.versionTo === filterVer).map(
      (item) => ({
        ...item,
        affectedCount: item.detectFn ? item.detectFn(batchJsonText) : 0,
      })
    );
  }, [batchJsonText, filterVer]);

  const totalAffected = itemsWithImpact.reduce((s, x) => s + x.affectedCount, 0);

  if (!open) return null;

  function handleExportCsv() {
    const headers = [
      'จากฉบับ',
      'เป็นฉบับ',
      'วันที่มีผล',
      'ชุดข้อมูล/แฟ้ม',
      'ฟิลด์',
      'ระดับผลกระทบ',
      'สรุปการเปลี่ยนแปลง',
      'แนวทางปฏิบัติ',
      'จุดที่พบใน Batch ปัจจุบัน',
    ];
    const rows = itemsWithImpact.map((i) => [
      i.versionFrom,
      i.versionTo,
      i.effectiveDate,
      i.dataset,
      i.field,
      i.severity === 'breaking' ? 'จุดเปลี่ยนสำคัญ (Breaking)' : 'ปรับปรุง/แนะนำ',
      i.summary,
      i.actionRequired,
      i.affectedCount,
    ]);
    downloadCsv('nhso-13plus-guideline-changelog.csv', headers, rows);
  }

  function handleExportJson() {
    downloadJson('nhso-13plus-guideline-changelog.json', {
      exportedAt: new Date().toISOString(),
      standard: 'NHSO 13Plus API Specification',
      filterVersion: filterVer,
      changes: itemsWithImpact.map(({ detectFn: _fn, ...rest }) => rest),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="สรุปการเปลี่ยนแปลงเกณฑ์ สปสช. 13Plus"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <FileDiff className="w-5 h-5 text-[#06444E] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                สรุปเปลี่ยนเกณฑ์ สปสช. รายฉบับ (1.6 → 1.7 → 1.8)
              </h2>
              <p className="text-xs text-slate-500">
                เปรียบเทียบข้อเปลี่ยนแปลงสำคัญและสแกนผลกระทบต่อไฟล์ Batch ปัจจุบันทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
            aria-label="ปิดหน้าต่างสรุปเปลี่ยนเกณฑ์"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200 gap-1">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด (1.6 → 1.8)' },
                  { id: '1.8', label: 'เฉพาะฉบับ 1.8' },
                  { id: '1.7', label: 'เฉพาะฉบับ 1.7' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterVer(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    filterVer === tab.id ? 'bg-white text-[#06444E] shadow-sm font-semibold' : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>โหลด CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>โหลด JSON</span>
              </button>
            </div>
          </div>

          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              totalAffected > 0
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {totalAffected > 0 ? (
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            )}
            <span>
              {totalAffected > 0
                ? `ตรวจพบจุดที่อาจได้รับผลกระทบจากการเปลี่ยนเกณฑ์ ${totalAffected} จุด ในไฟล์ Batch ปัจจุบัน แนะนำให้ใช้แท็บ "ซ่อม Batch อัตโนมัติ"`
                : 'ไฟล์ Batch ปัจจุบันยังไม่พบจุดเสี่ยงที่ขัดกับเกณฑ์ฉบับล่าสุดในรายการที่ตรวจอัตโนมัติได้'}
            </span>
          </div>

          <div className="space-y-3">
            {itemsWithImpact.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFB] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#06444E] bg-white px-2 py-0.5 rounded border border-slate-200">
                      v{item.versionFrom} → v{item.versionTo}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                        item.severity === 'breaking'
                          ? 'bg-red-50 text-red-800 border-red-200'
                          : 'bg-sky-50 text-sky-800 border-sky-200'
                      }`}
                    >
                      {item.severity === 'breaking' ? 'จุดเปลี่ยนสำคัญ (Breaking)' : 'ปรับปรุง/แนะนำ'}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      มีผล {item.effectiveDate}
                    </span>
                  </div>

                  {item.affectedCount > 0 && (
                    <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded tabular-nums">
                      กระทบ Batch ปัจจุบัน {item.affectedCount} จุด
                    </span>
                  )}
                </div>

                <div className="text-xs sm:text-sm font-semibold text-slate-900">
                  {item.summary}
                </div>
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                  <span>
                    แฟ้ม: <strong className="font-mono text-slate-800">{item.dataset}</strong>
                  </span>
                  <span>
                    ฟิลด์: <strong className="font-mono text-slate-800">{item.field}</strong>
                  </span>
                </div>
                <div className="text-xs text-[#06444E] font-medium">
                  แนวทางแก้: {item.actionRequired}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
