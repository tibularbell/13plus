import {
  AlertTriangle,
  ArrowRightLeft,
  BookmarkPlus,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  MessageSquare,
  Printer,
  RotateCcw,
  Upload,
  Wand2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { BATCH_VALIDATION_SAMPLE, PP_ACTIVITIES } from '../data/ppGuideData';
import {
  ClaimAuditRecord,
  HisCodeMappingRecord,
  HisMappingCodeType,
  maskCid,
} from '../services/workspaceSync';
import { downloadCsv, downloadJson } from '../utils/exportHelpers';
import HisCodeMappingPanel, { DEFAULT_HIS_CODE_MAPPINGS } from './HisCodeMappingPanel';
import { validate13PlusPayload } from './JsonValidatorSection';

interface BatchValidatorPanelProps {
  onOpenSingleRecord: (jsonText: string) => void;
  onAskChatbot: (prompt: string) => void;
  onSaveClaimToTracker?: (
    payloadJson: string,
    summary: string,
    errorCount: number,
    warningCount: number
  ) => void;
  historicalClaims?: ClaimAuditRecord[];
  hisMappings?: HisCodeMappingRecord[];
  onSaveHisMapping?: (entry: {
    id?: string;
    hisCode: string;
    codeType: HisMappingCodeType;
    hisName: string;
    standardCode: string;
  }) => Promise<void> | void;
  onDeleteHisMapping?: (id: string) => Promise<void> | void;
  controlledBatchJsonText?: string;
  onChangeControlledBatchJsonText?: (next: string) => void;
  onOpenOpportunityScanner?: () => void;
  opportunitySummary?: { count: number; baht: number };
}

const PP_QUOTA_RULES: Record<
  string,
  { windowMonths: number; maxCount: number; ruleLabel: string }
> = {
  '30025': { windowMonths: 24, maxCount: 1, ruleLabel: 'FIT Test 1 ครั้ง / 2 ปี' },
  '30021': { windowMonths: 60, maxCount: 1, ruleLabel: 'HPV DNA 1 ครั้ง / 5 ปี' },
  '30022': { windowMonths: 60, maxCount: 1, ruleLabel: 'Pap Smear / VIA 1 ครั้ง / 5 ปี' },
  '30015': { windowMonths: 9, maxCount: 1, ruleLabel: 'ตรวจหลังคลอด 1 ครั้ง / การตั้งครรภ์' },
  '30013': { windowMonths: 9, maxCount: 1, ruleLabel: 'อัลตราซาวด์ ANC 1 ครั้ง / การตั้งครรภ์' },
  '30071': { windowMonths: 36, maxCount: 1, ruleLabel: 'ฝังยาคุมกำเนิด 1 ครั้ง / 3 ปี' },
  '30051': { windowMonths: 12, maxCount: 1, ruleLabel: 'คัดกรองเบาหวาน/ความดัน 1 ครั้ง / ปี' },
  '30053': { windowMonths: 12, maxCount: 1, ruleLabel: 'ประเมิน ADL ผู้สูงอายุ 1 ครั้ง / ปี' },
  '30054': { windowMonths: 12, maxCount: 1, ruleLabel: 'วัคซีนไข้หวัดใหญ่กลุ่มเสี่ยง 1 เข็ม / ปี' },
  '30005': { windowMonths: 12, maxCount: 1, ruleLabel: 'ยาน้ำเสริมธาตุเหล็กเด็ก 1 รอบ / ปี' },
  '30011': { windowMonths: 10, maxCount: 8, ruleLabel: 'ฝากครรภ์ ANC สูงสุด 8 ครั้ง / ครรภ์' },
};

function monthsAbsBetweenIso(a: string, b: string): number | null {
  const mA = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a.trim());
  const mB = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b.trim());
  if (!mA || !mB) return null;
  const dtA = new Date(`${mA[1]}-${mA[2]}-${mA[3]}T00:00:00Z`).getTime();
  const dtB = new Date(`${mB[1]}-${mB[2]}-${mB[3]}T00:00:00Z`).getTime();
  if (Number.isNaN(dtA) || Number.isNaN(dtB)) return null;
  return Math.abs(dtA - dtB) / (1000 * 60 * 60 * 24 * 30.4375);
}

type StatusFilter = 'all' | 'pass' | 'error' | 'warning';

function isBuddhistYearStr(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
  if (!match) return false;
  return Number(match[1]) >= 2400;
}

function toCeIsoDate(val: string): string {
  const [y, m, d] = val.trim().split('-');
  return `${Number(y) - 543}-${m}-${d}`;
}

