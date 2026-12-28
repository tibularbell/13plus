import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ClipboardEdit,
  Coins,
  Download,
  FileCheck2,
  FileDiff,
  FileSpreadsheet,
  FolderSync,
  MessageSquare,
  Printer,
  RotateCcw,
  Sparkles,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { JSON_VALIDATOR_PRESETS, PP_ACTIVITIES } from '../data/ppGuideData';
import {
  ApiTransactionLogRecord,
  ClaimAuditRecord,
  CustomBundleRuleRecord,
  HisCodeMappingRecord,
  HisMappingCodeType,
} from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';
import BatchAutoFixPanel from './BatchAutoFixPanel';
import BatchValidatorPanel, { autoFix13PlusObject } from './BatchValidatorPanel';
import GuidelineChangelogModal from './GuidelineChangelogModal';
import Legacy43ConverterPanel from './Legacy43ConverterPanel';
import OpportunityScannerPanel, { scanBatchOpportunities } from './OpportunityScannerPanel';
import QuickClaimFormPanel from './QuickClaimFormPanel';

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'pass';
  path: string;
  title: string;
  detail: string;
}

interface JsonValidatorSectionProps {
  jsonText: string;
  onChangeJsonText: (next: string) => void;
  onAskChatbot: (prompt: string) => void;
  onSaveClaimToTracker?: (
    payloadJson: string,
    summary: string,
    errorCount: number,
    warningCount: number
  ) => void;
  historicalClaims?: ClaimAuditRecord[];
  hisMappings?: HisCodeMappingRecord[];
  hcode?: string;
  onSaveHisMapping?: (entry: {
    id?: string;
    hisCode: string;
    codeType: HisMappingCodeType;
    hisName: string;
    standardCode: string;
  }) => Promise<void> | void;
  onDeleteHisMapping?: (id: string) => Promise<void> | void;
  batchJsonText: string;
  onChangeBatchJsonText: (next: string) => void;
  customBundleRules: CustomBundleRuleRecord[];
  onChangeCustomBundleRules: (next: CustomBundleRuleRecord[]) => void;
  requestedMode?: 'single' | 'quickform' | 'legacy43' | 'batch' | 'opportunity' | null;
  onConsumeRequestedMode?: () => void;
  apiLogs?: ApiTransactionLogRecord[];
  onRecordApiLog?: (
    entry: Omit<ApiTransactionLogRecord, 'id' | 'actorUid' | 'actorName' | 'createdAtIso'>
  ) => Promise<void> | void;
  isReadOnlyViewer?: boolean;
}

export function verifyThaiCidMod11(cid: string): boolean {
  if (!/^\d{13}$/.test(cid)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(cid[i]) * (13 - i);
  }
  const checkDigit = (11 - (sum % 11)) % 10;
  return checkDigit === Number(cid[12]);
}

function computeAgeMonthsBetween(birthIso: string, servIso: string): number | null {
  const bMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthIso.trim());
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(servIso.trim());
  if (!bMatch || !sMatch) return null;
  const bYear = Number(bMatch[1]);
  const bMonth = Number(bMatch[2]);
  const bDay = Number(bMatch[3]);
  const sYear = Number(sMatch[1]);
  const sMonth = Number(sMatch[2]);
  const sDay = Number(sMatch[3]);
  return (sYear - bYear) * 12 + (sMonth - bMonth) - (sDay < bDay ? 1 : 0);
}

function formatAgeMonthsTh(months: number): string {
  if (months < 12) return `${months} เดือน`;
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? `${yrs} ปี ${rem} เดือน` : `${yrs} ปี`;
}

function isBuddhistYearDate(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
  if (!match) return false;
  const year = Number(match[1]);
  return year >= 2400;
}

