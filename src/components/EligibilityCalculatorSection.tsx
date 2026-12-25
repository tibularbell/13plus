import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CheckCircle2,
  Download,
  FileCheck2,
  Printer,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { FacilityProfileId, PP_ACTIVITIES, PPActivity } from '../data/ppGuideData';
import { downloadCsv } from '../utils/exportHelpers';
import MonthlyTargetSimulator from './MonthlyTargetSimulator';

interface EligibilityCalculatorSectionProps {
  onGenerateJsonToValidator: (jsonText: string) => void;
  facilityProfileId: FacilityProfileId;
  monthlyGoalBaht?: number;
  onChangeMonthlyGoalBaht?: (next: number) => void;
}

interface SpecialFlags {
  pregnant: boolean;
  postpartum: boolean;
  highRisk: boolean;
  tbContact: boolean;
}

function calculateAgeBreakdown(birthIso: string, serviceIso: string): {
  valid: boolean;
  years: number;
  monthsRemainder: number;
  daysRemainder: number;
  totalMonths: number;
} {
  const b = new Date(`${birthIso}T00:00:00`);
  const s = new Date(`${serviceIso}T00:00:00`);
  if (Number.isNaN(b.getTime()) || Number.isNaN(s.getTime()) || b > s) {
    return { valid: false, years: 0, monthsRemainder: 0, daysRemainder: 0, totalMonths: 0 };
  }

  let years = s.getFullYear() - b.getFullYear();
  let months = s.getMonth() - b.getMonth();
  let days = s.getDate() - b.getDate();

  if (days < 0) {
    const prevMonthLastDay = new Date(s.getFullYear(), s.getMonth(), 0).getDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    valid: true,
    years,
    monthsRemainder: months,
    daysRemainder: days,
    totalMonths: years * 12 + months,
  };
}

function formatAgeRangeLabel(minMonths: number, maxMonths: number): string {
  const fmt = (m: number) => (m >= 24 ? `${Math.floor(m / 12)} ปี` : `${m} เดือน`);
  if (minMonths === 0 && maxMonths >= 1200) return 'ทุกช่วงอายุ';
  if (maxMonths >= 1200) return `${fmt(minMonths)} ขึ้นไป`;
  return `${fmt(minMonths)} – ${fmt(maxMonths)}`;
}

function evaluateActivityEligibility(
  act: PPActivity,
  totalMonths: number,
  ageValid: boolean,
  sex: '1' | '2',
  flags: SpecialFlags
): { status: 'pass' | 'warn' | 'fail'; reason: string } {
  if (!ageValid) {
    return { status: 'fail', reason: 'วันเกิดต้องอยู่ก่อนหรือเท่ากับวันที่รับบริการ' };
  }
  if (act.allowedSex !== 'all' && act.allowedSex !== sex) {
    return {
      status: 'fail',
      reason: `กำหนดเฉพาะเพศ${act.allowedSex === '2' ? 'หญิง' : 'ชาย'}เท่านั้น`,
    };
  }
  if (totalMonths < act.minAgeMonths || totalMonths > act.maxAgeMonths) {
    return {
      status: 'fail',
      reason: `อายุไม่อยู่ในเกณฑ์ (${formatAgeRangeLabel(act.minAgeMonths, act.maxAgeMonths)})`,
    };
  }
  if (act.specialConditionTag === 'pregnant' && !flags.pregnant) {
    return {
      status: 'warn',
      reason: 'ต้องมีสถานะหญิงตั้งครรภ์ (หรือเชื่อมเลขบัตรภรรยาสำหรับสามี)',
    };
  }
  if (act.specialConditionTag === 'postpartum' && !flags.postpartum) {
    return {
      status: 'warn',
      reason: 'ต้องอยู่ในช่วงหลังคลอดไม่เกิน 42 วัน',
    };
  }
  if (act.specialConditionTag === 'high_risk' && !flags.highRisk) {
    return {
      status: 'warn',
      reason: 'ต้องเข้าเกณฑ์กลุ่มเสี่ยงตามประกาศ สปสช.',
    };
  }
  if (act.specialConditionTag === 'tb_contact' && !flags.tbContact) {
    return {
      status: 'warn',
      reason: 'ต้องเป็นผู้สัมผัสผู้ป่วยวัณโรคหรือกลุ่มเสี่ยงเฉพาะ',
    };
  }
  return { status: 'pass', reason: 'เข้าเกณฑ์สิทธิและอายุครบถ้วน' };
}

