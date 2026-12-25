import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Database,
  FileCheck2,
  FileCode2,
  ImagePlus,
  Loader2,
  Paperclip,
  Send,
  Trash2,
  User,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FACILITY_PROFILES,
  FacilityProfileId,
  NHSO_ERROR_CODES,
} from '../data/ppGuideData';
import { HisCodeMappingRecord } from '../services/workspaceSync';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface ChatbotDrawerProps {
  open: boolean;
  onClose: () => void;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onLoadJsonToValidator: (jsonText: string) => void;
  facilityProfileId: FacilityProfileId;
  hisMappings?: HisCodeMappingRecord[];
}

const CHAT_STORAGE_KEY = 'pp13plus_chat_history_v1';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'สวัสดีครับ ผมคือผู้ช่วย AI ด้านการเบิกจ่ายกิจกรรม PP และระบบ 13Plus (อ้างอิง สปสช. ฉบับ 1.8) พร้อมตอบคำถามตลอด 24 ชั่วโมงครับ สอบถามรหัส ICD-10, TMLT, TMT, CSMBS หรือใช้โหมดวาง Error Log / สร้าง JSON ตัวอย่างด้านล่างได้เลยครับ',
};

const STARTER_QUESTIONS = [
  'ตรวจหลังคลอด 30015 และจ่ายยาไตรโฟรีน ใช้รหัส ICD-10, CSMBS และ TMT อะไร?',
  'ส่งข้อมูลฝากครรภ์ 13Plus ต้องกรอกฟิลด์ prenatal อะไรบ้าง?',
  'คัดกรองมะเร็งลำไส้ FIT Test ใช้รหัส PP, CSMBS และ TMLT อะไร?',
  'แก้ปัญหาถูก Reject เรื่องเพศชายตรวจธาลัสซีเมียคู่สมรสอย่างไร?',
];

const JSON_GENERATOR_TOPICS = [
  { label: 'ตรวจหลังคลอด 30015 + ไตรโฟรีน', topic: 'บริการตรวจหลังคลอด (30015 / CSMBS 31105) พร้อมจ่ายยาไตรโฟรีน 30 เม็ด' },
  { label: 'ฝากครรภ์ + ธาลัสซีเมียคู่สมรส', topic: 'บริการฝากครรภ์ ANC (30011) และคัดกรองธาลัสซีเมียคู่สมรส (30012)' },
  { label: 'คัดกรอง FIT Test 30025', topic: 'การตรวจคัดกรองมะเร็งลำไส้ใหญ่ FIT Test (30025 / CSMBS 32208)' },
  { label: 'ฝังยาคุมกำเนิด 30071', topic: 'บริการฝังยาคุมกำเนิด (30071 / CSMBS 31201)' },
];

const MULTI_LINE_LOG_SAMPLE = `[2026-11-23 09:12:04] SEQ=NHSO256911230015 | STATUS=REJECT | CODE=E-101 | MSG=Invalid Buddhist Era year in personal.BIRTH (2540-04-12) and opd.DATE_SERV (2569-11-23)
[2026-11-23 09:12:05] SEQ=NHSO256911230015 | STATUS=REJECT | CODE=C-301 | MSG=DIAGCODE Z34.0 contains period
[2026-11-23 09:12:06] SEQ=NHSO256911230088 | STATUS=REJECT | CODE=C-204 | MSG=Missing prenatal dataset for Z348
[2026-11-23 09:12:07] SEQ=NHSO256911230455 | STATUS=REJECT | CODE=C-410 | MSG=Empty drug[0].TMT_CODE for Triferdine dispensing
[2026-11-23 09:12:08] SEQ=NHSO256911230502 | STATUS=REJECT | CODE=C-402 | MSG=Missing lab[0].RESULT and invalid 5-digit TMLT_CODE 32210`;

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [WELCOME_MESSAGE];
    const parsed = JSON.parse(raw) as ChatMessage[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return [WELCOME_MESSAGE];
}

function FormattedLine({ line }: { line: string }) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <p>
      {parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={pIdx} className="font-semibold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={pIdx}
              className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-200/70 font-mono text-xs text-[#06444E]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={pIdx}>{part}</span>;
      })}
    </p>
  );
}

