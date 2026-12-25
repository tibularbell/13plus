import { ClaimAuditRecord } from '../services/workspaceSync';

export type SlaLevel = 'overdue' | 'urgent' | 'normal' | 'closed';

export interface ClaimSlaInfo {
  deadlineIso: string;
  daysRemaining: number;
  level: SlaLevel;
  label: string;
  badgeClass: string;
}

const DEFAULT_SLA_WINDOW_DAYS = 30;

function parseBaseDate(claim: ClaimAuditRecord): Date {
  const ds = (claim.dateServ || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ds);
  if (match) {
    let year = Number(match[1]);
    if (year >= 2400) year -= 543;
    const d = new Date(Date.UTC(year, Number(match[2]) - 1, Number(match[3])));
    if (!Number.isNaN(d.getTime())) return d;
  }
  const fallback = new Date(claim.updatedAtIso);
  if (!Number.isNaN(fallback.getTime())) {
    return new Date(Date.UTC(fallback.getUTCFullYear(), fallback.getUTCMonth(), fallback.getUTCDate()));
  }
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function computeClaimSla(
  claim: ClaimAuditRecord,
  windowDays: number = DEFAULT_SLA_WINDOW_DAYS
): ClaimSlaInfo {
  if (claim.status === 'resolved') {
    return {
      deadlineIso: '-',
      daysRemaining: 0,
      level: 'closed',
      label: 'ปิดงานแล้ว',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }

  const base = parseBaseDate(claim);
  const deadline = new Date(base.getTime() + windowDays * 86_400_000);
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysRemaining = Math.floor((deadline.getTime() - todayUtc.getTime()) / 86_400_000);
  const deadlineIso = deadline.toISOString().slice(0, 10);

  if (daysRemaining < 0) {
    return {
      deadlineIso,
      daysRemaining,
      level: 'overdue',
      label: `เลยกำหนดอุทธรณ์ ${Math.abs(daysRemaining)} วัน`,
      badgeClass: 'bg-red-100 text-red-900 border-red-300',
    };
  }

  if (daysRemaining <= 7) {
    return {
      deadlineIso,
      daysRemaining,
      level: 'urgent',
      label: daysRemaining === 0 ? 'ครบกำหนดวันนี้' : `เหลือ ${daysRemaining} วัน (เร่งด่วน)`,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }

  return {
    deadlineIso,
    daysRemaining,
    level: 'normal',
    label: `เหลือ ${daysRemaining} วัน`,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };
}

export function extractErrorCodeFromSummary(summary: string): string {
  const match = /([EC]-\d{3})/i.exec(summary || '');
  return match ? match[1].toUpperCase() : 'GENERAL';
}
