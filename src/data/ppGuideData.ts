export type OfficialCategory =
  | 'ฝากครรภ์และมารดา'
  | 'คัดกรองและป้องกันโรค'
  | 'ทารกและสุขภาพเด็ก'
  | 'วางแผนครอบครัว'
  | 'มะเร็งปากมดลูก'
  | 'วัณโรค'
  | 'วัคซีน'
  | 'ตรวจสุขภาพและผู้สูงอายุ';

export type TargetGroup = 'ทั้งหมด' | OfficialCategory;

export const OFFICIAL_CATEGORIES: OfficialCategory[] = [
  'ฝากครรภ์และมารดา',
  'คัดกรองและป้องกันโรค',
  'ทารกและสุขภาพเด็ก',
  'วางแผนครอบครัว',
  'มะเร็งปากมดลูก',
  'วัณโรค',
  'วัคซีน',
  'ตรวจสุขภาพและผู้สูงอายุ',
];

export interface WorkflowStep {
  stepNumber: string;
  title: string;
  subtitle: string;
  summary: string;
  checklist: string[];
  tip: string;
}

export interface PPActivity {
  id: string;
  nhsoCode: string;
  csmbsCode: string;
  name: string;
  group: OfficialCategory;
  rateText: string;
  estimatedRateBaht: number;
  allowedSex: 'all' | '1' | '2';
  minAgeMonths: number;
  maxAgeMonths: number;
  specialConditionTag?: 'pregnant' | 'postpartum' | 'high_risk' | 'tb_contact' | 'none';
  eligibility: string;
  frequencyLimit: string;
  icd10: string[];
  icd9cm: string[];
  tmlt: string[];
  tmt: string[];
  billgrcs: string;
  codesys: string;
  requiredDatasets: string[];
  notes: string;
  formFields: {
    field: string;
    label: string;
    sampleValue: string;
    rule: string;
    critical?: boolean;
  }[];
  sampleJson: Record<string, unknown>;
}

export type ErrorCategory =
  | 'ทั้งหมด'
  | 'โครงสร้าง JSON'
  | 'ข้อมูลบุคคลและอายุ'
  | 'รหัสมาตรฐาน ICD/TMLT/TMT'
  | 'เงื่อนไขสิทธิและเบิกซ้ำ'
  | 'API และ Authen';

export interface NHSOErrorEntry {
  code: string;
  category: Exclude<ErrorCategory, 'ทั้งหมด'>;
  systemMessage: string;
  cause: string;
  affectedField: string;
  fixAction: string;
  severity: 'Reject' | 'C-Error' | 'API Error';
}

export interface LegacyMappingEntry {
  id: string;
  legacyFile:
    | 'PERSON'
    | 'SERVICE'
    | 'DIAGNOSIS_OPD'
    | 'PROCEDURE_OPD'
    | 'LABFU'
    | 'DRUG_OPD'
    | 'CHARGE_OPD'
    | 'ANC'
    | 'ANC / PRENATAL'
    | 'EPI'
    | 'SPECIALPP';
  legacyField: string;
  legacyFormat: string;
  newDataset: string;
  newField: string;
  newFormat: string;
  breakingChange: boolean;
  conversionRule: string;
}

export interface CsmbsTmltCrosswalkEntry {
  id: string;
  nhsoCode: string;
  csmbsCode: string;
  tmltCode: string;
  category: OfficialCategory;
  serviceName: string;
  icd10Required: string;
  billgrcs: string;
  specimenOrCondition: string;
  rateNote: string;
}

export type FacilityProfileId = 'rpst' | 'hospital' | 'clinic' | 'developer';

export interface FacilityProfileOption {
  id: FacilityProfileId;
  label: string;
  shortLabel: string;
  focusNote: string;
  recommendedActivities: string[];
}

export interface HisSqlTemplate {
  id: string;
  hisSystem: 'HOSxP' | 'JHCIS';
  title: string;
  description: string;
  sql: string;
}

export interface ThirteenPlusField {
  key: string;
  type: string;
  required: boolean;
  description: string;
  example: string;
}

export interface ThirteenPlusDataset {
  id: string;
  name: string;
  thaiName: string;
  purpose: string;
  whenRequired: string;
  fields: ThirteenPlusField[];
  commonPitfall: string;
}

export interface CaseStudy {
  id: string;
  code: string;
  title: string;
  category: OfficialCategory;
  facilityType: string;
  patientSummary: string;
  scenario: string;
  correctCodes: {
    label: string;
    value: string;
  }[];
  stepsToFill: string[];
  commonRejectReason: string;
  fixSolution: string;
  jsonSnippet: string;
  brokenJsonSnippet?: string;
}

export const MANUAL_META = {
  title: 'คู่มือการเบิกกิจกรรม PP',
  subtitle: 'อ้างอิง สปสช. ฉบับ 1.8 · 23 พฤศจิกายน 2569',
  standard: 'NHSO Digital Platform API · 13Plus (13 แฟ้ม Plus)',
  endpoint: 'POST {ENV_URL}/stddataset/api/v2/create-std-data',
};

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    stepNumber: '01',
    title: 'ตรวจสอบสิทธิและยืนยันตัวตนผู้รับบริการ',
    subtitle: 'Authentication & Target Check',
    summary:
      'ตรวจสอบเลขประจำตัวประชาชน 13 หลัก สิทธิการรับบริการสร้างเสริมสุขภาพและป้องกันโรค (PP สำหรับคนไทยทุกสิทธิ) พร้อมขอ Authen Code ก่อนให้บริการ',
    checklist: [
      'ตรวจสอบเลข 13 หลัก (CID) และวันเดือนปีเกิดให้ตรงกับฐานข้อมูลทะเบียนราษฎร์',
      'ตรวจสอบประวัติการรับบริการซ้ำตามรอบสิทธิ (เช่น คัดกรอง HPV DNA ทุก 5 ปี, FIT Test ทุก 2 ปี)',
      'บันทึกเลข Authen Code หรือปิดสิทธิผ่านระบบ สปสช. ณ จุดบริการ',
    ],
    tip: 'บริการ PP Fee Schedule ครอบคลุมคนไทยทุกสิทธิ (UC, ประกันสังคม, ข้าราชการ/CSMBS) หากอายุและช่วงเวลาตรงตามเกณฑ์',
  },
  {
    stepNumber: '02',
    title: 'บันทึกข้อมูลบริการผู้ป่วยนอกและแฟ้มเฉพาะกิจ',
    subtitle: 'OPD Visit & SpecialPP / Prenatal',
    summary:
      'สร้างลำดับการมารับบริการ (SEQ) ในแฟ้ม OPD และเลือกแนบแฟ้มเฉพาะกิจให้ตรงกับกิจกรรม เช่น หญิงตั้งครรภ์ต้องแนบ prenatal เสมอ',
    checklist: [
      'กำหนด SEQ ไม่ซ้ำกันในแต่ละ Visit และเชื่อมโยงตรงกันทุกแฟ้มย่อย',
      'กรณีฝากครรภ์: บังคับกรอกแฟ้ม prenatal (GRAVIDA, GA_WEEK, LMP, EDC)',
      'กรณีคัดกรองเชิงรุก/พัฒนาการ/วางแผนครอบครัว: บันทึกรหัสกิจกรรมลงในแฟ้ม specialpp หรือ procedure ตามหมวด',
    ],
    tip: 'สาเหตุ Reject อันดับ 1 ในกลุ่มฝากครรภ์คือมีรหัส Z34x ใน diagnosis แต่ไม่ส่งข้อมูลโครงสร้าง prenatal',
  },
  {
    stepNumber: '03',
    title: 'จับคู่รหัสมาตรฐาน ICD-10, TMLT, TMT และ CSMBS',
    subtitle: 'Standard Code Mapping',
    summary:
      'ลงรหัสวินิจฉัยโรค (ICD-10) เป็นรหัสหลักให้สอดคล้องกับกิจกรรม PP พร้อมจับคู่รหัสแล็บ TMLT รหัสยา TMT รหัสกรมบัญชีกลาง (CSMBS) และหมวด BILLGRCS / CODESYS',
    checklist: [
      'ระบุ Pdx (Primary Diagnosis) เป็นรหัสคัดกรอง/บริการ PP ตามประกาศ สปสช. โดยไม่ใส่จุดทศนิยม',
      'รายการตรวจทางห้องปฏิบัติการต้องระบุรหัส TMLT ที่เปิดให้เบิกในประกาศ ฉบับ 1.8',
      'รายการยา คุมกำเนิด หรือวัคซีนต้องระบุรหัส TMT (GPU/TPU) และรหัส CSMBS ให้ตรงตามหมวดค่ารักษา',
    ],
    tip: 'ห้ามส่งรหัสยาซ้ำทั้งในชุดบริการเหมาจ่ายและรายการยาแยก (Unbundling) เว้นแต่เป็นรายการที่ สปสช. อนุญาตให้เบิกเพิ่มได้',
  },
  {
    stepNumber: '04',
    title: 'ตรวจสอบโครงสร้าง JSON 13Plus ก่อนส่ง',
    subtitle: 'Pre-Claim JSON Validation',
    summary:
      'ตรวจสอบฟิลด์บังคับ รูปแบบวันที่ ค.ศ. (YYYY-MM-DD) เลขใบประกอบวิชาชีพผู้ให้บริการ และความสอดคล้องของอายุผู้รับบริการกับกิจกรรม',
    checklist: [
      'วันที่รับบริการและวันเกิดต้องใช้รูปแบบสากล ISO (YYYY-MM-DD ค.ศ.) เท่านั้น ห้ามใช้ปี พ.ศ.',
      'ระบุเลขที่ใบอนุญาตประกอบวิชาชีพในแฟ้ม practitioner ให้ครบถ้วน',
      'ตรวจสอบหมวด BILLGRCS และ CODESYS ใน charge_item ให้ตรงตามตารางอ้างอิง 1.8',
    ],
    tip: 'สามารถนำ Payload JSON ไปทดสอบใน "ตัวตรวจสอบ JSON 13Plus" ในหน้านี้เพื่อแจ้งเตือน Error ทันทีก่อนส่งจริง',
  },
  {
    stepNumber: '05',
    title: 'ส่งข้อมูลผ่าน 13Plus API และติดตามผลการเคลม',
    subtitle: 'API Submission & Claim Reconciliation',
    summary:
      'ส่งชุดข้อมูล JSON ไปยัง Endpoint create-std-data พร้อม Header ยืนยันตัวตน และติดตามรหัสตอบกลับเพื่อแก้ไขรายการที่ติดเงื่อนไขภายในกำหนด',
    checklist: [
      'แนบ Header Authorization: Bearer <Token> และ x-sourceid-key / x-fdh-key',
      'บันทึก Transaction ID จากการตอบกลับ HTTP 200 เพื่อใช้อ้างอิงตรวจสอบสถานะ',
      'หากพบสถานะ Reject / C-Error ให้แก้ไขฟิลด์ที่ระบบแจ้งและส่งซ้ำ (Re-send)',
    ],
    tip: 'การส่งข้อมูลซ้ำใน SEQ เดิมเพื่อแก้ไขข้อมูล ให้ตรวจสอบว่า Status เดิมถูกยกเลิกหรือระบบรองรับ Upsert ตามสเปก API',
  },
];

