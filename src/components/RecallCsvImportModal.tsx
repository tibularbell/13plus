import { AlertCircle, CheckCircle2, Download, Upload, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { PP_ACTIVITIES } from '../data/ppGuideData';
import { PpRecallCategory, PpRecallRecord, maskCid } from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';

type RecallDraftInput = Omit<
  PpRecallRecord,
  'id' | 'createdByUid' | 'createdByName' | 'updatedByUid' | 'updatedByName' | 'updatedAtIso'
>;

interface RecallCsvImportModalProps {
  open: boolean;
  isReadOnlyViewer?: boolean;
  onClose: () => void;
  onImportBatch: (items: RecallDraftInput[]) => Promise<number>;
}

const SAMPLE_HIS_CSV = `NAME,CID,PHONE,CATEGORY,ACTIVITY_CODE,DUE_DATE,ESTIMATED_BAHT,NOTE
หญิงตั้งครรภ์ ก.101,1103701984511,หมู่ 2 โทร xxx-1122,anc,30012,2569-12-20,350,นัดฝากครรภ์ครั้งที่ 2
ด.ญ. ข.102 (12 เดือน),1103702551109,หมู่ 4 มารดา xxx-3344,child,30031,2026-12-28,150,ครบกำหนดวัคซีนและตรวจ DSPM
น.ส. ค.103 (38 ปี),3301200451128,หมู่ 1 โทร xxx-5566,cancer,30021,2026-12-30,450,ถึงรอบตรวจ HPV DNA Test`;

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === '\t') && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeDateCe(raw: string, fallbackIso: string): string {
  const s = (raw || '').trim();
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
  if (iso) {
    let y = Number(iso[1]);
    if (y >= 2400) y -= 543;
    return `${y}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (compact) {
    let y = Number(compact[1]);
    if (y >= 2400) y -= 543;
    return `${y}-${compact[2]}-${compact[3]}`;
  }
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
  if (dmy) {
    let y = Number(dmy[3]);
    if (y >= 2400) y -= 543;
    return `${y}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return fallbackIso;
}

function inferCategory(rawCat: string, activityCode: string): PpRecallCategory {
  const c = rawCat.toLowerCase();
  if (c === 'anc' || c === 'child' || c === 'cancer' || c === 'ncd' || c === 'fp' || c === 'tb') {
    return c;
  }
  if (/ครรภ์|anc|คลอด/.test(c) || /^3001[1-6]/.test(activityCode)) return 'anc';
  if (/เด็ก|วัคซีน|dspm|epi/.test(c) || /^3003|^3001[7-9]|^3000/.test(activityCode)) return 'child';
  if (/มะเร็ง|hpv|fit|cervix/.test(c) || /^3002/.test(activityCode)) return 'cancer';
  if (/tb|วัณโรค/.test(c) || /^3006/.test(activityCode)) return 'tb';
  if (/คุมกำเนิด|fp/.test(c) || /^3007/.test(activityCode)) return 'fp';
  return 'ncd';
}

function parseRecallCsv(rawText: string, todayIso: string): { rows: RecallDraftInput[]; error?: string } {
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], error: 'กรุณาใส่หัวตารางและข้อมูลอย่างน้อย 1 รายการ' };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toUpperCase().replace(/\s+/g, '_'));
  const findCol = (aliases: string[]) =>
    headers.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

  const nameIdx = findCol(['NAME', 'PTNAME', 'PATIENT', 'LABEL', 'HN', 'ชื่อ']);
  const cidIdx = findCol(['CID', 'IDCARD', 'PID', 'เลขบัตร']);
  const phoneIdx = findCol(['PHONE', 'TEL', 'MOBILE', 'CONTACT', 'หมู่', 'โทร']);
  const catIdx = findCol(['CATEGORY', 'PP_GROUP', 'GROUP', 'หมวด']);
  const codeIdx = findCol(['ACTIVITY_CODE', 'ITEM_CODE', 'CODE', 'PP_CODE', 'รหัส']);
  const dateIdx = findCol(['DUE_DATE', 'APPT_DATE', 'NEXT_DATE', 'DATE', 'วันนัด']);
  const bahtIdx = findCol(['ESTIMATED_BAHT', 'BAHT', 'AMOUNT', 'RATE', 'ยอด']);
  const noteIdx = findCol(['NOTE', 'REMARK', 'COMMENT', 'หมายเหตุ']);

  const parsed: RecallDraftInput[] = [];
  for (let i = 1; i < lines.length && parsed.length < 50; i += 1) {
    const cols = splitCsvLine(lines[i]);
    if (cols.every((c) => !c)) continue;
    const rawName = (nameIdx >= 0 ? cols[nameIdx] : cols[0]) || `ผู้รับบริการแถว ${i}`;
    const rawCid = cidIdx >= 0 ? cols[cidIdx] : '';
    const rawPhone = phoneIdx >= 0 ? cols[phoneIdx] : '';
    const rawCode = (codeIdx >= 0 ? cols[codeIdx] : '').replace(/[^0-9A-Za-z]/g, '') || '30011';
    const rawCat = catIdx >= 0 ? cols[catIdx] : '';
    const dueDate = normalizeDateCe(dateIdx >= 0 ? cols[dateIdx] : '', todayIso);
    const matchedAct = PP_ACTIVITIES.find((a) => a.nhsoCode === rawCode);
    const rawBaht = bahtIdx >= 0 ? Number(cols[bahtIdx]) : NaN;
    const estimatedBaht =
      Number.isFinite(rawBaht) && rawBaht >= 0
        ? rawBaht
        : matchedAct?.estimatedRateBaht ?? 200;
    const note = noteIdx >= 0 ? cols[noteIdx] : '';

    parsed.push({
      patientLabel: rawName.slice(0, 80),
      cidMasked: rawCid ? maskCid(rawCid) : 'ไม่ระบุ CID',
      phoneHint: rawPhone ? rawPhone.slice(0, 60) : 'ติดต่อหน้างาน',
      category: inferCategory(rawCat, rawCode),
      activityCode: rawCode.slice(0, 16),
      dueDate,
      status: dueDate < todayIso ? 'overdue' : 'upcoming',
      estimatedBaht,
      note: note.slice(0, 200),
    });
  }

  return parsed.length > 0
    ? { rows: parsed }
    : { rows: [], error: 'ไม่พบแถวข้อมูลที่สามารถนำเข้าได้' };
}

