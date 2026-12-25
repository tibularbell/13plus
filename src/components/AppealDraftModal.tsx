import {
  Check,
  CheckSquare,
  Copy,
  FileText,
  Printer,
  Save,
  Square,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ClaimAuditRecord } from '../services/workspaceSync';
import { computeClaimSla, extractErrorCodeFromSummary } from '../utils/slaHelpers';

interface AppealTemplate {
  code: string;
  title: string;
  causeLabel: string;
  explanationParagraph: string;
  evidenceChecklist: string[];
}

const APPEAL_TEMPLATES: Record<string, AppealTemplate> = {
  'E-101': {
    code: 'E-101',
    title: 'อุทธรณ์รูปแบบข้อมูลวันที่ / โครงสร้าง JSON ไม่ผ่าน',
    causeLabel: 'รูปแบบวันที่เป็น พ.ศ. หรือขาดฟิลด์บังคับในชุดข้อมูล 13Plus',
    explanationParagraph:
      'หน่วยบริการได้ตรวจสอบข้อมูลบริการจากระบบ HIS ต้นทางแล้ว พบว่าข้อผิดพลาดเกิดจากการแปลงรูปแบบวันที่ (พ.ศ./ค.ศ.) และโครงสร้างฟิลด์ระหว่างส่งออกไฟล์ โดยได้ทำการปรับแก้ให้เป็นมาตรฐาน ISO (YYYY-MM-DD ค.ศ.) พร้อมตรวจสอบความถูกต้องผ่านตัวตรวจ 13Plus เรียบร้อยแล้ว จึงขอส่งข้อมูลแก้ไขซ้ำเพื่อพิจารณาอนุมัติจ่าย',
    evidenceChecklist: [
      'สำเนาหน้าจอ OPD Card / เวชระเบียนยืนยันวันที่รับบริการจริง (ค.ศ.)',
      'ไฟล์ JSON 13Plus ฉบับแก้ไขที่ตรวจผ่าน 0 Error',
      'รายงานตอบกลับ REP รอบที่ถูก Reject พร้อมเลขที่ SEQ',
    ],
  },
  'C-204': {
    code: 'C-204',
    title: 'อุทธรณ์ข้อมูลอายุ/เพศไม่สอดคล้องกับเงื่อนไขกิจกรรม PP',
    causeLabel: 'วันเกิด/เพศในทะเบียน HIS ไม่ตรงกับฐานทะเบียนราษฎร์หรือกลุ่มเป้าหมาย',
    explanationParagraph:
      'หน่วยบริการได้ทบทวนข้อมูลบุคคลของผู้รับบริการเทียบกับบัตรประชาชนและเอกสารยืนยันตัวตน ณ วันรับบริการแล้ว พบว่าผู้รับบริการมีคุณสมบัติครบตามเกณฑ์กลุ่มเป้าหมายของกิจกรรมสร้างเสริมสุขภาพฯ และได้แก้ไขข้อมูลวันเกิด/เพศในระบบ HIS ให้ถูกต้องครบถ้วนแล้ว',
    evidenceChecklist: [
      'หลักฐานยืนยันวันเกิด/เพศ ณ วันรับบริการ (ปกปิดเลขบัตร 13 หลักบางส่วน)',
      'บันทึกการให้บริการจากเวชระเบียน (Progress Note / ANC / DSPM)',
      'รายงานผลตรวจแก้ข้อมูลบุคคลจาก HIS และไฟล์ส่งซ้ำ',
    ],
  },
  'C-301': {
    code: 'C-301',
    title: 'อุทธรณ์รหัสวินิจฉัย ICD-10 ไม่สัมพันธ์กับกิจกรรม PP',
    causeLabel: 'รหัส ICD-10 มีจุดทศนิยม หรือไม่ตรงเงื่อนไขจับคู่รหัสกิจกรรม',
    explanationParagraph:
      'จากการทบทวนเวชระเบียนโดยทีมผู้ให้รหัสโรค พบว่าผู้รับบริการได้รับบริการ PP ตามรายการที่ขอเบิกจริง แต่มีการบันทึกรหัสวินิจฉัยหลัก/รองคลาดเคลื่อนหรือติดจุดทศนิยม จึงได้ดำเนินการปรับปรุงรหัส ICD-10 (ตัดจุด) ให้สอดคล้องกับบริการและแนวทาง สปสช. ฉบับปัจจุบันแล้ว',
    evidenceChecklist: [
      'สำเนาเวชระเบียนที่แพทย์/พยาบาลลงนามรับรองหัตถการและคำวินิจฉัย',
      'ใบสรุปรหัส ICD-10 และรหัส PP ฉบับแก้ไขโดยงานเวชระเบียน',
      'ภาพแคปการตรวจสอบรหัสผ่านเกณฑ์ 13Plus',
    ],
  },
  'C-402': {
    code: 'C-402',
    title: 'อุทธรณ์รหัส Lab TMLT / ยา TMT ไม่ตรงตามมาตรฐาน',
    causeLabel: 'ส่งรหัสภายในของหน่วยบริการแทนรหัสมาตรฐาน TMLT หรือ TMT',
    explanationParagraph:
      'หน่วยบริการได้ดำเนินการจับคู่รหัสภายใน (HIS Local Code) เข้ากับรหัสมาตรฐาน TMLT/TMT ของ สปสช. พร้อมตรวจสอบผลตรวจทางห้องปฏิบัติการและรายการยาที่จ่ายจริงครบถ้วนแล้ว จึงขอเสนอข้อมูลฉบับแก้ไขเพื่อรับการพิจารณาทบทวนยอดจ่าย',
    evidenceChecklist: [
      'ใบรายงานผล Lab / ใบสั่งจ่ายยาจริงที่มีวันที่ตรงกับ Visit',
      'ตารางยืนยันการจับคู่รหัสภายใน HIS → TMLT/TMT',
      'รายงาน REP เดิมที่ถูกตัดจ่ายด้วยรหัส C-402',
    ],
  },
  'C-410': {
    code: 'C-410',
    title: 'อุทธรณ์ข้อกล่าวหาเบิกซ้ำ / เกินโควตาความถี่',
    causeLabel: 'ระบบตรวจพบรายการเบิกซ้ำหรือยังไม่ครบระยะห่างตามเกณฑ์',
    explanationParagraph:
      'หน่วยบริการได้ตรวจสอบประวัติการรับบริการย้อนหลังของผู้รับบริการแล้ว ขอชี้แจงว่าเป็นการรับบริการคนละครั้ง/คนละรอบเกณฑ์ หรือมีข้อบ่งชี้ทางการแพทย์จำเป็นต้องตรวจซ้ำตามดุลยพินิจแพทย์ (เช่น กรณีกลุ่มเสี่ยงสูงหรือติดตามผลผิดปกติ) จึงขอความอนุเคราะห์พิจารณาทบทวนอนุมัติจ่าย',
    evidenceChecklist: [
      'สรุปประวัติวันรับบริการแต่ละครั้งแสดงความแตกต่างของรอบ/ข้อบ่งชี้',
      'ความเห็นแพทย์หรือแนวทางเวชปฏิบัติที่รองรับการตรวจซ้ำ',
      'สำเนาผลตรวจครั้งก่อนหน้า (ถ้ามี) และหลักฐานการยืนยันตัวตน Authen Code',
    ],
  },
  'C-501': {
    code: 'C-501',
    title: 'อุทธรณ์ขาดชุดข้อมูลประกอบเฉพาะ (เช่น ANC/Prenatal/EPI)',
    causeLabel: 'ไม่พบแฟ้มเสริม เช่น prenatal, anc หรือข้อมูล GA_WEEK ไม่ครบ',
    explanationParagraph:
      'หน่วยบริการได้ตรวจสอบข้อมูลบริการพบว่าผู้รับบริการได้รับบริการจริงตามเกณฑ์ แต่ชุดข้อมูลประกอบ (เช่น ข้อมูลอายุครรภ์ GA_WEEK, LMP, EDC หรือข้อมูลวัคซีน) ถูกกรอกไม่ครบระหว่างบันทึกใน HIS ปัจจุบันได้เติมข้อมูลครบถ้วนจากสมุดบันทึกและเวชระเบียนแล้ว',
    evidenceChecklist: [
      'สำเนาสมุดสีชมพู / บันทึกฝากครรภ์ / ประวัติวัคซีน (ปกปิดข้อมูลส่วนบุคคล)',
      'ชุดข้อมูล JSON 13Plus ที่เติมข้อมูลแฟ้มประกอบครบทุกฟิลด์บังคับ',
      'หนังสือรับรองโดยหัวหน้าหน่วยบริการหรือผู้รับผิดชอบงาน',
    ],
  },
  'C-601': {
    code: 'C-601',
    title: 'อุทธรณ์สิทธิการรักษา / Authen Code ไม่พบในระบบ',
    causeLabel: 'ข้อมูลสิทธิหรือเลขยืนยันตัวตน ณ วันรับบริการยังไม่เชื่อมต่อสมบูรณ์',
    explanationParagraph:
      'หน่วยบริการได้ตรวจสอบหลักฐานการเข้ารับบริการและสิทธิหลักของผู้รับบริการ ณ วันที่ให้บริการแล้ว พบว่าผู้รับบริการมีสิทธิรับบริการสร้างเสริมสุขภาพและป้องกันโรคจริง แต่เกิดความคลาดเคลื่อนด้านการซิงก์เลข Authen Code ในระบบ จึงขอแนบหลักฐานยืนยันตัวตนและบันทึกการให้บริการเพื่อประกอบการพิจารณา',
    evidenceChecklist: [
      'หลักฐานการยืนยันตัวตน/Authen Code หรือบันทึกการตรวจสิทธิ ณ วันรับบริการ',
      'สำเนาบัตรเวชระเบียน/ลายเซ็นผู้รับบริการยืนยันการมาใช้บริการจริง',
      'คำอธิบายเหตุขัดข้องระบบเครือข่าย/HIS (ถ้ามี)',
    ],
  },
  GENERAL: {
    code: 'GENERAL',
    title: 'แบบชี้แจงอุทธรณ์ทั่วไปสำหรับรายการ Reject / ถูกตัดจ่าย',
    causeLabel: 'ทบทวนข้อผิดพลาดและชี้แจงข้อมูลบริการเพิ่มเติมเพื่อส่งซ้ำ',
    explanationParagraph:
      'ตามที่รายการขอเบิกค่าใช้จ่ายบริการสร้างเสริมสุขภาพและป้องกันโรค (PP) ข้างต้นถูกปฏิเสธหรือปรับลดยอดจ่าย หน่วยบริการได้ดำเนินการตรวจสอบเวชระเบียนและแก้ไขข้อมูลให้ถูกต้องครบถ้วนตามมาตรฐาน 13Plus เรียบร้อยแล้ว จึงขอส่งข้อมูลและเอกสารชี้แจงเพิ่มเติมเพื่อให้ สปสช. พิจารณาทบทวนอนุมัติจ่ายต่อไป',
    evidenceChecklist: [
      'สำเนาเวชระเบียน/หลักฐานการให้บริการจริงตรงตามวันที่รับบริการ',
      'รายงานตอบกลับ REP ที่แสดงเลขที่ SEQ และเหตุผล Reject',
      'ไฟล์ข้อมูล 13Plus ฉบับแก้ไขที่ตรวจสอบผ่านแล้ว',
    ],
  },
};

