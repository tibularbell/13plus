import { PP_ACTIVITIES } from '../data/ppGuideData';
import { HisCodeMappingRecord } from '../services/workspaceSync';
import { validate13PlusPayload } from '../components/JsonValidatorSection';

export type FixRuleId =
  | 'struct_sections'
  | 'seq_sync'
  | 'be_to_ce'
  | 'icd_dots'
  | 'cid_clean'
  | 'hcode_fill'
  | 'codesys_fill'
  | 'prenatal_fill'
  | 'dedup_charges'
  | 'his_map';

export const FIX_RULE_LABELS: Record<FixRuleId, string> = {
  struct_sections: 'ซ่อมโครงสร้างแฟ้ม & Array',
  seq_sync: 'ซิงก์เลข SEQ ทุกแฟ้มให้ตรงกัน',
  be_to_ce: 'แปลงปี พ.ศ. → ค.ศ. (ISO)',
  icd_dots: 'ตัดจุด ICD-10 & เติม DIAGTYPE',
  cid_clean: 'จัดรูป CID 13 หลัก',
  hcode_fill: 'เติม HCODE ที่ขาด',
  codesys_fill: 'เติม CODESYS/BILLGRCS/QTY',
  prenatal_fill: 'สร้างโครงแฟ้ม prenatal (ANC)',
  dedup_charges: 'รวมรายการ charge_item ซ้ำ',
  his_map: 'แปลงรหัส HIS → มาตรฐาน',
};

export const DEFAULT_FIX_RULES: Record<FixRuleId, boolean> = {
  struct_sections: true,
  seq_sync: true,
  be_to_ce: true,
  icd_dots: true,
  cid_clean: true,
  hcode_fill: true,
  codesys_fill: true,
  prenatal_fill: true,
  dedup_charges: true,
  his_map: true,
};

export interface BatchDiffChange {
  id: string;
  recordIndex: number;
  seq: string;
  rule: FixRuleId;
  ruleLabel: string;
  fieldPath: string;
  beforeValue: string;
  afterValue: string;
  reason: string;
}

export interface BatchRecordAudit {
  index: number;
  seq: string;
  errorsBefore: number;
  errorsAfter: number;
  warningsAfter: number;
  changesCount: number;
  ready: boolean;
}

export interface BatchStructureRepairReport {
  parsedOk: boolean;
  parseError?: string;
  recordCount: number;
  fixedJsonText: string;
  changes: BatchDiffChange[];
  records: BatchRecordAudit[];
  errorsBefore: number;
  errorsAfter: number;
  readyCount: number;
  blockedCount: number;
}