function detectSameVisitConflicts(activities: PPActivity[]): string[] {
  const warnings: string[] = [];
  const codes = new Set(activities.map((a) => a.nhsoCode));
  if (codes.has('30021') && codes.has('30022')) {
    warnings.push(
      'พบรหัสคัดกรองมะเร็งปากมดลูก 30021 (HPV DNA) ร่วมกับ 30022 (Pap/VIA) ใน Visit เดียวกัน — สปสช. จ่ายได้เพียง 1 วิธีต่อรอบ 5 ปี'
    );
  }
  if (codes.has('30071') && codes.has('30073')) {
    warnings.push(
      'พบรหัสฝังยาคุมกำเนิด (30071) ร่วมกับยาเม็ด/ยาฉีดคุมกำเนิด (30073) ใน Visit เดียวกัน — กรุณาเลือกวิธีหลักเพียงวิธีเดียว'
    );
  }
  return warnings;
}

const SAMPLE_PROFILES = [
  {
    label: 'หญิงตั้งครรภ์ 27 ปี',
    birth: '1999-09-14',
    sex: '2' as const,
    flags: { pregnant: true, postpartum: false, highRisk: false, tbContact: false },
    activities: ['anc-first', 'thalassemia-couple', 'anc-ultrasound', 'dental-anc-scaling', 'vaccine-dt-anc'],
  },
  {
    label: 'หญิงหลังคลอด 29 ปี',
    birth: '1997-04-12',
    sex: '2' as const,
    flags: { pregnant: false, postpartum: true, highRisk: false, tbContact: false },
    activities: ['pnc-postpartum', 'fp-oral-inject', 'mental-health-2q9q'],
  },
  {
    label: 'เด็ก 18 เดือน (DSPM)',
    birth: '2025-05-15',
    sex: '1' as const,
    flags: { pregnant: false, postpartum: false, highRisk: false, tbContact: false },
    activities: ['child-iron-dspm', 'dental-child-fluoride', 'vaccine-pcv-flu'],
  },
  {
    label: 'ผู้สูงอายุ 66 ปี (กลุ่มเสี่ยง)',
    birth: '1960-04-02',
    sex: '2' as const,
    flags: { pregnant: false, postpartum: false, highRisk: true, tbContact: false },
    activities: ['fit-test-colon', 'ncd-dmht', 'elderly-adl-fall', 'vaccine-flu-risk'],
  },
];

