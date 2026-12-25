import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  HardDrive,
  MessageSquare,
  Send,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  ClaimAuditRecord,
  ClaimTrackerStatus,
  RepRoundSummaryRecord,
} from '../services/workspaceSync';
import { downloadCsv } from '../utils/exportHelpers';
import { computeClaimSla } from '../utils/slaHelpers';
import AppealDraftModal from './AppealDraftModal';
import ClaimCommentsThread from './ClaimCommentsThread';
import RepReconcilePanel, { RepReconcileRow } from './RepReconcilePanel';

interface ClaimTrackerSectionProps {
  claims: ClaimAuditRecord[];
  isCloudSynced: boolean;
  syncScopeLabel: string;
  user?: User | null;
  activeTeamId?: string;
  onUpdateStatus: (
    claim: ClaimAuditRecord,
    nextStatus: ClaimTrackerStatus,
    resolutionNote: string
  ) => Promise<void>;
  onDeleteClaim: (id: string) => Promise<void>;
  onLoadPayloadToValidator: (payloadJson: string) => void;
  onQueueRepRows?: (rows: RepReconcileRow[]) => Promise<number>;
  onSaveRepRound?: (
    round: Omit<RepRoundSummaryRecord, 'id' | 'savedByUid' | 'savedByName' | 'updatedAtIso'>
  ) => Promise<void> | void;
  onAskChatbot?: (prompt: string) => void;
  requestedTrackerTab?: 'queue' | 'rep' | null;
  onConsumeRequestedTab?: () => void;
  hcode?: string;
  facilityLabel?: string;
  isReadOnlyViewer?: boolean;
}

const STATUS_META: Record<
  ClaimTrackerStatus,
  { label: string; badgeClass: string }