export const PP_ACTIVITIES: PPActivity[] = [
  // 1. ฝากครรภ์และมารดา
  {
    id: 'anc-first',
    nhsoCode: '30011',
    csmbsCode: '31101',
    name: 'บริการฝากครรภ์คุณภาพ (ANC) และตรวจคัดกรองหญิงตั้งครรภ์',
    group: 'ฝากครรภ์และมารดา',
    rateText: '360 บาท/ครั้ง + ค่าตรวจ Lab TMLT ตามรายการ',
    estimatedRateBaht: 360,
    allowedSex: '2',
    minAgeMonths: 144,
    maxAgeMonths: 720,
    specialConditionTag: 'pregnant',
    eligibility: 'หญิงตั้งครรภ์คนไทยทุกสิทธิ ทุกอายุครรภ์',
    frequencyLimit: 'ตามเกณฑ์ฝากครรภ์คุณภาพ 8 ครั้ง (หรือตามความเสี่ยง)',
    icd10: ['Z340', 'Z348', 'Z349', 'Z350'],
    icd9cm: ['8878'],
    tmlt: ['300101', '320010', '320045'],
    tmt: ['737390'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMLT',
    requiredDatasets: ['personal', 'opd', 'prenatal', 'diagnosis', 'lab', 'charge_item'],
    notes:
      'ทุกครั้งที่มีการบันทึกรหัส Z34x หรือ Z35x ต้องส่งแฟ้ม prenatal ควบคู่กันเสมอ โดยเฉพาะ GRAVIDA, GA_WEEK, LMP และ EDC หากขาดฟิลด์เหล่านี้ระบบจะปฏิเสธการเบิกทันที',
    formFields: [
      { field: 'prenatal.GRAVIDA', label: 'ครรภ์ที่ (Gravida)', sampleValue: '2', rule: 'ตัวเลข 1–15', critical: true },
      { field: 'prenatal.GA_WEEK', label: 'อายุครรภ์ (สัปดาห์)', sampleValue: '12', rule: 'ตัวเลข 1–42 สัปดาห์', critical: true },
      { field: 'prenatal.GA_DAY', label: 'เศษวันของอายุครรภ์', sampleValue: '4', rule: '0–6 วัน', critical: true },
      { field: 'prenatal.LMP', label: 'วันแรกของประจำเดือนครั้งสุดท้าย', sampleValue: '2026-08-27', rule: 'YYYY-MM-DD (ค.ศ.)', critical: true },
      { field: 'prenatal.EDC', label: 'วันกำหนดคลอดคาดการณ์', sampleValue: '2027-06-03', rule: 'YYYY-MM-DD (ค.ศ.)', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z340', rule: 'Z340 ครรภ์แรก / Z348 ครรภ์หลัง (ไม่มีจุด)', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสตรวจคัดกรอง Lab TMLT', sampleValue: '320010', rule: 'รหัส TMLT 6 หลัก (เช่น VDRL / Anti-HIV)', critical: false },
    ],
    sampleJson: {
      personal: { CID: '1103702441189', BIRTH: '1999-09-14', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230088', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911238821' },
      prenatal: {
        SEQ: 'NHSO256911230088',
        PREGNANT_WOMEN_CID: '1103702441189',
        GRAVIDA: '2',
        GA_WEEK: '12',
        GA_DAY: '4',
        LMP: '2026-08-27',
        EDC: '2027-06-03',
      },
      diagnosis: [{ SEQ: 'NHSO256911230088', DIAGTYPE: '1', DIAGCODE: 'Z348' }],
      lab: [{ SEQ: 'NHSO256911230088', TMLT_CODE: '320010', LAB_NAME: 'Syphilis Screening (VDRL/RPR)', RESULT: 'Non-Reactive' }],
      charge_item: [{ SEQ: 'NHSO256911230088', ITEM_CODE: '30011', CSMBS_CODE: '31101', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 360.0 }],
    },
  },
  {
    id: 'pnc-postpartum',
    nhsoCode: '30015',
    csmbsCode: '31105',
    name: 'บริการตรวจหลังคลอด และจ่ายยาเม็ดเสริมธาตุเหล็ก (ไตรโฟรีน)',
    group: 'ฝากครรภ์และมารดา',
    rateText: '150 บาท/ครั้ง + ค่ายาตามรายการ TMT',
    estimatedRateBaht: 150,
    allowedSex: '2',
    minAgeMonths: 144,
    maxAgeMonths: 720,
    specialConditionTag: 'postpartum',
    eligibility: 'หญิงหลังคลอดคนไทยทุกสิทธิ ภายใน 42 วันหลังคลอด',
    frequencyLimit: 'สูงสุด 2 ครั้งต่อการคลอด 1 ครั้ง',
    icd10: ['Z390', 'Z391', 'Z392'],
    icd9cm: ['8926'],
    tmlt: ['-'],
    tmt: ['737390'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'charge_item', 'drug'],
    notes:
      'ต้องลงรหัสวินิจฉัยหลักกลุ่ม Z390–Z392 และหากมีการจ่ายยาเม็ดเสริมธาตุเหล็ก 3 ตัวยา (ไตรโฟรีน) ต้องส่งรหัส TMT 737390 ในโครงสร้าง drug พร้อมหน่วยนับเป็นเม็ด (TAB)',
    formFields: [
      { field: 'personal.CID', label: 'เลขบัตรประชาชนผู้รับบริการ', sampleValue: '1103701984512', rule: '13 หลัก ไม่ใส่ขีด', critical: true },
      { field: 'opd.SEQ', label: 'ลำดับที่รับบริการ (Visit SEQ)', sampleValue: 'NHSO256911230015', rule: 'ห้ามซ้ำภายในหน่วยบริการ', critical: true },
      { field: 'opd.DATE_SERV', label: 'วันที่มารับบริการ (ค.ศ.)', sampleValue: '2026-11-23', rule: 'YYYY-MM-DD', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก (Pdx)', sampleValue: 'Z390', rule: 'Z390, Z391 หรือ Z392 (ไม่มีจุด)', critical: true },
      { field: 'charge_item[0].ITEM_CODE', label: 'รหัสกิจกรรม PP สปสช.', sampleValue: '30015', rule: 'รหัสบริการตรวจหลังคลอด', critical: true },
      { field: 'drug[0].TMT_CODE', label: 'รหัสยา TMT (ไตรโฟรีน)', sampleValue: '737390', rule: 'รหัสยา 3 ตัวยา ตามประกาศ สปสช.', critical: false },
      { field: 'drug[0].AMOUNT', label: 'จำนวนเม็ดที่จ่าย', sampleValue: '30', rule: 'ตัวเลขจำนวนเต็ม หน่วยนับ TAB', critical: false },
    ],
    sampleJson: {
      personal: { CID: '1103701984512', BIRTH: '1997-04-12', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230015', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911239912' },
      diagnosis: [{ SEQ: 'NHSO256911230015', DIAGTYPE: '1', DIAGCODE: 'Z390' }],
      charge_item: [{ SEQ: 'NHSO256911230015', ITEM_CODE: '30015', CSMBS_CODE: '31105', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 150.0 }],
      drug: [{ SEQ: 'NHSO256911230015', TMT_CODE: '737390', DRUG_NAME: 'Triferdine 150 mg', AMOUNT: 30, UNIT: 'TAB' }],
    },
  },
  {
    id: 'thalassemia-couple',
    nhsoCode: '30012',
    csmbsCode: '31108',
    name: 'การตรวจคัดกรองธาลัสซีเมียในหญิงตั้งครรภ์และคู่สมรส (OF/DCIP/Hb Typing)',
    group: 'ฝากครรภ์และมารดา',
    rateText: 'OF/DCIP 100 บาท · Hb Typing 280 บาท · PCR 3,000 บาท',
    estimatedRateBaht: 100,
    allowedSex: 'all',
    minAgeMonths: 144,
    maxAgeMonths: 840,
    specialConditionTag: 'pregnant',
    eligibility: 'หญิงตั้งครรภ์และสามี/คู่สมรสคนไทยทุกสิทธิ',
    frequencyLimit: '1 ชุดการตรวจต่อการตั้งครรภ์',
    icd10: ['Z340', 'Z348', 'Z130'],
    icd9cm: ['-'],
    tmlt: ['300310', '300312', '300325'],
    tmt: ['-'],
    billgrcs: '07',
    codesys: 'TMLT / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'prenatal', 'diagnosis', 'lab', 'charge_item'],
    notes:
      'กรณีตรวจคัดกรองคู่สมรส (สามี) ต้องกรอก HUSBAND_CID ในแฟ้ม prenatal ของภรรยา หรืออ้างอิง Visit ภรรยาให้เชื่อมโยงกันได้ เพื่อไม่ให้ระบบตัดสิทธิเพศชายจากการตรวจกลุ่ม ANC',
    formFields: [
      { field: 'prenatal.PREGNANT_WOMEN_CID', label: 'เลขบัตรประชาชนหญิงตั้งครรภ์', sampleValue: '1103702441189', rule: '13 หลักของภรรยา', critical: true },
      { field: 'prenatal.HUSBAND_CID', label: 'เลขบัตรประชาชนคู่สมรส (สามี)', sampleValue: '1103701122901', rule: 'บังคับระบุเมื่อตรวจคู่สมรส', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสแล็บ TMLT (OF / DCIP)', sampleValue: '300310', rule: 'รหัส 6 หลัก พร้อมผลตรวจ', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z130', rule: 'Z130 สำหรับตรวจคัดกรองโรคเลือดในคู่สมรส', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103701122901', BIRTH: '1996-02-19', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230102', DATE_SERV: '2026-11-23', CLINIC: '0300' },
      prenatal: {
        SEQ: 'NHSO256911230102',
        PREGNANT_WOMEN_CID: '1103702441189',
        HUSBAND_CID: '1103701122901',
        GRAVIDA: '2',
        GA_WEEK: '12',
        LMP: '2026-08-27',
        EDC: '2027-06-03',
      },
      diagnosis: [{ SEQ: 'NHSO256911230102', DIAGTYPE: '1', DIAGCODE: 'Z130' }],
      lab: [{ SEQ: 'NHSO256911230102', TMLT_CODE: '300310', LAB_NAME: 'Osmotic Fragility (OF) & DCIP', RESULT: 'Positive' }],
      charge_item: [{ SEQ: 'NHSO256911230102', ITEM_CODE: '30012', CSMBS_CODE: '31108', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 100.0 }],
    },
  },
  {
    id: 'anc-ultrasound',
    nhsoCode: '30014',
    csmbsCode: '36204',
    name: 'การตรวจอัลตราซาวด์หญิงตั้งครรภ์เพื่อประเมินอายุครรภ์และความผิดปกติทารก',
    group: 'ฝากครรภ์และมารดา',
    rateText: '400 บาท/ครั้ง',
    estimatedRateBaht: 400,
    allowedSex: '2',
    minAgeMonths: 144,
    maxAgeMonths: 720,
    specialConditionTag: 'pregnant',
    eligibility: 'หญิงตั้งครรภ์คนไทยทุกสิทธิ',
    frequencyLimit: 'ตามข้อบ่งชี้ทางคลินิก (โดยทั่วไป 1–2 ครั้งตลอดการตั้งครรภ์)',
    icd10: ['Z340', 'Z348', 'Z363'],
    icd9cm: ['8878'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '08',
    codesys: 'ICD9CM / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'prenatal', 'diagnosis', 'procedure', 'charge_item'],
    notes: 'ต้องลงรหัสหัตถการ 8878 ในแฟ้ม procedure คู่กับแฟ้ม prenatal และหมวด BILLGRCS = 08',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z340', rule: 'Z340 / Z348 / Z363', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการอัลตราซาวด์', sampleValue: '8878', rule: 'ICD-9-CM 8878', critical: true },
      { field: 'prenatal.GA_WEEK', label: 'อายุครรภ์ (สัปดาห์)', sampleValue: '20', rule: 'ระบุอายุครรภ์ ณ วันตรวจ', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103702441189', BIRTH: '1999-09-14', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230115', DATE_SERV: '2026-11-23', CLINIC: '0300' },
      prenatal: { SEQ: 'NHSO256911230115', PREGNANT_WOMEN_CID: '1103702441189', GRAVIDA: '2', GA_WEEK: '20', LMP: '2026-07-06', EDC: '2027-04-12' },
      diagnosis: [{ SEQ: 'NHSO256911230115', DIAGTYPE: '1', DIAGCODE: 'Z348' }],
      procedure: [{ SEQ: 'NHSO256911230115', PROCEDCODE: '8878' }],
      charge_item: [{ SEQ: 'NHSO256911230115', ITEM_CODE: '30014', CSMBS_CODE: '36204', CODESYS: 'ICD9CM', BILLGRCS: '08', QTY: 1, AMOUNT: 400.0 }],
    },
  },

  // 2. คัดกรองและป้องกันโรค
  {
    id: 'fit-test-colon',
    nhsoCode: '30025',
    csmbsCode: '32208',
    name: 'การตรวจคัดกรองมะเร็งลำไส้ใหญ่และไส้ตรงด้วยวิธี FIT Test',
    group: 'คัดกรองและป้องกันโรค',
    rateText: '60 บาท/ครั้ง (ค่าชุดตรวจ FIT และบริการ)',
    estimatedRateBaht: 60,
    allowedSex: 'all',
    minAgeMonths: 600,
    maxAgeMonths: 851,
    specialConditionTag: 'none',
    eligibility: 'ประชาชนคนไทยทุกสิทธิ อายุ 50–70 ปี',
    frequencyLimit: '1 ครั้ง ทุก 2 ปี (กรณีผล Positive ส่งต่อส่องกล้อง Colonoscopy)',
    icd10: ['Z121'],
    icd9cm: ['-'],
    tmlt: ['304110'],
    tmt: ['-'],
    billgrcs: '07',
    codesys: 'TMLT / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'charge_item'],
    notes:
      'รหัสที่ค้นพบจากคำค้น "Fit": ใช้รหัสคัดกรองเนื้องอกลำไส้ใหญ่ Z121 และบันทึกผลตรวจ FIT Test (TMLT 304110) ในแฟ้ม lab โดยระบุผล Negative หรือ Positive ให้ชัดเจน',
    formFields: [
      { field: 'personal.BIRTH', label: 'วันเกิดผู้รับบริการ (ค.ศ.)', sampleValue: '1970-05-18', rule: 'อายุต้องอยู่ระหว่าง 50–70 ปี', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z121', rule: 'Z121 คัดกรองมะเร็งลำไส้ใหญ่', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสแล็บ TMLT (FIT Test)', sampleValue: '304110', rule: 'Fecal Immunochemical Test', critical: true },
      { field: 'lab[0].RESULT', label: 'ผลตรวจ FIT Test', sampleValue: 'Negative', rule: 'ระบุ Negative หรือ Positive', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100800192837', BIRTH: '1970-05-18', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230210', DATE_SERV: '2026-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911235501' },
      diagnosis: [{ SEQ: 'NHSO256911230210', DIAGTYPE: '1', DIAGCODE: 'Z121' }],
      lab: [{ SEQ: 'NHSO256911230210', TMLT_CODE: '304110', LAB_NAME: 'Occult Blood (FIT Test)', RESULT: 'Negative' }],
      charge_item: [{ SEQ: 'NHSO256911230210', ITEM_CODE: '30025', CSMBS_CODE: '32208', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 60.0 }],
    },
  },
  {
    id: 'brca-screening',
    nhsoCode: '30022',
    csmbsCode: '38112',
    name: 'การตรวจคัดกรองยีนมะเร็งเต้านม BRCA1 / BRCA2',
    group: 'คัดกรองและป้องกันโรค',
    rateText: '8,500 บาท/ครั้ง (เฉพาะหน่วยบริการที่มีศักยภาพ)',
    estimatedRateBaht: 8500,
    allowedSex: 'all',
    minAgeMonths: 216,
    maxAgeMonths: 1200,
    specialConditionTag: 'high_risk',
    eligibility: 'ผู้ป่วยมะเร็งเต้านมตามเกณฑ์เสี่ยง หรือญาติสายตรงอายุ 18 ปีขึ้นไป',
    frequencyLimit: '1 ครั้งตลอดชีวิต',
    icd10: ['Z123', 'Z803'],
    icd9cm: ['-'],
    tmlt: ['350210'],
    tmt: ['-'],
    billgrcs: '07',
    codesys: 'TMLT / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'charge_item'],
    notes:
      'ต้องลงรหัสวินิจฉัยร่วม Z803 (ประวัติครอบครัวเป็นมะเร็งเต้านม) ประกอบหลักฐานการให้คำปรึกษาทางพันธุศาสตร์',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z123', rule: 'คัดกรองมะเร็งเต้านม', critical: true },
      { field: 'diagnosis[1].DIAGCODE', label: 'รหัสวินิจฉัยร่วม', sampleValue: 'Z803', rule: 'ประวัติครอบครัวมะเร็งเต้านม', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสแล็บ TMLT (BRCA1/2)', sampleValue: '350210', rule: 'รหัสตรวจยีน BRCA', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1101400921845', BIRTH: '1988-11-02', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230255', DATE_SERV: '2026-11-23', CLINIC: '0100' },
      diagnosis: [
        { SEQ: 'NHSO256911230255', DIAGTYPE: '1', DIAGCODE: 'Z123' },
        { SEQ: 'NHSO256911230255', DIAGTYPE: '2', DIAGCODE: 'Z803' },
      ],
      lab: [{ SEQ: 'NHSO256911230255', TMLT_CODE: '350210', LAB_NAME: 'BRCA1/BRCA2 Mutation Panel', RESULT: 'Not Detected' }],
      charge_item: [{ SEQ: 'NHSO256911230255', ITEM_CODE: '30022', CSMBS_CODE: '38112', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 8500.0 }],
    },
  },
  {
    id: 'hiv-self-test',
    nhsoCode: '30027',
    csmbsCode: '32501',
    name: 'การให้คำปรึกษาและตรวจคัดกรองการติดเชื้อ HIV โดยสมัครใจ (VCT / HIV Self-Test)',
    group: 'คัดกรองและป้องกันโรค',
    rateText: '150 บาท/ครั้ง (ชุดตรวจและให้คำปรึกษา)',
    estimatedRateBaht: 150,
    allowedSex: 'all',
    minAgeMonths: 156,
    maxAgeMonths: 1200,
    specialConditionTag: 'none',
    eligibility: 'ประชาชนคนไทยทุกสิทธิที่มีพฤติกรรมเสี่ยงหรือร้องขอรับการตรวจ',
    frequencyLimit: 'ไม่เกิน 2 ครั้ง/ปี (ตามเกณฑ์ความเสี่ยง)',
    icd10: ['Z114'],
    icd9cm: ['-'],
    tmlt: ['320045'],
    tmt: ['-'],
    billgrcs: '07 / 12',
    codesys: 'TMLT / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'charge_item'],
    notes: 'ลงรหัสวินิจฉัยหลัก Z114 และส่งรหัส TMLT ของชุดตรวจ Anti-HIV ในแฟ้ม lab',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z114', rule: 'Z114 คัดกรอง HIV', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัส TMLT (Anti-HIV)', sampleValue: '320045', rule: 'รหัสตรวจ HIV Rapid/ELISA', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1100900441299', BIRTH: '1995-03-10', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230270', DATE_SERV: '2026-11-23', CLINIC: '0100' },
      diagnosis: [{ SEQ: 'NHSO256911230270', DIAGTYPE: '1', DIAGCODE: 'Z114' }],
      lab: [{ SEQ: 'NHSO256911230270', TMLT_CODE: '320045', LAB_NAME: 'Anti-HIV Screening', RESULT: 'Non-Reactive' }],
      charge_item: [{ SEQ: 'NHSO256911230270', ITEM_CODE: '30027', CSMBS_CODE: '32501', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 150.0 }],
    },
  },
  {
    id: 'hepatitis-bc',
    nhsoCode: '30028',
    csmbsCode: '32509',
    name: 'การคัดกรองไวรัสตับอักเสบบีและซี (HBsAg / Anti-HCV) ในประชาชนที่เกิดก่อนปี 2535',
    group: 'คัดกรองและป้องกันโรค',
    rateText: '130–200 บาท/รายการ',
    estimatedRateBaht: 130,
    allowedSex: 'all',
    minAgeMonths: 408,
    maxAgeMonths: 1200,
    specialConditionTag: 'none',
    eligibility: 'คนไทยที่เกิดก่อน พ.ศ. 2535 (ค.ศ. 1992) หรือกลุ่มเสี่ยง 5 กลุ่ม',
    frequencyLimit: '1 ครั้งตลอดชีวิต (กรณีตรวจคัดกรองทั่วไป)',
    icd10: ['Z115'],
    icd9cm: ['-'],
    tmlt: ['320060', '320065'],
    tmt: ['-'],
    billgrcs: '07',
    codesys: 'TMLT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'charge_item'],
    notes: 'ตรวจสอบปีเกิดใน personal.BIRTH ต้องก่อน 1992-01-01 สำหรับกลุ่มประชากรทั่วไป',
    formFields: [
      { field: 'personal.BIRTH', label: 'วันเกิดผู้รับบริการ (ค.ศ.)', sampleValue: '1982-06-14', rule: 'เกิดก่อน 1992-01-01 สำหรับกลุ่มทั่วไป', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z115', rule: 'Z115 คัดกรองโรคไวรัสอื่น', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัส TMLT (HBsAg / Anti-HCV)', sampleValue: '320060', rule: '320060 HBsAg / 320065 Anti-HCV', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100400871234', BIRTH: '1982-06-14', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230285', DATE_SERV: '2026-11-23', CLINIC: '0100' },
      diagnosis: [{ SEQ: 'NHSO256911230285', DIAGTYPE: '1', DIAGCODE: 'Z115' }],
      lab: [{ SEQ: 'NHSO256911230285', TMLT_CODE: '320060', LAB_NAME: 'HBsAg Rapid Screening', RESULT: 'Negative' }],
      charge_item: [{ SEQ: 'NHSO256911230285', ITEM_CODE: '30028', CSMBS_CODE: '32509', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 130.0 }],
    },
  },

  // 3. ทารกและสุขภาพเด็ก
  {
    id: 'child-iron-dspm',
    nhsoCode: '30005',
    csmbsCode: '31302',
    name: 'คัดกรองพัฒนาการเด็กปฐมวัย (DSPM) และจ่ายยาน้ำเสริมธาตุเหล็ก',
    group: 'ทารกและสุขภาพเด็ก',
    rateText: '100 บาท/ครั้ง + ค่ายาน้ำเสริมธาตุเหล็กตาม TMT',
    estimatedRateBaht: 100,
    allowedSex: 'all',
    minAgeMonths: 6,
    maxAgeMonths: 71,
    specialConditionTag: 'none',
    eligibility: 'เด็กไทยอายุ 6 เดือน – 5 ปี (ตามช่วงวัย 9, 18, 30, 42, 60 เดือน)',
    frequencyLimit: 'ตามช่วงวัยที่กำหนดในคู่มือ DSPM',
    icd10: ['Z001'],
    icd9cm: ['-'],
    tmlt: ['-'],
    tmt: ['737412'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'specialpp', 'drug', 'charge_item'],
    notes:
      'ต้องบันทึกรหัสกิจกรรมคัดกรองพัฒนาการ (1B20–1B24) ในแฟ้ม specialpp คู่กับรหัสวินิจฉัย Z001 และตรวจสอบอายุเดือนให้ตรงกับช่วงประเมิน',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z001', rule: 'ตรวจสุขภาพเด็กปกติ', critical: true },
      { field: 'specialpp[0].PPSPECIAL', label: 'รหัสกิจกรรม SpecialPP', sampleValue: '1B21', rule: '1B20–1B24 ตามผลคัดกรอง DSPM', critical: true },
      { field: 'drug[0].TMT_CODE', label: 'รหัสยาน้ำเสริมธาตุเหล็ก', sampleValue: '737412', rule: 'รหัส TMT ยาน้ำธาตุเหล็ก', critical: false },
      { field: 'charge_item[0].ITEM_CODE', label: 'รหัสบริการ PP', sampleValue: '30005', rule: 'คัดกรองพัฒนาการ DSPM', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103703998120', BIRTH: '2025-05-15', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230310', DATE_SERV: '2026-11-23', CLINIC: '0400' },
      diagnosis: [{ SEQ: 'NHSO256911230310', DIAGTYPE: '1', DIAGCODE: 'Z001' }],
      specialpp: [{ SEQ: 'NHSO256911230310', PPSPECIAL: '1B21', SERVPLACE: '1' }],
      drug: [{ SEQ: 'NHSO256911230310', TMT_CODE: '737412', DRUG_NAME: 'Ferrous Sulfate Drops 15 ml', AMOUNT: 1, UNIT: 'BOTTLE' }],
      charge_item: [{ SEQ: 'NHSO256911230310', ITEM_CODE: '30005', CSMBS_CODE: '31302', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 100.0 }],
    },
  },
  {
    id: 'newborn-iem-tsh',
    nhsoCode: '30002',
    csmbsCode: '32115',
    name: 'การคัดกรองโรคพันธุกรรมเมตาบอลิก (IEM) และภาวะพร่องไทรอยด์ฮอร์โมนทารกแรกเกิด (TSH)',
    group: 'ทารกและสุขภาพเด็ก',
    rateText: '560 บาท/ราย (รวมค่าตรวจคัดกรอง IEM 40 โรค + TSH)',
    estimatedRateBaht: 560,
    allowedSex: 'all',
    minAgeMonths: 0,
    maxAgeMonths: 1,
    specialConditionTag: 'none',
    eligibility: 'ทารกแรกเกิดคนไทยทุกสิทธิ อายุ 48–72 ชั่วโมงหลังเกิด',
    frequencyLimit: '1 ครั้งหลังคลอด (และตรวจซ้ำเฉพาะรายผิดปกติ)',
    icd10: ['Z132'],
    icd9cm: ['-'],
    tmlt: ['310501'],
    tmt: ['-'],
    billgrcs: '07',
    codesys: 'TMLT / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'newborn', 'diagnosis', 'lab', 'charge_item'],
    notes: 'ต้องแนบข้อมูลแฟ้ม newborn (น้ำหนักแรกเกิด BWEIGHT, วันที่คลอด) คู่กับรหัส TMLT ของชุดตรวจคัดกรองทารกแรกเกิด',
    formFields: [
      { field: 'personal.BIRTH', label: 'วันเกิดทารก (ค.ศ.)', sampleValue: '2026-11-21', rule: 'YYYY-MM-DD', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z132', rule: 'Z132 คัดกรองความผิดปกติเมตาบอลิก', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสแล็บ TMLT (IEM+TSH)', sampleValue: '310501', rule: 'Expanded Newborn Screening', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103704112233', BIRTH: '2026-11-21', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230322', DATE_SERV: '2026-11-23', CLINIC: '0400' },
      newborn: { SEQ: 'NHSO256911230322', BWEIGHT: 3120, BDATE: '2026-11-21' },
      diagnosis: [{ SEQ: 'NHSO256911230322', DIAGTYPE: '1', DIAGCODE: 'Z132' }],
      lab: [{ SEQ: 'NHSO256911230322', TMLT_CODE: '310501', LAB_NAME: 'Newborn Screening IEM + TSH', RESULT: 'Normal' }],
      charge_item: [{ SEQ: 'NHSO256911230322', ITEM_CODE: '30002', CSMBS_CODE: '32115', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 560.0 }],
    },
  },
  {
    id: 'newborn-hearing',
    nhsoCode: '30004',
    csmbsCode: '35210',
    name: 'การตรวจคัดกรองการได้ยินในทารกแรกเกิด (OAE / AABR)',
    group: 'ทารกและสุขภาพเด็ก',
    rateText: '200 บาท/ราย (OAE) · 500 บาท/ราย (AABR)',
    estimatedRateBaht: 200,
    allowedSex: 'all',
    minAgeMonths: 0,
    maxAgeMonths: 3,
    specialConditionTag: 'none',
    eligibility: 'ทารกแรกเกิดคนไทยทุกสิทธิ',
    frequencyLimit: '1 ครั้งก่อนจำหน่ายจากโรงพยาบาลหรือภายใน 1 เดือน',
    icd10: ['Z011'],
    icd9cm: ['9546'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '08',
    codesys: 'ICD9CM / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'charge_item'],
    notes: 'ลงรหัส ICD-10 Z011 คู่กับหัตถการ 9546 (OAE/AABR) ในแฟ้ม procedure',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z011', rule: 'Z011 ตรวจหูและการได้ยิน', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการ OAE/AABR', sampleValue: '9546', rule: 'ICD-9-CM 9546', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103704112233', BIRTH: '2026-11-21', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230330', DATE_SERV: '2026-11-23', CLINIC: '0400' },
      diagnosis: [{ SEQ: 'NHSO256911230330', DIAGTYPE: '1', DIAGCODE: 'Z011' }],
      procedure: [{ SEQ: 'NHSO256911230330', PROCEDCODE: '9546' }],
      charge_item: [{ SEQ: 'NHSO256911230330', ITEM_CODE: '30004', CSMBS_CODE: '35210', CODESYS: 'ICD9CM', BILLGRCS: '08', QTY: 1, AMOUNT: 200.0 }],
    },
  },

  // 4. วางแผนครอบครัว
  {
    id: 'fp-implant',
    nhsoCode: '30071',
    csmbsCode: '31201',
    name: 'บริการคุมกำเนิดกึ่งถาวร: การฝังยาคุมกำเนิด (หญิงอายุต่ำกว่า 20 ปี และ 20 ปีขึ้นไป)',
    group: 'วางแผนครอบครัว',
    rateText: '2,500 บาท/ราย (รวมค่ายาฝัง 1–2 หลอด และค่าหัตถการ)',
    estimatedRateBaht: 2500,
    allowedSex: '2',
    minAgeMonths: 144,
    maxAgeMonths: 719,
    specialConditionTag: 'none',
    eligibility: 'หญิงไทยทุกสิทธิ วัยรุ่นต่ำกว่า 20 ปี หรือหลังยุติการตั้งครรภ์/หลังคลอด',
    frequencyLimit: '1 ครั้ง ตามอายุการใช้งานของยาฝัง (3 หรือ 5 ปี)',
    icd10: ['Z300', 'Z301'],
    icd9cm: ['9923'],
    tmlt: ['-'],
    tmt: ['741120'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'drug', 'charge_item'],
    notes: 'ต้องลงรหัสวินิจฉัย Z301 / Z300 รหัสหัตถการฝังยาคุมกำเนิด 9923 และรหัสยา TMT ยาฝังคุมกำเนิดให้ครบถ้วน',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z301', rule: 'Z301 ใส่/ฝังอุปกรณ์คุมกำเนิด', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการฝังยาคุม', sampleValue: '9923', rule: 'ICD-9-CM 9923', critical: true },
      { field: 'drug[0].TMT_CODE', label: 'รหัสยาฝังคุมกำเนิด TMT', sampleValue: '741120', rule: 'ระบุรหัส TMT ตามชนิด 1 หรือ 2 หลอด', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103703551290', BIRTH: '2008-03-15', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230401', DATE_SERV: '2026-11-23', CLINIC: '0300' },
      diagnosis: [{ SEQ: 'NHSO256911230401', DIAGTYPE: '1', DIAGCODE: 'Z301' }],
      procedure: [{ SEQ: 'NHSO256911230401', PROCEDCODE: '9923' }],
      drug: [{ SEQ: 'NHSO256911230401', TMT_CODE: '741120', DRUG_NAME: 'Etonogestrel 68 mg Implant', AMOUNT: 1, UNIT: 'SET' }],
      charge_item: [{ SEQ: 'NHSO256911230401', ITEM_CODE: '30071', CSMBS_CODE: '31201', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 2500.0 }],
    },
  },
  {
    id: 'fp-oral-inject',
    nhsoCode: '30073',
    csmbsCode: '31205',
    name: 'บริการยาเม็ดคุมกำเนิดและยาฉีดคุมกำเนิด (DMPA)',
    group: 'วางแผนครอบครัว',
    rateText: 'ยาเม็ดคุมกำเนิด 60 บาท/ครั้ง · ยาฉีดคุมกำเนิด 100 บาท/เข็ม',
    estimatedRateBaht: 60,
    allowedSex: '2',
    minAgeMonths: 180,
    maxAgeMonths: 719,
    specialConditionTag: 'none',
    eligibility: 'หญิงไทยวัยเจริญพันธุ์ทุกสิทธิ (อายุ 15–59 ปี)',
    frequencyLimit: 'ยาเม็ดจ่ายครั้งละไม่เกิน 3 แผง · ยาฉีดทุก 12 สัปดาห์',
    icd10: ['Z304', 'Z305'],
    icd9cm: ['9929'],
    tmlt: ['-'],
    tmt: ['741050'],
    billgrcs: '03 / 12',
    codesys: 'TMT / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'drug', 'charge_item'],
    notes: 'แยกใช้ Z304 สำหรับการติดตาม/จ่ายยาคุมกำเนิดต่อเนื่อง และระบุหน่วยนับ CYCLE (แผง) หรือ VIAL (เข็ม)',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z304', rule: 'Z304 ติดตามการใช้ยาคุมกำเนิด', critical: true },
      { field: 'drug[0].TMT_CODE', label: 'รหัสยา TMT (ยาเม็ด/ยาฉีด)', sampleValue: '741050', rule: 'รหัสยาคุมกำเนิดตามประกาศ', critical: true },
      { field: 'drug[0].AMOUNT', label: 'จำนวนที่จ่าย', sampleValue: '3', rule: 'ไม่เกิน 3 แผงต่อ Visit', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103702991100', BIRTH: '2001-08-22', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230418', DATE_SERV: '2026-11-23', CLINIC: '0300' },
      diagnosis: [{ SEQ: 'NHSO256911230418', DIAGTYPE: '1', DIAGCODE: 'Z304' }],
      drug: [{ SEQ: 'NHSO256911230418', TMT_CODE: '741050', DRUG_NAME: 'Combined Oral Contraceptive', AMOUNT: 3, UNIT: 'CYCLE' }],
      charge_item: [{ SEQ: 'NHSO256911230418', ITEM_CODE: '30073', CSMBS_CODE: '31205', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 60.0 }],
    },
  },

  // 5. มะเร็งปากมดลูก
  {
    id: 'hpv-screening',
    nhsoCode: '30021',
    csmbsCode: '32402',
    name: 'การตรวจคัดกรองมะเร็งปากมดลูกด้วยวิธี HPV DNA Test',
    group: 'มะเร็งปากมดลูก',
    rateText: '420 บาท/ครั้ง (รวมค่าเก็บสิ่งส่งตรวจและค่า Lab)',
    estimatedRateBaht: 420,
    allowedSex: '2',
    minAgeMonths: 360,
    maxAgeMonths: 719,
    specialConditionTag: 'none',
    eligibility: 'หญิงไทยทุกสิทธิ อายุ 30–59 ปี (และ 15–29 ปีกรณีความเสี่ยงสูง)',
    frequencyLimit: '1 ครั้ง ทุก 5 ปี (ห้ามเบิกซ้ำในระบบภายใน 60 เดือน)',
    icd10: ['Z124'],
    icd9cm: ['9146'],
    tmlt: ['350120'],
    tmt: ['-'],
    billgrcs: '07',
    codesys: 'NHSO_PP / TMLT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'charge_item'],
    notes:
      'รองรับทั้งการตรวจโดยบุคลากร (Clinician-collected) และการเก็บตัวอย่างด้วยตนเอง (Self-sampling) ต้องบันทึกผลตรวจในแฟ้ม lab และห้ามเบิกซ้ำกับ VIA/Pap Smear ในรอบ 5 ปีเดียวกัน',
    formFields: [
      { field: 'personal.SEX', label: 'เพศผู้รับบริการ', sampleValue: '2', rule: 'ต้องเป็น 2 (หญิง) เท่านั้น', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z124', rule: 'Z124 การตรวจคัดกรองปากมดลูก', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัส TMLT (HPV DNA)', sampleValue: '350120', rule: 'ระบุรหัส TMLT ของ HPV DNA Test', critical: true },
      { field: 'lab[0].RESULT', label: 'ผลการตรวจ', sampleValue: 'Negative', rule: 'ระบุ Negative หรือ Positive Genotype', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100900512341', BIRTH: '1984-07-08', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230201', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911234410' },
      diagnosis: [{ SEQ: 'NHSO256911230201', DIAGTYPE: '1', DIAGCODE: 'Z124' }],
      lab: [{ SEQ: 'NHSO256911230201', TMLT_CODE: '350120', LAB_NAME: 'HPV DNA High-Risk Screening', RESULT: 'Negative' }],
      charge_item: [{ SEQ: 'NHSO256911230201', ITEM_CODE: '30021', CSMBS_CODE: '32402', CODESYS: 'NHSO_PP', BILLGRCS: '07', QTY: 1, AMOUNT: 420.0 }],
    },
  },
  {
    id: 'cervical-colposcopy',
    nhsoCode: '30024',
    csmbsCode: '56210',
    name: 'การส่องกล้องปากมดลูก (Colposcopy) และตัดชิ้นเนื้อตรวจกรณีผลคัดกรองผิดปกติ',
    group: 'มะเร็งปากมดลูก',
    rateText: '1,200 บาท/ครั้ง (ไม่รวมค่าตรวจพยาธิวิทยาเพิ่มเติม)',
    estimatedRateBaht: 1200,
    allowedSex: '2',
    minAgeMonths: 180,
    maxAgeMonths: 960,
    specialConditionTag: 'high_risk',
    eligibility: 'หญิงไทยที่ผลตรวจคัดกรอง HPV DNA / VIA / Pap Smear ผิดปกติ',
    frequencyLimit: 'ตามรอบการติดตามรักษาหลังพบผลผิดปกติ',
    icd10: ['R876', 'Z124'],
    icd9cm: ['7021'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '08',
    codesys: 'ICD9CM / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'charge_item'],
    notes: 'ต้องลงรหัสผลคัดกรองผิดปกติ R876 คู่กับรหัสหัตถการ 7021 (Colposcopy) ในแฟ้ม procedure',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'R876', rule: 'R876 ผลตรวจเซลล์วิทยาปากมดลูกผิดปกติ', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการ Colposcopy', sampleValue: '7021', rule: 'ICD-9-CM 7021', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100900512341', BIRTH: '1984-07-08', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230450', DATE_SERV: '2026-11-23', CLINIC: '0300' },
      diagnosis: [{ SEQ: 'NHSO256911230450', DIAGTYPE: '1', DIAGCODE: 'R876' }],
      procedure: [{ SEQ: 'NHSO256911230450', PROCEDCODE: '7021' }],
      charge_item: [{ SEQ: 'NHSO256911230450', ITEM_CODE: '30024', CSMBS_CODE: '56210', CODESYS: 'ICD9CM', BILLGRCS: '08', QTY: 1, AMOUNT: 1200.0 }],
    },
  },

  // 6. วัณโรค
  {
    id: 'ltbi-tb',
    nhsoCode: '30041',
    csmbsCode: '32612',
    name: 'การคัดกรองวัณโรคระยะแฝง (LTBI: IGRA / TST) และยาป้องกันวัณโรค',
    group: 'วัณโรค',
    rateText: 'IGRA 1,400 บาท/ครั้ง · ยาสูตร 3HP/INH ตาม TMT',
    estimatedRateBaht: 1400,
    allowedSex: 'all',
    minAgeMonths: 0,
    maxAgeMonths: 1200,
    specialConditionTag: 'tb_contact',
    eligibility: 'ผู้สัมผัสผู้ป่วยวัณโรคร่วมบ้าน ผู้ติดเชื้อ HIV ผู้ป่วยไตวายระยะสุดท้าย',
    frequencyLimit: '1 ครั้งต่อรอบการสัมผัสเสี่ยงหรือการประเมิน',
    icd10: ['Z111', 'Z201', 'R761'],
    icd9cm: ['-'],
    tmlt: ['320115'],
    tmt: ['710550'],
    billgrcs: '07',
    codesys: 'TMLT / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'drug', 'charge_item'],
    notes:
      'ต้องบันทึกรหัสกลุ่มเสี่ยง Z201 (สัมผัสวัณโรค) คู่กับ Z111 และลงผลตรวจ IGRA ในแฟ้ม lab ก่อนจึงจะเบิกยาป้องกันสูตร 3HP/INH ต่อเนื่องได้',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z111', rule: 'คัดกรองวัณโรค', critical: true },
      { field: 'diagnosis[1].DIAGCODE', label: 'รหัสสัมผัสโรค', sampleValue: 'Z201', rule: 'ประวัติสัมผัสวัณโรค', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสตรวจ IGRA (TMLT)', sampleValue: '320115', rule: 'Interferon-Gamma Release Assay', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1100501223344', BIRTH: '1991-06-11', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230508', DATE_SERV: '2026-11-23', CLINIC: '0100' },
      diagnosis: [
        { SEQ: 'NHSO256911230508', DIAGTYPE: '1', DIAGCODE: 'Z111' },
        { SEQ: 'NHSO256911230508', DIAGTYPE: '2', DIAGCODE: 'Z201' },
      ],
      lab: [{ SEQ: 'NHSO256911230508', TMLT_CODE: '320115', LAB_NAME: 'IGRA (QuantiFERON-TB)', RESULT: 'Positive' }],
      charge_item: [{ SEQ: 'NHSO256911230508', ITEM_CODE: '30041', CSMBS_CODE: '32612', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 1400.0 }],
    },
  },
  {
    id: 'tb-cxr-xpert',
    nhsoCode: '30043',
    csmbsCode: '36101',
    name: 'การคัดกรองวัณโรคปอดด้วยภาพถ่ายรังสีทรวงอก (CXR) และ Xpert MTB/RIF',
    group: 'วัณโรค',
    rateText: 'CXR 200 บาท · Xpert MTB/RIF 750 บาท',
    estimatedRateBaht: 200,
    allowedSex: 'all',
    minAgeMonths: 180,
    maxAgeMonths: 1200,
    specialConditionTag: 'high_risk',
    eligibility: 'ประชากร 7 กลุ่มเสี่ยงวัณโรค (ผู้สูงอายุ เบาหวาน ผู้ต้องขัง บุคลากรแพทย์)',
    frequencyLimit: 'ปีละ 1 ครั้ง (สำหรับกลุ่มเสี่ยงที่ไม่มีอาการ)',
    icd10: ['Z111', 'Z201'],
    icd9cm: ['8744'],
    tmlt: ['320120'],
    tmt: ['-'],
    billgrcs: '08 / 07',
    codesys: 'ICD9CM / TMLT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'lab', 'charge_item'],
    notes: 'ลงรหัสหัตถการ CXR 8744 ใน procedure และหากส่งเสมหะตรวจโมเลกุลให้ส่ง TMLT 320120 ในแฟ้ม lab',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z111', rule: 'Z111 คัดกรองวัณโรค', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการ CXR', sampleValue: '8744', rule: 'ICD-9-CM 8744', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสตรวจ Xpert MTB/RIF', sampleValue: '320120', rule: 'ระบุเมื่อส่งตรวจเสมหะเพิ่มเติม', critical: false },
    ],
    sampleJson: {
      personal: { CID: '3400100772211', BIRTH: '1960-04-02', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230520', DATE_SERV: '2026-11-23', CLINIC: '0100' },
      diagnosis: [{ SEQ: 'NHSO256911230520', DIAGTYPE: '1', DIAGCODE: 'Z111' }],
      procedure: [{ SEQ: 'NHSO256911230520', PROCEDCODE: '8744' }],
      charge_item: [{ SEQ: 'NHSO256911230520', ITEM_CODE: '30043', CSMBS_CODE: '36101', CODESYS: 'ICD9CM', BILLGRCS: '08', QTY: 1, AMOUNT: 200.0 }],
    },
  },

  // 7. วัคซีน
  {
    id: 'vaccine-pcv-flu',
    nhsoCode: '30031',
    csmbsCode: '31401',
    name: 'บริการวัคซีนป้องกันโรคไข้หวัดใหญ่ตามฤดูกาล (7 กลุ่มเสี่ยง)',
    group: 'วัคซีน',
    rateText: 'ค่าบริการฉีด 20–120 บาท + ค่าวัคซีนตามการจัดสรร',
    estimatedRateBaht: 120,
    allowedSex: 'all',
    minAgeMonths: 6,
    maxAgeMonths: 1200,
    specialConditionTag: 'high_risk',
    eligibility: 'ประชาชน 7 กลุ่มเสี่ยง (ผู้สูงอายุ ≥65 ปี, หญิงตั้งครรภ์, โรคเรื้อรัง 7 โรค)',
    frequencyLimit: 'ปีละ 1 ครั้ง (ช่วงรณรงค์ประจำปี)',
    icd10: ['Z251'],
    icd9cm: ['9952'],
    tmlt: ['-'],
    tmt: ['700215'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'drug', 'charge_item'],
    notes:
      'ต้องลงทั้งรหัสหัตถการการฉีดวัคซีน (ICD-9-CM 9952) และระบุรหัสวัคซีน TMT พร้อมเลข Lot No. เพื่อรองรับการตรวจสอบย้อนกลับด้านความปลอดภัย',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z251', rule: 'Z251 วัคซีนป้องกันไข้หวัดใหญ่', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการฉีดวัคซีน', sampleValue: '9952', rule: 'ICD-9-CM 9952', critical: true },
      { field: 'drug[0].TMT_CODE', label: 'รหัสวัคซีน TMT', sampleValue: '700215', rule: 'ระบุ Lot No. ในหมายเหตุยา', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3400100881204', BIRTH: '1958-01-20', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230412', DATE_SERV: '2026-11-23', CLINIC: '0100' },
      diagnosis: [{ SEQ: 'NHSO256911230412', DIAGTYPE: '1', DIAGCODE: 'Z251' }],
      procedure: [{ SEQ: 'NHSO256911230412', PROCEDCODE: '9952' }],
      drug: [{ SEQ: 'NHSO256911230412', TMT_CODE: '700215', DRUG_NAME: 'Influenza Vaccine 2026', LOT_NO: 'FLU2609A', AMOUNT: 1, UNIT: 'DOSE' }],
      charge_item: [{ SEQ: 'NHSO256911230412', ITEM_CODE: '30031', CSMBS_CODE: '31401', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 120.0 }],
    },
  },
  {
    id: 'vaccine-hpv-youth',
    nhsoCode: '30034',
    csmbsCode: '31409',
    name: 'บริการฉีดวัคซีนป้องกันเชื้อไวรัส HPV (เด็กนักเรียนหญิง ป.5 / หญิงอายุ 11–20 ปี)',
    group: 'วัคซีน',
    rateText: 'ค่าบริการฉีดวัคซีน 20–100 บาท + วัคซีนตามสิทธิ',
    estimatedRateBaht: 100,
    allowedSex: '2',
    minAgeMonths: 132,
    maxAgeMonths: 251,
    specialConditionTag: 'none',
    eligibility: 'หญิงไทยอายุ 11–20 ปี ที่ยังไม่เคยได้รับวัคซีนครบเกณฑ์',
    frequencyLimit: '1–2 เข็มตามสูตรวัคซีนที่ สปสช. กำหนด',
    icd10: ['Z258'],
    icd9cm: ['9955'],
    tmlt: ['-'],
    tmt: ['700390'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'drug', 'charge_item'],
    notes: 'ลงรหัส ICD-10 Z258 คู่กับหัตถการ 9955 และรหัสวัคซีน HPV (TMT) พร้อมเลข Lot No.',
    formFields: [
      { field: 'personal.SEX', label: 'เพศผู้รับบริการ', sampleValue: '2', rule: '2 = หญิง อายุ 11–20 ปี', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z258', rule: 'Z258 วัคซีนป้องกันไวรัสอื่น', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการฉีดวัคซีน', sampleValue: '9955', rule: 'ICD-9-CM 9955', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103704998811', BIRTH: '2015-04-10', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230488', DATE_SERV: '2026-11-23', CLINIC: '0400' },
      diagnosis: [{ SEQ: 'NHSO256911230488', DIAGTYPE: '1', DIAGCODE: 'Z258' }],
      procedure: [{ SEQ: 'NHSO256911230488', PROCEDCODE: '9955' }],
      drug: [{ SEQ: 'NHSO256911230488', TMT_CODE: '700390', DRUG_NAME: 'HPV Vaccine 9-Valent', LOT_NO: 'HPV2611C', AMOUNT: 1, UNIT: 'DOSE' }],
      charge_item: [{ SEQ: 'NHSO256911230488', ITEM_CODE: '30034', CSMBS_CODE: '31409', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 100.0 }],
    },
  },

  // 8. ตรวจสุขภาพและผู้สูงอายุ
  {
    id: 'ncd-dmht',
    nhsoCode: '30051',
    csmbsCode: '31501',
    name: 'คัดกรองโรคเบาหวาน ความดันโลหิตสูง และประเมินความเสี่ยงหัวใจและหลอดเลือด (CVD)',
    group: 'ตรวจสุขภาพและผู้สูงอายุ',
    rateText: '80 บาท/ครั้ง (รวมค่าตรวจระดับน้ำตาลในเลือด)',
    estimatedRateBaht: 80,
    allowedSex: 'all',
    minAgeMonths: 420,
    maxAgeMonths: 1200,
    specialConditionTag: 'none',
    eligibility: 'ประชาชนคนไทยอายุ 35 ปีขึ้นไป ที่ยังไม่เคยได้รับการวินิจฉัยเป็น DM/HT',
    frequencyLimit: 'ปีงบประมาณละ 1 ครั้ง',
    icd10: ['Z131', 'Z136'],
    icd9cm: ['-'],
    tmlt: ['301010'],
    tmt: ['-'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMLT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'charge_item'],
    notes:
      'ต้องส่งค่าความดันโลหิต (SBP/DBP) ในแฟ้ม opd และค่าระดับน้ำตาลในเลือดในแฟ้ม lab เพื่อใช้คำนวณผลการคัดกรองความเสี่ยง',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z131', rule: 'Z131 คัดกรองเบาหวาน / Z136 ความดัน', critical: true },
      { field: 'opd.SBP', label: 'ความดันโลหิตตัวบน (SBP)', sampleValue: '128', rule: 'ตัวเลข mmHg ห้ามเป็น 0', critical: true },
      { field: 'opd.DBP', label: 'ความดันโลหิตตัวล่าง (DBP)', sampleValue: '82', rule: 'ตัวเลข mmHg ห้ามเป็น 0', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสแล็บน้ำตาลในเลือด', sampleValue: '301010', rule: 'Fasting Blood Sugar / DTX', critical: false },
    ],
    sampleJson: {
      personal: { CID: '3101200456789', BIRTH: '1972-03-28', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230602', DATE_SERV: '2026-11-23', CLINIC: '0100', SBP: 128, DBP: 82 },
      diagnosis: [{ SEQ: 'NHSO256911230602', DIAGTYPE: '1', DIAGCODE: 'Z131' }],
      lab: [{ SEQ: 'NHSO256911230602', TMLT_CODE: '301010', LAB_NAME: 'Fasting Blood Glucose', RESULT: '96 mg/dL' }],
      charge_item: [{ SEQ: 'NHSO256911230602', ITEM_CODE: '30051', CSMBS_CODE: '31501', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 80.0 }],
    },
  },
  {
    id: 'dxa-osteoporosis',
    nhsoCode: '30061',
    csmbsCode: '36402',
    name: 'การตรวจคัดกรองความหนาแน่นมวลกระดูก (DXA Scan) ในผู้สูงอายุ',
    group: 'ตรวจสุขภาพและผู้สูงอายุ',
    rateText: '900 บาท/ครั้ง',
    estimatedRateBaht: 900,
    allowedSex: 'all',
    minAgeMonths: 780,
    maxAgeMonths: 1200,
    specialConditionTag: 'high_risk',
    eligibility: 'ผู้สูงอายุ 65 ปีขึ้นไป หรือหญิงวัยหมดประจำเดือนที่มีเกณฑ์เสี่ยงกระดูกพรุน',
    frequencyLimit: '1 ครั้ง ทุก 2 ปี (ตามดุลยพินิจแพทย์และเกณฑ์ความเสี่ยง)',
    icd10: ['Z138'],
    icd9cm: ['8898'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '08',
    codesys: 'ICD9CM / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'charge_item'],
    notes:
      'ต้องลงรหัสหัตถการ ICD-9-CM 8898 (Bone Mineral Density Studies) และส่งหลักฐานเกณฑ์ประเมินความเสี่ยง OSTA หรือประวัติกระดูกหักตามแนวทาง ฉบับ 1.8',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z138', rule: 'Z138 การตรวจคัดกรองเฉพาะ', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการ DXA', sampleValue: '8898', rule: 'ICD-9-CM 8898', critical: true },
      { field: 'charge_item[0].BILLGRCS', label: 'หมวดค่าบริการ', sampleValue: '08', rule: 'หมวดค่าตรวจทางรังสีวิทยา', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100200334512', BIRTH: '1957-10-05', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230715', DATE_SERV: '2026-11-23', CLINIC: '0100' },
      diagnosis: [{ SEQ: 'NHSO256911230715', DIAGTYPE: '1', DIAGCODE: 'Z138' }],
      procedure: [{ SEQ: 'NHSO256911230715', PROCEDCODE: '8898' }],
      charge_item: [{ SEQ: 'NHSO256911230715', ITEM_CODE: '30061', CSMBS_CODE: '36402', CODESYS: 'ICD9CM', BILLGRCS: '08', QTY: 1, AMOUNT: 900.0 }],
    },
  },
  {
    id: 'dental-anc-scaling',
    nhsoCode: '30031',
    csmbsCode: '33102',
    name: 'ตรวจสุขภาพช่องปากและขัดทำความสะอาดฟันในหญิงตั้งครรภ์',
    group: 'ฝากครรภ์และมารดา',
    rateText: '250 บาท/ครั้ง (ตลอดการตั้งครรภ์)',
    estimatedRateBaht: 250,
    allowedSex: '2',
    minAgeMonths: 144,
    maxAgeMonths: 660,
    specialConditionTag: 'pregnant',
    eligibility: 'หญิงตั้งครรภ์ทุกสิทธิที่ฝากครรภ์ในหน่วยบริการ',
    frequencyLimit: '1 ครั้ง ต่อการตั้งครรภ์ (ร่วมกับการตรวจ ANC)',
    icd10: ['Z012', 'Z348'],
    icd9cm: ['9654'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '12',
    codesys: 'NHSO_PP / ICD9CM',
    requiredDatasets: ['personal', 'opd', 'prenatal', 'diagnosis', 'procedure', 'charge_item'],
    notes:
      'ต้องลงรหัสวินิจฉัยหลัก Z012 (Dental examination) ร่วมกับ Z34x หรือแนบข้อมูล prenatal และหัตถการขัด/ขูดหินน้ำลาย ICD-9-CM 9654',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยตรวจช่องปาก', sampleValue: 'Z012', rule: 'Z012 ร่วมกับ Z348 ในการตั้งครรภ์', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'หัตถการทันตกรรม', sampleValue: '9654', rule: 'ICD-9-CM 9654 (ขูดหินน้ำลาย/ขัดฟัน)', critical: true },
      { field: 'prenatal.GA_WEEK', label: 'อายุครรภ์ (สัปดาห์)', sampleValue: '16', rule: 'ต้องแนบข้อมูล prenatal อ้างอิงครรภ์ปัจจุบัน', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103702441189', BIRTH: '1999-09-14', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230801', DATE_SERV: '2026-11-23', CLINIC: '0600', AUTHEN_CODE: 'AUTH6911230801' },
      prenatal: { SEQ: 'NHSO256911230801', PREGNANT_WOMEN_CID: '1103702441189', GRAVIDA: '2', GA_WEEK: '16', LMP: '2026-08-03', EDC: '2027-05-10' },
      diagnosis: [
        { SEQ: 'NHSO256911230801', DIAGTYPE: '1', DIAGCODE: 'Z012' },
        { SEQ: 'NHSO256911230801', DIAGTYPE: '2', DIAGCODE: 'Z348' },
      ],
      procedure: [{ SEQ: 'NHSO256911230801', PROCEDCODE: '9654' }],
      charge_item: [{ SEQ: 'NHSO256911230801', ITEM_CODE: '30031', CSMBS_CODE: '33102', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 250 }],
    },
  },
  {
    id: 'dental-child-fluoride',
    nhsoCode: '30032',
    csmbsCode: '33105',
    name: 'การเคลือบฟลูออไรด์วานิชป้องกันฟันผุในเด็ก (Fluoride Varnish)',
    group: 'ทารกและสุขภาพเด็ก',
    rateText: '100 บาท/ครั้ง',
    estimatedRateBaht: 100,
    allowedSex: 'all',
    minAgeMonths: 9,
    maxAgeMonths: 60,
    specialConditionTag: 'none',
    eligibility: 'เด็กอายุ 9 เดือน – 5 ปี (60 เดือน) ทุกสิทธิ',
    frequencyLimit: 'ไม่เกิน 2 ครั้ง/ปีงบประมาณ (ห่างกันอย่างน้อย 3-6 เดือน)',
    icd10: ['Z298', 'Z012'],
    icd9cm: ['9997'],
    tmlt: ['-'],
    tmt: ['738120'],
    billgrcs: '12',
    codesys: 'NHSO_PP / ICD9CM',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'charge_item'],
    notes:
      'รหัสหัตถการทันตกรรมป้องกันใช้ ICD-9-CM 9997 (หรือรหัสหัตถการเคลือบฟลูออไรด์ 2377010 ในระบบทันตกรรม) พร้อมตรวจสอบช่วงอายุ 9–60 เดือน ณ วันรับบริการ',
    formFields: [
      { field: 'personal.BIRTH', label: 'วันเกิดเด็ก (ค.ศ.)', sampleValue: '2024-06-10', rule: 'อายุต้องอยู่ระหว่าง 9–60 เดือน ณ DATE_SERV', critical: true },
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z298', rule: 'Z298 หรือ Z012 (ห้ามมีจุด)', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการเคลือบฟลูออไรด์', sampleValue: '9997', rule: 'ICD-9-CM 9997', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103704123456', BIRTH: '2024-06-10', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230812', DATE_SERV: '2026-11-23', CLINIC: '0600', AUTHEN_CODE: 'AUTH6911230812' },
      diagnosis: [{ SEQ: 'NHSO256911230812', DIAGTYPE: '1', DIAGCODE: 'Z298' }],
      procedure: [{ SEQ: 'NHSO256911230812', PROCEDCODE: '9997' }],
      charge_item: [{ SEQ: 'NHSO256911230812', ITEM_CODE: '30032', CSMBS_CODE: '33105', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 100 }],
    },
  },
  {
    id: 'vaccine-dt-anc',
    nhsoCode: '30042',
    csmbsCode: '31404',
    name: 'การให้วัคซีนคอตีบ-บาดทะยัก (dT) ในหญิงตั้งครรภ์และผู้ใหญ่',
    group: 'วัคซีน',
    rateText: '90 บาท/เข็ม',
    estimatedRateBaht: 90,
    allowedSex: 'all',
    minAgeMonths: 84,
    maxAgeMonths: 1200,
    specialConditionTag: 'none',
    eligibility: 'เด็กอายุ 7 ปีขึ้นไป ผู้ใหญ่ และหญิงตั้งครรภ์ตามเกณฑ์ EPI',
    frequencyLimit: 'ตามตารางการฉีด EPI (กระตุ้นทุก 10 ปี หรือตามเกณฑ์ ANC)',
    icd10: ['Z278', 'Z235'],
    icd9cm: ['9939'],
    tmlt: ['-'],
    tmt: ['701402'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'vaccine', 'charge_item'],
    notes:
      'ต้องส่งแฟ้ม vaccine[] พร้อม LOT_NO และ EXPIRE_DATE รูปแบบ ค.ศ. YYYY-MM-DD หากฉีดในหญิงตั้งครรภ์ให้แนบแฟ้ม prenatal ร่วมด้วย',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z278', rule: 'Z278 หรือ Z235', critical: true },
      { field: 'vaccine[0].VACCINE_CODE', label: 'รหัสวัคซีน EPI', sampleValue: '101', rule: 'รหัสวัคซีน dT มาตรฐาน (101)', critical: true },
      { field: 'vaccine[0].LOT_NO', label: 'เลข Lot วัคซีน', sampleValue: 'DT2611A', rule: 'ระบุ Lot No. จริงของขวดวัคซีน', critical: true },
      { field: 'vaccine[0].EXPIRE_DATE', label: 'วันหมดอายุ (ค.ศ.)', sampleValue: '2027-08-31', rule: 'YYYY-MM-DD (ค.ศ.) เท่านั้น', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103702441189', BIRTH: '1999-09-14', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230825', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911230825' },
      diagnosis: [{ SEQ: 'NHSO256911230825', DIAGTYPE: '1', DIAGCODE: 'Z278' }],
      vaccine: [{ SEQ: 'NHSO256911230825', VACCINE_CODE: '101', TMT_CODE: '701402', LOT_NO: 'DT2611A', EXPIRE_DATE: '2027-08-31' }],
      charge_item: [{ SEQ: 'NHSO256911230825', ITEM_CODE: '30042', CSMBS_CODE: '31404', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 90 }],
    },
  },
  {
    id: 'vaccine-flu-risk',
    nhsoCode: '30043',
    csmbsCode: '31408',
    name: 'บริการฉีดวัคซีนป้องกันโรคไข้หวัดใหญ่ตามฤดูกาล (7 กลุ่มเสี่ยง)',
    group: 'วัคซีน',
    rateText: '130 บาท/เข็ม (ค่าบริการ+วัคซีนตามโควตา)',
    estimatedRateBaht: 130,
    allowedSex: 'all',
    minAgeMonths: 6,
    maxAgeMonths: 1200,
    specialConditionTag: 'high_risk',
    eligibility: 'ประชาชน 7 กลุ่มเสี่ยง (หญิงตั้งครรภ์ 4 เดือนขึ้นไป, เด็ก 6 เดือน-2 ปี, โรคเรื้อรัง, อายุ >= 65 ปี)',
    frequencyLimit: '1 เข็ม/ปีงบประมาณ (ในช่วงรณรงค์ สปสช.)',
    icd10: ['Z251'],
    icd9cm: ['9952'],
    tmlt: ['-'],
    tmt: ['701915'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'vaccine', 'charge_item'],
    notes:
      'ต้องลงรหัสวินิจฉัยหลัก Z251 และระบุกลุ่มเสี่ยงจากโรคประจำตัวเป็นรหัสรอง (DIAGTYPE=2) หรือเกณฑ์อายุ >= 65 ปี ใน personal.BIRTH พร้อม LOT_NO และ EXPIRE_DATE',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z251', rule: 'Z251 Need for immunization against influenza', critical: true },
      { field: 'vaccine[0].VACCINE_CODE', label: 'รหัสวัคซีนไข้หวัดใหญ่', sampleValue: '815', rule: 'รหัส EPI 815', critical: true },
      { field: 'vaccine[0].LOT_NO', label: 'เลข Lot วัคซีน', sampleValue: 'FLU2609B', rule: 'บังคับระบุเลข Lot และวันหมดอายุ ค.ศ.', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100200334512', BIRTH: '1957-10-05', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230840', DATE_SERV: '2026-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911230840' },
      diagnosis: [{ SEQ: 'NHSO256911230840', DIAGTYPE: '1', DIAGCODE: 'Z251' }],
      vaccine: [{ SEQ: 'NHSO256911230840', VACCINE_CODE: '815', TMT_CODE: '701915', LOT_NO: 'FLU2609B', EXPIRE_DATE: '2027-06-30' }],
      charge_item: [{ SEQ: 'NHSO256911230840', ITEM_CODE: '30043', CSMBS_CODE: '31408', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 130 }],
    },
  },
  {
    id: 'tb-afb-xpert',
    nhsoCode: '30062',
    csmbsCode: '35214',
    name: 'ตรวจเสมหะ AFB และ Molecular Xpert MTB/RIF ค้นหาวัณโรคระยะเริ่มต้น',
    group: 'วัณโรค',
    rateText: '650 บาท/ครั้ง (Xpert MTB/RIF) / 120 บาท (AFB)',
    estimatedRateBaht: 650,
    allowedSex: 'all',
    minAgeMonths: 0,
    maxAgeMonths: 1200,
    specialConditionTag: 'tb_contact',
    eligibility: 'ผู้มีอาการสงสัยวัณโรค หรือผู้สัมผัสวัณโรคที่ผ่านการคัดกรอง CXR ผิดปกติ',
    frequencyLimit: 'ตามแนวทาง NTIP / แพทย์สั่งตรวจ',
    icd10: ['Z111', 'R91'],
    icd9cm: ['-'],
    tmlt: ['350412', '350410'],
    tmt: ['-'],
    billgrcs: '07',
    codesys: 'TMLT / NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'lab', 'charge_item'],
    notes:
      'ส่งรหัส TMLT 350412 (Xpert MTB/RIF) หรือ 350410 (AFB Smear) ในแฟ้ม lab[] พร้อม RESULT จริง (เช่น MTB Not Detected / Positive) และใช้ BILLGRCS = 07',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z111', rule: 'Z111 คัดกรองวัณโรค / R91 ผลเอกซเรย์ผิดปกติ', critical: true },
      { field: 'lab[0].TMLT_CODE', label: 'รหัสแล็บ TMLT', sampleValue: '350412', rule: '350412 (Xpert MTB/RIF) หรือ 350410 (AFB)', critical: true },
      { field: 'lab[0].RESULT', label: 'ผลตรวจเสมหะ', sampleValue: 'MTB Not Detected', rule: 'ห้ามเว้นว่าง', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100501992231', BIRTH: '1976-04-18', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230855', DATE_SERV: '2026-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911230855' },
      diagnosis: [{ SEQ: 'NHSO256911230855', DIAGTYPE: '1', DIAGCODE: 'Z111' }],
      lab: [{ SEQ: 'NHSO256911230855', TMLT_CODE: '350412', LAB_NAME: 'Xpert MTB/RIF', RESULT: 'MTB Not Detected' }],
      charge_item: [{ SEQ: 'NHSO256911230855', ITEM_CODE: '30062', CSMBS_CODE: '35214', CODESYS: 'TMLT', BILLGRCS: '07', QTY: 1, AMOUNT: 650 }],
    },
  },
  {
    id: 'tb-dot-visit',
    nhsoCode: '30063',
    csmbsCode: '31604',
    name: 'การกำกับการรับประทานยาวัณโรคโดยมีพี่เลี้ยง (DOT) รายเดือน',
    group: 'วัณโรค',
    rateText: '300 บาท/เดือน (ต่อเนื่องจนครบ 6 เดือน)',
    estimatedRateBaht: 300,
    allowedSex: 'all',
    minAgeMonths: 0,
    maxAgeMonths: 1200,
    specialConditionTag: 'tb_contact',
    eligibility: 'ผู้ป่วยวัณโรคปอดรายใหม่และกลับเป็นซ้ำที่ขึ้นทะเบียน NTIP และรับยาแบบ DOT',
    frequencyLimit: '1 ครั้ง/เดือน (สูงสุด 6 เดือน ตามระยะการรักษา)',
    icd10: ['A150', 'Z718'],
    icd9cm: ['-'],
    tmlt: ['-'],
    tmt: ['741102'],
    billgrcs: '12',
    codesys: 'NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'specialpp', 'charge_item'],
    notes:
      'ส่งรหัสวินิจฉัยหลัก A150 (หรือรหัสกลุ่มวัณโรคปอด) คู่กับ specialpp รหัสการติดตาม DOT เพื่อยืนยันการกินยาครบตามเกณฑ์ สปสช.',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'A150', rule: 'A150 วัณโรคปอดยืนยันผลตรวจ', critical: true },
      { field: 'specialpp[0].PPSPECIAL', label: 'รหัสกิจกรรม DOT', sampleValue: '1B91', rule: 'บันทึกกิจกรรมกำกับการกินยา DOT', critical: true },
      { field: 'charge_item[0].ITEM_CODE', label: 'รหัสบริการ PP', sampleValue: '30063', rule: '30063 · BILLGRCS = 12', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100501298766', BIRTH: '1976-04-18', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230870', DATE_SERV: '2026-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911230870' },
      diagnosis: [{ SEQ: 'NHSO256911230870', DIAGTYPE: '1', DIAGCODE: 'A150' }],
      specialpp: [{ SEQ: 'NHSO256911230870', PPSPECIAL: '1B91', SERVPLACE: '1' }],
      charge_item: [{ SEQ: 'NHSO256911230870', ITEM_CODE: '30063', CSMBS_CODE: '31604', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 300 }],
    },
  },
  // 23. คัดกรองโรคซึมเศร้าและสุขภาพจิต (2Q / 9Q)
  {
    id: 'mental-health-2q9q',
    nhsoCode: '30029',
    csmbsCode: '31522',
    name: 'คัดกรองภาวะซึมเศร้าและความเสี่ยงฆ่าตัวตาย (2Q / 9Q / 8Q)',
    group: 'คัดกรองและป้องกันโรค',
    rateText: '60 บาท/ครั้ง (ชุดคัดกรองสุขภาพจิตเชิงรุก/ในหน่วย)',
    estimatedRateBaht: 60,
    allowedSex: 'all',
    minAgeMonths: 180,
    maxAgeMonths: 1200,
    specialConditionTag: 'none',
    eligibility: 'ประชาชนไทยอายุ 15 ปีขึ้นไป ทุกสิทธิ (รวมกลุ่มเสี่ยงโรคเรื้อรังและหญิงตั้งครรภ์/หลังคลอด)',
    frequencyLimit: '1 ครั้ง/ปีงบประมาณ (หรือตามเกณฑ์ติดตาม)',
    icd10: ['Z133'],
    icd9cm: ['-'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '12',
    codesys: 'NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'specialpp', 'charge_item'],
    notes:
      'ส่งรหัสวินิจฉัยหลัก Z133 คู่กับรหัส PPSPECIAL กลุ่มสุขภาพจิต (เช่น 1B0282) ในแฟ้ม specialpp[] พร้อมระบุ SERVPLACE',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z133', rule: 'Z133 คัดกรองสุขภาพจิตและพฤติกรรม', critical: true },
      { field: 'specialpp[0].PPSPECIAL', label: 'รหัสคัดกรอง 2Q/9Q', sampleValue: '1B0282', rule: 'ระบุรหัส 1Bxx ให้ตรงระดับผลประเมิน', critical: true },
      { field: 'charge_item[0].ITEM_CODE', label: 'รหัสบริการ PP', sampleValue: '30029', rule: '30029 · BILLGRCS = 12', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100900512346', BIRTH: '1984-07-08', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230891', DATE_SERV: '2026-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911230891' },
      diagnosis: [{ SEQ: 'NHSO256911230891', DIAGTYPE: '1', DIAGCODE: 'Z133' }],
      specialpp: [{ SEQ: 'NHSO256911230891', PPSPECIAL: '1B0282', SERVPLACE: '1' }],
      charge_item: [{ SEQ: 'NHSO256911230891', ITEM_CODE: '30029', CSMBS_CODE: '31522', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 60 }],
    },
  },
  // 24. คัดกรองมะเร็งช่องปาก (Oral Cancer Screening)
  {
    id: 'oral-cancer-screen',
    nhsoCode: '30023',
    csmbsCode: '32501',
    name: 'ตรวจคัดกรองรอยโรคเสี่ยงมะเร็งช่องปาก (Oral Precancerous Screening)',
    group: 'คัดกรองและป้องกันโรค',
    rateText: '120 บาท/ครั้ง',
    estimatedRateBaht: 120,
    allowedSex: 'all',
    minAgeMonths: 480,
    maxAgeMonths: 1200,
    specialConditionTag: 'none',
    eligibility: 'ประชาชนไทยอายุ 40 ปีขึ้นไป ทุกสิทธิ (โดยเฉพาะผู้สูบบุหรี่/เคี้ยวหมาก/ดื่มสุรา)',
    frequencyLimit: '1 ครั้ง/ปีงบประมาณ',
    icd10: ['Z128', 'Z012'],
    icd9cm: ['8931'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '12',
    codesys: 'NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'charge_item'],
    notes:
      'ต้องลงรหัสวินิจฉัยหลัก Z128 และหัตถการตรวจช่องปาก 8931 ใน procedure[] โดยผู้ให้บริการต้องเป็นทันตแพทย์หรือทันตาภิบาลที่ขึ้นทะเบียน',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z128', rule: 'Z128 คัดกรองเนื้องอกเฉพาะตำแหน่ง', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการ', sampleValue: '8931', rule: '8931 Dental examination', critical: true },
      { field: 'charge_item[0].ITEM_CODE', label: 'รหัสบริการ PP', sampleValue: '30023', rule: '30023 · BILLGRCS = 12', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100501298766', BIRTH: '1970-02-19', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230904', DATE_SERV: '2026-11-23', CLINIC: '0500', AUTHEN_CODE: 'AUTH6911230904' },
      diagnosis: [{ SEQ: 'NHSO256911230904', DIAGTYPE: '1', DIAGCODE: 'Z128' }],
      procedure: [{ SEQ: 'NHSO256911230904', PROCEDCODE: '8931' }],
      charge_item: [{ SEQ: 'NHSO256911230904', ITEM_CODE: '30023', CSMBS_CODE: '32501', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 120 }],
    },
  },
  // 25. คัดกรองหัวใจพิการแต่กำเนิดชนิดรุนแรง (CCHD Pulse Oximetry)
  {
    id: 'child-cchd-screen',
    nhsoCode: '30003',
    csmbsCode: '32110',
    name: 'คัดกรองโรคหัวใจพิการแต่กำเนิดชนิดวิกฤตในทารกแรกเกิด (CCHD Pulse Oximetry)',
    group: 'ทารกและสุขภาพเด็ก',
    rateText: '100 บาท/ราย',
    estimatedRateBaht: 100,
    allowedSex: 'all',
    minAgeMonths: 0,
    maxAgeMonths: 1,
    specialConditionTag: 'none',
    eligibility: 'ทารกแรกเกิดอายุ 24–48 ชั่วโมง (ก่อนจำหน่ายจากโรงพยาบาล)',
    frequencyLimit: '1 ครั้งแรกเกิด',
    icd10: ['Z136'],
    icd9cm: ['8959'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '12',
    codesys: 'NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'charge_item'],
    notes:
      'ส่งผลวัด SpO2 มือขวาและเท้าพร้อมเชื่อม CID มารดาหากทารกยังไม่ได้แจ้งเกิด (ใช้เลขชั่วคราวตามเกณฑ์ สปสช.)',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z136', rule: 'Z136 คัดกรองโรคระบบหัวใจและหลอดเลือด', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการ', sampleValue: '8959', rule: '8959 Other nonoperative cardiac measurement', critical: true },
      { field: 'charge_item[0].ITEM_CODE', label: 'รหัสบริการ PP', sampleValue: '30003', rule: '30003 · BILLGRCS = 12', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1103703998129', BIRTH: '2026-11-21', SEX: '1', NATION: '099' },
      opd: { SEQ: 'NHSO256911230915', DATE_SERV: '2026-11-23', CLINIC: '0400', AUTHEN_CODE: 'AUTH6911230915' },
      diagnosis: [{ SEQ: 'NHSO256911230915', DIAGTYPE: '1', DIAGCODE: 'Z136' }],
      procedure: [{ SEQ: 'NHSO256911230915', PROCEDCODE: '8959' }],
      charge_item: [{ SEQ: 'NHSO256911230915', ITEM_CODE: '30003', CSMBS_CODE: '32110', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 100 }],
    },
  },
  // 26. บริการถุงยางอนามัยและให้คำปรึกษาป้องกันโรคติดต่อทางเพศสัมพันธ์
  {
    id: 'fp-condom-counsel',
    nhsoCode: '30075',
    csmbsCode: '31209',
    name: 'จ่ายถุงยางอนามัยและให้คำปรึกษาคุมกำเนิด/ป้องกัน STI (10 ชิ้น/ครั้ง)',
    group: 'วางแผนครอบครัว',
    rateText: '60 บาท/ครั้ง (รวมถุงยางอนามัย 10 ชิ้น)',
    estimatedRateBaht: 60,
    allowedSex: 'all',
    minAgeMonths: 180,
    maxAgeMonths: 720,
    specialConditionTag: 'none',
    eligibility: 'ประชากรวัยเจริญพันธุ์อายุ 15–59 ปี ทุกสิทธิ (ใช้บัตร ปชช. หรือ ThaiD ยืนยันตัวตน)',
    frequencyLimit: 'ไม่เกิน 1 ครั้ง/สัปดาห์ (สูงสุด 52 ครั้ง/ปี)',
    icd10: ['Z308', 'Z717'],
    icd9cm: ['-'],
    tmlt: ['-'],
    tmt: ['781020'],
    billgrcs: '12',
    codesys: 'NHSO_PP / TMT',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'drug', 'charge_item'],
    notes:
      'ต้องลงรหัสวินิจฉัยหลัก Z308 และส่งรหัสถุงยางอนามัย TMT พร้อม UNIT = PIECE จำนวน 10 ชิ้น และแนบ AUTHEN_CODE ทุกครั้ง',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z308', rule: 'Z308 การคุมกำเนิดวิธีอื่น', critical: true },
      { field: 'drug[0].TMT_CODE', label: 'รหัส TMT ถุงยางอนามัย', sampleValue: '781020', rule: 'ระบุรหัส TMT พร้อมจำนวน 10 PIECE', critical: true },
      { field: 'opd.AUTHEN_CODE', label: 'เลข Authen Code', sampleValue: 'AUTH6911230928', rule: 'บังคับปิดสิทธิทุกครั้ง', critical: true },
    ],
    sampleJson: {
      personal: { CID: '1101800774122', BIRTH: '2001-03-21', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230928', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911230928' },
      diagnosis: [{ SEQ: 'NHSO256911230928', DIAGTYPE: '1', DIAGCODE: 'Z308' }],
      drug: [{ SEQ: 'NHSO256911230928', TMT_CODE: '781020', AMOUNT: 10, UNIT: 'PIECE' }],
      charge_item: [{ SEQ: 'NHSO256911230928', ITEM_CODE: '30075', CSMBS_CODE: '31209', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 60 }],
    },
  },
  // 27. คัดกรองมะเร็งปากมดลูกวิธี VIA (Visual Inspection with Acetic Acid)
  {
    id: 'cervical-via-screen',
    nhsoCode: '30022',
    csmbsCode: '32404',
    name: 'ตรวจคัดกรองมะเร็งปากมดลูกด้วยน้ำส้มสายชู (VIA) ในพื้นที่เข้าถึง Lab ยาก',
    group: 'มะเร็งปากมดลูก',
    rateText: '150 บาท/ครั้ง',
    estimatedRateBaht: 150,
    allowedSex: '2',
    minAgeMonths: 360,
    maxAgeMonths: 540,
    specialConditionTag: 'none',
    eligibility: 'หญิงไทยอายุ 30–45 ปี ที่ยังไม่เคยตรวจ HPV DNA หรือ Pap Smear ในรอบ 5 ปี',
    frequencyLimit: '1 ครั้ง / 5 ปี (ห้ามเบิกซ้ำวันเดียวกับ 30021)',
    icd10: ['Z124'],
    icd9cm: ['8926'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '12',
    codesys: 'NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'procedure', 'charge_item'],
    notes:
      'ห้ามเบิกรหัส 30022 (VIA) ซ้ำใน Visit เดียวกันกับ 30021 (HPV DNA Test) มิฉะนั้นระบบจะ Reject ด้วยรหัสเบิกซ้ำคัดกรอง',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z124', rule: 'Z124 คัดกรองมะเร็งปากมดลูก', critical: true },
      { field: 'procedure[0].PROCEDCODE', label: 'รหัสหัตถการ', sampleValue: '8926', rule: '8926 Gynecological examination', critical: true },
      { field: 'charge_item[0].ITEM_CODE', label: 'รหัสบริการ PP', sampleValue: '30022', rule: '30022 · BILLGRCS = 12', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3100900512346', BIRTH: '1984-07-08', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230940', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911230940' },
      diagnosis: [{ SEQ: 'NHSO256911230940', DIAGTYPE: '1', DIAGCODE: 'Z124' }],
      procedure: [{ SEQ: 'NHSO256911230940', PROCEDCODE: '8926' }],
      charge_item: [{ SEQ: 'NHSO256911230940', ITEM_CODE: '30022', CSMBS_CODE: '32404', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 150 }],
    },
  },
  // 28. ประเมินความสามารถผู้สูงอายุ (Barthel ADL) และความเสี่ยงพลัดตกหกล้ม
  {
    id: 'elderly-adl-fall',
    nhsoCode: '30053',
    csmbsCode: '31512',
    name: 'คัดกรองผู้สูงอายุครบวงจร (Barthel ADL, สมองเสื่อม, พลัดตกหกล้ม TUGT)',
    group: 'ตรวจสุขภาพและผู้สูงอายุ',
    rateText: '120 บาท/ราย/ปี',
    estimatedRateBaht: 120,
    allowedSex: 'all',
    minAgeMonths: 720,
    maxAgeMonths: 1200,
    specialConditionTag: 'none',
    eligibility: 'ผู้สูงอายุไทยอายุ 60 ปีบริบูรณ์ขึ้นไป ทุกสิทธิ (ในหน่วยบริการหรือเชิงรุกชุมชน)',
    frequencyLimit: '1 ครั้ง/ปีงบประมาณ',
    icd10: ['Z000', 'Z138'],
    icd9cm: ['-'],
    tmlt: ['-'],
    tmt: ['-'],
    billgrcs: '12',
    codesys: 'NHSO_PP',
    requiredDatasets: ['personal', 'opd', 'diagnosis', 'specialpp', 'charge_item'],
    notes:
      'ต้องส่งผลคะแนนประเมิน ADL / Fall Risk ในแฟ้ม specialpp[] (เช่น 1B1201) และหากออกหน่วยเชิงรุกในชุมชนให้ระบุ SERVPLACE = 2',
    formFields: [
      { field: 'diagnosis[0].DIAGCODE', label: 'รหัสวินิจฉัยหลัก', sampleValue: 'Z000', rule: 'Z000 ตรวจสุขภาพทั่วไปผู้สูงอายุ', critical: true },
      { field: 'specialpp[0].PPSPECIAL', label: 'รหัสคัดกรองผู้สูงอายุ', sampleValue: '1B1201', rule: 'รหัส 1B12xx ผลประเมิน ADL/หกล้ม', critical: true },
      { field: 'specialpp[0].SERVPLACE', label: 'สถานที่บริการ', sampleValue: '2', rule: '1 = ในหน่วยบริการ, 2 = เชิงรุกชุมชน', critical: true },
    ],
    sampleJson: {
      personal: { CID: '3101200456789', BIRTH: '1960-03-28', SEX: '2', NATION: '099' },
      opd: { SEQ: 'NHSO256911230955', DATE_SERV: '2026-11-23', CLINIC: '0100', SBP: 126, DBP: 78, AUTHEN_CODE: 'AUTH6911230955' },
      diagnosis: [{ SEQ: 'NHSO256911230955', DIAGTYPE: '1', DIAGCODE: 'Z000' }],
      specialpp: [{ SEQ: 'NHSO256911230955', PPSPECIAL: '1B1201', SERVPLACE: '2' }],
      charge_item: [{ SEQ: 'NHSO256911230955', ITEM_CODE: '30053', CSMBS_CODE: '31512', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 120 }],
    },
  },
];

