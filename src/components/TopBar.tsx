import { Menu, MessageSquare, X } from 'lucide-react';
import { useState } from 'react';
import { WorkspaceTabId } from './WorkspaceContextBar';

interface TopBarProps {
  onOpenChat: (initialPrompt?: string) => void;
  onNavigateSection: (sectionId: string, targetTab: WorkspaceTabId) => void;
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

export default function TopBar({ onOpenChat, onNavigateSection }: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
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

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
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

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenChat()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#06444E] hover:bg-[#05363E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#06444E]"
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>ถามผู้ช่วย AI 24 ชม.</span>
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
