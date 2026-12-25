import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FolderSync,
  RotateCcw,
  Upload,
  XCircle,
} from 'lucide-react';
import { ChangeEvent, useMemo, useState } from 'react';
import { PP_ACTIVITIES } from '../data/ppGuideData';
import { HisCodeMappingRecord } from '../services/workspaceSync';
import { downloadJson } from '../utils/exportHelpers';
import { validate13PlusPayload } from './JsonValidatorSection';

interface Legacy43ConverterPanelProps {
  hcode: string;
  hisMappings?: HisCodeMappingRecord[];
  onOpenSingleRecord: (jsonText: string) => void;
  onSaveClaimToTracker?: (
    payloadJson: string,
    summary: string,
    errorCount: number,
    warningCount: number
  ) => void;
}

const SAMPLE_PERSON_TXT = `HOSPCODE|CID|PID|SEX|BIRTH|NATION
11001|1103702441180|000101|2|25410615|099
11001|3100601984512|000102|1|25050410|099
11001|1409901822315|000103|2|25680310|099`;

const SAMPLE_SERVICE_TXT = `HOSPCODE|PID|SEQ|DATE_SERV|SERVPLACE|INSTYPE|SBP|DBP
11001|000101|691123001|25691123|1|UCS|118|76
11001|000102|691123002|25691123|1|UCS|136|84
11001|000103|691123003|25691123|1|UCS|95|60`;

const SAMPLE_DIAG_TXT = `HOSPCODE|PID|SEQ|DIAGTYPE|DIAGCODE
11001|000101|691123001|1|Z34.0
11001|000102|691123002|1|Z13.8
11001|000103|691123003|1|Z00.1`;

const SAMPLE_CHARGE_TXT = `HOSPCODE|PID|SEQ|CHARGEITEM|QUANTITY|PRICE
11001|000101|691123001|30011|1|350
11001|000102|691123002|30051|1|250
11001|000103|691123003|30031|1|150`;