> = {
  pending_fix: {
    label: 'ค้างแก้ไข (Reject Risk)',
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
  },
  ready_to_send: {
    label: 'แก้ไขพร้อมส่ง',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  submitted_uat: {
    label: 'ทดสอบส่ง UAT แล้ว',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  resolved: {
    label: 'ปิดงานเรียบร้อย',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export default function ClaimTrackerSection({
  claims,
  isCloudSynced,
  syncScopeLabel,
  user = null,
  activeTeamId = '',
  onUpdateStatus,
  onDeleteClaim,
  onLoadPayloadToValidator,
  onQueueRepRows,
  onSaveRepRound,
  onAskChatbot,
  requestedTrackerTab,
  onConsumeRequestedTab,
  hcode = '',
  facilityLabel = 'หน่วยบริการ',
  isReadOnlyViewer = false,
}: ClaimTrackerSectionProps) {
  const [trackerTab, setTrackerTab] = useState<'queue' | 'rep'>('queue');
  const [filterStatus, setFilterStatus] = useState<'all' | 'sla_urgent' | ClaimTrackerStatus>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedCommentsId, setExpandedCommentsId] = useState<string | null>(null);
  const [appealClaim, setAppealClaim] = useState<ClaimAuditRecord | null>(null);

  useEffect(() => {
    if (requestedTrackerTab) {
      setTrackerTab(requestedTrackerTab);
      onConsumeRequestedTab?.();
    }
  }, [requestedTrackerTab, onConsumeRequestedTab]);

  const enrichedClaims = useMemo(() => {
    return claims.map((c) => ({ claim: c, sla: computeClaimSla(c) }));
  }, [claims]);

  const counts = useMemo(() => {
    const overdue = enrichedClaims.filter((x) => x.sla.level === 'overdue');
    const urgent = enrichedClaims.filter((x) => x.sla.level === 'urgent');
    const atRiskBaht = [...overdue, ...urgent].reduce(
      (s, x) => s + (Number.isFinite(x.claim.estimatedBaht) ? x.claim.estimatedBaht : 0),
      0
    );
    return {
      all: claims.length,
      sla_urgent: overdue.length + urgent.length,
      sla_overdue: overdue.length,
      sla_due_soon: urgent.length,
      atRiskBaht,
      pending_fix: claims.filter((c) => c.status === 'pending_fix').length,
      ready_to_send: claims.filter((c) => c.status === 'ready_to_send').length,
      submitted_uat: claims.filter((c) => c.status === 'submitted_uat').length,
      resolved: claims.filter((c) => c.status === 'resolved').length,
    };
  }, [claims, enrichedClaims]);

  const filteredClaims = useMemo(() => {
    if (filterStatus === 'all') return enrichedClaims;
    if (filterStatus === 'sla_urgent') {
      return enrichedClaims.filter(
        (x) => x.sla.level === 'overdue' || x.sla.level === 'urgent'
      );
    }
    return enrichedClaims.filter((x) => x.claim.status === filterStatus);
  }, [enrichedClaims, filterStatus]);

  function handleExportCsv() {
    const headers = [
      'SEQ',
      'CID (ปกปิด)',
      'วันที่รับบริการ',
      'รหัส PP',
      'ICD-10',
      'สถานะติดตาม',
      'สถานะ SLA',
      'จำนวน Error',
      'ยอดเงิน (บาท)',
      'สรุปผลตรวจ',
      'บันทึกการแก้ไข',
      'ผู้บันทึก/แก้ไขล่าสุด',
    ];
    const rows = filteredClaims.map(({ claim: c, sla }) => [
      c.seq,
      c.cidMasked,
      c.dateServ,
      c.activityCode,
      c.diagCode,
      STATUS_META[c.status].label,
      sla.label,
      c.errorCount,
      c.estimatedBaht,
      c.summary,
      c.resolutionNote,
      c.resolvedByName || c.createdByName,
    ]);
    downloadCsv('13plus-reject-follow-up.csv', headers, rows);
  }

  async function commitUpdate(
    claim: ClaimAuditRecord,
    nextStatus: ClaimTrackerStatus,
    note: string
  ) {
    setBusyId(claim.id);
    try {
      await onUpdateStatus(claim, nextStatus, note);
      setEditingNoteId(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="tracker" className="py-12 lg:py-16 border-b border-slate-200 bg-[#F8FAFB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#06444E] tracking-wide mb-2">
              04.5 ประวัติตรวจไฟล์และคิวติดตามแก้ Reject
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              ติดตามรายการค้างแก้ไข 13Plus และบันทึกผลการแก้ Reject
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
              บันทึกรายการที่ตรวจพบข้อผิดพลาดจากตัวตรวจสอบ JSON หรือ Sandbox API มาติดตามสถานะการแก้ไขใน HIS ร่วมกันได้ทั้งในเครื่องและ Cloud
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="inline-flex p-1 bg-white rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setTrackerTab('queue')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  trackerTab === 'queue'
                    ? 'bg-[#06444E] text-white font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                <span>คิวแก้ Reject ({counts.all})</span>
              </button>
              <button
                type="button"
                onClick={() => setTrackerTab('rep')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                  trackerTab === 'rep'
                    ? 'bg-[#06444E] text-white font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>นำเข้า REP เทียบยอดจ่าย</span>
              </button>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                isCloudSynced
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {isCloudSynced ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <HardDrive className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              )}
              <span>{syncScopeLabel}</span>
            </span>

            {trackerTab === 'queue' && (
              <button
                type="button"
                disabled={filteredClaims.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ส่งออกคิวงาน (.csv)</span>
              </button>
            )}
          </div>
        </div>

        {trackerTab === 'rep' ? (
          <RepReconcilePanel
            existingClaims={claims}
            onQueueRepRows={async (rows) => {
              const count = onQueueRepRows ? await onQueueRepRows(rows) : 0;
              setTrackerTab('queue');
              return count;
            }}
            onSaveRepRound={onSaveRepRound}
            onAskChatbot={(prompt) => onAskChatbot?.(prompt)}
          />
        ) : (
        <>
        {/* SLA Summary Banner */}
        {counts.sla_urgent > 0 && (
          <div className="mb-4 p-4 rounded-xl border border-amber-300 bg-amber-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong>เฝ้าระวังเดดไลน์อุทธรณ์ (SLA 30 วัน):</strong> พบเคสเลยกำหนด{' '}
                <strong className="text-red-700">{counts.sla_overdue}</strong> ใบ และใกล้หมดอายุภายใน 7 วัน{' '}
                <strong>{counts.sla_due_soon}</strong> ใบ รวมมูลค่าเสี่ยงตกหล่นงบ{' '}
                <strong className="font-mono text-red-700">
                  {counts.atRiskBaht.toLocaleString('th-TH')} ฿
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFilterStatus('sla_urgent')}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-700 hover:bg-amber-800 text-white cursor-pointer shrink-0 no-print"
            >
              กรองเฉพาะเคสเร่งด่วน ({counts.sla_urgent})
            </button>
          </div>
        )}

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-5 no-print">
          {(
            [
              { id: 'all', label: `ทั้งหมด (${counts.all})` },
              { id: 'sla_urgent', label: `SLA เร่งด่วน (${counts.sla_urgent})` },
              { id: 'pending_fix', label: `ค้างแก้ไข (${counts.pending_fix})` },
              { id: 'ready_to_send', label: `พร้อมส่ง (${counts.ready_to_send})` },
              { id: 'submitted_uat', label: `ทดสอบ UAT (${counts.submitted_uat})` },
              { id: 'resolved', label: `ปิดงานแล้ว (${counts.resolved})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border tabular-nums cursor-pointer transition-colors ${
                filterStatus === tab.id
                  ? 'bg-[#06444E] text-white border-[#06444E]'
                  : tab.id === 'sla_urgent' && counts.sla_urgent > 0
                    ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#06444E]/40'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredClaims.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-800">
              ยังไม่มีรายการในคิวติดตามสถานะนี้
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              คุณสามารถกดปุ่ม &ldquo;บันทึกเข้าคิวติดตาม&rdquo; จากตัวตรวจสอบ JSON ทีละรายการ, ตาราง Batch หรือผลจำลองยิง 13Plus API เพื่อเก็บไว้ติดตามแก้ Reject ได้ทันที
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredClaims.map(({ claim: item, sla }) => {
              const meta = STATUS_META[item.status];
              const isEditing = editingNoteId === item.id;
              const isBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-md border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {item.status !== 'resolved' && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border tabular-nums ${sla.badgeClass}`}
                        >
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          <span>{sla.label}</span>
                        </span>
                      )}
                      <span className="font-mono text-xs font-bold text-slate-900">
                        SEQ: {item.seq}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        CID: {item.cidMasked}
                      </span>
                      <span className="font-mono text-xs text-[#06444E] font-medium">
                        PP {item.activityCode} · {item.diagCode}
                      </span>
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {item.dateServ} · {item.estimatedBaht.toLocaleString('th-TH')} ฿
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                      {item.summary}
                    </p>

                    {isEditing ? (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="บันทึกวิธีแก้ เช่น แก้ปี พ.ศ. ใน HIS และผูก TMLT เรียบร้อย"
                          className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void commitUpdate(item, item.status, noteDraft)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] text-white cursor-pointer"
                          >
                            บันทึกหมายเหตุ
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        {item.resolutionNote ? (
                          <span className="text-[#06444E] font-medium">
                            หมายเหตุ: {item.resolutionNote}
                          </span>
                        ) : (
                          <span>ยังไม่มีบันทึกการแก้ไข</span>
                        )}
                        <span>
                          · ผู้แก้ไขล่าสุด: <strong className="font-medium text-slate-700">{item.resolvedByName || item.createdByName}</strong>
                        </span>
                        {item.lastActionNote && (
                          <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                            {item.lastActionNote}
                          </span>
                        )}
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          {new Date(item.updatedAtIso).toLocaleString('th-TH', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>
                    )}

                    {expandedCommentsId === item.id && (
                      <ClaimCommentsThread
                        claimId={item.id}
                        user={user}
                        activeTeamId={activeTeamId}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 no-print">
                    {item.payloadPreview && (
                      <button
                        type="button"
                        onClick={() => onLoadPayloadToValidator(item.payloadPreview)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:border-[#06444E] hover:text-[#06444E] text-slate-700 cursor-pointer"
                      >
                        <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>เปิดแก้ JSON</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCommentsId((prev) => (prev === item.id ? null : item.id))
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        expandedCommentsId === item.id
                          ? 'bg-[#06444E] text-white border-[#06444E]'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>คอมเมนต์ &amp; ประวัติ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAppealClaim(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#06444E]/30 bg-[#06444E]/5 hover:bg-[#06444E]/10 text-[#06444E] cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ร่างอุทธรณ์</span>
                    </button>

                    <button
                      type="button"
                      disabled={isReadOnlyViewer}
                      onClick={() => {
                        setEditingNoteId(item.id);
                        setNoteDraft(item.resolutionNote);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>หมายเหตุ</span>
                    </button>

                    {item.status !== 'ready_to_send' && item.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void commitUpdate(item, 'ready_to_send', item.resolutionNote)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100/70 text-emerald-900 cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>พร้อมส่ง</span>
                      </button>
                    )}

                    {item.status !== 'submitted_uat' && item.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void commitUpdate(item, 'submitted_uat', item.resolutionNote)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100/70 text-amber-900 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ส่ง UAT แล้ว</span>
                      </button>
                    )}

                    {item.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void commitUpdate(item, 'resolved', item.resolutionNote || 'แก้ไขและปิดงานเรียบร้อย')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ปิดงาน</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onDeleteClaim(item.id)}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 cursor-pointer"
                      aria-label={`ลบรายการ ${item.seq}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </>
        )}
      </div>

      <AppealDraftModal
        claim={appealClaim}
        hcode={hcode}
        facilityLabel={facilityLabel}
        isReadOnlyViewer={isReadOnlyViewer}
        onClose={() => setAppealClaim(null)}
        onSaveAppealToClaim={async (clm, appealNote) => {
          await commitUpdate(clm, clm.status, appealNote);
        }}
      />
    </section>
  );
}
