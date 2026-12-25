import {
  AlertTriangle,
  BarChart3,
  BookmarkPlus,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Link2,
  MessageSquare,
  RotateCcw,
  Upload,
  XCircle,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  ClaimAuditRecord,
  RepRoundSummaryRecord,
  maskCid,
} from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';

export type RepOutcome = 'paid' | 'partial' | 'reject';

export interface RepReconcileRow {
  id: string;
  rowNumber: number;
  repNo: string;
  seq: string;
  cidRaw: string;
  cidMasked: string;
  dateServ: string;
  activityCode: string;
  diagCode: string;
  claimAmt: number;
  paidAmt: number;
  deniedAmt: number;
  outcome: RepOutcome;
  errorCode: string;
  rejectReason: string;
  matchedClaim?: ClaimAuditRecord;
}

interface RepReconcilePanelProps {
  existingClaims: ClaimAuditRecord[];
  onQueueRepRows: (rows: RepReconcileRow[]) => Promise<number>;
  onAskChatbot: (prompt: string) => void;
  onSaveRepRound?: (
    round: Omit<RepRoundSummaryRecord, 'id' | 'savedByUid' | 'savedByName' | 'updatedAtIso'>
  ) => Promise<void> | void;
}

const SAMPLE_REP_ROWS: Omit<RepReconcileRow, 'id' | 'matchedClaim'>[] = [
  {
    rowNumber: 1,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230088',
    cidRaw: '1103702441180',
    cidMasked: maskCid('1103702441180'),
    dateServ: '2026-11-23',
    activityCode: '30011',
    diagCode: 'Z348',
    claimAmt: 360,
    paidAmt: 360,
    deniedAmt: 0,
    outcome: 'paid',
    errorCode: '',
    rejectReason: 'อนุมัติจ่ายครบถ้วนตามประกาศ 1.8',
  },
  {
    rowNumber: 2,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230015',
    cidRaw: '1103701984511',
    cidMasked: maskCid('1103701984511'),
    dateServ: '2026-11-23',
    activityCode: '30011',
    diagCode: 'Z34.0',
    claimAmt: 360,
    paidAmt: 0,
    deniedAmt: 360,
    outcome: 'reject',
    errorCode: 'E-101 / C-301',
    rejectReason: 'วันที่เป็นปี พ.ศ. 2569 และ DIAGCODE Z34.0 มีจุดทศนิยม',
  },
  {
    rowNumber: 3,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230201',
    cidRaw: '3100900512346',
    cidMasked: maskCid('3100900512346'),
    dateServ: '2026-11-23',
    activityCode: '30021',
    diagCode: 'Z124',
    claimAmt: 350,
    paidAmt: 350,
    deniedAmt: 0,
    outcome: 'paid',
    errorCode: '',
    rejectReason: 'อนุมัติจ่ายครบถ้วน',
  },
  {
    rowNumber: 4,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230455',
    cidRaw: '1103702219983',
    cidMasked: maskCid('1103702219983'),
    dateServ: '2026-11-23',
    activityCode: '30015',
    diagCode: 'Z390',
    claimAmt: 280,
    paidAmt: 200,
    deniedAmt: 80,
    outcome: 'partial',
    errorCode: 'C-410',
    rejectReason: 'จ่ายเฉพาะค่าตรวจหลังคลอด 200 บาท · ตัดค่ายาไตรโฟรีน 80 บาทเนื่องจากขาด TMT 737390',
  },
  {
    rowNumber: 5,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230502',
    cidRaw: '2100800345610',
    cidMasked: maskCid('2100800345610'),
    dateServ: '2026-11-23',
    activityCode: '30051',
    diagCode: 'Z131',
    claimAmt: 150,
    paidAmt: 0,
    deniedAmt: 150,
    outcome: 'reject',
    errorCode: 'C-402',
    rejectReason: 'รหัส TMLT ไม่ครบ 6 หลัก (32210) และไม่พบผลตรวจ lab.RESULT',
  },
  {
    rowNumber: 6,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230618',
    cidRaw: '1101800774122',
    cidMasked: maskCid('1101800774122'),
    dateServ: '2026-11-23',
    activityCode: '30071',
    diagCode: 'Z301',
    claimAmt: 2500,
    paidAmt: 2500,
    deniedAmt: 0,
    outcome: 'paid',
    errorCode: '',
    rejectReason: 'อนุมัติจ่ายครบถ้วน (ฝังยาคุมกำเนิด)',
  },
  {
    rowNumber: 7,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230719',
    cidRaw: '3101200456789',
    cidMasked: maskCid('3101200456789'),
    dateServ: '2026-11-23',
    activityCode: '30053',
    diagCode: 'Z000',
    claimAmt: 250,
    paidAmt: 120,
    deniedAmt: 130,
    outcome: 'partial',
    errorCode: 'C-601',
    rejectReason: 'จ่าย ADL ผู้สูงอายุ 120 บาท · ตัดรายการวัคซีน 130 บาทเนื่องจากขาด LOT_NO / EXPIRE_DATE',
  },
  {
    rowNumber: 8,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230804',
    cidRaw: '3100501298766',
    cidMasked: maskCid('3100501298766'),
    dateServ: '2026-11-23',
    activityCode: '30025',
    diagCode: 'Z121',
    claimAmt: 90,
    paidAmt: 0,
    deniedAmt: 90,
    outcome: 'reject',
    errorCode: 'C-501',
    rejectReason: 'เบิกซ้ำในรอบสิทธิ FIT Test 2 ปี หรือ SEQ ซ้ำในรอบส่งเดียวกัน',
  },
  {
    rowNumber: 9,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230891',
    cidRaw: '1103703998129',
    cidMasked: maskCid('1103703998129'),
    dateServ: '2026-11-23',
    activityCode: '30005',
    diagCode: 'Z001',
    claimAmt: 100,
    paidAmt: 100,
    deniedAmt: 0,
    outcome: 'paid',
    errorCode: '',
    rejectReason: 'อนุมัติจ่ายครบถ้วน',
  },
  {
    rowNumber: 10,
    repNo: 'REP-6911-001',
    seq: 'NHSO256911230922',
    cidRaw: '1103701122901',
    cidMasked: maskCid('1103701122901'),
    dateServ: '2026-11-23',
    activityCode: '30012',
    diagCode: 'Z130',
    claimAmt: 200,
    paidAmt: 0,
    deniedAmt: 200,
    outcome: 'reject',
    errorCode: 'C-208',
    rejectReason: 'เพศชายเบิกคัดกรองธาลัสซีเมียคู่สมรสโดยไม่ระบุ prenatal.HUSBAND_CID และ PREGNANT_WOMEN_CID',
  },
];