export const THIRTEEN_PLUS_DATASETS: ThirteenPlusDataset[] = [
  {
    id: 'personal',
    name: 'personal (PATIENT)',
    thaiName: 'ข้อมูลบุคคลและสิทธิผู้รับบริการ',
    purpose: 'ยืนยันตัวตนผู้รับบริการและคุณสมบัติตามกลุ่มอายุ/เพศ สำหรับการประมวลผลสิทธิ PP',
    whenRequired: 'บังคับส่งทุก Visit',
    commonPitfall: 'ใส่เลข CID มีขีดคั่น หรือส่งวันเกิดเป็นปี พ.ศ. (ระบบ 13Plus ใช้ปี ค.ศ. YYYY-MM-DD เท่านั้น)',
    fields: [
      { key: 'CID', type: 'string (13)', required: true, description: 'เลขประจำตัวประชาชน 13 หลัก', example: '1103701984512' },
      { key: 'BIRTH', type: 'date', required: true, description: 'วันเดือนปีเกิด (ค.ศ.)', example: '1997-04-12' },
      { key: 'SEX', type: 'string (1)', required: true, description: 'เพศ: 1 = ชาย, 2 = หญิง', example: '2' },
      { key: 'NATION', type: 'string (3)', required: true, description: 'รหัสสัญชาติ (099 = ไทย)', example: '099' },
    ],
  },
  {
    id: 'opd',
    name: 'opd (SERVICE)',
    thaiName: 'ข้อมูลการมารับบริการผู้ป่วยนอก',
    purpose: 'กำหนดจุดอ้างอิง Visit หลัก (SEQ) วันที่รับบริการ คลินิก และรหัสยืนยันตัวตน Authen Code',
    whenRequired: 'บังคับส่งทุก Visit',
    commonPitfall: 'SEQ ไม่ตรงกันระหว่างแฟ้ม opd กับแฟ้มลูก หรือลืมแนบ AUTHEN_CODE ในบริการที่ต้องปิดสิทธิ',
    fields: [
      { key: 'SEQ', type: 'string', required: true, description: 'รหัสลำดับ Visit เฉพาะของหน่วยบริการ', example: 'NHSO256911230015' },
      { key: 'DATE_SERV', type: 'date', required: true, description: 'วันที่มารับบริการ (YYYY-MM-DD)', example: '2026-11-23' },
      { key: 'CLINIC', type: 'string (4)', required: true, description: 'รหัสคลินิกที่ให้บริการ (เช่น 0300 สูติ-นรีเวช)', example: '0300' },
      { key: 'AUTHEN_CODE', type: 'string', required: false, description: 'รหัสยืนยันตัวตนจากระบบปิดสิทธิ สปสช.', example: 'AUTH6911239912' },
    ],
  },
  {
    id: 'prenatal',
    name: 'prenatal (PRENATAL)',
    thaiName: 'ข้อมูลการตั้งครรภ์และคู่สมรส',
    purpose: 'เก็บรายละเอียดอายุครรภ์ ลำดับครรภ์ และเชื่อมโยงเลขบัตรคู่สมรสในบริการฝากครรภ์/ธาลัสซีเมีย',
    whenRequired: 'บังคับเมื่อมีบริการ ANC หรือรหัส ICD-10 กลุ่ม Z34x / Z35x',
    commonPitfall: 'ส่งข้อมูลฝากครรภ์โดยไม่มีแฟ้ม prenatal หรือลืมกรอก HUSBAND_CID เมื่อเบิกคัดกรองคู่สมรส',
    fields: [
      { key: 'SEQ', type: 'string', required: true, description: 'รหัส Visit เชื่อมโยงกับ opd', example: 'NHSO256911230088' },
      { key: 'PREGNANT_WOMEN_CID', type: 'string (13)', required: true, description: 'เลขบัตรประชาชนหญิงตั้งครรภ์', example: '1103702441189' },
      { key: 'GRAVIDA', type: 'string', required: true, description: 'ลำดับครั้งที่ตั้งครรภ์', example: '2' },
      { key: 'HUSBAND_CID', type: 'string (13)', required: false, description: 'เลขบัตรประชาชนสามี/คู่ (เมื่อตรวจคู่)', example: '1103701122901' },
      { key: 'GA_WEEK', type: 'string', required: true, description: 'อายุครรภ์ (สัปดาห์)', example: '12' },
      { key: 'LMP / EDC', type: 'date', required: true, description: 'วันแรกประจำเดือนล่าสุด / วันกำหนดคลอด', example: '2026-08-27 / 2027-06-03' },
    ],
  },
  {
    id: 'diagnosis',
    name: 'diagnosis (DIAGNOSIS)',
    thaiName: 'ข้อมูลการวินิจฉัยโรค (ICD-10)',
    purpose: 'ระบุรหัสวินิจฉัยหลัก (Pdx) และรหัสร่วม (Sdx) เพื่อจับคู่เงื่อนไขการจ่ายตามกิจกรรม PP',
    whenRequired: 'บังคับส่งทุก Visit (อย่างน้อย 1 รายการที่ DIAGTYPE = 1)',
    commonPitfall: 'ใส่จุดทศนิยมในรหัส ICD-10 (เช่น Z39.0 แทนที่จะเป็น Z390) ทำให้ระบบจับคู่รหัสไม่พบ',
    fields: [
      { key: 'SEQ', type: 'string', required: true, description: 'รหัส Visit เชื่อมโยงกับ opd', example: 'NHSO256911230015' },
      { key: 'DIAGTYPE', type: 'string (1)', required: true, description: '1 = โรคหลัก (Pdx), 2 = โรคร่วม (Sdx)', example: '1' },
      { key: 'DIAGCODE', type: 'string', required: true, description: 'รหัสโรค ICD-10 แบบไม่มีจุด', example: 'Z390' },
    ],
  },
  {
    id: 'charge_item',
    name: 'charge_item (CHAD / CHA)',
    thaiName: 'รายละเอียดค่าบริการและรหัสกิจกรรม PP / CSMBS',
    purpose: 'ระบุรหัสกิจกรรม PP Fee Schedule รหัสกรมบัญชีกลาง (CSMBS) หมวดค่าบริการ (BILLGRCS) และระบบรหัส (CODESYS)',
    whenRequired: 'บังคับส่งทุก Visit ที่ต้องการขอเบิกค่าบริการ',
    commonPitfall: 'ใส่ BILLGRCS ไม่ตรงกับประเภทกิจกรรม หรือส่ง CODESYS ผิดหมวดระหว่าง TMLT กับ NHSO_PP',
    fields: [
      { key: 'ITEM_CODE', type: 'string', required: true, description: 'รหัสกิจกรรม PP หรือรหัสบริการ สปสช.', example: '30015' },
      { key: 'CSMBS_CODE', type: 'string', required: false, description: 'รหัสอ้างอิงกรมบัญชีกลาง (CSMBS)', example: '31105' },
      { key: 'CODESYS', type: 'string', required: true, description: 'ระบบรหัสอ้างอิง (NHSO_PP, TMLT, TMT, ICD9CM)', example: 'NHSO_PP' },
      { key: 'BILLGRCS', type: 'string', required: true, description: 'หมวดค่ารักษาพยาบาลมาตรฐานกรมบัญชีกลาง/สปสช.', example: '12' },
      { key: 'QTY / AMOUNT', type: 'number', required: true, description: 'จำนวนหน่วยและยอดเงินขอเบิก (บาท)', example: '1 / 150.00' },
    ],
  },
  {
    id: 'lab',
    name: 'lab (LAB)',
    thaiName: 'ข้อมูลผลตรวจทางห้องปฏิบัติการ (TMLT)',
    purpose: 'ส่งรหัสตรวจ Lab มาตรฐาน TMLT พร้อมผลลัพธ์สำหรับกิจกรรมคัดกรองและฝากครรภ์',
    whenRequired: 'บังคับเมื่อเบิกรายการคัดกรองที่ต้องใช้ผลแล็บ (FIT, HPV DNA, ธาลัสซีเมีย, IGRA, FBS)',
    commonPitfall: 'ส่งรหัส Lab ภายในโรงพยาบาลแทนที่จะ Mapping เป็นรหัส TMLT 6 หลักตามประกาศ สปสช.',
    fields: [
      { key: 'TMLT_CODE', type: 'string (6)', required: true, description: 'รหัสมาตรฐานห้องปฏิบัติการ TMLT', example: '350120' },
      { key: 'LAB_NAME', type: 'string', required: true, description: 'ชื่อรายการตรวจตาม TMLT', example: 'HPV DNA High-Risk Screening' },
      { key: 'RESULT', type: 'string', required: true, description: 'ผลตรวจ (Positive/Negative/ค่าตัวเลข)', example: 'Negative' },
    ],
  },
  {
    id: 'drug',
    name: 'drug (DRUG)',
    thaiName: 'ข้อมูลรายการยา วัคซีน และเวชภัณฑ์ (TMT)',
    purpose: 'ระบุรายการยาเสริมธาตุเหล็ก ยาคุมกำเนิด วัคซีน หรือยาป้องกันโรคที่เบิกจ่ายตามรหัส TMT',
    whenRequired: 'เมื่อมีการจ่ายยาหรือฉีดวัคซีนร่วมในกิจกรรม PP',
    commonPitfall: 'ใช้รหัสยา 24 หลักเก่าโดยไม่ส่งรหัส TMT (GPU/TPU) หรือระบุหน่วยนับไม่ตรงกับรายการยา',
    fields: [
      { key: 'TMT_CODE', type: 'string', required: true, description: 'รหัสยาและเวชภัณฑ์มาตรฐานไทย (TMT)', example: '737390' },
      { key: 'AMOUNT', type: 'number', required: true, description: 'จำนวนที่จ่าย', example: '30' },
      { key: 'UNIT', type: 'string', required: true, description: 'หน่วยนับมาตรฐาน (TAB, CYCLE, DOSE, BOTTLE)', example: 'TAB' },
      { key: 'LOT_NO', type: 'string', required: false, description: 'เลขรุ่นผลิต (บังคับสำหรับวัคซีน)', example: 'FLU2609A' },
    ],
  },
  {
    id: 'specialpp',
    name: 'specialpp (SPECIALPP)',
    thaiName: 'ข้อมูลบริการสร้างเสริมสุขภาพเฉพาะกลุ่ม',
    purpose: 'บันทึกกิจกรรมเชิงรุก คัดกรองพัฒนาการเด็ก (DSPM) และการเยี่ยมบ้าน/ให้คำปรึกษา',
    whenRequired: 'เมื่อให้บริการกลุ่มคัดกรองพัฒนาการ สุขภาพจิต และส่งเสริมสุขภาพชุมชน',
    commonPitfall: 'บันทึกรหัส PPSPECIAL ลงในแฟ้ม procedure แทนที่จะบันทึกในแฟ้ม specialpp',
    fields: [
      { key: 'PPSPECIAL', type: 'string', required: true, description: 'รหัสกิจกรรม PP พิเศษ (เช่น 1B21)', example: '1B21' },
      { key: 'SERVPLACE', type: 'string (1)', required: true, description: 'สถานที่บริการ: 1 = ในสถานบริการ, 2 = นอกสถานบริการ', example: '1' },
    ],
  },
];

