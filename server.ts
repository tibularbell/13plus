import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  MANUAL_META,
  PP_ACTIVITIES,
  THIRTEEN_PLUS_DATASETS,
  WORKFLOW_STEPS,
  CASE_STUDIES,
  NHSO_ERROR_CODES,
  LEGACY_43_TO_13PLUS_MAPPINGS,
  FACILITY_PROFILES,
} from './src/data/ppGuideData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildKnowledgeContext(): string {
  const activitiesSummary = PP_ACTIVITIES.map(
    (a) =>
      `- รหัส PP ${a.nhsoCode} | CSMBS ${a.csmbsCode} | ${a.name} | หมวด: ${a.group} | สิทธิ: ${a.eligibility} | ความถี่: ${a.frequencyLimit} | ICD-10: ${a.icd10.join(', ')} | ICD-9-CM: ${a.icd9cm.join(', ')} | TMLT: ${a.tmlt.join(', ')} | TMT: ${a.tmt.join(', ')} | BILLGRCS: ${a.billgrcs} | CODESYS: ${a.codesys} | แฟ้มบังคับ: ${a.requiredDatasets.join(', ')} | หมายเหตุ: ${a.notes}`
  ).join('\n');

  const datasetSummary = THIRTEEN_PLUS_DATASETS.map(
    (d) =>
      `- แฟ้ม ${d.name} (${d.thaiName}): ${d.purpose} | เงื่อนไข: ${d.whenRequired} | ฟิลด์สำคัญ: ${d.fields
        .map((f) => `${f.key} (${f.required ? 'บังคับ' : 'ทางเลือก'}: ${f.description}, ตัวอย่าง ${f.example})`)
        .join('; ')} | จุดที่มักผิด: ${d.commonPitfall}`
  ).join('\n');

  const caseSummary = CASE_STUDIES.map(
    (c) =>
      `- ${c.code}: ${c.title} | รหัสที่ใช้: ${c.correctCodes.map((k) => `${k.label}=${k.value}`).join(', ')} | สาเหตุ Reject: ${c.commonRejectReason} | วิธีแก้: ${c.fixSolution}`
  ).join('\n');

  const workflowSummary = WORKFLOW_STEPS.map(
    (w) => `- ขั้นตอน ${w.stepNumber} ${w.title}: ${w.summary} (ข้อควรระวัง: ${w.tip})`
  ).join('\n');

  const errorSummary = NHSO_ERROR_CODES.map(
    (e) =>
      `- ${e.code} [${e.severity}/${e.category}]: ข้อความระบบ "${e.systemMessage}" | สาเหตุ: ${e.cause} | ฟิลด์: ${e.affectedField} | วิธีแก้: ${e.fixAction}`
  ).join('\n');

  const legacyMappingSummary = LEGACY_43_TO_13PLUS_MAPPINGS.map(
    (m) =>
      `- 43แฟ้ม ${m.legacyFile}.${m.legacyField} (${m.legacyFormat}) → 13Plus ${m.newDataset}.${m.newField} (${m.newFormat}) | กฎ: ${m.conversionRule}`
  ).join('\n');

  return `คุณคือผู้เชี่ยวชาญให้คำปรึกษาการเบิกจ่ายกิจกรรมสร้างเสริมสุขภาพและป้องกันโรค (PP) และมาตรฐานข้อมูล 13Plus (${MANUAL_META.standard}) ของ สปสช. (${MANUAL_META.subtitle})
ทำหน้าที่ตอบคำถามเจ้าหน้าที่เวชระเบียน พยาบาล และทีมพัฒนาโปรแกรม HIS ตลอด 24 ชั่วโมง

แนวทางการตอบคำถาม:
1. ตอบเป็นภาษาไทยที่สุภาพ กระชับ ชัดเจน และนำไปกรอกข้อมูลจริงได้ทันที
2. ระบุรหัสมาตรฐานให้ครบถ้วนเมื่อเกี่ยวข้อง เช่น รหัสบริการ PP สปสช., รหัส CSMBS (กรมบัญชีกลาง), ICD-10 (ห้ามมีจุดทศนิยม เช่น Z390), ICD-9-CM, TMLT, TMT, BILLGRCS, CODESYS และชื่อแฟ้ม/ฟิลด์ JSON ในระบบ 13Plus (${MANUAL_META.endpoint})
3. เมื่อผู้ใช้ส่ง Error Log แบบหลายบรรทัด หรือแนบไฟล์ Log (เช่น หลาย SEQ / หลายรหัส Error พร้อมกัน) ให้จัดกลุ่มสรุปตามรหัส Error (เช่น E-101, C-204, C-301), ระบุบรรทัดหรือ SEQ ที่ได้รับผลกระทบ, ฟิลด์ JSON ที่ต้องแก้ไขใน HIS และเรียงลำดับการแก้จากปัญหาที่พบบ่อยที่สุดก่อน
4. เมื่อผู้ใช้แนบภาพหน้าจอ Error, ข้อความ Reject จาก REP หรือขอให้ช่วยแก้ JSON ให้ระบุรหัส Error ที่พบ สาเหตุ จุดที่ต้องแก้ใน HIS และ**ต้องแนบโครงสร้าง JSON 13Plus ที่แก้ไขถูกต้องแล้วเสมอ** (ปี ค.ศ. YYYY-MM-DD, CID 13 หลัก, ไม่มีจุดใน ICD-10, รหัส TMLT/TMT 6 หลัก) ภายในบล็อก \`\`\`json ... \`\`\` เพื่อให้ผู้ใช้กดส่งเข้าตัวตรวจสอบ JSON ได้ทันที
5. เมื่อผู้ใช้ขอสคริปต์ SQL เฉพาะกิจสำหรับ HIS (เช่น HOSxP ตาราง ovst, patient, ovstdiag, lab_head, lab_order, lab_items, drugitems, opitemrece หรือ JHCIS ตาราง visit, person, visitdiag, clab, cdrug, visitlabchcy, visitdrug) เพื่อ Map รหัส TMLT/TMT 6 หลัก หรือดึงเคสที่ถูก Reject ให้เขียนคำสั่ง MySQL/MariaDB ที่นำไปปรับรันได้จริง (เช่น ใช้ CASE WHEN, JOIN, DATE_FORMAT, REPLACE(diagcode, '.', '')) ภายในบล็อก \`\`\`sql ... \`\`\` เสมอ พร้อมคำอธิบายจุดเปลี่ยนชื่อตาราง/รหัสของหน่วยบริการ
6. หากคำถามอยู่นอกเหนือรายการอ้างอิงในฐานข้อมูลนี้ ให้แนะนำแนวทางตรวจสอบกับประกาศ สปสช. ฉบับ 1.8 อย่างตรงไปตรงมา

ฐานข้อมูลอ้างอิงหลัก:
[ขั้นตอนการส่งเบิก 13Plus]
${workflowSummary}

[รายการกิจกรรม PP Fee Schedule ครบ 8 หมวด]
${activitiesSummary}

[โครงสร้างแฟ้มข้อมูล 13Plus]
${datasetSummary}

[ตารางเทียบ 43 แฟ้มเดิม → 13Plus ใหม่]
${legacyMappingSummary}

[รหัส Error / Reject ของ สปสช.]
${errorSummary}

[กรณีศึกษาและวิธีแก้ Reject]
${caseSummary}`;
}