function splitDelimitedLine(line: string, delimiter: ',' | '\t'): string[] {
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
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function decodeThaiFriendlyBuffer(buf: ArrayBuffer): string {
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(buf);
  if (!utf8Text.includes('\uFFFD')) {
    return utf8Text.replace(/^\uFEFF/, '');
  }
  try {
    return new TextDecoder('windows-874').decode(buf).replace(/^\uFEFF/, '');
  } catch {
    return utf8Text.replace(/^\uFEFF/, '');
  }
}

function pickField(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k].trim() !== '') {
      return row[k].trim();
    }
  }
  return '';
}

function normalizeOutcome(rawStatus: string, claimAmt: number, paidAmt: number, errorCode: string): RepOutcome {
  const up = rawStatus.toUpperCase();
  if (up.includes('REJECT') || up.includes('DENY') || up.includes('DENIED') || up.includes('FAIL') || up.includes('ไม่ผ่าน')) {
    return 'reject';
  }
  if (up.includes('PARTIAL') || up.includes('ตัดยอด') || up.includes('บางส่วน')) {
    return 'partial';
  }
  if (up.includes('PAID') || up.includes('PASS') || up.includes('APPROV') || up.includes('จ่ายครบ')) {
    if (claimAmt > 0 && paidAmt < claimAmt && paidAmt > 0) return 'partial';
    return 'paid';
  }
  if (claimAmt > 0) {
    if (paidAmt <= 0) return 'reject';
    if (paidAmt < claimAmt) return 'partial';
    return 'paid';
  }
  return errorCode ? 'reject' : 'paid';
}

