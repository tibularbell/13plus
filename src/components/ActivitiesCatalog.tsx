import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Link2,
  ListChecks,
  MessageSquare,
  Pin,
  RotateCcw,
  Search,
  TableProperties,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CSMBS_TMLT_CROSSWALK,
  MANUAL_META,
  OFFICIAL_CATEGORIES,
  PP_ACTIVITIES,
  TargetGroup,
} from '../data/ppGuideData';
import { downloadCsv } from '../utils/exportHelpers';

const GROUPS: TargetGroup[] = ['ทั้งหมด', ...OFFICIAL_CATEGORIES];

interface ActivitiesCatalogProps {
  selectedId: string;
  onSelectId: (id: string) => void;
  onAskChatbot: (prompt: string) => void;
  onValidateJson: (jsonText: string) => void;
  pinnedIds: string[];
  onTogglePin: (id: string) => void;
}

export default function ActivitiesCatalog({
  selectedId,
  onSelectId,
  onAskChatbot,
  onValidateJson,
  pinnedIds,
  onTogglePin,
}: ActivitiesCatalogProps) {
  const [catalogMode, setCatalogMode] = useState<'activities' | 'crosswalk'>('activities');
  const [crosswalkSearch, setCrosswalkSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<TargetGroup>('ทั้งหมด');
  const [viewMode, setViewMode] = useState<'form' | 'json'>('form');
  const [copied, setCopied] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [fieldEdits, setFieldEdits] = useState<Record<string, string>>({});

  const categoryCounts = useMemo(() => {
    const counts: Record<TargetGroup, number> = {
      ทั้งหมด: PP_ACTIVITIES.length,
      ฝากครรภ์และมารดา: 0,
      คัดกรองและป้องกันโรค: 0,
      ทารกและสุขภาพเด็ก: 0,
      วางแผนครอบครัว: 0,
      มะเร็งปากมดลูก: 0,
      วัณโรค: 0,
      วัคซีน: 0,
      ตรวจสุขภาพและผู้สูงอายุ: 0,
    };
    for (const act of PP_ACTIVITIES) {
      counts[act.group] += 1;
    }
    return counts;
  }, []);

  const filteredActivities = useMemo(() => {
    if (groupFilter === 'ทั้งหมด') return PP_ACTIVITIES;
    return PP_ACTIVITIES.filter((a) => a.group === groupFilter);
  }, [groupFilter]);

  const activeActivity = useMemo(
    () => PP_ACTIVITIES.find((a) => a.id === selectedId) || PP_ACTIVITIES[0],
    [selectedId]
  );

  const filteredCrosswalk = useMemo(() => {
    const q = crosswalkSearch.trim().toLowerCase();
    return CSMBS_TMLT_CROSSWALK.filter((row) => {
      if (groupFilter !== 'ทั้งหมด' && row.category !== groupFilter) return false;
      if (!q) return true;
      return [
        row.nhsoCode,
        row.csmbsCode,
        row.tmltCode,
        row.serviceName,
        row.icd10Required,
        row.specimenOrCondition,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [crosswalkSearch, groupFilter]);

  function handleExportCrosswalkCsv() {
    const headers = [
      'รหัส PP สปสช.',
      'รหัส CSMBS',
      'รหัส TMLT',
      'หมวดบริการ',
      'ชื่อรายการตรวจ/บริการ',
      'ICD-10 บังคับ',
      'BILLGRCS',
      'สิ่งส่งตรวจและเงื่อนไข',
      'อัตราจ่ายอ้างอิง',
    ];
    const rows = filteredCrosswalk.map((r) => [
      r.nhsoCode,
      r.csmbsCode,
      r.tmltCode,
      r.category,
      r.serviceName,
      r.icd10Required,
      r.billgrcs,
      r.specimenOrCondition,
      r.rateNote,
    ]);
    downloadCsv('pp-csmbs-tmlt-crosswalk.csv', headers, rows);
  }

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const f of activeActivity.formFields) {
      initial[f.field] = f.sampleValue;
    }
    setFieldEdits(initial);
  }, [activeActivity]);

  function validateField(fieldKey: string, val: string): { ok: boolean; message: string } {
    const trimmed = val.trim();
    if (!trimmed) {
      return { ok: false, message: 'จำเป็นต้องกรอกข้อมูล (ห้ามเว้นว่าง)' };
    }
    if (fieldKey.includes('CID') && !/^\d{13}$/.test(trimmed)) {
      return { ok: false, message: 'เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลักติดกัน (ไม่ใส่ขีด)' };
    }
    if (
      (fieldKey.includes('DATE') || fieldKey.includes('LMP') || fieldKey.includes('EDC') || fieldKey.includes('BIRTH')) &&
      !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ) {
      return { ok: false, message: 'รูปแบบวันที่ต้องเป็น ค.ศ. YYYY-MM-DD (เช่น 2026-11-23)' };
    }
    if (fieldKey.includes('DIAGCODE') && trimmed.includes('.')) {
      return { ok: false, message: 'รหัส ICD-10 ใน 13Plus ห้ามใส่จุดทศนิยม (เช่น ใช้ Z390 แทน Z39.0)' };
    }
    return { ok: true, message: 'รูปแบบถูกต้องตามเกณฑ์ 13Plus' };
  }

  const validationResults = useMemo(() => {
    return activeActivity.formFields.map((f) => ({
      ...f,
      currentVal: fieldEdits[f.field] ?? f.sampleValue,
      validation: validateField(f.field, fieldEdits[f.field] ?? f.sampleValue),
    }));
  }, [activeActivity, fieldEdits]);

  const invalidCount = validationResults.filter((v) => !v.validation.ok).length;

  const formattedJson = useMemo(() => {
    return JSON.stringify(activeActivity.sampleJson, null, 2);
  }, [activeActivity]);

  async function handleCopyJson() {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }

  async function handleCopyRefLink() {
    try {
      const refUrl = `${window.location.origin}${window.location.pathname}?pp=${encodeURIComponent(
        activeActivity.nhsoCode
      )}#activities`;
      const refText = `${activeActivity.name} (PP ${activeActivity.nhsoCode} · CSMBS ${activeActivity.csmbsCode})\nอ้างอิง: ${MANUAL_META.subtitle}\nEndpoint: ${MANUAL_META.endpoint}\nลิงก์หน้ากิจกรรม: ${refUrl}`;
      await navigator.clipboard.writeText(refText);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }

  function handleResetSample() {
    const initial: Record<string, string> = {};
    for (const f of activeActivity.formFields) {
      initial[f.field] = f.sampleValue;
    }
    setFieldEdits(initial);
  }

  return (
    <section id="activities" className="py-12 lg:py-16 border-b border-slate-200 bg-[#F8FAFB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              02. รายการกิจกรรม PP ทั้ง 8 หมวด และตัวอย่างการกรอกข้อมูล
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              รหัสเบิกจ่าย PP, CSMBS, TMLT และแบบฟอร์มจำลอง 13Plus
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              เลือกหมวดบริการเพื่อดูรหัส สปสช., CSMBS, ICD-10, TMLT, TMT พร้อมปักหมุดรหัสใช้บ่อยหรือค้นหาตารางจับคู่ TMLT เฉพาะทาง
            </p>
          </div>

          <div className="inline-flex p-1 bg-slate-200/70 rounded-xl border border-slate-200 shrink-0 no-print">
            <button
              type="button"
              onClick={() => setCatalogMode('activities')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                catalogMode === 'activities'
                  ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
              <span>รายการกิจกรรม 8 หมวด</span>
            </button>
            <button
              type="button"
              onClick={() => setCatalogMode('crosswalk')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                catalogMode === 'crosswalk'
                  ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableProperties className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ตารางย่อย CSMBS &amp; TMLT</span>
            </button>
          </div>
        </div>

        {/* 8-Category Filter Buttons with Live Counts */}
        <div className="flex flex-wrap items-center gap-2 mb-6" role="tablist" aria-label="หมวดกิจกรรม PP">
          {GROUPS.map((grp) => {
            const active = groupFilter === grp;
            return (
              <button
                key={grp}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setGroupFilter(grp);
                  const nextList =
                    grp === 'ทั้งหมด'
                      ? PP_ACTIVITIES
                      : PP_ACTIVITIES.filter((a) => a.group === grp);
                  if (nextList.length > 0 && !nextList.some((a) => a.id === activeActivity.id)) {
                    onSelectId(nextList[0].id);
                  }
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#06444E] text-white border-[#06444E]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#06444E]/40 hover:text-[#06444E]'
                }`}
              >
                <span>{grp}</span>
                <span
                  className={`font-mono text-xs tabular-nums px-1.5 py-0.5 rounded ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {categoryCounts[grp]}
                </span>
              </button>
            );
          })}
        </div>

        {catalogMode === 'crosswalk' ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={crosswalkSearch}
                  onChange={(e) => setCrosswalkSearch(e.target.value)}
                  placeholder="ค้นหารหัส CSMBS, TMLT, PP หรือชื่อแล็บ เช่น 320010, Hb Typing, Xpert..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#06444E] focus:ring-2 focus:ring-[#06444E]/15"
                />
              </div>
              <button
                type="button"
                onClick={handleExportCrosswalkCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                ส่งออกตาราง CSMBS &amp; TMLT (.csv)
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">PP</th>
                      <th className="py-3 px-4">CSMBS</th>
                      <th className="py-3 px-4">TMLT 6 หลัก</th>
                      <th className="py-3 px-4">รายการตรวจ / บริการ</th>
                      <th className="py-3 px-4">ICD-10 · BILLGRCS</th>
                      <th className="py-3 px-4">สิ่งส่งตรวจและเงื่อนไข</th>
                      <th className="py-3 px-4 text-right">อัตราจ่าย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCrosswalk.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {row.nhsoCode}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#06444E] whitespace-nowrap">
                          {row.csmbsCode}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {row.tmltCode}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-sm font-medium text-slate-900">{row.serviceName}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{row.category}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {row.icd10Required} · {row.billgrcs}
                        </td>
                        <td className="py-3.5 px-4 text-xs sm:text-sm text-slate-700 max-w-xs">
                          {row.specimenOrCondition}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-right text-[#06444E] whitespace-nowrap">
                          {row.rateNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left selector list */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-medium text-slate-600">
              <span>รายการกิจกรรม ({filteredActivities.length})</span>
              <span className="font-mono tabular-nums">PP / CSMBS</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
              {filteredActivities.map((act) => {
                const isSelected = act.id === activeActivity.id;
                const isPinned = pinnedIds.includes(act.id);
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => onSelectId(act.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#06444E]/5 text-[#06444E]'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                        <span>{act.group}</span>
                        {isPinned && (
                          <Pin className="w-3 h-3 text-[#06444E] shrink-0" aria-label="ปักหมุดแล้ว" />
                        )}
                      </div>
                      <div
                        className={`text-sm font-semibold leading-snug ${
                          isSelected ? 'text-[#06444E]' : 'text-slate-900'
                        }`}
                      >
                        {act.name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-1.5">
                        ICD-10: {act.icd10.join(', ')}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0 mt-0.5">
                      <div className={`font-semibold ${isSelected ? 'text-[#06444E]' : 'text-slate-700'}`}>
                        {act.nhsoCode}
                      </div>
                      <div className="text-slate-400 mt-0.5">{act.csmbsCode}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right detail + interactive form simulator */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
              <div className="space-y-2">
                <div className="text-xs text-slate-500 font-medium font-mono tabular-nums">
                  <span>รหัส PP {activeActivity.nhsoCode}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>CSMBS {activeActivity.csmbsCode}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span className="font-sans">{activeActivity.group}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                  {activeActivity.name}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{activeActivity.notes}</p>

                {/* Focused 13Plus Reference Link Block */}
                <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#06444E]">
                    <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{MANUAL_META.subtitle}</span>
                  </span>
                  <span aria-hidden="true" className="text-slate-300 hidden sm:inline">|</span>
                  <span className="font-mono text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 break-all">
                    {MANUAL_META.endpoint}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    แฟ้ม: <strong className="font-mono text-slate-700">{activeActivity.requiredDatasets.join(', ')}</strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto pt-0.5 no-print">
                    <a
                      href="https://www.nhso.go.th"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#06444E] hover:underline underline-offset-2"
                    >
                      <span>เว็บไซต์ สปสช. (คู่มือ PP/13Plus)</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <a
                      href="#schema"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-[#06444E] hover:underline underline-offset-2"
                    >
                      <span>ตารางโครงสร้างฟิลด์ 13Plus</span>
                    </a>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyRefLink()}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#06444E] hover:underline underline-offset-2 cursor-pointer"
                    >
                      {copiedRef ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                          <span className="text-emerald-700">คัดลอกลิงก์อ้างอิงแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>คัดลอกข้อมูลอ้างอิงรหัส {activeActivity.nhsoCode}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                <button
                  type="button"
                  onClick={() => onTogglePin(activeActivity.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    pinnedIds.includes(activeActivity.id)
                      ? 'bg-[#06444E] text-white border-[#06444E]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#06444E] hover:text-[#06444E]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pinnedIds.includes(activeActivity.id) ? 'ปักหมุดแล้ว' : 'ปักหมุดใช้บ่อย'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskChatbot(
                      `อธิบายเงื่อนไขการเบิกกิจกรรม ${activeActivity.nhsoCode} (CSMBS ${activeActivity.csmbsCode}) - ${activeActivity.name} พร้อมตัวอย่าง JSON 13Plus ที่ถูกต้อง`
                    )
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#06444E] bg-[#06444E]/8 hover:bg-[#06444E]/15 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ถาม AI เรื่องรหัส {activeActivity.nhsoCode}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 mb-1">กลุ่มเป้าหมายและสิทธิ</div>
                <div className="font-medium text-slate-900">{activeActivity.eligibility}</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 mb-1">ความถี่ที่เบิกได้</div>
                <div className="font-medium text-slate-900">{activeActivity.frequencyLimit}</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 mb-1">อัตราจ่ายอ้างอิง</div>
                <div className="font-medium text-slate-900">{activeActivity.rateText}</div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 font-medium">
                    <th className="py-2.5 px-3.5">CSMBS</th>
                    <th className="py-2.5 px-3.5">ICD-10</th>
                    <th className="py-2.5 px-3.5">ICD-9-CM</th>
                    <th className="py-2.5 px-3.5">TMLT</th>
                    <th className="py-2.5 px-3.5">TMT</th>
                    <th className="py-2.5 px-3.5">BILLGRCS / CODESYS</th>
                    <th className="py-2.5 px-3.5">แฟ้ม 13Plus</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-mono text-xs tabular-nums text-slate-900">
                    <td className="py-3 px-3.5 font-semibold text-[#06444E]">
                      {activeActivity.csmbsCode}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-[#06444E]">
                      {activeActivity.icd10.join(', ')}
                    </td>
                    <td className="py-3 px-3.5">{activeActivity.icd9cm.join(', ')}</td>
                    <td className="py-3 px-3.5">{activeActivity.tmlt.join(', ')}</td>
                    <td className="py-3 px-3.5">{activeActivity.tmt.join(', ')}</td>
                    <td className="py-3 px-3.5">
                      {activeActivity.billgrcs} · {activeActivity.codesys}
                    </td>
                    <td className="py-3 px-3.5">{activeActivity.requiredDatasets.join(', ')}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setViewMode('form')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === 'form'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    มุมมองเจ้าหน้าที่ HIS (กรอกฟอร์ม)
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('json')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === 'json'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    มุมมองนักพัฒนา (JSON 13Plus API)
                  </button>
                </div>

                {viewMode === 'form' ? (
                  <div className="flex items-center gap-3 text-xs">
                    {invalidCount === 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ผ่านการตรวจสอบทุกช่อง ({validationResults.length}/{validationResults.length})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                        พบจุดควรแก้ไข {invalidCount} ช่อง
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleResetSample}
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      คืนค่าตัวอย่าง
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onValidateJson(formattedJson)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#06444E] hover:bg-[#05363E] text-white rounded-lg cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ส่งไปตรวจในตัวตรวจสอบ JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          คัดลอก JSON
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {viewMode === 'form' ? (
                <div className="space-y-3">
                  {validationResults.map((item) => (
                    <div
                      key={item.field}
                      className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
                    >
                      <div className="md:col-span-5">
                        <div className="text-sm font-semibold text-slate-900">
                          {item.label}
                          {item.critical && (
                            <span className="ml-1.5 text-xs font-normal text-red-600">
                              *บังคับ
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-slate-500 mt-0.5">{item.field}</div>
                        <div className="text-xs text-slate-600 mt-1">เกณฑ์: {item.rule}</div>
                      </div>
                      <div className="md:col-span-7 space-y-1.5">
                        <input
                          type="text"
                          value={item.currentVal}
                          onChange={(e) =>
                            setFieldEdits((prev) => ({
                              ...prev,
                              [item.field]: e.target.value,
                            }))
                          }
                          aria-label={item.label}
                          className={`w-full px-3 py-2 text-sm font-mono bg-white border rounded-lg focus:outline-none focus:ring-2 ${
                            item.validation.ok
                              ? 'border-slate-300 focus:border-[#06444E] focus:ring-[#06444E]/15'
                              : 'border-amber-400 focus:border-amber-600 focus:ring-amber-200'
                          }`}
                        />
                        <div
                          className={`text-xs flex items-center gap-1.5 ${
                            item.validation.ok ? 'text-emerald-700' : 'text-amber-700 font-medium'
                          }`}
                        >
                          {item.validation.ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{item.validation.message}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-slate-900 text-slate-100 p-4 sm:p-5 overflow-x-auto">
                  <div className="text-xs font-mono text-slate-400 mb-3">
                    POST /stddataset/api/v2/create-std-data
                  </div>
                  <pre className="text-xs sm:text-sm font-mono leading-relaxed text-[#D7ECEF]">
                    <code>{formattedJson}</code>
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
