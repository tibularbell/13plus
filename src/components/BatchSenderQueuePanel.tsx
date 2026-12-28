import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Download,
  Globe,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiTransactionLogRecord, maskCid } from '../services/workspaceSync';
import { DEFAULT_FIX_RULES, repairAndAuditBatchJson } from '../utils/batchStructureRepair';
import { downloadCsv } from '../utils/exportHelpers';
import { validate13PlusPayload } from './JsonValidatorSection';

type QueueItemStatus = 'pending' | 'sending' | 'retrying' | 'success' | 'failed';

interface DispatchItem {
  id: string;
  index: number;
  seq: string;
  cidMasked: string;
  itemCode: string;
  payload: Record<string, unknown>;
  status: QueueItemStatus;
  attempts: number;
  httpStatus?: number;
  latencyMs?: number;
  message: string;
  queuedToReject: boolean;
}

interface BatchSenderQueuePanelProps {
  batchJsonText: string;
  onChangeBatchJsonText?: (next: string) => void;
  envMode: 'uat' | 'prod';
  baseUrl: string;
  endpointPath: string;
  hcode: string;
  bearerToken: string;
  sourceIdKey: string;
  isReadOnlyViewer?: boolean;
  onSaveClaimToTracker?: (
    payloadJson: string,
    summary: string,
    errorCount: number,
    warningCount: number
  ) => void;
  onRecordApiLog?: (
    entry: Omit<ApiTransactionLogRecord, 'id' | 'actorUid' | 'actorName' | 'createdAtIso'>
  ) => Promise<void> | void;
}

function parseBatchToQueueItems(rawText: string): DispatchItem[] {
  try {
    const parsed = JSON.parse(rawText.trim());
    const list: Array<Record<string, unknown>> = Array.isArray(parsed)
      ? parsed.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      : parsed && typeof parsed === 'object'
        ? [parsed as Record<string, unknown>]
        : [];
    return list.map((rec, index) => {
      const personal = (rec.personal && typeof rec.personal === 'object' ? rec.personal : {}) as Record<
        string,
        unknown
      >;
      const opd = (rec.opd && typeof rec.opd === 'object' ? rec.opd : {}) as Record<string, unknown>;
      const charge0 =
        Array.isArray(rec.charge_item) && rec.charge_item[0] && typeof rec.charge_item[0] === 'object'
          ? (rec.charge_item[0] as Record<string, unknown>)
          : {};
      const seq = String(opd.SEQ ?? `SEQ-${index + 1}`);
      return {
        id: `q_${index}_${seq}`,
        index,
        seq,
        cidMasked: maskCid(personal.CID),
        itemCode: String(charge0.ITEM_CODE ?? '-'),
        payload: rec,
        status: 'pending',
        attempts: 0,
        message: 'รอส่ง',
        queuedToReject: false,
      };
    });
  } catch {
    return [];
  }
}