function parseRepText(text: string): Omit<RepReconcileRow, 'id' | 'matchedClaim'>[] {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('ไฟล์ REP ไม่มีข้อมูล');
  }

  // Try JSON first
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const rawArr = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as Record<string, unknown>).items)
        ? ((parsed as Record<string, unknown>).items as unknown[])
        : Array.isArray((parsed as Record<string, unknown>).records)
          ? ((parsed as Record<string, unknown>).records as unknown[])
          : [parsed];

    return rawArr
      .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
      .map((obj, idx) => {
        const norm: Record<string, string> = {};
        for (const [k, v] of Object.entries(obj)) {
          norm[k.toUpperCase()] = String(v ?? '');
        }
        const seq = pickField(norm, ['SEQ', 'VN', 'VISIT_NO']) || `REP-${idx + 1}`;
        const cidRaw = pickField(norm, ['CID', 'PID', 'PERSON_ID']).replace(/\D/g, '');
        const claimAmt = Math.max(0, Number(pickField(norm, ['CLAIM_AMT', 'REQUEST_AMT', 'CHARGE_AMT', 'AMOUNT'])) || 0);
        const paidAmt = Math.max(0, Number(pickField(norm, ['PAID_AMT', 'APPROVED_AMT', 'COMPENSATE_AMT', 'PAY_AMT'])) || 0);
        const errorCode = pickField(norm, ['ERROR_CODE', 'ERR_CODE', 'REJECT_CODE']);
        const rawStatus = pickField(norm, ['REP_STATUS', 'STATUS', 'CLAIM_STATUS']);
        const outcome = normalizeOutcome(rawStatus, claimAmt, paidAmt, errorCode);
        const deniedAmt = Math.max(0, claimAmt - paidAmt);

        return {
          rowNumber: idx + 1,
          repNo: pickField(norm, ['REP_NO', 'BATCH_NO', 'STATEMENT_NO']) || 'REP-JSON',
          seq,
          cidRaw,
          cidMasked: maskCid(cidRaw),
          dateServ: pickField(norm, ['DATE_SERV', 'VSTDATE', 'SERV_DATE']) || '-',
          activityCode: pickField(norm, ['ITEM_CODE', 'PP_CODE', 'SERVICE_CODE', 'ACT_CODE']) || '-',
          diagCode: pickField(norm, ['DIAGCODE', 'PDX', 'ICD10']) || '-',
          claimAmt,
          paidAmt,
          deniedAmt,
          outcome,
          errorCode,
          rejectReason:
            pickField(norm, ['REJECT_REASON', 'REMARK', 'ERROR_MSG', 'MESSAGE']) ||
            (outcome === 'paid' ? 'อนุมัติจ่าย' : 'พบข้อผิดพลาดจาก สปสช.'),
        };
      });
  }

  // Delimited CSV / TSV
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('ไฟล์ REP CSV ต้องมีแถวหัวตารางและอย่างน้อย 1 แถวข้อมูล');
  }

  const delimiter: ',' | '\t' = lines[0].includes('\t') && !lines[0].includes(',') ? '\t' : ',';
  const headers = splitDelimitedLine(lines[0], delimiter).map((h) => h.toUpperCase());

  const rows: Omit<RepReconcileRow, 'id' | 'matchedClaim'>[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitDelimitedLine(lines[i], delimiter);
    const map: Record<string, string> = {};
    headers.forEach((h, idx) => {
      map[h] = cols[idx] ?? '';
    });

    const seq = pickField(map, ['SEQ', 'VN', 'VISIT_NO', 'เลขลำดับ']) || `REP-ROW-${i}`;
    const cidRaw = pickField(map, ['CID', 'PID', 'PERSON_ID', 'เลขบัตร']).replace(/\D/g, '');
    const claimAmt = Math.max(
      0,
      Number(pickField(map, ['CLAIM_AMT', 'REQUEST_AMT', 'CHARGE_AMT', 'AMOUNT', 'ยอดขอเบิก']).replace(/,/g, '')) || 0
    );
    const paidAmt = Math.max(
      0,
      Number(pickField(map, ['PAID_AMT', 'APPROVED_AMT', 'COMPENSATE_AMT', 'PAY_AMT', 'ยอดอนุมัติ']).replace(/,/g, '')) || 0
    );
    const errorCode = pickField(map, ['ERROR_CODE', 'ERR_CODE', 'REJECT_CODE', 'รหัสผิดพลาด']);
    const rawStatus = pickField(map, ['REP_STATUS', 'STATUS', 'CLAIM_STATUS', 'สถานะ']);
    const outcome = normalizeOutcome(rawStatus, claimAmt, paidAmt, errorCode);
    const deniedAmt = Math.max(0, claimAmt - paidAmt);

    rows.push({
      rowNumber: i,
      repNo: pickField(map, ['REP_NO', 'BATCH_NO', 'STATEMENT_NO', 'เลขที่REP']) || 'REP-IMPORT',
      seq,
      cidRaw,
      cidMasked: maskCid(cidRaw),
      dateServ: pickField(map, ['DATE_SERV', 'VSTDATE', 'SERV_DATE', 'วันที่รับบริการ']) || '-',
      activityCode: pickField(map, ['ITEM_CODE', 'PP_CODE', 'SERVICE_CODE', 'ACT_CODE', 'รหัสPP']) || '-',
      diagCode: pickField(map, ['DIAGCODE', 'PDX', 'ICD10', 'รหัสโรค']) || '-',
      claimAmt,
      paidAmt,
      deniedAmt,
      outcome,
      errorCode,
      rejectReason:
        pickField(map, ['REJECT_REASON', 'REMARK', 'ERROR_MSG', 'MESSAGE', 'สาเหตุ']) ||
        (outcome === 'paid' ? 'อนุมัติจ่าย' : 'รอตรวจสอบสาเหตุการตัดยอด'),
    });
  }
  return rows;
}