export const CASE_STUDIES: CaseStudy[] = [
  {
    id: 'case-pnc-triferdine',
    code: 'CASE-01',
    title: 'หญิงหลังคลอดมาตรวจหลังคลอด 6 สัปดาห์ พร้อมรับยาไตรโฟรีน',
    category: 'ฝากครรภ์และมารดา',
    facilityType: 'รพ.สต. / คลินิกชุมชนอบอุ่น / โรงพยาบาลชุมชน',
    patientSummary: 'หญิงไทย อายุ 29 ปี คลอดบุตรมาแล้ว 40 วัน สิทธิบัตรทอง (UC) มารับบริการตรวจหลังคลอด',
    scenario:
      'แพทย์/พยาบาลประเมินแผลฝีเย็บ ตรวจมดลูก ให้คำแนะนำคุมกำเนิด และจ่ายยาเม็ดเสริมธาตุเหล็ก 3 ตัวยา (ไตรโฟรีน) จำนวน 30 เม็ด',
    correctCodes: [
      { label: 'รหัส PP / CSMBS', value: '30015 / CSMBS 31105' },
      { label: 'ICD-10 หลัก', value: 'Z390 (ดูแลและตรวจหลังคลอด)' },
      { label: 'รหัสยา TMT', value: '737390 (ไตรโฟรีน 3 ตัวยา · 30 เม็ด)' },
      { label: 'BILLGRCS / CODESYS', value: '12 / NHSO_PP' },
    ],
    stepsToFill: [
      'ตรวจสอบสิทธิและขอ Authen Code ในระบบ สปสช. โดยยืนยันว่าอยู่ในช่วง 42 วันหลังคลอด',
      'บันทึก Visit ใน opd และลงรหัสวินิจฉัยหลัก Z390 (ห้ามใส่จุดทศนิยม)',
      'เพิ่มรายการค่าบริการ 30015 (CSMBS 31105) ใน charge_item โดยเลือก CODESYS = NHSO_PP และ BILLGRCS = 12',
      'เพิ่มรายการยาใน drug โดยใช้รหัส TMT 737390 จำนวน 30 หน่วย TAB',
    ],
    commonRejectReason:
      'ระบบ Reject ด้วยข้อความ "ไม่พบรหัสยาในบัญชีเบิกจ่าย" หรือ "รหัสโรคผิดรูปแบบ" เนื่องจากส่งรหัสยา 24 หลักโดยไม่ Mapping TMT 737390 หรือส่ง Z39.0 มีจุด',
    fixSolution:
      'อัปเดต Drug Catalog ให้จับคู่ TMT 737390 และตั้งค่ากฎส่งออก 13Plus ให้ตัดจุดทศนิยมออกจาก ICD-10 ก่อนสร้าง JSON',
    jsonSnippet: `{
  "personal": { "CID": "1103701984511", "BIRTH": "1997-04-12", "SEX": "2", "NATION": "099" },
  "opd": { "SEQ": "NHSO256911230015", "DATE_SERV": "2026-11-23", "CLINIC": "0300", "AUTHEN_CODE": "AUTH6911230015" },
  "diagnosis": [{ "SEQ": "NHSO256911230015", "DIAGTYPE": "1", "DIAGCODE": "Z390" }],
  "charge_item": [{ "SEQ": "NHSO256911230015", "ITEM_CODE": "30015", "CSMBS_CODE": "31105", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1, "AMOUNT": 150 }],
  "drug": [{ "SEQ": "NHSO256911230015", "TMT_CODE": "737390", "AMOUNT": 30, "UNIT": "TAB" }]
}`,
    brokenJsonSnippet: `{
  "personal": { "CID": "1-1037-01984-51-1", "BIRTH": "2540-04-12", "SEX": "2" },
  "opd": { "SEQ": "NHSO256911230015", "DATE_SERV": "2569-11-23", "CLINIC": "0300" },
  "diagnosis": [{ "SEQ": "NHSO256911230015", "DIAGTYPE": "1", "DIAGCODE": "Z39.0" }],
  "charge_item": [{ "SEQ": "NHSO256911230015", "ITEM_CODE": "30015", "CODESYS": "", "BILLGRCS": "12", "QTY": 1 }],
  "drug": [{ "SEQ": "NHSO256911230015", "TMT_CODE": "", "AMOUNT": 30, "UNIT": "" }]
}`,
  },
  {
    id: 'case-anc-thalassemia',
    code: 'CASE-02',
    title: 'หญิงตั้งครรภ์ฝากครรภ์ครั้งแรก ตรวจคัดกรองธาลัสซีเมียพร้อมสามี',
    category: 'ฝากครรภ์และมารดา',
    facilityType: 'โรงพยาบาลทั่วไป / คลินิกฝากครรภ์ (ANC)',
    patientSummary: 'หญิงตั้งครรภ์อายุ 27 ปี ครรภ์ที่ 2 อายุครรภ์ 12 สัปดาห์ 4 วัน และสามีอายุ 30 ปี มารับบริการตรวจคัดกรองคู่',
    scenario:
      'หญิงตั้งครรภ์ผลคัดกรอง OF/DCIP เป็นบวก จึงต้องเจาะเลือดสามีเพื่อตรวจคัดกรอง OF/DCIP และส่งตรวจ Hb Typing ต่อเนื่องในวันเดียวกัน',
    correctCodes: [
      { label: 'รหัส PP / CSMBS', value: '30012 / CSMBS 31108' },
      { label: 'ICD-10 ภรรยา / สามี', value: 'Z348 (ภรรยา) / Z130 (สามี)' },
      { label: 'รหัสแล็บ TMLT', value: '300310 (OF/DCIP), 300325 (Hb Typing)' },
      { label: 'แฟ้มบังคับเฉพาะกิจ', value: 'prenatal พร้อมระบุ HUSBAND_CID' },
    ],
    stepsToFill: [
      'ฝั่งภรรยา: ส่ง opd + prenatal (GRAVIDA=2, GA_WEEK=12, LMP, EDC) + lab รหัส TMLT 300310',
      'ฝั่งสามี: สร้าง Visit แยกตาม CID ของสามี ลงวินิจฉัย Z130 และแนบข้อมูล prenatal อ้างอิง PREGNANT_WOMEN_CID ของภรรยาและ HUSBAND_CID ของสามี',
      'ระบุ BILLGRCS = 07 (ค่าตรวจ Lab) และ CODESYS = TMLT ใน charge_item',
    ],
    commonRejectReason:
      'Visit ของสามีถูก Reject ด้วยข้อผิดพลาด "เพศชายไม่เข้าเกณฑ์สิทธิ ANC" เพราะไม่ได้แนบความเชื่อมโยงกับเลขบัตรภรรยาใน prenatal',
    fixSolution:
      'แนบออบเจ็กต์ prenatal ที่มี PREGNANT_WOMEN_CID และ HUSBAND_CID ใน Payload ของสามี เพื่อให้ระบบตรวจสอบสิทธิคู่สมรสเชื่อมโยงได้',
    jsonSnippet: `{
  "personal": { "CID": "1103701122901", "BIRTH": "1996-02-19", "SEX": "1", "NATION": "099" },
  "opd": { "SEQ": "NHSO256911230102", "DATE_SERV": "2026-11-23", "CLINIC": "0300", "AUTHEN_CODE": "AUTH6911230102" },
  "prenatal": {
    "SEQ": "NHSO256911230102",
    "PREGNANT_WOMEN_CID": "1103702441180",
    "HUSBAND_CID": "1103701122901",
    "GRAVIDA": "2",
    "GA_WEEK": "12"
  },
  "diagnosis": [{ "SEQ": "NHSO256911230102", "DIAGTYPE": "1", "DIAGCODE": "Z130" }],
  "lab": [{ "SEQ": "NHSO256911230102", "TMLT_CODE": "300310", "RESULT": "Positive" }],
  "charge_item": [{ "SEQ": "NHSO256911230102", "ITEM_CODE": "30012", "CSMBS_CODE": "31103", "CODESYS": "NHSO_PP", "BILLGRCS": "07", "QTY": 1, "AMOUNT": 200 }]
}`,
    brokenJsonSnippet: `{
  "personal": { "CID": "1103701122901", "BIRTH": "1996-02-19", "SEX": "1" },
  "opd": { "SEQ": "NHSO256911230102", "DATE_SERV": "2026-11-23", "CLINIC": "0300" },
  "diagnosis": [{ "SEQ": "NHSO256911230102", "DIAGTYPE": "1", "DIAGCODE": "Z13.0" }],
  "lab": [{ "SEQ": "NHSO256911230102", "TMLT_CODE": "300310", "RESULT": "Positive" }],
  "charge_item": [{ "SEQ": "NHSO256911230102", "ITEM_CODE": "30012", "CODESYS": "NHSO_PP", "BILLGRCS": "07", "QTY": 1 }]
}`,
  },
  {
    id: 'case-hpv-dna',
    code: 'CASE-03',
    title: 'คัดกรองมะเร็งปากมดลูกด้วย HPV DNA Test ในหญิงอายุ 42 ปี สิทธิประกันสังคม',
    category: 'มะเร็งปากมดลูก',
    facilityType: 'หน่วยบริการปฐมภูมิ / โรงพยาบาลรัฐและเอกชนที่เข้าร่วม',
    patientSummary: 'หญิงไทยอายุ 42 ปี สิทธิประกันสังคม (ใช้สิทธิ PP ได้ฟรี) ยังไม่เคยตรวจคัดกรองภายใน 5 ปีที่ผ่านมา',
    scenario:
      'ผู้รับบริการเลือกเก็บสิ่งส่งตรวจด้วยตนเอง (Self-sampling) ที่คลินิกส่งเสริมสุขภาพ ผลตรวจ High-Risk HPV Negative',
    correctCodes: [
      { label: 'รหัส PP / CSMBS', value: '30021 / CSMBS 32402' },
      { label: 'ICD-10 หลัก', value: 'Z124' },
      { label: 'TMLT Lab', value: '350120' },
      { label: 'ช่วงอายุและรอบสิทธิ', value: 'อายุ 30–59 ปี · 1 ครั้ง / 5 ปี' },
    ],
    stepsToFill: [
      'ตรวจสอบประวัติการเบิกในระบบก่อน เพื่อยืนยันว่าไม่เคยตรวจ HPV DNA หรือ Pap Smear ภายใน 5 ปี',
      'บันทึก diagnosis หลักเป็น Z124 และส่งรหัส TMLT 350120 พร้อมผลตรวจในแฟ้ม lab',
      'กรอก charge_item ด้วยรหัส 30021, CSMBS 32402, CODESYS = NHSO_PP',
    ],
    commonRejectReason:
      'ถูกปฏิเสธด้วยข้อความ "รับบริการซ้ำในรอบ 5 ปี" หรือ "ไม่พบผลตรวจทางห้องปฏิบัติการประกอบการเบิก"',
    fixSolution:
      'เช็กสิทธิและประวัติการตรวจทุกครั้งก่อนเปิดบริการ (Pre-check) และรอผลแล็บออกก่อนจึงส่งชุดข้อมูล 13Plus เคลม',
    jsonSnippet: `{
  "personal": { "CID": "3100900512346", "BIRTH": "1984-07-08", "SEX": "2", "NATION": "099" },
  "opd": { "SEQ": "NHSO256911230201", "DATE_SERV": "2026-11-23", "CLINIC": "0300", "AUTHEN_CODE": "AUTH6911230201" },
  "diagnosis": [{ "SEQ": "NHSO256911230201", "DIAGTYPE": "1", "DIAGCODE": "Z124" }],
  "lab": [{ "SEQ": "NHSO256911230201", "TMLT_CODE": "350120", "RESULT": "Negative" }],
  "charge_item": [{ "SEQ": "NHSO256911230201", "ITEM_CODE": "30021", "CSMBS_CODE": "32402", "CODESYS": "NHSO_PP", "BILLGRCS": "07", "QTY": 1, "AMOUNT": 350 }]
}`,
    brokenJsonSnippet: `{
  "personal": { "CID": "3100900512346", "BIRTH": "1984-07-08", "SEX": "1" },
  "opd": { "SEQ": "NHSO256911230201", "DATE_SERV": "2026-11-23", "CLINIC": "0300" },
  "diagnosis": [{ "SEQ": "NHSO256911230201", "DIAGTYPE": "1", "DIAGCODE": "Z12.4" }],
  "lab": [{ "SEQ": "NHSO256911230201", "TMLT_CODE": "350120", "RESULT": "" }],
  "charge_item": [{ "SEQ": "NHSO256911230201", "ITEM_CODE": "30021", "CSMBS_CODE": "32402", "CODESYS": "NHSO_PP", "BILLGRCS": "07", "QTY": 1 }]
}`,
  },
  {
    id: 'case-child-dspm',
    code: 'CASE-04',
    title: 'ประเมินพัฒนาการเด็กอายุ 18 เดือน (DSPM) พร้อมจ่ายยาน้ำเสริมธาตุเหล็ก',
    category: 'ทารกและสุขภาพเด็ก',
    facilityType: 'คลินิกสุขภาพเด็กดี (WBC) / รพ.สต.',
    patientSummary: 'เด็กชายไทย อายุ 1 ปี 6 เดือน (18 เดือน) มารับวัคซีนและตรวจพัฒนาการตามนัด',
    scenario:
      'พยาบาลคัดกรองพัฒนาการทั้ง 5 ด้านพบสมวัย และจ่ายยาน้ำเสริมธาตุเหล็ก 1 ขวดเพื่อป้องกันภาวะโลหิตจางในเด็กปฐมวัย',
    correctCodes: [
      { label: 'รหัส PP / CSMBS', value: '30005 / CSMBS 31302' },
      { label: 'ICD-10 หลัก', value: 'Z001' },
      { label: 'SpecialPP', value: '1B21 (พัฒนาการสมวัย)' },
      { label: 'รหัสยา TMT', value: '737412 (ยาน้ำเสริมธาตุเหล็ก)' },
    ],
    stepsToFill: [
      'บันทึกวันที่เกิดใน personal ให้ถูกต้อง เพื่อให้ระบบคำนวณอายุเป็น 18 เดือนตรงตามเกณฑ์ DSPM',
      'ลง diagnosis หลักเป็น Z001 และบันทึกรหัสผลพัฒนาการ 1B21 ในแฟ้ม specialpp',
      'บันทึกการจ่ายยาน้ำเสริมธาตุเหล็กในแฟ้ม drug ใช้รหัส TMT 737412 จำนวน 1 BOTTLE',
    ],
    commonRejectReason:
      'ส่งรหัส 1B21 ลงในแฟ้ม procedure (หัตถการ) แทนที่จะส่งในแฟ้ม specialpp ทำให้ระบบตรวจไม่พบหลักฐานการประเมินพัฒนาการ',
    fixSolution:
      'แยกการ Mapping ใน HIS: หัตถการ ICD-9-CM ส่งเข้า procedure ส่วนรหัสคัดกรองพัฒนาการ 1Bxx ส่งเข้า specialpp',
    jsonSnippet: `{
  "personal": { "CID": "1103703998129", "BIRTH": "2025-05-15", "SEX": "1", "NATION": "099" },
  "opd": { "SEQ": "NHSO256911230310", "DATE_SERV": "2026-11-23", "CLINIC": "0400", "AUTHEN_CODE": "AUTH6911230310" },
  "diagnosis": [{ "SEQ": "NHSO256911230310", "DIAGTYPE": "1", "DIAGCODE": "Z001" }],
  "specialpp": [{ "SEQ": "NHSO256911230310", "PPSPECIAL": "1B21", "SERVPLACE": "1" }],
  "drug": [{ "SEQ": "NHSO256911230310", "TMT_CODE": "737412", "AMOUNT": 1, "UNIT": "BOTTLE" }],
  "charge_item": [{ "SEQ": "NHSO256911230310", "ITEM_CODE": "30005", "CSMBS_CODE": "31302", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1, "AMOUNT": 100 }]
}`,
    brokenJsonSnippet: `{
  "personal": { "CID": "1103703998129", "BIRTH": "2568-05-15", "SEX": "1" },
  "opd": { "SEQ": "NHSO256911230310", "DATE_SERV": "2026-11-23", "CLINIC": "0400" },
  "diagnosis": [{ "SEQ": "NHSO256911230310", "DIAGTYPE": "1", "DIAGCODE": "Z00.1" }],
  "procedure": [{ "SEQ": "NHSO256911230310", "PROCEDCODE": "1B21" }],
  "charge_item": [{ "SEQ": "NHSO256911230310", "ITEM_CODE": "30005", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1 }]
}`,
  },
  {
    id: 'case-error-fix',
    code: 'CASE-05',
    title: 'แนวทางแก้ไข Error ยอดฮิต (C-Error / Reject) ก่อนส่งเบิก 13Plus',
    category: 'ตรวจสุขภาพและผู้สูงอายุ',
    facilityType: 'ทุกหน่วยบริการและทีมพัฒนา HIS',
    patientSummary: 'กรณีศึกษาการตรวจสอบและแก้ไขข้อมูลที่ถูกปฏิเสธบ่อยที่สุดในรอบการส่งเบิก 13Plus ฉบับ 1.8',
    scenario:
      'หน่วยบริการส่งข้อมูลกลุ่มคัดกรองผู้สูงอายุและโรคเรื้อรัง 50 รายการ แต่ระบบตีกลับ C-Error 12 รายการ จากรูปแบบวันที่ รหัส BILLGRCS และข้อมูลซ้ำ',
    correctCodes: [
      { label: 'รูปแบบวันที่มาตรฐาน', value: 'YYYY-MM-DD (ปี ค.ศ. เท่านั้น)' },
      { label: 'หมวดค่ารักษา Lab', value: 'BILLGRCS = 07 · CODESYS = TMLT' },
      { label: 'หมวดบริการ PP', value: 'BILLGRCS = 12 · CODESYS = NHSO_PP' },
      { label: 'ความดันโลหิตคัดกรอง', value: 'ต้องส่งค่า SBP และ DBP > 0' },
    ],
    stepsToFill: [
      'ตรวจสอบ Error Log จาก Response ของ API create-std-data ว่ารายการใดติดฟิลด์ใด',
      'เปลี่ยนวันที่ พ.ศ. (เช่น 2569-11-23) ให้เป็น ค.ศ. (2026-11-23) ทุกฟิลด์',
      'ตรวจสอบรหัสคลินิก ความดันโลหิต และลบรายการที่มี SEQ ซ้ำกันในวันเดียวกันออกก่อน Re-send',
    ],
    commonRejectReason:
      'ส่งปี พ.ศ. ใน DATE_SERV, ส่งค่า BP เป็น 0/0 ในกิจกรรมคัดกรอง DM/HT, หรือส่ง SEQ ซ้ำกับข้อมูลที่เบิกผ่านไปแล้ว',
    fixSolution:
      'นำ JSON ไปตรวจในเครื่องมือ "ตัวตรวจสอบ JSON 13Plus" ด้านล่างเพื่อเช็กปี ค.ศ. จุดทศนิยมใน ICD-10 และความสอดคล้องของ SEQ อัตโนมัติ',
    jsonSnippet: `{
  "personal": { "CID": "3101200456789", "BIRTH": "1972-03-28", "SEX": "2", "NATION": "099" },
  "opd": { "SEQ": "NHSO256911230602", "DATE_SERV": "2026-11-23", "CLINIC": "0100", "SBP": 128, "DBP": 82, "AUTHEN_CODE": "AUTH6911230602" },
  "diagnosis": [{ "SEQ": "NHSO256911230602", "DIAGTYPE": "1", "DIAGCODE": "Z131" }],
  "charge_item": [{ "SEQ": "NHSO256911230602", "ITEM_CODE": "30051", "CSMBS_CODE": "31501", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1, "AMOUNT": 150 }]
}`,
    brokenJsonSnippet: `{
  "personal": { "CID": "3101200456780", "BIRTH": "1972-03-28", "SEX": "2" },
  "opd": { "SEQ": "NHSO256911230602", "DATE_SERV": "2569-11-23", "CLINIC": "0100", "SBP": 0, "DBP": 0 },
  "diagnosis": [{ "SEQ": "NHSO256911230609", "DIAGTYPE": "1", "DIAGCODE": "Z13.1" }],
  "charge_item": [{ "SEQ": "NHSO256911230602", "ITEM_CODE": "30051", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1 }]
}`,
  },
  {
    id: 'case-private-clinic-combo',
    code: 'CASE-06',
    title: 'คลินิกเวชกรรมเอกชน (คลินิกชุมชนอบอุ่น): จ่ายยาเม็ดคุมกำเนิดร่วมคัดกรอง HPV Self-Sampling',
    category: 'วางแผนครอบครัว',
    facilityType: 'คลินิกเอกชน / คลินิกชุมชนอบอุ่น / ร้านยาหน่วยบริการ',
    patientSummary: 'หญิงไทย อายุ 33 ปี สิทธิประกันสังคม มารับบริการวางแผนครอบครัวและตรวจคัดกรองมะเร็งปากมดลูกใน Visit เดียวกัน',
    scenario:
      'คลินิกเอกชนที่ขึ้นทะเบียน สปสช. ปิดสิทธิด้วยบัตรประชาชน (Authen Code) จากนั้นเก็บ HPV Self-Sampling และจ่ายยาเม็ดคุมกำเนิดชนิดฮอร์โมนรวม 3 แผงพร้อมกัน',
    correctCodes: [
      { label: 'รหัส PP หลัก / ร่วม', value: '30073 (ยาคุม) + 30021 (HPV DNA)' },
      { label: 'รหัส CSMBS', value: '31204 + 32402' },
      { label: 'ICD-10 หลัก / ร่วม', value: 'Z304 (DIAGTYPE=1) + Z124 (DIAGTYPE=2)' },
      { label: 'TMT ยา / TMLT Lab', value: 'TMT 738210 (3 CYCLE) · TMLT 350120' },
    ],
    stepsToFill: [
      'ขอ Authen Code ณ จุดบริการก่อนทุกครั้ง เพราะคลินิกเอกชนจะถูกตรวจสอบ AUTHEN_CODE เข้มงวดกว่าปกติ',
      'บันทึก diagnosis 2 รายการใน Visit เดียวกัน (Z304 เป็น Pdx และ Z124 เป็น Sdx) โดยใช้ SEQ เดียวกัน',
      'ส่ง charge_item แยก 2 บรรทัด: 30073 (BILLGRCS=12) และ 30021 (BILLGRCS=07) พร้อมแนบ lab และ drug ให้ครบ',
    ],
    commonRejectReason:
      'คลินิกเอกชนมักถูก Reject จากการไม่แนบ AUTHEN_CODE, ส่งใบประกอบวิชาชีพผู้สั่งไม่ครบ, หรือลืมส่งผล lab RESULT ของ HPV DNA ก่อนส่งเคลม',
    fixSolution:
      'รอผลตรวจจาก Lab เครือข่ายกลับมาลงใน lab[].RESULT ก่อนกดส่งออก Batch JSON 13Plus และตรวจสอบเลขใบประกอบวิชาชีพในระบบคลินิก',
    jsonSnippet: `{
  "personal": { "CID": "3100900512346", "BIRTH": "1993-08-14", "SEX": "2", "NATION": "099" },
  "opd": { "SEQ": "CLN256911230041", "DATE_SERV": "2026-11-23", "CLINIC": "0300", "AUTHEN_CODE": "AUTH6911234410" },
  "diagnosis": [
    { "SEQ": "CLN256911230041", "DIAGTYPE": "1", "DIAGCODE": "Z304" },
    { "SEQ": "CLN256911230041", "DIAGTYPE": "2", "DIAGCODE": "Z124" }
  ],
  "lab": [{ "SEQ": "CLN256911230041", "TMLT_CODE": "350120", "LAB_NAME": "HPV DNA Screening", "RESULT": "Negative" }],
  "drug": [{ "SEQ": "CLN256911230041", "TMT_CODE": "738210", "AMOUNT": 3, "UNIT": "CYCLE" }],
  "charge_item": [
    { "SEQ": "CLN256911230041", "ITEM_CODE": "30073", "CSMBS_CODE": "31204", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1, "AMOUNT": 120 },
    { "SEQ": "CLN256911230041", "ITEM_CODE": "30021", "CSMBS_CODE": "32402", "CODESYS": "NHSO_PP", "BILLGRCS": "07", "QTY": 1, "AMOUNT": 350 }
  ]
}`,
    brokenJsonSnippet: `{
  "personal": { "CID": "3100900512346", "BIRTH": "1993-08-14", "SEX": "2" },
  "opd": { "SEQ": "CLN256911230041", "DATE_SERV": "2026-11-23", "CLINIC": "0300" },
  "diagnosis": [{ "SEQ": "CLN256911230041", "DIAGTYPE": "2", "DIAGCODE": "Z30.4" }],
  "drug": [{ "SEQ": "CLN256911230041", "TMT_CODE": "", "AMOUNT": 3, "UNIT": "" }],
  "charge_item": [{ "SEQ": "CLN256911230041", "ITEM_CODE": "30073", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1 }]
}`,
  },
  {
    id: 'case-bma-outreach-elderly',
    code: 'CASE-07',
    title: 'ศูนย์บริการสาธารณสุข กทม.: ออกหน่วยเชิงรุกคัดกรองผู้สูงอายุ ADL + ฉีดวัคซีนไข้หวัดใหญ่',
    category: 'ตรวจสุขภาพและผู้สูงอายุ',
    facilityType: 'ศูนย์บริการสาธารณสุข กทม. (ศบส.) / หน่วยบริการเชิงรุกชุมชน',
    patientSummary: 'หญิงไทย อายุ 68 ปี ชุมชนเขตบางเขน กทม. เข้ารับการคัดกรองผู้สูงอายุเชิงรุกที่ลานกิจกรรมชุมชนพร้อมรับวัคซีนไข้หวัดใหญ่',
    scenario:
      'ทีมพยาบาลสาธารณสุข กทม. ออกหน่วยเคลื่อนที่ตรวจความดัน ประเมิน Barthel ADL / พลัดตกหกล้ม (SERVPLACE=2) และฉีดวัคซีนไข้หวัดใหญ่ 1 เข็มในวันเดียวกัน',
    correctCodes: [
      { label: 'รหัส PP หลัก / ร่วม', value: '30053 (ADL ผู้สูงอายุ) + 30043 (วัคซีน Flu)' },
      { label: 'รหัส CSMBS', value: '31512 + 31408' },
      { label: 'SpecialPP / Vaccine', value: '1B1201 (SERVPLACE=2) · EPI 815 + LOT_NO' },
      { label: 'SBP / DBP', value: 'ต้องบันทึกค่าจริง > 0 ใน opd' },
    ],
    stepsToFill: [
      'บันทึกวันที่รับบริการและ SBP/DBP จริงที่วัดได้ ณ จุดออกหน่วยชุมชน (ห้ามส่ง 0/0)',
      'ในแฟ้ม specialpp ระบุ PPSPECIAL = 1B1201 และตั้งค่า SERVPLACE = "2" เพื่อระบุว่าให้บริการนอกสถานบริการ',
      'ในแฟ้ม vaccine แนบ VACCINE_CODE = 815, TMT 701915, LOT_NO และ EXPIRE_DATE ปี ค.ศ. ให้ครบถ้วน',
    ],
    commonRejectReason:
      'ส่งบริการเชิงรุกโดยไม่ระบุ SERVPLACE = 2 หรือไม่ได้แนบเลข LOT_NO และ EXPIRE_DATE ของวัคซีนไข้หวัดใหญ่ ทำให้ระบบตีกลับเอกสารไม่สมบูรณ์',
    fixSolution:
      'ตั้งค่าแท็บออกหน่วยเชิงรุกใน HIS กทม. ให้ส่ง SERVPLACE = "2" อัตโนมัติ และบังคับกรอก LOT_NO วัคซีนก่อนปิด Visit',
    jsonSnippet: `{
  "personal": { "CID": "3101200456789", "BIRTH": "1958-06-15", "SEX": "2", "NATION": "099" },
  "opd": { "SEQ": "BMA256911230712", "DATE_SERV": "2026-11-23", "CLINIC": "0100", "SBP": 132, "DBP": 78, "AUTHEN_CODE": "AUTH6911237712" },
  "diagnosis": [
    { "SEQ": "BMA256911230712", "DIAGTYPE": "1", "DIAGCODE": "Z000" },
    { "SEQ": "BMA256911230712", "DIAGTYPE": "2", "DIAGCODE": "Z251" }
  ],
  "specialpp": [{ "SEQ": "BMA256911230712", "PPSPECIAL": "1B1201", "SERVPLACE": "2" }],
  "vaccine": [{ "SEQ": "BMA256911230712", "VACCINE_CODE": "815", "TMT_CODE": "701915", "LOT_NO": "FLU2611C", "EXPIRE_DATE": "2027-07-31" }],
  "charge_item": [
    { "SEQ": "BMA256911230712", "ITEM_CODE": "30053", "CSMBS_CODE": "31512", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1, "AMOUNT": 120 },
    { "SEQ": "BMA256911230712", "ITEM_CODE": "30043", "CSMBS_CODE": "31408", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1, "AMOUNT": 130 }
  ]
}`,
    brokenJsonSnippet: `{
  "personal": { "CID": "3101200456789", "BIRTH": "2008-06-15", "SEX": "2" },
  "opd": { "SEQ": "BMA256911230712", "DATE_SERV": "2026-11-23", "CLINIC": "0100" },
  "diagnosis": [{ "SEQ": "BMA256911230712", "DIAGTYPE": "1", "DIAGCODE": "Z00.0" }],
  "charge_item": [
    { "SEQ": "BMA256911230712", "ITEM_CODE": "30053", "CODESYS": "NHSO_PP", "BILLGRCS": "12", "QTY": 1 }
  ]
}`,
  },
];

