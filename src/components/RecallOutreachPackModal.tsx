import {
  Check,
  Copy,
  Download,
  MapPin,
  MessageCircle,
  Printer,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { PP_ACTIVITIES } from '../data/ppGuideData';
import { PpRecallCategory, PpRecallRecord } from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';

interface RecallOutreachPackModalProps {
  open: boolean;
  recalls: PpRecallRecord[];
  facilityLabel: string;
  hcode: string;
  onClose: () => void;
}

const CLINIC_PREP_NOTE: Record<PpRecallCategory, { clinicTitle: string; prepTip: string }> = {
  anc: {
    clinicTitle: 'คลินิกฝากครรภ์และหลังคลอด',
    prepTip: 'กรุณานำสมุดบันทึกสุขภาพแม่และเด็ก (สมุดสีชมพู) และบัตรประชาชนมาด้วยครับ',
  },
  child: {
    clinicTitle: 'คลินิกสุขภาพเด็กดี (WBC/วัคซีน)',
    prepTip: 'กรุณานำสมุดวัคซีนสีชมพูและบัตรประชาชนผู้ปกครองมาด้วยครับ',
  },
  cancer: {
    clinicTitle: 'คลินิกคัดกรองมะเร็ง (HPV/FIT Test)',
    prepTip: 'กรณีตรวจ HPV งดมีเพศสัมพันธ์/สวนล้างช่องคลอด 48 ชม. และนำบัตรประชาชนมาด้วยครับ',
  },
  ncd: {
    clinicTitle: 'คลินิกคัดกรอง NCD และผู้สูงอายุ',
    prepTip: 'กรุณางดอาหารและเครื่องดื่มหวานหลังเที่ยงคืน (ดื่มน้ำเปล่าได้) และนำบัตรประชาชนมาด้วยครับ',
  },
  fp: {
    clinicTitle: 'คลินิกวางแผนครอบครัว',
    prepTip: 'กรุณานำบัตรประชาชนและแจ้งประวัติรอบเดือนล่าสุดกับเจ้าหน้าที่ครับ',
  },
  tb: {
    clinicTitle: 'คลินิกคัดกรองวัณโรค / ผู้สัมผัส',
    prepTip: 'กรุณาสวมหน้ากากอนามัยและนำบัตรประชาชนเข้ารับการตรวจตามรอบนัดครับ',
  },
};

function parseVillageLabel(phoneHint: string): string {
  const m = /หมู่\s*(?:ที่)?\s*(\d+)/.exec(phoneHint || '');
  if (m) return `หมู่ที่ ${m[1]}`;
  return 'ยังไม่ระบุหมู่บ้าน';
}

function formatThaiShortDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
  if (!m) return isoDate || '-';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
}

function buildLineSmsMessage(
  item: PpRecallRecord,
  facilityLabel: string,
  hcode: string,
  channel: 'line' | 'sms'
): string {
  const prep = CLINIC_PREP_NOTE[item.category];
  const act = PP_ACTIVITIES.find((a) => a.nhsoCode === item.activityCode);
  const serviceName = act ? act.name : `กิจกรรม PP รหัส ${item.activityCode}`;
  const thaiDate = formatThaiShortDate(item.dueDate);
  const unitName = facilityLabel || `หน่วยบริการ ${hcode || ''}`.trim();

  if (channel === 'sms') {
    return `[แจ้งนัด ${unitName}] เรียน ${item.patientLabel} ขอเชิญรับบริการ${prep.clinicTitle} (${item.activityCode}) กำหนด ${thaiDate} นำบัตรประชาชนมาด้วยครับ`;
  }

  return `สวัสดีครับ แจ้งเตือนนัดหมายสุขภาพจาก ${unitName}
เรียน: ${item.patientLabel}
บริการที่ถึงรอบ: ${serviceName}
กำหนดนัด: ${thaiDate}
คลินิก: ${prep.clinicTitle}

คำแนะนำก่อนมา:
• ${prep.prepTip}
• สิทธิ PP ไม่มีค่าใช้จ่ายตามเกณฑ์ สปสช.

หากไม่สะดวกตามวันนัด สามารถแจ้งเลื่อนนัดกับเจ้าหน้าที่หรือ อสม. ประจำหมู่บ้านได้เลยครับ`;
}