export default function RepReconcilePanel({
  existingClaims,
  onQueueRepRows,
  onAskChatbot,
  onSaveRepRound,
}: RepReconcilePanelProps) {
  const [rawRows, setRawRows] = useState<Omit<RepReconcileRow, 'id' | 'matchedClaim'>[]>(
    SAMPLE_REP_ROWS
  );
  const [sourceLabel, setSourceLabel] = useState('ตัวอย่าง Statement REP สปสช. (10 ราย · มี Paid/Partial/Reject)');
  const [roundMonthKey, setRoundMonthKey] = useState('2026-11');
  const [filterMode, setFilterMode] = useState<'all' | 'reject' | 'partial' | 'paid' | 'matched'>('all');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reconciledRows = useMemo<RepReconcileRow[]>(() => {
    return rawRows.map((row) => {
      const matchedClaim = existingClaims.find(
        (c) =>
          (c.seq && row.seq && c.seq.toUpperCase() === row.seq.toUpperCase()) ||
          (c.dateServ === row.dateServ &&
            c.activityCode.includes(row.activityCode) &&
            c.cidMasked === row.cidMasked)
      );
      return {
        ...row,
        id: `rep_${row.rowNumber}_${row.seq}`,
        matchedClaim,
      };
    });
  }, [rawRows, existingClaims]);

  const summary = useMemo(() => {
    const totalClaim = reconciledRows.reduce((s, r) => s + r.claimAmt, 0);
    const totalPaid = reconciledRows.reduce((s, r) => s + r.paidAmt, 0);
    const totalDenied = reconciledRows.reduce((s, r) => s + r.deniedAmt, 0);
    const paidCount = reconciledRows.filter((r) => r.outcome === 'paid').length;
    const partialCount = reconciledRows.filter((r) => r.outcome === 'partial').length;
    const rejectCount = reconciledRows.filter((r) => r.outcome === 'reject').length;
    const matchedCount = reconciledRows.filter((r) => Boolean(r.matchedClaim)).length;
    const payRate = totalClaim > 0 ? Math.round((totalPaid / totalClaim) * 100) : 0;

    const reasonMap = new Map<string, { code: string; count: number; deniedAmt: number }>();
    for (const r of reconciledRows) {
      if (r.outcome === 'paid') continue;
      const code = r.errorCode || 'ไม่ระบุรหัส';
      const cur = reasonMap.get(code);
      if (cur) {
        cur.count += 1;
        cur.deniedAmt += r.deniedAmt;
      } else {
        reasonMap.set(code, { code, count: 1, deniedAmt: r.deniedAmt });
      }
    }

    return {
      totalCount: reconciledRows.length,
      totalClaim,
      totalPaid,
      totalDenied,
      paidCount,
      partialCount,
      rejectCount,
      matchedCount,
      payRate,
      topRejectCodes: Array.from(reasonMap.values()).sort((a, b) => b.deniedAmt - a.deniedAmt),
    };
  }, [reconciledRows]);

  const filteredRows = useMemo(() => {
    if (filterMode === 'all') return reconciledRows;
    if (filterMode === 'matched') return reconciledRows.filter((r) => Boolean(r.matchedClaim));
    return reconciledRows.filter((r) => r.outcome === filterMode);
  }, [reconciledRows, filterMode]);

  const actionNeededRows = useMemo(
    () => reconciledRows.filter((r) => r.outcome !== 'paid'),
    [reconciledRows]
  );

  async function handleFileSelect(file: File) {
    setUploadError(null);
    setQueueNotice(null);
    try {
      const buf = await file.arrayBuffer();
      const text = decodeThaiFriendlyBuffer(buf);
      const parsed = parseRepText(text);
      if (parsed.length === 0) {
        throw new Error('ไม่พบข้อมูลรายการในไฟล์ REP นี้');
      }
      setRawRows(parsed);
      setSourceLabel(`${file.name} (${parsed.length} รายจากไฟล์ REP)`);
      const firstValidMonth = parsed.find((r) => /^\d{4}-\d{2}/.test(r.dateServ))?.dateServ.slice(0, 7);
      if (firstValidMonth) {
        setRoundMonthKey(firstValidMonth);
      }
      setFilterMode('all');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ REP ได้');
    }
  }

  function handleDownloadRepTemplate() {
    const headers = [
      'REP_NO',
      'SEQ',
      'CID',
      'DATE_SERV',
      'ITEM_CODE',
      'DIAGCODE',
      'CLAIM_AMT',
      'PAID_AMT',
      'REP_STATUS',
      'ERROR_CODE',
      'REJECT_REASON',
    ];
    const rows = SAMPLE_REP_ROWS.slice(0, 4).map((r) => [
      r.repNo,
      r.seq,
      r.cidRaw,
      r.dateServ,
      r.activityCode,
      r.diagCode,
      r.claimAmt,
      r.paidAmt,
      r.outcome.toUpperCase(),
      r.errorCode,
      r.rejectReason,
    ]);
    downloadCsv('13plus-rep-template.csv', headers, rows);
  }

  function handleExportReconcileCsv() {
    const headers = [
      'REP_NO',
      'SEQ',
      'CID (ปกปิด)',
      'วันที่รับบริการ',
      'รหัส PP',
      'ICD-10',
      'สถานะ REP',
      'ยอดขอเบิก (บาท)',
      'ยอดอนุมัติจ่าย (บาท)',
      'ยอดถูกตัด/ค้าง (บาท)',
      'รหัส Error',
      'สาเหตุ',
      'สถานะจับคู่คิวติดตาม',
    ];
    const rows = reconciledRows.map((r) => [
      r.repNo,
      r.seq,
      r.cidMasked,
      r.dateServ,
      r.activityCode,
      r.diagCode,
      r.outcome === 'paid' ? 'จ่ายครบ' : r.outcome === 'partial' ? 'จ่ายบางส่วน' : 'ถูก Reject',
      r.claimAmt,
      r.paidAmt,
      r.deniedAmt,
      r.errorCode || '-',
      r.rejectReason,
      r.matchedClaim ? `จับคู่คิวเดิม (${r.matchedClaim.status})` : 'รายการใหม่',
    ]);
    downloadCsv('13plus-rep-reconcile-report.csv', headers, rows);
  }

  async function handleQueueRows(rowsToQueue: RepReconcileRow[]) {
    if (rowsToQueue.length === 0) return;
    setBusy(true);
    setQueueNotice(null);
    try {
      const processed = await onQueueRepRows(rowsToQueue);
      setQueueNotice(`จับคู่และนำเข้าคิวติดตามแก้ Reject สำเร็จ ${processed} รายการ`);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMonthlyRound() {
    if (!onSaveRepRound || reconciledRows.length === 0) return;
    setBusy(true);
    setQueueNotice(null);
    try {
      const topCodesStr = summary.topRejectCodes
        .slice(0, 4)
        .map((c) => `${c.code} (${c.count})`)
        .join(', ');
      await onSaveRepRound({
        repNo: reconciledRows[0]?.repNo || 'REP-BATCH',
        monthKey: /^\d{4}-\d{2}$/.test(roundMonthKey) ? roundMonthKey : '2026-11',
        sourceName: sourceLabel,
        totalCount: summary.totalCount,
        paidCount: summary.paidCount,
        partialCount: summary.partialCount,
        rejectCount: summary.rejectCount,
        totalClaimAmt: summary.totalClaim,
        totalPaidAmt: summary.totalPaid,
        totalDeniedAmt: summary.totalDenied,
        topRejectCodes: topCodesStr || '-',
      });
      setQueueNotice(`บันทึกรอบ REP เดือน ${roundMonthKey} ลงประวัติแดชบอร์ดรายเดือนเรียบร้อย`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Import & Action Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 border-2 border-dashed border-slate-300 rounded-xl p-5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#06444E] text-white flex items-center justify-center shrink-0">
              <FileUp className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900">
                นำเข้าไฟล์ REP ตอบกลับจาก สปสช. (CSV / TSV / JSON)
              </div>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                รองรับทั้ง UTF-8 และ TIS-620/Windows-874 · กำลังแสดง:{' '}
                <span className="font-medium text-[#06444E]">{sourceLabel}</span>
              </p>
              {uploadError && (
                <p className="text-xs text-red-700 font-medium mt-1">{uploadError}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileSelect(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เลือกไฟล์ REP</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadRepTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เทมเพลต REP</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRawRows(SAMPLE_REP_ROWS);
                setSourceLabel('ตัวอย่าง Statement REP สปสช. (10 ราย · มี Paid/Partial/Reject)');
                setRoundMonthKey('2026-11');
                setUploadError(null);
                setQueueNotice(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>โหลดตัวอย่าง</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 flex flex-col justify-between gap-3 no-print">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#06444E]">
                จับคู่เข้าคิวงาน &amp; บันทึกรอบ REP รายเดือน
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                จับคู่จาก SEQ ส่งแก้ Reject และบันทึกยอดสรุปลงกราฟรายเดือนของหน่วยบริการ
              </p>
            </div>
            <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
              <span>เดือน:</span>
              <input
                type="month"
                value={roundMonthKey}
                onChange={(e) => setRoundMonthKey(e.target.value)}
                className="px-2 py-1 text-xs font-mono border border-slate-200 rounded-md bg-slate-50"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || actionNeededRows.length === 0}
              onClick={() => void handleQueueRows(actionNeededRows)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ส่งเคสถูกตัดเข้าคิว ({actionNeededRows.length})</span>
            </button>
            {onSaveRepRound && (
              <button
                type="button"
                disabled={busy || reconciledRows.length === 0}
                onClick={() => void handleSaveMonthlyRound()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#06444E]/35 bg-[#06444E]/5 hover:bg-[#06444E]/10 text-[#06444E] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>บันทึกลงประวัติรายเดือน</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportReconcileCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ส่งออก .csv</span>
            </button>
          </div>
          {queueNotice && (
            <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
              {queueNotice}
            </div>
          )}
        </div>
      </div>

      {/* KPI Dashboard + Top Reject Reasons */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-900">
              สรุปยอดเงินเทียบ REP สปสช. ({summary.totalCount} รายการ)
            </div>
            <span className="text-xs font-mono font-bold text-[#06444E] tabular-nums">
              อัตราอนุมัติจ่าย {summary.payRate}% · จับคู่คิวเดิม {summary.matchedCount} ราย
            </span>
          </div>

          <div className="w-full h-2.5 rounded-lg bg-slate-100 overflow-hidden flex">
            <div
              className="bg-emerald-600 transition-all duration-300"
              style={{
                width: `${summary.totalClaim > 0 ? (summary.totalPaid / summary.totalClaim) * 100 : 0}%`,
              }}
            />
            <div
              className="bg-red-500 transition-all duration-300"
              style={{
                width: `${summary.totalClaim > 0 ? (summary.totalDenied / summary.totalClaim) * 100 : 0}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#F8FAFB] border border-slate-200">
              <div className="text-xs text-slate-500">ยอดขอเบิกรวม</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {summary.totalClaim.toLocaleString('th-TH')}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">บาท</div>
            </div>

            <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
              <div className="text-xs text-emerald-800">อนุมัติจ่ายจริง</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-900 mt-1">
                {summary.totalPaid.toLocaleString('th-TH')}
              </div>
              <div className="text-xs text-emerald-700 mt-0.5">
                จ่ายครบ {summary.paidCount} ราย
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-red-50/70 border border-red-200">
              <div className="text-xs text-red-800">ถูกตัดยอด / Reject</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-red-900 mt-1">
                {summary.totalDenied.toLocaleString('th-TH')}
              </div>
              <div className="text-xs text-red-700 mt-0.5">
                Reject {summary.rejectCount} · บางส่วน {summary.partialCount}
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#06444E]/5 border border-[#06444E]/20">
              <div className="text-xs text-[#06444E]">จับคู่กับคิวในระบบ</div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#06444E] mt-1">
                {summary.matchedCount}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                จาก {summary.totalCount} รายใน REP
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">
                รหัส Reject ที่ทำให้เสียรายได้สูงสุด
              </div>
              {summary.topRejectCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onAskChatbot(
                      `จากไฟล์ REP สปสช. มียอดถูกตัดรวม ${summary.totalDenied.toLocaleString('th-TH')} บาท จากรหัส Error ต่อไปนี้:\n${summary.topRejectCodes
                        .map((e) => `- ${e.code}: ${e.count} ราย (ยอดถูกตัด ${e.deniedAmt} บาท)`)
                        .join('\n')}\nช่วยแนะนำลำดับการแก้ไขใน HIS และการส่งทวงสิทธิ์ (Resubmit) ให้ได้เงินคืนครบหน่อยครับ`
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#06444E] hover:underline cursor-pointer no-print"
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ถาม AI แก้ทั้งล็อต</span>
                </button>
              )}
            </div>

            {summary.topRejectCodes.length === 0 ? (
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>ได้รับอนุมัติจ่ายครบ 100% ไม่มีรายการถูก Reject</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.topRejectCodes.slice(0, 5).map((item) => {
                  const pct =
                    summary.totalDenied > 0
                      ? Math.round((item.deniedAmt / summary.totalDenied) * 100)
                      : 0;
                  return (
                    <div key={item.code} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-900">
                          {item.code}
                        </span>
                        <span className="font-mono tabular-nums text-red-700 font-semibold">
                          {item.count} ราย · -{item.deniedAmt.toLocaleString('th-TH')} ฿ ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-red-500 rounded"
                          style={{ width: `${Math.max(pct, 8)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* REP Table */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#F8FAFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm font-bold text-slate-900">
            รายละเอียดการเทียบยอดจ่ายราย Visit ({filteredRows.length} รายการ)
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 rounded-lg no-print">
            {(
              [
                { id: 'all', label: `ทั้งหมด (${summary.totalCount})` },
                { id: 'reject', label: `ถูก Reject (${summary.rejectCount})` },
                { id: 'partial', label: `จ่ายบางส่วน (${summary.partialCount})` },
                { id: 'paid', label: `จ่ายครบ (${summary.paidCount})` },
                { id: 'matched', label: `จับคู่คิวเดิม (${summary.matchedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md tabular-nums cursor-pointer transition-colors ${
                  filterMode === tab.id
                    ? 'bg-white text-[#06444E] font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">SEQ / REP</th>
                <th className="py-3 px-4">บริการ / CID</th>
                <th className="py-3 px-4">สถานะจ่าย</th>
                <th className="py-3 px-4 text-right">ขอเบิก</th>
                <th className="py-3 px-4 text-right">จ่ายจริง</th>
                <th className="py-3 px-4 text-right">ถูกตัด</th>
                <th className="py-3 px-4">สาเหตุ / การจับคู่</th>
                <th className="py-3 px-4 text-right no-print">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                  <td className="py-3 px-4">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {row.seq}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                      {row.repNo} · {row.dateServ}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-mono text-xs font-semibold text-[#06444E]">
                      PP {row.activityCode} · {row.diagCode}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {row.cidMasked}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {row.outcome === 'reject' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        ถูก Reject
                      </span>
                    ) : row.outcome === 'partial' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        จ่ายบางส่วน
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        จ่ายครบ
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums text-slate-700 whitespace-nowrap">
                    {row.claimAmt.toLocaleString('th-TH')}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums font-semibold text-emerald-800 whitespace-nowrap">
                    {row.paidAmt.toLocaleString('th-TH')}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-right tabular-nums font-semibold text-red-700 whitespace-nowrap">
                    {row.deniedAmt > 0 ? `-${row.deniedAmt.toLocaleString('th-TH')}` : '0'}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 max-w-sm">
                    <div className="space-y-1">
                      {row.errorCode && (
                        <span className="font-mono font-semibold text-red-800 mr-1.5">
                          [{row.errorCode}]
                        </span>
                      )}
                      <span>{row.rejectReason}</span>
                      {row.matchedClaim && (
                        <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#06444E] bg-[#06444E]/8 px-2 py-0.5 rounded ml-1">
                          <Link2 className="w-3 h-3" />
                          <span>ตรงกับคิวเดิม ({row.matchedClaim.status})</span>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                    <div className="inline-flex items-center gap-1.5">
                      {row.outcome !== 'paid' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQueueRows([row])}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:border-[#06444E] hover:text-[#06444E] text-slate-700 cursor-pointer"
                          >
                            <BookmarkPlus className="w-3 h-3" aria-hidden="true" />
                            <span>เข้าคิวแก้</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAskChatbot(
                                `เคสจาก REP สปสช. SEQ=${row.seq}, PP=${row.activityCode}, ICD-10=${row.diagCode}, รหัส Error=${row.errorCode || 'ไม่ระบุ'} ถูกตัดยอด ${row.deniedAmt} บาท ด้วยสาเหตุ "${row.rejectReason}" ต้องแก้ไขใน HIS และสร้าง JSON 13Plus ที่ถูกต้องอย่างไรครับ?`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#06444E]/8 hover:bg-[#06444E]/15 text-[#06444E] cursor-pointer"
                          >
                            <MessageSquare className="w-3 h-3" aria-hidden="true" />
                            <span>ถาม AI</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
