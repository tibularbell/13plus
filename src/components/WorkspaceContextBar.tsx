import { User } from 'firebase/auth';
import {
  BarChart3,
  BookOpenCheck,
  Building2,
  Cloud,
  CloudOff,
  Code2,
  FileCheck2,
  LayoutGrid,
  Pin,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import {
  FACILITY_PROFILES,
  FacilityProfileId,
  PP_ACTIVITIES,
} from '../data/ppGuideData';
import { TeamWorkspaceInfo } from '../services/workspaceSync';

export type WorkspaceTabId =
  | 'all'
  | 'dashboard'
  | 'frontline'
  | 'validator'
  | 'developer'
  | 'cases';

export const WORKSPACE_TABS: {
  id: WorkspaceTabId;
  label: string;
  shortDesc: string;
}[] = [
  { id: 'all', label: 'ทั้งหมด (คู่มือเต็ม)', shortDesc: 'แสดงครบทุกส่วน' },
  { id: 'dashboard', label: 'แดชบอร์ดรายเดือน & REP', shortDesc: 'ยอดเบิก-จ่ายจริง-อัตรา Reject' },
  { id: 'frontline', label: 'หน้าด่าน & แนะนำชุดเบิก', shortDesc: 'ขั้นตอน · 8 หมวด · แนะนำ 1 Visit · คำนวณ' },
  { id: 'validator', label: 'ตรวจไฟล์ & คิวแก้ Reject', shortDesc: 'ตรวจ JSON/Batch · ติดตามงาน · ตาราง Error' },
  { id: 'developer', label: 'นักพัฒนา HIS & API', shortDesc: 'Schema · 43 แฟ้ม · โค้ด API/SQL · เข้ารหัส/จำลองยิง' },
  { id: 'cases', label: 'กรณีศึกษาจริง (ลองแก้ได้)', shortDesc: 'เคส รพ./คลินิกเอกชน/กทม.' },
];

interface WorkspaceContextBarProps {
  facilityProfileId: FacilityProfileId;
  onChangeFacilityProfile: (id: FacilityProfileId) => void;
  hcode: string;
  pinnedActivityIds: string[];
  onSelectPinnedActivity: (id: string) => void;
  onUnpinActivity: (id: string) => void;
  onApplyRecommendedPins: (ids: string[]) => void;
  activeWorkspaceTab: WorkspaceTabId;
  onChangeWorkspaceTab: (tab: WorkspaceTabId) => void;
  user: User | null;
  activeTeam: TeamWorkspaceInfo | null;
  pendingRejectCount: number;
  onOpenSyncModal: () => void;
}

export default function WorkspaceContextBar({
  facilityProfileId,
  onChangeFacilityProfile,
  hcode,
  pinnedActivityIds,
  onSelectPinnedActivity,
  onUnpinActivity,
  onApplyRecommendedPins,
  activeWorkspaceTab,
  onChangeWorkspaceTab,
  user,
  activeTeam,
  pendingRejectCount,
  onOpenSyncModal,
}: WorkspaceContextBarProps) {
  const currentProfile =
    FACILITY_PROFILES.find((f) => f.id === facilityProfileId) || FACILITY_PROFILES[0];

  const pinnedItems = pinnedActivityIds
    .map((id) => PP_ACTIVITIES.find((a) => a.id === id))
    .filter((a): a is (typeof PP_ACTIVITIES)[number] => Boolean(a));

  function getTabIcon(id: WorkspaceTabId) {
    if (id === 'all') return <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    if (id === 'dashboard') return <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    if (id === 'frontline') return <Stethoscope className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    if (id === 'validator') return <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    if (id === 'developer') return <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    return <BookOpenCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }

  return (
    <div className="bg-white border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Row 1: Role-Based Workspace Navigation Tabs + Cloud/Backup Status */}
        <div className="py-3 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-1 sm:pb-0 -mx-1 px-1"
            role="tablist"
            aria-label="เลือกมุมมองการทำงาน"
          >
            {WORKSPACE_TABS.map((tab) => {
              const active = activeWorkspaceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeWorkspaceTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#06444E] text-white border-[#06444E] shadow-xs'
                      : 'bg-[#F8FAFB] text-slate-700 border-slate-200 hover:border-[#06444E]/40 hover:text-[#06444E]'
                  }`}
                >
                  {getTabIcon(tab.id)}
                  <span>{tab.label}</span>
                  {tab.id === 'validator' && pendingRejectCount > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums px-1.5 py-0.2 rounded ${
                        active ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-amber-100 text-amber-900 font-semibold'
                      }`}
                    >
                      {pendingRejectCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenSyncModal}
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              user
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 hover:bg-emerald-100/70'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#06444E]/40 hover:text-[#06444E]'
            }`}
          >
            {activeTeam ? (
              <Users className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
            ) : user ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            )}
            <span>
              {activeTeam
                ? `ทีม: ${activeTeam.name} (${activeTeam.hcode})`
                : user
                  ? `ซิงก์บัญชีแล้ว (${user.displayName?.split(' ')[0] || 'Google'})`
                  : `ออฟไลน์ (HCODE ${hcode || '11001'}) · ซิงก์ทีม/สำรองข้อมูล`}
            </span>
          </button>
        </div>

        {/* Row 2: Facility Profile + Pinned Codes */}
        <div className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#06444E] whitespace-nowrap shrink-0">
              <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>หน่วยบริการ:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {FACILITY_PROFILES.map((prof) => {
                const active = prof.id === currentProfile.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => onChangeFacilityProfile(prof.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#06444E] text-white border-[#06444E]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#06444E]/40 hover:text-[#06444E]'
                    }`}
                  >
                    {prof.shortLabel}
                  </button>
                );
              })}
            </div>
            <span className="hidden xl:inline text-xs text-slate-500 truncate max-w-sm">
              {currentProfile.focusNote}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 shrink-0">
              <Pin className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
              <span>รหัสใช้บ่อย:</span>
            </div>

            {pinnedItems.length === 0 ? (
              <button
                type="button"
                onClick={() => onApplyRecommendedPins(currentProfile.recommendedActivities)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border border-dashed border-[#06444E]/40 text-[#06444E] hover:bg-[#06444E]/5 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>ปักหมุดชุดแนะนำสำหรับ {currentProfile.shortLabel}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {pinnedItems.map((act) => (
                  <div
                    key={act.id}
                    className="inline-flex items-center rounded-lg border border-slate-200 bg-[#F8FAFB] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPinnedActivity(act.id)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-800 hover:text-[#06444E] hover:bg-slate-100 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span className="font-mono font-semibold text-[#06444E] tabular-nums">
                        {act.nhsoCode}
                      </span>
                      <span className="max-w-[120px] truncate">{act.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUnpinActivity(act.id)}
                      className="px-1.5 py-1 text-slate-400 hover:text-red-600 hover:bg-slate-100 cursor-pointer border-l border-slate-200"
                      aria-label={`ถอนหมุด ${act.nhsoCode}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => onApplyRecommendedPins(currentProfile.recommendedActivities)}
                  className="text-[11px] font-medium text-[#06444E] hover:underline ml-1 cursor-pointer whitespace-nowrap"
                >
                  รีเซ็ตตามหน่วยบริการ
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