export function autoFix13PlusObject(rawObj: Record<string, unknown>): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(rawObj)) as Record<string, unknown>;

  if (clone.personal && typeof clone.personal === 'object') {
    const p = clone.personal as Record<string, unknown>;
    if (typeof p.CID === 'string') {
      p.CID = p.CID.replace(/\D/g, '');
    }
    if (typeof p.BIRTH === 'string' && isBuddhistYearStr(p.BIRTH)) {
      p.BIRTH = toCeIsoDate(p.BIRTH);
    }
  }

  const opd = clone.opd as Record<string, unknown> | undefined;
  let opdSeq = '';
  if (opd && typeof opd === 'object') {
    opdSeq = String(opd.SEQ ?? '').trim();
    if (typeof opd.DATE_SERV === 'string' && isBuddhistYearStr(opd.DATE_SERV)) {
      opd.DATE_SERV = toCeIsoDate(opd.DATE_SERV);
    }
  }

  if (clone.prenatal && typeof clone.prenatal === 'object') {
    const pr = clone.prenatal as Record<string, unknown>;
    if (typeof pr.PREGNANT_WOMEN_CID === 'string') {
      pr.PREGNANT_WOMEN_CID = pr.PREGNANT_WOMEN_CID.replace(/\D/g, '');
    }
    if (typeof pr.LMP === 'string' && isBuddhistYearStr(pr.LMP)) {
      pr.LMP = toCeIsoDate(pr.LMP);
    }
    if (typeof pr.EDC === 'string' && isBuddhistYearStr(pr.EDC)) {
      pr.EDC = toCeIsoDate(pr.EDC);
    }
    if (opdSeq && pr.SEQ !== opdSeq) {
      pr.SEQ = opdSeq;
    }
  }

  if (Array.isArray(clone.diagnosis)) {
    for (const item of clone.diagnosis as Array<Record<string, unknown>>) {
      if (typeof item.DIAGCODE === 'string') {
        item.DIAGCODE = item.DIAGCODE.replace(/\./g, '').toUpperCase();
      }
      if (opdSeq && item.SEQ !== opdSeq) {
        item.SEQ = opdSeq;
      }
    }
  }

  if (Array.isArray(clone.charge_item)) {
    for (const item of clone.charge_item as Array<Record<string, unknown>>) {
      if (!String(item.CODESYS ?? '').trim() && String(item.ITEM_CODE ?? '').startsWith('300')) {
        item.CODESYS = 'NHSO_PP';
      }
      if (opdSeq && item.SEQ !== opdSeq) {
        item.SEQ = opdSeq;
      }
    }
  }

  for (const childKey of ['lab', 'drug', 'procedure', 'specialpp', 'vaccine']) {
    if (Array.isArray(clone[childKey])) {
      for (const item of clone[childKey] as Array<Record<string, unknown>>) {
        if (opdSeq && item.SEQ !== opdSeq) {
          item.SEQ = opdSeq;
        }
      }
    }
  }

  return clone;
}

function parseCsvLine(line: string): string[] {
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
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function applyHisMappingsToRecord(
  rawObj: Record<string, unknown>,
  mappings: HisCodeMappingRecord[]
): { record: Record<string, unknown>; convertedCount: number } {
  if (mappings.length === 0) return { record: rawObj, convertedCount: 0 };
  const clone = JSON.parse(JSON.stringify(rawObj)) as Record<string, unknown>;
  let convertedCount = 0;

  if (Array.isArray(clone.lab)) {
    for (const lab of clone.lab as Array<Record<string, unknown>>) {
      const candidate = String(lab.TMLT_CODE ?? lab.HIS_LAB_CODE ?? '').trim();
      if (!candidate) continue;
      const hit = mappings.find(
        (m) => m.codeType === 'lab' && m.hisCode.toUpperCase() === candidate.toUpperCase()
      );
      if (hit && hit.standardCode !== candidate) {
        lab.TMLT_CODE = hit.standardCode;
        delete lab.HIS_LAB_CODE;
        convertedCount += 1;
      }
    }
  }

  if (Array.isArray(clone.drug)) {
    for (const dr of clone.drug as Array<Record<string, unknown>>) {
      const candidate = String(dr.TMT_CODE ?? dr.HIS_DRUG_CODE ?? '').trim();
      if (!candidate) continue;
      const hit = mappings.find(
        (m) => m.codeType === 'drug' && m.hisCode.toUpperCase() === candidate.toUpperCase()
      );
      if (hit && hit.standardCode !== candidate) {
        dr.TMT_CODE = hit.standardCode;
        delete dr.HIS_DRUG_CODE;
        convertedCount += 1;
      }
    }
  }

  if (Array.isArray(clone.charge_item)) {
    for (const ch of clone.charge_item as Array<Record<string, unknown>>) {
      const candidate = String(ch.ITEM_CODE ?? '').trim();
      if (!candidate) continue;
      const hit = mappings.find(
        (m) => m.codeType === 'pp' && m.hisCode.toUpperCase() === candidate.toUpperCase()
      );
      if (hit && hit.standardCode !== candidate) {
        ch.ITEM_CODE = hit.standardCode;
        const act = PP_ACTIVITIES.find((a) => a.nhsoCode === hit.standardCode);
        if (act) {
          if (!ch.CSMBS_CODE) ch.CSMBS_CODE = act.csmbsCode;
          if (!ch.BILLGRCS) ch.BILLGRCS = act.billgrcs;
        }
        convertedCount += 1;
      }
    }
  }

  return { record: clone, convertedCount };
}

function convertCsvTo13PlusRecords(
  csvText: string,
  mappings: HisCodeMappingRecord[]
): { records: Array<Record<string, unknown>>; mappedCount: number } {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error('ไฟล์ CSV ต้องมีอย่างน้อย 1 แถวหัวตารางและ 1 แถวข้อมูล');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toUpperCase());
  const records: Array<Record<string, unknown>> = [];
  let mappedCount = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });

    const seq = row.SEQ || `CSV-${String(i).padStart(4, '0')}`;
    const rawItemCode = (row.PP_CODE || row.ITEM_CODE || row.HIS_PP_CODE || '30011').trim();
    const ppHit = mappings.find(
      (m) => m.codeType === 'pp' && m.hisCode.toUpperCase() === rawItemCode.toUpperCase()
    );
    const itemCode = ppHit ? ppHit.standardCode : rawItemCode;
    if (ppHit) mappedCount += 1;

    const matchedAct = PP_ACTIVITIES.find((a) => a.nhsoCode === itemCode);

    const payload: Record<string, unknown> = {
      personal: {
        CID: row.CID || '',
        BIRTH: row.BIRTH || '',
        SEX: row.SEX || '',
      },
      opd: {
        SEQ: seq,
        DATE_SERV: row.DATE_SERV || '',
        CLINIC: row.CLINIC || '0100',
        ...(row.AUTHEN_CODE ? { AUTHEN_CODE: row.AUTHEN_CODE } : {}),
      },
      diagnosis: [
        {
          SEQ: seq,
          DIAGTYPE: '1',
          DIAGCODE: row.DIAGCODE || '',
        },
      ],
      charge_item: [
        {
          SEQ: seq,
          ITEM_CODE: itemCode,
          CSMBS_CODE: row.CSMBS_CODE || matchedAct?.csmbsCode || '',
          CODESYS: row.CODESYS || matchedAct?.codesys || 'NHSO_PP',
          BILLGRCS: row.BILLGRCS || matchedAct?.billgrcs || '12',
          QTY: Number(row.QTY || 1),
          AMOUNT: Number(row.AMOUNT || matchedAct?.estimatedRateBaht || 0),
        },
      ],
    };

    if (row.LMP || row.GA_WEEK || row.GRAVIDA) {
      payload.prenatal = {
        SEQ: seq,
        PREGNANT_WOMEN_CID: row.CID || '',
        GRAVIDA: row.GRAVIDA || '1',
        GA_WEEK: row.GA_WEEK || '',
        LMP: row.LMP || '',
        EDC: row.EDC || '',
      };
    }

    const rawLabCode = (row.TMLT_CODE || row.HIS_LAB_CODE || row.LAB_CODE || '').trim();
    if (rawLabCode || row.LAB_RESULT) {
      const labHit = rawLabCode
        ? mappings.find(
            (m) => m.codeType === 'lab' && m.hisCode.toUpperCase() === rawLabCode.toUpperCase()
          )
        : undefined;
      if (labHit) mappedCount += 1;
      payload.lab = [
        {
          SEQ: seq,
          TMLT_CODE: labHit ? labHit.standardCode : rawLabCode,
          RESULT: row.LAB_RESULT || row.RESULT || '',
        },
      ];
    }

    const rawDrugCode = (row.TMT_CODE || row.HIS_DRUG_CODE || row.DRUG_CODE || row.DIDSTD || '').trim();
    if (rawDrugCode) {
      const drugHit = mappings.find(
        (m) => m.codeType === 'drug' && m.hisCode.toUpperCase() === rawDrugCode.toUpperCase()
      );
      if (drugHit) mappedCount += 1;
      payload.drug = [
        {
          SEQ: seq,
          TMT_CODE: drugHit ? drugHit.standardCode : rawDrugCode,
          AMOUNT: Number(row.DRUG_AMOUNT || 1),
          UNIT: row.DRUG_UNIT || 'TAB',
        },
      ];
    }

    records.push(payload);
  }

  return { records, mappedCount };
}

