import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Cloud,
  Download,
  FileCode2,
  HardDrive,
  MessageCircle,
  PhoneCall,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { PP_ACTIVITIES } from '../data/ppGuideData';
import {
  PpRecallCategory,
  PpRecallRecord,
  PpRecallStatus,
  maskCid,
} from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';
import RecallCsvImportModal from './RecallCsvImportModal';
import RecallOutreachPackModal from './RecallOutreachPackModal';

interface PpRecallSectionProps {
  recalls: PpRecallRecord[];
  hcode: string;
  facilityLabel?: string;
  isCloudSynced: boolean;
  syncScopeLabel: string;
  onSaveRecall: (
    entry: Omit<
      PpRecallRecord,
      'id' | 'createdByUid' | 'createdByName' | 'updatedByUid' | 'updatedByName' | 'updatedAtIso'
    > & { id?: string }
  ) => Promise<void> | void;
  onDeleteRecall: (id: string) => Promise<void> | void;
  onLoadDemoRecalls: () => Promise<void> | void;
  onGenerateJsonToValidator: (jsonText: string) => void;
  isReadOnlyViewer?: boolean;
}

const REBOOK_INTERVAL_DAYS: Record<PpRecallCategory, { days: number; label: string }> = {
  anc: { days: 28, label: 'รอบฝากครรภ์/หลังคลอด (+28 วัน)' },
  child: { days: 60, label: 'รอบวัคซีน/DSPM (+60 วัน)' },
  cancer: { days: 365, label: 'รอบคัดกรองประจำปี (+1 ปี)' },
  ncd: { days: 90, label: 'รอบติดตาม NCD (+90 วัน)' },
  fp: { days: 90, label: 'รอบคุมกำเนิด (+90 วัน)' },
  tb: { days: 180, label: 'รอบติดตาม TB (+180 วัน)' },
};

