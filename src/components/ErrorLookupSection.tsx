import { Download, MessageSquare, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ErrorCategory, NHSO_ERROR_CODES } from '../data/ppGuideData';
import { downloadCsv } from '../utils/exportHelpers';

const ERROR_CATEGORIES: ErrorCategory[] = [
  'ทั้งหมด',
  'โครงสร้าง JSON',
  'ข้อมูลบุคคลและอายุ',
  'รหัสมาตรฐาน ICD/TMLT/TMT',
  'เงื่อนไขสิทธิและเบิกซ้ำ',
  'API และ Authen',
];

interface ErrorLookupSectionProps {
  onAskChatbot: (prompt: string) => void;
}

export default function ErrorLookupSection({ onAskChatbot }: ErrorLookupSectionProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<ErrorCategory>('ทั้งหมด');

  const filteredErrors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return NHSO_ERROR_CODES.filter((item) => {
      if (activeCategory !== 'ทั้งหมด' && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return [
        item.code,
        item.category,
        item.systemMessage,
        item.cause,
        item.affectedField,
        item.fixAction,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [searchTerm, activeCategory]);

  function handleExportErrorsCsv() {
    const headers = [
      'รหัส Error',
      'ประเภท',
      'หมวดหมู่',
      'ข้อความจากระบบ สปสช.',
      'สาเหตุ',
      'ฟิลด์ที่เกี่ยวข้อง',
      'วิธีแก้ไข',
    ];
    const rows = filteredErrors.map((e) => [
      e.code,
      e.severity,
      e.category,
      e.systemMessage,
      e.cause,
      e.affectedField,
      e.fixAction,
    ]);
    downloadCsv('nhso-13plus-error-codes.csv', headers, rows);
  }

  return (
    <section id="errors" className="py-12 lg:py-16 border-b border-slate-200 bg-[#F8FAFB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              05. ตารางค้นหาและเปรียบเทียบรหัส Error ของ สปสช.
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              ศูนย์รวมรหัส C-Error / Reject 13Plus และวิธีแก้ไข
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              ค้นหาตามรหัส Error (เช่น C-204, C-301, API-401) หรือข้อความแจ้งเตือนเพื่อดูสาเหตุ ฟิลด์ที่ต้องแก้ และแนวทางแก้ไขทันที
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportErrorsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap shrink-0 no-print"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            ส่งออกตาราง Error (.csv)
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหารหัส Error เช่น C-204, พ.ศ., Z39, TMLT, Token..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#06444E] focus:ring-2 focus:ring-[#06444E]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ERROR_CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#06444E] text-white border-[#06444E]'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">รหัส Error</th>
                  <th className="py-3 px-4 whitespace-nowrap">ระดับ / หมวดหมู่</th>
                  <th className="py-3 px-4">ข้อความแจ้งเตือนและสาเหตุ</th>
                  <th className="py-3 px-4">ฟิลด์ที่เกี่ยวข้อง</th>
                  <th className="py-3 px-4">วิธีแก้ไขให้ผ่าน</th>
                  <th className="py-3 px-4 text-right no-print">AI ช่วยวิเคราะห์</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredErrors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      ไม่พบรหัส Error ที่ตรงกับคำค้นหา "{searchTerm}"
                    </td>
                  </tr>
                ) : (
                  filteredErrors.map((err) => (
                    <tr key={err.code} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#06444E] whitespace-nowrap tabular-nums">
                        {err.code}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          className={`text-xs font-semibold ${
                            err.severity === 'Reject'
                              ? 'text-red-700'
                              : err.severity === 'API Error'
                                ? 'text-amber-700'
                                : 'text-[#06444E]'
                          }`}
                        >
                          {err.severity}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{err.category}</div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-mono text-xs text-slate-900 font-medium">
                          {err.systemMessage}
                        </div>
                        <div className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {err.cause}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 max-w-[180px]">
                        {err.affectedField}
                      </td>
                      <td className="py-3.5 px-4 text-xs sm:text-sm text-slate-800 max-w-xs leading-relaxed">
                        {err.fixAction}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap no-print">
                        <button
                          type="button"
                          onClick={() =>
                            onAskChatbot(
                              `ช่วยอธิบายวิธีแก้ Error ${err.code} (${err.systemMessage}) ในระบบ HIS และตัวอย่าง JSON ที่ถูกต้อง`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:border-[#06444E] text-[#06444E] bg-white cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          ถาม AI
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