export const JSON_VALIDATOR_PRESETS = {
  validAnc: {
    personal: { CID: '1103702441180', BIRTH: '1999-09-14', SEX: '2', NATION: '099' },
    opd: { SEQ: 'NHSO256911230088', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911238821' },
    prenatal: {
      SEQ: 'NHSO256911230088',
      PREGNANT_WOMEN_CID: '1103702441180',
      GRAVIDA: '2',
      GA_WEEK: '12',
      GA_DAY: '4',
      LMP: '2026-08-27',
      EDC: '2027-06-03',
    },
    diagnosis: [{ SEQ: 'NHSO256911230088', DIAGTYPE: '1', DIAGCODE: 'Z348' }],
    lab: [{ SEQ: 'NHSO256911230088', TMLT_CODE: '320010', LAB_NAME: 'Syphilis Screening', RESULT: 'Non-Reactive' }],
    charge_item: [{ SEQ: 'NHSO256911230088', ITEM_CODE: '30011', CSMBS_CODE: '31101', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 360.0 }],
  },
  brokenSample: {
    personal: { CID: '1-1037-01984-51-1', BIRTH: '2540-04-12', SEX: '2' },
    opd: { SEQ: 'NHSO256911230015', DATE_SERV: '2569-11-23', CLINIC: '0300' },
    diagnosis: [{ SEQ: 'NHSO256911230099', DIAGTYPE: '1', DIAGCODE: 'Z34.0' }],
    charge_item: [{ SEQ: 'NHSO256911230015', ITEM_CODE: '30011', CODESYS: '', BILLGRCS: '12', QTY: 1 }],
  },
};

export const NHSO_ERROR_CODES: NHSOErrorEntry[] = [
  {
    code: 'E-101',
    category: 'โครงสร้าง JSON',
    severity: 'API Error',
    systemMessage: 'Invalid date format or Buddhist Era year detected (DATE_SERV / BIRTH)',
    cause: 'ส่งวันที่เป็นปี พ.ศ. (เช่น 2569-11-23) หรือรูปแบบ DD/MM/YYYY แทนปี ค.ศ. YYYY-MM-DD',
    affectedField: 'personal.BIRTH, opd.DATE_SERV, prenatal.LMP',
    fixAction: 'แปลงปี พ.ศ. ลบ 543 ให้เป็น ค.ศ. ในรูปแบบ YYYY-MM-DD ก่อนสร้าง JSON Payload',
  },
  {
    code: 'E-102',
    category: 'ข้อมูลบุคคลและอายุ',
    severity: 'Reject',
    systemMessage: 'Invalid CID length or format (ต้องเป็นตัวเลข 13 หลัก)',
    cause: 'เลขประจำตัวประชาชนมีขีดคั่น ช่องว่าง หรือไม่ครบ 13 หลัก (Check Digit ไม่ผ่าน)',
    affectedField: 'personal.CID, prenatal.PREGNANT_WOMEN_CID',
    fixAction: 'ตัดเครื่องหมายขีด (-) และเว้นวรรคออกทั้งหมด ให้เหลือเฉพาะตัวเลข 13 หลัก',
  },
  {
    code: 'C-204',
    category: 'โครงสร้าง JSON',
    severity: 'C-Error',
    systemMessage: 'Missing prenatal dataset for pregnancy diagnosis (Z34x / Z35x)',
    cause: 'ลงรหัสวินิจฉัยฝากครรภ์ Z34x หรือ Z35x ใน diagnosis แต่ไม่ส่งออบเจ็กต์ prenatal แนบไปด้วย',
    affectedField: 'prenatal (GRAVIDA, GA_WEEK, LMP, EDC)',
    fixAction: 'ส่งโครงสร้าง prenatal ที่มี SEQ ตรงกับ opd พร้อมกรอกอายุครรภ์และวันกำหนดคลอดให้ครบ',
  },
  {
    code: 'C-208',
    category: 'เงื่อนไขสิทธิและเบิกซ้ำ',
    severity: 'C-Error',
    systemMessage: 'Male patient ineligible for ANC screening without HUSBAND_CID link',
    cause: 'ส่งเบิกตรวจคัดกรองธาลัสซีเมียในสามีโดยไม่มีการเชื่อมโยงเลขบัตรประชาชนภรรยา',
    affectedField: 'prenatal.PREGNANT_WOMEN_CID, prenatal.HUSBAND_CID',
    fixAction: 'แนบข้อมูล prenatal โดยระบุเลขบัตรภรรยาที่กำลังตั้งครรภ์และเลขบัตรสามีให้ชัดเจน',
  },
  {
    code: 'C-301',
    category: 'รหัสมาตรฐาน ICD/TMLT/TMT',
    severity: 'C-Error',
    systemMessage: 'ICD-10 code contains period or invalid format (e.g. Z39.0)',
    cause: 'รหัสวินิจฉัย ICD-10 มีจุดทศนิยมคั่น (เช่น Z39.0, Z34.8) ทำให้ระบบจับคู่รหัสไม่พบ',
    affectedField: 'diagnosis[].DIAGCODE',
    fixAction: 'ลบจุดทศนิยมออกจากรหัสโรคทั้งหมดก่อนส่ง เช่น Z390, Z348, Z124',
  },
  {
    code: 'C-315',
    category: 'โครงสร้าง JSON',
    severity: 'C-Error',
    systemMessage: 'Mismatched SEQ between opd and child datasets',
    cause: 'เลขลำดับรับบริการ (SEQ) ใน diagnosis, charge_item หรือ lab ไม่ตรงกับ opd.SEQ',
    affectedField: '*.SEQ',
    fixAction: 'ตรวจสอบตัวแปร SEQ ในโปรแกรม HIS ให้สร้างค่าเดียวและส่งเชื่อมตรงกันทุกแฟ้มใน Visit เดียวกัน',
  },
  {
    code: 'C-402',
    category: 'รหัสมาตรฐาน ICD/TMLT/TMT',
    severity: 'C-Error',
    systemMessage: 'Invalid TMLT code or missing lab RESULT for screening claim',
    cause: 'ใช้รหัสแล็บภายในโรงพยาบาลแทนรหัส TMLT 6 หลัก หรือส่งเบิกคัดกรองโดยยังไม่แนบผลตรวจ',
    affectedField: 'lab[].TMLT_CODE, lab[].RESULT',
    fixAction: 'จับคู่รหัส TMLT ตามประกาศ สปสช. ฉบับ 1.8 และรอให้มีผลตรวจ RESULT ก่อนส่งเบิก',
  },
  {
    code: 'C-410',
    category: 'รหัสมาตรฐาน ICD/TMLT/TMT',
    severity: 'Reject',
    systemMessage: 'Unmapped TMT drug code or invalid dispensing unit',
    cause: 'ส่งรหัสยา 24 หลักเก่าโดยไม่ Mapping รหัส TMT (เช่น ไตรโฟรีน TMT 737390) หรือหน่วยนับผิด',
    affectedField: 'drug[].TMT_CODE, drug[].UNIT',
    fixAction: 'อัปเดต Drug Catalog ให้ผูก TMT Code ระดับ GPU/TPU และใช้หน่วยมาตรฐาน เช่น TAB, BOTTLE, DOSE',
  },
  {
    code: 'C-501',
    category: 'เงื่อนไขสิทธิและเบิกซ้ำ',
    severity: 'Reject',
    systemMessage: 'Duplicate service within frequency cap period',
    cause: 'ผู้รับบริการเคยเบิกกิจกรรมเดียวกันไปแล้วในรอบสิทธิ (เช่น HPV DNA ใน 5 ปี, FIT Test ใน 2 ปี)',
    affectedField: 'charge_item[].ITEM_CODE',
    fixAction: 'ตรวจสอบประวัติการรับบริการผ่าน API ปิดสิทธิก่อนให้บริการทุกครั้ง (Pre-check)',
  },
  {
    code: 'C-509',
    category: 'ข้อมูลบุคคลและอายุ',
    severity: 'Reject',
    systemMessage: 'Patient age or sex does not meet PP activity criteria',
    cause: 'อายุ ณ วันรับบริการไม่อยู่ในช่วงเกณฑ์ (เช่น FIT Test นอกช่วง 50–70 ปี, HPV DNA นอกช่วง 30–59 ปี)',
    affectedField: 'personal.BIRTH, personal.SEX',
    fixAction: 'ใช้เครื่องมือคำนวณสิทธิและเช็กอายุในหน้านี้ตรวจสอบคุณสมบัติก่อนบันทึกกิจกรรม',
  },
  {
    code: 'C-601',
    category: 'API และ Authen',
    severity: 'C-Error',
    systemMessage: 'Missing AUTHEN_CODE or invalid service authentication',
    cause: 'ไม่ได้ขอเลข Authen Code ปิดสิทธิ ณ จุดบริการ หรือไม่ได้ส่งฟิลด์ AUTHEN_CODE มาใน opd',
    affectedField: 'opd.AUTHEN_CODE',
    fixAction: 'เชื่อมระบบขอ Authen Code (Smart Card / ThaiD) และบันทึกค่าลงใน opd.AUTHEN_CODE',
  },
  {
    code: 'C-701',
    category: 'รหัสมาตรฐาน ICD/TMLT/TMT',
    severity: 'C-Error',
    systemMessage: 'Invalid BILLGRCS or CODESYS mismatch in charge_item',
    cause: 'หมวดค่ารักษาพยาบาล BILLGRCS (เช่น 07, 08, 12) ไม่สอดคล้องกับระบบรหัส CODESYS',
    affectedField: 'charge_item[].BILLGRCS, charge_item[].CODESYS',
    fixAction: 'ค่าตรวจ Lab TMLT ให้ใช้ BILLGRCS=07, ค่าบริการ PP ใช้ BILLGRCS=12, รังสี/อัลตราซาวด์ใช้ BILLGRCS=08',
  },
  {
    code: 'API-401',
    category: 'API และ Authen',
    severity: 'API Error',
    systemMessage: 'Unauthorized: Invalid Bearer Token or x-sourceid-key signature',
    cause: 'Token หมดอายุ หรือการเข้ารหัส RSA-OAEP SHA-256 สำหรับ x-sourceid-key ไม่ตรงกับคีย์สภาพแวดล้อม (UAT/Prod)',
    affectedField: 'HTTP Header: Authorization, x-sourceid-key',
    fixAction: 'ขอ Access Token ใหม่และตรวจสอบ Public Key ของ สปสช. ให้ตรงกับ Environment ที่เรียกใช้งาน',
  },
];

export const LEGACY_43_TO_13PLUS_MAPPINGS: LegacyMappingEntry[] = [
  {
    id: 'map-person-cid',
    legacyFile: 'PERSON',
    legacyField: 'CID / PID',
    legacyFormat: 'เลข 13 หลัก หรือรหัสบุคคลภายในโรงพยาบาล (PID)',
    newDataset: 'personal',
    newField: 'CID',
    newFormat: 'String 13 หลัก (ห้ามมีขีดหรือช่องว่าง)',
    breakingChange: true,
    conversionRule: 'ใช้เลขบัตรประชาชน 13 หลักจริงเป็นหลักเชื่อมโยงแทน PID ภายในหน่วยบริการ',
  },
  {
    id: 'map-person-birth',
    legacyFile: 'PERSON',
    legacyField: 'BIRTH',
    legacyFormat: 'YYYYMMDD (พ.ศ. หรือ ค.ศ. แล้วแต่ HIS)',
    newDataset: 'personal',
    newField: 'BIRTH',
    newFormat: 'YYYY-MM-DD (ปี ค.ศ. เท่านั้น)',
    breakingChange: true,
    conversionRule: 'แปลงเป็น ISO ค.ศ. เช่น 25400412 → 1997-04-12 เพื่อใช้คำนวณเกณฑ์อายุสิทธิ PP',
  },
  {
    id: 'map-service-dateserv',
    legacyFile: 'SERVICE',
    legacyField: 'DATE_SERV',
    legacyFormat: 'YYYYMMDD (8 หลักไม่มีขีด)',
    newDataset: 'opd',
    newField: 'DATE_SERV',
    newFormat: 'YYYY-MM-DD (ปี ค.ศ. เท่านั้น)',
    breakingChange: true,
    conversionRule: 'แยกขีดคั่นกลางและตรวจสอบปี ค.ศ. เช่น 20261123 → 2026-11-23',
  },
  {
    id: 'map-service-seq',
    legacyFile: 'SERVICE',
    legacyField: 'SEQ',
    legacyFormat: 'เลขลำดับ Visit ในตาราง SERVICE',
    newDataset: 'opd + ทุกแฟ้มลูก',
    newField: 'SEQ',
    newFormat: 'String ไม่ซ้ำในวันเดียวกัน',
    breakingChange: false,
    conversionRule: 'ค่า SEQ ใน opd ต้องตรงกันทุกตัวอักษรกับ diagnosis, charge_item, lab, drug และ prenatal',
  },
  {
    id: 'map-service-authen',
    legacyFile: 'SERVICE',
    legacyField: 'ไม่มีใน 43 แฟ้ม (เดิม)',
    legacyFormat: 'เดิมแยกบันทึกในโปรแกรม NHSO Authen',
    newDataset: 'opd',
    newField: 'AUTHEN_CODE',
    newFormat: 'String จากระบบปิดสิทธิ สปสช.',
    breakingChange: true,
    conversionRule: 'ต้องแนบ AUTHEN_CODE มาใน opd ของ JSON 13Plus ทุก Visit ที่ขอเบิก PP Fee Schedule',
  },
  {
    id: 'map-service-bp',
    legacyFile: 'SERVICE',
    legacyField: 'SBP / DBP',
    legacyFormat: 'Number (0 หากไม่ได้วัด)',
    newDataset: 'opd',
    newField: 'SBP, DBP',
    newFormat: 'Integer > 0 สำหรับกิจกรรมคัดกรอง',
    breakingChange: true,
    conversionRule: 'กิจกรรมคัดกรอง DM/HT และผู้สูงอายุ ห้ามส่งความดันเป็น 0/0 ต้องส่งค่าจริงที่วัดได้',
  },
  {
    id: 'map-diag-code',
    legacyFile: 'DIAGNOSIS_OPD',
    legacyField: 'DIAGCODE',
    legacyFormat: 'ICD-10 (บาง HIS ส่งแบบมีจุด เช่น Z34.0)',
    newDataset: 'diagnosis[]',
    newField: 'DIAGCODE',
    newFormat: 'ICD-10 ห้ามมีจุดทศนิยม (เช่น Z340)',
    breakingChange: true,
    conversionRule: 'ตัดจุดทศนิยมออกทั้งหมดก่อนสร้าง JSON และต้องมี DIAGTYPE="1" อย่างน้อย 1 รายการ',
  },
  {
    id: 'map-proc-code',
    legacyFile: 'PROCEDURE_OPD',
    legacyField: 'PROCEDCODE',
    legacyFormat: 'ICD-9-CM 4 หลัก (มีหรือไม่มีจุด)',
    newDataset: 'procedure[] / charge_item[]',
    newField: 'PROCEDCODE / ITEM_CODE',
    newFormat: 'ICD-9-CM 4 หลัก ไม่มีจุด + รหัส PP',
    breakingChange: false,
    conversionRule: 'ส่งหัตถการทางคลินิกเข้า procedure[] และส่งรหัสเบิกชดเชย (300xx) เข้า charge_item[]',
  },
  {
    id: 'map-lab-tmlt',
    legacyFile: 'LABFU',
    legacyField: 'LABTEST + LABRESULT',
    legacyFormat: 'รหัสแล็บ 43 แฟ้ม / รหัสภายใน รพ.',
    newDataset: 'lab[] + charge_item[]',
    newField: 'TMLT_CODE, RESULT',
    newFormat: 'รหัส TMLT 6 หลัก + ผลตรวจ',
    breakingChange: true,
    conversionRule: 'ต้อง Map เป็นรหัส TMLT 6 หลัก (เช่น FIT 350105, HPV 350120) และแนบ RESULT เสมอ',
  },
  {
    id: 'map-drug-tmt',
    legacyFile: 'DRUG_OPD',
    legacyField: 'DIDSTD (รหัสยา 24 หลัก)',
    legacyFormat: '24 หลักมาตรฐานเดิม',
    newDataset: 'drug[]',
    newField: 'TMT_CODE, AMOUNT, UNIT',
    newFormat: 'รหัส TMT 6 หลัก (GPU/TPU)',
    breakingChange: true,
    conversionRule: 'เปลี่ยนจาก DIDSTD 24 หลักมาใช้รหัส TMT 6 หลัก (เช่น ไตรโฟรีน 737390) พร้อมหน่วยมาตรฐาน',
  },
  {
    id: 'map-charge-billgrcs',
    legacyFile: 'CHARGE_OPD',
    legacyField: 'CHARGEITEM (หมวด 1-17 เดิม)',
    legacyFormat: 'รหัสเบิก 43 แฟ้ม / e-Claim เดิม',
    newDataset: 'charge_item[]',
    newField: 'ITEM_CODE, CSMBS_CODE, CODESYS, BILLGRCS',
    newFormat: 'คู่รหัส PP + CSMBS + CODESYS + BILLGRCS',
    breakingChange: true,
    conversionRule: 'ระบุระบบรหัส CODESYS (NHSO_PP / TMLT / TMT) คู่กับหมวด BILLGRCS (12 / 07 / 08) และ CSMBS',
  },
  {
    id: 'map-anc-prenatal',
    legacyFile: 'ANC / PRENATAL',
    legacyField: 'GA, GRAVIDA, LMP, EDC',
    legacyFormat: 'แยกอยู่ 2 แฟ้ม (PRENATAL + ANC)',
    newDataset: 'prenatal',
    newField: 'PREGNANT_WOMEN_CID, GRAVIDA, GA_WEEK, LMP, EDC',
    newFormat: 'JSON Object รวม (บังคับเมื่อมี Z34x/Z35x)',
    breakingChange: true,
    conversionRule: 'รวมข้อมูลฝากครรภ์ไว้ในออบเจ็กต์ prenatal และใช้สำหรับเชื่อมสามีตรวจธาลัสซีเมียผ่าน HUSBAND_CID',
  },
  {
    id: 'map-epi-vaccine',
    legacyFile: 'EPI',
    legacyField: 'VACCINETYPE / VACCINEPLACE',
    legacyFormat: 'รหัสวัคซีน 3 หลัก (43 แฟ้ม)',
    newDataset: 'vaccine[]',
    newField: 'VACCINE_CODE, LOT_NO, EXPIRE_DATE',
    newFormat: 'รหัสวัคซีน + TMT + วันหมดอายุ ค.ศ.',
    breakingChange: true,
    conversionRule: 'เพิ่ม LOT_NO และวันหมดอายุรูปแบบ YYYY-MM-DD (ค.ศ.) เพื่อตรวจสอบการฉีดจริง',
  },
  {
    id: 'map-specialpp-code',
    legacyFile: 'SPECIALPP',
    legacyField: 'PPSPECIAL (1Bxx)',
    legacyFormat: 'รหัส 4 หลักในแฟ้ม SPECIALPP',
    newDataset: 'specialpp[]',
    newField: 'PPSPECIAL, SERVPLACE',
    newFormat: 'รหัส 1Bxx คู่กับ charge_item',
    breakingChange: false,
    conversionRule: 'ห้ามส่ง 1Bxx ใน procedure[]; ให้คงไว้ใน specialpp[] คู่กับรหัส 30005 ใน charge_item[]',
  },
];

export const BATCH_VALIDATION_SAMPLE: Array<Record<string, unknown>> = [
  {
    personal: { CID: '1103702441180', BIRTH: '1999-09-14', SEX: '2', NATION: '099' },
    opd: { SEQ: 'NHSO256911230088', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911238821' },
    prenatal: {
      SEQ: 'NHSO256911230088',
      PREGNANT_WOMEN_CID: '1103702441180',
      GRAVIDA: '2',
      GA_WEEK: '12',
      LMP: '2026-08-27',
      EDC: '2027-06-03',
    },
    diagnosis: [{ SEQ: 'NHSO256911230088', DIAGTYPE: '1', DIAGCODE: 'Z348' }],
    lab: [{ SEQ: 'NHSO256911230088', TMLT_CODE: '320010', RESULT: 'Non-Reactive' }],
    charge_item: [{ SEQ: 'NHSO256911230088', ITEM_CODE: '30011', CSMBS_CODE: '31101', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 360 }],
  },
  {
    personal: { CID: '1-1037-01984-51-1', BIRTH: '2540-04-12', SEX: '2' },
    opd: { SEQ: 'NHSO256911230015', DATE_SERV: '2569-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911230015' },
    diagnosis: [{ SEQ: 'NHSO256911230099', DIAGTYPE: '1', DIAGCODE: 'Z34.0' }],
    charge_item: [{ SEQ: 'NHSO256911230015', ITEM_CODE: '30011', CSMBS_CODE: '31101', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 360 }],
  },
  {
    personal: { CID: '3100900512346', BIRTH: '1984-07-08', SEX: '2' },
    opd: { SEQ: 'NHSO256911230201', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911230201' },
    diagnosis: [{ SEQ: 'NHSO256911230201', DIAGTYPE: '1', DIAGCODE: 'Z124' }],
    lab: [{ SEQ: 'NHSO256911230201', TMLT_CODE: '350120', RESULT: 'Negative' }],
    charge_item: [{ SEQ: 'NHSO256911230201', ITEM_CODE: '30021', CSMBS_CODE: '32402', CODESYS: 'NHSO_PP', BILLGRCS: '07', QTY: 1, AMOUNT: 350 }],
  },
  {
    personal: { CID: '3100501298766', BIRTH: '1965-02-19', SEX: '1' },
    opd: { SEQ: 'NHSO256911230412', DATE_SERV: '2026-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911230412' },
    diagnosis: [{ SEQ: 'NHSO256911230412', DIAGTYPE: '1', DIAGCODE: 'Z121' }],
    lab: [{ SEQ: 'NHSO256911230412', TMLT_CODE: '350105', RESULT: 'Negative' }],
    charge_item: [{ SEQ: 'NHSO256911230412', ITEM_CODE: '30025', CSMBS_CODE: '32208', CODESYS: 'NHSO_PP', BILLGRCS: '07', QTY: 1, AMOUNT: 90 }],
  },
  {
    personal: { CID: '1103702219983', BIRTH: '2541-11-02', SEX: '2' },
    opd: { SEQ: 'NHSO256911230455', DATE_SERV: '2026-11-23', CLINIC: '0300' },
    diagnosis: [{ SEQ: 'NHSO256911230455', DIAGTYPE: '1', DIAGCODE: 'Z39.0' }],
    drug: [{ SEQ: 'NHSO256911230455', TMT_CODE: '', AMOUNT: 30, UNIT: 'TAB' }],
    charge_item: [{ SEQ: 'NHSO256911230455', ITEM_CODE: '30015', CSMBS_CODE: '31105', CODESYS: '', BILLGRCS: '12', QTY: 1, AMOUNT: 200 }],
  },
  {
    personal: { CID: '1103703998129', BIRTH: '2025-05-15', SEX: '1' },
    opd: { SEQ: 'NHSO256911230310', DATE_SERV: '2026-11-23', CLINIC: '0400', AUTHEN_CODE: 'AUTH6911230310' },
    diagnosis: [{ SEQ: 'NHSO256911230310', DIAGTYPE: '1', DIAGCODE: 'Z001' }],
    specialpp: [{ SEQ: 'NHSO256911230310', PPSPECIAL: '1B21', SERVPLACE: '1' }],
    drug: [{ SEQ: 'NHSO256911230310', TMT_CODE: '737412', AMOUNT: 1, UNIT: 'BOTTLE' }],
    charge_item: [{ SEQ: 'NHSO256911230310', ITEM_CODE: '30005', CSMBS_CODE: '31302', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 100 }],
  },
  {
    personal: { CID: '2100800345610', BIRTH: '1970-08-30', SEX: '2' },
    opd: { SEQ: 'NHSO256911230502', DATE_SERV: '2569-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911230502' },
    diagnosis: [{ SEQ: 'NHSO256911230502', DIAGTYPE: '1', DIAGCODE: 'Z13.1' }],
    lab: [{ SEQ: 'NHSO256911230502', TMLT_CODE: '32210', RESULT: '' }],
    charge_item: [{ SEQ: 'NHSO256911230502', ITEM_CODE: '30051', CSMBS_CODE: '31501', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 150 }],
  },
  {
    personal: { CID: '1101800774122', BIRTH: '2001-03-21', SEX: '2' },
    opd: { SEQ: 'NHSO256911230618', DATE_SERV: '2026-11-23', CLINIC: '0300', AUTHEN_CODE: 'AUTH6911230618' },
    diagnosis: [{ SEQ: 'NHSO256911230618', DIAGTYPE: '1', DIAGCODE: 'Z301' }],
    procedure: [{ SEQ: 'NHSO256911230618', PROCEDCODE: '697' }],
    charge_item: [{ SEQ: 'NHSO256911230618', ITEM_CODE: '30071', CSMBS_CODE: '31201', CODESYS: 'NHSO_PP', BILLGRCS: '12', QTY: 1, AMOUNT: 2500 }],
  },
  {
    personal: { CID: '3100501298766', BIRTH: '1965-02-19', SEX: '1' },
    opd: { SEQ: 'NHSO256911230412', DATE_SERV: '2026-11-23', CLINIC: '0100', AUTHEN_CODE: 'AUTH6911230412' },
    diagnosis: [{ SEQ: 'NHSO256911230412', DIAGTYPE: '1', DIAGCODE: 'Z121' }],
    lab: [{ SEQ: 'NHSO256911230412', TMLT_CODE: '350105', RESULT: 'Negative' }],
    charge_item: [{ SEQ: 'NHSO256911230412', ITEM_CODE: '30025', CSMBS_CODE: '32208', CODESYS: 'NHSO_PP', BILLGRCS: '07', QTY: 1, AMOUNT: 90 }],
  },
];

export const CSMBS_TMLT_CROSSWALK: CsmbsTmltCrosswalkEntry[] = [
  {
    id: 'cw-anc-syph',
    nhsoCode: '30011',
    csmbsCode: '31101',
    tmltCode: '320010',
    category: 'ฝากครรภ์และมารดา',
    serviceName: 'ตรวจคัดกรองซิฟิลิส (RPR / VDRL) ในหญิงตั้งครรภ์',
    icd10Required: 'Z340 / Z348',
    billgrcs: '07',
    specimenOrCondition: 'Serum · แนบผล Reactive/Non-Reactive + แฟ้ม prenatal',
    rateNote: '100 บาท (รวมในชุดฝากครรภ์)',
  },
  {
    id: 'cw-anc-hiv',
    nhsoCode: '30011',
    csmbsCode: '31101',
    tmltCode: '320021',
    category: 'ฝากครรภ์และมารดา',
    serviceName: 'ตรวจคัดกรอง Anti-HIV หญิงตั้งครรภ์และคู่สมรส',
    icd10Required: 'Z340 / Z114',
    billgrcs: '07',
    specimenOrCondition: 'Blood · ต้องมี Consent และรายงานผลใน lab[].RESULT',
    rateNote: '140 บาท/ครั้ง',
  },
  {
    id: 'cw-anc-hbv',
    nhsoCode: '30011',
    csmbsCode: '31101',
    tmltCode: '320030',
    category: 'ฝากครรภ์และมารดา',
    serviceName: 'ตรวจคัดกรองไวรัสตับอักเสบบี (HBsAg) หญิงตั้งครรภ์',
    icd10Required: 'Z340 / Z348',
    billgrcs: '07',
    specimenOrCondition: 'Serum · ส่งผล Positive/Negative ทุกครั้ง',
    rateNote: '130 บาท/ครั้ง',
  },
  {
    id: 'cw-anc-thal-dcip',
    nhsoCode: '30012',
    csmbsCode: '31103',
    tmltCode: '310201',
    category: 'ฝากครรภ์และมารดา',
    serviceName: 'คัดกรองธาลัสซีเมีย DCIP (Dichlorophenol Indophenol)',
    icd10Required: 'Z130',
    billgrcs: '07',
    specimenOrCondition: 'EDTA Blood · คู่กับ OF/MCV (310202) และเชื่อมคู่สมรส',
    rateNote: '80 บาท (ชุดคัดกรอง 200 บาท)',
  },
  {
    id: 'cw-anc-thal-hbtyping',
    nhsoCode: '30013',
    csmbsCode: '35104',
    tmltCode: '310205',
    category: 'ฝากครรภ์และมารดา',
    serviceName: 'ตรวจยืนยัน Hb Typing ในคู่เสี่ยงธาลัสซีเมีย',
    icd10Required: 'Z130 / Z348',
    billgrcs: '07',
    specimenOrCondition: 'EDTA Blood · ใช้เมื่อ OF/DCIP ผลบวกเท่านั้น',
    rateNote: '350 บาท/ราย',
  },
  {
    id: 'cw-gdm-ogtt',
    nhsoCode: '30014',
    csmbsCode: '32112',
    tmltCode: '301015',
    category: 'ฝากครรภ์และมารดา',
    serviceName: 'ตรวจคัดกรองเบาหวานขณะตั้งครรภ์ (50g GCT / 100g OGTT)',
    icd10Required: 'Z348 / Z131',
    billgrcs: '07',
    specimenOrCondition: 'Fluoride Oxalate Plasma · อายุครรภ์ 24-28 สัปดาห์',
    rateNote: '160 บาท/ครั้ง',
  },
  {
    id: 'cw-fit-test',
    nhsoCode: '30025',
    csmbsCode: '32208',
    tmltCode: '350105',
    category: 'คัดกรองและป้องกันโรค',
    serviceName: 'ตรวจเลือดแฝงในอุจจาระ (FIT Test) มะเร็งลำไส้ใหญ่',
    icd10Required: 'Z121',
    billgrcs: '07',
    specimenOrCondition: 'Stool · อายุ 50–70 ปี ทุก 2 ปี',
    rateNote: '90 บาท/ครั้ง',
  },
  {
    id: 'cw-hbv-hcv-screen',
    nhsoCode: '30026',
    csmbsCode: '32215',
    tmltCode: '320042',
    category: 'คัดกรองและป้องกันโรค',
    serviceName: 'ตรวจคัดกรองไวรัสตับอักเสบซี (Anti-HCV) กลุ่มเป้าหมาย',
    icd10Required: 'Z115',
    billgrcs: '07',
    specimenOrCondition: 'Rapid Test / Serum · ประชากรเกิดก่อน พ.ศ. 2535',
    rateNote: '150 บาท/คน (1 ครั้งตลอดชีวิต)',
  },
  {
    id: 'cw-hpv-dna',
    nhsoCode: '30021',
    csmbsCode: '32402',
    tmltCode: '350120',
    category: 'มะเร็งปากมดลูก',
    serviceName: 'ตรวจคัดกรองมะเร็งปากมดลูก HPV DNA (Self-sampling / Clinician)',
    icd10Required: 'Z124',
    billgrcs: '07',
    specimenOrCondition: 'Cervical Swab · หญิงอายุ 30–59 ปี ทุก 5 ปี',
    rateNote: '350 บาท/ราย',
  },
  {
    id: 'cw-pap-lbc',
    nhsoCode: '30022',
    csmbsCode: '32401',
    tmltCode: '350112',
    category: 'มะเร็งปากมดลูก',
    serviceName: 'ตรวจเซลล์วิทยาปากมดลูก (Pap Smear / Liquid-Based Cytology)',
    icd10Required: 'Z124',
    billgrcs: '07',
    specimenOrCondition: 'LBC / Slide · กรณีไม่ตรวจ HPV DNA',
    rateNote: '150–250 บาท/ราย',
  },
  {
    id: 'cw-tsh-newborn',
    nhsoCode: '30001',
    csmbsCode: '32104',
    tmltCode: '321008',
    category: 'ทารกและสุขภาพเด็ก',
    serviceName: 'ตรวจคัดกรองภาวะพร่องไทรอยด์ฮอร์โมนแต่กำเนิด (TSH) และ PKU',
    icd10Required: 'Z132 / Z001',
    billgrcs: '07',
    specimenOrCondition: 'Dried Blood Spot (ส้นเท้าทารก >= 48 ชม.)',
    rateNote: '250 บาท/ราย',
  },
  {
    id: 'cw-tb-xpert',
    nhsoCode: '30062',
    csmbsCode: '35214',
    tmltCode: '350412',
    category: 'วัณโรค',
    serviceName: 'ตรวจอณูชีววิทยาวัณโรคดื้อยา (GeneXpert MTB/RIF)',
    icd10Required: 'Z111 / R91',
    billgrcs: '07',
    specimenOrCondition: 'Sputum · ผู้สงสัยวัณโรคหรือ CXR ผิดปกติ',
    rateNote: '650 บาท/ครั้ง',
  },
  {
    id: 'cw-tb-afb',
    nhsoCode: '30062',
    csmbsCode: '35210',
    tmltCode: '350410',
    category: 'วัณโรค',
    serviceName: 'ตรวจเสมหะย้อมสีทนกรด (AFB Smear Microscopy)',
    icd10Required: 'Z111 / A150',
    billgrcs: '07',
    specimenOrCondition: 'Sputum 2-3 ตัวอย่าง · รายงาน Grade/Negative',
    rateNote: '120 บาท/ครั้ง',
  },
  {
    id: 'cw-dm-fbs',
    nhsoCode: '30051',
    csmbsCode: '31501',
    tmltCode: '301010',
    category: 'ตรวจสุขภาพและผู้สูงอายุ',
    serviceName: 'ตรวจน้ำตาลในเลือด (Fasting Blood Glucose) คัดกรองเบาหวาน',
    icd10Required: 'Z131',
    billgrcs: '07',
    specimenOrCondition: 'Plasma / DTX · คู่กับการส่ง SBP/DBP > 0',
    rateNote: '40 บาท (ค่าตรวจ Lab)',
  },
];

export const FACILITY_PROFILES: FacilityProfileOption[] = [
  {
    id: 'rpst',
    label: 'รพ.สต. / สอน. (สถานีอนามัย)',
    shortLabel: 'รพ.สต. / สอน.',
    focusNote: 'เน้นงานฝากครรภ์ ANC, วัคซีนเด็ก/ผู้ใหญ่, พัฒนาการเด็ก DSPM, FIT Test และคัดกรองผู้สูงอายุ',
    recommendedActivities: ['anc-first', 'child-iron-dspm', 'fit-test-colon', 'vaccine-dt-anc', 'ncd-dmht'],
  },
  {
    id: 'hospital',
    label: 'รพช. / รพท. / รพศ. (โรงพยาบาล)',
    shortLabel: 'รพช. / รพท. / รพศ.',
    focusNote: 'ครอบคลุมตรวจแล็บยืนยัน Hb Typing, HPV DNA, Xpert MTB/RIF, ฝังยาคุม และ DXA Scan',
    recommendedActivities: ['anc-first', 'hpv-screening', 'fp-implant', 'tb-afb-xpert', 'dxa-osteoporosis'],
  },
  {
    id: 'clinic',
    label: 'คลินิกชุมชนอบอุ่น / หน่วยบริการปฐมภูมิ',
    shortLabel: 'คลินิกชุมชนอบอุ่น',
    focusNote: 'เน้นงานคัดกรอง Fee Schedule ปิดสิทธิ Authen Code ทุกครั้ง, ฝากครรภ์, หลังคลอด และยาคุมกำเนิด',
    recommendedActivities: ['pnc-postpartum', 'hpv-screening', 'fit-test-colon', 'dental-anc-scaling', 'vaccine-flu-risk'],
  },
  {
    id: 'developer',
    label: 'ทีมพัฒนา HIS / เวชระเบียน IT',
    shortLabel: 'ทีม HIS / IT',
    focusNote: 'เน้น Mapping 43 แฟ้ม → 13Plus JSON, ตรวจ Batch CSV/JSON, รหัส CSMBS/TMLT และเชื่อมต่อ API RSA-OAEP',
    recommendedActivities: ['anc-first', 'pnc-postpartum', 'hpv-screening', 'child-iron-dspm', 'tb-afb-xpert'],
  },
];

export const HIS_SQL_TEMPLATES: HisSqlTemplate[] = [
  {
    id: 'hosxp-anc-pp',
    hisSystem: 'HOSxP',
    title: 'ดึงข้อมูลผู้มารับบริการ ANC / PP พร้อมแปลงวันที่ ค.ศ. และตัดจุด ICD-10',
    description: 'สำหรับตรวจสอบและ Export Visit ฝากครรภ์หรือตรวจหลังคลอดจากตาราง ovst, patient, ovstdiag ใน HOSxP',
    sql: `SELECT
  REPLACE(p.cid, '-', '') AS CID,
  DATE_FORMAT(p.birthday, '%Y-%m-%d') AS BIRTH,
  IF(p.sex = '1', '1', '2') AS SEX,
  o.vn AS SEQ,
  DATE_FORMAT(o.vstdate, '%Y-%m-%d') AS DATE_SERV,
  REPLACE(d.icd10, '.', '') AS DIAGCODE,
  d.diagtype AS DIAGTYPE,
  o.pttype AS PTTYPE,
  vs.bps AS SBP,
  vs.bpd AS DBP
FROM ovst o
INNER JOIN patient p ON p.hn = o.hn
INNER JOIN ovstdiag d ON d.vn = o.vn
LEFT JOIN opdscreen vs ON vs.vn = o.vn
WHERE o.vstdate BETWEEN '2026-11-01' AND '2026-11-30'
  AND (d.icd10 LIKE 'Z34%' OR d.icd10 LIKE 'Z39%' OR d.icd10 LIKE 'Z12%')
  AND LENGTH(REPLACE(p.cid, '-', '')) = 13
ORDER BY o.vstdate DESC, o.vn;`,
  },
  {
    id: 'hosxp-lab-tmlt',
    hisSystem: 'HOSxP',
    title: 'ตรวจสอบรายการตรวจ Lab คัดกรอง PP ที่ยังไม่ได้ผูก TMLT 6 หลัก',
    description: 'ค้นหา Lab Order (เช่น HPV DNA, FIT Test, Xpert MTB/RIF) เพื่อจับคู่รหัส TMLT ก่อนส่ง API 13Plus',
    sql: `SELECT
  li.lab_items_code,
  li.lab_items_name,
  li.tmlt_code,
  COUNT(lo.lab_order_number) AS order_count
FROM lab_items li
LEFT JOIN lab_order lo ON lo.lab_items_code = li.lab_items_code
LEFT JOIN lab_head lh ON lh.lab_order_number = lo.lab_order_number
WHERE lh.order_date >= '2026-10-01'
  AND (li.tmlt_code IS NULL OR CHAR_LENGTH(TRIM(li.tmlt_code)) <> 6)
GROUP BY li.lab_items_code, li.lab_items_name, li.tmlt_code
ORDER BY order_count DESC;`,
  },
  {
    id: 'jhcis-pp-visit',
    hisSystem: 'JHCIS',
    title: 'ดึงVisit บริการส่งเสริมสุขภาพ PP (ANC / EPI / คัดกรอง) จากฐาน JHCIS',
    description: 'แปลงข้อมูลจากตาราง visit, person, visitdiag และ visitanc ให้อยู่ในรูปแบบมาตรฐาน ค.ศ. พร้อมนำเข้าตัวตรวจ Batch CSV',
    sql: `SELECT
  REPLACE(p.idcard, '-', '') AS CID,
  DATE_FORMAT(p.birth, '%Y-%m-%d') AS BIRTH,
  IF(p.sex = '1', '1', '2') AS SEX,
  CONCAT(v.pcucode, DATE_FORMAT(v.visitdate, '%Y%m%d'), LPAD(v.visitno, 6, '0')) AS SEQ,
  DATE_FORMAT(v.visitdate, '%Y-%m-%d') AS DATE_SERV,
  REPLACE(vd.diagcode, '.', '') AS DIAGCODE,
  v.pressure AS BP_RAW,
  DATE_FORMAT(anc.lmp, '%Y-%m-%d') AS LMP,
  anc.g AS GRAVIDA
FROM visit v
INNER JOIN person p ON p.pid = v.pid AND p.pcucodeperson = v.pcucodeperson
INNER JOIN visitdiag vd ON vd.visitno = v.visitno AND vd.pcucode = v.pcucode
LEFT JOIN visitanc anc ON anc.visitno = v.visitno AND anc.pcucode = v.pcucode
WHERE v.visitdate BETWEEN '2026-11-01' AND '2026-11-30'
  AND vd.dxtype = '01'
  AND (vd.diagcode LIKE 'Z34%' OR vd.diagcode LIKE 'Z12%' OR vd.diagcode LIKE 'Z001%');`,
  },
];

