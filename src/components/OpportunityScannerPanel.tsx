import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { PP_ACTIVITIES } from '../data/ppGuideData';
import { CustomBundleRuleRecord, maskCid } from '../services/workspaceSync';
import { downloadCsv, downloadJson } from '../utils/exportHelpers';

export const DEFAULT_CUSTOM_BUNDLE_RULES: CustomBundleRuleRecord[] = [
  {
    id: 'rule_anc_triferdine',
    title: 'ANC 30011 ต้องจ่ายยาเม็ดเสริมธาตุเหล็ก/ไอโอดีนคู่เสมอ',
    triggerType: 'activity',
    triggerValue: '30011',
    sex: '2',
    minAgeYears: 12,
    maxAgeYears: 50,
    targetActivityCode: '30014',
    note: 'ป้องกันตกหล่นค่ายาไตรโฟรีน/บำรุงครรภ์ในการตรวจ ANC ครั้งแรก',
    enabled: true,
  },
  {
    id: 'rule_dmht_fit',
    title: 'ผู้ป่วย NCD อายุ 50-70 ปี ตรวจคัดกรอง FIT Test ร่วมใน Visit',
    triggerType: 'diag_prefix',
    triggerValue: 'I10',
    sex: 'all',
    minAgeYears: 50,
    maxAgeYears: 70,
    targetActivityCode: '30025',
    note: 'ผู้รับบริการความดันสูงที่มาคลินิกเรื้อรังมักเข้าเกณฑ์คัดกรองมะเร็งลำไส้',
    enabled: true,
  },
];

export const OPPORTUNITY_DEMO_BATCH = [
  {
    personal: { HCODE: '11001', CID: '1103701984511', BIRTH: '1997-04-12', SEX: '2' },
    opd: { SEQ: 'OPP25691124001', DATE_SERV: '2026-11-24', CLINIC: '0300' },
    diagnosis: [{ SEQ: 'OPP25691124001', DIAGCODE: 'Z340', DIAGTYPE: '1' }],
    charge_item: [{ SEQ: 'OPP25691124001', CODESYS: 'NHSO_PP', ITEM_CODE: '30011', QTY: 1, AMOUNT: 360 }],
    prenatal: { SEQ: 'OPP25691124001', PREGNANT_WOMEN_CID: '1103701984511', GRAVIDA: '1', LMP: '2026-08-05', GA: 16 },
  },
  {
    personal: { HCODE: '11001', CID: '3100902441128', BIRTH: '1983-06-20', SEX: '2' },
    opd: { SEQ: 'OPP25691124002', DATE_SERV: '2026-11-24', CLINIC: '0100' },
    diagnosis: [{ SEQ: 'OPP25691124002', DIAGCODE: 'Z000', DIAGTYPE: '1' }],
    charge_item: [{ SEQ: 'OPP25691124002', CODESYS: 'NHSO_PP', ITEM_CODE: '30051', QTY: 1, AMOUNT: 100 }],
  },
  {
    personal: { HCODE: '11001', CID: '3500400881921', BIRTH: '1969-10-08', SEX: '1' },
    opd: { SEQ: 'OPP25691124003', DATE_SERV: '2026-11-24', CLINIC: '0100' },
    diagnosis: [{ SEQ: 'OPP25691124003', DIAGCODE: 'I10', DIAGTYPE: '1' }],
    charge_item: [{ SEQ: 'OPP25691124003', CODESYS: 'LOCAL', ITEM_CODE: 'OPD01', QTY: 1, AMOUNT: 50 }],
  },
  {
    personal: { HCODE: '11001', CID: '3301200451183', BIRTH: '1957-02-15', SEX: '2' },
    opd: { SEQ: 'OPP25691124004', DATE_SERV: '2026-11-24', CLINIC: '0100' },
    diagnosis: [{ SEQ: 'OPP25691124004', DIAGCODE: 'E119', DIAGTYPE: '1' }],
    charge_item: [{ SEQ: 'OPP25691124004', CODESYS: 'NHSO_PP', ITEM_CODE: '30051', QTY: 1, AMOUNT: 100 }],
  },
  {
    personal: { HCODE: '11001', CID: '1103702819904', BIRTH: '2024-09-10', SEX: '1' },
    opd: { SEQ: 'OPP25691124005', DATE_SERV: '2026-11-24', CLINIC: '0200' },
    diagnosis: [{ SEQ: 'OPP25691124005', DIAGCODE: 'Z001', DIAGTYPE: '1' }],
    charge_item: [{ SEQ: 'OPP25691124005', CODESYS: 'NHSO_PP', ITEM_CODE: '30002', QTY: 1, AMOUNT: 180 }],
  },
];

