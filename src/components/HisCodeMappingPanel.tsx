import { ArrowRight, Download, Plus, Trash2, Upload, Wand2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { HisCodeMappingRecord, HisMappingCodeType } from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';

export const DEFAULT_HIS_CODE_MAPPINGS: HisCodeMappingRecord[] = [
  {
    id: 'default_lab_fit',
    hisCode: 'LAB_FIT',
    codeType: 'lab',
    hisName: 'ตรวจอุจจาระหาเลือดแฝง FIT (รหัส HIS เดิม)',
    standardCode: '350105',
    updatedByUid: 'system',
    updatedByName: 'ค่าเริ่มต้น สปสช. 1.8',
    updatedAtIso: '2026-11-23T00:00:00.000Z',
  },
  {
    id: 'default_lab_hpv',
    hisCode: 'LAB_HPVDNA',
    codeType: 'lab',
    hisName: 'ตรวจคัดกรอง HPV DNA Test ภายใน รพ.',
    standardCode: '350120',
    updatedByUid: 'system',
    updatedByName: 'ค่าเริ่มต้น สปสช. 1.8',
    updatedAtIso: '2026-11-23T00:00:00.000Z',
  },
  {
    id: 'default_lab_rpr',
    hisCode: 'LAB_RPR',
    codeType: 'lab',
    hisName: 'VDRL / RPR คัดกรองซิฟิลิสหญิงตั้งครรภ์',
    standardCode: '320010',
    updatedByUid: 'system',
    updatedByName: 'ค่าเริ่มต้น สปสช. 1.8',
    updatedAtIso: '2026-11-23T00:00:00.000Z',
  },
  {
    id: 'default_drug_trif',
    hisCode: 'DRUG_TRIF30',
    codeType: 'drug',
    hisName: 'Triferdine (ยาเม็ดเสริมไอโอดีน-ธาตุเหล็ก-โฟลิก)',
    standardCode: '737390',
    updatedByUid: 'system',
    updatedByName: 'ค่าเริ่มต้น สปสช. 1.8',
    updatedAtIso: '2026-11-23T00:00:00.000Z',
  },
  {
    id: 'default_drug_iron_syrup',
    hisCode: 'DRUG_FERRO_SYP',
    codeType: 'drug',
    hisName: 'ยาน้ำเสริมธาตุเหล็กสำหรับเด็กปฐมวัย',
    standardCode: '737412',
    updatedByUid: 'system',
    updatedByName: 'ค่าเริ่มต้น สปสช. 1.8',
    updatedAtIso: '2026-11-23T00:00:00.000Z',
  },
];

interface HisCodeMappingPanelProps {
  mappings: HisCodeMappingRecord[];
  onSaveMapping: (entry: {
    id?: string;
    hisCode: string;
    codeType: HisMappingCodeType;
    hisName: string;
    standardCode: string;
  }) => Promise<void> | void;
  onDeleteMapping: (id: string) => Promise<void> | void;
  onApplyToCurrentBatch: () => void;
}

const CODE_TYPE_LABEL: Record<HisMappingCodeType, string> = {
  lab: 'Lab → TMLT (6 หลัก)',
  drug: 'ยา → TMT (6 หลัก)',
  pp: 'บริการ → NHSO PP',
};

export default function HisCodeMappingPanel({
  mappings,
  onSaveMapping,
  onDeleteMapping,
  onApplyToCurrentBatch,
}: HisCodeMappingPanelProps) {
  const [hisCode, setHisCode] = useState('');
  const [codeType, setCodeType] = useState<HisMappingCodeType>('lab');
  const [hisName, setHisName] = useState('');
  const [standardCode, setStandardCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!hisCode.trim() || !standardCode.trim()) return;
    setBusy(true);
    setImportNotice(null);
    try {
      await onSaveMapping({
        hisCode: hisCode.trim(),
        codeType,
        hisName: hisName.trim() || `รหัส ${hisCode.trim()}`,
        standardCode: standardCode.trim(),
      });
      setHisCode('');
      setHisName('');
      setStandardCode('');
    } finally {
      setBusy(false);
    }
  }

  function handleExportCsv() {
    const headers = ['HIS_CODE', 'CODE_TYPE', 'HIS_NAME', 'STANDARD_CODE', 'UPDATED_BY'];
    const rows = mappings.map((m) => [
      m.hisCode,
      m.codeType,
      m.hisName,
      m.standardCode,
      m.updatedByName,
    ]);
    downloadCsv('his-to-tmlt-tmt-mapping.csv', headers, rows);
  }

  async function handleImportCsv(file: File) {
    setImportNotice(null);
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        throw new Error('ไฟล์ CSV ต้องมีหัวตาราง HIS_CODE,CODE_TYPE,HIS_NAME,STANDARD_CODE');
      }
      const headers = lines[0].split(',').map((h) => h.trim().toUpperCase());
      let imported = 0;
      for (let i = 1; i < lines.length; i += 1) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] ?? '';
        });
        const hCode = row.HIS_CODE || row.LOCAL_CODE || '';
        const stdCode = row.STANDARD_CODE || row.TMLT_CODE || row.TMT_CODE || '';
        if (!hCode || !stdCode) continue;
        const rawType = (row.CODE_TYPE || '').toLowerCase();
        const type: HisMappingCodeType =
          rawType === 'drug' || rawType === 'pp' ? rawType : 'lab';
        await onSaveMapping({
          hisCode: hCode,
          codeType: type,
          hisName: row.HIS_NAME || row.NAME || hCode,
          standardCode: stdCode,
        });
        imported += 1;
      }
      setImportNotice(`นำเข้าแผนที่รหัสสำเร็จ ${imported} รายการ`);
    } catch (err) {
      setImportNotice(err instanceof Error ? err.message : 'ไม่สามารถนำเข้า CSV ได้');
    }
  }

  return (
    <div className="border border-[#06444E]/25 rounded-xl bg-[#F8FAFB] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-slate-900">
            แผนที่แปลงรหัสภายใน HIS → TMLT / TMT / PP (ใช้ร่วมกันทั้งทีม)
          </div>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            เมื่อนำเข้าไฟล์ CSV ที่มีคอลัมน์ <span className="font-mono">HIS_LAB_CODE</span>,{' '}
            <span className="font-mono">HIS_DRUG_CODE</span> หรือรหัสภายใน ระบบจะแปลงเป็น TMLT/TMT มาตรฐานให้อัตโนมัติ พร้อมบันทึกชื่อผู้แก้ไขล่าสุด
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={onApplyToCurrentBatch}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>แปลงรหัสให้ชุด Batch ปัจจุบัน</span>
          </button>

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportCsv(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>นำเข้า Map CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งออก CSV</span>
          </button>
        </div>
      </div>

      {/* Add Mapping Form */}
      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 no-print">
        <select
          value={codeType}
          onChange={(e) => setCodeType(e.target.value as HisMappingCodeType)}
          aria-label="ประเภทรหัส"
          className="sm:col-span-2 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
        >
          <option value="lab">Lab (TMLT)</option>
          <option value="drug">ยา (TMT)</option>
          <option value="pp">บริการ (PP)</option>
        </select>
        <input
          type="text"
          value={hisCode}
          onChange={(e) => setHisCode(e.target.value)}
          placeholder="รหัสภายใน HIS เช่น LAB_FIT"
          className="sm:col-span-3 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
        />
        <input
          type="text"
          value={standardCode}
          onChange={(e) => setStandardCode(e.target.value)}
          placeholder="รหัสมาตรฐาน เช่น 350105"
          className="sm:col-span-2 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
        />
        <input
          type="text"
          value={hisName}
          onChange={(e) => setHisName(e.target.value)}
          placeholder="คำอธิบายรายการใน HIS (ไม่บังคับ)"
          className="sm:col-span-3 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
        />
        <button
          type="submit"
          disabled={busy || !hisCode.trim() || !standardCode.trim()}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>เพิ่ม Mapping</span>
        </button>
      </form>

      {importNotice && (
        <div className="text-xs font-medium text-[#06444E]">{importNotice}</div>
      )}

      {/* Mapping List */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto max-h-60 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold sticky top-0">
                <th className="py-2.5 px-3">ประเภท</th>
                <th className="py-2.5 px-3">รหัสภายใน HIS</th>
                <th className="py-2.5 px-2 text-center" aria-hidden="true">→</th>
                <th className="py-2.5 px-3">รหัสมาตรฐาน 13Plus</th>
                <th className="py-2.5 px-3">ชื่อรายการ</th>
                <th className="py-2.5 px-3">ผู้แก้ไขล่าสุด</th>
                <th className="py-2.5 px-3 text-right no-print">ลบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mappings.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                    {CODE_TYPE_LABEL[m.codeType]}
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {m.hisCode}
                  </td>
                  <td className="py-2 px-2 text-center text-slate-400">
                    <ArrowRight className="w-3.5 h-3.5 mx-auto" />
                  </td>
                  <td className="py-2 px-3 font-mono font-bold text-[#06444E] whitespace-nowrap">
                    {m.standardCode}
                  </td>
                  <td className="py-2 px-3 text-slate-700 max-w-xs truncate">
                    {m.hisName}
                  </td>
                  <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                    {m.updatedByName}
                  </td>
                  <td className="py-2 px-3 text-right no-print">
                    <button
                      type="button"
                      onClick={() => void onDeleteMapping(m.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label={`ลบ Mapping ${m.hisCode}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
