import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  FileCheck2,
  FileCode2,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CASE_STUDIES,
  MANUAL_META,
  NHSO_ERROR_CODES,
  PP_ACTIVITIES,
  THIRTEEN_PLUS_DATASETS,
} from '../data/ppGuideData';

import { WorkspaceTabId } from './WorkspaceContextBar';

export interface SearchJumpTarget {
  type: 'activity' | 'schema' | 'case' | 'error';
  id: string;
}

interface SmartSearchResponse {
  summary: string;
  matchedActivityIds: string[];
  suggestedCodes: string[];
}

interface HeroSearchProps {
  onSelectTarget: (target: SearchJumpTarget) => void;
  onAskChatbot: (prompt: string) => void;
  onNavigateSection?: (sectionId: string, targetTab: WorkspaceTabId) => void;
}

const QUICK_SEARCH_TERMS = [
  'Fit Test',
  '30015 ตรวจหลังคลอด',
  'Z340 ฝากครรภ์',
  'CSMBS 31105',
  'ไตรโฟรีน 737390',
  'ฝังยาคุมกำเนิด',
];

export default function HeroSearch({
  onSelectTarget,
  onAskChatbot,
  onNavigateSection,
}: HeroSearchProps) {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<SmartSearchResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const instantMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [];
    }

    const results: Array<{
      type: 'activity' | 'schema' | 'case' | 'error';
      id: string;
      title: string;
      meta: string;
    }> = [];

    for (const act of PP_ACTIVITIES) {
      const haystack = [
        act.nhsoCode,
        act.csmbsCode,
        act.name,
        act.group,
        act.eligibility,
        act.notes,
        ...act.icd10,
        ...act.icd9cm,
        ...act.tmlt,
        ...act.tmt,
      ]
        .join(' ')
        .toLowerCase();

      if (haystack.includes(q)) {
        results.push({
          type: 'activity',
          id: act.id,
          title: `${act.nhsoCode} · ${act.name}`,
          meta: `${act.group} · CSMBS ${act.csmbsCode} · ICD-10: ${act.icd10.join(', ')}`,
        });
      }
    }

    for (const ds of THIRTEEN_PLUS_DATASETS) {
      const haystack = [
        ds.name,
        ds.thaiName,
        ds.purpose,
        ...ds.fields.map((f) => `${f.key} ${f.description}`),
      ]
        .join(' ')
        .toLowerCase();

      if (haystack.includes(q)) {
        results.push({
          type: 'schema',
          id: ds.id,
          title: `${ds.name} — ${ds.thaiName}`,
          meta: `โครงสร้าง 13Plus · ${ds.whenRequired}`,
        });
      }
    }

    for (const c of CASE_STUDIES) {
      const haystack = [
        c.code,
        c.title,
        c.scenario,
        c.commonRejectReason,
        c.fixSolution,
        ...c.correctCodes.map((k) => `${k.label} ${k.value}`),
      ]
        .join(' ')
        .toLowerCase();

      if (haystack.includes(q)) {
        results.push({
          type: 'case',
          id: c.id,
          title: `${c.code} · ${c.title}`,
          meta: `กรณีศึกษา · ${c.category}`,
        });
      }
    }

    for (const errItem of NHSO_ERROR_CODES) {
      const haystack = [
        errItem.code,
        errItem.category,
        errItem.systemMessage,
        errItem.cause,
        errItem.affectedField,
        errItem.fixAction,
      ]
        .join(' ')
        .toLowerCase();

      if (haystack.includes(q)) {
        results.push({
          type: 'error',
          id: errItem.code,
          title: `${errItem.code} · ${errItem.systemMessage}`,
          meta: `รหัส Error สปสช. · ${errItem.affectedField}`,
        });
      }
    }

    return results.slice(0, 8);
  }, [query]);

  async function runSmartSearch(searchText?: string) {
    const targetQuery = (searchText ?? query).trim();
    if (!targetQuery) {
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: targetQuery }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถค้นหาอัจฉริยะได้');
      }
      setAiResult(data as SmartSearchResponse);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการค้นหาอัตโนมัติ');
    } finally {
      setAiLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSmartSearch();
  }

  function handleClear() {
    setQuery('');
    setAiResult(null);
    setAiError(null);
  }

  return (
    <section id="top" className="bg-[#06444E] text-white border-b border-[#05353D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="text-sm text-[#9AD3DC] font-medium tracking-wide">
              {MANUAL_META.subtitle}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-tight text-white [text-wrap:balance]">
              {MANUAL_META.title}
            </h1>

            <p className="text-base sm:text-lg text-[#D7ECEF] leading-relaxed max-w-2xl">
              คู่มืออ้างอิงมาตรฐาน <span className="font-mono font-medium text-white">13Plus</span> ครบทั้ง 8 หมวดบริการสำหรับเจ้าหน้าที่เวชระเบียนและทีมพัฒนา HIS
              พร้อมรหัส CSMBS / ICD-10 / TMLT / TMT ตัวตรวจสอบ JSON อัตโนมัติ กรณีศึกษา และผู้ช่วยตอบคำถาม 24 ชั่วโมง
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#B7DDE3]">
              <span>ครบ 8 หมวดกิจกรรม PP</span>
              <span aria-hidden="true">·</span>
              <span>คำนวณสิทธิและอัตราจ่าย</span>
              <span aria-hidden="true">·</span>
              <span>ตรวจ JSON และรหัส Error สปสช.</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white text-slate-900 rounded-xl border border-slate-200 p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between gap-4 mb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  ค้นหาข้อมูลอัตโนมัติ
                </h2>
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  ICD · TMLT · TMT · CSMBS
                </span>
              </div>

              <form onSubmit={handleSubmit} className="relative">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 flex items-center">
                    <Search
                      className="w-4 h-4 text-[#06444E] absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={query}
                      onFocus={() => setIsFocused(true)}
                      onBlur={() => setTimeout(() => setIsFocused(false), 180)}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        if (!e.target.value.trim()) {
                          setAiResult(null);
                          setAiError(null);
                        }
                      }}
                      placeholder="ค้นหาชื่อบริการ เช่น Fit, ฝากครรภ์ หรือรหัส ICD, TMLT, TMT, CSMBS"
                      className="w-full pl-10 pr-20 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#06444E] focus:ring-2 focus:ring-[#06444E]/15"
                    />
                    <button
                      type="submit"
                      disabled={aiLoading || !query.trim()}
                      className="absolute right-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {aiLoading ? (
                        <span className="inline-flex items-center gap-1">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ค้นหา
                        </span>
                      ) : (
                        'ค้นหา AI'
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={!query && !aiResult}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#06444E] bg-[#06444E]/6 hover:bg-[#06444E]/12 disabled:opacity-40 border border-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ล้าง</span>
                  </button>
                </div>

                {isFocused && instantMatches.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg z-20 max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {instantMatches.map((item) => (
                      <button
                        key={`${item.type}-${item.id}`}
                        type="button"
                        onMouseDown={() => {
                          onSelectTarget({ type: item.type, id: item.id });
                          setIsFocused(false);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 truncate">
                            {item.meta}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      </button>
                    ))}
                  </div>
                )}
              </form>

              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-500">
                <span>คำค้นแนะนำ:</span>
                {QUICK_SEARCH_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      runSmartSearch(term);
                    }}
                    className="text-[#06444E] hover:underline underline-offset-2 font-medium cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>

              {aiError && (
                <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {aiError}
                </div>
              )}

              {aiResult && (
                <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
                  <div className="text-sm text-slate-800 leading-relaxed">
                    {aiResult.summary}
                  </div>
                  {aiResult.suggestedCodes.length > 0 && (
                    <div className="text-xs text-slate-600 font-mono tabular-nums">
                      รหัสแนะนำ: {aiResult.suggestedCodes.join(' · ')}
                    </div>
                  )}
                  {aiResult.matchedActivityIds.length > 0 && (
                    <div className="space-y-1.5">
                      {aiResult.matchedActivityIds.map((actId) => {
                        const found = PP_ACTIVITIES.find((a) => a.id === actId);
                        if (!found) return null;
                        return (
                          <button
                            key={found.id}
                            type="button"
                            onClick={() => onSelectTarget({ type: 'activity', id: found.id })}
                            className="w-full text-left px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-[#06444E] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate">
                              {found.nhsoCode} (CSMBS {found.csmbsCode}) · {found.name}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onAskChatbot(`ขอรายละเอียดเพิ่มเติมและตัวอย่าง JSON 13Plus สำหรับ: ${query}`)
                      }
                      className="text-xs font-medium text-[#06444E] hover:underline cursor-pointer"
                    >
                      ถามผู้ช่วย AI 24 ชม. ต่อเรื่องนี้ →
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiResult(null)}
                      className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                    >
                      ซ่อนผลลัพธ์
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <a
                  href="#activities"
                  onClick={(e) => {
                    if (onNavigateSection) {
                      e.preventDefault();
                      onNavigateSection('activities', 'frontline');
                    }
                  }}
                  className="flex items-center gap-1.5 text-slate-700 hover:text-[#06444E] font-medium"
                >
                  <BookOpen className="w-4 h-4 text-[#06444E] shrink-0" aria-hidden="true" />
                  <span>กิจกรรม 8 หมวด</span>
                </a>
                <a
                  href="#calculator"
                  onClick={(e) => {
                    if (onNavigateSection) {
                      e.preventDefault();
                      onNavigateSection('calculator', 'frontline');
                    }
                  }}
                  className="flex items-center gap-1.5 text-slate-700 hover:text-[#06444E] font-medium"
                >
                  <Calculator className="w-4 h-4 text-[#06444E] shrink-0" aria-hidden="true" />
                  <span>คำนวณสิทธิ</span>
                </a>
                <a
                  href="#validator"
                  onClick={(e) => {
                    if (onNavigateSection) {
                      e.preventDefault();
                      onNavigateSection('validator', 'validator');
                    }
                  }}
                  className="flex items-center gap-1.5 text-slate-700 hover:text-[#06444E] font-medium"
                >
                  <FileCheck2 className="w-4 h-4 text-[#06444E] shrink-0" aria-hidden="true" />
                  <span>ตรวจ JSON</span>
                </a>
                <a
                  href="#errors"
                  onClick={(e) => {
                    if (onNavigateSection) {
                      e.preventDefault();
                      onNavigateSection('errors', 'validator');
                    }
                  }}
                  className="flex items-center gap-1.5 text-slate-700 hover:text-[#06444E] font-medium"
                >
                  <AlertTriangle className="w-4 h-4 text-[#06444E] shrink-0" aria-hidden="true" />
                  <span>ตาราง Error</span>
                </a>
                <a
                  href="#schema"
                  onClick={(e) => {
                    if (onNavigateSection) {
                      e.preventDefault();
                      onNavigateSection('schema', 'developer');
                    }
                  }}
                  className="flex items-center gap-1.5 text-slate-700 hover:text-[#06444E] font-medium"
                >
                  <FileCode2 className="w-4 h-4 text-[#06444E] shrink-0" aria-hidden="true" />
                  <span>โครงสร้าง 13Plus</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
