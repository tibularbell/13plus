import {
  BookmarkPlus,
  CheckCircle2,
  ClipboardEdit,
  FileCode2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { PP_ACTIVITIES } from '../data/ppGuideData';
import { validate13PlusPayload, verifyThaiCidMod11 } from './JsonValidatorSection';

interface QuickClaimFormPanelProps {
  hcode: string;
  onOpenInSingleValidator: (jsonText: string) => void;
  onSaveClaimToTracker?: (
    payloadJson: string,
    summary: string,
    errorCount: number,
    warningCount: number
  ) => void;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '2027-06-07';
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function QuickClaimFormPanel({
  hcode,
  onOpenInSingleValidator,
  onSaveClaimToTracker,
}: QuickClaimFormPanelProps) {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [cid, setCid] = useState('1103702441180');
  const [sex, setSex] = useState<'1' | '2'>('2');
  const [birthDate, setBirthDate] = useState('1998-06-15');
  const [serviceDate, setServiceDate] = useState(todayIso);
  const [inscl, setInscl] = useState<'UCS' | 'OFC' | 'SSS' | 'LGO'>('UCS');
  const [sbp, setSbp] = useState('118');
  const [dbp, setDbp] = useState('76');
  const [selectedActivityIds, setSelectedActivityIds] = useState<string[]>(['anc-first-visit']);

  // Conditional ANC / Vaccine inputs
  const [gravida, setGravida] = useState('1');
  const [gaWeek, setGaWeek] = useState('12');
  const [lmpDate, setLmpDate] = useState('2026-08-31');
  const [vaccineCode, setVaccineCode] = useState('815');
  const [lotNo, setLotNo] = useState('VAC2611A');
  const [expireDate, setExpireDate] = useState('2027-09-30');
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedActivities = useMemo(
    () => PP_ACTIVITIES.filter((a) => selectedActivityIds.includes(a.id)),
    [selectedActivityIds]
  );

  const needsPrenatal = useMemo(
    () =>
      selectedActivities.some(
        (a) =>
          a.requiredDatasets.includes('prenatal') ||
          a.nhsoCode === '30011' ||
          a.nhsoCode === '30012' ||
          a.nhsoCode === '30013'
      ),
    [selectedActivities]
  );

  const needsVaccine = useMemo(
    () => selectedActivities.some((a) => a.group === 'วัคซีน'),
    [selectedActivities]
  );

  const cidValid = verifyThaiCidMod11(cid);

  const generatedJson = useMemo(() => {
    const seq = `QF${serviceDate.replace(/-/g, '')}${cid.slice(-4) || '0001'}`;
    const acts = selectedActivities.length > 0 ? selectedActivities : [PP_ACTIVITIES[0]];
    const seenDiag = new Set<string>();
    const diagList: Array<{ SEQ: string; DIAGTYPE: string; DIAGCODE: string }> = [];
    acts.forEach((a) => {
      const code = (a.icd10[0] || 'Z000').replace(/\./g, '');
      if (!seenDiag.has(code)) {
        seenDiag.add(code);
        diagList.push({
          SEQ: seq,
          DIAGTYPE: diagList.length === 0 ? '1' : '2',
          DIAGCODE: code,
        });
      }
    });

    const payload: Record<string, unknown> = {
      personal: {
        HCODE: hcode || '11001',
        CID: cid || '1103702441180',
        BIRTH: birthDate,
        SEX: sex,
        NATION: '099',
      },
      opd: {
        SEQ: seq,
        DATE_SERV: serviceDate,
        SERVPLACE: '1',
        MAININSCL: inscl,
        CLINIC: needsPrenatal ? '0300' : '0100',
        SBP: Number(sbp) || 120,
        DBP: Number(dbp) || 80,
      },
      diagnosis: diagList,
      charge_item: acts.map((a) => ({
        SEQ: seq,
        ITEM_CODE: a.nhsoCode,
        CSMBS_CODE: a.csmbsCode,
        CODESYS: a.codesys.split('/')[0].trim(),
        BILLGRCS: a.billgrcs,
        QTY: 1,
        AMOUNT: a.estimatedRateBaht,
      })),
    };

    if (needsPrenatal) {
      payload.prenatal = {
        SEQ: seq,
        PREGNANT_WOMEN_CID: cid || '1103702441180',
        GRAVIDA: gravida || '1',
        GA_WEEK: gaWeek || '12',
        GA_DAY: '0',
        LMP: lmpDate,
        EDC: addDaysIso(lmpDate, 280),
      };
    }

    const labItems = acts
      .filter((a) => a.tmlt[0] && a.tmlt[0] !== '-')
      .map((a) => ({
        SEQ: seq,
        TMLT_CODE: a.tmlt[0],
        LAB_NAME: a.name,
        RESULT: 'Negative',
      }));
    if (labItems.length > 0) {
      payload.lab = labItems;
    }

    if (needsVaccine) {
      const vacAct = acts.find((a) => a.group === 'วัคซีน');
      payload.vaccine = [
        {
          SEQ: seq,
          VACCINE_CODE: vaccineCode || '815',
          TMT_CODE: vacAct?.tmt[0] && vacAct.tmt[0] !== '-' ? vacAct.tmt[0] : '701915',
          LOT_NO: lotNo || 'VAC2611A',
          EXPIRE_DATE: expireDate,
        },
      ];
    }

    return JSON.stringify(payload, null, 2);
  }, [
    hcode,
    cid,
    birthDate,
    sex,
    serviceDate,
    inscl,
    sbp,
    dbp,
    selectedActivities,
    needsPrenatal,
    gravida,
    gaWeek,
    lmpDate,
    needsVaccine,
    vaccineCode,
    lotNo,
    expireDate,
  ]);

  const validation = useMemo(() => validate13PlusPayload(generatedJson), [generatedJson]);
  const errorCount = validation.issues.filter((i) => i.severity === 'error').length;
  const warningCount = validation.issues.filter((i) => i.severity === 'warning').length;
  const totalEstimatedBaht = selectedActivities.reduce((s, a) => s + a.estimatedRateBaht, 0);

  function toggleActivity(id: string) {
    setSelectedActivityIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id].slice(0, 4);
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Fast Frontline Screening Form */}
      <div className="lg:col-span-7 bg-[#F8FAFB] border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#06444E]">
              <ClipboardEdit className="w-4 h-4" aria-hidden="true" />
              <span>แบบฟอร์มกรอกสั้นหน้างาน → สร้าง 13Plus JSON อัตโนมัติ (ไม่ต้องเขียนโค้ด)</span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              กรอกข้อมูลคัดกรองและเลือกกิจกรรม PP ด้านล่าง ระบบประกอบแฟ้ม <code className="font-mono">personal</code>, <code className="font-mono">opd</code>, <code className="font-mono">charge_item</code> และแฟ้มคลินิกให้ทันที
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#06444E] bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
            HCODE: {hcode || '11001'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="sm:col-span-2 lg:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="qf-cid" className="text-xs font-medium text-slate-700">
                เลขบัตรประชาชน 13 หลัก (CID)
              </label>
              <span
                className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                  cidValid ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {cidValid ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                {cidValid ? 'Mod-11 ผ่าน' : 'Mod-11 ไม่ผ่าน'}
              </span>
            </div>
            <input
              id="qf-cid"
              type="text"
              inputMode="numeric"
              maxLength={13}
              value={cid}
              onChange={(e) => setCid(e.target.value.replace(/\D/g, '').slice(0, 13))}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />
          </div>

          <div>
            <label htmlFor="qf-sex" className="block text-xs font-medium text-slate-700 mb-1">
              เพศ
            </label>
            <select
              id="qf-sex"
              value={sex}
              onChange={(e) => setSex(e.target.value as '1' | '2')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            >
              <option value="2">2 - หญิง</option>
              <option value="1">1 - ชาย</option>
            </select>
          </div>

          <div>
            <label htmlFor="qf-birth" className="block text-xs font-medium text-slate-700 mb-1">
              วันเกิด (ค.ศ.)
            </label>
            <input
              id="qf-birth"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />
          </div>

          <div>
            <label htmlFor="qf-serv" className="block text-xs font-medium text-slate-700 mb-1">
              วันที่รับบริการ
            </label>
            <input
              id="qf-serv"
              type="date"
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />
          </div>

          <div>
            <label htmlFor="qf-inscl" className="block text-xs font-medium text-slate-700 mb-1">
              สิทธิการรักษา
            </label>
            <select
              id="qf-inscl"
              value={inscl}
              onChange={(e) => setInscl(e.target.value as 'UCS' | 'OFC' | 'SSS' | 'LGO')}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            >
              <option value="UCS">UCS (บัตรทอง)</option>
              <option value="OFC">OFC (ข้าราชการ)</option>
              <option value="SSS">SSS (ประกันสังคม)</option>
              <option value="LGO">LGO (อปท.)</option>
            </select>
          </div>

          <div>
            <label htmlFor="qf-sbp" className="block text-xs font-medium text-slate-700 mb-1">
              ความดัน SBP (mmHg)
            </label>
            <input
              id="qf-sbp"
              type="number"
              value={sbp}
              onChange={(e) => setSbp(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />
          </div>

          <div>
            <label htmlFor="qf-dbp" className="block text-xs font-medium text-slate-700 mb-1">
              ความดัน DBP (mmHg)
            </label>
            <input
              id="qf-dbp"
              type="number"
              value={dbp}
              onChange={(e) => setDbp(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />
          </div>
        </div>

        {/* Activity Multi-Select Chips */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800">
              เลือกกิจกรรม PP ใน Visit นี้ (สูงสุด 4 รายการ)
            </span>
            <span className="font-mono font-bold text-[#06444E]">
              รวม {totalEstimatedBaht.toLocaleString('th-TH')} บาท
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 rounded-xl bg-white border border-slate-200">
            {PP_ACTIVITIES.map((act) => {
              const checked = selectedActivityIds.includes(act.id);
              return (
                <label
                  key={act.id}
                  className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#06444E]/6 border-[#06444E] text-slate-900'
                      : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleActivity(act.id)}
                    className="mt-0.5 accent-[#06444E]"
                  />
                  <span className="min-w-0 leading-snug">
                    <span className="font-mono font-bold text-[#06444E]">{act.nhsoCode}</span> ·{' '}
                    {act.name} ({act.estimatedRateBaht} ฿)
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Conditional Prenatal Inputs */}
        {needsPrenatal && (
          <div className="p-4 rounded-xl bg-white border border-pink-200 space-y-3">
            <div className="text-xs font-bold text-pink-900 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ข้อมูลฝากครรภ์บังคับ (แฟ้ม prenatal)</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">ครรภ์ที่ (GRAVIDA)</label>
                <input
                  type="number"
                  min={1}
                  value={gravida}
                  onChange={(e) => setGravida(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">อายุครรภ์ (สัปดาห์)</label>
                <input
                  type="number"
                  min={1}
                  max={44}
                  value={gaWeek}
                  onChange={(e) => setGaWeek(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">LMP (EDC คำนวณให้)</label>
                <input
                  type="date"
                  value={lmpDate}
                  onChange={(e) => setLmpDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* Conditional Vaccine Inputs */}
        {needsVaccine && (
          <div className="p-4 rounded-xl bg-white border border-sky-200 space-y-3">
            <div className="text-xs font-bold text-sky-900">ข้อมูลวัคซีนบังคับ (แฟ้ม vaccine)</div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">VACCINE_CODE</label>
                <input
                  type="text"
                  value={vaccineCode}
                  onChange={(e) => setVaccineCode(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">LOT_NO</label>
                <input
                  type="text"
                  value={lotNo}
                  onChange={(e) => setLotNo(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">EXPIRE_DATE</label>
                <input
                  type="date"
                  value={expireDate}
                  onChange={(e) => setExpireDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right: Live Validated JSON Preview */}
      <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white overflow-hidden flex flex-col">
        <div className="p-4 bg-[#F8FAFB] border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-[#06444E]" aria-hidden="true" />
            <span>JSON 13Plus ที่สร้างจากฟอร์ม</span>
          </div>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded border ${
              errorCount === 0
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}
          >
            {errorCount === 0 ? 'ผ่านเกณฑ์ 100%' : `พบ ${errorCount} Error`}
          </span>
        </div>

        <div className="p-4 bg-slate-900 text-[#D7ECEF] font-mono text-[11px] leading-relaxed max-h-[380px] overflow-y-auto">
          <pre>
            <code>{generatedJson}</code>
          </pre>
        </div>

        <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenInSingleValidator(generatedJson)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เปิดตรวจละเอียด &amp; ส่ง API</span>
          </button>

          {onSaveClaimToTracker && (
            <button
              type="button"
              onClick={() => {
                const summary =
                  errorCount === 0
                    ? `สร้างจากฟอร์มด่วน (${selectedActivities.map((a) => a.nhsoCode).join(', ')})`
                    : `ฟอร์มด่วน (${errorCount} Error): ${validation.issues.find((i) => i.severity === 'error')?.title || ''}`;
                onSaveClaimToTracker(generatedJson, summary, errorCount, warningCount);
                setSavedNotice(true);
                setTimeout(() => setSavedNotice(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#06444E]/30 bg-[#06444E]/5 hover:bg-[#06444E]/10 text-[#06444E] cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savedNotice ? 'บันทึกแล้ว' : 'เข้าคิวงาน'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