export default function RecallOutreachPackModal({
  open,
  recalls,
  facilityLabel,
  hcode,
  onClose,
}: RecallOutreachPackModalProps) {
  const [tab, setTab] = useState<'templates' | 'fieldsheet'>('templates');
  const [channel, setChannel] = useState<'line' | 'sms'>('line');
  const [catFilter, setCatFilter] = useState<'all' | PpRecallCategory>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const openRecalls = useMemo(
    () =>
      recalls.filter(
        (r) =>
          r.status !== 'completed' && (catFilter === 'all' || r.category === catFilter)
      ),
    [recalls, catFilter]
  );

  const activeRecall = useMemo(
    () => openRecalls.find((r) => r.id === selectedId) || openRecalls[0] || null,
    [openRecalls, selectedId]
  );

  const groupedByVillage = useMemo(() => {
    const map = new Map<string, PpRecallRecord[]>();
    for (const r of openRecalls) {
      const village = parseVillageLabel(r.phoneHint);
      const list = map.get(village) ?? [];
      list.push(r);
      map.set(village, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === 'ยังไม่ระบุหมู่บ้าน') return 1;
      if (b === 'ยังไม่ระบุหมู่บ้าน') return -1;
      return a.localeCompare(b, 'th', { numeric: true });
    });
  }, [openRecalls]);

  if (!open) return null;

  const previewMessage = activeRecall
    ? buildLineSmsMessage(activeRecall, facilityLabel, hcode, channel)
    : '';

  async function copyText(key: string, txt: string) {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleExportFieldCsv() {
    const headers = [
      'หมู่บ้าน',
      'ผู้รับบริการ/HN',
      'CID (ปกปิด)',
      'ช่องทางติดต่อ',
      'คลินิก',
      'รหัส PP',
      'วันครบกำหนด',
      'ข้อความแจ้งนัดย่อ (SMS)',
      'ผลการติดตาม (อสม.กรอก)',
    ];
    const rows: Array<Array<string | number>> = [];
    for (const [village, list] of groupedByVillage) {
      for (const r of list) {
        rows.push([
          village,
          r.patientLabel,
          r.cidMasked,
          r.phoneHint,
          CLINIC_PREP_NOTE[r.category].clinicTitle,
          r.activityCode,
          r.dueDate,
          buildLineSmsMessage(r, facilityLabel, hcode, 'sms'),
          '',
        ]);
      }
    }
    downloadCsv(`osm-field-sheet-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  }

  const todayThai = new Date().toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="ข้อความนัดหมาย LINE/SMS และใบงานลงพื้นที่ อสม."
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-xl print:max-w-none print:max-h-none print:overflow-visible print:border-0 print:shadow-none">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10 print:static">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              ชุดเครื่องมือลงพื้นที่: ข้อความนัด LINE/SMS &amp; ใบงาน อสม. แยกตามหมู่บ้าน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {facilityLabel} (HCODE {hcode || '-'}) · วันที่ {todayThai} · ปกปิดเลขบัตรประชาชนตาม PDPA อัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="no-print w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
            aria-label="ปิดหน้าต่างชุดงานลงพื้นที่"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Tabs & Category Filter */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setTab('templates')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  tab === 'templates'
                    ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ข้อความ LINE / SMS</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('fieldsheet')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  tab === 'fieldsheet'
                    ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ใบงาน อสม. แยกหมู่บ้าน ({openRecalls.length})</span>
              </button>
            </div>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'all' | PpRecallCategory)}
              aria-label="กรองหมวดคลินิก"
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#06444E]"
            >
              <option value="all">ทุกคลินิก PP ({recalls.filter((r) => r.status !== 'completed').length})</option>
              {(Object.keys(CLINIC_PREP_NOTE) as PpRecallCategory[]).map((k) => (
                <option key={k} value={k}>
                  {CLINIC_PREP_NOTE[k].clinicTitle}
                </option>
              ))}
            </select>
          </div>

          {openRecalls.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#F8FAFB] border border-slate-200 text-center text-xs text-slate-500">
              ไม่มีรายการติดตามนัดที่ยังไม่ปิดรอบในหมวดนี้ กรุณาเพิ่มรายชื่อหรือนำเข้าไฟล์ CSV ในหน้าติดตามนัด PP
            </div>
          ) : tab === 'templates' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Selector List */}
              <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {openRecalls.map((r) => {
                  const selected = activeRecall?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedId(r.id)}
                      className={`w-full text-left px-4 py-3 text-xs cursor-pointer transition-colors ${
                        selected ? 'bg-[#06444E]/10 text-[#06444E]' : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="font-bold truncate">{r.patientLabel}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between gap-2">
                        <span>{CLINIC_PREP_NOTE[r.category].clinicTitle}</span>
                        <span className="font-mono">{r.dueDate}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Message Composer Preview */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setChannel('line')}
                      className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        channel === 'line' ? 'bg-white text-emerald-800 shadow-sm font-semibold' : 'text-slate-600'
                      }`}
                    >
                      แม่แบบ LINE OA / แชท
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel('sms')}
                      className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        channel === 'sms' ? 'bg-white text-[#06444E] shadow-sm font-semibold' : 'text-slate-600'
                      }`}
                    >
                      แม่แบบ SMS สั้น
                    </button>
                  </div>

                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    ความยาว {previewMessage.length} ตัวอักษร
                  </span>
                </div>

                <pre className="p-4 rounded-xl bg-[#F8FAFB] border border-slate-200 text-xs sm:text-sm font-sans text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {previewMessage}
                </pre>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    ไม่มีการแนบเลขบัตรประชาชน 13 หลักลงในข้อความส่งออก (PDPA Safe)
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText('single', previewMessage)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                  >
                    {copiedId === 'single' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>คัดลอกข้อความแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>คัดลอกไปส่ง {channel === 'line' ? 'LINE' : 'SMS'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="no-print flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  จัดกลุ่มตามเลขหมู่บ้านจากข้อมูลติดต่ออัตโนมัติ พร้อมช่องติ๊กผลลงเยี่ยมบ้านสำหรับ อสม.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportFieldCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ส่งออก CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>พิมพ์ใบงาน A4</span>
                  </button>
                </div>
              </div>

              {groupedByVillage.map(([village, items]) => (
                <div
                  key={village}
                  className="border border-slate-300 rounded-xl overflow-hidden break-inside-avoid"
                >
                  <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-300 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">
                      {village} ({items.length} ราย)
                    </span>
                    <span className="text-slate-600">อสม.ผู้รับผิดชอบ: ______________________</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2 px-3 w-8">#</th>
                          <th className="py-2 px-3">ผู้รับบริการ / CID ปกปิด</th>
                          <th className="py-2 px-3">ติดต่อ</th>
                          <th className="py-2 px-3">บริการ PP</th>
                          <th className="py-2 px-3">วันนัด</th>
                          <th className="py-2 px-3 w-44">ผลการลงพื้นที่</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {items.map((r, idx) => (
                          <tr key={r.id}>
                            <td className="py-2.5 px-3 font-mono text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">{r.patientLabel}</div>
                              <div className="font-mono text-[11px] text-slate-500">{r.cidMasked}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{r.phoneHint}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-[#06444E] font-mono">
                                {r.activityCode}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {CLINIC_PREP_NOTE[r.category].clinicTitle}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                              {r.dueDate}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-slate-700 whitespace-nowrap">
                              <div>[ ] แจ้งนัดแล้ว  [ ] มาแล้ว</div>
                              <div className="mt-1">[ ] เลื่อน: _______________</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
