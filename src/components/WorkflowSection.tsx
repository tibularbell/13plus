import { CheckCircle2, Info } from 'lucide-react';
import { useState } from 'react';
import { WORKFLOW_STEPS } from '../data/ppGuideData';

export default function WorkflowSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = WORKFLOW_STEPS[activeIndex];

  return (
    <section id="workflow" className="py-12 lg:py-16 border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
            01. แนวทางปฏิบัติสำหรับผู้เริ่มต้น
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
            5 ขั้นตอนการบันทึกและส่งเบิกกิจกรรม PP ผ่านระบบ 13Plus
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
            ลำดับขั้นตอนที่เข้าใจง่ายตั้งแต่การตรวจสอบสิทธิ ณ จุดบริการ ไปจนถึงการส่งออกชุดข้อมูล JSON เข้าสู่ระบบ สปสช.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-2">
            {WORKFLOW_STEPS.map((step, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={step.stepNumber}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-start gap-3.5 ${
                    isActive
                      ? 'bg-[#06444E] text-white border-[#06444E]'
                      : 'bg-slate-50/70 text-slate-800 border-slate-200 hover:bg-slate-100/80'
                  }`}
                >
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 mt-0.5 ${
                      isActive ? 'text-[#9AD3DC]' : 'text-[#06444E]'
                    }`}
                  >
                    {step.stepNumber}.
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-semibold leading-snug">
                      {step.title}
                    </div>
                    <div
                      className={`text-xs mt-1 ${
                        isActive ? 'text-[#C6E6EB]' : 'text-slate-500'
                      }`}
                    >
                      {step.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 bg-[#F8FAFB] border border-slate-200 rounded-xl p-6 sm:p-8">
            <div className="text-xs font-mono font-medium text-[#06444E] tabular-nums mb-2">
              ขั้นตอนที่ {current.stepNumber} / 05 · {current.subtitle}
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3">
              {current.title}
            </h3>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed mb-6">
              {current.summary}
            </p>

            <div className="space-y-3 mb-6">
              <div className="text-xs font-semibold text-slate-500 tracking-wide">
                รายการตรวจสอบที่ต้องทำ
              </div>
              <ul className="space-y-2.5">
                {current.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-800">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-white border border-slate-200 flex items-start gap-3">
              <Info className="w-4 h-4 text-[#06444E] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-slate-700 leading-relaxed">
                <span className="font-semibold text-slate-900">ข้อแนะนำสำคัญ: </span>
                {current.tip}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                ← ขั้นตอนก่อนหน้า
              </button>
              <button
                type="button"
                disabled={activeIndex === WORKFLOW_STEPS.length - 1}
                onClick={() =>
                  setActiveIndex((prev) => Math.min(WORKFLOW_STEPS.length - 1, prev + 1))
                }
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#06444E] text-white hover:bg-[#05363E] disabled:opacity-40 cursor-pointer"
              >
                ขั้นตอนถัดไป →
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