function convert43DateToCeIso(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 8) {
    let year = Number(digits.slice(0, 4));
    if (year > 2400) year -= 543;
    const mm = digits.slice(4, 6);
    const dd = digits.slice(6, 8);
    return `${year}-${mm}-${dd}`;
  }
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (isoMatch) {
    let year = Number(isoMatch[1]);
    if (year > 2400) year -= 543;
    return `${year}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  return raw.trim();
}

function parseDelimitedRows(text: string): Array<Record<string, string>> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const sep = lines[0].includes('|') ? '|' : lines[0].includes('\t') ? '\t' : ',';
  const rawCols = lines[0].split(sep).map((c) => c.trim().replace(/^"|"$/g, '').toUpperCase());
  const looksLikeHeader = rawCols.some((c) =>
    ['HOSPCODE', 'CID', 'PID', 'SEQ', 'DIAGCODE', 'CHARGEITEM', 'PROCEDCODE', 'DATE_SERV'].includes(c)
  );
  if (!looksLikeHeader) return [];

  const out: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i += 1) {
    const vals = lines[i].split(sep).map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: Record<string, string> = {};
    rawCols.forEach((col, idx) => {
      row[col] = vals[idx] ?? '';
    });
    out.push(row);
  }
  return out;
}

export default function Legacy43ConverterPanel({
  hcode,
  hisMappings = [],
  onOpenSingleRecord,
  onSaveClaimToTracker,
}: Legacy43ConverterPanelProps) {
  const [personText, setPersonText] = useState(SAMPLE_PERSON_TXT);
  const [serviceText, setServiceText] = useState(SAMPLE_SERVICE_TXT);
  const [diagText, setDiagText] = useState(SAMPLE_DIAG_TXT);
  const [chargeText, setChargeText] = useState(SAMPLE_CHARGE_TXT);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);

  function handleFileUpload(
    setter: (val: string) => void
  ): (e: ChangeEvent<HTMLInputElement>) => void {
    return async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const content = await file.text();
      setter(content);
      e.target.value = '';
    };
  }

  const conversion = useMemo(() => {
    const persons = parseDelimitedRows(personText);
    const services = parseDelimitedRows(serviceText);
    const diags = parseDelimitedRows(diagText);
    const charges = parseDelimitedRows(chargeText);

    const personByPid = new Map<string, Record<string, string>>();
    const personByCid = new Map<string, Record<string, string>>();
    for (const p of persons) {
      if (p.PID) personByPid.set(p.PID, p);
      if (p.CID) personByCid.set(p.CID, p);
    }

    const mappingIndex = new Map<string, HisCodeMappingRecord>();
    for (const mp of hisMappings) {
      mappingIndex.set(mp.hisCode.toUpperCase(), mp);
    }

    const records = services.map((srv, idx) => {
      const seq = srv.SEQ || `SEQ43_${idx + 1}`;
      const pid = srv.PID || '';
      const matchedPerson =
        (pid ? personByPid.get(pid) : undefined) ||
        (srv.CID ? personByCid.get(srv.CID) : undefined) ||
        {};

      const rawCid = (srv.CID || matchedPerson.CID || '').replace(/\D/g, '');
      const rawBirth = matchedPerson.BIRTH || srv.BIRTH || '19900101';
      const rawDateServ = srv.DATE_SERV || new Date().toISOString().slice(0, 10);
      const hosp = srv.HOSPCODE || matchedPerson.HOSPCODE || hcode || '11001';

      const srvDiags = diags.filter((d) => d.SEQ === seq);
      const diagPayload =
        srvDiags.length > 0
          ? srvDiags.map((d, dIdx) => ({
              SEQ: seq,
              DIAGTYPE: d.DIAGTYPE || (dIdx === 0 ? '1' : '2'),
              DIAGCODE: (d.DIAGCODE || 'Z000').replace(/\./g, '').toUpperCase(),
            }))
          : [{ SEQ: seq, DIAGTYPE: '1', DIAGCODE: 'Z000' }];

      const srvCharges = charges.filter((c) => c.SEQ === seq);
      const chargePayload =
        srvCharges.length > 0
          ? srvCharges.map((c) => {
              const rawCode = (c.CHARGEITEM || c.PROCEDCODE || c.ITEM_CODE || '30011').trim();
              const mapped = mappingIndex.get(rawCode.toUpperCase());
              const finalCode = mapped?.codeType === 'pp' ? mapped.standardCode : rawCode;
              const matchedAct = PP_ACTIVITIES.find((a) => a.nhsoCode === finalCode);
              const qty = Number(c.QUANTITY || c.QTY) || 1;
              const amt = Number(c.PRICE || c.AMOUNT) || matchedAct?.estimatedRateBaht || 0;
              return {
                SEQ: seq,
                ITEM_CODE: finalCode,
                CSMBS_CODE: matchedAct?.csmbsCode || '-',
                CODESYS: matchedAct?.codesys.split('/')[0].trim() || 'NHSO_PP',
                BILLGRCS: matchedAct?.billgrcs || '12',
                QTY: qty,
                AMOUNT: amt,
              };
            })
          : [
              {
                SEQ: seq,
                ITEM_CODE: '30011',
                CSMBS_CODE: '30011',
                CODESYS: 'NHSO_PP',
                BILLGRCS: '12',
                QTY: 1,
                AMOUNT: 350,
              },
            ];

      const jsonObj: Record<string, unknown> = {
        personal: {
          HCODE: hosp,
          CID: rawCid || '1103702441180',
          BIRTH: convert43DateToCeIso(rawBirth),
          SEX: matchedPerson.SEX || srv.SEX || '2',
          NATION: matchedPerson.NATION || '099',
        },
        opd: {
          SEQ: seq,
          DATE_SERV: convert43DateToCeIso(rawDateServ),
          SERVPLACE: srv.SERVPLACE || '1',
          MAININSCL: srv.INSTYPE || srv.MAININSCL || 'UCS',
          ...(Number(srv.SBP) > 0 ? { SBP: Number(srv.SBP) } : {}),
          ...(Number(srv.DBP) > 0 ? { DBP: Number(srv.DBP) } : {}),
        },
        diagnosis: diagPayload,
        charge_item: chargePayload,
      };

      // Auto-stub prenatal if primary diagnosis is pregnancy Z34*/Z35*
      if (diagPayload.some((d) => /^Z3[45]/.test(d.DIAGCODE))) {
        jsonObj.prenatal = {
          SEQ: seq,
          PREGNANT_WOMEN_CID: rawCid || '1103702441180',
          GRAVIDA: '1',
          GA_WEEK: '12',
          GA_DAY: '0',
          LMP: '2026-08-31',
          EDC: '2027-06-07',
        };
      }

      const jsonString = JSON.stringify(jsonObj, null, 2);
      const validation = validate13PlusPayload(jsonString);
      const errorCount = validation.issues.filter((i) => i.severity === 'error').length;
      const warningCount = validation.issues.filter((i) => i.severity === 'warning').length;
      const firstError = validation.issues.find((i) => i.severity === 'error')?.title || '';

      return {
        seq,
        cid: rawCid || '-',
        dateServ: String((jsonObj.opd as Record<string, unknown>).DATE_SERV ?? '-'),
        itemCode: chargePayload.map((c) => c.ITEM_CODE).join(','),
        diagCode: diagPayload.map((d) => d.DIAGCODE).join(','),
        jsonObj,
        jsonString,
        errorCount,
        warningCount,
        firstError,
      };
    });

    const passCount = records.filter((r) => r.errorCount === 0).length;
    const errRows = records.filter((r) => r.errorCount > 0);
    return {
      records,
      passCount,
      errCount: errRows.length,
    };
  }, [personText, serviceText, diagText, chargeText, hcode, hisMappings]);

  function handleDownloadBatchJson() {
    if (conversion.records.length === 0) return;
    downloadJson(
      `43files-converted-13plus-${hcode || 'batch'}.json`,
      conversion.records.map((r) => r.jsonObj)
    );
  }

  function handleQueueInvalidRows() {
    if (!onSaveClaimToTracker) return;
    const broken = conversion.records.filter((r) => r.errorCount > 0).slice(0, 20);
    broken.forEach((r) => {
      onSaveClaimToTracker(
        r.jsonString,
        `แปลงจาก 43 แฟ้ม: ${r.firstError || 'พบข้อผิดพลาด'}`,
        r.errorCount,
        r.warningCount
      );
    });
    setQueuedNotice(`ส่ง ${broken.length} รายการที่พบข้อผิดพลาดเข้าคิวติดตามแล้ว`);
    setTimeout(() => setQueuedNotice(null), 2500);
  }

  return (
    <div className="space-y-6">
      <div className="p-4 sm:p-5 rounded-xl bg-[#F8FAFB] border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#06444E]">
            <FolderSync className="w-4 h-4" aria-hidden="true" />
            <span>แปลง 43 แฟ้มมาตรฐาน (TXT / CSV คั่นด้วย | หรือ ,) → JSON 13Plus Batch อัตโนมัติ</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            วางหรืออัปโหลดแฟ้ม <span className="font-mono font-semibold">PERSON</span>,{' '}
            <span className="font-mono font-semibold">SERVICE</span>,{' '}
            <span className="font-mono font-semibold">DIAGNOSIS_OPD</span> และ{' '}
            <span className="font-mono font-semibold">CHARGE_OPD</span> ระบบจะแปลง พ.ศ.→ค.ศ., ตัดจุด ICD-10, ผูก HIS Mapping และตรวจ Error ให้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={() => {
              setPersonText(SAMPLE_PERSON_TXT);
              setServiceText(SAMPLE_SERVICE_TXT);
              setDiagText(SAMPLE_DIAG_TXT);
              setChargeText(SAMPLE_CHARGE_TXT);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>โหลดตัวอย่าง 43 แฟ้ม (3 ราย)</span>
          </button>

          <button
            type="button"
            disabled={conversion.records.length === 0}
            onClick={handleDownloadBatchJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งออก 13Plus JSON Batch ({conversion.records.length})</span>
          </button>
        </div>
      </div>

      {/* 4 Input File Slots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(
          [
            { label: '1. PERSON (ข้อมูลบุคคล / CID / BIRTH)', value: personText, setter: setPersonText },
            { label: '2. SERVICE (การมารับบริการ / SEQ / DATE_SERV)', value: serviceText, setter: setServiceText },
            { label: '3. DIAGNOSIS_OPD (รหัสโรค ICD-10)', value: diagText, setter: setDiagText },
            { label: '4. CHARGE_OPD / PROCEDURE (รายการ PP & ราคา)', value: chargeText, setter: setChargeText },
          ] as const
        ).map((slot, idx) => (
          <div key={slot.label} className="border border-slate-200 rounded-xl bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">{slot.label}</span>
              <label className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer">
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>อัปโหลด .txt/.csv</span>
                <input
                  type="file"
                  accept=".txt,.csv,text/plain,text/csv"
                  onChange={handleFileUpload(slot.setter)}
                  className="sr-only"
                />
              </label>
            </div>
            <textarea
              aria-label={`ข้อมูลแฟ้มที่ ${idx + 1}`}
              value={slot.value}
              onChange={(e) => slot.setter(e.target.value)}
              rows={4}
              spellCheck={false}
              className="w-full p-2.5 text-[11px] font-mono bg-[#F8FAFB] border border-slate-200 rounded-lg focus:outline-none focus:border-[#06444E] leading-relaxed"
            />
          </div>
        ))}
      </div>

      {/* Conversion Summary & Preview Table */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-5 py-3.5 bg-[#F8FAFB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-[#06444E]" aria-hidden="true" />
              <span>ผลประกอบแฟ้ม 13Plus ({conversion.records.length} Visit)</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              <CheckCircle2 className="w-3 h-3" />
              ผ่าน {conversion.passCount} ราย
            </span>
            {conversion.errCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200 font-semibold">
                <AlertTriangle className="w-3 h-3" />
                พบ Error {conversion.errCount} ราย
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {queuedNotice && <span className="text-xs font-medium text-emerald-700">{queuedNotice}</span>}
            {conversion.errCount > 0 && onSaveClaimToTracker && (
              <button
                type="button"
                onClick={handleQueueInvalidRows}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 cursor-pointer"
              >
                ส่งรายการ Error เข้าคิวติดตาม
              </button>
            )}
          </div>
        </div>

        {conversion.records.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            กรุณาวางข้อมูลแฟ้ม SERVICE ที่มีบรรทัด Header (เช่น <code className="font-mono">HOSPCODE|PID|SEQ|DATE_SERV</code>)
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">SEQ</th>
                  <th className="py-2.5 px-4 font-semibold">CID (ที่ Join ได้)</th>
                  <th className="py-2.5 px-4 font-semibold">DATE_SERV (ค.ศ.)</th>
                  <th className="py-2.5 px-4 font-semibold">รหัส PP</th>
                  <th className="py-2.5 px-4 font-semibold">ICD-10 (ตัดจุดแล้ว)</th>
                  <th className="py-2.5 px-4 font-semibold">ผลตรวจ 13Plus</th>
                  <th className="py-2.5 px-4 font-semibold text-right">เปิดแก้ไข</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {conversion.records.map((rec) => (
                  <tr key={rec.seq} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{rec.seq}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{rec.cid}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-700">{rec.dateServ}</td>
                    <td className="py-2.5 px-4 font-mono text-[#06444E] font-medium">{rec.itemCode}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-700">{rec.diagCode}</td>
                    <td className="py-2.5 px-4">
                      {rec.errorCount === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          พร้อมส่ง ({rec.warningCount} เตือน)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                          <XCircle className="w-3.5 h-3.5" />
                          {rec.errorCount} Error: {rec.firstError}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenSingleRecord(rec.jsonString)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:border-[#06444E] hover:text-[#06444E] text-slate-700 cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>เปิดตรวจ JSON</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