function convertDateToIsoCe(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (iso) {
    const y = Number(iso[1]);
    if (y >= 2400 && y <= 2700) {
      return `${y - 543}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
    }
    if (iso[2].length === 1 || iso[3].length === 1) {
      return `${y}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
    }
    return null;
  }
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (slash) {
    let y = Number(slash[3]);
    if (y >= 2400 && y <= 2700) y -= 543;
    return `${y}-${slash[2].padStart(2, '0')}-${slash[1].padStart(2, '0')}`;
  }
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(trimmed);
  if (compact) {
    let y = Number(compact[1]);
    if (y >= 2400 && y <= 2700) y -= 543;
    return `${y}-${compact[2]}-${compact[3]}`;
  }
  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function repairAndAuditBatchJson(
  rawText: string,
  enabledRules: Record<FixRuleId, boolean> = DEFAULT_FIX_RULES,
  hcode: string = '11001',
  hisMappings: HisCodeMappingRecord[] = []
): BatchStructureRepairReport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch (err) {
    return {
      parsedOk: false,
      parseError: err instanceof Error ? err.message : 'รูปแบบ JSON ไม่ถูกต้อง',
      recordCount: 0,
      fixedJsonText: rawText,
      changes: [],
      records: [],
      errorsBefore: 0,
      errorsAfter: 0,
      readyCount: 0,
      blockedCount: 0,
    };
  }

  const wasArray = Array.isArray(parsed);
  const rawRecords = wasArray
    ? (parsed as unknown[]).filter(isPlainObject)
    : isPlainObject(parsed)
      ? [parsed]
      : [];

  if (rawRecords.length === 0) {
    return {
      parsedOk: false,
      parseError: 'ไม่พบรายการ Object ในไฟล์ Batch JSON',
      recordCount: 0,
      fixedJsonText: rawText,
      changes: [],
      records: [],
      errorsBefore: 0,
      errorsAfter: 0,
      readyCount: 0,
      blockedCount: 0,
    };
  }

  const mappingIndex = new Map<string, HisCodeMappingRecord>();
  for (const m of hisMappings) {
    if (m.hisCode && m.standardCode) {
      mappingIndex.set(m.hisCode.trim().toUpperCase(), m);
    }
  }

  const cloned = JSON.parse(JSON.stringify(rawRecords)) as Array<Record<string, unknown>>;
  const changes: BatchDiffChange[] = [];
  const recordAudits: BatchRecordAudit[] = [];
  let errorsBeforeTotal = 0;
  let errorsAfterTotal = 0;
  const todayCompact = new Date().toISOString().slice(0, 10).replace(/-/g, '');

  const pushChange = (
    idx: number,
    seq: string,
    rule: FixRuleId,
    fieldPath: string,
    before: unknown,
    after: unknown,
    reason: string
  ) => {
    changes.push({
      id: `${idx}_${fieldPath}_${changes.length}`,
      recordIndex: idx,
      seq,
      rule,
      ruleLabel: FIX_RULE_LABELS[rule],
      fieldPath,
      beforeValue: before === undefined || before === null || before === '' ? '(ว่าง)' : String(before),
      afterValue: String(after ?? ''),
      reason,
    });
  };

  for (let idx = 0; idx < rawRecords.length; idx += 1) {
    const startChangeCount = changes.length;
    const beforeVal = validate13PlusPayload(JSON.stringify(rawRecords[idx]));
    const errBefore = beforeVal.parsedOk
      ? beforeVal.issues.filter((i) => i.severity === 'error').length
      : 1;
    errorsBeforeTotal += errBefore;

    const rec = cloned[idx];

    // 1) Structural repair: ensure objects & arrays exist in 13Plus format
    if (enabledRules.struct_sections) {
      if (!isPlainObject(rec.personal)) {
        pushChange(idx, `REC-${idx + 1}`, 'struct_sections', 'personal', rec.personal, '{}', 'สร้างอ็อบเจ็กต์ personal ที่ขาดหาย');
        rec.personal = {};
      }
      if (!isPlainObject(rec.opd)) {
        pushChange(idx, `REC-${idx + 1}`, 'struct_sections', 'opd', rec.opd, '{}', 'สร้างอ็อบเจ็กต์ opd ที่ขาดหาย');
        rec.opd = {};
      }
      for (const arrKey of ['diagnosis', 'charge_item', 'anc'] as const) {
        if (isPlainObject(rec[arrKey])) {
          pushChange(
            idx,
            String((rec.opd as Record<string, unknown>).SEQ ?? `REC-${idx + 1}`),
            'struct_sections',
            arrKey,
            'Object เดี่ยว',
            'Array [1 รายการ]',
            `แปลง ${arrKey} จาก Object เดี่ยวให้เป็น Array ตามมาตรฐาน 13Plus`
          );
          rec[arrKey] = [rec[arrKey]];
        } else if (arrKey !== 'anc' && !Array.isArray(rec[arrKey])) {
          pushChange(
            idx,
            String((rec.opd as Record<string, unknown>).SEQ ?? `REC-${idx + 1}`),
            'struct_sections',
            arrKey,
            rec[arrKey],
            '[]',
            `สร้างอาเรย์ ${arrKey} ที่ขาดหาย`
          );
          rec[arrKey] = [];
        }
      }
    }

    const personal = isPlainObject(rec.personal) ? rec.personal : {};
    const opd = isPlainObject(rec.opd) ? rec.opd : {};

    if (enabledRules.struct_sections && (!opd.SEQ || String(opd.SEQ).trim() === '')) {
      const genSeq = `FIX-${todayCompact}-${String(idx + 1).padStart(3, '0')}`;
      pushChange(idx, genSeq, 'struct_sections', 'opd.SEQ', opd.SEQ, genSeq, 'เติมเลข SEQ อัตโนมัติเนื่องจากค่าว่าง');
      opd.SEQ = genSeq;
      rec.opd = opd;
    }

    const seq = String(opd.SEQ ?? `REC-${idx + 1}`).trim() || `REC-${idx + 1}`;

    if (enabledRules.struct_sections && (!personal.NATION || String(personal.NATION).trim() === '')) {
      pushChange(idx, seq, 'struct_sections', 'personal.NATION', personal.NATION, '099', 'เติมรหัสสัญชาติไทยเริ่มต้น (099)');
      personal.NATION = '099';
      rec.personal = personal;
    }

    // 2) HCODE backfill
    if (enabledRules.hcode_fill && (!personal.HCODE || String(personal.HCODE).trim() === '') && hcode) {
      pushChange(idx, seq, 'hcode_fill', 'personal.HCODE', personal.HCODE, hcode, 'เติมรหัสหน่วยบริการ 5 หลักจากโปรไฟล์ปัจจุบัน');
      personal.HCODE = hcode;
      rec.personal = personal;
    }

    // 3) CID formatting cleanup (masked description in diff)
    if (enabledRules.cid_clean && typeof personal.CID === 'string') {
      const cleaned = personal.CID.replace(/\D/g, '');
      if (cleaned !== personal.CID && cleaned.length === 13) {
        pushChange(
          idx,
          seq,
          'cid_clean',
          'personal.CID',
          'มีขีด/ช่องว่าง (13 หลัก)',
          'ตัวเลขติดกัน 13 หลัก',
          'ลบขีดคั่น/ช่องว่างในเลขบัตรประชาชน (ปกปิดแสดงผลตาม PDPA)'
        );
        personal.CID = cleaned;
        rec.personal = personal;
      }
    }

    // 4) BE -> CE date conversion
    if (enabledRules.be_to_ce) {
      const checkDate = (obj: Record<string, unknown> | undefined, sec: string, key: string) => {
        if (!obj || obj[key] === undefined) return;
        const next = convertDateToIsoCe(obj[key]);
        if (next && next !== obj[key]) {
          pushChange(idx, seq, 'be_to_ce', `${sec}.${key}`, obj[key], next, 'ปรับวันที่เป็น ค.ศ. YYYY-MM-DD ตามมาตรฐาน 13Plus');
          obj[key] = next;
        }
      };

      checkDate(personal, 'personal', 'BIRTH');
      checkDate(opd, 'opd', 'DATE_SERV');
      if (isPlainObject(rec.prenatal)) {
        checkDate(rec.prenatal, 'prenatal', 'LMP');
        checkDate(rec.prenatal, 'prenatal', 'EDC');
      }
      if (Array.isArray(rec.anc)) {
        rec.anc.forEach((a, i) => {
          if (isPlainObject(a)) checkDate(a, `anc[${i}]`, 'DATE_SERV');
        });
      }
    }

    // 5) ICD-10 dots cleanup & DIAGTYPE backfill
    if (enabledRules.icd_dots && Array.isArray(rec.diagnosis)) {
      rec.diagnosis.forEach((d, i) => {
        if (!isPlainObject(d)) return;
        if (typeof d.DIAGCODE === 'string') {
          const next = d.DIAGCODE.replace(/\./g, '').trim().toUpperCase();
          if (next !== d.DIAGCODE) {
            pushChange(idx, seq, 'icd_dots', `diagnosis[${i}].DIAGCODE`, d.DIAGCODE, next, 'ตัดจุดทศนิยมและปรับเป็นตัวพิมพ์ใหญ่');
            d.DIAGCODE = next;
          }
        }
        if (!d.DIAGTYPE || String(d.DIAGTYPE).trim() === '') {
          const defaultType = i === 0 ? '1' : '4';
          pushChange(idx, seq, 'icd_dots', `diagnosis[${i}].DIAGTYPE`, d.DIAGTYPE, defaultType, 'เติมประเภทคำวินิจฉัยเริ่มต้น');
          d.DIAGTYPE = defaultType;
        }
      });
    }

    // 6) HIS mapping & CODESYS/BILLGRCS/QTY backfill
    if (Array.isArray(rec.charge_item)) {
      rec.charge_item.forEach((item, i) => {
        if (!isPlainObject(item)) return;
        const rawCode = String(item.ITEM_CODE ?? '').trim();
        if (enabledRules.his_map && rawCode) {
          const hit = mappingIndex.get(rawCode.toUpperCase());
          if (hit && hit.standardCode !== rawCode) {
            pushChange(
              idx,
              seq,
              'his_map',
              `charge_item[${i}].ITEM_CODE`,
              rawCode,
              hit.standardCode,
              `แปลงรหัสภายใน HIS (${hit.hisName || hit.codeType}) → มาตรฐาน`
            );
            item.ITEM_CODE = hit.standardCode;
          }
        }

        if (enabledRules.codesys_fill) {
          const codeNow = String(item.ITEM_CODE ?? '').trim();
          const matched = PP_ACTIVITIES.find((a) => a.nhsoCode === codeNow);
          if (!item.CODESYS || String(item.CODESYS).trim() === '') {
            const nextCodesys = matched?.codesys.split('/')[0].trim() || 'NHSO_PP';
            pushChange(idx, seq, 'codesys_fill', `charge_item[${i}].CODESYS`, item.CODESYS, nextCodesys, 'เติมระบบรหัส CODESYS ตามกิจกรรม PP');
            item.CODESYS = nextCodesys;
          }
          if (!item.BILLGRCS || String(item.BILLGRCS).trim() === '') {
            const nextBill = matched?.billgrcs || '12';
            pushChange(idx, seq, 'codesys_fill', `charge_item[${i}].BILLGRCS`, item.BILLGRCS, nextBill, 'เติมหมวด BILLGRCS ที่ขาด');
            item.BILLGRCS = nextBill;
          }
          if (item.QTY === undefined || item.QTY === null || Number(item.QTY) <= 0) {
            pushChange(idx, seq, 'codesys_fill', `charge_item[${i}].QTY`, item.QTY, 1, 'กำหนดจำนวนเริ่มต้น QTY = 1');
            item.QTY = 1;
          }
        }
      });

      // 7) Dedup duplicate charge_item rows with identical ITEM_CODE in same Visit
      if (enabledRules.dedup_charges && rec.charge_item.length > 1) {
        const seen = new Map<string, Record<string, unknown>>();
        const deduped: Array<Record<string, unknown>> = [];
        for (const item of rec.charge_item) {
          if (!isPlainObject(item)) continue;
          const key = String(item.ITEM_CODE ?? '').trim().toUpperCase();
          if (!key) {
            deduped.push(item);
            continue;
          }
          const existing = seen.get(key);
          if (existing) {
            const prevQty = Number(existing.QTY) || 1;
            const addQty = Number(item.QTY) || 1;
            const prevAmt = Number(existing.AMOUNT) || 0;
            const addAmt = Number(item.AMOUNT) || 0;
            existing.QTY = prevQty + addQty;
            if (prevAmt > 0 || addAmt > 0) existing.AMOUNT = prevAmt + addAmt;
            pushChange(
              idx,
              seq,
              'dedup_charges',
              `charge_item[${key}]`,
              `รายการซ้ำ (QTY ${prevQty} + ${addQty})`,
              `รวมเป็น 1 แถว (QTY ${existing.QTY})`,
              'รวมรายการค่าใช้จ่ายรหัสเดียวกันใน Visit เดียวกันป้องกันถูกตัดเบิกซ้ำ'
            );
          } else {
            seen.set(key, item);
            deduped.push(item);
          }
        }
        rec.charge_item = deduped;
      }
    }

    // 8) Auto-create missing prenatal skeleton for ANC claims
    if (enabledRules.prenatal_fill && Array.isArray(rec.charge_item)) {
      const hasAncItem = rec.charge_item.some(
        (c) => isPlainObject(c) && /^3001[1-4]$/.test(String(c.ITEM_CODE ?? '').trim())
      );
      if (hasAncItem && !isPlainObject(rec.prenatal)) {
        const skeleton: Record<string, unknown> = {
          SEQ: seq,
          PREGNANT_WOMEN_CID: typeof personal.CID === 'string' ? personal.CID : '',
          GRAVIDA: '1',
          GA_WEEK: '12',
          GA_DAY: '0',
          LMP: typeof opd.DATE_SERV === 'string' ? opd.DATE_SERV : '',
          EDC: '',
        };
        pushChange(
          idx,
          seq,
          'prenatal_fill',
          'prenatal',
          '(ไม่มีแฟ้ม)',
          'สร้างโครง prenatal (กรุณาตรวจ GA/LMP/EDC)',
          'พบกิจกรรมฝากครรภ์ 30011–30014 จึงสร้างแฟ้ม prenatal กัน Error C-501'
        );
        rec.prenatal = skeleton;
      }
    }

    // 9) Sync SEQ across all sub-sections
    if (enabledRules.seq_sync) {
      const syncSeqObj = (obj: Record<string, unknown>, path: string) => {
        if (obj.SEQ !== seq) {
          pushChange(idx, seq, 'seq_sync', `${path}.SEQ`, obj.SEQ, seq, 'ซิงก์ SEQ ให้ตรงกับ opd.SEQ');
          obj.SEQ = seq;
        }
      };

      if (Array.isArray(rec.diagnosis)) {
        rec.diagnosis.forEach((d, i) => {
          if (isPlainObject(d)) syncSeqObj(d, `diagnosis[${i}]`);
        });
      }
      if (Array.isArray(rec.charge_item)) {
        rec.charge_item.forEach((c, i) => {
          if (isPlainObject(c)) syncSeqObj(c, `charge_item[${i}]`);
        });
      }
      if (isPlainObject(rec.prenatal)) {
        syncSeqObj(rec.prenatal, 'prenatal');
      }
      if (Array.isArray(rec.anc)) {
        rec.anc.forEach((a, i) => {
          if (isPlainObject(a)) syncSeqObj(a, `anc[${i}]`);
        });
      }
    }

    const afterVal = validate13PlusPayload(JSON.stringify(rec));
    const errAfter = afterVal.parsedOk
      ? afterVal.issues.filter((i) => i.severity === 'error').length
      : 1;
    const warnAfter = afterVal.parsedOk
      ? afterVal.issues.filter((i) => i.severity === 'warning').length
      : 0;
    errorsAfterTotal += errAfter;

    recordAudits.push({
      index: idx,
      seq,
      errorsBefore: errBefore,
      errorsAfter: errAfter,
      warningsAfter: warnAfter,
      changesCount: changes.length - startChangeCount,
      ready: errAfter === 0,
    });
  }

  const readyCount = recordAudits.filter((r) => r.ready).length;
  const blockedCount = recordAudits.length - readyCount;

  return {
    parsedOk: true,
    recordCount: rawRecords.length,
    fixedJsonText: JSON.stringify(wasArray ? cloned : cloned[0], null, 2),
    changes,
    records: recordAudits,
    errorsBefore: errorsBeforeTotal,
    errorsAfter: errorsAfterTotal,
    readyCount,
    blockedCount,
  };
}
