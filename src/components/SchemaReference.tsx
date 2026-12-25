import { AlertCircle, ArrowRight, Code2, Download, GitCompareArrows, Search, Table2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  LEGACY_43_TO_13PLUS_MAPPINGS,
  MANUAL_META,
  THIRTEEN_PLUS_DATASETS,
} from '../data/ppGuideData';
import { downloadCsv } from '../utils/exportHelpers';
import { ApiTransactionLogRecord } from '../services/workspaceSync';
import DevApiSqlPanel from './DevApiSqlPanel';

interface SchemaReferenceProps {
  selectedDatasetId: string;
  onSelectDatasetId: (id: string) => void;
  currentJsonText: string;
  onAskChatbot: (prompt: string) => void;
  hcode?: string;
  onChangeHcode?: (nextHcode: string) => void;
  onSaveClaimToTracker?: (
    payloadJson: string,
    summary: string,
    errorCount: number,
    warningCount: number
  ) => void;
  apiLogs?: ApiTransactionLogRecord[];
  onRecordApiLog?: (
    entry: Omit<ApiTransactionLogRecord, 'id' | 'actorUid' | 'actorName' | 'createdAtIso'>
  ) => Promise<void> | void;
  onDeleteApiLog?: (id: string) => Promise<void> | void;
  batchJsonText?: string;
  onChangeBatchJsonText?: (next: string) => void;
  isReadOnlyViewer?: boolean;
}