function estimateRecordBaht(record: Record<string, unknown>): number {
  if (!Array.isArray(record.charge_item)) return 0;
  let sum = 0;
  for (const item of record.charge_item as Array<Record<string, unknown>>) {
    const amount = Number(item.AMOUNT);
    if (!Number.isNaN(amount) && amount > 0) {
      sum += amount;
      continue;
    }
    const itemCode = String(item.ITEM_CODE ?? '').trim();
    const qty = Number(item.QTY) || 1;
    const matched = PP_ACTIVITIES.find((a) => a.nhsoCode === itemCode);
    if (matched) {
      sum += matched.estimatedRateBaht * qty;
    }
  }
  return sum;
}

export default function BatchValidatorPanel({
  onOpenSingleRecord,
  onAskChatbot,
  onSaveClaimToTracker,
  historicalClaims = [],
  hisMappings,
  onSaveHisMapping,
  onDeleteHisMapping,
  controlledBatchJsonText,
  onChangeControlledBatchJsonText,
  onOpenOpportunityScanner,
  opportunitySummary,
}: BatchValidatorPanelProps) {
  const [internalRecords, setInternalRecords] =
    useState<Array<Record<string, unknown>>>(BATCH_VALIDATION_SAMPLE);
  const [sourceLabel, setSourceLabel] = useState('ชุดข้อมูลตัวอย่าง สปสช. 1.8 (9 ราย · รวมเคสซ้ำ)');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);
  const [showMappingPanel, setShowMappingPanel] = useState(false);
  const [fallbackMappings, setFallbackMappings] = useState<HisCodeMappingRecord[]>(
    DEFAULT_HIS_CODE_MAPPINGS
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const records = useMemo<Array<Record<string, unknown>>>(() => {
    if (controlledBatchJsonText === undefined) return internalRecords;
    try {
      const parsed = JSON.parse(controlledBatchJsonText.trim());
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')
        );
      }
      if (parsed && typeof parsed === 'object') {
        return [parsed as Record<string, unknown>];
      }
    } catch {
      // fallback to internal records
    }
    return internalRecords;
  }, [controlledBatchJsonText, internalRecords]);

  function setRecords(
    updater:
      | Array<Record<string, unknown>>
      | ((prev: Array<Record<string, unknown>>) => Array<Record<string, unknown>>)
  ) {
    const next = typeof updater === 'function' ? updater(records) : updater;
    setInternalRecords(next);
    if (onChangeControlledBatchJsonText) {
      onChangeControlledBatchJsonText(JSON.stringify(next, null, 2));
    }
  }

  const effectiveMappings = hisMappings ?? fallbackMappings;

  const auditedRows = useMemo(() => {
    // Pre-pass: detect duplicate SEQ, duplicate same-day CID + ITEM_CODE, and cross-date quota inside the batch
    const seqMap = new Map<string, number[]>();
    const claimKeyMap = new Map<string, number[]>();
    const cidItemHistoryInBatch = new Map<string, { rowNo: number; dateServ: string }[]>();

    records.forEach((rec, idx) => {
      const personal = (rec.personal ?? {}) as Record<string, unknown>;
      const opd = (rec.opd ?? {}) as Record<string, unknown>;
      const seqVal = String(opd.SEQ ?? '').trim();
      const cidDigits = String(personal.CID ?? '').replace(/\D/g, '');
      const dateServ = String(opd.DATE_SERV ?? '').trim();
      const charge0 = Array.isArray(rec.charge_item)
        ? ((rec.charge_item[0] ?? {}) as Record<string, unknown>)
        : {};
      const itemCode = String(charge0.ITEM_CODE ?? '').trim();

      if (seqVal) {
        const list = seqMap.get(seqVal) ?? [];
        list.push(idx + 1);
        seqMap.set(seqVal, list);
      }

      if (cidDigits.length === 13 && dateServ && itemCode) {
        const claimKey = `${cidDigits}|${dateServ}|${itemCode}`;
        const list = claimKeyMap.get(claimKey) ?? [];
        list.push(idx + 1);
        claimKeyMap.set(claimKey, list);

        const cidItemKey = `${cidDigits}|${itemCode}`;
        const qList = cidItemHistoryInBatch.get(cidItemKey) ?? [];
        qList.push({ rowNo: idx + 1, dateServ });
        cidItemHistoryInBatch.set(cidItemKey, qList);
      }
    });

    return records.map((rec, idx) => {
      const validation = validate13PlusPayload(JSON.stringify(rec));
      const errors = [...validation.issues.filter((i) => i.severity === 'error')];
      const warnings = [...validation.issues.filter((i) => i.severity === 'warning')];

      const personal = (rec.personal ?? {}) as Record<string, unknown>;
      const opd = (rec.opd ?? {}) as Record<string, unknown>;
      const diag0 = Array.isArray(rec.diagnosis)
        ? ((rec.diagnosis[0] ?? {}) as Record<string, unknown>)
        : {};
      const charge0 = Array.isArray(rec.charge_item)
        ? ((rec.charge_item[0] ?? {}) as Record<string, unknown>)
        : {};

      const seqVal = String(opd.SEQ ?? '').trim();
      const cidDigits = String(personal.CID ?? '').replace(/\D/g, '');
      const cidMaskedVal = cidDigits.length === 13 ? maskCid(cidDigits) : '';
      const dateServ = String(opd.DATE_SERV ?? '').trim();
      const itemCode = String(charge0.ITEM_CODE ?? '').trim();

      const dupSeqRows = seqVal ? seqMap.get(seqVal) ?? [] : [];
      if (dupSeqRows.length > 1) {
        const others = dupSeqRows.filter((n) => n !== idx + 1).join(', ');
        errors.unshift({
          id: `dup-seq-${idx}`,
          severity: 'error',
          path: 'opd.SEQ',
          title: 'พบเลข SEQ ซ้ำภายในไฟล์เดียวกัน',
          detail: `เลข SEQ "${seqVal}" ซ้ำกับรายการลำดับที่ ${others} (ระบบ 13Plus จะ Reject ด้วยเบิกซ้ำ)`,
        });
      }

      const claimKey =
        cidDigits.length === 13 && dateServ && itemCode ? `${cidDigits}|${dateServ}|${itemCode}` : '';
      const dupClaimRows = claimKey ? claimKeyMap.get(claimKey) ?? [] : [];
      if (dupClaimRows.length > 1) {
        const others = dupClaimRows.filter((n) => n !== idx + 1).join(', ');
        errors.unshift({
          id: `dup-claim-${idx}`,
          severity: 'error',
          path: 'charge_item[0].ITEM_CODE',
          title: 'พบการเบิกกิจกรรมซ้ำคนเดิมในวันเดียวกัน',
          detail: `CID ${cidDigits} เบิกรหัส ${itemCode} วันที่ ${dateServ} ซ้ำกับลำดับที่ ${others}`,
        });
      }

      // Cross-date frequency quota check within the same batch
      const quotaRule = PP_QUOTA_RULES[itemCode];
      if (quotaRule && cidDigits.length === 13 && dateServ) {
        const batchOccurrences = cidItemHistoryInBatch.get(`${cidDigits}|${itemCode}`) ?? [];
        const withinWindowInBatch = batchOccurrences.filter((occ) => {
          if (occ.rowNo === idx + 1) return false;
          if (occ.dateServ === dateServ) return false; // already flagged by dup-claim
          const diffM = monthsAbsBetweenIso(dateServ, occ.dateServ);
          return diffM !== null && diffM <= quotaRule.windowMonths;
        });
        if (withinWindowInBatch.length + 1 > quotaRule.maxCount) {
          errors.unshift({
            id: `batch-quota-${idx}`,
            severity: 'error',
            path: 'charge_item[0].ITEM_CODE',
            title: `เกินโควตาความถี่ในไฟล์ Batch (${quotaRule.ruleLabel})`,
            detail: `CID ${cidMaskedVal} เบิกรหัส ${itemCode} เกินโควตาในรอบ ${quotaRule.windowMonths} เดือนร่วมกับแถวที่ ${withinWindowInBatch
              .map((o) => `#${o.rowNo} (${o.dateServ})`)
              .join(', ')}`,
          });
        }
      }

      // Cross-period check against historical saved/cloud claims
      let hitCrossPeriod = false;
      if (cidMaskedVal && dateServ && itemCode && historicalClaims.length > 0) {
        const matchedHist = historicalClaims.filter((h) => {
          if (h.seq && seqVal && h.seq === seqVal) return false;
          if (h.cidMasked !== cidMaskedVal) return false;
          const actList = h.activityCode.split(',').map((s) => s.trim());
          return actList.includes(itemCode);
        });

        const sameDayHist = matchedHist.find((h) => h.dateServ === dateServ);
        if (sameDayHist) {
          hitCrossPeriod = true;
          errors.unshift({
            id: `hist-dup-${idx}`,
            severity: 'error',
            path: 'ประวัติที่บันทึกไว้',
            title: 'เบิกซ้ำคนเดิมกับประวัติที่เคยส่งตรวจแล้ว (C-501)',
            detail: `CID ${cidMaskedVal} รหัส ${itemCode} วันที่ ${dateServ} มีประวัติอยู่แล้วใน SEQ ${sameDayHist.seq}`,
          });
        } else if (quotaRule) {
          const inWindowHist = matchedHist.filter((h) => {
            const diffM = monthsAbsBetweenIso(dateServ, h.dateServ);
            return diffM !== null && diffM <= quotaRule.windowMonths;
          });
          if (inWindowHist.length >= quotaRule.maxCount) {
            hitCrossPeriod = true;
            errors.unshift({
              id: `hist-quota-${idx}`,
              severity: 'error',
              path: 'โควตาความถี่ข้ามรอบ',
              title: `เกินโควตาความถี่ข้ามรอบ (${quotaRule.ruleLabel})`,
              detail: `เคยเบิกรหัส ${itemCode} ในรอบ ${quotaRule.windowMonths} เดือนแล้ว (SEQ ${inWindowHist[0].seq} วันที่ ${inWindowHist[0].dateServ})`,
            });
          }
        }
      }

      const status: 'pass' | 'error' | 'warning' =
        errors.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'pass';

      return {
        index: idx,
        record: rec,
        seq: String(opd.SEQ ?? `ROW-${idx + 1}`),
        cid: String(personal.CID ?? '-'),
        dateServ: String(opd.DATE_SERV ?? '-'),
        diagCode: String(diag0.DIAGCODE ?? '-'),
        itemCode: String(charge0.ITEM_CODE ?? '-'),
        estimatedBaht: estimateRecordBaht(rec),
        hitCrossPeriod,
        status,
        errors,
        warnings,
        allIssues: [...errors, ...warnings],
      };
    });
  }, [records, historicalClaims]);

  const summary = useMemo(() => {
    const total = auditedRows.length;
    const passCount = auditedRows.filter((r) => r.status !== 'error').length;
    const cleanPassCount = auditedRows.filter((r) => r.status === 'pass').length;
    const errorRowCount = auditedRows.filter((r) => r.status === 'error').length;
    const warningRowCount = auditedRows.filter((r) => r.status === 'warning').length;
    const crossPeriodBlockedCount = auditedRows.filter(
      (r) => r.hitCrossPeriod || r.errors.some((e) => e.id.startsWith('batch-quota-'))
    ).length;
    const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;
    const estimatedPassBaht = auditedRows
      .filter((r) => r.status !== 'error')
      .reduce((acc, r) => acc + r.estimatedBaht, 0);
    const totalBatchBaht = auditedRows.reduce((acc, r) => acc + r.estimatedBaht, 0);

    const freqMap = new Map<string, { title: string; path: string; count: number }>();
    for (const row of auditedRows) {
      for (const issue of row.errors) {
        const key = `${issue.path}::${issue.title}`;
        const existing = freqMap.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          freqMap.set(key, { title: issue.title, path: issue.path, count: 1 });
        }
      }
    }
    const topErrors = Array.from(freqMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      total,
      passCount,
      cleanPassCount,
      errorRowCount,
      warningRowCount,
      crossPeriodBlockedCount,
      passRate,
      estimatedPassBaht,
      totalBatchBaht,
      topErrors,
    };
  }, [auditedRows]);

  const filteredRows = useMemo(() => {
    if (statusFilter === 'all') return auditedRows;
    if (statusFilter === 'pass') return auditedRows.filter((r) => r.status !== 'error');
    if (statusFilter === 'error') return auditedRows.filter((r) => r.status === 'error');
    return auditedRows.filter((r) => r.status === 'warning');
  }, [auditedRows, statusFilter]);

  async function processUploadedFile(file: File) {
    setUploadError(null);
    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();

      if (lower.endsWith('.csv')) {
        const { records: parsed, mappedCount } = convertCsvTo13PlusRecords(text, effectiveMappings);
        setRecords(parsed);
        setSourceLabel(
          mappedCount > 0
            ? `${file.name} (${parsed.length} รายจาก CSV · แปลงรหัส HIS อัตโนมัติ ${mappedCount} จุด)`
            : `${file.name} (${parsed.length} รายจาก CSV)`
        );
        if (mappedCount > 0) {
          setQueuedNotice(`แปลงรหัสภายใน HIS เป็น TMLT/TMT อัตโนมัติแล้ว ${mappedCount} จุดระหว่างนำเข้า CSV`);
          setTimeout(() => setQueuedNotice(null), 3200);
        }
        setStatusFilter('all');
        return;
      }

      const trimmed = text.trim();
      if (!trimmed) {
        throw new Error('ไฟล์ที่เลือกไม่มีข้อมูล');
      }

      // Try full JSON first (array or single object)
      try {
        const jsonParsed = JSON.parse(trimmed);
        if (Array.isArray(jsonParsed)) {
          const validObjects = jsonParsed.filter(
            (item): item is Record<string, unknown> =>
              Boolean(item) && typeof item === 'object' && !Array.isArray(item)
          );
          if (validObjects.length === 0) {
            throw new Error('ไม่พบออบเจ็กต์ 13Plus ภายใน Array JSON');
          }
          setRecords(validObjects);
          setSourceLabel(`${file.name} (${validObjects.length} รายจาก JSON Array)`);
          setStatusFilter('all');
          return;
        }
        if (jsonParsed && typeof jsonParsed === 'object') {
          setRecords([jsonParsed as Record<string, unknown>]);
          setSourceLabel(`${file.name} (1 รายจาก JSON Object)`);
          setStatusFilter('all');
          return;
        }
      } catch {
        // Fallback to NDJSON (1 JSON object per line)
        const lines = trimmed
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const ndjsonItems: Array<Record<string, unknown>> = [];
        for (const line of lines) {
          const obj = JSON.parse(line);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
            ndjsonItems.push(obj as Record<string, unknown>);
          }
        }
        if (ndjsonItems.length > 0) {
          setRecords(ndjsonItems);
          setSourceLabel(`${file.name} (${ndjsonItems.length} รายจาก NDJSON)`);
          setStatusFilter('all');
          return;
        }
        throw new Error('ไม่สามารถอ่านโครงสร้าง JSON, NDJSON หรือ CSV จากไฟล์นี้ได้');
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ที่อัปโหลดได้');
    }
  }

  function handleApplyHisMappingsToBatch() {
    let totalConverted = 0;
    setRecords((prev) =>
      prev.map((rec) => {
        const res = applyHisMappingsToRecord(rec, effectiveMappings);
        totalConverted += res.convertedCount;
        return res.record;
      })
    );
    setQueuedNotice(
      totalConverted > 0
        ? `แปลงรหัส HIS เป็น TMLT/TMT ให้รายการใน Batch แล้ว ${totalConverted} จุด`
        : 'ไม่พบรหัสภายใน HIS ที่ตรงกับแผนที่ในชุดข้อมูลนี้'
    );
    setTimeout(() => setQueuedNotice(null), 2800);
  }

  function handleBatchAutoFix() {
    setRecords((prev) =>
      prev.map((rec) => {
        const mapped = applyHisMappingsToRecord(rec, effectiveMappings).record;
        return autoFix13PlusObject(mapped);
      })
    );
  }

  function handleDownloadCsvTemplate() {
    const headers = [
      'CID',
      'BIRTH',
      'SEX',
      'SEQ',
      'DATE_SERV',
      'DIAGCODE',
      'PP_CODE',
      'CSMBS_CODE',
      'HIS_LAB_CODE',
      'TMLT_CODE',
      'LAB_RESULT',
      'HIS_DRUG_CODE',
      'TMT_CODE',
      'AUTHEN_CODE',
      'LMP',
      'GA_WEEK',
      'GRAVIDA',
      'AMOUNT',
    ];
    const rows = [
      [
        '1103702441180',
        '1999-09-14',
        '2',
        'NHSO256911230088',
        '2026-11-23',
        'Z348',
        '30011',
        '31101',
        'LAB_RPR',
        '',
        'Non-Reactive',
        'DRUG_TRIF30',
        '',
        'AUTH6911238821',
        '2026-08-27',
        '12',
        '2',
        '360',
      ],
      [
        '3100501298766',
        '1965-02-19',
        '1',
        'NHSO256911230412',
        '2026-11-23',
        'Z121',
        '30025',
        '32208',
        'LAB_FIT',
        '',
        'Negative',
        '',
        '',
        'AUTH6911230412',
        '',
        '',
        '',
        '90',
      ],
    ];
    downloadCsv('13plus-batch-template.csv', headers, rows);
  }

  function handleExportBatchAuditCsv() {
    const headers = [
      'ลำดับ',
      'SEQ',
      'CID',
      'DATE_SERV',
      'ICD-10',
      'รหัส PP',
      'สถานะตรวจ',
      'จำนวน Error',
      'จำนวนคำเตือน',
      'ยอดประมาณการ (บาท)',
      'รายละเอียดข้อผิดพลาด',
    ];
    const rows = auditedRows.map((r) => [
      r.index + 1,
      r.seq,
      r.cid,
      r.dateServ,
      r.diagCode,
      r.itemCode,
      r.status === 'error' ? 'ไม่ผ่าน (Reject)' : r.status === 'warning' ? 'ผ่านแบบมีคำเตือน' : 'ผ่านเกณฑ์',
      r.errors.length,
      r.warnings.length,
      r.estimatedBaht,
      r.errors.map((e) => `${e.path}: ${e.title}`).join(' | ') ||
        r.warnings.map((w) => w.title).join(' | ') ||
        'พร้อมส่งออก 13Plus API',
    ]);
    downloadCsv('13plus-batch-audit-summary.csv', headers, rows);
  }

  function handleExportCleanJson() {
    const passingRecords = auditedRows
      .filter((r) => r.status !== 'error')
      .map((r) => r.record);
    downloadJson('13plus-validated-ready.json', passingRecords);
  }

  function handleQueueAllErrors() {
    if (!onSaveClaimToTracker) return;
    const errorRows = auditedRows.filter((r) => r.status === 'error');
    for (const row of errorRows) {
      const topErrs = row.errors
        .slice(0, 2)
        .map((e) => e.title)
        .join(' · ');
      onSaveClaimToTracker(
        JSON.stringify(row.record, null, 2),
        `Batch Row #${row.index + 1}: ${topErrs || 'พบข้อผิดพลาด'}`,
        row.errors.length,
        row.warnings.length
      );
    }
    if (errorRows.length > 0) {
      setQueuedNotice(`ส่ง ${errorRows.length} รายที่พบ Error เข้าคิวติดตามแก้ Reject แล้ว`);
      setTimeout(() => setQueuedNotice(null), 2600);
    }
  }

  return (
    <div className="space-y-6">
      {onOpenOpportunityScanner && opportunitySummary && opportunitySummary.count > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="text-xs text-emerald-950">
            <span className="font-bold">ตรวจพบโอกาสเบิก PP เพิ่มในไฟล์ Batch นี้:</span>{' '}
            <span>
              ยังไม่ได้เบิกร่วม <span className="font-mono font-bold">{opportunitySummary.count}</span>{' '}
              รายการ มูลค่าส่วนเพิ่มรวม{' '}
              <span className="font-mono font-bold text-emerald-700">
                +{opportunitySummary.baht.toLocaleString('th-TH')} ฿
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenOpportunityScanner}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>สแกน & เติมรหัส PP ที่ขาด</span>
          </button>
        </div>
      )}

      {/* Upload & Sample Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) processUploadedFile(file);
          }}
          className={`lg:col-span-7 border-2 border-dashed rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
            dragActive
              ? 'border-[#06444E] bg-[#06444E]/5'
              : 'border-slate-300 bg-[#F8FAFB] hover:border-slate-400'
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#06444E] text-white flex items-center justify-center shrink-0">
              <FileUp className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900">
                นำเข้าไฟล์ JSON, NDJSON หรือ CSV แบบกลุ่มหลายราย
              </div>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                กำลังแสดง: <span className="font-medium text-[#06444E]">{sourceLabel}</span>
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
              accept=".json,.ndjson,.csv,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processUploadedFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              เลือกไฟล์นำเข้า
            </button>
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              เทมเพลต CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setRecords(BATCH_VALIDATION_SAMPLE);
                setSourceLabel('ชุดข้อมูลตัวอย่าง สปสช. 1.8 (8 ราย)');
                setUploadError(null);
                setStatusFilter('all');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              โหลดชุดตัวอย่าง
            </button>
          </div>
        </div>

        {/* Pre-Export Action Card */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 flex flex-col justify-between gap-3 no-print">
          <div>
            <div className="text-xs font-semibold text-[#06444E]">
              เครื่องมือจัดการก่อนส่งออก 13Plus API
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              แก้จุดผิดพลาดรูปแบบวันที่ พ.ศ. / ICD-10 มีจุด / เลขบัตรมีขีด / SEQ ไม่ตรงกันได้รวดเดียวทั้งไฟล์
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleBatchAutoFix}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
              แก้ Error พื้นฐานทั้งชุด
            </button>
            <button
              type="button"
              onClick={handleExportCleanJson}
              disabled={summary.passCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100/70 disabled:opacity-45 text-emerald-900 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              ส่งออกชุดที่ผ่าน (.json)
            </button>
            <button
              type="button"
              onClick={handleExportBatchAuditCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              รายงาน CSV
            </button>
            {onSaveClaimToTracker && summary.errorRowCount > 0 && (
              <button
                type="button"
                onClick={handleQueueAllErrors}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100/80 text-amber-950 cursor-pointer whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ส่งราย Error เข้าคิวติดตาม ({summary.errorRowCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMappingPanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                showMappingPanel
                  ? 'bg-[#06444E] text-white border-[#06444E]'
                  : 'border-[#06444E]/30 bg-[#06444E]/5 hover:bg-[#06444E]/10 text-[#06444E]'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Map รหัส HIS ({effectiveMappings.length})</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              พิมพ์สรุป
            </button>
          </div>
          {queuedNotice && (
            <div className="text-xs font-medium text-[#06444E]">{queuedNotice}</div>
          )}
        </div>
      </div>

      {showMappingPanel && (
        <HisCodeMappingPanel
          mappings={effectiveMappings}
          onSaveMapping={(entry) => {
            if (onSaveHisMapping) {
              return onSaveHisMapping(entry);
            }
            setFallbackMappings((prev) => [
              {
                id: entry.id || `local_map_${Date.now()}`,
                hisCode: entry.hisCode,
                codeType: entry.codeType,
                hisName: entry.hisName,
                standardCode: entry.standardCode,
                updatedByUid: 'local',
                updatedByName: 'บันทึกในเครื่อง',
                updatedAtIso: new Date().toISOString(),
              },
              ...prev,
            ]);
          }}
          onDeleteMapping={(id) => {
            if (onDeleteHisMapping) {
              return onDeleteHisMapping(id);
            }
            setFallbackMappings((prev) => prev.filter((item) => item.id !== id));
          }}
          onApplyToCurrentBatch={handleApplyHisMappingsToBatch}
        />
      )}

      {/* Pre-Export Summary Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* 4 KPI Metrics + Progress Bar */}
        <div className="lg:col-span-7 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900">
                แดชบอร์ดสรุปยอดผ่านเกณฑ์ก่อนส่งออก (Pre-Export Summary)
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                ตรวจความพร้อม 13Plus · กติกา ANC/วัคซีน · โควตาข้ามรอบเทียบประวัติ ({historicalClaims.length} ใบ)
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold font-mono tabular-nums text-[#06444E]">
                ผ่านเกณฑ์ {summary.passRate}%
              </div>
              {summary.crossPeriodBlockedCount > 0 && (
                <div className="text-[11px] font-semibold text-red-700 tabular-nums">
                  ดักซ้ำ/เกินโควตาข้ามรอบ {summary.crossPeriodBlockedCount} ราย
                </div>
              )}
            </div>
          </div>

          <div className="w-full h-2.5 rounded-lg bg-slate-100 overflow-hidden flex">
            <div
              className="bg-emerald-600 transition-all duration-300"
              style={{
                width: `${summary.total > 0 ? (summary.cleanPassCount / summary.total) * 100 : 0}%`,
              }}
            />
            <div
              className="bg-amber-500 transition-all duration-300"
              style={{
                width: `${summary.total > 0 ? (summary.warningRowCount / summary.total) * 100 : 0}%`,
              }}
            />
            <div
              className="bg-red-500 transition-all duration-300"
              style={{
                width: `${summary.total > 0 ? (summary.errorRowCount / summary.total) * 100 : 0}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-[#F8FAFB] border border-slate-200">
              <div className="text-xs text-slate-500">รายการทั้งหมด</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {summary.total}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">รายบริการ</div>
            </div>

            <div className="p-3.5 rounded-lg bg-emerald-50/60 border border-emerald-200">
              <div className="text-xs text-emerald-800">พร้อมส่งออก</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-900 mt-1">
                {summary.passCount}
              </div>
              <div className="text-xs text-emerald-700 mt-0.5">
                {summary.warningRowCount > 0 ? `รวมคำเตือน ${summary.warningRowCount} ราย` : 'ผ่านสมบูรณ์'}
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-red-50/60 border border-red-200">
              <div className="text-xs text-red-800">พบ Error (เสี่ยง Reject)</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-red-900 mt-1">
                {summary.errorRowCount}
              </div>
              <div className="text-xs text-red-700 mt-0.5">ต้องแก้ก่อนส่ง</div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#06444E]/5 border border-[#06444E]/20">
              <div className="text-xs text-[#06444E]">ยอดเบิกที่ผ่านเกณฑ์</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#06444E] mt-1">
                {summary.estimatedPassBaht.toLocaleString('th-TH')}
              </div>
              <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                จากทั้งหมด {summary.totalBatchBaht.toLocaleString('th-TH')} บาท
              </div>
            </div>
          </div>
        </div>

        {/* Frequent Errors Breakdown */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-sm font-bold text-slate-900">
                จุดผิดที่พบบ่อยในชุดข้อมูลนี้
              </div>
              {summary.topErrors.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onAskChatbot(
                      `จากการตรวจไฟล์ 13Plus แบบกลุ่ม ${summary.total} ราย พบ Error พบบ่อยดังนี้:\n${summary.topErrors
                        .map((e) => `- ${e.path}: ${e.title} (${e.count} ราย)`)
                        .join('\n')}\nช่วยสรุปวิธีตั้งค่า HIS เพื่อป้องกัน Error กลุ่มนี้ถาวรหน่อยครับ`
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#06444E] hover:underline cursor-pointer no-print"
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ถาม AI วิธีแก้ทั้งกลุ่ม</span>
                </button>
              )}
            </div>

            {summary.topErrors.length === 0 ? (
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-sm text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>ไม่พบ Error ที่เสี่ยงถูก Reject สามารถส่งออกไฟล์ JSON ได้เลยครับ</span>
              </div>
            ) : (
              <div className="space-y-3">
                {summary.topErrors.map((err) => {
                  const pct = summary.total > 0 ? Math.round((err.count / summary.total) * 100) : 0;
                  return (
                    <div key={`${err.path}-${err.title}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800 truncate">
                          {err.title} <span className="font-mono text-slate-500">({err.path})</span>
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-red-700 shrink-0">
                          {err.count} ราย ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-red-500 rounded"
                          style={{ width: `${Math.max(pct, 6)}%` }}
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

      {/* Per-Record Audit Table */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#F8FAFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm font-bold text-slate-900">
            รายละเอียดการตรวจสอบรายบุคคล ({filteredRows.length} รายการ)
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 rounded-lg no-print">
            {(
              [
                { id: 'all', label: `ทั้งหมด (${summary.total})` },
                { id: 'error', label: `พบ Error (${summary.errorRowCount})` },
                { id: 'warning', label: `คำเตือน (${summary.warningRowCount})` },
                { id: 'pass', label: `พร้อมส่ง (${summary.passCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md tabular-nums cursor-pointer transition-colors ${
                  statusFilter === tab.id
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
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">SEQ / วันที่รับบริการ</th>
                <th className="py-3 px-4">เลขบัตร (CID)</th>
                <th className="py-3 px-4">รหัสโรค / PP</th>
                <th className="py-3 px-4">สถานะ</th>
                <th className="py-3 px-4">สรุปจุดที่พบ</th>
                <th className="py-3 px-4 text-right">บาท</th>
                <th className="py-3 px-4 text-right no-print">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const isErr = row.status === 'error';
                const isWarn = row.status === 'warning';
                return (
                  <tr key={`${row.index}-${row.seq}`} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {row.index + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {row.seq}
                      </div>
                      <div className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                        {row.dateServ}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {row.cid}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                      <span className="font-semibold text-[#06444E]">{row.diagCode}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="text-slate-700">{row.itemCode}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {isErr ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Error ({row.errors.length})
                        </span>
                      ) : isWarn ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          คำเตือน ({row.warnings.length})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ผ่านเกณฑ์
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 max-w-sm">
                      {isErr ? (
                        <div className="space-y-1">
                          {row.errors.slice(0, 2).map((e) => (
                            <div key={e.id} className="text-red-800">
                              <span className="font-mono font-semibold">{e.path}:</span> {e.title}
                            </div>
                          ))}
                          {row.errors.length > 2 && (
                            <div className="text-slate-500">
                              + อีก {row.errors.length - 2} รายการ
                            </div>
                          )}
                        </div>
                      ) : isWarn ? (
                        <div className="text-amber-800">
                          {row.warnings.map((w) => w.title).join(' · ')}
                        </div>
                      ) : (
                        <span className="text-emerald-700">โครงสร้างครบถ้วน พร้อมส่ง API</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums text-slate-800 whitespace-nowrap">
                      {row.estimatedBaht.toLocaleString('th-TH')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1.5">
                        {onSaveClaimToTracker && (
                          <button
                            type="button"
                            onClick={() => {
                              const topMsg =
                                row.errors[0]?.title ||
                                row.warnings[0]?.title ||
                                'พร้อมส่ง 13Plus';
                              onSaveClaimToTracker(
                                JSON.stringify(row.record, null, 2),
                                `Batch #${row.index + 1}: ${topMsg}`,
                                row.errors.length,
                                row.warnings.length
                              );
                              setQueuedNotice(`ส่งรายการ SEQ ${row.seq} เข้าคิวติดตามแล้ว`);
                              setTimeout(() => setQueuedNotice(null), 2200);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:border-[#06444E] hover:text-[#06444E] text-slate-700 cursor-pointer"
                            title="บันทึกเข้าคิวติดตามแก้ Reject"
                          >
                            <BookmarkPlus className="w-3 h-3" aria-hidden="true" />
                            <span>เข้าคิว</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenSingleRecord(JSON.stringify(row.record, null, 2))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:border-[#06444E] hover:text-[#06444E] text-slate-700 cursor-pointer"
                        >
                          <Wrench className="w-3 h-3" aria-hidden="true" />
                          เปิดแก้รายนี้
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