export interface MissedOpportunityItem {
  code: string;
  name: string;
  estimatedBaht: number;
  suggestedDiag: string;
  reason: string;
  source: 'clinical' | 'custom_rule';
  ruleTitle?: string;
}

export interface VisitOpportunityReport {
  index: number;
  seq: string;
  cidMasked: string;
  dateServ: string;
  sexCode: '1' | '2' | 'other';
  sexLabel: 'ชาย' | 'หญิง' | 'ไม่ระบุ';
  ageYears: number | null;
  ageGroup: string;
  existingCodes: string[];
  missedItems: MissedOpportunityItem[];
  potentialBaht: number;
}

export interface BatchOpportunitySummary {
  parsedOk: boolean;
  parseError?: string;
  totalVisits: number;
  visitsWithOpportunity: number;
  totalMissedCount: number;
  totalPotentialBaht: number;
  byAgeGroup: Array<{ group: string; count: number; baht: number }>;
  bySex: Array<{ sex: string; count: number; baht: number }>;
  visits: VisitOpportunityReport[];
}

function normalizeIsoCeDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  let y = Number(m[1]);
  if (y >= 2400) y -= 543;
  return `${y}-${m[2]}-${m[3]}`;
}

function computeAgeYears(birthRaw: unknown, servRaw: unknown): number | null {
  const bIso = normalizeIsoCeDate(birthRaw);
  const sIso = normalizeIsoCeDate(servRaw) || new Date().toISOString().slice(0, 10);
  if (!bIso) return null;
  const [by, bm, bd] = bIso.split('-').map(Number);
  const [sy, sm, sd] = sIso.split('-').map(Number);
  let age = sy - by;
  if (sm < bm || (sm === bm && sd < bd)) age -= 1;
  return age >= 0 && age <= 125 ? age : null;
}

function getAgeGroupLabel(ageYears: number | null): string {
  if (ageYears === null) return 'ไม่ระบุอายุ';
  if (ageYears <= 5) return '0–5 ปี (ปฐมวัย)';
  if (ageYears <= 29) return '6–29 ปี (เยาวชน)';
  if (ageYears <= 59) return '30–59 ปี (วัยทำงาน)';
  return '60+ ปี (ผู้สูงอายุ)';
}

function getActivityMeta(code: string) {
  return PP_ACTIVITIES.find((a) => a.nhsoCode === code);
}

