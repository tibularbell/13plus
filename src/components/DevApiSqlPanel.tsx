import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  Globe,
  History,
  KeyRound,
  Loader2,
  MessageSquare,
  Play,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { HIS_SQL_TEMPLATES, JSON_VALIDATOR_PRESETS, PP_ACTIVITIES } from '../data/ppGuideData';
import { ApiTransactionLogRecord } from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';
import BatchSenderQueuePanel from './BatchSenderQueuePanel';
import { validate13PlusPayload } from './JsonValidatorSection';

interface DevApiSqlPanelProps {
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

type CodeLang = 'curl' | 'nodejs' | 'php' | 'python';

interface ApiSimResult {
  mode: 'dry-run' | 'proxy';
  httpStatus: number;
  latencyMs?: number;
  responseBody: unknown;
  errorCount: number;
  warningCount: number;
  summaryText: string;
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function formatPem(b64: string, label: string): string {
  const lines = b64.match(/.{1,64}/g) || [b64];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

function parseSpkiPem(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('กรุณาระบุ Public Key รูปแบบ SPKI PEM หรือกดสร้างชุดกุญแจทดสอบ');
  }
  return base64ToArrayBuffer(cleaned);
}

export default function DevApiSqlPanel({
  currentJsonText,
  onAskChatbot,
  hcode: controlledHcode,
  onChangeHcode,
  onSaveClaimToTracker,
  apiLogs,
  onRecordApiLog,
  onDeleteApiLog,
  batchJsonText,
  onChangeBatchJsonText,
  isReadOnlyViewer,
}: DevApiSqlPanelProps) {
  const [devTab, setDevTab] = useState<'api' | 'crypto' | 'batchsend' | 'sql'>('api');
  const [lang, setLang] = useState<CodeLang>('nodejs');
  const [envMode, setEnvMode] = useState<'uat' | 'prod'>('uat');
  const [internalHcode, setInternalHcode] = useState('11001');
  const [hisFilter, setHisFilter] = useState<'ทั้งหมด' | 'HOSxP' | 'JHCIS'>('ทั้งหมด');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // RSA-OAEP tester + 13Plus API dry-run simulator state
  const [publicKeyPem, setPublicKeyPem] = useState('');
  const [testPrivateKey, setTestPrivateKey] = useState<CryptoKey | null>(null);
  const [encryptedSourceKey, setEncryptedSourceKey] = useState('');
  const [decryptedProof, setDecryptedProof] = useState<string | null>(null);
  const [cryptoError, setCryptoError] = useState<string | null>(null);
  const [cryptoBusy, setCryptoBusy] = useState(false);

  const [bearerToken, setBearerToken] = useState('uat-demo-access-token-13plus');
  const [gatewayMode, setGatewayMode] = useState<'dry-run' | 'proxy'>('dry-run');
  const [customEndpointPath, setCustomEndpointPath] = useState('/stddataset/api/v2/create-std-data');
  const [proxyBusy, setProxyBusy] = useState(false);
  const [simResult, setSimResult] = useState<ApiSimResult | null>(null);
  const [savedSimNotice, setSavedSimNotice] = useState(false);
  const [fallbackLogs, setFallbackLogs] = useState<ApiTransactionLogRecord[]>([]);

  const visibleLogs = apiLogs ?? fallbackLogs;

  function appendApiTransactionLog(
    entry: Omit<ApiTransactionLogRecord, 'id' | 'actorUid' | 'actorName' | 'createdAtIso'>
  ) {
    if (onRecordApiLog) {
      void onRecordApiLog(entry);
      return;
    }
    const localItem: ApiTransactionLogRecord = {
      ...entry,
      id: `local_tx_${Date.now()}`,
      actorUid: 'local',
      actorName: 'เจ้าหน้าที่ (ในเครื่อง)',
      createdAtIso: new Date().toISOString(),
    };
    setFallbackLogs((prev) => [localItem, ...prev].slice(0, 40));
  }

  const hcode = controlledHcode !== undefined ? controlledHcode : internalHcode;
  function updateHcode(next: string) {
    const clean = next.replace(/\D/g, '').slice(0, 9);
    if (onChangeHcode) {
      onChangeHcode(clean);
    } else {
      setInternalHcode(clean);
    }
  }

  const safePayload = useMemo(() => {
    try {
      const parsed = JSON.parse(currentJsonText);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return JSON.stringify(JSON_VALIDATOR_PRESETS.validAnc, null, 2);
    }
  }, [currentJsonText]);

  const baseUrl =
    envMode === 'uat'
      ? 'https://uat-13plus.nhso.go.th'
      : 'https://13plus.nhso.go.th';

  const generatedApiCode = useMemo(() => {
    const endpoint = `${baseUrl}/stddataset/api/v2/create-std-data`;
    const activeSourceKey =
      encryptedSourceKey || `<RSA_OAEP_SHA256_BASE64_HCODE_${hcode || '11001'}>`;
    if (lang === 'curl') {
      return `curl -X POST "${endpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer <NHSO_ACCESS_TOKEN>" \\
  -H "x-sourceid-key: ${activeSourceKey}" \\
  -d '${safePayload}'`;
    }

    if (lang === 'nodejs') {
      return `import crypto from 'node:crypto';

// 1) เข้ารหัส HCODE ด้วย Public Key ของ สปสช. (RSA-OAEP SHA-256)
function buildSourceIdHeader(hcode, nhsoPublicKeyPem) {
  const encrypted = crypto.publicEncrypt(
    {
      key: nhsoPublicKeyPem,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    Buffer.from(hcode, 'utf8')
  );
  return encrypted.toString('base64');
}

const payload = ${safePayload};

const response = await fetch('${endpoint}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': \`Bearer \${process.env.NHSO_ACCESS_TOKEN}\`,
    'x-sourceid-key': buildSourceIdHeader('${hcode || '11001'}', process.env.NHSO_PUBLIC_KEY_PEM),
  },
  body: JSON.stringify(payload),
});

const result = await response.json();
console.log(result);`;
    }

    if (lang === 'php') {
      return `<?php
$endpoint = "${endpoint}";
$hcode = "${hcode || '11001'}";
$accessToken = getenv("NHSO_ACCESS_TOKEN");
$publicKeyPem = file_get_contents(__DIR__ . "/nhso_public.pem");

// เข้ารหัส x-sourceid-key ด้วย RSA-OAEP (ใช้ phpseclib หรือ OpenSSL SHA-256)
openssl_public_encrypt($hcode, $encryptedBin, $publicKeyPem, OPENSSL_PKCS1_OAEP_PADDING);
$sourceIdKey = base64_encode($encryptedBin);

$payload = <<<'JSON'
${safePayload}
JSON;

$ch = curl_init($endpoint);
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    "Content-Type: application/json",
    "Authorization: Bearer " . $accessToken,
    "x-sourceid-key: " . $sourceIdKey,
  ],
  CURLOPT_POSTFIELDS => $payload,
]);

$response = curl_exec($ch);
curl_close($ch);
echo $response;`;
    }

    return `import base64
import json
import os
import requests
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

with open("nhso_public.pem", "rb") as f:
    public_key = serialization.load_pem_public_key(f.read())

encrypted = public_key.encrypt(
    b"${hcode || '11001'}",
    padding.OAEP(
        mgf=padding.MGF1(algorithm=hashes.SHA256()),
        algorithm=hashes.SHA256(),
        label=None,
    ),
)

headers = {
    "Content-Type": "application/json",
    "Authorization": f"Bearer {os.environ['NHSO_ACCESS_TOKEN']}",
    "x-sourceid-key": base64.b64encode(encrypted).decode("utf-8"),
}

payload = json.loads("""${safePayload}""")
resp = requests.post("${endpoint}", headers=headers, json=payload, timeout=30)
print(resp.status_code, resp.json())`;
  }, [baseUrl, encryptedSourceKey, hcode, lang, safePayload]);

  const filteredSqlTemplates = useMemo(() => {
    if (hisFilter === 'ทั้งหมด') return HIS_SQL_TEMPLATES;
    return HIS_SQL_TEMPLATES.filter((t) => t.hisSystem === hisFilter);
  }, [hisFilter]);

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleGenerateTestKeypair() {
    setCryptoBusy(true);
    setCryptoError(null);
    setDecryptedProof(null);
    try {
      const keyPair = await window.crypto.subtle.generateKey(
        {
          name: 'RSA-OAEP',
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256',
        },
        true,
        ['encrypt', 'decrypt']
      );
      const spki = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
      const pem = formatPem(arrayBufferToBase64(spki), 'PUBLIC KEY');
      setPublicKeyPem(pem);
      setTestPrivateKey(keyPair.privateKey);
      await encryptHcodeWithPem(pem, keyPair.privateKey);
    } catch (err) {
      setCryptoError(err instanceof Error ? err.message : 'เบราว์เซอร์ไม่รองรับ WebCrypto RSA-OAEP');
    } finally {
      setCryptoBusy(false);
    }
  }

  async function encryptHcodeWithPem(pemOverride?: string, privKeyOverride?: CryptoKey | null) {
    const targetPem = pemOverride ?? publicKeyPem;
    const privKey = privKeyOverride !== undefined ? privKeyOverride : testPrivateKey;
    setCryptoBusy(true);
    setCryptoError(null);
    setDecryptedProof(null);
    try {
      const cleanHcode = (hcode || '').trim();
      if (!cleanHcode) {
        throw new Error('กรุณาระบุรหัสหน่วยบริการ HCODE (เช่น 11001) ก่อนเข้ารหัส');
      }
      const spkiDer = parseSpkiPem(targetPem);
      const importedPub = await window.crypto.subtle.importKey(
        'spki',
        spkiDer,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        false,
        ['encrypt']
      );
      const encoded = new TextEncoder().encode(cleanHcode);
      const cipherBuf = await window.crypto.subtle.encrypt(
        { name: 'RSA-OAEP' },
        importedPub,
        encoded
      );
      const cipherB64 = arrayBufferToBase64(cipherBuf);
      setEncryptedSourceKey(cipherB64);

      if (privKey) {
        try {
          const plainBuf = await window.crypto.subtle.decrypt(
            { name: 'RSA-OAEP' },
            privKey,
            cipherBuf
          );
          setDecryptedProof(new TextDecoder().decode(plainBuf));
        } catch {
          setDecryptedProof(null);
        }
      }
    } catch (err) {
      setCryptoError(
        err instanceof Error ? err.message : 'ไม่สามารถเข้ารหัส Public Key SPKI PEM นี้ได้'
      );
    } finally {
      setCryptoBusy(false);
    }
  }

  function handleRunDryApiSimulation() {
    setSavedSimNotice(false);
    const txnId = `TXN-${envMode.toUpperCase()}-${Date.now().toString().slice(-8)}`;
    const activeHcode = hcode || '11001';

    if (!bearerToken.trim() || !encryptedSourceKey.trim()) {
      const missingField = !bearerToken.trim()
        ? 'Authorization Bearer Token'
        : 'x-sourceid-key (RSA-OAEP Base64)';
      const summaryText = `API-401 Unauthorized: ขาด Header ${missingField}`;
      setSimResult({
        mode: 'dry-run',
        httpStatus: 401,
        errorCount: 1,
        warningCount: 0,
        summaryText,
        responseBody: {
          status: 'UNAUTHORIZED',
          httpCode: 401,
          errorCode: 'API-401',
          transactionId: txnId,
          environment: envMode.toUpperCase(),
          message: `Unauthorized: Missing or invalid ${missingField}`,
          hint: 'กดเข้ารหัส HCODE เป็น x-sourceid-key ด้านบนและกรอก Bearer Token จำลองก่อนทดสอบส่ง',
        },
      });
      appendApiTransactionLog({
        mode: 'dry-run',
        env: envMode,
        endpoint: '/stddataset/api/v2/create-std-data',
        hcode: activeHcode,
        seq: 'UNAUTHORIZED',
        httpStatus: 401,
        latencyMs: 0,
        statusLabel: 'UNAUTHORIZED',
        summary: summaryText,
      });
      return;
    }

    const validation = validate13PlusPayload(safePayload);
    const errors = validation.issues.filter((i) => i.severity === 'error');
    const warnings = validation.issues.filter((i) => i.severity === 'warning');

    let seq = 'UNKNOWN';
    let estBaht = 0;
    try {
      const parsed = JSON.parse(safePayload) as Record<string, unknown>;
      const opd = (parsed.opd ?? {}) as Record<string, unknown>;
      seq = String(opd.SEQ ?? 'UNKNOWN');
      if (Array.isArray(parsed.charge_item)) {
        for (const item of parsed.charge_item as Array<Record<string, unknown>>) {
          const amt = Number(item.AMOUNT);
          if (!Number.isNaN(amt) && amt > 0) {
            estBaht += amt;
          } else {
            const matched = PP_ACTIVITIES.find(
              (a) => a.nhsoCode === String(item.ITEM_CODE ?? '').trim()
            );
            if (matched) estBaht += matched.estimatedRateBaht * (Number(item.QTY) || 1);
          }
        }
      }
    } catch {
      // ignore parse fallback
    }

    if (!validation.parsedOk || errors.length > 0) {
      const summaryText = `จำลอง API 400 REJECTED (${errors.length || 1} Error): ${errors[0]?.title || validation.parseError || 'ข้อมูลไม่ผ่านเกณฑ์'}`;
      setSimResult({
        mode: 'dry-run',
        httpStatus: 400,
        errorCount: errors.length || 1,
        warningCount: warnings.length,
        summaryText,
        responseBody: {
          status: 'REJECTED',
          httpCode: 400,
          transactionId: txnId,
          environment: envMode.toUpperCase(),
          hcode: activeHcode,
          seq,
          errorCount: errors.length || 1,
          warningCount: warnings.length,
          rejectDetails: validation.parsedOk
            ? errors.map((e) => ({
                field: e.path,
                code: e.id,
                message: e.title,
                action: e.detail,
              }))
            : [{ field: 'root', code: 'JSON-SYNTAX', message: validation.parseError }],
          warnings: warnings.map((w) => ({ field: w.path, message: w.title })),
        },
      });
      appendApiTransactionLog({
        mode: 'dry-run',
        env: envMode,
        endpoint: '/stddataset/api/v2/create-std-data',
        hcode: activeHcode,
        seq,
        httpStatus: 400,
        latencyMs: 12,
        statusLabel: 'REJECTED',
        summary: summaryText,
      });
      return;
    }

    const okSummary = `จำลอง API 200 ACCEPTED · SEQ ${seq} (${estBaht.toLocaleString('th-TH')} ฿)`;
    setSimResult({
      mode: 'dry-run',
      httpStatus: 200,
      errorCount: 0,
      warningCount: warnings.length,
      summaryText: okSummary,
      responseBody: {
        status: 'ACCEPTED',
        httpCode: 200,
        transactionId: txnId,
        environment: envMode.toUpperCase(),
        endpoint: `${baseUrl}/stddataset/api/v2/create-std-data`,
        hcode: activeHcode,
        seq,
        estimatedClaimBaht: estBaht,
        warningCount: warnings.length,
        warnings: warnings.map((w) => ({ field: w.path, message: w.title })),
        message: 'จำลองรับข้อมูลเข้าคิวประมวลผล 13Plus สำเร็จ (Dry-Run Simulation)',
      },
    });
    appendApiTransactionLog({
      mode: 'dry-run',
      env: envMode,
      endpoint: '/stddataset/api/v2/create-std-data',
      hcode: activeHcode,
      seq,
      httpStatus: 200,
      latencyMs: 15,
      statusLabel: 'ACCEPTED',
      summary: okSummary,
    });
  }

  async function handleSendLiveGatewayProxy() {
    setSavedSimNotice(false);
    setProxyBusy(true);
    let seq = 'UNKNOWN';
    const cleanPath = customEndpointPath.startsWith('/stddataset/api/')
      ? customEndpointPath.trim()
      : '/stddataset/api/v2/create-std-data';
    try {
      const parsedPayload = JSON.parse(safePayload) as Record<string, unknown>;
      seq = String(((parsedPayload.opd ?? {}) as Record<string, unknown>).SEQ ?? 'UNKNOWN');
      const targetUrl = `${baseUrl}${cleanPath}`;

      const resp = await fetch('/api/nhso-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl,
          bearerToken,
          sourceIdKey: encryptedSourceKey,
          payload: parsedPayload,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        httpStatus?: number;
        latencyMs?: number;
        targetUrl?: string;
        responseBody?: unknown;
        error?: string;
      };

      const status = data.httpStatus ?? resp.status;
      const isOk = Boolean(data.ok && status >= 200 && status < 300);
      const summaryText = isOk
        ? `UAT/Gateway HTTP ${status} ACCEPTED · SEQ ${seq} (${data.latencyMs ?? 0}ms)`
        : `UAT/Gateway HTTP ${status}: ${data.error || 'ส่งไม่สำเร็จ'} · SEQ ${seq}`;
      setSimResult({
        mode: 'proxy',
        httpStatus: status,
        latencyMs: data.latencyMs,
        errorCount: isOk ? 0 : 1,
        warningCount: 0,
        summaryText,
        responseBody: data.responseBody ?? data,
      });
      appendApiTransactionLog({
        mode: 'proxy',
        env: envMode,
        endpoint: cleanPath,
        hcode: hcode || '11001',
        seq,
        httpStatus: status,
        latencyMs: data.latencyMs ?? 0,
        statusLabel: isOk ? 'ACCEPTED' : `HTTP_${status}`,
        summary: summaryText,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Network error';
      setSimResult({
        mode: 'proxy',
        httpStatus: 500,
        errorCount: 1,
        warningCount: 0,
        summaryText: 'เกิดข้อผิดพลาดระหว่างส่งผ่าน Server Proxy',
        responseBody: {
          error: errMsg,
        },
      });
      appendApiTransactionLog({
        mode: 'proxy',
        env: envMode,
        endpoint: cleanPath,
        hcode: hcode || '11001',
        seq,
        httpStatus: 500,
        latencyMs: 0,
        statusLabel: 'ERROR',
        summary: errMsg,
      });
    } finally {
      setProxyBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
          <button
            type="button"
            onClick={() => setDevTab('api')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
              devTab === 'api'
                ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ตัวสร้างโค้ดส่ง API 13Plus</span>
          </button>
          <button
            type="button"
            onClick={() => setDevTab('crypto')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
              devTab === 'crypto'
                ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เข้ารหัส RSA-OAEP &amp; จำลองยิง API</span>
          </button>
          <button
            type="button"
            onClick={() => setDevTab('batchsend')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
              devTab === 'batchsend'
                ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งคิว Batch 13Plus (Retry)</span>
          </button>
          <button
            type="button"
            onClick={() => setDevTab('sql')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
              devTab === 'sql'
                ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เทมเพลต SQL สำหรับ HOSxP / JHCIS</span>
          </button>
        </div>

        <span className="text-xs text-slate-500">
          ดึงโครงสร้าง JSON ปัจจุบันจากตัวตรวจสอบให้อัตโนมัติ
        </span>
      </div>

      {devTab === 'api' ? (
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="p-4 sm:p-5 bg-[#F8FAFB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                {(
                  [
                    { id: 'nodejs', label: 'Node.js' },
                    { id: 'curl', label: 'cURL' },
                    { id: 'php', label: 'PHP' },
                    { id: 'python', label: 'Python' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLang(item.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                      lang === item.id
                        ? 'bg-[#06444E] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setEnvMode('uat')}
                  className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                    envMode === 'uat'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  UAT ทดสอบ
                </button>
                <button
                  type="button"
                  onClick={() => setEnvMode('prod')}
                  className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                    envMode === 'prod'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Production จริง
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="dev-hcode" className="text-xs font-medium text-slate-600">
                  HCODE:
                </label>
                <input
                  id="dev-hcode"
                  type="text"
                  value={hcode}
                  maxLength={9}
                  onChange={(e) => updateHcode(e.target.value)}
                  className="w-24 px-2.5 py-1 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCopy('api-code', generatedApiCode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
            >
              {copiedId === 'api-code' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  คัดลอกโค้ดแล้ว
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  คัดลอกโค้ดส่ง API
                </>
              )}
            </button>
          </div>

          <div className="bg-slate-900 text-slate-100 p-4 sm:p-5 overflow-x-auto">
            <pre className="text-xs font-mono leading-relaxed text-[#D7ECEF]">
              <code>{generatedApiCode}</code>
            </pre>
          </div>
        </div>
      ) : devTab === 'crypto' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: WebCrypto RSA-OAEP SHA-256 Encryptor */}
          <div className="lg:col-span-6 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#06444E]">
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ขั้นตอนที่ 1 · เข้ารหัส x-sourceid-key (RSA-OAEP SHA-256)</span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  ใช้ WebCrypto API จริงในเบราว์เซอร์เพื่อทดสอบเข้ารหัสรหัสหน่วยบริการ (HCODE) ด้วย Public Key PEM ก่อนนำไปใช้ใน HIS
                </p>
              </div>
              <button
                type="button"
                disabled={cryptoBusy}
                onClick={() => void handleGenerateTestKeypair()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-50 text-white cursor-pointer shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>สร้างคีย์ทดสอบ RSA-2048</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label htmlFor="crypto-hcode" className="block text-xs font-medium text-slate-700 mb-1">
                  รหัสหน่วยบริการ (HCODE 5 หลัก)
                </label>
                <input
                  id="crypto-hcode"
                  type="text"
                  value={hcode}
                  maxLength={9}
                  onChange={(e) => updateHcode(e.target.value)}
                  placeholder="เช่น 11001"
                  className="w-full px-3 py-2 text-sm font-mono font-semibold text-[#06444E] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>
              <div className="sm:col-span-7">
                <button
                  type="button"
                  disabled={cryptoBusy || !publicKeyPem.trim()}
                  onClick={() => void encryptHcodeWithPem()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-[#06444E] bg-[#06444E]/5 hover:bg-[#06444E]/10 disabled:opacity-45 text-[#06444E] cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>เข้ารหัส HCODE → x-sourceid-key</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="spki-pem" className="block text-xs font-medium text-slate-700 mb-1">
                Public Key SPKI PEM (วาง Public Key ของ สปสช. หรือกดสร้างคีย์ทดสอบ)
              </label>
              <textarea
                id="spki-pem"
                value={publicKeyPem}
                onChange={(e) => {
                  setPublicKeyPem(e.target.value);
                  setTestPrivateKey(null);
                  setDecryptedProof(null);
                }}
                rows={4}
                spellCheck={false}
                placeholder={'-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----'}
                className="w-full p-3 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
              />
            </div>

            {cryptoError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {cryptoError}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  ผลลัพธ์ Header: <span className="font-mono text-[#06444E]">x-sourceid-key</span> (Base64)
                </span>
                {encryptedSourceKey && (
                  <button
                    type="button"
                    onClick={() => void handleCopy('source-key', encryptedSourceKey)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#06444E] hover:underline cursor-pointer"
                  >
                    {copiedId === 'source-key' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        คัดลอก Base64
                      </>
                    )}
                  </button>
                )}
              </div>
              <div className="p-3 rounded-lg bg-slate-900 text-[#D7ECEF] font-mono text-[11px] break-all min-h-[72px]">
                {encryptedSourceKey || 'ยังไม่ได้สร้าง x-sourceid-key'}
              </div>
              {decryptedProof && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>ทดสอบถอดรหัสยืนยันตรงกัน: HCODE = {decryptedProof}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Interactive 13Plus API Dry-Run Simulator + Live Server Proxy */}
          <div className="lg:col-span-6 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#06444E]">
                    {gatewayMode === 'proxy' ? (
                      <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {gatewayMode === 'proxy'
                        ? 'ขั้นตอนที่ 2 · ส่งจริงผ่าน Server Proxy ไปยัง 13Plus Gateway'
                        : 'ขั้นตอนที่ 2 · จำลองยิง 13Plus API (Sandbox Dry-Run)'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    ปลายทาง:{' '}
                    <span className="font-mono text-[#06444E]">
                      {baseUrl}
                      {customEndpointPath}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setEnvMode('uat')}
                    className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                      envMode === 'uat' ? 'bg-amber-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    UAT
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnvMode('prod')}
                    className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                      envMode === 'prod' ? 'bg-emerald-700 text-white' : 'text-slate-600'
                    }`}
                  >
                    PROD
                  </button>
                </div>
              </div>

              {/* Execution mode switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setGatewayMode('dry-run')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                    gatewayMode === 'dry-run'
                      ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>จำลอง Dry-Run</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGatewayMode('proxy')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                    gatewayMode === 'proxy'
                      ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ยิง Gateway จริง (Proxy)</span>
                </button>
              </div>

              <div>
                <label htmlFor="sim-bearer" className="block text-xs font-medium text-slate-700 mb-1">
                  {gatewayMode === 'proxy'
                    ? 'Authorization: Bearer Token จริงจาก NHSO Auth'
                    : 'Authorization: Bearer Token (สำหรับจำลอง Header)'}
                </label>
                <input
                  id="sim-bearer"
                  type="text"
                  value={bearerToken}
                  onChange={(e) => setBearerToken(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                />
              </div>

              {gatewayMode === 'proxy' && (
                <div>
                  <label htmlFor="proxy-path" className="block text-xs font-medium text-slate-700 mb-1">
                    Endpoint Path (*.nhso.go.th — ป้องกัน SSRF ฝั่งเซิร์ฟเวอร์แล้ว)
                  </label>
                  <input
                    id="proxy-path"
                    type="text"
                    value={customEndpointPath}
                    onChange={(e) => setCustomEndpointPath(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {gatewayMode === 'proxy' ? (
                  <button
                    type="button"
                    disabled={proxyBusy || !encryptedSourceKey.trim() || !bearerToken.trim()}
                    onClick={() => void handleSendLiveGatewayProxy()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
                  >
                    {proxyBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{proxyBusy ? 'กำลังส่งผ่าน Proxy...' : 'ส่งจริงผ่าน Server Proxy'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRunDryApiSimulation}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>จำลองส่ง Payload เข้า 13Plus API</span>
                  </button>
                )}

                {simResult && onSaveClaimToTracker && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveClaimToTracker(
                        safePayload,
                        simResult.summaryText,
                        simResult.errorCount,
                        simResult.warningCount
                      );
                      setSavedSimNotice(true);
                      setTimeout(() => setSavedSimNotice(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#06444E]/30 bg-[#06444E]/5 hover:bg-[#06444E]/10 text-[#06444E] cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savedSimNotice ? 'บันทึกเข้าคิวแล้ว' : 'บันทึกลงคิวติดตามแก้ Reject'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  {simResult?.mode === 'proxy'
                    ? 'Response จริงจาก 13Plus Gateway (via Server Proxy)'
                    : 'Response จำลองจาก Server 13Plus'}
                </span>
                {simResult && (
                  <div className="flex items-center gap-2">
                    {typeof simResult.latencyMs === 'number' && (
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {simResult.latencyMs}ms
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-mono font-bold rounded border ${
                        simResult.httpStatus >= 200 && simResult.httpStatus < 300
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : simResult.httpStatus === 400
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : 'bg-red-50 text-red-800 border-red-200'
                      }`}
                    >
                      {simResult.httpStatus >= 200 && simResult.httpStatus < 300 ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      HTTP {simResult.httpStatus}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex-1 min-h-[220px] max-h-[290px] overflow-y-auto p-4 rounded-xl bg-slate-900 text-[#D7ECEF] font-mono text-xs leading-relaxed">
                {simResult ? (
                  <pre>
                    <code>
                      {typeof simResult.responseBody === 'string'
                        ? simResult.responseBody
                        : JSON.stringify(simResult.responseBody, null, 2)}
                    </code>
                  </pre>
                ) : (
                  <div className="text-slate-400">
                    {gatewayMode === 'proxy'
                      ? 'กรอก Bearer Token จริงของหน่วยบริการ และสร้าง x-sourceid-key ด้านซ้ายก่อนกด "ส่งจริงผ่าน Server Proxy"'
                      : 'กด "จำลองส่ง Payload เข้า 13Plus API" เพื่อดูผลตอบกลับ HTTP 200 / 400 / 401 จากโครงสร้าง JSON ปัจจุบันของคุณ'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 13Plus API Transaction Audit History */}
          <div className="border-t border-slate-200 p-5 sm:p-6 bg-[#F8FAFB] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                <History className="w-4 h-4 text-[#06444E]" aria-hidden="true" />
                <span>ประวัติการส่งทดสอบ 13Plus API ({visibleLogs.length} รายการล่าสุด)</span>
              </div>
              {visibleLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      '13plus-api-transactions.csv',
                      ['เวลา', 'โหมด', 'Env', 'HCODE', 'SEQ', 'HTTP', 'Latency (ms)', 'ผู้ส่ง', 'สรุปผล'],
                      visibleLogs.map((l) => [
                        l.createdAtIso,
                        l.mode,
                        l.env.toUpperCase(),
                        l.hcode,
                        l.seq,
                        l.httpStatus,
                        l.latencyMs,
                        l.actorName,
                        l.summary,
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ส่งออกประวัติ API CSV</span>
                </button>
              )}
            </div>

            {visibleLogs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500 text-center">
                ยังไม่มีประวัติการทดสอบส่ง API (ระบบจะบันทึกให้อัตโนมัติเมื่อกดจำลองส่งหรือยิง Proxy จริง โดยไม่เก็บ Bearer Token)
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2 px-3">เวลา</th>
                      <th className="py-2 px-3">โหมด</th>
                      <th className="py-2 px-3">SEQ</th>
                      <th className="py-2 px-3">HTTP</th>
                      <th className="py-2 px-3">สรุปผล</th>
                      <th className="py-2 px-3">ผู้ทดสอบ</th>
                      <th className="py-2 px-3 text-right">ลบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleLogs.slice(0, 12).map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAtIso).toLocaleString('th-TH', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              log.mode === 'proxy'
                                ? 'bg-[#06444E]/10 text-[#06444E]'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.mode === 'proxy' ? 'Proxy จริง' : 'Dry-Run'} · {log.env.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {log.seq}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded ${
                              log.httpStatus >= 200 && log.httpStatus < 300
                                ? 'bg-emerald-50 text-emerald-800'
                                : log.httpStatus === 400
                                  ? 'bg-amber-50 text-amber-900'
                                  : 'bg-red-50 text-red-800'
                            }`}
                          >
                            {log.httpStatus}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-700 max-w-xs truncate">
                          {log.summary}
                        </td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                          {log.actorName}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (onDeleteApiLog) {
                                void onDeleteApiLog(log.id);
                              } else {
                                setFallbackLogs((prev) => prev.filter((x) => x.id !== log.id));
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            aria-label="ลบประวัติรายการนี้"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : devTab === 'batchsend' ? (
        <BatchSenderQueuePanel
          batchJsonText={batchJsonText ?? currentJsonText}
          onChangeBatchJsonText={onChangeBatchJsonText}
          envMode={envMode}
          baseUrl={baseUrl}
          endpointPath={customEndpointPath}
          hcode={hcode}
          bearerToken={bearerToken}
          sourceIdKey={encryptedSourceKey}
          isReadOnlyViewer={isReadOnlyViewer}
          onSaveClaimToTracker={onSaveClaimToTracker}
          onRecordApiLog={appendApiTransactionLog}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(['ทั้งหมด', 'HOSxP', 'JHCIS'] as const).map((sys) => (
                <button
                  key={sys}
                  type="button"
                  onClick={() => setHisFilter(sys)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    hisFilter === sys
                      ? 'bg-[#06444E] text-white border-[#06444E]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#06444E]/40'
                  }`}
                >
                  {sys}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              ตัวอย่าง SQL สำหรับดึงข้อมูลแปลง ค.ศ. และตัดจุด ICD-10 อัตโนมัติก่อน Export
            </span>
          </div>

          <div className="space-y-4">
            {filteredSqlTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="border border-slate-200 rounded-xl bg-white overflow-hidden"
              >
                <div className="p-4 sm:p-5 bg-[#F8FAFB] border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono font-semibold text-[#06444E]">
                      {tpl.hisSystem} SQL Template
                    </div>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                      {tpl.title}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">{tpl.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() =>
                        onAskChatbot(
                          `ช่วยปรับแต่งคำสั่ง SQL ของ ${tpl.hisSystem} นี้เพื่อดึงข้อมูลส่ง 13Plus API หรือเพิ่มฟิลด์ที่จำเป็นให้หน่อยครับ:\n\n\`\`\`sql\n${tpl.sql}\n\`\`\``
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E]/8 hover:bg-[#06444E]/15 text-[#06444E] cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ให้ AI ช่วยปรับ SQL</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(tpl.id, tpl.sql)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                    >
                      {copiedId === tpl.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          คัดลอก SQL
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="bg-slate-900 text-slate-100 p-4 overflow-x-auto">
                  <pre className="text-xs font-mono leading-relaxed text-[#D7ECEF]">
                    <code>{tpl.sql}</code>
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