export default function SchemaReference({
  selectedDatasetId,
  onSelectDatasetId,
  currentJsonText,
  onAskChatbot,
  hcode,
  onChangeHcode,
  onSaveClaimToTracker,
  apiLogs,
  onRecordApiLog,
  onDeleteApiLog,
  batchJsonText,
  onChangeBatchJsonText,
  isReadOnlyViewer,
}: SchemaReferenceProps) {
  const [activeTab, setActiveTab] = useState<'schema' | 'mapping43' | 'devkit'>('schema');
  const [mappingSearch, setMappingSearch] = useState('');
  const [onlyBreaking, setOnlyBreaking] = useState(false);

  const current =
    THIRTEEN_PLUS_DATASETS.find((d) => d.id === selectedDatasetId) || THIRTEEN_PLUS_DATASETS[0];

  const filteredMappings = useMemo(() => {
    const q = mappingSearch.trim().toLowerCase();
    return LEGACY_43_TO_13PLUS_MAPPINGS.filter((m) => {
      if (onlyBreaking && !m.breakingChange) return false;
      if (!q) return true;
      return [
        m.legacyFile,
        m.legacyField,
        m.legacyFormat,
        m.newDataset,
        m.newField,
        m.newFormat,
        m.conversionRule,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [mappingSearch, onlyBreaking]);

  function handleExportMappingCsv() {
    const headers = [
      'แฟ้ม 43 แฟ้มเดิม',
      'ฟิลด์เดิม',
      'รูปแบบเดิม',
      'ชุดข้อมูล 13Plus ใหม่',
      'ฟิลด์ใหม่',
      'รูปแบบใหม่',
      'ระดับการเปลี่ยนแปลง',
      'กฎการแปลงข้อมูล',
    ];
    const rows = filteredMappings.map((m) => [
      m.legacyFile,
      m.legacyField,
      m.legacyFormat,
      m.newDataset,
      m.newField,
      m.newFormat,
      m.breakingChange ? 'จุดเปลี่ยนสำคัญ (Breaking)' : 'ปรับชื่อ/โครงสร้าง',
      m.conversionRule,
    ]);
    downloadCsv('43files-to-13plus-mapping.csv', headers, rows);
  }

  return (
    <section id="schema" className="py-12 lg:py-16 border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              06. โครงสร้างมาตรฐานชุดข้อมูล 13Plus
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              ตารางอ้างอิงฟิลด์ 13Plus API และเทียบผัง 43 แฟ้มเดิม
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              อ้างอิง Endpoint:{' '}
              <span className="font-mono text-xs sm:text-sm text-[#06444E] font-medium">
                {MANUAL_META.endpoint}
              </span>
            </p>
          </div>

          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0 no-print">
            <button
              type="button"
              onClick={() => setActiveTab('schema')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'schema'
                  ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>โครงสร้างฟิลด์ 13Plus รายแฟ้ม</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mapping43')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'mapping43'
                  ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เทียบ 43 แฟ้ม → 13Plus</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('devkit')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'devkit'
                  ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>โค้ด API &amp; SQL HIS</span>
            </button>
          </div>
        </div>

        {activeTab === 'devkit' ? (
          <DevApiSqlPanel
            currentJsonText={currentJsonText}
            onAskChatbot={onAskChatbot}
            hcode={hcode}
            onChangeHcode={onChangeHcode}
            onSaveClaimToTracker={onSaveClaimToTracker}
            apiLogs={apiLogs}
            onRecordApiLog={onRecordApiLog}
            onDeleteApiLog={onDeleteApiLog}
            batchJsonText={batchJsonText}
            onChangeBatchJsonText={onChangeBatchJsonText}
            isReadOnlyViewer={isReadOnlyViewer}
          />
        ) : activeTab === 'schema' ? (
          <>
            {/* Dataset selector tabs */}
            <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 rounded-xl mb-6">
              {THIRTEEN_PLUS_DATASETS.map((ds) => {
                const active = ds.id === current.id;
                return (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => onSelectDatasetId(ds.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ds.name}
                  </button>
                );
              })}
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="p-6 border-b border-slate-200 bg-[#F8FAFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#06444E] font-semibold">
                    {current.name} · {current.whenRequired}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">{current.thaiName}</h3>
                  <p className="text-sm text-slate-600 mt-1">{current.purpose}</p>
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  Header: Bearer · x-sourceid-key
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-5">ชื่อฟิลด์ (JSON Key)</th>
                      <th className="py-3 px-5">ชนิดข้อมูล</th>
                      <th className="py-3 px-5">ความจำเป็น</th>
                      <th className="py-3 px-5">คำอธิบาย</th>
                      <th className="py-3 px-5">ตัวอย่างข้อมูล</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {current.fields.map((field) => (
                      <tr key={field.key} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#06444E] whitespace-nowrap">
                          {field.key}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {field.type}
                        </td>
                        <td className="py-3.5 px-5 text-xs whitespace-nowrap">
                          {field.required ? (
                            <span className="text-red-700 font-semibold">บังคับ (Required)</span>
                          ) : (
                            <span className="text-slate-500">ตามเงื่อนไข</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-slate-800">{field.description}</td>
                        <td className="py-3.5 px-5 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {field.example}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-5 bg-amber-50/60 border-t border-amber-200/70 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-sm text-slate-800 leading-relaxed">
                  <span className="font-semibold text-amber-900">จุดที่มักกรอกผิดและถูก Reject: </span>
                  {current.commonPitfall}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={mappingSearch}
                    onChange={(e) => setMappingSearch(e.target.value)}
                    placeholder="ค้นหาชื่อแฟ้ม 43 แฟ้ม เช่น PERSON, DIDSTD, LABFU, ANC..."
                    className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#06444E] focus:ring-2 focus:ring-[#06444E]/15"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyBreaking}
                    onChange={(e) => setOnlyBreaking(e.target.checked)}
                    className="rounded border-slate-300 text-[#06444E] focus:ring-[#06444E]"
                  />
                  <span>แสดงเฉพาะจุดเปลี่ยนสำคัญ (Breaking Change)</span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleExportMappingCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                ส่งออกตารางเทียบ (.csv)
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">แฟ้มเดิม (43 แฟ้ม)</th>
                      <th className="py-3 px-4">ฟิลด์และรูปแบบเดิม</th>
                      <th className="py-3 px-4 text-center" aria-hidden="true">
                        →
                      </th>
                      <th className="py-3 px-4">โครงสร้าง 13Plus ใหม่</th>
                      <th className="py-3 px-4">ฟิลด์และรูปแบบใหม่</th>
                      <th className="py-3 px-4">กฎการแปลงข้อมูล (Mapping Rule)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMappings.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-slate-800">
                            {m.legacyFile}
                          </div>
                          {m.breakingChange && (
                            <div className="text-[11px] font-semibold text-amber-800 mt-1">
                              จุดเปลี่ยนสำคัญ
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-mono text-xs font-medium text-slate-900">
                            {m.legacyField}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">{m.legacyFormat}</div>
                        </td>
                        <td className="py-3.5 px-2 text-center text-slate-400">
                          <ArrowRight className="w-4 h-4 mx-auto" aria-hidden="true" />
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#06444E] whitespace-nowrap">
                          {m.newDataset}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-mono text-xs font-semibold text-[#06444E]">
                            {m.newField}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">{m.newFormat}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs sm:text-sm text-slate-700 leading-relaxed max-w-md">
                          {m.conversionRule}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
