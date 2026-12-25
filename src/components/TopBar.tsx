import { AlertTriangle, Bell, BellRing, Clock, Coins, Menu, MessageSquare, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { WorkspaceTabId } from './WorkspaceContextBar';

interface TopBarProps {
  onOpenChat: (initialPrompt?: string) => void;
  onNavigateSection: (sectionId: string, targetTab: WorkspaceTabId) => void;
  overdueRecallCount?: number;
  pendingRejectCount?: number;
  urgentSlaCount?: number;
  missedOpportunityCount?: number;
  onGoToOpportunityScanner?: () => void;
}

const NAV_LINKS: { href: string; sectionId: string; tab: WorkspaceTabId; label: string }[] = [
  { href: '#dashboard', sectionId: 'dashboard', tab: 'dashboard', label: 'แดชบอร์ดรายเดือน' },
  { href: '#activities', sectionId: 'activities', tab: 'frontline', label: 'กิจกรรม 8 หมวด' },
  { href: '#calculator', sectionId: 'calculator', tab: 'frontline', label: 'แนะนำ 1 Visit & คำนวณ' },
  { href: '#recall', sectionId: 'recall', tab: 'frontline', label: 'ติดตามนัด PP' },
  { href: '#validator', sectionId: 'validator', tab: 'validator', label: 'ตรวจ JSON & คิวงาน' },
  { href: '#schema', sectionId: 'schema', tab: 'developer', label: '13Plus API & SQL' },
  { href: '#cases', sectionId: 'cases', tab: 'cases', label: 'กรณีศึกษา' },
];

export default function TopBar({
  onOpenChat,
  onNavigateSection,
  overdueRecallCount = 0,
  pendingRejectCount = 0,
  urgentSlaCount = 0,
  missedOpportunityCount = 0,
  onGoToOpportunityScanner,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertMenuRef = useRef<HTMLDivElement | null>(null);

  const totalAlerts =
    overdueRecallCount + pendingRejectCount + urgentSlaCount + missedOpportunityCount;

  useEffect(() => {
    if (!alertsOpen) return;
    function handleOutside(e: MouseEvent) {
      if (alertMenuRef.current && !alertMenuRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [alertsOpen]);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection('top', 'all');
          }}
          className="text-lg font-bold tracking-tight text-[#06444E] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#06444E]"
        >
          คู่มือ PP · 13Plus
        </a>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigateSection(item.sectionId, item.tab);
              }}
              className="hover:text-[#06444E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Unified Alert Center */}
          <div ref={alertMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAlertsOpen((prev) => !prev)}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#06444E]"
              aria-label={`ศูนย์แจ้งเตือนงานเร่งด่วน (${totalAlerts} รายการ)`}
              aria-expanded={alertsOpen}
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {totalAlerts > 99 ? '99+' : totalAlerts}
                </span>
              )}
            </button>

            {alertsOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
                <div className="px-4 py-3 border-b border-slate-100 bg-[#F8FAFB] flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    ศูนย์แจ้งเตือนงานเร่งด่วน
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    รวม {totalAlerts} รายการ
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setAlertsOpen(false);
                      onNavigateSection('recall', 'frontline');
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-start gap-3 cursor-pointer"
                  >
                    <BellRing
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        overdueRecallCount > 0 ? 'text-amber-600' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          นัดติดตาม PP เลยกำหนด
                        </span>
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            overdueRecallCount > 0 ? 'text-amber-700' : 'text-slate-400'
                          }`}
                        >
                          {overdueRecallCount}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        กดเพื่อไปที่รายชื่อกลุ่มเป้าหมายที่ต้องโทรตาม
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAlertsOpen(false);
                      onNavigateSection('validator', 'validator');
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-start gap-3 cursor-pointer"
                  >
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        pendingRejectCount > 0 ? 'text-red-600' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          เคส Reject ค้างแก้ไข
                        </span>
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            pendingRejectCount > 0 ? 'text-red-700' : 'text-slate-400'
                          }`}
                        >
                          {pendingRejectCount}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        กดเพื่อเปิดคิวงานแก้ Reject และส่งซ้ำ
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAlertsOpen(false);
                      onNavigateSection('tracker', 'validator');
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-start gap-3 cursor-pointer"
                  >
                    <Clock
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        urgentSlaCount > 0 ? 'text-amber-600' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          เคสใกล้หมดอายุอุทธรณ์ (SLA)
                        </span>
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            urgentSlaCount > 0 ? 'text-amber-700' : 'text-slate-400'
                          }`}
                        >
                          {urgentSlaCount}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        เลยกำหนดหรือเหลือ ≤ 7 วัน กดเพื่อร่างหนังสืออุทธรณ์
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAlertsOpen(false);
                      if (onGoToOpportunityScanner) {
                        onGoToOpportunityScanner();
                      } else {
                        onNavigateSection('validator', 'validator');
                      }
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-start gap-3 cursor-pointer"
                  >
                    <Coins
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        missedOpportunityCount > 0 ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          โอกาสเบิกเพิ่มใน Visit เดิม
                        </span>
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            missedOpportunityCount > 0 ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {missedOpportunityCount}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        กดเพื่อสแกนเติมรหัส PP ที่ตกหล่นลงใน Batch
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenChat()}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-sm font-medium text-white bg-[#06444E] hover:bg-[#05363E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#06444E]"
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">ถามผู้ช่วย AI 24 ชม.</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            aria-label={mobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                onNavigateSection(item.sectionId, item.tab);
              }}
              className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#06444E] rounded-lg"
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