function FormattedMessageText({
  text,
  onLoadJsonToValidator,
}: {
  text: string;
  onLoadJsonToValidator: (jsonText: string) => void;
}) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const segments = text.split(/(```[\s\S]*?```)/g);

  async function handleCopyCode(code: string, idx: number) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="space-y-2.5 text-sm leading-relaxed break-words">
      {segments.map((seg, idx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const rawBlock = seg.slice(3, -3);
          const langMatch = /^([a-zA-Z0-9_-]+)?[ \t]*\r?\n([\s\S]*)$/.exec(rawBlock);
          const blockLang = (langMatch?.[1] ?? '').toLowerCase();
          const inner = (langMatch ? langMatch[2] : rawBlock.replace(/^(json|sql)\s*\n?/i, '')).trim();
          const isSql =
            blockLang === 'sql' ||
            (!blockLang && /^(SELECT|WITH|UPDATE|INSERT|CREATE)\b/i.test(inner));
          const looksLikeJson = !isSql && (inner.startsWith('{') || inner.startsWith('['));
          const blockTitle = isSql
            ? 'คำสั่ง SQL (HOSxP / JHCIS)'
            : looksLikeJson
              ? 'JSON 13Plus'
              : 'โค้ด / Log';
          return (
            <div key={idx} className="rounded-lg bg-slate-900 text-slate-100 overflow-hidden my-2">
              <div className="px-3 py-1.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-400">{blockTitle}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyCode(inner, idx)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        คัดลอก
                      </>
                    )}
                  </button>
                  {looksLikeJson && (
                    <button
                      type="button"
                      onClick={() => onLoadJsonToValidator(inner)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#06444E] hover:bg-[#085A67] text-white cursor-pointer"
                    >
                      <FileCheck2 className="w-3 h-3" />
                      ส่งไปตรวจ JSON
                    </button>
                  )}
                </div>
              </div>
              <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed text-[#D7ECEF]">
                <code>{inner}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split('\n');
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              if (!line.trim()) return <div key={lIdx} className="h-1" />;
              return <FormattedLine key={lIdx} line={line} />;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function ChatbotDrawer({
  open,
  onClose,
  pendingPrompt,
  onConsumePendingPrompt,
  onLoadJsonToValidator,
  facilityProfileId,
  hisMappings = [],
}: ChatbotDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages());
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeToolPanel, setActiveToolPanel] = useState<
    'none' | 'json' | 'errorlog' | 'sqlgen'
  >('none');
  const [sqlHisFlavor, setSqlHisFlavor] = useState<'hosxp' | 'jhcis'>('hosxp');
  const [sqlCustomTopic, setSqlCustomTopic] = useState('');
  const [errorLogDraft, setErrorLogDraft] = useState('');
  const [attachedLogName, setAttachedLogName] = useState<string | null>(null);
  const [logUploadNotice, setLogUploadNotice] = useState<string | null>(null);
  const [attachedImage, setAttachedImage] = useState<{
    name: string;
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    base64: string;
    previewUrl: string;
  } | null>(null);
  const logFileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const activeFacility =
    FACILITY_PROFILES.find((f) => f.id === facilityProfileId) || FACILITY_PROFILES[0];

  const detectedLogSummary = useMemo(() => {
    const raw = errorLogDraft.trim();
    if (!raw) {
      return { lineCount: 0, matchedCodes: [] as typeof NHSO_ERROR_CODES };
    }
    const lineCount = raw.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
    const upper = raw.toUpperCase();
    const matchedCodes = NHSO_ERROR_CODES.filter((item) =>
      upper.includes(item.code.toUpperCase())
    );
    return { lineCount, matchedCodes };
  }, [errorLogDraft]);

  useEffect(() => {
    try {
      const toStore = messages.filter((m) => m.text.length > 0).slice(-40);
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(toStore));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming, open]);

  useEffect(() => {
    if (open && pendingPrompt) {
      const promptToSend = pendingPrompt;
      onConsumePendingPrompt();
      sendMessage(promptToSend);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingPrompt]);

  function readImageFile(file: File) {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('รองรับเฉพาะไฟล์ภาพหน้าจอ PNG, JPG หรือ WEBP เท่านั้น');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('ขนาดภาพต้องไม่เกิน 4 MB');
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64Part = dataUrl.split(',')[1] ?? '';
      if (!base64Part) return;
      setAttachedImage({
        name: file.name || 'screenshot.png',
        mimeType: file.type as 'image/png' | 'image/jpeg' | 'image/webp',
        base64: base64Part,
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(file);
  }

  async function sendMessage(textOverride?: string, includeAttachedImage = false) {
    const rawUserText = (textOverride ?? input).trim();
    const currentImg = !textOverride || includeAttachedImage ? attachedImage : null;
    if ((!rawUserText && !currentImg) || isStreaming) {
      return;
    }

    const displayUserText = currentImg
      ? `[แนบภาพหน้าจอ: ${currentImg.name}]\n${rawUserText || 'ช่วยวิเคราะห์ Error จากภาพหน้าจอนี้และสร้าง JSON แก้ไขให้ครับ'}`
      : rawUserText;

    setErrorMsg(null);
    setActiveToolPanel('none');
    if (!textOverride) {
      setInput('');
    }
    if (currentImg) {
      setAttachedImage(null);
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: displayUserText,
    };

    const assistantMessageId = `assistant-${Date.now()}`;
    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [
      ...prev,
      userMessage,
      { id: assistantMessageId, role: 'assistant', text: '' },
    ]);
    setIsStreaming(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: rawUserText,
          history: historyPayload,
          facilityProfile: facilityProfileId,
          ...(currentImg
            ? {
                image: {
                  data: currentImg.base64,
                  mimeType: currentImg.mimeType,
                },
              }
            : {}),
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'ไม่สามารถเชื่อมต่อผู้ช่วย AI ได้ในขณะนี้');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const ev of events) {
          const line = ev.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          const parsed = JSON.parse(jsonStr) as {
            type: 'delta' | 'done' | 'error';
            text?: string;
            error?: string;
          };

          if (parsed.type === 'delta' && parsed.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMessageId ? { ...m, text: m.text + parsed.text } : m
              )
            );
          } else if (parsed.type === 'error') {
            throw new Error(parsed.error || 'เกิดข้อผิดพลาดในการสร้างคำตอบ');
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดที่ไม่คาดคิด';
      setErrorMsg(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantMessageId || m.text.length > 0));
    } finally {
      setIsStreaming(false);
    }
  }

  async function handleAttachLogFile(file: File) {
    setLogUploadNotice(null);
    try {
      const content = await file.text();
      const lines = content.split(/\r?\n/);
      const maxLines = 120;
      const truncated = lines.length > maxLines;
      const sliced = truncated ? lines.slice(0, maxLines).join('\n') : content;
      const finalDraft = sliced.slice(0, 12000);
      setErrorLogDraft(finalDraft);
      setAttachedLogName(file.name);
      if (truncated || sliced.length > 12000) {
        setLogUploadNotice(
          `ไฟล์มี ${lines.length} บรรทัด ระบบตัดโหลด ${Math.min(lines.length, maxLines)} บรรทัดแรกเพื่อวิเคราะห์ได้รวดเร็ว`
        );
      }
    } catch {
      setLogUploadNotice('ไม่สามารถอ่านไฟล์ Log นี้ได้ กรุณาตรวจสอบว่าเป็นไฟล์ข้อความ (.log, .txt, .json, .csv)');
    }
  }

  function sendAdhocSqlPrompt(taskLabel: string) {
    if (isStreaming) return;
    const hisLabel =
      sqlHisFlavor === 'hosxp'
        ? 'HOSxP (ตารางหลักเช่น ovst, patient, ovstdiag, lab_head, lab_order, lab_items, drugitems, opitemrece)'
        : 'JHCIS (ตารางหลักเช่น visit, person, visitdiag, clab, cdrug, visitlabchcy, visitdrug)';
    const mappingContext =
      hisMappings.length > 0
        ? `\n\nรายการ Map รหัส HIS ของทีมปัจจุบัน:\n${hisMappings
            .slice(0, 12)
            .map((m) => `- ${m.hisCode} (${m.codeType}) -> ${m.standardCode} [${m.hisName}]`)
            .join('\n')}`
        : '';

    sendMessage(
      `ช่วยเขียนคำสั่ง SQL เฉพาะกิจสำหรับระบบ ${hisLabel}\nงานที่ต้องการ: ${taskLabel}${mappingContext}\n\nกรุณาให้โค้ด SQL ในบล็อก \`\`\`sql พร้อมอธิบายจุดเปลี่ยนรหัสหรือช่วงวันที่ให้ชัดเจนครับ`
    );
    setSqlCustomTopic('');
  }

  function handleAnalyzeErrorLog() {
    const raw = errorLogDraft.trim();
    if (!raw || isStreaming) return;
    const headerNote = attachedLogName
      ? `จากไฟล์แนบ "${attachedLogName}" (${detectedLogSummary.lineCount} บรรทัด)`
      : `จำนวน ${detectedLogSummary.lineCount} บรรทัด`;
    const matchedHint =
      detectedLogSummary.matchedCodes.length > 0
        ? ` [ตรวจพบรหัสอ้างอิงเบื้องต้น: ${detectedLogSummary.matchedCodes.map((c) => c.code).join(', ')}]`
        : '';

    setErrorLogDraft('');
    setAttachedLogName(null);
    setLogUploadNotice(null);
    sendMessage(
      `ช่วยวิเคราะห์ Error Log / Reject แบบหลายบรรทัด${headerNote}${matchedHint} โดยจัดกลุ่มตามรหัส Error ระบุบรรทัดหรือ SEQ ที่ผิด ฟิลด์ JSON ที่ต้องแก้ใน HIS สรุปลำดับการแก้ไข และสร้างตัวอย่าง JSON ที่แก้ถูกต้องแล้วในบล็อก \`\`\`json ด้วยครับ:\n\n\`\`\`\n${raw}\n\`\`\``
    );
  }

  function handleClear() {
    const resetList = [
      {
        ...WELCOME_MESSAGE,
        text: 'ล้างประวัติการสนทนาเดิมเรียบร้อยครับ สามารถสอบถามเรื่องการเบิกกิจกรรม PP วาง Error Log หรือสร้าง JSON 13Plus ตัวอย่างได้เลยครับ',
      },
    ];
    setMessages(resetList);
    setErrorMsg(null);
    try {
      localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px] no-print"
      role="dialog"
      aria-modal="true"
      aria-label="ผู้ช่วย AI ตอบคำถาม 24 ชั่วโมง"
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200 shadow-xl">
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-[#06444E] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold truncate">
              ผู้ช่วย AI คู่มือ PP · 13Plus (24 ชม.)
            </h2>
            <p className="text-xs text-[#B7DDE3] truncate">
              {activeFacility.shortLabel} · บันทึกแชทอัตโนมัติ · สปสช. 1.8
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleClear}
              className="p-2 rounded-lg text-[#D7ECEF] hover:bg-white/10 cursor-pointer"
              aria-label="ล้างประวัติการสนทนา"
              title="ล้างประวัติแชท"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[#D7ECEF] hover:bg-white/10 cursor-pointer"
              aria-label="ปิดหน้าต่างแชทบอท"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8FAFB]">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isUser
                      ? 'bg-[#06444E] text-white'
                      : 'bg-white border border-slate-200 text-[#06444E]'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 ${
                    isUser
                      ? 'bg-[#06444E] text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.text ? (
                    <FormattedMessageText
                      text={msg.text}
                      onLoadJsonToValidator={(jsonStr) => {
                        onLoadJsonToValidator(jsonStr);
                        onClose();
                      }}
                    />
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      กำลังสร้างคำตอบ...
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {messages.length <= 1 && (
            <div className="pt-2 space-y-2">
              <div className="text-xs font-medium text-slate-500">คำถามที่พบบ่อย</div>
              <div className="space-y-1.5">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#06444E] hover:text-[#06444E] text-xs sm:text-sm text-slate-700 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Tool Panel: JSON Generator */}
        {activeToolPanel === 'json' && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 space-y-2 shrink-0">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>เลือกกิจกรรมเพื่อสร้าง JSON 13Plus ตัวอย่างทันที</span>
              <button
                type="button"
                onClick={() => setActiveToolPanel('none')}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ปิด
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {JSON_GENERATOR_TOPICS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={isStreaming}
                  onClick={() =>
                    sendMessage(
                      `สร้างตัวอย่าง JSON 13Plus (create-std-data) ที่สมบูรณ์พร้อมรหัส ICD-10, TMLT/TMT และ CSMBS สำหรับ: ${item.topic} โดยใส่ในบล็อก \`\`\`json`
                    )
                  }
                  className="text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#06444E] hover:text-[#06444E] text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tool Panel: Error Log Analyzer */}
        {activeToolPanel === 'errorlog' && (
          <div className="px-4 py-3 bg-amber-50/60 border-t border-amber-200 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-amber-900">
              <span>แนบไฟล์ Log หรือวาง Error / Reject หลายบรรทัดเพื่อตรวจรวดเดียว</span>
              <button
                type="button"
                onClick={() => setActiveToolPanel('none')}
                className="text-slate-500 hover:text-slate-700 font-normal cursor-pointer shrink-0"
              >
                ปิด
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logFileInputRef}
                  type="file"
                  accept=".log,.txt,.json,.ndjson,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleAttachLogFile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => logFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-amber-300 bg-white hover:bg-amber-50 text-amber-900 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>แนบไฟล์ .log / .txt / .json / .csv</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorLogDraft(MULTI_LINE_LOG_SAMPLE);
                    setAttachedLogName(null);
                    setLogUploadNotice(null);
                  }}
                  className="text-xs text-[#06444E] hover:underline font-medium cursor-pointer"
                >
                  โหลดตัวอย่าง Log 5 บรรทัด
                </button>
              </div>
              {attachedLogName && (
                <span className="text-[11px] font-mono text-amber-900 truncate max-w-[180px]">
                  ไฟล์: {attachedLogName}
                </span>
              )}
            </div>

            {logUploadNotice && (
              <div className="text-[11px] text-amber-800">{logUploadNotice}</div>
            )}

            <textarea
              value={errorLogDraft}
              onChange={(e) => {
                setErrorLogDraft(e.target.value);
                if (!e.target.value) setAttachedLogName(null);
              }}
              rows={5}
              placeholder='วาง Log หลายบรรทัด หรือแนบไฟล์ Reject จากระบบ สปสช. / HIS...'
              className="w-full p-2.5 text-xs font-mono bg-white border border-amber-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-600 tabular-nums">
                {detectedLogSummary.lineCount > 0 ? (
                  <span>
                    พร้อมตรวจ {detectedLogSummary.lineCount} บรรทัด
                    {detectedLogSummary.matchedCodes.length > 0 && (
                      <span className="font-mono font-semibold text-amber-900 ml-1.5">
                        · พบ {detectedLogSummary.matchedCodes.map((c) => c.code).join(', ')}
                      </span>
                    )}
                  </span>
                ) : (
                  <span>รองรับหลายบรรทัดและไฟล์ข้อความจาก HIS</span>
                )}
              </div>
              <button
                type="button"
                disabled={!errorLogDraft.trim() || isStreaming}
                onClick={handleAnalyzeErrorLog}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
              >
                วิเคราะห์ทั้งหมดทันที
              </button>
            </div>
          </div>
        )}

        {/* Tool Panel: Ad-hoc SQL Mapping Generator */}
        {activeToolPanel === 'sqlgen' && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800">
              <span>สร้างสคริปต์ SQL เฉพาะกิจ (HOSxP / JHCIS)</span>
              <button
                type="button"
                onClick={() => setActiveToolPanel('none')}
                className="text-slate-400 hover:text-slate-600 font-normal cursor-pointer"
              >
                ปิด
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSqlHisFlavor('hosxp')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  sqlHisFlavor === 'hosxp'
                    ? 'bg-[#06444E] text-white border-[#06444E]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                HOSxP
              </button>
              <button
                type="button"
                onClick={() => setSqlHisFlavor('jhcis')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  sqlHisFlavor === 'jhcis'
                    ? 'bg-[#06444E] text-white border-[#06444E]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                JHCIS
              </button>
              {hisMappings.length > 0 && (
                <span className="text-[11px] text-[#06444E] font-medium ml-auto">
                  พร้อมแนบตาราง Map {hisMappings.length} รายการ
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={isStreaming}
                onClick={() =>
                  sendAdhocSqlPrompt(
                    'ดึงรายการตรวจ Lab PP และ Map รหัส Lab ภายใน HIS เป็น TMLT 6 หลัก (เช่น FIT Test 350105, HPV DNA 350120, VDRL 320010) พร้อมผล Lab ล่าสุด'
                  )
                }
                className="text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#06444E] hover:text-[#06444E] text-xs font-medium text-slate-700 cursor-pointer"
              >
                SQL Map Lab → TMLT 6 หลัก
              </button>
              <button
                type="button"
                disabled={isStreaming}
                onClick={() =>
                  sendAdhocSqlPrompt(
                    'ดึงรายการจ่ายยา PP และ Map รหัสยาภายในเป็น TMT 6 หลัก (เช่น Triferdine 737390, ยาน้ำธาตุเหล็ก 737412) พร้อม QTY และ AMOUNT'
                  )
                }
                className="text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#06444E] hover:text-[#06444E] text-xs font-medium text-slate-700 cursor-pointer"
              >
                SQL Map ยา → TMT 6 หลัก
              </button>
              <button
                type="button"
                disabled={isStreaming}
                onClick={() =>
                  sendAdhocSqlPrompt(
                    'ดึงเคสที่เสี่ยงถูก Reject (เช่น ICD-10 มีจุด, วันเกิดหรือวันรับบริการเป็น พ.ศ., หญิงตั้งครรภ์ Z34x ที่ยังไม่ลงข้อมูลฝากครรภ์) เพื่อส่งแก้ย้อนหลัง'
                  )
                }
                className="text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#06444E] hover:text-[#06444E] text-xs font-medium text-slate-700 cursor-pointer"
              >
                SQL ดักเคสเสี่ยง Error ก่อนส่ง 13Plus
              </button>
              <button
                type="button"
                disabled={isStreaming}
                onClick={() =>
                  sendAdhocSqlPrompt(
                    'สร้างคำสั่ง CASE WHEN สำหรับแปลงรหัสทั้งหมดในตาราง Map ของทีมเป็น TMLT/TMT/PP มาตรฐาน 13Plus'
                  )
                }
                className="text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#06444E] hover:text-[#06444E] text-xs font-medium text-slate-700 cursor-pointer"
              >
                SQL CASE WHEN จากตาราง Map ทีม
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={sqlCustomTopic}
                onChange={(e) => setSqlCustomTopic(e.target.value)}
                placeholder="ระบุโจทย์ SQL เฉพาะกิจ เช่น ดึงเคส 30011 เดือน พ.ย. 69 ที่ยังไม่ลงผล Hct..."
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
              />
              <button
                type="button"
                disabled={!sqlCustomTopic.trim() || isStreaming}
                onClick={() => sendAdhocSqlPrompt(sqlCustomTopic.trim())}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer shrink-0"
              >
                สร้าง SQL
              </button>
            </div>
          </div>
        )}

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 bg-white border-t border-slate-200 space-y-2.5 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                setActiveToolPanel((prev) => (prev === 'json' ? 'none' : 'json'))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                activeToolPanel === 'json'
                  ? 'bg-[#06444E] text-white border-[#06444E]'
                  : 'bg-slate-50 hover:bg-slate-100 text-[#06444E] border-slate-200'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>สร้าง JSON ตัวอย่าง</span>
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                setActiveToolPanel((prev) => (prev === 'errorlog' ? 'none' : 'errorlog'))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                activeToolPanel === 'errorlog'
                  ? 'bg-amber-700 text-white border-amber-700'
                  : 'bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 border-amber-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>แนบ Log หลายบรรทัด</span>
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                setActiveToolPanel((prev) => (prev === 'sqlgen' ? 'none' : 'sqlgen'))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                activeToolPanel === 'sqlgen'
                  ? 'bg-[#06444E] text-white border-[#06444E]'
                  : 'bg-slate-50 hover:bg-slate-100 text-[#06444E] border-slate-200'
              }`}
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>SQL Map HIS เฉพาะกิจ</span>
            </button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readImageFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={isStreaming}
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
              <span>แนบภาพหน้าจอ Error</span>
            </button>
          </div>

          {attachedImage && (
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={attachedImage.previewUrl}
                  alt="ตัวอย่างภาพหน้าจอที่แนบ"
                  className="w-11 h-11 rounded object-cover border border-slate-300 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    {attachedImage.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    พร้อมให้ AI ถอดข้อความ Error และสร้าง JSON แก้ให้อัตโนมัติ
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() =>
                    void sendMessage(
                      input.trim() ||
                        'ช่วยวิเคราะห์ภาพหน้าจอ Error จากระบบ HIS หรือ สปสช. นี้ ระบุสาเหตุ จุดที่ต้องแก้ใน HIS และสร้างโครงสร้าง JSON 13Plus ที่แก้ไขถูกต้องแล้วในบล็อก ```json ให้ทันทีครับ',
                      true
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" aria-hidden="true" />
                  <span>วิเคราะห์ + สร้าง JSON แก้ทันที</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  aria-label="ลบภาพหน้าจอที่แนบ"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={(e) => {
                const items = e.clipboardData?.items;
                if (!items) return;
                for (let i = 0; i < items.length; i += 1) {
                  if (items[i].type.startsWith('image/')) {
                    const imgFile = items[i].getAsFile();
                    if (imgFile) {
                      readImageFile(imgFile);
                      break;
                    }
                  }
                }
              }}
              placeholder="พิมพ์คำถาม หรือวางภาพหน้าจอ Error จาก HIS (Ctrl+V)..."
              disabled={isStreaming}
              className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#06444E] focus:ring-2 focus:ring-[#06444E]/15"
            />
            <button
              type="submit"
              disabled={isStreaming || (!input.trim() && !attachedImage)}
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white text-sm font-medium transition-colors cursor-pointer shrink-0"
              aria-label="ส่งคำถาม"
            >
              {isStreaming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