function isValidIsoCeDate(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return year >= 1900 && year < 2400 && month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function daysBetweenIsoCe(startIso: string, endIso: string): number | null {
  if (!isValidIsoCeDate(startIso) || !isValidIsoCeDate(endIso)) return null;
  const s = new Date(`${startIso.trim()}T00:00:00Z`).getTime();
  const e = new Date(`${endIso.trim()}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return null;
  return Math.round((e - s) / (1000 * 60 * 60 * 24));
}

export function validate13PlusPayload(raw: string): {
  parsedOk: boolean;
  parseError?: string;
  issues: ValidationIssue[];
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      parsedOk: false,
      parseError: 'กรุณาวางโครงสร้าง JSON 13Plus เพื่อเริ่มต้นตรวจสอบ',
      issues: [],
    };
  }

  let data: Record<string, unknown>;
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        parsedOk: false,
        parseError: 'โครงสร้างชั้นนอกสุดต้องเป็น JSON Object ({ ... })',
        issues: [],
      };
    }
    data = parsed as Record<string, unknown>;
  } catch (err) {
    return {
      parsedOk: false,
      parseError:
        err instanceof Error
          ? `รูปแบบ JSON ไม่ถูกต้อง: ${err.message}`
          : 'รูปแบบ JSON ไม่ถูกต้อง',
      issues: [],
    };
  }

  const issues: ValidationIssue[] = [];

  // 1. Check required root sections
  const requiredRoots = ['personal', 'opd', 'diagnosis', 'charge_item'];
  for (const key of requiredRoots) {
    if (!(key in data) || data[key] === null || data[key] === undefined) {
      issues.push({
        id: `missing-root-${key}`,
        severity: 'error',
        path: key,
        title: `ขาดชุดข้อมูลหลัก "${key}"`,
        detail: `ระบบ 13Plus API บังคับต้องมีแฟ้ม ${key} ในทุกคำขอส่งเบิก`,
      });
    }
  }

  // 2. Check personal
  const personal = data.personal as Record<string, unknown> | undefined;
  let patientSex = '';
  let validBirthIso = '';
  if (personal && typeof personal === 'object') {
    const cid = String(personal.CID ?? '').trim();
    if (!/^\d{13}$/.test(cid)) {
      issues.push({
        id: 'personal-cid',
        severity: 'error',
        path: 'personal.CID',
        title: 'เลขบัตรประชาชน (CID) ไม่ถูกต้อง',
        detail: 'ต้องเป็นตัวเลข 13 หลักติดกัน ห้ามมีขีดคั่น (-) หรือเว้นวรรค',
      });
    } else if (!verifyThaiCidMod11(cid)) {
      issues.push({
        id: 'personal-cid-mod11',
        severity: 'error',
        path: 'personal.CID',
        title: 'เลขบัตรประชาชน (CID) ไม่ผ่านสูตรตรวจสอบ Mod-11',
        detail: `หลักตรวจสอบท้ายของ "${cid}" ไม่สอดคล้องกับเลข 12 หลักแรก ระบบ สปสช. จะตีกลับด้วย Error E-102`,
      });
    } else {
      issues.push({
        id: 'personal-cid-ok',
        severity: 'pass',
        path: 'personal.CID',
        title: 'เลขบัตรประชาชน 13 หลักผ่านสูตร Mod-11 ถูกต้อง',
        detail: `CID: ${cid}`,
      });
    }

    if (isBuddhistYearDate(personal.BIRTH)) {
      issues.push({
        id: 'personal-birth-be',
        severity: 'error',
        path: 'personal.BIRTH',
        title: 'วันเกิดเป็นปี พ.ศ.',
        detail: `พบค่า "${String(personal.BIRTH)}" ระบบ 13Plus บังคับใช้วันที่ปี ค.ศ. (YYYY-MM-DD) เท่านั้น`,
      });
    } else if (!isValidIsoCeDate(personal.BIRTH)) {
      issues.push({
        id: 'personal-birth-fmt',
        severity: 'error',
        path: 'personal.BIRTH',
        title: 'รูปแบบวันเกิดไม่ถูกต้อง',
        detail: 'ต้องระบุเป็น YYYY-MM-DD ปี ค.ศ. เช่น 1997-04-12',
      });
    } else {
      validBirthIso = String(personal.BIRTH).trim();
    }

    patientSex = String(personal.SEX ?? '').trim();
    if (patientSex !== '1' && patientSex !== '2') {
      issues.push({
        id: 'personal-sex',
        severity: 'warning',
        path: 'personal.SEX',
        title: 'ควรระบุรหัสเพศเป็น 1 หรือ 2',
        detail: '1 = ชาย, 2 = หญิง (จำเป็นสำหรับการตรวจสอบสิทธิคัดกรองตามเพศ)',
      });
    }
  }

  // 3. Check opd
  const opd = data.opd as Record<string, unknown> | undefined;
  const opdSeq = opd && typeof opd === 'object' ? String(opd.SEQ ?? '').trim() : '';
  let validDateServIso = '';
  if (opd && typeof opd === 'object') {
    if (!opdSeq) {
      issues.push({
        id: 'opd-seq',
        severity: 'error',
        path: 'opd.SEQ',
        title: 'ไม่พบเลขลำดับรับบริการ (SEQ)',
        detail: 'opd.SEQ ต้องมีค่าเพื่อเชื่อมโยงข้อมูลทุกแฟ้มใน Visit เดียวกัน',
      });
    }

    if (isBuddhistYearDate(opd.DATE_SERV)) {
      issues.push({
        id: 'opd-date-be',
        severity: 'error',
        path: 'opd.DATE_SERV',
        title: 'วันที่รับบริการเป็นปี พ.ศ.',
        detail: `พบค่า "${String(opd.DATE_SERV)}" กรุณาแปลงเป็นปี ค.ศ. เช่น 2026-11-23`,
      });
    } else if (!isValidIsoCeDate(opd.DATE_SERV)) {
      issues.push({
        id: 'opd-date-fmt',
        severity: 'error',
        path: 'opd.DATE_SERV',
        title: 'รูปแบบวันที่รับบริการไม่ถูกต้อง',
        detail: 'ต้องระบุ opd.DATE_SERV เป็น YYYY-MM-DD (ค.ศ.)',
      });
    } else {
      validDateServIso = String(opd.DATE_SERV).trim();
    }

    if (!opd.AUTHEN_CODE) {
      issues.push({
        id: 'opd-authen',
        severity: 'warning',
        path: 'opd.AUTHEN_CODE',
        title: 'ยังไม่ได้ระบุ AUTHEN_CODE',
        detail: 'กิจกรรม PP Fee Schedule ส่วนใหญ่ต้องแนบเลข Authen Code จากระบบปิดสิทธิ สปสช.',
      });
    }
  }

  const ageMonthsAtVisit =
    validBirthIso && validDateServIso ? computeAgeMonthsBetween(validBirthIso, validDateServIso) : null;
  if (ageMonthsAtVisit !== null && ageMonthsAtVisit < 0) {
    issues.push({
      id: 'cross-birth-future',
      severity: 'error',
      path: 'personal.BIRTH vs opd.DATE_SERV',
      title: 'วันเกิดมากกว่าวันที่รับบริการ',
      detail: `วันเกิด (${validBirthIso}) อยู่หลังวันที่รับบริการ (${validDateServIso}) กรุณาตรวจสอบวันที่ใน HIS`,
    });
  }

  // 4. Check diagnosis
  const diagList = Array.isArray(data.diagnosis) ? (data.diagnosis as Array<Record<string, unknown>>) : [];
  let hasPregnancyCode = false;
  let hasPrimaryDiag = false;
  if (Array.isArray(data.diagnosis)) {
    if (diagList.length === 0) {
      issues.push({
        id: 'diag-empty',
        severity: 'error',
        path: 'diagnosis',
        title: 'ไม่มีรายการวินิจฉัยโรค',
        detail: 'ต้องระบุ diagnosis อย่างน้อย 1 รายการ (DIAGTYPE = "1")',
      });
    }

    diagList.forEach((d, idx) => {
      const code = String(d.DIAGCODE ?? '').trim();
      const diagType = String(d.DIAGTYPE ?? '').trim();
      const seq = String(d.SEQ ?? '').trim();

      if (diagType === '1') hasPrimaryDiag = true;
      if (/^Z3[45]/i.test(code)) hasPregnancyCode = true;

      if (!code) {
        issues.push({
          id: `diag-code-${idx}`,
          severity: 'error',
          path: `diagnosis[${idx}].DIAGCODE`,
          title: 'ไม่มีรหัส ICD-10',
          detail: 'กรุณาระบุรหัส ICD-10 มาตรฐาน',
        });
      } else if (code.includes('.')) {
        issues.push({
          id: `diag-dot-${idx}`,
          severity: 'error',
          path: `diagnosis[${idx}].DIAGCODE`,
          title: `รหัส ICD-10 "${code}" มีจุดทศนิยม`,
          detail: `13Plus ห้ามใส่จุดในรหัสโรค กรุณาเปลี่ยนเป็น "${code.replace(/\./g, '')}"`,
        });
      }

      if (opdSeq && seq && seq !== opdSeq) {
        issues.push({
          id: `diag-seq-${idx}`,
          severity: 'error',
          path: `diagnosis[${idx}].SEQ`,
          title: 'เลข SEQ ไม่ตรงกับแฟ้ม opd',
          detail: `diagnosis[${idx}].SEQ ("${seq}") ไม่ตรงกับ opd.SEQ ("${opdSeq}")`,
        });
      }
    });

    if (diagList.length > 0 && !hasPrimaryDiag) {
      issues.push({
        id: 'diag-pdx',
        severity: 'error',
        path: 'diagnosis',
        title: 'ไม่พบการวินิจฉัยโรคหลัก (DIAGTYPE = "1")',
        detail: 'ต้องมีรหัสโรคหลัก (Pdx) อย่างน้อย 1 รายการ',
      });
    }
  }

  // 5. Cross-check pregnancy -> prenatal required + spouse link check
  const prenatal = data.prenatal as Record<string, unknown> | undefined;
  const isSpouseAncLinked = Boolean(
    prenatal &&
      typeof prenatal === 'object' &&
      String(prenatal.HUSBAND_CID ?? '').trim() &&
      String(prenatal.PREGNANT_WOMEN_CID ?? '').trim()
  );

  if (hasPregnancyCode && patientSex === '1' && !isSpouseAncLinked) {
    issues.push({
      id: 'cross-preg-male',
      severity: 'error',
      path: 'personal.SEX + diagnosis',
      title: 'พบ DIAGCODE ตั้งครรภ์ (Z34x/Z35x) ในเพศชายโดยไม่เชื่อมโยงคู่สมรส',
      detail: 'หากเป็นคู่สมรสหญิงตั้งครรภ์ ต้องระบุ prenatal.PREGNANT_WOMEN_CID และ HUSBAND_CID คู่กัน',
    });
  }

  if (hasPregnancyCode && (!prenatal || typeof prenatal !== 'object')) {
    issues.push({
      id: 'missing-prenatal',
      severity: 'error',
      path: 'prenatal',
      title: 'มีรหัสฝากครรภ์ (Z34x/Z35x) แต่ไม่มีแฟ้ม prenatal',
      detail: 'เมื่อพบรหัสตั้งครรภ์ ระบบบังคับให้แนบออบเจ็กต์ prenatal พร้อม GRAVIDA, GA_WEEK, LMP และ EDC',
    });
  } else if (prenatal && typeof prenatal === 'object') {
    if (!prenatal.GRAVIDA || !prenatal.GA_WEEK) {
      issues.push({
        id: 'prenatal-fields',
        severity: 'error',
        path: 'prenatal',
        title: 'ข้อมูลในแฟ้ม prenatal ไม่ครบถ้วน',
        detail: 'ต้องระบุ GRAVIDA (ครรภ์ที่) และ GA_WEEK (อายุครรภ์สัปดาห์)',
      });
    } else {
      const gravidaNum = Number(prenatal.GRAVIDA);
      const gaWeekNum = Number(prenatal.GA_WEEK);
      if (Number.isNaN(gravidaNum) || gravidaNum < 1 || gravidaNum > 20) {
        issues.push({
          id: 'prenatal-gravida-range',
          severity: 'error',
          path: 'prenatal.GRAVIDA',
          title: 'ลำดับครรภ์ (GRAVIDA) ไม่ถูกต้อง',
          detail: 'GRAVIDA ต้องเป็นตัวเลขตั้งแต่ 1 ขึ้นไป',
        });
      }
      if (Number.isNaN(gaWeekNum) || gaWeekNum < 1 || gaWeekNum > 44) {
        issues.push({
          id: 'prenatal-ga-range',
          severity: 'error',
          path: 'prenatal.GA_WEEK',
          title: 'อายุครรภ์ (GA_WEEK) อยู่นอกช่วง 1–44 สัปดาห์',
          detail: `พบค่า GA_WEEK="${String(prenatal.GA_WEEK)}" กรุณาตรวจสอบข้อมูลอายุครรภ์ใน HIS`,
        });
      } else if (prenatal.LMP && validDateServIso && isValidIsoCeDate(prenatal.LMP)) {
        const daysFromLmp = daysBetweenIsoCe(String(prenatal.LMP), validDateServIso);
        if (daysFromLmp !== null) {
          if (daysFromLmp < 0) {
            issues.push({
              id: 'prenatal-lmp-future',
              severity: 'error',
              path: 'prenatal.LMP',
              title: 'วันที่ LMP อยู่หลังวันที่รับบริการ',
              detail: `LMP (${String(prenatal.LMP)}) ต้องเกิดก่อน DATE_SERV (${validDateServIso})`,
            });
          } else {
            const expectedGa = Math.round(daysFromLmp / 7);
            if (Math.abs(expectedGa - gaWeekNum) > 4) {
              issues.push({
                id: 'prenatal-ga-lmp-mismatch',
                severity: 'warning',
                path: 'prenatal.GA_WEEK vs LMP',
                title: 'อายุครรภ์ (GA_WEEK) ไม่สอดคล้องกับวันที่ LMP',
                detail: `จาก LMP ถึงวันรับบริการคำนวณได้ ~${expectedGa} สัปดาห์ แต่กรอก GA_WEEK=${gaWeekNum} สัปดาห์`,
              });
            }
          }
        }
      }
    }

    if (prenatal.LMP && isBuddhistYearDate(prenatal.LMP)) {
      issues.push({
        id: 'prenatal-lmp-be',
        severity: 'error',
        path: 'prenatal.LMP',
        title: 'วันที่ LMP เป็นปี พ.ศ.',
        detail: 'ต้องใช้รูปแบบ ค.ศ. YYYY-MM-DD',
      });
    }
    if (prenatal.EDC && isBuddhistYearDate(prenatal.EDC)) {
      issues.push({
        id: 'prenatal-edc-be',
        severity: 'error',
        path: 'prenatal.EDC',
        title: 'วันที่ EDC (กำหนดคลอด) เป็นปี พ.ศ.',
        detail: 'ต้องใช้รูปแบบ ค.ศ. YYYY-MM-DD',
      });
    } else if (prenatal.LMP && prenatal.EDC) {
      const edcDiff = daysBetweenIsoCe(String(prenatal.LMP), String(prenatal.EDC));
      if (edcDiff !== null) {
        if (edcDiff <= 0) {
          issues.push({
            id: 'prenatal-edc-order',
            severity: 'error',
            path: 'prenatal.EDC',
            title: 'วันกำหนดคลอด (EDC) อยู่ก่อนวัน LMP',
            detail: 'EDC ต้องอยู่หลัง LMP ประมาณ 280 วัน (40 สัปดาห์)',
          });
        } else if (edcDiff < 240 || edcDiff > 310) {
          issues.push({
            id: 'prenatal-edc-span',
            severity: 'warning',
            path: 'prenatal.EDC vs LMP',
            title: 'ระยะห่าง LMP ถึง EDC ผิดปกติ',
            detail: `ห่างกัน ${edcDiff} วัน (มาตรฐานควรอยู่ราว 280 วัน) กรุณาตรวจสอบวันกำหนดคลอด`,
          });
        }
      }
    }

    const wifeCid = String(prenatal.PREGNANT_WOMEN_CID ?? '').trim();
    if (/^\d{13}$/.test(wifeCid) && !verifyThaiCidMod11(wifeCid)) {
      issues.push({
        id: 'prenatal-wife-cid-mod11',
        severity: 'error',
        path: 'prenatal.PREGNANT_WOMEN_CID',
        title: 'เลขบัตรหญิงตั้งครรภ์ไม่ผ่านสูตร Mod-11',
        detail: `PREGNANT_WOMEN_CID "${wifeCid}" ไม่ผ่าน Check Digit 13 หลัก`,
      });
    }
  }

  // 6. Check charge_item
  const charges = Array.isArray(data.charge_item) ? (data.charge_item as Array<Record<string, unknown>>) : [];
  if (Array.isArray(data.charge_item)) {
    if (charges.length === 0) {
      issues.push({
        id: 'charge-empty',
        severity: 'error',
        path: 'charge_item',
        title: 'ไม่มีรายการค่าบริการขอเบิก (charge_item)',
        detail: 'ต้องมีอย่างน้อย 1 รายการเพื่อขอเบิกชดเชยกิจกรรม PP',
      });
    }
    charges.forEach((c, idx) => {
      const itemCode = String(c.ITEM_CODE ?? '').trim();
      const codesys = String(c.CODESYS ?? '').trim();
      const billgrcs = String(c.BILLGRCS ?? '').trim();
      const seq = String(c.SEQ ?? '').trim();

      if (!itemCode) {
        issues.push({
          id: `charge-item-${idx}`,
          severity: 'error',
          path: `charge_item[${idx}].ITEM_CODE`,
          title: 'ไม่มีรหัสกิจกรรม (ITEM_CODE)',
          detail: 'กรุณาระบุรหัสบริการ สปสช. เช่น 30015 หรือรหัส TMLT/TMT',
        });
      }
      if (!codesys) {
        issues.push({
          id: `charge-codesys-${idx}`,
          severity: 'error',
          path: `charge_item[${idx}].CODESYS`,
          title: 'ไม่ได้ระบุระบบรหัส (CODESYS)',
          detail: 'ต้องระบุ NHSO_PP, TMLT, TMT หรือ ICD9CM',
        });
      }
      if (!billgrcs) {
        issues.push({
          id: `charge-billgrcs-${idx}`,
          severity: 'error',
          path: `charge_item[${idx}].BILLGRCS`,
          title: 'ไม่ได้ระบุหมวดค่ารักษา (BILLGRCS)',
          detail: 'เช่น 12 (บริการส่งเสริมสุขภาพ), 07 (Lab), 08 (รังสี/ตรวจพิเศษ)',
        });
      }
      if (!c.CSMBS_CODE) {
        issues.push({
          id: `charge-csmbs-${idx}`,
          severity: 'warning',
          path: `charge_item[${idx}].CSMBS_CODE`,
          title: 'ยังไม่ได้ระบุรหัสอ้างอิงกรมบัญชีกลาง (CSMBS_CODE)',
          detail: 'แนะนำให้ระบุรหัส CSMBS คู่กันเพื่อรองรับการเบิกจ่ายข้ามสิทธิ',
        });
      }
      if (opdSeq && seq && seq !== opdSeq) {
        issues.push({
          id: `charge-seq-${idx}`,
          severity: 'error',
          path: `charge_item[${idx}].SEQ`,
          title: 'เลข SEQ ใน charge_item ไม่ตรงกับ opd',
          detail: `charge_item[${idx}].SEQ ("${seq}") ไม่ตรงกับ opd.SEQ ("${opdSeq}")`,
        });
      }

      // Cross-field validation: Sex, Age, and required Lab/Drug datasets vs PP_ACTIVITIES
      const matchedActivities = PP_ACTIVITIES.filter((a) => a.nhsoCode === itemCode);
      if (matchedActivities.length > 0) {
        const allowThalSpouseMale = itemCode === '30012' && patientSex === '1' && isSpouseAncLinked;

        if ((patientSex === '1' || patientSex === '2') && !allowThalSpouseMale) {
          const sexOk = matchedActivities.some(
            (a) => a.allowedSex === 'all' || a.allowedSex === patientSex
          );
          if (!sexOk) {
            issues.push({
              id: `cross-sex-${idx}`,
              severity: 'error',
              path: `charge_item[${idx}].ITEM_CODE`,
              title: `เพศผู้รับบริการไม่ตรงเกณฑ์รหัส ${itemCode} (C-509)`,
              detail: `รหัส ${itemCode} (${matchedActivities[0].name}) กำหนดสิทธิเฉพาะเพศ ${matchedActivities[0].allowedSex === '2' ? 'หญิง (SEX=2)' : 'ชาย (SEX=1)'} แต่ข้อมูลระบุ SEX="${patientSex}"`,
            });
          }
        }

        if (ageMonthsAtVisit !== null && ageMonthsAtVisit >= 0 && !allowThalSpouseMale) {
          const ageOk = matchedActivities.some(
            (a) => ageMonthsAtVisit >= a.minAgeMonths && ageMonthsAtVisit <= a.maxAgeMonths
          );
          if (!ageOk) {
            const firstAct = matchedActivities[0];
            issues.push({
              id: `cross-age-${idx}`,
              severity: 'error',
              path: `charge_item[${idx}].ITEM_CODE`,
              title: `อายุไม่ตรงเกณฑ์สิทธิรหัส ${itemCode} (C-509)`,
              detail: `อายุ ณ วันรับบริการคือ ${formatAgeMonthsTh(ageMonthsAtVisit)} แต่กิจกรรม ${firstAct.name} กำหนดเกณฑ์ ${firstAct.eligibility}`,
            });
          }
        }

        const allRequireLab = matchedActivities.every((a) => a.requiredDatasets.includes('lab'));
        if (allRequireLab && (!Array.isArray(data.lab) || data.lab.length === 0)) {
          issues.push({
            id: `cross-missing-lab-${idx}`,
            severity: 'warning',
            path: `lab (อ้างอิง ${itemCode})`,
            title: `กิจกรรม ${itemCode} ต้องแนบผลตรวจในแฟ้ม lab[]`,
            detail: `รหัส ${itemCode} (${matchedActivities[0].name}) ควรส่ง TMLT_CODE (${matchedActivities[0].tmlt.join(', ') || 'ตามรายการ'}) พร้อมผล RESULT เพื่อลดเสี่ยง Reject C-402`,
          });
        }

        const allRequireDrug = matchedActivities.every((a) => a.requiredDatasets.includes('drug'));
        if (allRequireDrug && (!Array.isArray(data.drug) || data.drug.length === 0)) {
          issues.push({
            id: `cross-missing-drug-${idx}`,
            severity: 'warning',
            path: `drug (อ้างอิง ${itemCode})`,
            title: `กิจกรรม ${itemCode} ควรแนบข้อมูลยาในแฟ้ม drug[]`,
            detail: `รหัส ${itemCode} (${matchedActivities[0].name}) มีรายการยา/เวชภัณฑ์ในมาตรฐาน (${matchedActivities[0].tmt.join(', ') || 'TMT'})`,
          });
        }

        const allRequireVaccine = matchedActivities.every((a) =>
          a.requiredDatasets.includes('vaccine')
        );
        if (allRequireVaccine && (!Array.isArray(data.vaccine) || data.vaccine.length === 0)) {
          issues.push({
            id: `cross-missing-vaccine-${idx}`,
            severity: 'error',
            path: `vaccine (อ้างอิง ${itemCode})`,
            title: `กิจกรรมวัคซีน ${itemCode} ต้องแนบแฟ้ม vaccine[] (C-601)`,
            detail: 'ต้องระบุ VACCINE_CODE, LOT_NO และ EXPIRE_DATE ของวัคซีนที่ฉีดจริง',
          });
        }

        if (itemCode === '30013' && prenatal && typeof prenatal === 'object') {
          const ga = Number(prenatal.GA_WEEK);
          if (!Number.isNaN(ga) && ga > 0 && (ga < 16 || ga > 24)) {
            issues.push({
              id: `anc-us-ga-${idx}`,
              severity: 'warning',
              path: 'prenatal.GA_WEEK + 30013',
              title: 'อายุครรภ์อยู่นอกช่วงแนะนำสำหรับอัลตราซาวด์ 30013',
              detail: `ตรวจ GA_WEEK=${ga} สัปดาห์ (เกณฑ์แนะนำสำหรับอัลตราซาวด์ ANC ครั้งแรกคือ 16–24 สัปดาห์)`,
            });
          }
        }
      }
    });
  }

  // 7. Check lab
  if (Array.isArray(data.lab)) {
    (data.lab as Array<Record<string, unknown>>).forEach((l, idx) => {
      const tmlt = String(l.TMLT_CODE ?? '').trim();
      if (!/^\d{6}$/.test(tmlt)) {
        issues.push({
          id: `lab-tmlt-${idx}`,
          severity: 'warning',
          path: `lab[${idx}].TMLT_CODE`,
          title: `รหัส TMLT "${tmlt || 'ว่าง'}" ไม่ใช่ 6 หลัก`,
          detail: 'รหัสแล็บมาตรฐาน TMLT โดยทั่วไปเป็นตัวเลข 6 หลักตามประกาศ สปสช.',
        });
      }
      if (!String(l.RESULT ?? '').trim()) {
        issues.push({
          id: `lab-result-${idx}`,
          severity: 'error',
          path: `lab[${idx}].RESULT`,
          title: 'ไม่พบผลตรวจทางห้องปฏิบัติการ (RESULT)',
          detail: 'กิจกรรมคัดกรองต้องแนบผลตรวจ เช่น Negative หรือ Positive',
        });
      }
    });
  }

  // 8. Check drug
  if (Array.isArray(data.drug)) {
    (data.drug as Array<Record<string, unknown>>).forEach((dr, idx) => {
      if (!String(dr.TMT_CODE ?? '').trim()) {
        issues.push({
          id: `drug-tmt-${idx}`,
          severity: 'error',
          path: `drug[${idx}].TMT_CODE`,
          title: 'ไม่มีรหัสยา TMT',
          detail: 'ต้องระบุรหัส TMT (GPU/TPU) แทนรหัสยา 24 หลักเดิม',
        });
      }
      if (!String(dr.UNIT ?? '').trim()) {
        issues.push({
          id: `drug-unit-${idx}`,
          severity: 'warning',
          path: `drug[${idx}].UNIT`,
          title: 'ควรระบุหน่วยนับยา (UNIT)',
          detail: 'เช่น TAB, BOTTLE, CYCLE, DOSE, SET',
        });
      }
    });
  }

  // 9. Check child & PP vaccine[] clinical rules
  if (Array.isArray(data.vaccine)) {
    (data.vaccine as Array<Record<string, unknown>>).forEach((v, idx) => {
      const vCode = String(v.VACCINE_CODE ?? '').trim();
      const lotNo = String(v.LOT_NO ?? '').trim();
      const expDate = String(v.EXPIRE_DATE ?? '').trim();
      const tmtCode = String(v.TMT_CODE ?? '').trim();
      const seq = String(v.SEQ ?? '').trim();

      if (!vCode) {
        issues.push({
          id: `vaccine-code-${idx}`,
          severity: 'error',
          path: `vaccine[${idx}].VACCINE_CODE`,
          title: 'ไม่พบรหัสวัคซีนมาตรฐาน (VACCINE_CODE)',
          detail: 'กรุณาระบุรหัสวัคซีน 3 หลักตามรหัส EPI เช่น 010 (BCG), 041 (DTP-HB-Hib), 061 (MMR), 815 (ไข้หวัดใหญ่)',
        });
      }
      if (!lotNo) {
        issues.push({
          id: `vaccine-lot-${idx}`,
          severity: 'error',
          path: `vaccine[${idx}].LOT_NO`,
          title: 'ขาดเลข Lot วัคซีน (LOT_NO) เสี่ยง Reject C-601',
          detail: 'ต้องระบุ LOT_NO จากขวดวัคซีนทุกครั้งที่ส่งเบิก',
        });
      }
      if (!expDate) {
        issues.push({
          id: `vaccine-exp-empty-${idx}`,
          severity: 'error',
          path: `vaccine[${idx}].EXPIRE_DATE`,
          title: 'ขาดวันหมดอายุวัคซีน (EXPIRE_DATE) เสี่ยง Reject C-601',
          detail: 'ต้องระบุ EXPIRE_DATE รูปแบบปี ค.ศ. YYYY-MM-DD',
        });
      } else if (isBuddhistYearDate(expDate)) {
        issues.push({
          id: `vaccine-exp-be-${idx}`,
          severity: 'error',
          path: `vaccine[${idx}].EXPIRE_DATE`,
          title: 'วันหมดอายุวัคซีนเป็นปี พ.ศ.',
          detail: `พบค่า "${expDate}" ต้องแปลงเป็นปี ค.ศ. YYYY-MM-DD`,
        });
      } else if (!isValidIsoCeDate(expDate)) {
        issues.push({
          id: `vaccine-exp-fmt-${idx}`,
          severity: 'error',
          path: `vaccine[${idx}].EXPIRE_DATE`,
          title: 'รูปแบบวันหมดอายุวัคซีนไม่ถูกต้อง',
          detail: 'ต้องใช้รูปแบบ YYYY-MM-DD (ค.ศ.)',
        });
      } else if (validDateServIso) {
        const expDiff = daysBetweenIsoCe(validDateServIso, expDate);
        if (expDiff !== null && expDiff < 0) {
          issues.push({
            id: `vaccine-expired-${idx}`,
            severity: 'error',
            path: `vaccine[${idx}].EXPIRE_DATE`,
            title: 'วัคซีนหมดอายุก่อนวันที่ให้บริการ',
            detail: `EXPIRE_DATE (${expDate}) น้อยกว่า DATE_SERV (${validDateServIso}) กรุณาตรวจสอบ Lot วัคซีน`,
          });
        }
      }

      if (tmtCode && !/^\d{6}$/.test(tmtCode)) {
        issues.push({
          id: `vaccine-tmt-${idx}`,
          severity: 'warning',
          path: `vaccine[${idx}].TMT_CODE`,
          title: `รหัส TMT วัคซีน "${tmtCode}" ไม่ใช่ 6 หลัก`,
          detail: 'แนะนำระบุ TMT_CODE 6 หลักคู่กับ VACCINE_CODE',
        });
      }

      if (opdSeq && seq && seq !== opdSeq) {
        issues.push({
          id: `vaccine-seq-${idx}`,
          severity: 'error',
          path: `vaccine[${idx}].SEQ`,
          title: 'เลข SEQ ในแฟ้ม vaccine ไม่ตรงกับ opd',
          detail: `vaccine[${idx}].SEQ ("${seq}") ไม่ตรงกับ opd.SEQ ("${opdSeq}")`,
        });
      }

      if (ageMonthsAtVisit !== null && ageMonthsAtVisit >= 0) {
        if ((vCode === '061' || vCode === '071') && ageMonthsAtVisit < 8) {
          issues.push({
            id: `vaccine-mmr-age-${idx}`,
            severity: 'error',
            path: `vaccine[${idx}].VACCINE_CODE`,
            title: 'อายุเด็กต่ำกว่าเกณฑ์วัคซีน MMR (เข็มแรก 9 เดือน)',
            detail: `อายุ ณ วันรับบริการคือ ${formatAgeMonthsTh(ageMonthsAtVisit)} แต่รหัส ${vCode} (MMR) ให้เริ่มฉีดเมื่ออายุ 9 เดือนขึ้นไป`,
          });
        } else if (vCode === '815' && ageMonthsAtVisit < 6) {
          issues.push({
            id: `vaccine-flu-age-${idx}`,
            severity: 'error',
            path: `vaccine[${idx}].VACCINE_CODE`,
            title: 'อายุเด็กต่ำกว่าเกณฑ์วัคซีนไข้หวัดใหญ่ (6 เดือนขึ้นไป)',
            detail: `อายุ ณ วันรับบริการคือ ${formatAgeMonthsTh(ageMonthsAtVisit)} (C-509 วัคซีน 815 เริ่มที่ 6 เดือน)`,
          });
        } else if (vCode === '010' && ageMonthsAtVisit > 12) {
          issues.push({
            id: `vaccine-bcg-age-${idx}`,
            severity: 'warning',
            path: `vaccine[${idx}].VACCINE_CODE`,
            title: 'ตรวจพบฉีดวัคซีน BCG (010) ในเด็กอายุเกิน 1 ปี',
            detail: `อายุ ณ วันรับบริการคือ ${formatAgeMonthsTh(ageMonthsAtVisit)} กรุณาตรวจสอบว่าเป็นการฉีดเก็บตกหรือลงรหัสวัคซีนคลาดเคลื่อน`,
          });
        }
      }
    });
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  if (errorCount === 0) {
    issues.unshift({
      id: 'overall-pass',
      severity: 'pass',
      path: 'create-std-data',
      title: 'โครงสร้าง JSON ผ่านเกณฑ์เบื้องต้น 13Plus',
      detail: 'พร้อมทดสอบส่งไปยัง Endpoint POST /stddataset/api/v2/create-std-data',
    });
  }

  return { parsedOk: true, issues };
}

export default function JsonValidatorSection({
  jsonText,
  onChangeJsonText,
  onAskChatbot,
  onSaveClaimToTracker,
  historicalClaims = [],
  hisMappings,
  hcode = '11001',
  onSaveHisMapping,
  onDeleteHisMapping,
  batchJsonText,
  onChangeBatchJsonText,
  customBundleRules,
  onChangeCustomBundleRules,
  requestedMode,
  onConsumeRequestedMode,
  apiLogs,
  onRecordApiLog,
  isReadOnlyViewer,
}: JsonValidatorSectionProps) {
  const [validatorMode, setValidatorMode] = useState<
    'single' | 'quickform' | 'legacy43' | 'batch' | 'autofix' | 'opportunity'
  >('single');
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  if (requestedMode && requestedMode !== validatorMode) {
    setValidatorMode(requestedMode);
    onConsumeRequestedMode?.();
  } else if (requestedMode) {
    onConsumeRequestedMode?.();
  }

  const result = useMemo(() => validate13PlusPayload(jsonText), [jsonText]);
  const oppScan = useMemo(
    () => scanBatchOpportunities(batchJsonText, customBundleRules),
    [batchJsonText, customBundleRules]
  );

  const errorCount = result.issues.filter((i) => i.severity === 'error').length;
  const warningCount = result.issues.filter((i) => i.severity === 'warning').length;

  function handleSaveCurrentToTracker() {
    if (!onSaveClaimToTracker || !jsonText.trim()) return;
    const errTitles = result.issues
      .filter((i) => i.severity === 'error')
      .slice(0, 3)
      .map((i) => i.title);
    const summaryText = !result.parsedOk
      ? `Syntax Error: ${result.parseError || 'JSON ไม่ถูกต้อง'}`
      : errTitles.length > 0
        ? `พบ ${errorCount} Error: ${errTitles.join(' · ')}`
        : warningCount > 0
          ? `ผ่านเกณฑ์ (มีคำเตือน ${warningCount} ข้อ)`
          : 'ตรวจ JSON ผ่านเกณฑ์พร้อมส่ง 13Plus';
    onSaveClaimToTracker(jsonText, summaryText, errorCount, warningCount);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  }

  function handleAutoFix() {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const fixed = autoFix13PlusObject(parsed);
      onChangeJsonText(JSON.stringify(fixed, null, 2));
    } catch {
      // Ignore if invalid JSON syntax
    }
  }

  function handleFormatPretty() {
    try {
      const parsed = JSON.parse(jsonText);
      onChangeJsonText(JSON.stringify(parsed, null, 2));
    } catch {
      // Ignore if invalid JSON syntax
    }
  }

  function handleExportValidationCsv() {
    const headers = ['ระดับผลตรวจ', 'ตำแหน่งฟิลด์ (Path)', 'หัวข้อ', 'รายละเอียดคำแนะนำ'];
    const rows = result.parsedOk
      ? result.issues.map((i) => [
          i.severity === 'error' ? 'Error (Reject)' : i.severity === 'warning' ? 'คำเตือน' : 'ผ่านเกณฑ์',
          i.path,
          i.title,
          i.detail,
        ])
      : [['Syntax Error', 'JSON Root', 'รูปแบบ JSON ไม่ถูกต้อง', result.parseError || '']];
    downloadCsv('13plus-validation-report.csv', headers, rows);
  }

  return (
    <section id="validator" className="py-12 lg:py-16 border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              04. เครื่องมือตรวจสอบความถูกต้องก่อนส่ง API
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              ตัวตรวจสอบ JSON 13Plus อัตโนมัติ (แจ้งเตือน Error ทันที)
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              วางข้อมูล JSON จากโปรแกรม HIS เพื่อตรวจเช็กจุดเสี่ยงที่จะถูก Reject เช่น ปี พ.ศ., รหัส ICD-10 มีจุด, เลข SEQ ไม่ตรงกัน หรือขาดแฟ้ม prenatal
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setValidatorMode('single')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  validatorMode === 'single'
                    ? 'bg-white text-[#06444E] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ตรวจทีละรายการ</span>
              </button>
              <button
                type="button"
                onClick={() => setValidatorMode('quickform')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  validatorMode === 'quickform'
                    ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardEdit className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ฟอร์มกรอกด่วนหน้างาน</span>
              </button>
              <button
                type="button"
                onClick={() => setValidatorMode('legacy43')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  validatorMode === 'legacy43'
                    ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FolderSync className="w-3.5 h-3.5" aria-hidden="true" />
                <span>แปลง 43 แฟ้ม → 13Plus</span>
              </button>
              <button
                type="button"
                onClick={() => setValidatorMode('batch')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  validatorMode === 'batch'
                    ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ตรวจแบบกลุ่ม JSON / CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setValidatorMode('autofix')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  validatorMode === 'autofix'
                    ? 'bg-[#06444E] text-white shadow-sm font-semibold'
                    : 'text-[#06444E] hover:bg-white/70'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ซ่อม Batch อัตโนมัติ</span>
              </button>
              <button
                type="button"
                onClick={() => setValidatorMode('opportunity')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  validatorMode === 'opportunity'
                    ? 'bg-emerald-700 text-white shadow-sm font-semibold'
                    : 'text-emerald-800 hover:text-emerald-950'
                }`}
              >
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                <span>สแกนเพิ่มยอดเบิก</span>
                {oppScan.totalMissedCount > 0 && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.2 rounded tabular-nums ${
                      validatorMode === 'opportunity'
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-100 text-emerald-900 font-bold'
                    }`}
                  >
                    +{oppScan.totalMissedCount}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setChangelogOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <FileDiff className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
              <span>สรุปเปลี่ยนเกณฑ์ 1.6→1.8</span>
            </button>

            {validatorMode === 'single' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangeJsonText(JSON.stringify(JSON_VALIDATOR_PRESETS.validAnc, null, 2))
                  }
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer whitespace-nowrap"
                >
                  โหลดตัวอย่างที่ถูกต้อง (ANC)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeJsonText(JSON.stringify(JSON_VALIDATOR_PRESETS.brokenSample, null, 2))
                  }
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100/70 text-amber-900 cursor-pointer whitespace-nowrap"
                >
                  โหลดตัวอย่างที่มี Error
                </button>
              </>
            )}
          </div>
        </div>

        {validatorMode === 'batch' ? (
          <BatchValidatorPanel
            onOpenSingleRecord={(singleJson) => {
              onChangeJsonText(singleJson);
              setValidatorMode('single');
            }}
            onAskChatbot={onAskChatbot}
            onSaveClaimToTracker={onSaveClaimToTracker}
            historicalClaims={historicalClaims}
            hisMappings={hisMappings}
            onSaveHisMapping={onSaveHisMapping}
            onDeleteHisMapping={onDeleteHisMapping}
            controlledBatchJsonText={batchJsonText}
            onChangeControlledBatchJsonText={onChangeBatchJsonText}
            onOpenOpportunityScanner={() => setValidatorMode('opportunity')}
            opportunitySummary={{
              count: oppScan.totalMissedCount,
              baht: oppScan.totalPotentialBaht,
            }}
          />
        ) : validatorMode === 'autofix' ? (
          <BatchAutoFixPanel
            batchJsonText={batchJsonText}
            onChangeBatchJsonText={onChangeBatchJsonText}
            hcode={hcode}
            hisMappings={hisMappings}
            onOpenChangelog={() => setChangelogOpen(true)}
            apiLogs={apiLogs}
            onRecordApiLog={onRecordApiLog}
            isReadOnlyViewer={isReadOnlyViewer}
          />
        ) : validatorMode === 'opportunity' ? (
          <OpportunityScannerPanel
            batchJsonText={batchJsonText}
            onChangeBatchJsonText={onChangeBatchJsonText}
            onOpenSingleRecord={(singleJson) => {
              onChangeJsonText(singleJson);
              setValidatorMode('single');
            }}
            customRules={customBundleRules}
            onChangeCustomRules={onChangeCustomBundleRules}
          />
        ) : validatorMode === 'quickform' ? (
          <QuickClaimFormPanel
            hcode={hcode}
            onOpenInSingleValidator={(singleJson) => {
              onChangeJsonText(singleJson);
              setValidatorMode('single');
            }}
            onSaveClaimToTracker={onSaveClaimToTracker}
          />
        ) : validatorMode === 'legacy43' ? (
          <Legacy43ConverterPanel
            hcode={hcode}
            hisMappings={hisMappings}
            onOpenSingleRecord={(singleJson) => {
              onChangeJsonText(singleJson);
              setValidatorMode('single');
            }}
            onSaveClaimToTracker={onSaveClaimToTracker}
          />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* JSON Input Editor */}
          <div className="lg:col-span-6 flex flex-col border border-slate-200 rounded-xl overflow-hidden bg-slate-900">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono text-slate-300">
                Payload JSON (create-std-data)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFormatPretty}
                  className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  จัดหน้า JSON
                </button>
                <button
                  type="button"
                  onClick={handleAutoFix}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-[#06444E] hover:bg-[#085A67] text-white cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" aria-hidden="true" />
                  แก้ Error พื้นฐานอัตโนมัติ
                </button>
                <button
                  type="button"
                  onClick={() => onChangeJsonText('')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  aria-label="ล้าง JSON"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  ล้าง
                </button>
              </div>
            </div>
            <textarea
              value={jsonText}
              onChange={(e) => onChangeJsonText(e.target.value)}
              spellCheck={false}
              aria-label="ช่องวาง JSON 13Plus"
              placeholder='วาง JSON ที่นี่ เช่น { "personal": { "CID": "..." } }'
              className="flex-1 min-h-[420px] w-full p-4 bg-slate-900 text-[#D7ECEF] font-mono text-xs sm:text-sm leading-relaxed focus:outline-none resize-y"
            />
          </div>

          {/* Live Validation Output */}
          <div className="lg:col-span-6 flex flex-col border border-slate-200 rounded-xl bg-[#F8FAFB] overflow-hidden">
            <div className="px-5 py-4 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  ผลการตรวจสอบโครงสร้าง 13Plus
                </div>
                {result.parsedOk ? (
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Error {errorCount} รายการ · คำเตือน {warningCount} รายการ
                  </div>
                ) : (
                  <div className="text-xs text-red-600 mt-0.5">
                    ไม่สามารถอ่านโครงสร้าง JSON ได้
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                {onSaveClaimToTracker && jsonText.trim() && (
                  <button
                    type="button"
                    onClick={handleSaveCurrentToTracker}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#06444E]/30 bg-[#06444E]/5 hover:bg-[#06444E]/10 text-[#06444E] cursor-pointer whitespace-nowrap"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savedFeedback ? 'บันทึกเข้าคิวแล้ว' : 'บันทึกเข้าคิวติดตาม'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportValidationCsv}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ส่งออกผลตรวจ CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>พิมพ์รายงาน</span>
                </button>
                {result.parsedOk && errorCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskChatbot(
                        `ช่วยวิเคราะห์และแก้ไข JSON 13Plus นี้ให้ถูกต้องหน่อยครับ พบ Error:\n${result.issues
                          .filter((i) => i.severity === 'error')
                          .map((i) => `- ${i.path}: ${i.title}`)
                          .join('\n')}\n\n\`\`\`json\n${jsonText}\n\`\`\``
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#06444E] hover:bg-[#05363E] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ให้ AI ช่วยแก้ JSON นี้</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 p-5 space-y-3 max-h-[440px] overflow-y-auto">
              {!result.parsedOk ? (
                <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold text-red-900">
                      Syntax Error ในข้อมูล JSON
                    </div>
                    <div className="text-xs text-red-700 mt-1 font-mono">
                      {result.parseError}
                    </div>
                  </div>
                </div>
              ) : (
                result.issues.map((issue) => {
                  const isErr = issue.severity === 'error';
                  const isWarn = issue.severity === 'warning';
                  return (
                    <div
                      key={issue.id}
                      className={`p-4 rounded-lg border flex items-start gap-3 ${
                        isErr
                          ? 'bg-red-50/70 border-red-200'
                          : isWarn
                            ? 'bg-amber-50/70 border-amber-200'
                            : 'bg-emerald-50/70 border-emerald-200'
                      }`}
                    >
                      {isErr ? (
                        <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : isWarn ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              isErr
                                ? 'text-red-900'
                                : isWarn
                                  ? 'text-amber-900'
                                  : 'text-emerald-900'
                            }`}
                          >
                            {isErr ? 'ข้อผิดพลาด (Reject): ' : isWarn ? 'คำเตือน: ' : 'ผ่านเกณฑ์: '}
                            {issue.title}
                          </span>
                          <span className="text-xs font-mono text-slate-600">
                            {issue.path}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed">
                          {issue.detail}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
        )}
      </div>

      <GuidelineChangelogModal
        open={changelogOpen}
        batchJsonText={batchJsonText}
        onClose={() => setChangelogOpen(false)}
      />
    </section>
  );
}