export function scanBatchOpportunities(
  rawText: string,
  customRules: CustomBundleRuleRecord[] = []
): BatchOpportunitySummary {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      parsedOk: false,
      parseError: 'ยังไม่มีข้อมูล Batch JSON สำหรับสแกน',
      totalVisits: 0,
      visitsWithOpportunity: 0,
      totalMissedCount: 0,
      totalPotentialBaht: 0,
      byAgeGroup: [],
      bySex: [],
      visits: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      parsedOk: false,
      parseError: err instanceof Error ? err.message : 'JSON ไม่ถูกต้องตามรูปแบบ',
      totalVisits: 0,
      visitsWithOpportunity: 0,
      totalMissedCount: 0,
      totalPotentialBaht: 0,
      byAgeGroup: [],
      bySex: [],
      visits: [],
    };
  }

  const records: Array<Record<string, unknown>> = Array.isArray(parsed)
    ? parsed.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    : parsed && typeof parsed === 'object'
      ? [parsed as Record<string, unknown>]
      : [];

  if (records.length === 0) {
    return {
      parsedOk: false,
      parseError: 'ไม่พบรายการ Visit ภายใน JSON',
      totalVisits: 0,
      visitsWithOpportunity: 0,
      totalMissedCount: 0,
      totalPotentialBaht: 0,
      byAgeGroup: [],
      bySex: [],
      visits: [],
    };
  }

  const visits: VisitOpportunityReport[] = [];
  const ageGroupMap = new Map<string, { count: number; baht: number }>();
  const sexMap = new Map<string, { count: number; baht: number }>();

  records.forEach((rec, index) => {
    const personal = (rec.personal && typeof rec.personal === 'object' ? rec.personal : {}) as Record<
      string,
      unknown
    >;
    const opd = (rec.opd && typeof rec.opd === 'object' ? rec.opd : {}) as Record<string, unknown>;
    const seq = String(opd.SEQ ?? `REC-${index + 1}`);
    const cidMasked = maskCid(personal.CID);
    const dateServ = normalizeIsoCeDate(opd.DATE_SERV) || String(opd.DATE_SERV ?? '-');

    const rawSex = String(personal.SEX ?? '').trim();
    const sexCode: '1' | '2' | 'other' = rawSex === '1' ? '1' : rawSex === '2' ? '2' : 'other';
    const sexLabel: 'ชาย' | 'หญิง' | 'ไม่ระบุ' =
      sexCode === '1' ? 'ชาย' : sexCode === '2' ? 'หญิง' : 'ไม่ระบุ';

    const ageYears = computeAgeYears(personal.BIRTH, opd.DATE_SERV);
    const ageGroup = getAgeGroupLabel(ageYears);

    const diags = Array.isArray(rec.diagnosis)
      ? (rec.diagnosis as Array<Record<string, unknown>>)
          .map((d) => String(d.DIAGCODE ?? '').replace(/\./g, '').toUpperCase().trim())
          .filter(Boolean)
      : [];

    const charges = Array.isArray(rec.charge_item)
      ? (rec.charge_item as Array<Record<string, unknown>>)
          .map((c) => String(c.ITEM_CODE ?? '').trim())
          .filter(Boolean)
      : [];

    const existingSet = new Set(charges);
    const missedMap = new Map<string, MissedOpportunityItem>();

    const suggest = (
      code: string,
      reason: string,
      source: 'clinical' | 'custom_rule',
      ruleTitle?: string
    ) => {
      if (existingSet.has(code) || missedMap.has(code)) return;
      const meta = getActivityMeta(code);
      if (!meta) return;
      missedMap.set(code, {
        code: meta.nhsoCode,
        name: meta.name,
        estimatedBaht: meta.estimatedRateBaht,
        suggestedDiag: meta.icd10[0] || '',
        reason,
        source,
        ruleTitle,
      });
    };

    const isPregnant =
      Boolean(rec.prenatal && typeof rec.prenatal === 'object') ||
      existingSet.has('30011') ||
      diags.some((d) => d.startsWith('Z34'));

    const isPostpartum = existingSet.has('30015') || diags.some((d) => d.startsWith('Z39'));

    // Built-in clinical co-billing intelligence
    if (isPregnant) {
      suggest('30012', 'หญิงตั้งครรภ์ควรคัดกรองธาลัสซีเมีย/Lab ANC คู่กับการฝากครรภ์', 'clinical');
      suggest('30014', 'หญิงตั้งครรภ์เบิกยาเม็ดเสริมธาตุเหล็ก/ไอโอดีน/โฟลิกเพิ่มได้ใน Visit เดียว', 'clinical');
    }

    if (isPostpartum) {
      suggest('30071', 'ตรวจหลังคลอดสามารถให้คำปรึกษาและฝังยาคุมกำเนิด (ไม่เสียค่าใช้จ่าย) ร่วมได้', 'clinical');
    }

    if (sexCode === '2' && ageYears !== null && ageYears >= 30 && ageYears <= 60) {
      if (!existingSet.has('30022')) {
        suggest(
          '30021',
          `หญิงอายุ ${ageYears} ปี เข้าเกณฑ์คัดกรองมะเร็งปากมดลูก HPV DNA (1,000 ฿)`,
          'clinical'
        );
      }
    }

    if (ageYears !== null && ageYears >= 50 && ageYears <= 70) {
      suggest(
        '30025',
        `อายุ ${ageYears} ปี เข้าเกณฑ์รับชุดตรวจคัดกรองมะเร็งลำไส้ใหญ่ FIT Test (120 ฿)`,
        'clinical'
      );
    }

    if (ageYears !== null && ageYears >= 35 && ageYears <= 65 && !isPregnant) {
      suggest(
        '30051',
        `อายุ ${ageYears} ปี ตรวจคัดกรองเบาหวาน/ความดันประจำปีร่วมใน Visit ได้`,
        'clinical'
      );
    }

    if (ageYears !== null && ageYears >= 60) {
      suggest(
        '30053',
        `ผู้สูงอายุ ${ageYears} ปี ควรประเมิน ADL / คัดกรองภาวะเสื่อมร่วมด้วย`,
        'clinical'
      );
      suggest(
        '30054',
        `ผู้สูงอายุ ${ageYears} ปี เข้าเกณฑ์วัคซีนไข้หวัดใหญ่ตามฤดูกาล`,
        'clinical'
      );
    }

    if (ageYears !== null && ageYears >= 0 && ageYears <= 5) {
      suggest('30004', 'เด็กปฐมวัย 0–5 ปี ตรวจประเมินพัฒนาการ DSPM ร่วมกับรับวัคซีนได้', 'clinical');
      suggest('30005', 'เด็กเล็ก 6 เดือน–5 ปี เบิกยาน้ำเสริมธาตุเหล็กป้องกันโลหิตจางได้', 'clinical');
    }

    // Facility Custom Co-Billing Rules
    for (const rule of customRules) {
      if (!rule.enabled) continue;
      if (rule.sex !== 'all' && rule.sex !== sexCode) continue;
      if (ageYears !== null) {
        if (ageYears < rule.minAgeYears || ageYears > rule.maxAgeYears) continue;
      }
      const triggerVal = rule.triggerValue.trim().toUpperCase();
      let matchedTrigger = false;
      if (rule.triggerType === 'any') {
        matchedTrigger = true;
      } else if (rule.triggerType === 'activity') {
        matchedTrigger = triggerVal ? existingSet.has(triggerVal) : false;
      } else if (rule.triggerType === 'diag_prefix') {
        matchedTrigger = triggerVal ? diags.some((d) => d.startsWith(triggerVal)) : false;
      }
      if (!matchedTrigger) continue;

      suggest(
        rule.targetActivityCode,
        rule.note || `ตรงตามกฎหน่วยบริการ: ${rule.title}`,
        'custom_rule',
        rule.title
      );
    }

    const missedItems = Array.from(missedMap.values());
    const potentialBaht = missedItems.reduce((s, m) => s + m.estimatedBaht, 0);

    if (missedItems.length > 0) {
      const ag = ageGroupMap.get(ageGroup) ?? { count: 0, baht: 0 };
      ag.count += missedItems.length;
      ag.baht += potentialBaht;
      ageGroupMap.set(ageGroup, ag);

      const sx = sexMap.get(sexLabel) ?? { count: 0, baht: 0 };
      sx.count += missedItems.length;
      sx.baht += potentialBaht;
      sexMap.set(sexLabel, sx);
    }

    visits.push({
      index,
      seq,
      cidMasked,
      dateServ,
      sexCode,
      sexLabel,
      ageYears,
      ageGroup,
      existingCodes: charges,
      missedItems,
      potentialBaht,
    });
  });

  const orderedAgeGroups = [
    '0–5 ปี (ปฐมวัย)',
    '6–29 ปี (เยาวชน)',
    '30–59 ปี (วัยทำงาน)',
    '60+ ปี (ผู้สูงอายุ)',
    'ไม่ระบุอายุ',
  ];
  const byAgeGroup = orderedAgeGroups
    .filter((g) => ageGroupMap.has(g))
    .map((g) => ({ group: g, ...ageGroupMap.get(g)! }));

  const bySex = ['หญิง', 'ชาย', 'ไม่ระบุ']
    .filter((s) => sexMap.has(s))
    .map((s) => ({ sex: s, ...sexMap.get(s)! }));

  const visitsWithOpportunity = visits.filter((v) => v.missedItems.length > 0).length;
  const totalMissedCount = visits.reduce((s, v) => s + v.missedItems.length, 0);
  const totalPotentialBaht = visits.reduce((s, v) => s + v.potentialBaht, 0);

  return {
    parsedOk: true,
    totalVisits: visits.length,
    visitsWithOpportunity,
    totalMissedCount,
    totalPotentialBaht,
    byAgeGroup,
    bySex,
    visits,
  };
}