export default function EligibilityCalculatorSection({
  onGenerateJsonToValidator,
  facilityProfileId,
  monthlyGoalBaht,
  onChangeMonthlyGoalBaht,
}: EligibilityCalculatorSectionProps) {
  const [calcMode, setCalcMode] = useState<'smartVisit' | 'eligibility' | 'simulator'>('smartVisit');
  const [birthDate, setBirthDate] = useState('1960-04-02');
  const [quickBeYear, setQuickBeYear] = useState('2503');
  const [serviceDate, setServiceDate] = useState('2026-11-23');
  const [sex, setSex] = useState<'1' | '2'>('2');
  const [flags, setFlags] = useState<SpecialFlags>({
    pregnant: false,
    postpartum: false,
    highRisk: true,
    tbContact: false,
  });
  const [selectedActivityIds, setSelectedActivityIds] = useState<string[]>([
    'fit-test-colon',
    'ncd-dmht',
    'elderly-adl-fall',
    'vaccine-flu-risk',
  ]);

  function applyQuickAgeMonths(monthsOld: number) {
    const ref = new Date(`${serviceDate}T00:00:00`);
    if (Number.isNaN(ref.getTime())) return;
    ref.setMonth(ref.getMonth() - monthsOld);
    const iso = ref.toISOString().slice(0, 10);
    setBirthDate(iso);
    setQuickBeYear(String(Number(iso.slice(0, 4)) + 543));
  }

  function handleBeYearChange(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    setQuickBeYear(digits);
    if (digits.length === 4) {
      const be = Number(digits);
      if (be >= 2440 && be <= 2600) {
        const ce = be - 543;
        const suffix = /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? birthDate.slice(4) : '-01-01';
        setBirthDate(`${ce}${suffix}`);
      }
    }
  }

  const age = useMemo(
    () => calculateAgeBreakdown(birthDate, serviceDate),
    [birthDate, serviceDate]
  );

  const recommendedInVisit = useMemo(() => {
    return PP_ACTIVITIES.map((act) => ({
      activity: act,
      evalResult: evaluateActivityEligibility(act, age.totalMonths, age.valid, sex, flags),
    }))
      .filter((r) => r.evalResult.status === 'pass')
      .sort((a, b) => b.activity.estimatedRateBaht - a.activity.estimatedRateBaht);
  }, [age, sex, flags]);

  const evaluatedRows = useMemo(() => {
    const baseList =
      calcMode === 'smartVisit'
        ? recommendedInVisit
        : PP_ACTIVITIES.filter((a) => selectedActivityIds.includes(a.id)).map((act) => ({
            activity: act,
            evalResult: evaluateActivityEligibility(act, age.totalMonths, age.valid, sex, flags),
          }));
    return baseList;
  }, [calcMode, recommendedInVisit, selectedActivityIds, age, sex, flags]);

  const activeBundleForVisit = useMemo(() => {
    if (calcMode === 'smartVisit') {
      return recommendedInVisit.filter((r) => selectedActivityIds.includes(r.activity.id));
    }
    return evaluatedRows.filter((r) => r.evalResult.status === 'pass');
  }, [calcMode, recommendedInVisit, selectedActivityIds, evaluatedRows]);

  const bundleConflicts = useMemo(
    () => detectSameVisitConflicts(activeBundleForVisit.map((r) => r.activity)),
    [activeBundleForVisit]
  );

  const totalEstimatedBaht = activeBundleForVisit.reduce(
    (sum, r) => sum + r.activity.estimatedRateBaht,
    0
  );

  function toggleActivity(id: string) {
    setSelectedActivityIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSelectAllRecommended() {
    // Auto-select all passing activities while skipping mutually exclusive 30022 if 30021 exists, or 30073 if 30071 exists
    const chosen: string[] = [];
    const seenCodes = new Set<string>();
    for (const r of recommendedInVisit) {
      if (r.activity.nhsoCode === '30022' && seenCodes.has('30021')) continue;
      if (r.activity.nhsoCode === '30073' && seenCodes.has('30071')) continue;
      chosen.push(r.activity.id);
      seenCodes.add(r.activity.nhsoCode);
    }
    setSelectedActivityIds(chosen);
  }

  function handleExportCsv() {
    const rowsSource = calcMode === 'smartVisit' ? activeBundleForVisit : evaluatedRows;
    const headers = [
      'รหัส PP',
      'รหัส CSMBS',
      'ชื่อกิจกรรม',
      'ผลการตรวจสอบสิทธิ',
      'เหตุผล/เงื่อนไข',
      'อัตราจ่ายอ้างอิง (บาท)',
      'ICD-10',
    ];
    const rows = rowsSource.map(({ activity, evalResult }) => [
      activity.nhsoCode,
      activity.csmbsCode,
      activity.name,
      evalResult.status === 'pass'
        ? 'ผ่านเกณฑ์'
        : evalResult.status === 'warn'
          ? 'ต้องมีหลักฐานเงื่อนไข'
          : 'ไม่เข้าเกณฑ์',
      evalResult.reason,
      evalResult.status === 'pass' ? activity.estimatedRateBaht : 0,
      activity.icd10.join(' / '),
    ]);
    downloadCsv(`pp-visit-plan-${serviceDate}.csv`, headers, rows);
  }

  function handleBuildPayloadFromCalculator() {
    const targetRows =
      activeBundleForVisit.length > 0 ? activeBundleForVisit : evaluatedRows.slice(0, 3);
    if (targetRows.length === 0) return;

    const seq = `NHSO${serviceDate.replace(/-/g, '')}0001`;
    const primaryAct = targetRows[0].activity;
    const seenDiag = new Set<string>();
    const diagList: Array<{ SEQ: string; DIAGTYPE: string; DIAGCODE: string }> = [];
    targetRows.forEach((r) => {
      const code = r.activity.icd10[0] || 'Z000';
      if (!seenDiag.has(code)) {
        seenDiag.add(code);
        diagList.push({
          SEQ: seq,
          DIAGTYPE: diagList.length === 0 ? '1' : '2',
          DIAGCODE: code,
        });
      }
    });

    const payload: Record<string, unknown> = {
      personal: {
        CID: '1103702441180',
        BIRTH: birthDate,
        SEX: sex,
        NATION: '099',
      },
      opd: {
        SEQ: seq,
        DATE_SERV: serviceDate,
        CLINIC: sex === '2' ? '0300' : '0100',
        SBP: 124,
        DBP: 78,
        AUTHEN_CODE: 'AUTH6911230001',
      },
      diagnosis: diagList,
      charge_item: targetRows.map((r) => ({
        SEQ: seq,
        ITEM_CODE: r.activity.nhsoCode,
        CSMBS_CODE: r.activity.csmbsCode,
        CODESYS: r.activity.codesys.split('/')[0].trim(),
        BILLGRCS: r.activity.billgrcs,
        QTY: 1,
        AMOUNT: r.activity.estimatedRateBaht,
      })),
    };

    if (
      flags.pregnant ||
      targetRows.some((r) => r.activity.icd10.some((code) => /^Z3[45]/.test(code)))
    ) {
      payload.prenatal = {
        SEQ: seq,
        PREGNANT_WOMEN_CID: '1103702441180',
        GRAVIDA: '1',
        GA_WEEK: '12',
        GA_DAY: '0',
        LMP: '2026-08-31',
        EDC: '2027-06-07',
      };
    }

    const labItems = targetRows
      .filter((r) => r.activity.tmlt[0] && r.activity.tmlt[0] !== '-')
      .map((r) => ({
        SEQ: seq,
        TMLT_CODE: r.activity.tmlt[0],
        LAB_NAME: r.activity.name,
        RESULT: 'Negative',
      }));
    if (labItems.length > 0) {
      payload.lab = labItems;
    } else if (primaryAct.tmlt[0] && primaryAct.tmlt[0] !== '-') {
      payload.lab = [
        {
          SEQ: seq,
          TMLT_CODE: primaryAct.tmlt[0],
          LAB_NAME: primaryAct.name,
          RESULT: 'Negative',
        },
      ];
    }

    const drugItems = targetRows
      .filter((r) => r.activity.tmt[0] && r.activity.tmt[0] !== '-' && r.activity.group !== 'วัคซีน')
      .map((r) => ({
        SEQ: seq,
        TMT_CODE: r.activity.tmt[0],
        AMOUNT: 30,
        UNIT: 'TAB',
      }));
    if (drugItems.length > 0) {
      payload.drug = drugItems;
    }

    const vaccineAct = targetRows.find((r) => r.activity.group === 'วัคซีน');
    if (vaccineAct) {
      payload.vaccine = [
        {
          SEQ: seq,
          VACCINE_CODE: '815',
          TMT_CODE: vaccineAct.activity.tmt[0] || '701915',
          LOT_NO: 'VAC2611A',
          EXPIRE_DATE: '2027-08-31',
        },
      ];
    }

    onGenerateJsonToValidator(JSON.stringify(payload, null, 2));
  }

  return (
    <section id="calculator" className="py-12 lg:py-16 border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              03. แนะนำชุดเบิกร่วมใน 1 Visit · เช็กสิทธิรายคน · จำลองเป้ารายเดือน
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              ระบบแนะนำรายการ PP ที่เบิกได้พร้อมกันและคำนวณสิทธิ
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              ประเมินจากอายุ เพศ และสถานะทางคลินิก เพื่อค้นหาทุกกิจกรรมที่เบิกพ่วงกันได้ใน Visit เดียว ลดการตกหล่นรายได้และเตือนรหัสซ้ำซ้อนทันที
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2.5 no-print">
            <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setCalcMode('smartVisit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  calcMode === 'smartVisit'
                    ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>แนะนำชุดเบิก 1 Visit</span>
              </button>
              <button
                type="button"
                onClick={() => setCalcMode('eligibility')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  calcMode === 'eligibility'
                    ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                <span>เลือกตรวจทีละรายการ</span>
              </button>
              <button
                type="button"
                onClick={() => setCalcMode('simulator')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  calcMode === 'simulator'
                    ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>จำลองเป้ารายเดือน</span>
              </button>
            </div>

            {calcMode !== 'simulator' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">โปรไฟล์ทดสอบด่วน:</span>
                {SAMPLE_PROFILES.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setBirthDate(p.birth);
                      setSex(p.sex);
                      setFlags(p.flags);
                      setSelectedActivityIds(p.activities);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {calcMode === 'simulator' ? (
          <MonthlyTargetSimulator
            facilityProfileId={facilityProfileId}
            monthlyGoalBaht={monthlyGoalBaht}
            onChangeMonthlyGoalBaht={onChangeMonthlyGoalBaht}
          />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Patient Parameters */}
          <div className="lg:col-span-5 bg-[#F8FAFB] border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            {/* Fast Mobile Frontline Age/BE Year Entry */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#06444E]">
                  กรอกด่วนหน้างาน (พ.ศ. หรือเลือกช่วงอายุ)
                </span>
                <div className="flex items-center gap-1.5">
                  <label htmlFor="quick-be-year" className="text-[11px] text-slate-500">
                    พ.ศ. เกิด:
                  </label>
                  <input
                    id="quick-be-year"
                    type="text"
                    inputMode="numeric"
                    value={quickBeYear}
                    onChange={(e) => handleBeYearChange(e.target.value)}
                    placeholder="เช่น 2503"
                    className="w-20 px-2.5 py-1.5 text-xs font-mono font-bold text-center border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'เด็ก 9 ด.', months: 9 },
                  { label: 'เด็ก 18 ด.', months: 18 },
                  { label: '28 ปี', months: 28 * 12 },
                  { label: '45 ปี', months: 45 * 12 },
                  { label: '55 ปี', months: 55 * 12 },
                  { label: '65 ปี', months: 65 * 12 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyQuickAgeMonths(preset.months)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:border-[#06444E] hover:text-[#06444E] text-slate-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="calc-birth"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  วันเดือนปีเกิด (ค.ศ.)
                </label>
                <input
                  id="calc-birth"
                  type="date"
                  value={birthDate}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setBirthDate(nextVal);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(nextVal)) {
                      setQuickBeYear(String(Number(nextVal.slice(0, 4)) + 543));
                    }
                  }}
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
              <div>
                <label
                  htmlFor="calc-serv"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  วันที่รับบริการ (ค.ศ.)
                </label>
                <input
                  id="calc-serv"
                  type="date"
                  value={serviceDate}
                  onChange={(e) => setServiceDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">อายุที่คำนวณได้ ณ วันรับบริการ</div>
                <div className="text-base font-bold text-[#06444E] tabular-nums mt-0.5">
                  {age.valid
                    ? `${age.years} ปี ${age.monthsRemainder} เดือน ${age.daysRemainder} วัน`
                    : 'วันที่ไม่ถูกต้อง'}
                </div>
              </div>
              {age.valid && (
                <div className="text-xs font-mono text-slate-500 tabular-nums text-right">
                  รวม {age.totalMonths} เดือน
                </div>
              )}
            </div>

            {/* Mobile-only Sticky Instant Verdict */}
            <div className="lg:hidden p-3.5 rounded-xl bg-[#06444E] text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#B7DDE3]">
                  เบิกได้พร้อมกัน {activeBundleForVisit.length} กิจกรรม
                </div>
                <div className="text-lg font-bold tabular-nums">
                  {totalEstimatedBaht.toLocaleString('th-TH')} บาท
                </div>
              </div>
              <button
                type="button"
                disabled={activeBundleForVisit.length === 0}
                onClick={handleBuildPayloadFromCalculator}
                className="px-3 py-2 rounded-lg bg-white text-[#06444E] text-xs font-bold disabled:opacity-45 cursor-pointer shrink-0"
              >
                สร้าง JSON ส่งตรวจ
              </button>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">เพศผู้รับบริการ</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSex('2')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                    sex === '2'
                      ? 'bg-[#06444E] text-white border-[#06444E]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  2 = หญิง
                </button>
                <button
                  type="button"
                  onClick={() => setSex('1')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                    sex === '1'
                      ? 'bg-[#06444E] text-white border-[#06444E]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  1 = ชาย
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                สถานะและเงื่อนไขทางคลินิกเพิ่มเติม
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flags.pregnant}
                    onChange={(e) => setFlags((f) => ({ ...f, pregnant: e.target.checked }))}
                    className="accent-[#06444E]"
                  />
                  <span>กำลังตั้งครรภ์ / คู่สมรส ANC</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flags.postpartum}
                    onChange={(e) => setFlags((f) => ({ ...f, postpartum: e.target.checked }))}
                    className="accent-[#06444E]"
                  />
                  <span>หลังคลอดภายใน 42 วัน</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flags.highRisk}
                    onChange={(e) => setFlags((f) => ({ ...f, highRisk: e.target.checked }))}
                    className="accent-[#06444E]"
                  />
                  <span>เข้าเกณฑ์ 7 กลุ่มเสี่ยง / พันธุกรรม</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flags.tbContact}
                    onChange={(e) => setFlags((f) => ({ ...f, tbContact: e.target.checked }))}
                    className="accent-[#06444E]"
                  />
                  <span>สัมผัสผู้ป่วยวัณโรค (LTBI)</span>
                </label>
              </div>
            </div>

            {calcMode === 'smartVisit' ? (
              <div className="p-4 rounded-xl bg-white border border-[#06444E]/25 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#06444E] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>พบ {recommendedInVisit.length} กิจกรรมที่เข้าเกณฑ์เบิกได้ใน Visit นี้</span>
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ติ๊กเลือกรายการทางขวาที่หน่วยบริการให้บริการจริงในวันนี้ หรือกดปุ่มด้านล่างเพื่อเลือกชุดเบิกคุ้มค่าสูงสุดที่ไม่ซ้ำซ้อนโดยอัตโนมัติ
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSelectAllRecommended}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                  >
                    เลือกชุดแนะนำคุ้มค่าสุดอัตโนมัติ
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedActivityIds([])}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    ล้างการติ๊ก
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700">
                    เลือกกิจกรรมที่ต้องการตรวจสอบ ({selectedActivityIds.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedActivityIds([])}
                    className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    ล้างที่เลือก
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {PP_ACTIVITIES.map((act) => {
                    const checked = selectedActivityIds.includes(act.id);
                    return (
                      <label
                        key={act.id}
                        className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-white border-[#06444E] text-slate-900'
                            : 'bg-white/70 border-slate-200 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleActivity(act.id)}
                          className="mt-0.5 accent-[#06444E]"
                        />
                        <span className="flex-1 leading-snug">
                          <span className="font-mono font-semibold text-[#06444E] mr-1.5">
                            {act.nhsoCode}
                          </span>
                          {act.name}
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums shrink-0">
                          {act.estimatedRateBaht.toLocaleString()} ฿
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Evaluation Results & Multi-Claim Builder */}
          <div className="lg:col-span-7 border border-slate-200 rounded-xl bg-white overflow-hidden">
            <div className="p-5 sm:p-6 bg-[#F8FAFB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Calculator className="w-5 h-5 text-[#06444E] shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs text-slate-500">
                    {calcMode === 'smartVisit'
                      ? `ยอดเบิกรวมใน 1 Visit (เลือกแล้ว ${activeBundleForVisit.length} กิจกรรม)`
                      : 'ประมาณการยอดเบิกชดเชยที่ผ่านเกณฑ์'}
                  </div>
                  <div className="text-2xl font-bold text-[#06444E] tabular-nums">
                    {totalEstimatedBaht.toLocaleString('th-TH', { minimumFractionDigits: 2 })} บาท
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  disabled={activeBundleForVisit.length === 0 && evaluatedRows.length === 0}
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  ส่งออก CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  พิมพ์ใบสรุป
                </button>
                <button
                  type="button"
                  disabled={activeBundleForVisit.length === 0}
                  onClick={handleBuildPayloadFromCalculator}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-40 text-white cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                  สร้าง JSON รวมส่งตรวจ
                </button>
              </div>
            </div>

            {bundleConflicts.length > 0 && (
              <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 space-y-1">
                {bundleConflicts.map((warn) => (
                  <div key={warn} className="flex items-start gap-2 text-xs text-amber-900 font-medium">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{warn}</span>
                  </div>
                ))}
              </div>
            )}

            {evaluatedRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {calcMode === 'smartVisit'
                  ? 'ไม่พบกิจกรรม PP ที่ตรงกับเกณฑ์อายุ/เพศนี้ กรุณาตรวจสอบวันเกิดหรือเลือกเงื่อนไขทางคลินิกเพิ่มเติม'
                  : 'กรุณาเลือกกิจกรรม PP อย่างน้อย 1 รายการทางด้านซ้าย เพื่อตรวจสอบสิทธิและคำนวณอัตราจ่าย'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {evaluatedRows.map(({ activity, evalResult }) => {
                  const isPass = evalResult.status === 'pass';
                  const isWarn = evalResult.status === 'warn';
                  const isPicked = selectedActivityIds.includes(activity.id);

                  return (
                    <div
                      key={activity.id}
                      onClick={() => {
                        if (calcMode === 'smartVisit') toggleActivity(activity.id);
                      }}
                      className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                        calcMode === 'smartVisit'
                          ? isPicked
                            ? 'bg-[#06444E]/4 cursor-pointer'
                            : 'hover:bg-slate-50 cursor-pointer'
                          : ''
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {calcMode === 'smartVisit' && (
                          <input
                            type="checkbox"
                            checked={isPicked}
                            onChange={() => toggleActivity(activity.id)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`เลือกกิจกรรม ${activity.nhsoCode}`}
                            className="mt-1 accent-[#06444E] cursor-pointer"
                          />
                        )}
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-mono text-slate-500 tabular-nums">
                            PP {activity.nhsoCode} · CSMBS {activity.csmbsCode} · ICD-10{' '}
                            {activity.icd10[0]} · {activity.group}
                          </div>
                          <div className="text-sm font-semibold text-slate-900 leading-snug">
                            {activity.name}
                          </div>
                          <div
                            className={`inline-flex items-center gap-1.5 text-xs pt-0.5 ${
                              isPass
                                ? 'text-emerald-700 font-medium'
                                : isWarn
                                  ? 'text-amber-700 font-medium'
                                  : 'text-red-700 font-medium'
                            }`}
                          >
                            {isPass ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : isWarn ? (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              {isPass ? 'ผ่านเกณฑ์: ' : isWarn ? 'มีเงื่อนไขเพิ่มเติม: ' : 'ไม่เข้าเกณฑ์: '}
                              {evalResult.reason}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-sm font-mono font-bold tabular-nums text-slate-900">
                          {isPass
                            ? `${activity.estimatedRateBaht.toLocaleString()} บาท`
                            : '0 บาท'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {activity.frequencyLimit}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