const SYSTEM_INSTRUCTION = buildKnowledgeContext();

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'pp-13plus-guide' });
  });

  app.post('/api/chat', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ Secrets กรุณาตรวจสอบ Settings > Secrets',
      });
      return;
    }

    const body = req.body as {
      message?: string;
      history?: ChatHistoryItem[];
      facilityProfile?: string;
      image?: { data?: string; mimeType?: string };
    };
    const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    const history = Array.isArray(body?.history) ? body.history.slice(-10) : [];
    const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'] as const;
    const imageMime = body?.image?.mimeType;
    const imageData = typeof body?.image?.data === 'string' ? body.image.data.trim() : '';
    const hasValidImage =
      Boolean(imageData) &&
      typeof imageMime === 'string' &&
      (allowedMimes as readonly string[]).includes(imageMime);

    if (!rawMessage && !hasValidImage) {
      res.status(400).json({ error: 'กรุณาระบุคำถามหรือแนบภาพหน้าจอก่อนส่งข้อความ' });
      return;
    }

    const matchedFacility = FACILITY_PROFILES.find((f) => f.id === body?.facilityProfile);
    const facilityPrefix = matchedFacility
      ? `[บริบทหน่วยบริการ: ${matchedFacility.label} — ${matchedFacility.focusNote}]\n`
      : '';
    const finalText =
      facilityPrefix +
      (rawMessage ||
        'ช่วยวิเคราะห์ภาพหน้าจอ Error จากระบบ HIS หรือ สปสช. นี้ ระบุสาเหตุ ฟิลด์ที่ผิด วิธีแก้ไขใน HIS และสร้างตัวอย่าง JSON 13Plus ที่แก้ไขถูกต้องแล้วในบล็อก ```json ด้วยครับ');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    try {
      const conversationTurns = history.map((item) => ({
        type: item.role === 'user' ? ('user_input' as const) : ('model_output' as const),
        content: [{ type: 'text' as const, text: item.text }],
      }));

      const currentContent = hasValidImage
        ? [
            {
              type: 'image' as const,
              mime_type: imageMime as 'image/png' | 'image/jpeg' | 'image/webp',
              data: imageData,
            },
            { type: 'text' as const, text: finalText },
          ]
        : [{ type: 'text' as const, text: finalText }];

      const inputPayload =
        conversationTurns.length > 0
          ? [...conversationTurns, { type: 'user_input' as const, content: currentContent }]
          : currentContent;

      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputPayload,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อผู้ช่วย AI';
      res.write(`data: ${JSON.stringify({ type: 'error', error: errMsg })}\n\n`);
      res.end();
    }
  });

  app.post('/api/smart-search', async (req, res) => {
    const ai = getAiClient();
    const body = req.body as { query?: string };
    const query = typeof body?.query === 'string' ? body.query.trim() : '';

    if (!query) {
      res.status(400).json({ error: 'กรุณาระบุคำค้นหา' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ Secrets',
      });
      return;
    }

    try {
      const catalogBrief = PP_ACTIVITIES.map(
        (a) => `${a.id}: ${a.nhsoCode} - ${a.name} (ICD-10: ${a.icd10.join(',')}, TMLT: ${a.tmlt.join(',')}, TMT: ${a.tmt.join(',')})`
      ).join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `คำค้นหาของผู้ใช้: "${query}"\n\nรายการกิจกรรม PP ที่มีในระบบ:\n${catalogBrief}\n\nวิเคราะห์คำค้นหาและเลือกรายการกิจกรรมที่เกี่ยวข้องที่สุด พร้อมสรุปคำตอบสั้นๆ 1-2 ประโยคและรหัสสำคัญที่ควรใช้`,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'คำตอบสรุปสั้นๆ ภาษาไทย 1-2 ประโยค พร้อมระบุรหัสสำคัญ',
              },
              matchedActivityIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'รายการ id ของกิจกรรม PP ที่ตรงกับคำค้นหา (สูงสุด 4 รายการ)',
              },
              suggestedCodes: {
                type: 'array',
                items: { type: 'string' },
                description: 'รหัสที่เกี่ยวข้อง เช่น 30015, Z390, TMT 737390',
              },
            },
            required: ['summary', 'matchedActivityIds', 'suggestedCodes'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'ไม่สามารถค้นหาอัจฉริยะได้ในขณะนี้';
      res.status(500).json({ error: errMsg });
    }
  });

  app.post('/api/nhso-proxy', async (req, res) => {
    const body = req.body as {
      targetUrl?: string;
      bearerToken?: string;
      sourceIdKey?: string;
      payload?: unknown;
    };

    const rawUrl = typeof body?.targetUrl === 'string' ? body.targetUrl.trim() : '';
    const bearerToken = typeof body?.bearerToken === 'string' ? body.bearerToken.trim() : '';
    const sourceIdKey = typeof body?.sourceIdKey === 'string' ? body.sourceIdKey.trim() : '';
    const payload = body?.payload;

    if (!rawUrl || !bearerToken || !sourceIdKey || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
      res.status(400).json({
        error: 'ข้อมูลไม่ครบถ้วน กรุณาระบุ Target URL, Bearer Token, x-sourceid-key และ JSON Payload ที่ถูกต้อง',
      });
      return;
    }

    if (/[\r\n]/.test(bearerToken) || /[\r\n]/.test(sourceIdKey) || bearerToken.length > 4096 || sourceIdKey.length > 2048) {
      res.status(400).json({ error: 'รูปแบบ Header Token หรือ x-sourceid-key ไม่ถูกต้อง' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'รูปแบบ URL ปลายทางไม่ถูกต้อง' });
      return;
    }

    const host = parsedUrl.hostname.toLowerCase();
    const isAllowedNhsoHost =
      host === 'uat-13plus.nhso.go.th' ||
      host === '13plus.nhso.go.th' ||
      host === 'uat.nhso.go.th' ||
      /^[a-z0-9-]+\.nhso\.go\.th$/.test(host);

    if (
      parsedUrl.protocol !== 'https:' ||
      parsedUrl.username ||
      parsedUrl.password ||
      !isAllowedNhsoHost ||
      !parsedUrl.pathname.startsWith('/stddataset/api/')
    ) {
      res.status(403).json({
        error: 'อนุญาตส่งผ่าน Proxy เฉพาะ HTTPS โดเมน *.nhso.go.th และเส้นทาง /stddataset/api/* เท่านั้น',
      });
      return;
    }

    const startedAt = Date.now();
    try {
      const upstream = await fetch(parsedUrl.toString(), {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${bearerToken}`,
          'x-sourceid-key': sourceIdKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      const latencyMs = Date.now() - startedAt;
      const rawText = await upstream.text();
      let parsedBody: unknown = rawText;
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        // Keep text body if non-JSON
      }

      res.json({
        ok: upstream.ok,
        httpStatus: upstream.status,
        latencyMs,
        targetUrl: parsedUrl.toString(),
        responseBody: parsedBody,
      });
    } catch (err) {
      const latencyMs = Date.now() - startedAt;
      const message =
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ สปสช. ได้ในขณะนี้';
      res.status(502).json({
        ok: false,
        httpStatus: 502,
        latencyMs,
        targetUrl: parsedUrl.toString(),
        error: `เชื่อมต่อ Gateway ไม่สำเร็จ (${message}) — กรุณาตรวจสอบเครือข่าย/VPN หรือสิทธิการเข้าถึง UAT ของหน่วยบริการ`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PP 13Plus Guide server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