interface AppealDraftModalProps {
  claim: ClaimAuditRecord | null;
  hcode: string;
  facilityLabel: string;
  isReadOnlyViewer?: boolean;
  onClose: () => void;
  onSaveAppealToClaim?: (claim: ClaimAuditRecord, appealNote: string) => Promise<void>;
}

export default function AppealDraftModal({
  claim,
  hcode,
  facilityLabel,
  isReadOnlyViewer = false,
  onClose,
  onSaveAppealToClaim,
}: AppealDraftModalProps) {
  const detectedCode = useMemo(
    () => (claim ? extractErrorCodeFromSummary(claim.summary) : 'GENERAL'),
    [claim]
  );
  const [selectedCode, setSelectedCode] = useState<string>(detectedCode);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [customDetail, setCustomDetail] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!claim) return;
    const code = extractErrorCodeFromSummary(claim.summary);
    setSelectedCode(APPEAL_TEMPLATES[code] ? code : 'GENERAL');
    setCheckedItems({});
    setCustomDetail(claim.resolutionNote || '');
    setCopied(false);
    setSavedMsg(null);
  }, [claim]);

  if (!claim) return null;

  const template = APPEAL_TEMPLATES[selectedCode] || APPEAL_TEMPLATES.GENERAL;
  const sla = computeClaimSla(claim);
  const todayThai = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const checkedList = template.evidenceChecklist.filter((_, idx) => Boolean(checkedItems[idx]));
  const memoText = `บันทึกข้อความชี้แจงอุทธรณ์การเบิกจ่าย PP (13Plus)
หน่วยบริการ: ${facilityLabel || 'หน่วยบริการ'} (HCODE: ${hcode || '-'})
วันที่จัดทำ: ${todayThai}
เรื่อง: ${template.title}

ข้อมูลรายการอ้างอิง
- SEQ: ${claim.seq} | วันที่รับบริการ: ${claim.dateServ}
- CID (ปกปิดตาม PDPA): ${claim.cidMasked}
- รหัสกิจกรรม PP: ${claim.activityCode} | รหัสวินิจฉัย: ${claim.diagCode}
- ยอดขอเบิก/มูลค่าที่เกี่ยวข้อง: ${claim.estimatedBaht.toLocaleString('th-TH')} บาท
- กำหนดติดตามอุทธรณ์ (SLA 30 วัน): ${sla.deadlineIso} (${sla.label})
- สรุปผลตอบกลับ/Reject เดิม: ${claim.summary}

คำชี้แจงและการแก้ไข
${template.explanationParagraph}${
    customDetail.trim() ? `\nรายละเอียดเพิ่มเติมจากหน่วยบริการ: ${customDetail.trim()}` : ''
  }

รายการเอกสารแนบประกอบการพิจารณา (${checkedList.length}/${template.evidenceChecklist.length} รายการ)
${template.evidenceChecklist
  .map((item, idx) => `${checkedItems[idx] ? '[✓]' : '[ ]'} ${item}`)
  .join('\n')}

จึงเรียนมาเพื่อโปรดพิจารณาทบทวนอนุมัติจ่ายตามรายการดังกล่าว`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(memoText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleSaveToClaim() {
    if (!onSaveAppealToClaim || !claim || isReadOnlyViewer) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const compactNote = `[ร่างอุทธรณ์ ${template.code}] แนบหลักฐาน ${checkedList.length}/${template.evidenceChecklist.length} รายการ${
        customDetail.trim() ? ` · ${customDetail.trim()}` : ''
      }`;
      await onSaveAppealToClaim(claim, compactNote);
      setSavedMsg('บันทึกสรุปการอุทธรณ์ลงหมายเหตุและประวัติเคสเรียบร้อยแล้ว');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="ร่างบันทึกชี้แจงอุทธรณ์ 13Plus"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-xl print:max-w-none print:max-h-none print:overflow-visible print:border-0 print:shadow-none">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10 print:static">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-[#06444E] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                ร่างหนังสือชี้แจงอุทธรณ์ &amp; เช็กลิสต์หลักฐานแนบ
              </h2>
              <p className="text-xs text-slate-500 font-mono truncate">
                SEQ: {claim.seq} · {claim.dateServ} · {sla.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="no-print w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
            aria-label="ปิดหน้าต่างร่างอุทธรณ์"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Template Picker */}
          <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เลือกรหัสปัญหา / แม่แบบอุทธรณ์
              </label>
              <select
                value={selectedCode}
                onChange={(e) => {
                  setSelectedCode(e.target.value);
                  setCheckedItems({});
                }}
                className="w-full px-3 py-2 text-xs bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
              >
                {Object.values(APPEAL_TEMPLATES).map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.code === 'GENERAL' ? 'ทั่วไป' : t.code} — {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                สถานะเดดไลน์ SLA (30 วัน)
              </label>
              <div
                className={`px-3 py-2 text-xs font-semibold rounded-lg border ${sla.badgeClass}`}
              >
                ครบกำหนด {sla.deadlineIso} · {sla.label}
              </div>
            </div>
          </div>

          {/* Interactive Evidence Checklist */}
          <div className="p-4 rounded-xl bg-[#F8FAFB] border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                รายการหลักฐานแนบที่ควรตรวจสอบก่อนส่งอุทธรณ์
              </span>
              <span className="text-[11px] font-mono text-[#06444E] font-semibold tabular-nums">
                พร้อมแล้ว {checkedList.length}/{template.evidenceChecklist.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {template.evidenceChecklist.map((item, idx) => {
                const checked = Boolean(checkedItems[idx]);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className="w-full text-left flex items-start gap-2.5 p-2 rounded-lg hover:bg-white border border-transparent hover:border-slate-200 cursor-pointer text-xs text-slate-800"
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <span className={checked ? 'line-through text-slate-500' : ''}>
                      {item}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional extra note */}
          <div className="no-print">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียดชี้แจงเพิ่มเติมของหน่วยบริการ (ถ้ามี)
            </label>
            <textarea
              rows={2}
              value={customDetail}
              onChange={(e) => setCustomDetail(e.target.value)}
              placeholder="เช่น เลขที่หนังสืออ้างอิง ชื่อผู้รับผิดชอบ หรือเหตุผลทางการแพทย์เพิ่มเติม"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />
          </div>

          {/* Live Ready-to-Copy Memo Preview */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                ตัวอย่างบันทึกข้อความพร้อมคัดลอกส่ง / แนบระบบ
              </span>
              <span className="text-[11px] text-slate-500">
                ปกปิดเลขบัตร 13 หลักตาม PDPA อัตโนมัติ
              </span>
            </div>
            <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-sans leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-64 print:max-h-none print:bg-white print:text-slate-900 print:border print:border-slate-300">
              {memoText}
            </pre>
          </div>

          {savedMsg && (
            <div className="no-print p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
              {savedMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'คัดลอกเรียบร้อยแล้ว' : 'คัดลอกข้อความอุทธรณ์'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>พิมพ์หน้านี้ (PDF)</span>
              </button>
            </div>

            {onSaveAppealToClaim && (
              <button
                type="button"
                disabled={saving || isReadOnlyViewer}
                onClick={() => void handleSaveToClaim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 text-emerald-900 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isReadOnlyViewer
                    ? 'โหมดดูอย่างเดียว'
                    : saving
                      ? 'กำลังบันทึก...'
                      : 'บันทึกเข้าหมายเหตุเคส'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