function patchVisitRecordWithItems(
  rec: Record<string, unknown>,
  itemsToAdd: MissedOpportunityItem[]
): Record<string, unknown> {
  const clone = JSON.parse(JSON.stringify(rec)) as Record<string, unknown>;
  const opd = (clone.opd && typeof clone.opd === 'object' ? clone.opd : {}) as Record<string, unknown>;
  const seq = String(opd.SEQ ?? 'SEQ001');

  const charges = Array.isArray(clone.charge_item)
    ? ([...(clone.charge_item as Array<Record<string, unknown>>)] as Array<Record<string, unknown>>)
    : [];
  const existingCodes = new Set(charges.map((c) => String(c.ITEM_CODE ?? '').trim()));

  const diags = Array.isArray(clone.diagnosis)
    ? ([...(clone.diagnosis as Array<Record<string, unknown>>)] as Array<Record<string, unknown>>)
    : [];
  const existingDiags = new Set(
    diags.map((d) => String(d.DIAGCODE ?? '').replace(/\./g, '').toUpperCase().trim())
  );

  for (const item of itemsToAdd) {
    if (!existingCodes.has(item.code)) {
      charges.push({
        SEQ: seq,
        CODESYS: 'NHSO_PP',
        ITEM_CODE: item.code,
        QTY: 1,
        AMOUNT: item.estimatedBaht,
      });
      existingCodes.add(item.code);
    }
    const cleanDiag = item.suggestedDiag.replace(/\./g, '').toUpperCase().trim();
    if (cleanDiag && !existingDiags.has(cleanDiag)) {
      diags.push({
        SEQ: seq,
        DIAGCODE: cleanDiag,
        DIAGTYPE: diags.length === 0 ? '1' : '4',
      });
      existingDiags.add(cleanDiag);
    }
  }

  clone.charge_item = charges;
  clone.diagnosis = diags;
  return clone;
}