export default function RecallCsvImportModal({
  open,
  isReadOnlyViewer = false,
  onClose,
  onImportBatch,
}: RecallCsvImportModalProps) {
  const [csvText, setCsvText] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const preview = useMemo(() => {
    if (!csvText.trim()) return { rows: [] as RecallDraftInput[] };
    return parseRecallCsv(csvText, todayIso);
  }, [csvText, todayIso]);

  if (!open) return null;

  function handleDownloadTemplate() {
    downloadCsv(
      'his-pp-recall-template.csv',
      ['NAME', 'CID', 'PHONE', 'CATEGORY', 'ACTIVITY_CODE', 'DUE_DATE', 'ESTIMATED_BAHT', 'NOTE'],
      [
        ['หญิงตั้งครรภ์ ก.101', '1103701984511', 'หมู่ 2 โทร xxx-1122', 'anc', '30012', '2569-12-20', 350, 'นัดฝากครรภ์ครั้งที่ 2'],
        ['ด.ญ. ข.102', '1103702551109', 'หมู่ 4 มารดา xxx-3344', 'child', '30031', '2026-12-28', 150, 'ตรวจ DSPM + วัคซีน'],
      ]
    );
  }

  async function handleConfirmImport() {
    if (isReadOnlyViewer || preview.rows.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const count = await onImportBatch(preview.rows);
      setNotice(`นำเข้ารายชื่อกลุ่มเป้าหมายเรียบร้อยแล้ว ${count} รายการ (ปกปิดเลขบัตร CID อัตโนมัติ)`);
      setCsvText('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="นำเข้ารายชื่อกลุ่มเป้าหมายจาก CSV ของ HIS"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              นำเข้ารายชื่อกลุ่มเป้าหมาย PP จากไฟล์ CSV ของ HIS
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ระบบแปลงวันที่ พ.ศ. → ค.ศ. และปกปิดเลขบัตรประชาชน 13 หลัก (Masked CID) อัตโนมัติก่อนบันทึก
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
            aria-label="ปิดหน้าต่างนำเข้า CSV"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,.tsv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((txt) => {
                  setCsvText(txt);
                  setNotice(null);
                });
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เลือกไฟล์ CSV จากเครื่อง</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCsvText(SAMPLE_HIS_CSV);
                setNotice(null);
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              วางตัวอย่าง 3 ราย
            </button>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-[#F8FAFB] hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ดาวน์โหลดไฟล์ต้นแบบ (.csv)</span>
            </button>
          </div>

          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setNotice(null);
            }}
            placeholder="หรือวางข้อมูล CSV (รองรับคอลัมน์ NAME, CID, PHONE, CATEGORY, ACTIVITY_CODE, DUE_DATE, ESTIMATED_BAHT, NOTE)"
            className="w-full p-3 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-xl focus:outline-none focus:border-[#06444E]"
          />

          {preview.error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{preview.error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {preview.rows.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-800">
                ตัวอย่างข้อมูลก่อนนำเข้า ({preview.rows.length} ราย · สูงสุด 50 รายต่อครั้ง)
              </div>
              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-56">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2 px-3">ชื่อ/HN</th>
                      <th className="py-2 px-3">CID (ปกปิดแล้ว)</th>
                      <th className="py-2 px-3">หมวด/รหัส PP</th>
                      <th className="py-2 px-3">วันครบกำหนด</th>
                      <th className="py-2 px-3 text-right">คาดการณ์ (฿)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.rows.slice(0, 15).map((r, i) => (
                      <tr key={`${r.patientLabel}_${i}`}>
                        <td className="py-2 px-3 font-semibold text-slate-900">{r.patientLabel}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{r.cidMasked}</td>
                        <td className="py-2 px-3 font-mono text-[#06444E]">
                          {r.category} · {r.activityCode}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-700">{r.dueDate}</td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-700">
                          {r.estimatedBaht.toLocaleString('th-TH')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              ปิด
            </button>
            <button
              type="button"
              disabled={busy || isReadOnlyViewer || preview.rows.length === 0}
              onClick={() => void handleConfirmImport()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
            >
              {isReadOnlyViewer
                ? 'โหมดดูอย่างเดียว'
                : busy
                  ? 'กำลังนำเข้า...'
                  : `ยืนยันนำเข้า ${preview.rows.length} รายการ`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
