import { AlertTriangle, CheckCircle2, FileCode2, MessageSquare, Wrench } from 'lucide-react';
import { CASE_STUDIES } from '../data/ppGuideData';

interface CaseStudiesSectionProps {
  selectedCaseId: string;
  onSelectCaseId: (id: string) => void;
  onAskChatbot: (prompt: string) => void;
  onLoadJsonToValidator: (jsonText: string) => void;
}

export default function CaseStudiesSection({
  selectedCaseId,
  onSelectCaseId,
  onAskChatbot,
  onLoadJsonToValidator,
}: CaseStudiesSectionProps) {
  const activeCase = CASE_STUDIES.find((c) => c.id === selectedCaseId) || CASE_STUDIES[0];

  return (
    <section id="cases" className="py-12 lg:py-16 bg-[#F8FAFB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
            07. ตัวอย่างกรณีศึกษาจริงและแนวทางแก้ Reject
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
            กรณีศึกษาการเบิกจ่าย PP ฉบับ 1.8 และวิธีแก้ไขข้อผิดพลาด
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
            ศึกษาสถานการณ์จริงจากหน่วยบริการ พร้อมชุดรหัสที่ถูกต้อง สาเหตุที่มักถูกปฏิเสธการจ่าย และวิธีแก้ไขให้ส่งผ่านตั้งแต่ครั้งแรก
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            {CASE_STUDIES.map((cs) => {
              const isSelected = cs.id === activeCase.id;
              return (
                <button
                  key={cs.id}
                  type="button"
                  onClick={() => onSelectCaseId(cs.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#06444E] ring-1 ring-[#06444E]'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-mono text-[#06444E] font-semibold mb-1">
                    {cs.code} · {cs.category}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 leading-snug">
                    {cs.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-1.5">
                    {cs.facilityType}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <div className="text-xs font-mono text-[#06444E] font-semibold">
                  {activeCase.code} · {activeCase.category} · {activeCase.facilityType}
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5">
                  {activeCase.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAskChatbot(
                    `จากกรณีศึกษา ${activeCase.code} (${activeCase.title}) หากต้องการปรับใช้ในโปรแกรม HIS หรือตรวจสอบเคสใกล้เคียง มีข้อควรระวังอะไรเพิ่มเติมบ้าง?`
                  )
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#06444E] bg-[#06444E]/8 hover:bg-[#06444E]/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ถาม AI เพิ่มเติม</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs font-semibold text-slate-500 mb-1">ข้อมูลผู้รับบริการ</div>
                <div className="text-sm text-slate-800 leading-relaxed">{activeCase.patientSummary}</div>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs font-semibold text-slate-500 mb-1">สถานการณ์และบริการที่ให้</div>
                <div className="text-sm text-slate-800 leading-relaxed">{activeCase.scenario}</div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500 mb-2.5">
                ชุดรหัสมาตรฐานที่ใช้เบิกในกรณีนี้
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeCase.correctCodes.map((item) => (
                  <div
                    key={item.label}
                    className="px-4 py-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <span className="text-xs text-slate-600">{item.label}</span>
                    <span className="text-xs font-mono font-semibold text-[#06444E] text-right">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500 mb-2.5">
                ขั้นตอนการบันทึกข้อมูลทีละขั้น
              </div>
              <ol className="space-y-2">
                {activeCase.stepsToFill.map((st, idx) => (
                  <li key={st} className="flex items-start gap-3 text-sm text-slate-800 leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-[#06444E] tabular-nums mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{st}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-red-50/70 border border-red-200/80 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>สาเหตุที่มักถูกปฏิเสธ (Reject)</span>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {activeCase.commonRejectReason}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200/80 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>วิธีแก้ไขให้ผ่านเกณฑ์</span>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {activeCase.fixSolution}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 text-slate-100 p-4 overflow-x-auto space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-slate-400">
                  ตัวอย่างโครงสร้างข้อมูล 13Plus (Excerpt)
                </div>
                <div className="flex flex-wrap items-center gap-2 no-print">
                  {activeCase.brokenJsonSnippet && (
                    <button
                      type="button"
                      onClick={() => onLoadJsonToValidator(activeCase.brokenJsonSnippet!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ลองแก้เคสมีปัญหาในตัวตรวจ JSON</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onLoadJsonToValidator(activeCase.jsonSnippet)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#085A67] text-white border border-white/15 cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>โหลด JSON ที่ถูกต้องเข้าตัวตรวจ</span>
                  </button>
                </div>
              </div>
              <pre className="text-xs font-mono leading-relaxed text-[#D7ECEF]">
                <code>{activeCase.jsonSnippet}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