interface OpportunityScannerPanelProps {
  batchJsonText: string;
  onChangeBatchJsonText: (next: string) => void;
  onOpenSingleRecord: (jsonText: string) => void;
  customRules: CustomBundleRuleRecord[];
  onChangeCustomRules: (next: CustomBundleRuleRecord[]) => void;
}

export default function OpportunityScannerPanel({
  batchJsonText,
  onChangeBatchJsonText,
  onOpenSingleRecord,
  customRules,
  onChangeCustomRules,
}: OpportunityScannerPanelProps) {
  const [undoSnapshot, setUndoSnapshot] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [showRulesDrawer, setShowRulesDrawer] = useState(false);

  // New custom rule form
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newTriggerType, setNewTriggerType] = useState<'any' | 'activity' | 'diag_prefix'>('activity');
  const [newTriggerValue, setNewTriggerValue] = useState('30011');
  const [newSex, setNewSex] = useState<'all' | '2' | '1'>('all');
  const [newMinAge, setNewMinAge] = useState(0);
  const [newMaxAge, setNewMaxAge] = useState(99);
  const [newTargetCode, setNewTargetCode] = useState('30014');
  const [newRuleNote, setNewRuleNote] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const scanReport = useMemo(
    () => scanBatchOpportunities(batchJsonText, customRules),
    [batchJsonText, customRules]
  );

  function showToast(msg: string) {
    setNoticeText(msg);
    setTimeout(() => setNoticeText(null), 3500);
  }

  function applyPatchToBatch(visitIndex: number | 'all', specificCode?: string) {
    try {
      const parsed = JSON.parse(batchJsonText.trim());
      const wasArray = Array.isArray(parsed);
      const list: Array<Record<string, unknown>> = wasArray ? [...parsed] : [parsed];

      setUndoSnapshot(batchJsonText);
      let addedCount = 0;

      scanReport.visits.forEach((v) => {
        if (visitIndex !== 'all' && v.index !== visitIndex) return;
        const targets = specificCode
          ? v.missedItems.filter((m) => m.code === specificCode)
          : v.missedItems;
        if (targets.length === 0) return;
        list[v.index] = patchVisitRecordWithItems(list[v.index], targets);
        addedCount += targets.length;
      });

      const nextText = JSON.stringify(wasArray ? list : list[0], null, 2);
      onChangeBatchJsonText(nextText);
      showToast(`เติมรหัส PP ลงใน JSON สำเร็จแล้ว (${addedCount} รายการ)`);
    } catch {
      showToast('ไม่สามารถแก้ไข JSON ได้ กรุณาตรวจสอบรูปแบบ JSON');
    }
  }

  function handleOpenPatchedSingle(visitIndex: number) {
    try {
      const parsed = JSON.parse(batchJsonText.trim());
      const list: Array<Record<string, unknown>> = Array.isArray(parsed) ? parsed : [parsed];
      const visit = scanReport.visits.find((v) => v.index === visitIndex);
      const targetRec = list[visitIndex];
      if (!targetRec) return;
      const patched =
        visit && visit.missedItems.length > 0
          ? patchVisitRecordWithItems(targetRec, visit.missedItems)
          : targetRec;
      onOpenSingleRecord(JSON.stringify(patched, null, 2));
    } catch {
      // ignore
    }
  }

  function handleUploadBatchFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUndoSnapshot(batchJsonText);
        onChangeBatchJsonText(reader.result);
        showToast(`นำเข้าไฟล์ ${file.name} เพื่อสแกนโอกาสตกหล่นแล้ว`);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  function handleAddCustomRule(e: React.FormEvent) {
    e.preventDefault();
    const targetAct = getActivityMeta(newTargetCode);
    const title =
      newRuleTitle.trim() ||
      `${newTriggerType === 'any' ? 'ทุก Visit' : newTriggerValue} → เพิ่ม ${newTargetCode} (${targetAct?.name || ''})`;
    const created: CustomBundleRuleRecord = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 100),
      triggerType: newTriggerType,
      triggerValue: newTriggerValue.trim().toUpperCase().slice(0, 24),
      sex: newSex,
      minAgeYears: Math.max(0, Math.min(120, Number(newMinAge) || 0)),
      maxAgeYears: Math.max(0, Math.min(125, Number(newMaxAge) || 120)),
      targetActivityCode: newTargetCode,
      note:
        newRuleNote.trim().slice(0, 200) ||
        `กฎหน่วยบริการ: แนะนำเบิก ${newTargetCode} ร่วมใน Visit เดียวกัน`,
      enabled: true,
    };
    onChangeCustomRules([created, ...customRules]);
    setNewRuleTitle('');
    setNewRuleNote('');
    showToast('บันทึกกฎเฉพาะของหน่วยบริการแล้ว');
  }

  function handleExportCsv() {
    const headers = [
      'SEQ',
      'CID (Masked)',
      'DATE_SERV',
      'เพศ',
      'อายุ (ปี)',
      'กลุ่มอายุ',
      'รหัส PP เดิม',
      'รหัส PP ที่แนะนำเพิ่ม',
      'รายได้ส่วนเพิ่ม (บาท)',
      'เหตุผลทางคลินิก/กฎหน่วยบริการ',
    ];
    const rows = scanReport.visits
      .filter((v) => v.missedItems.length > 0)
      .map((v) => [
        v.seq,
        v.cidMasked,
        v.dateServ,
        v.sexLabel,
        v.ageYears ?? '-',
        v.ageGroup,
        v.existingCodes.join(' | '),
        v.missedItems.map((m) => `${m.code} (${m.name})`).join(' | '),
        v.potentialBaht,
        v.missedItems.map((m) => m.reason).join(' / '),
      ]);
    downloadCsv('13plus-pp-revenue-opportunity.csv', headers, rows);
  }

  return (
    <div className="space-y-6">
      {/* Action Toolbar */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#06444E]">
            <Coins className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>สแกนโอกาสตกหล่นเบิกเพิ่มใน Visit เดิม (Revenue Leakage Audit)</span>
          </div>
          <p className="text-xs text-slate-600">
            วิเคราะห์เพศ อายุ รหัสโรค และกิจกรรมเดิมในไฟล์ Batch 13Plus เพื่อชี้จุดที่เบิก PP ร่วมใน Visit เดียวกันได้ทันที พร้อมเติมลง JSON อัตโนมัติ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setUndoSnapshot(batchJsonText);
              onChangeBatchJsonText(JSON.stringify(OPPORTUNITY_DEMO_BATCH, null, 2));
              showToast('โหลดตัวอย่าง Batch 5 Visit ที่มีโอกาสเบิกเพิ่มแล้ว');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#06444E]/30 bg-white text-[#06444E] hover:bg-slate-50 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>โหลดตัวอย่าง Batch ที่มีโอกาสตกหล่น</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleUploadBatchFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>อัปโหลด Batch JSON</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRulesDrawer((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              showRulesDrawer
                ? 'bg-[#06444E] text-white border-[#06444E]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#06444E]/40'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>กฎเฉพาะของหน่วยบริการ ({customRules.filter((r) => r.enabled).length})</span>
          </button>
        </div>
      </div>

      {noticeText && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{noticeText}</span>
        </div>
      )}

      {/* Custom Facility Rules Drawer */}
      {showRulesDrawer && (
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFB] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                กฎเฉพาะของหน่วยบริการ: กิจกรรมใดต้องทำคู่กันเสมอ
              </h4>
              <p className="text-xs text-slate-500">
                กำหนดเงื่อนไขเพศ อายุ หรือรหัสต้นทาง เพื่อแจ้งเตือนทีมเมื่อลืมเบิกกิจกรรม PP คู่กันใน Visit เดิม
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddCustomRule}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 bg-white border border-slate-200 rounded-lg p-3.5"
          >
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ชื่อกฎ (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={newRuleTitle}
                onChange={(e) => setNewRuleTitle(e.target.value)}
                placeholder="เช่น ผู้ป่วยเบาหวานตรวจ FIT Test คู่"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                เงื่อนไขต้นทาง
              </label>
              <select
                value={newTriggerType}
                onChange={(e) =>
                  setNewTriggerType(e.target.value as 'any' | 'activity' | 'diag_prefix')
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
              >
                <option value="activity">มีรหัส PP เดิม</option>
                <option value="diag_prefix">มี ICD-10 ขึ้นต้นด้วย</option>
                <option value="any">ทุก Visit ตามอายุ/เพศ</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                รหัสต้นทาง
              </label>
              <input
                type="text"
                value={newTriggerValue}
                disabled={newTriggerType === 'any'}
                onChange={(e) => setNewTriggerValue(e.target.value)}
                placeholder={newTriggerType === 'diag_prefix' ? 'เช่น E11, I10, Z34' : 'เช่น 30011'}
                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                เพศ & ช่วงอายุ (ปี)
              </label>
              <div className="flex items-center gap-1">
                <select
                  value={newSex}
                  onChange={(e) => setNewSex(e.target.value as 'all' | '2' | '1')}
                  className="px-1.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                >
                  <option value="all">ทุกเพศ</option>
                  <option value="2">หญิง</option>
                  <option value="1">ชาย</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={newMinAge}
                  onChange={(e) => setNewMinAge(Number(e.target.value))}
                  className="w-12 px-1.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                  aria-label="อายุต่ำสุด"
                />
                <span className="text-xs text-slate-400">-</span>
                <input
                  type="number"
                  min={0}
                  max={125}
                  value={newMaxAge}
                  onChange={(e) => setNewMaxAge(Number(e.target.value))}
                  className="w-12 px-1.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                  aria-label="อายุสูงสุด"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ต้องเบิกคู่กับ PP
              </label>
              <select
                value={newTargetCode}
                onChange={(e) => setNewTargetCode(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
              >
                {PP_ACTIVITIES.map((act) => (
                  <option key={act.id} value={act.nhsoCode}>
                    {act.nhsoCode} · {act.name} ({act.estimatedRateBaht}฿)
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-5">
              <input
                type="text"
                value={newRuleNote}
                onChange={(e) => setNewRuleNote(e.target.value)}
                placeholder="หมายเหตุ/เหตุผลแนะนำให้เจ้าหน้าที่เห็นเวลาสแกนเจอ..."
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>เพิ่มกฎหน่วยบริการ</span>
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {customRules.map((rule) => (
              <div
                key={rule.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() =>
                      onChangeCustomRules(
                        customRules.map((r) =>
                          r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                        )
                      )
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#06444E]"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">{rule.title}</div>
                    <div className="text-[11px] text-slate-500">
                      เงื่อนไข:{' '}
                      {rule.triggerType === 'any'
                        ? 'ทุก Visit'
                        : rule.triggerType === 'activity'
                          ? `PP ${rule.triggerValue}`
                          : `ICD-10 ${rule.triggerValue}*`}{' '}
                      · เพศ {rule.sex === 'all' ? 'ทั้งหมด' : rule.sex === '2' ? 'หญิง' : 'ชาย'} ·
                      อายุ {rule.minAgeYears}-{rule.maxAgeYears} ปี →{' '}
                      <span className="font-mono font-bold text-[#06444E]">
                        เติม {rule.targetActivityCode}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeCustomRules(customRules.filter((r) => r.id !== rule.id))}
                  className="self-end sm:self-center p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label="ลบกฎ"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!scanReport.parsedOk ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-6 text-center space-y-2">
          <AlertCircle className="w-6 h-6 text-amber-700 mx-auto" />
          <div className="text-sm font-bold text-slate-900">
            {scanReport.parseError || 'กรุณาโหลดหรือวาง Batch JSON เพื่อวิเคราะห์โอกาสเพิ่มยอดเบิก'}
          </div>
          <p className="text-xs text-slate-600">
            คุณสามารถกดปุ่ม "โหลดตัวอย่าง Batch ที่มีโอกาสตกหล่น" ด้านบน หรือนำเข้าไฟล์ JSON จากโหมดตรวจ Batch / แปลง 43 แฟ้มได้เลย
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Visit ที่สแกนทั้งหมด</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {scanReport.totalVisits}
              </div>
              <div className="text-[11px] text-slate-500">
                พบโอกาสเบิกเพิ่ม {scanReport.visitsWithOpportunity} Visit
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="text-xs font-medium text-emerald-900">รายได้ส่วนเพิ่มที่เก็บได้ทันที</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                +{scanReport.totalPotentialBaht.toLocaleString('th-TH')} ฿
              </div>
              <div className="text-[11px] text-emerald-800">
                จาก {scanReport.totalMissedCount} กิจกรรม PP ที่ยังไม่ได้เบิก
              </div>
            </div>

            {/* By Sex Breakdown */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-700">รายได้ตกหล่นแยกตามเพศ</div>
              {scanReport.bySex.length === 0 ? (
                <div className="text-xs text-slate-400">ไม่พบรายการตกหล่น</div>
              ) : (
                <div className="space-y-1.5">
                  {scanReport.bySex.map((s) => (
                    <div key={s.sex} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 font-medium">
                        {s.sex} ({s.count} รายการ)
                      </span>
                      <span className="font-mono font-bold text-[#06444E] tabular-nums">
                        +{s.baht.toLocaleString('th-TH')} ฿
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* By Age Group Breakdown */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-700">แยกตามกลุ่มอายุ</div>
              {scanReport.byAgeGroup.length === 0 ? (
                <div className="text-xs text-slate-400">ไม่พบรายการตกหล่น</div>
              ) : (
                <div className="space-y-1">
                  {scanReport.byAgeGroup.map((ag) => (
                    <div key={ag.group} className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 truncate max-w-[130px]">{ag.group}</span>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        +{ag.baht.toLocaleString('th-TH')} ฿
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bulk Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFB] border border-slate-200 rounded-xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {scanReport.totalMissedCount > 0 && (
                <button
                  type="button"
                  onClick={() => applyPatchToBatch('all')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    เติมรหัสที่แนะนำทั้งหมดลง Batch JSON ({scanReport.totalMissedCount} รายการ · +
                    {scanReport.totalPotentialBaht.toLocaleString('th-TH')} ฿)
                  </span>
                </button>
              )}
              {undoSnapshot && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeBatchJsonText(undoSnapshot);
                    setUndoSnapshot(null);
                    showToast('ย้อนกลับ Batch JSON ก่อนเติมล่าสุดแล้ว');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ย้อนกลับก่อนเติมล่าสุด</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ส่งออกรายงานตกหล่น CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    downloadJson('13plus-batch-enriched.json', JSON.parse(batchJsonText));
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ดาวน์โหลด Batch JSON ล่าสุด</span>
              </button>
            </div>
          </div>

          {/* Visit-by-Visit Opportunity List */}
          <div className="space-y-3">
            {scanReport.visits.map((visit) => (
              <div
                key={`${visit.seq}-${visit.index}`}
                className={`rounded-xl border p-4 transition-colors ${
                  visit.missedItems.length > 0
                    ? 'border-emerald-200 bg-white'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#06444E] bg-[#06444E]/10 px-2 py-0.5 rounded">
                      SEQ {visit.seq}
                    </span>
                    <span className="font-mono text-slate-600">{visit.cidMasked}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-slate-700">
                      เพศ{visit.sexLabel}{' '}
                      {visit.ageYears !== null ? `อายุ ${visit.ageYears} ปี` : '(ไม่ระบุวันเกิด)'}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">
                      รหัสเดิม:{' '}
                      <span className="font-mono font-semibold text-slate-700">
                        {visit.existingCodes.join(', ') || 'ไม่มี'}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {visit.missedItems.length > 0 ? (
                      <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md tabular-nums">
                        เบิกเพิ่มได้ +{visit.potentialBaht.toLocaleString('th-TH')} ฿
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>ครบชุด PP ที่เข้าเกณฑ์แล้ว</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenPatchedSingle(visit.index)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                    >
                      <FileCheck2 className="w-3 h-3" />
                      <span>เปิดตรวจเดี่ยว</span>
                    </button>
                  </div>
                </div>

                {visit.missedItems.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {visit.missedItems.map((m) => (
                      <div
                        key={m.code}
                        className="rounded-lg border border-slate-200 bg-[#F8FAFB] p-3 flex items-start justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-[#06444E]">
                              {m.code}
                            </span>
                            <span className="text-xs font-semibold text-slate-900">{m.name}</span>
                            <span className="font-mono text-[11px] font-bold text-emerald-700">
                              +{m.estimatedBaht.toLocaleString('th-TH')}฿
                            </span>
                            {m.source === 'custom_rule' && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                                กฎหน่วยบริการ
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed">{m.reason}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => applyPatchToBatch(visit.index, m.code)}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>เติมลง JSON</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