export default function BatchSenderQueuePanel({
  batchJsonText,
  onChangeBatchJsonText,
  envMode,
  baseUrl,
  endpointPath,
  hcode,
  bearerToken,
  sourceIdKey,
  isReadOnlyViewer = false,
  onSaveClaimToTracker,
  onRecordApiLog,
}: BatchSenderQueuePanelProps) {
  const [dispatchMode, setDispatchMode] = useState<'dry-run' | 'proxy'>('dry-run');
  const [maxRetries, setMaxRetries] = useState<number>(1);
  const [delayMs, setDelayMs] = useState<number>(350);
  const [autoQueueFailed, setAutoQueueFailed] = useState<boolean>(true);
  const [items, setItems] = useState<DispatchItem[]>(() => parseBatchToQueueItems(batchJsonText));
  const [runnerState, setRunnerState] = useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [notice, setNotice] = useState<string | null>(null);

  const pauseRef = useRef(false);
  const stopRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const itemsRef = useRef<DispatchItem[]>(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  function reloadFromBatchText(rawText: string) {
    stopRef.current = true;
    pauseRef.current = false;
    const next = parseBatchToQueueItems(rawText);
    setItems(next);
    setRunnerState('idle');
    setNotice(`โหลดชุดข้อมูลเข้าคิวแล้ว ${next.length} รายการ`);
    setTimeout(() => setNotice(null), 2400);
  }

  const stats = useMemo(() => {
    const total = items.length;
    const success = items.filter((i) => i.status === 'success').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    const pending = items.filter((i) => i.status === 'pending').length;
    const completed = success + failed;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, success, failed, pending, completed, pct };
  }, [items]);

  async function waitWithPause(ms: number) {
    const step = 100;
    let elapsed = 0;
    while (elapsed < ms) {
      if (stopRef.current) return;
      if (pauseRef.current) {
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }
      await new Promise((r) => setTimeout(r, Math.min(step, ms - elapsed)));
      elapsed += step;
    }
  }

  function updateItem(id: string, patch: Partial<DispatchItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  async function sendSingleRecord(item: DispatchItem): Promise<{
    ok: boolean;
    httpStatus: number;
    latencyMs: number;
    message: string;
    retryable: boolean;
  }> {
    const started = performance.now();
    const jsonStr = JSON.stringify(item.payload, null, 2);

    if (dispatchMode === 'dry-run') {
      await waitWithPause(220 + (item.index % 3) * 90);
      const latencyMs = Math.round(performance.now() - started);
      const val = validate13PlusPayload(jsonStr);
      const errs = val.issues.filter((i) => i.severity === 'error');
      if (!val.parsedOk || errs.length > 0) {
        return {
          ok: false,
          httpStatus: 400,
          latencyMs,
          message: `400 REJECTED: ${errs[0]?.title || val.parseError || 'ข้อมูลไม่ผ่านเกณฑ์'}`,
          retryable: false,
        };
      }
      // Simulate transient 503 on first attempt of index 3 so user can see auto-retry work cleanly
      if (item.attempts === 0 && item.index === 3 && maxRetries > 0) {
        return {
          ok: false,
          httpStatus: 503,
          latencyMs,
          message: '503 Gateway Busy (ชั่วคราว — กำลังส่งซ้ำอัตโนมัติ)',
          retryable: true,
        };
      }
      return {
        ok: true,
        httpStatus: 200,
        latencyMs,
        message: '200 ACCEPTED (Dry-Run)',
        retryable: false,
      };
    }

    // Live NHSO Server Proxy
    if (!bearerToken.trim() || !sourceIdKey.trim()) {
      return {
        ok: false,
        httpStatus: 401,
        latencyMs: 0,
        message: '401 ขาด Bearer Token หรือ x-sourceid-key (สร้างที่แท็บ RSA-OAEP ก่อน)',
        retryable: false,
      };
    }

    const cleanPath = endpointPath.startsWith('/stddataset/api/')
      ? endpointPath.trim()
      : '/stddataset/api/v2/create-std-data';

    try {
      const resp = await fetch('/api/nhso-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: `${baseUrl}${cleanPath}`,
          bearerToken,
          sourceIdKey,
          payload: item.payload,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        httpStatus?: number;
        latencyMs?: number;
        error?: string;
      };
      const status = data.httpStatus ?? resp.status;
      const isOk = Boolean(data.ok && status >= 200 && status < 300);
      return {
        ok: isOk,
        httpStatus: status,
        latencyMs: data.latencyMs ?? Math.round(performance.now() - started),
        message: isOk
          ? `HTTP ${status} ACCEPTED`
          : `HTTP ${status}: ${data.error || 'Gateway ปฏิเสธรายการ'}`,
        retryable: status === 429 || status >= 500,
      };
    } catch (err) {
      return {
        ok: false,
        httpStatus: 500,
        latencyMs: Math.round(performance.now() - started),
        message: err instanceof Error ? err.message : 'Network error',
        retryable: true,
      };
    }
  }

  async function runQueue(targetMode: 'pending' | 'failed') {
    if (isReadOnlyViewer) return;
    stopRef.current = false;
    pauseRef.current = false;
    setRunnerState('running');

    const snapshotIds = itemsRef.current
      .filter((it) => (targetMode === 'failed' ? it.status === 'failed' : it.status === 'pending'))
      .map((it) => it.id);

    for (const id of snapshotIds) {
      if (stopRef.current) break;
      while (pauseRef.current && !stopRef.current) {
        await new Promise((r) => setTimeout(r, 150));
      }
      if (stopRef.current) break;

      const currentItem = itemsRef.current.find((x) => x.id === id);
      if (!currentItem) continue;

      let attempt = 0;
      let finalResult: Awaited<ReturnType<typeof sendSingleRecord>> | null = null;

      while (attempt <= maxRetries) {
        if (stopRef.current) break;
        updateItem(id, {
          status: attempt === 0 ? 'sending' : 'retrying',
          attempts: attempt + 1,
          message: attempt === 0 ? 'กำลังส่ง...' : `ส่งซ้ำรอบที่ ${attempt}/${maxRetries}...`,
        });

        finalResult = await sendSingleRecord({ ...currentItem, attempts: attempt });
        if (finalResult.ok || !finalResult.retryable || attempt === maxRetries) {
          break;
        }
        attempt += 1;
        await waitWithPause(600 * attempt);
      }

      if (!finalResult) continue;

      let queuedNow = currentItem.queuedToReject;
      if (!finalResult.ok && autoQueueFailed && onSaveClaimToTracker && !queuedNow) {
        onSaveClaimToTracker(
          JSON.stringify(currentItem.payload, null, 2),
          `Batch Sender (${dispatchMode === 'proxy' ? 'Proxy' : 'Dry-Run'}) ${finalResult.message}`,
          1,
          0
        );
        queuedNow = true;
      }

      updateItem(id, {
        status: finalResult.ok ? 'success' : 'failed',
        httpStatus: finalResult.httpStatus,
        latencyMs: finalResult.latencyMs,
        message: finalResult.message,
        queuedToReject: queuedNow,
      });

      if (onRecordApiLog) {
        void onRecordApiLog({
          mode: dispatchMode,
          env: envMode,
          endpoint: endpointPath.startsWith('/stddataset/api/')
            ? endpointPath.trim()
            : '/stddataset/api/v2/create-std-data',
          hcode: hcode || '11001',
          seq: currentItem.seq,
          httpStatus: finalResult.httpStatus,
          latencyMs: finalResult.latencyMs,
          statusLabel: finalResult.ok ? 'ACCEPTED' : `HTTP_${finalResult.httpStatus}`,
          summary: `Batch #${currentItem.index + 1}: ${finalResult.message}`,
        });
      }

      if (delayMs > 0) {
        await waitWithPause(delayMs);
      }
    }

    setRunnerState(stopRef.current ? 'idle' : 'done');
  }

  function handleQueueRemainingFailed() {
    if (!onSaveClaimToTracker || isReadOnlyViewer) return;
    let count = 0;
    const next = items.map((it) => {
      if (it.status === 'failed' && !it.queuedToReject) {
        onSaveClaimToTracker(
          JSON.stringify(it.payload, null, 2),
          `Batch Sender: ${it.message}`,
          1,
          0
        );
        count += 1;
        return { ...it, queuedToReject: true };
      }
      return it;
    });
    setItems(next);
    if (count > 0) {
      setNotice(`ส่งรายการไม่ผ่าน ${count} รายการเข้าคิวแก้ Reject แล้ว`);
      setTimeout(() => setNotice(null), 2400);
    }
  }

  function handleUploadJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeBatchJsonText?.(reader.result);
        reloadFromBatchText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  function handleExportReport() {
    downloadCsv(
      '13plus-batch-dispatch-report.csv',
      ['ลำดับ', 'SEQ', 'CID (Masked)', 'PP Code', 'สถานะ', 'HTTP', 'จำนวนครั้ง', 'Latency (ms)', 'ข้อความตอบกลับ'],
      items.map((it) => [
        it.index + 1,
        it.seq,
        it.cidMasked,
        it.itemCode,
        it.status,
        it.httpStatus ?? '-',
        it.attempts,
        it.latencyMs ?? '-',
        it.message,
      ])
    );
  }

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* Header & Controls */}
      <div className="p-5 bg-[#F8FAFB] border-b border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#06444E]">
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>ส่งข้อมูล Batch 13Plus ทีละรายการ (Progress, พัก/ส่งต่อ &amp; Retry อัตโนมัติ)</span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              ใช้รายการจากตัวตรวจแบบกลุ่ม JSON ปัจจุบัน พร้อมตั้งค่าหน่วงเวลา ป้องกัน Rate-limit และส่งรายการที่ไม่ผ่านเข้าคิวแก้ Reject อัตโนมัติ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => reloadFromBatchText(batchJsonText)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ดึงใหม่จากชุดตรวจ Batch</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleUploadJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>อัปโหลด Batch JSON</span>
            </button>
          </div>
        </div>

        {/* Settings Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-white border border-slate-200 rounded-lg p-3">
          <div className="lg:col-span-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDispatchMode('dry-run')}
              className={`flex-1 py-1.5 px-2.5 text-xs font-semibold rounded-md border cursor-pointer ${
                dispatchMode === 'dry-run'
                  ? 'bg-[#06444E] text-white border-[#06444E]'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              โหมดจำลอง (Dry-Run)
            </button>
            <button
              type="button"
              onClick={() => setDispatchMode('proxy')}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 text-xs font-semibold rounded-md border cursor-pointer ${
                dispatchMode === 'proxy'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>ยิง Proxy จริง</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="retry-select" className="text-slate-600 whitespace-nowrap">
              ส่งซ้ำอัตโนมัติ:
            </label>
            <select
              id="retry-select"
              value={maxRetries}
              onChange={(e) => setMaxRetries(Number(e.target.value))}
              className="flex-1 px-2 py-1 border border-slate-200 rounded bg-white text-xs font-mono"
            >
              <option value={0}>ไม่ส่งซ้ำ</option>
              <option value={1}>สูงสุด 1 ครั้ง</option>
              <option value={2}>สูงสุด 2 ครั้ง</option>
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="delay-select" className="text-slate-600 whitespace-nowrap">
              หน่วงเวลา:
            </label>
            <select
              id="delay-select"
              value={delayMs}
              onChange={(e) => setDelayMs(Number(e.target.value))}
              className="flex-1 px-2 py-1 border border-slate-200 rounded bg-white text-xs font-mono"
            >
              <option value={150}>150 ms</option>
              <option value={350}>350 ms</option>
              <option value={800}>800 ms</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoQueueFailed}
              onChange={(e) => setAutoQueueFailed(e.target.checked)}
              className="rounded border-slate-300 text-[#06444E]"
            />
            <span>ส่งเคสไม่ผ่านเข้าคิวแก้ Reject อัตโนมัติ</span>
          </label>
        </div>

        {isReadOnlyViewer && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            สิทธิ์บัญชีของคุณในทีมนี้เป็น <strong>ผู้ดูรายงานอย่างเดียว (Viewer)</strong> จึงไม่สามารถสั่งส่ง Batch หรือสร้างคิวแก้ Reject ได้
          </div>
        )}

        {/* Pre-Flight Structure Check & 1-Click Auto-Fix Gate */}
        {(() => {
          const pf = repairAndAuditBatchJson(batchJsonText, DEFAULT_FIX_RULES, hcode || '11001', []);
          if (!pf.parsedOk) return null;
          const hasFixable = pf.changes.length > 0;
          const hasErrors = pf.errorsBefore > 0;
          return (
            <div
              className={`rounded-lg border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                hasErrors
                  ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2">
                {hasErrors ? (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {hasErrors ? (
                    <>
                      <strong>Pre-Flight Check:</strong> พบ Error โครงสร้าง/รูปแบบ{' '}
                      <strong className="text-red-700">{pf.errorsBefore} จุด</strong> ก่อนส่ง สปสช.
                      {hasFixable ? ` (ซ่อมอัตโนมัติได้ทันที ${pf.changes.length} จุด → เหลือ ${pf.errorsAfter} จุด)` : ''}
                    </>
                  ) : (
                    <>
                      <strong>Pre-Flight Check ผ่าน:</strong> โครงสร้างทั้ง {pf.recordCount} ใบพร้อมส่ง API 13Plus
                    </>
                  )}
                </span>
              </div>

              {hasFixable && !isReadOnlyViewer && onChangeBatchJsonText && (
                <button
                  type="button"
                  disabled={runnerState === 'running'}
                  onClick={() => {
                    onChangeBatchJsonText(pf.fixedJsonText);
                    reloadFromBatchText(pf.fixedJsonText);
                    setNotice(
                      `ซ่อมโครงสร้างก่อนส่งอัตโนมัติ ${pf.changes.length} จุดเรียบร้อยแล้ว (Error ลดจาก ${pf.errorsBefore} → ${pf.errorsAfter} จุด)`
                    );
                    setTimeout(() => setNotice(null), 3000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ซ่อมโครงสร้างก่อนส่ง ({pf.changes.length} จุด)</span>
                </button>
              )}
            </div>
          );
        })()}

        {/* Progress Bar & Transport Controls */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-medium">
              <span className="text-slate-700">
                ความคืบหน้า: <strong className="font-mono tabular-nums">{stats.completed}/{stats.total}</strong> ({stats.pct}%)
              </span>
              <span className="text-emerald-700 font-semibold font-mono tabular-nums">
                สำเร็จ {stats.success}
              </span>
              <span className="text-red-700 font-semibold font-mono tabular-nums">
                ไม่ผ่าน {stats.failed}
              </span>
              <span className="text-slate-500 font-mono tabular-nums">รอส่ง {stats.pending}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {runnerState === 'running' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      pauseRef.current = true;
                      setRunnerState('paused');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>พักชั่วคราว</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopRef.current = true;
                      pauseRef.current = false;
                      setRunnerState('idle');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>หยุด</span>
                  </button>
                </>
              ) : runnerState === 'paused' ? (
                <button
                  type="button"
                  onClick={() => {
                    pauseRef.current = false;
                    setRunnerState('running');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>ส่งต่อ</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isReadOnlyViewer || stats.pending === 0}
                    onClick={() => void runQueue('pending')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>เริ่มส่งรายการที่รอ ({stats.pending})</span>
                  </button>
                  {stats.failed > 0 && (
                    <button
                      type="button"
                      disabled={isReadOnlyViewer}
                      onClick={() => void runQueue('failed')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-45 text-amber-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>ส่งซ้ำเฉพาะที่ไม่ผ่าน ({stats.failed})</span>
                    </button>
                  )}
                </>
              )}

              {stats.failed > 0 && onSaveClaimToTracker && (
                <button
                  type="button"
                  disabled={isReadOnlyViewer}
                  onClick={handleQueueRemainingFailed}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>ส่งเข้าคิว Reject ทั้งหมด</span>
                </button>
              )}

              <button
                type="button"
                disabled={items.length === 0}
                onClick={handleExportReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ส่งออกผลส่ง CSV</span>
              </button>
            </div>
          </div>

          <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden flex">
            {stats.total > 0 && (
              <>
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${(stats.success / stats.total) * 100}%` }}
                />
                <div
                  className="h-full bg-red-500 transition-all duration-300"
                  style={{ width: `${(stats.failed / stats.total) * 100}%` }}
                />
              </>
            )}
          </div>

          {notice && (
            <div className="text-xs font-medium text-[#06444E]">{notice}</div>
          )}
        </div>
      </div>

      {/* Queue Table */}
      <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 z-10">
            <tr>
              <th className="py-2.5 px-4 w-12">#</th>
              <th className="py-2.5 px-4">SEQ</th>
              <th className="py-2.5 px-4">CID (Masked)</th>
              <th className="py-2.5 px-4">PP</th>
              <th className="py-2.5 px-4">สถานะ</th>
              <th className="py-2.5 px-4 text-center">ครั้งที่ส่ง</th>
              <th className="py-2.5 px-4 text-right">Latency</th>
              <th className="py-2.5 px-4">ผลลัพธ์ / สาเหตุ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  ไม่พบรายการ Batch JSON — กรุณาอัปโหลดไฟล์ JSON Array หรือโหลดจากแท็บตรวจแบบกลุ่ม
                </td>
              </tr>
            ) : (
              items.map((it) => (
                <tr key={it.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-slate-400">{it.index + 1}</td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#06444E] whitespace-nowrap">
                    {it.seq}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {it.cidMasked}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                    {it.itemCode}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    {it.status === 'success' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        สำเร็จ
                      </span>
                    ) : it.status === 'failed' ? (
                      <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                        <XCircle className="w-3.5 h-3.5" />
                        ไม่ผ่าน
                      </span>
                    ) : it.status === 'sending' || it.status === 'retrying' ? (
                      <span className="inline-flex items-center gap-1 text-[#06444E] font-semibold">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {it.status === 'retrying' ? 'กำลังส่งซ้ำ' : 'กำลังส่ง'}
                      </span>
                    ) : (
                      <span className="text-slate-500">รอส่ง</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-center font-mono tabular-nums text-slate-600">
                    {it.attempts}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {it.latencyMs !== undefined ? `${it.latencyMs}ms` : '-'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{it.message}</span>
                      {it.queuedToReject && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          อยู่ในคิวแก้ Reject
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