const CATEGORY_META: Record<PpRecallCategory, { label: string; badgeClass: string }> = {
  anc: { label: 'ฝากครรภ์ / หลังคลอด', badgeClass: 'bg-pink-50 text-pink-800 border-pink-200' },
  child: { label: 'เด็ก / วัคซีน / DSPM', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  cancer: { label: 'คัดกรองมะเร็ง', badgeClass: 'bg-purple-50 text-purple-800 border-purple-200' },
  ncd: { label: 'NCD / ผู้สูงอายุ', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200' },
  fp: { label: 'วางแผนครอบครัว', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200' },
  tb: { label: 'วัณโรค / ผู้สัมผัส', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
};

const STATUS_META: Record<PpRecallStatus, { label: string; badgeClass: string }> = {
  overdue: { label: 'เลยกำหนดนัด', badgeClass: 'bg-red-50 text-red-800 border-red-200' },
  upcoming: { label: 'ถึงกำหนดติดตาม', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200' },
  contacted: { label: 'โทร/นัดแล้ว', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  completed: { label: 'รับบริการแล้ว', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

function offsetDaysIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export const DEMO_PP_RECALLS: Array<
  Omit<
    PpRecallRecord,
    'id' | 'createdByUid' | 'createdByName' | 'updatedByUid' | 'updatedByName' | 'updatedAtIso'
  >
> = [
  {
    patientLabel: 'หญิงตั้งครรภ์ ร.01 (GA 20 wks)',
    cidMasked: '1-4099-xxxxx-21-4',
    phoneHint: 'หมู่ 3 · โทร xxx-8412',
    category: 'anc',
    activityCode: '30013',
    dueDate: offsetDaysIso(-5),
    status: 'overdue',
    estimatedBaht: 600,
    note: 'นัดอัลตราซาวด์ไตรมาส 2 (16-24 สัปดาห์) และฝากครรภ์ครั้งที่ 4',
  },
  {
    patientLabel: 'ด.ช. ท.02 (อายุ 9 เดือน)',
    cidMasked: '1-1037-xxxxx-55-9',
    phoneHint: 'หมู่ 1 · มารดา xxx-3309',
    category: 'child',
    activityCode: '30031',
    dueDate: offsetDaysIso(-2),
    status: 'overdue',
    estimatedBaht: 150,
    note: 'ครบวัยตรวจ DSPM 9 เดือน + วัคซีน MMR เข็มที่ 1',
  },
  {
    patientLabel: 'น.ส. ม.03 (อายุ 36 ปี)',
    cidMasked: '3-3012-xxxxx-18-2',
    phoneHint: 'หมู่ 5 · โทร xxx-9920',
    category: 'cancer',
    activityCode: '30021',
    dueDate: offsetDaysIso(3),
    status: 'upcoming',
    estimatedBaht: 450,
    note: 'กลุ่มเป้าหมาย HPV DNA Test รอบ 5 ปี ยังไม่เคยตรวจ',
  },
  {
    patientLabel: 'นาย ส.04 (อายุ 58 ปี)',
    cidMasked: '3-4501-xxxxx-74-1',
    phoneHint: 'หมู่ 2 · โทร xxx-1154',
    category: 'cancer',
    activityCode: '30025',
    dueDate: offsetDaysIso(5),
    status: 'contacted',
    estimatedBaht: 120,
    note: 'ส่งชุด FIT Test กลับตรวจมะเร็งลำไส้ใหญ่ (โทรเตือนแล้ว)',
  },
  {
    patientLabel: 'นาง ว.05 (อายุ 64 ปี)',
    cidMasked: '3-1009-xxxxx-03-7',
    phoneHint: 'หมู่ 4 · อสม.สมชายดูแล',
    category: 'ncd',
    activityCode: '30051',
    dueDate: offsetDaysIso(-8),
    status: 'overdue',
    estimatedBaht: 250,
    note: 'คัดกรองความดัน-เบาหวาน-ความเสี่ยง CVD ประจำปีงบประมาณ',
  },
  {
    patientLabel: 'นาง จ.06 (หลังคลอด 14 วัน)',
    cidMasked: '1-5099-xxxxx-62-8',
    phoneHint: 'หมู่ 6 · โทร xxx-7740',
    category: 'anc',
    activityCode: '30015',
    dueDate: offsetDaysIso(2),
    status: 'upcoming',
    estimatedBaht: 200,
    note: 'ตรวจเยี่ยมหลังคลอดครั้งที่ 2 ภายใน 42 วัน',
  },
];

function inferEffectiveStatus(item: PpRecallRecord, todayIso: string): PpRecallStatus {
  if (item.status === 'upcoming' && item.dueDate < todayIso) {
    return 'overdue';
  }
  return item.status;
}

function buildRecallVisitJson(item: PpRecallRecord, hcode: string): string {
  const act = PP_ACTIVITIES.find((a) => a.nhsoCode === item.activityCode);
  const todayIso = new Date().toISOString().slice(0, 10);
  const seq = `RCL${todayIso.replace(/-/g, '')}${item.activityCode.slice(-3)}`;

  const payload: Record<string, unknown> = {
    personal: {
      HCODE: hcode || '11001',
      CID: '1103702441180',
      BIRTH: item.category === 'child' ? '2026-02-10' : item.category === 'ncd' ? '1962-04-15' : '1994-06-20',
      SEX: item.category === 'anc' || item.activityCode === '30021' || item.activityCode === '30022' ? '2' : '1',
      NATION: '099',
    },
    opd: {
      SEQ: seq,
      DATE_SERV: todayIso,
      SERVPLACE: '1',
      MAININSCL: 'UCS',
      CLINIC: item.category === 'anc' ? '0300' : '0100',
    },
    diagnosis: [
      {
        SEQ: seq,
        DIAGTYPE: '1',
        DIAGCODE: act?.icd10[0] || 'Z000',
      },
    ],
    charge_item: [
      {
        SEQ: seq,
        ITEM_CODE: item.activityCode,
        CSMBS_CODE: act?.csmbsCode || '-',
        CODESYS: act?.codesys.split('/')[0].trim() || 'NHSO_PP',
        BILLGRCS: act?.billgrcs || '12',
        QTY: 1,
        AMOUNT: item.estimatedBaht || act?.estimatedRateBaht || 0,
      },
    ],
  };

  if (item.category === 'anc') {
    payload.prenatal = {
      SEQ: seq,
      PREGNANT_WOMEN_CID: '1103702441180',
      GRAVIDA: '1',
      GA_WEEK: '20',
      GA_DAY: '0',
      LMP: '2026-07-01',
      EDC: '2027-04-07',
    };
  }

  return JSON.stringify(payload, null, 2);
}

export default function PpRecallSection({
  recalls,
  hcode,
  facilityLabel = 'หน่วยบริการ',
  isCloudSynced,
  syncScopeLabel,
  onSaveRecall,
  onDeleteRecall,
  onLoadDemoRecalls,
  onGenerateJsonToValidator,
  isReadOnlyViewer = false,
}: PpRecallSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | PpRecallStatus>('all');
  const [catFilter, setCatFilter] = useState<'all' | PpRecallCategory>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [showOutreachPack, setShowOutreachPack] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyDemo, setBusyDemo] = useState(false);

  // Add form state
  const [patientLabel, setPatientLabel] = useState('');
  const [cidInput, setCidInput] = useState('');
  const [phoneHint, setPhoneHint] = useState('');
  const [category, setCategory] = useState<PpRecallCategory>('anc');
  const [activityCode, setActivityCode] = useState('30011');
  const [dueDate, setDueDate] = useState(() => offsetDaysIso(3));
  const [estimatedBaht, setEstimatedBaht] = useState('350');
  const [note, setNote] = useState('');

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const enrichedRecalls = useMemo(() => {
    return recalls.map((item) => ({
      ...item,
      effectiveStatus: inferEffectiveStatus(item, todayIso),
    }));
  }, [recalls, todayIso]);

  const stats = useMemo(() => {
    const overdue = enrichedRecalls.filter((r) => r.effectiveStatus === 'overdue');
    const upcoming = enrichedRecalls.filter((r) => r.effectiveStatus === 'upcoming');
    const contacted = enrichedRecalls.filter((r) => r.effectiveStatus === 'contacted');
    const completed = enrichedRecalls.filter((r) => r.effectiveStatus === 'completed');
    const openItems = enrichedRecalls.filter((r) => r.effectiveStatus !== 'completed');
    const recoverableBaht = openItems.reduce((s, r) => s + r.estimatedBaht, 0);
    return {
      total: enrichedRecalls.length,
      overdueCount: overdue.length,
      upcomingCount: upcoming.length,
      contactedCount: contacted.length,
      completedCount: completed.length,
      recoverableBaht,
    };
  }, [enrichedRecalls]);

  const visibleRecalls = useMemo(() => {
    return enrichedRecalls.filter((r) => {
      if (statusFilter !== 'all' && r.effectiveStatus !== statusFilter) return false;
      if (catFilter !== 'all' && r.category !== catFilter) return false;
      return true;
    });
  }, [enrichedRecalls, statusFilter, catFilter]);

  function handleActivitySelect(code: string) {
    setActivityCode(code);
    const matched = PP_ACTIVITIES.find((a) => a.nhsoCode === code);
    if (matched) {
      setEstimatedBaht(String(matched.estimatedRateBaht));
    }
  }

  async function handleSubmitNewRecall(e: FormEvent) {
    e.preventDefault();
    if (!patientLabel.trim()) return;
    setBusyId('new');
    try {
      await onSaveRecall({
        patientLabel: patientLabel.trim(),
        cidMasked: maskCid(cidInput),
        phoneHint: phoneHint.trim() || 'ติดต่อหน้างาน',
        category,
        activityCode,
        dueDate,
        status: dueDate < todayIso ? 'overdue' : 'upcoming',
        estimatedBaht: Math.max(0, Number(estimatedBaht) || 0),
        note: note.trim(),
      });
      setPatientLabel('');
      setCidInput('');
      setPhoneHint('');
      setNote('');
      setShowAddForm(false);
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatusChange(item: PpRecallRecord, nextStatus: PpRecallStatus) {
    if (isReadOnlyViewer) return;
    setBusyId(item.id);
    setActionNotice(null);
    try {
      await onSaveRecall({
        id: item.id,
        patientLabel: item.patientLabel,
        cidMasked: item.cidMasked,
        phoneHint: item.phoneHint,
        category: item.category,
        activityCode: item.activityCode,
        dueDate: item.dueDate,
        status: nextStatus,
        estimatedBaht: item.estimatedBaht,
        note: item.note,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleNoAnswerReschedule(item: PpRecallRecord) {
    if (isReadOnlyViewer) return;
    setBusyId(item.id);
    setActionNotice(null);
    const nextDue = offsetDaysIso(7);
    const stamp = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
    const nextNote = `${item.note ? `${item.note} · ` : ''}[${stamp}: ไม่รับสาย เลื่อนนัดโทรซ้ำ ${nextDue}]`;
    try {
      await onSaveRecall({
        id: item.id,
        patientLabel: item.patientLabel,
        cidMasked: item.cidMasked,
        phoneHint: item.phoneHint,
        category: item.category,
        activityCode: item.activityCode,
        dueDate: nextDue,
        status: 'contacted',
        estimatedBaht: item.estimatedBaht,
        note: nextNote.slice(0, 200),
      });
      setActionNotice(`บันทึก "${item.patientLabel}" ไม่รับสาย และตั้งนัดโทรซ้ำวันที่ ${nextDue} เรียบร้อยแล้ว`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCompleteAndRebook(item: PpRecallRecord) {
    if (isReadOnlyViewer) return;
    setBusyId(item.id);
    setActionNotice(null);
    const preset = REBOOK_INTERVAL_DAYS[item.category];
    const nextDue = offsetDaysIso(preset.days);
    const stamp = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
    try {
      await onSaveRecall({
        id: item.id,
        patientLabel: item.patientLabel,
        cidMasked: item.cidMasked,
        phoneHint: item.phoneHint,
        category: item.category,
        activityCode: item.activityCode,
        dueDate: item.dueDate,
        status: 'completed',
        estimatedBaht: item.estimatedBaht,
        note: `${item.note ? `${item.note} · ` : ''}[${stamp}: รับบริการแล้ว & นัดรอบถัดไป ${nextDue}]`.slice(
          0,
          200
        ),
      });
      await onSaveRecall({
        patientLabel: item.patientLabel,
        cidMasked: item.cidMasked,
        phoneHint: item.phoneHint,
        category: item.category,
        activityCode: item.activityCode,
        dueDate: nextDue,
        status: 'upcoming',
        estimatedBaht: item.estimatedBaht,
        note: `นัดซ้ำอัตโนมัติ ${preset.label} (ต่อจากรอบ ${item.dueDate})`,
      });
      setActionNotice(
        `ปิดรอบ "${item.patientLabel}" และสร้างนัดรอบถัดไป (${nextDue} · ${preset.label}) อัตโนมัติเรียบร้อยแล้ว`
      );
    } finally {
      setBusyId(null);
    }
  }

  function handleExportRecallCsv() {
    const headers = [
      'ผู้รับบริการ/HN',
      'CID (ปกปิด)',
      'พื้นที่/เบอร์ติดต่อ',
      'หมวดบริการ',
      'รหัส PP',
      'วันครบกำหนด',
      'สถานะติดตาม',
      'รายได้คาดการณ์ (บาท)',
      'หมายเหตุคลินิก',
    ];
    const rows = visibleRecalls.map((r) => [
      r.patientLabel,
      r.cidMasked,
      r.phoneHint,
      CATEGORY_META[r.category].label,
      r.activityCode,
      r.dueDate,
      STATUS_META[r.effectiveStatus].label,
      r.estimatedBaht,
      r.note,
    ]);
    downloadCsv(`pp-recall-outreach-${todayIso}.csv`, headers, rows);
  }

  return (
    <section id="recall" className="py-12 lg:py-16 border-b border-slate-200 bg-[#F8FAFB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              03.5 ตัวช่วยติดตามนัดและกลุ่มเป้าหมายตกหล่น (PP Recall &amp; Outreach)
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              คิวติดตามนัด ANC · วัคซีนเด็ก · คัดกรองมะเร็งที่ถึงรอบเบิก
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              เก็บรายชื่อกลุ่มเป้าหมายแบบปกปิดเลขบัตรประชาชน (Masked CID) เพื่อตามมารับบริการให้ครบตามเกณฑ์ ไม่เสียสิทธิรายได้ PP และกดสร้าง JSON เตรียมส่งเบิกได้ทันทีเมื่อมารับบริการ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                isCloudSynced
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {isCloudSynced ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <HardDrive className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              )}
              <span>{syncScopeLabel}</span>
            </span>

            {recalls.length === 0 && (
              <button
                type="button"
                disabled={busyDemo}
                onClick={async () => {
                  setBusyDemo(true);
                  try {
                    await onLoadDemoRecalls();
                  } finally {
                    setBusyDemo(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#06444E]/30 bg-white hover:bg-[#06444E]/5 text-[#06444E] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>โหลดกลุ่มเสี่ยงตัวอย่าง 6 ราย</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCsvImport(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#06444E]/30 bg-white hover:bg-[#06444E]/5 text-[#06444E] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>นำเข้า CSV จาก HIS</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOutreachPack(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ชุดงาน อสม. &amp; LINE</span>
            </button>

            <button
              type="button"
              disabled={isReadOnlyViewer}
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เพิ่มคิวติดตามนัด</span>
            </button>

            <button
              type="button"
              disabled={visibleRecalls.length === 0}
              onClick={handleExportRecallCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ส่งออกใบงานโทร (.csv)</span>
            </button>
          </div>
        </div>

        {actionNotice && (
          <div className="mb-4 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 font-medium flex items-center justify-between gap-2 no-print">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-emerald-700 hover:underline text-[11px] cursor-pointer"
            >
              ซ่อน
            </button>
          </div>
        )}

        {/* Summary KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
          <div className="p-4 rounded-xl border border-red-200 bg-red-50/50">
            <div className="text-xs font-medium text-red-800 inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เลยกำหนดนัด (Overdue)</span>
            </div>
            <div className="text-2xl font-bold text-red-700 tabular-nums mt-1">
              {stats.overdueCount} ราย
            </div>
            <div className="text-[11px] text-red-700/80 mt-0.5">ควรโทรติดตามเร่งด่วน</div>
          </div>

          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50">
            <div className="text-xs font-medium text-amber-900 inline-flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ถึงกำหนด &amp; นัดแล้ว</span>
            </div>
            <div className="text-2xl font-bold text-amber-800 tabular-nums mt-1">
              {stats.upcomingCount + stats.contactedCount} ราย
            </div>
            <div className="text-[11px] text-amber-800/80 mt-0.5">
              ติดต่อแล้ว {stats.contactedCount} ราย
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[#06444E]/20 bg-[#06444E] text-white">
            <div className="text-xs font-medium text-[#B7DDE3]">มูลค่า PP ที่รอเก็บตก</div>
            <div className="text-2xl font-bold tabular-nums mt-1">
              {stats.recoverableBaht.toLocaleString('th-TH')} ฿
            </div>
            <div className="text-[11px] text-[#D7ECEF] mt-0.5">
              รายได้เพิ่มเมื่อตามมารับบริการครบ
            </div>
          </div>

          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50">
            <div className="text-xs font-medium text-emerald-800 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>มารับบริการสำเร็จแล้ว</span>
            </div>
            <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
              {stats.completedCount} ราย
            </div>
            <div className="text-[11px] text-emerald-700/80 mt-0.5">
              ปิดนัดจากทั้งหมด {stats.total} ราย
            </div>
          </div>
        </div>

        {/* Add Form */}
        {showAddForm && (
          <form
            onSubmit={(e) => void handleSubmitNewRecall(e)}
            className="mb-6 p-5 rounded-xl bg-white border border-[#06444E]/30 shadow-sm space-y-4 no-print"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">
                เพิ่มรายชื่อเป้าหมายติดตามนัด PP (ปกปิดเลขบัตร CID อัตโนมัติ)
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                ปิดฟอร์ม
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ชื่อย่อ / HN ผู้รับบริการ *
                </label>
                <input
                  type="text"
                  required
                  value={patientLabel}
                  onChange={(e) => setPatientLabel(e.target.value)}
                  placeholder="เช่น หญิงตั้งครรภ์ ก. (HN 4512)"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  เลข 13 หลัก (ระบบจะ Mask ก่อนบันทึก)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={13}
                  value={cidInput}
                  onChange={(e) => setCidInput(e.target.value.replace(/\D/g, '').slice(0, 13))}
                  placeholder="เช่น 1103702441180"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  หมู่บ้าน / เบอร์โทรย่อ / อสม.
                </label>
                <input
                  type="text"
                  value={phoneHint}
                  onChange={(e) => setPhoneHint(e.target.value)}
                  placeholder="เช่น หมู่ 2 · โทร xxx-1234"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  หมวดคลินิกติดตาม
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PpRecallCategory)}
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                >
                  {Object.entries(CATEGORY_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  กิจกรรม PP ที่ครบกำหนด
                </label>
                <select
                  value={activityCode}
                  onChange={(e) => handleActivitySelect(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                >
                  {PP_ACTIVITIES.map((act) => (
                    <option key={act.id} value={act.nhsoCode}>
                      {act.nhsoCode} · {act.name} ({act.estimatedRateBaht} ฿)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  วันครบกำหนดนัด
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  รายได้คาดการณ์ (บาท)
                </label>
                <input
                  type="number"
                  min={0}
                  value={estimatedBaht}
                  onChange={(e) => setEstimatedBaht(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  หมายเหตุคลินิก / จุดที่ต้องตรวจ
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น นัดฉีดวัคซีน MMR เข็ม 1 + ตรวจ DSPM 9 เดือน"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
              <button
                type="submit"
                disabled={busyId === 'new'}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer shrink-0"
              >
                {busyId === 'new' ? 'กำลังบันทึก...' : 'บันทึกรายการติดตาม'}
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 no-print">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `ทั้งหมด (${stats.total})` },
                { id: 'overdue', label: `เลยกำหนด (${stats.overdueCount})` },
                { id: 'upcoming', label: `ถึงกำหนด (${stats.upcomingCount})` },
                { id: 'contacted', label: `ติดต่อแล้ว (${stats.contactedCount})` },
                { id: 'completed', label: `รับบริการแล้ว (${stats.completedCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusFilter(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                  statusFilter === t.id
                    ? 'bg-[#06444E] text-white border-[#06444E]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#06444E]/40'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | PpRecallCategory)}
            aria-label="กรองตามหมวดคลินิก"
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#06444E]"
          >
            <option value="all">ทุกหมวดคลินิก</option>
            {Object.entries(CATEGORY_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        {/* List */}
        {visibleRecalls.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <BellRing className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-800">
              ยังไม่มีรายการติดตามเป้าหมายในสถานะนี้
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              กด &ldquo;โหลดกลุ่มเสี่ยงตัวอย่าง 6 ราย&rdquo; เพื่อทดลองระบบ หรือกด &ldquo;เพิ่มคิวติดตามนัด&rdquo; เพื่อบันทึกรายชื่อผู้ป่วยที่ถึงรอบนัด
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {visibleRecalls.map((item) => {
              const catInfo = CATEGORY_META[item.category];
              const stInfo = STATUS_META[item.effectiveStatus];
              const matchedAct = PP_ACTIVITIES.find((a) => a.nhsoCode === item.activityCode);
              const isBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${stInfo.badgeClass}`}
                        >
                          {stInfo.label}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border ${catInfo.badgeClass}`}
                        >
                          {catInfo.label}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#06444E] tabular-nums">
                        +{item.estimatedBaht.toLocaleString('th-TH')} ฿
                      </span>
                    </div>

                    <div>
                      <div className="text-sm font-bold text-slate-900">{item.patientLabel}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">
                        CID: {item.cidMasked || '-'} · {item.phoneHint} · นัด{' '}
                        <strong className="text-slate-800">{item.dueDate}</strong>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#F8FAFB] border border-slate-200/80 text-xs">
                      <div className="font-semibold text-[#06444E]">
                        PP {item.activityCode}
                        {matchedAct ? ` · ${matchedAct.name}` : ''}
                      </div>
                      {item.note && <div className="text-slate-600 mt-0.5">{item.note}</div>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 no-print">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onGenerateJsonToValidator(buildRecallVisitJson(item, hcode))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>สร้าง JSON ส่งเบิก</span>
                      </button>

                      {item.effectiveStatus !== 'contacted' &&
                        item.effectiveStatus !== 'completed' && (
                          <button
                            type="button"
                            disabled={isBusy || isReadOnlyViewer}
                            onClick={() => void handleStatusChange(item, 'contacted')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 disabled:opacity-45 text-sky-900 cursor-pointer"
                          >
                            <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>โทรนัดแล้ว</span>
                          </button>
                        )}

                      {item.effectiveStatus !== 'completed' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy || isReadOnlyViewer}
                            onClick={() => void handleNoAnswerReschedule(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 disabled:opacity-45 text-amber-900 cursor-pointer"
                          >
                            <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>ไม่รับสาย +7 วัน</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy || isReadOnlyViewer}
                            onClick={() => void handleCompleteAndRebook(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 text-emerald-900 cursor-pointer"
                            title={`ปิดรอบนี้และสร้างนัดถัดไปอัตโนมัติ (${REBOOK_INTERVAL_DAYS[item.category].label})`}
                          >
                            <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>รับบริการ &amp; นัดซ้ำ</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy || isReadOnlyViewer}
                            onClick={() => void handleStatusChange(item, 'completed')}
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>ปิดรอบ</span>
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isBusy || isReadOnlyViewer}
                      onClick={() => void onDeleteRecall(item.id)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 cursor-pointer"
                      aria-label={`ลบรายการติดตาม ${item.patientLabel}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <RecallCsvImportModal
        open={showCsvImport}
        isReadOnlyViewer={isReadOnlyViewer}
        onClose={() => setShowCsvImport(false)}
        onImportBatch={async (items) => {
          let added = 0;
          for (const entry of items) {
            await onSaveRecall(entry);
            added += 1;
          }
          setActionNotice(`นำเข้ารายชื่อกลุ่มเป้าหมายจาก CSV เรียบร้อยแล้ว ${added} ราย`);
          return added;
        }}
      />

      <RecallOutreachPackModal
        open={showOutreachPack}
        recalls={recalls}
        facilityLabel={facilityLabel}
        hcode={hcode}
        onClose={() => setShowOutreachPack(false)}
      />
    </section>
  );
}
