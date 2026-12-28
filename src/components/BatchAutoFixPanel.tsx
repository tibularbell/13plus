import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson2,
  ShieldCheck,
  Sparkles,
  Undo2,
  Upload,
  Wrench,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  ApiTransactionLogRecord,
  HisCodeMappingRecord,
} from '../services/workspaceSync';
import {
  DEFAULT_FIX_RULES,
  FIX_RULE_LABELS,
  FixRuleId,
  repairAndAuditBatchJson,
} from '../utils/batchStructureRepair';
import { downloadCsv, downloadJson } from '../utils/exportHelpers';

interface BatchAutoFixPanelProps {
  batchJsonText: string;
  onChangeBatchJsonText: (next: string) => void;
  hcode: string;
  hisMappings?: HisCodeMappingRecord[];
  onOpenChangelog?: () => void;
  apiLogs?: ApiTransactionLogRecord[];
  onRecordApiLog?: (
    entry: Omit<ApiTransactionLogRecord, 'id' | 'actorUid' | 'actorName' | 'createdAtIso'>
  ) => Promise<void> | void;
  isReadOnlyViewer?: boolean;
}

export default function BatchAutoFixPanel({
  batchJsonText,
  onChangeBatchJsonText,
  hcode,
  hisMappings = [],
  onOpenChangelog,
  apiLogs = [],
  onRecordApiLog,
  isReadOnlyViewer = false,
}: BatchAutoFixPanelProps) {
  const [rules, setRules] = useState<Record<FixRuleId, boolean>>(DEFAULT_FIX_RULES);
  const [savingArchive, setSavingArchive] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<string | null>(null);
  const [recordFilter, setRecordFilter] = useState<'all' | 'blocked' | 'changed' | 'ready'>('all');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const report = useMemo(
    () => repairAndAuditBatchJson(batchJsonText, rules, hcode, hisMappings),
    [batchJsonText, rules, hcode, hisMappings]
  );

  const reducedErrors = Math.max(0, report.errorsBefore - report.errorsAfter);
  const allReady = report.parsedOk && report.blockedCount === 0 && report.recordCount > 0;

  const visibleRecords = useMemo(() => {
    if (recordFilter === 'all') return report.records;
    if (recordFilter === 'blocked') return report.records.filter((r) => !r.ready);
    if (recordFilter === 'changed') return report.records.filter((r) => r.changesCount > 0);
    return report.records.filter((r) => r.ready);
  }, [report.records, recordFilter]);

  const estimatedBatchBaht = useMemo(() => {
    if (!report.parsedOk) return 0;
    try {
      const parsed = JSON.parse(report.fixedJsonText);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      let sum = 0;
      for (const rec of list) {
        if (!rec || typeof rec !== 'object') continue;
        const items = (rec as { charge_item?: unknown }).charge_item;
        if (!Array.isArray(items)) continue;
        for (const it of items) {
          if (it && typeof it === 'object') {
            const rawAmt = Number((it as { AMOUNT?: unknown }).AMOUNT);
            if (Number.isFinite(rawAmt) && rawAmt > 0) sum += rawAmt;
          }
        }
      }
      return Math.round(sum * 100) / 100;
    } catch {
      return 0;
    }
  }, [report.parsedOk, report.fixedJsonText]);

  const batchArchives = useMemo(
    () =>
      apiLogs
        .filter((l) => l.statusLabel === 'BATCH_ARCHIVE' || l.seq.startsWith('BATCH-'))
        .slice(0, 8),
    [apiLogs]
  );

  async function handleArchiveBatchSummary() {
    if (!onRecordApiLog || !report.parsedOk || isReadOnlyViewer) return;
    setSavingArchive(true);
    try {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const seq = `BATCH-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      const summary = `รอบ Batch ${report.recordCount} ใบ · พร้อมส่ง ${report.readyCount}/${report.recordCount} · ซ่อม ${report.changes.length} จุด · มูลค่าประมาณ ${estimatedBatchBaht.toLocaleString('th-TH')} ฿`;
      await onRecordApiLog({
        mode: 'dry-run',
        env: 'uat',
        endpoint: '/stddataset/api/v2/create-std-data',
        hcode: hcode || '11001',
        seq,
        httpStatus: 200,
        latencyMs: 0,
        statusLabel: 'BATCH_ARCHIVE',
        summary,
      });
      setAppliedNotice(`บันทึกสรุปรอบเตรียม Batch "${seq}" เรียบร้อยแล้ว`);
    } finally {
      setSavingArchive(false);
    }
  }

  function toggleRule(id: FixRuleId) {
    setRules((prev) => ({ ...prev, [id]: !prev[id] }));
    setAppliedNotice(null);
  }

  function handleUploadBatchFile(file: File) {
    void file.text().then((txt) => {
      setUndoSnapshot(batchJsonText);
      onChangeBatchJsonText(txt);
      setAppliedNotice(`โหลดไฟล์ "${file.name}" เรียบร้อยแล้ว กำลังสแกนโครงสร้างและตรวจสอบก่อนส่ง สปสช.`);
    });
  }

  function handleApplyFix() {
    if (!report.parsedOk || report.changes.length === 0) return;
    setUndoSnapshot(batchJsonText);
    onChangeBatchJsonText(report.fixedJsonText);
    setAppliedNotice(
      `ซ่อมโครงสร้าง Batch สำเร็จ ${report.changes.length} จุด · พร้อมส่ง ${report.readyCount}/${report.recordCount} ใบ (Error ลดจาก ${report.errorsBefore} → ${report.errorsAfter} จุด)`
    );
  }

  function handleUndo() {
    if (!undoSnapshot) return;
    onChangeBatchJsonText(undoSnapshot);
    setUndoSnapshot(null);
    setAppliedNotice('ย้อนกลับข้อมูล Batch ก่อนซ่อมเรียบร้อยแล้ว');
  }

  function handleDownloadFixedJson() {
    if (!report.parsedOk) return;
    try {
      downloadJson(
        `13plus-batch-repaired-${hcode || 'unit'}.json`,
        JSON.parse(report.fixedJsonText)
      );
    } catch {
      // ignore invalid JSON
    }
  }

  function handleDownloadCleanOnlyJson() {
    if (!report.parsedOk || report.readyCount === 0) return;
    try {
      const parsed = JSON.parse(report.fixedJsonText);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const readyIndices = new Set(report.records.filter((r) => r.ready).map((r) => r.index));
      const cleanSubset = list.filter((_, i) => readyIndices.has(i));
      downloadJson(`13plus-batch-ready-only-${hcode || 'unit'}.json`, cleanSubset);
    } catch {
      // ignore invalid JSON
    }
  }

  function handleExportDiffCsv() {
    const headers = [
      'ลำดับเรคคอร์ด',
      'SEQ',
      'หมวดการซ่อม',
      'ฟิลด์',
      'ค่าก่อนแก้',
      'ค่าหลังแก้',
      'เหตุผล',
    ];
    const rows = report.changes.map((c) => [
      c.recordIndex + 1,
      c.seq,
      c.ruleLabel,
      c.fieldPath,
      c.beforeValue,
      c.afterValue,
      c.reason,
    ]);
    downloadCsv('13plus-batch-structure-diff.csv', headers, rows);
  }

  return (
    <div className="space-y-5">
      {/* Header & Rule Toggles */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-5 h-5 text-[#06444E] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                ซ่อมแซมและตรวจสอบโครงสร้าง Batch JSON อัตโนมัติ (Pre-Flight Gate)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                ตรวจความครบถ้วนของโครงสร้างแฟ้ม ซิงก์เลข SEQ แปลงวันที่ พ.ศ.→ค.ศ. ตัดจุด ICD-10 รวมรายการซ้ำ และแยกใบที่พร้อมส่ง สปสช. อัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadBatchFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#06444E]/30 bg-white hover:bg-[#06444E]/5 text-[#06444E] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>อัปโหลดไฟล์ Batch (.json)</span>
            </button>

            {onOpenChangelog && (
              <button
                type="button"
                onClick={onOpenChangelog}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                สรุปเปลี่ยนเกณฑ์ 1.6→1.8
              </button>
            )}
          </div>
        </div>

        {/* 10 Toggleable Structural & Format Repair Rules */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {(Object.keys(FIX_RULE_LABELS) as FixRuleId[]).map((id) => (
            <label
              key={id}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                rules[id]
                  ? 'bg-[#06444E]/5 border-[#06444E]/30 text-[#06444E] font-medium'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <input
                type="checkbox"
                checked={rules[id]}
                onChange={() => toggleRule(id)}
                className="rounded border-slate-300 text-[#06444E] focus:ring-[#06444E]"
              />
              <span className="truncate">{FIX_RULE_LABELS[id]}</span>
            </label>
          ))}
        </div>

        {/* Pre-Flight Readiness KPIs */}
        {report.parsedOk ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div
              className={`p-3.5 rounded-lg border ${
                allReady
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="text-[11px] text-slate-600 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ความพร้อมก่อนส่ง สปสช.</span>
              </div>
              <div
                className={`text-xl font-bold tabular-nums mt-0.5 ${
                  allReady ? 'text-emerald-700' : 'text-amber-800'
                }`}
              >
                {report.readyCount}/{report.recordCount} ใบพร้อมส่ง
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-red-50/70 border border-red-200">
              <div className="text-[11px] text-red-800">Error ก่อนซ่อม</div>
              <div className="text-xl font-bold text-red-700 tabular-nums mt-0.5">
                {report.errorsBefore} จุด
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] text-emerald-800">Error หลังซ่อม (คาดการณ์)</div>
              <div className="text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                {report.errorsAfter} จุด
                {reducedErrors > 0 && (
                  <span className="text-xs font-medium ml-1.5">(ลด {reducedErrors})</span>
                )}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#06444E] text-white">
              <div className="text-[11px] text-[#B7DDE3]">จุดที่ระบบซ่อมให้อัตโนมัติ</div>
              <div className="text-xl font-bold tabular-nums mt-0.5">
                {report.changes.length} จุด
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>ไม่สามารถอ่าน Batch JSON ได้: {report.parseError}</span>
          </div>
        )}

        {appliedNotice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{appliedNotice}</span>
            </div>
            {undoSnapshot && (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#06444E] hover:underline cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ย้อนกลับก่อนซ่อม</span>
              </button>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
          <button
            type="button"
            disabled={!report.parsedOk || report.changes.length === 0}
            onClick={handleApplyFix}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ซ่อมโครงสร้าง {report.changes.length} จุดลง Batch ทันที</span>
          </button>

          <button
            type="button"
            disabled={!report.parsedOk || report.readyCount === 0}
            onClick={handleDownloadCleanOnlyJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 text-emerald-900 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ดาวน์โหลดเฉพาะใบที่พร้อมส่ง ({report.readyCount})</span>
          </button>

          <button
            type="button"
            disabled={!report.parsedOk}
            onClick={handleDownloadFixedJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
          >
            <FileJson2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ดาวน์โหลด Batch ทั้งหมด</span>
          </button>

          <button
            type="button"
            disabled={report.changes.length === 0}
            onClick={handleExportDiffCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-[#F8FAFB] hover:bg-slate-100 disabled:opacity-45 text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งออกรายงานก่อน-หลังแก้ (.csv)</span>
          </button>

          {onRecordApiLog && (
            <button
              type="button"
              disabled={!report.parsedOk || savingArchive || isReadOnlyViewer}
              onClick={() => void handleArchiveBatchSummary()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#06444E]/30 bg-[#06444E]/5 hover:bg-[#06444E]/10 disabled:opacity-45 text-[#06444E] cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {savingArchive ? 'กำลังบันทึก...' : 'บันทึกสรุปรอบ Batch'}
              </span>
            </button>
          )}

          {undoSnapshot && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ย้อนกลับ</span>
            </button>
          )}
        </div>
      </div>

      {/* Per-Record Pre-Flight Status Matrix */}
      {report.parsedOk && report.records.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-800">
              ผลตรวจความพร้อมรายเรคคอร์ด ({report.records.length} ใบ)
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `ทั้งหมด (${report.records.length})` },
                  { id: 'blocked', label: `ยังส่งไม่ได้ (${report.blockedCount})` },
                  {
                    id: 'changed',
                    label: `ซ่อมได้ (${report.records.filter((r) => r.changesCount > 0).length})`,
                  },
                  { id: 'ready', label: `พร้อมส่ง (${report.readyCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRecordFilter(tab.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                    recordFilter === tab.id
                      ? 'bg-[#06444E] text-white border-[#06444E]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#06444E]/40'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 flex flex-wrap gap-2">
            {visibleRecords.map((rec) => (
              <div
                key={`${rec.index}_${rec.seq}`}
                className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                  rec.ready
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-red-50/70 border-red-200 text-red-900'
                }`}
              >
                <span className="font-mono font-bold">{rec.seq}</span>
                <span className="text-[11px]">
                  {rec.ready
                    ? `พร้อมส่ง${rec.changesCount > 0 ? ` (ซ่อม ${rec.changesCount} จุด)` : ''}`
                    : `เหลือ ${rec.errorsAfter} Error`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Before / After Diff Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-800">
            ตารางเปรียบเทียบโครงสร้างและค่าก่อนแก้ / หลังแก้ ({report.changes.length} จุด)
          </h4>
          <span className="text-[11px] text-slate-500">
            ปกปิดเลขบัตร 13 หลักตาม PDPA และไม่แก้ไขข้อวินิจฉัยจริงของแพทย์
          </span>
        </div>

        {report.changes.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-800">
              โครงสร้างไฟล์ Batch JSON สอดคล้องตามเกณฑ์ 13Plus ครบถ้วนแล้ว
            </div>
            <p className="text-xs text-slate-500">
              คุณสามารถดาวน์โหลดเฉพาะใบที่พร้อมส่ง หรือนำไปส่งคิว Batch 13Plus ในหมวด API &amp; SQL ได้ทันที
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">SEQ</th>
                  <th className="py-2.5 px-4">หมวดการซ่อม</th>
                  <th className="py-2.5 px-4">ฟิลด์</th>
                  <th className="py-2.5 px-4">ก่อนแก้</th>
                  <th className="py-2.5 px-2 text-center" aria-hidden="true">→</th>
                  <th className="py-2.5 px-4">หลังแก้</th>
                  <th className="py-2.5 px-4">เหตุผล</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.changes.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {c.seq}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#06444E]/10 text-[#06444E]">
                        {c.ruleLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {c.fieldPath}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-red-700 bg-red-50/40 break-all">
                      {c.beforeValue}
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-400">
                      <ArrowRight className="w-3.5 h-3.5 mx-auto" />
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-emerald-700 bg-emerald-50/40 break-all">
                      {c.afterValue}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{c.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Direct Batch JSON Editor */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800">
            ข้อมูล Batch JSON ปัจจุบัน (แก้ไขหรือวางไฟล์เพิ่มเติมได้ทันที)
          </span>
          <span className="text-slate-500 font-mono">
            {batchJsonText.length.toLocaleString('th-TH')} ตัวอักษร
          </span>
        </div>
        <textarea
          rows={6}
          value={batchJsonText}
          onChange={(e) => {
            onChangeBatchJsonText(e.target.value);
            setAppliedNotice(null);
          }}
          className="w-full p-3 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
        />
      </div>

      {/* Recent Batch Round Archives */}
      {batchArchives.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
              <Archive className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
              <span>ประวัติรอบเตรียม Batch ล่าสุด ({batchArchives.length} รอบ)</span>
            </h4>
            <span className="text-[11px] text-slate-500">
              บันทึกเฉพาะยอดสรุป ไม่เก็บเลขบัตร 13 หลัก
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {batchArchives.map((log) => (
              <div
                key={log.id}
                className="px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-mono font-semibold text-[#06444E] bg-[#06444E]/10 px-2 py-0.5 rounded shrink-0">
                    {log.seq}
                  </span>
                  <span className="text-slate-800 truncate">{log.summary}</span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
                  {log.actorName} ·{' '}
                  {new Date(log.createdAtIso).toLocaleString('th-TH', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
