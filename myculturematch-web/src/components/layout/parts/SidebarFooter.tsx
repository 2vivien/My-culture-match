import { useState, type ComponentType } from 'react';
import {
  Accessibility, Book, Briefcase, ChevronUp, Code2, FileText, HelpCircle, Info,
  Megaphone, Newspaper, Newspaper as Press, Scale, Star, Trophy,
} from 'lucide-react';
import { useUIStore } from '@/src/stores/useUIStore';
import { navigate, openDocsSection, type PublicDocSection } from '@/src/lib/router';
import { BrandMarkIcon } from '@/src/components/ui/BrandMarkIcon';

type FooterLink = { label: string; icon: ComponentType<{ className?: string }>; badge?: string; tab?: string; href?: string };

const RESOURCES: FooterLink[] = [
  { label: 'About MyCultureMatch', icon: Info, tab: 'About' },
  { label: 'Advertise', icon: Megaphone },
  { label: 'Developer Platform', icon: Code2 },
  { label: 'MyCultureMatch Pro', icon: BrandMarkIcon, badge: 'BETA' },
  { label: 'Help', icon: HelpCircle },
  { label: 'Blog', icon: Newspaper },
  { label: 'Careers', icon: Briefcase },
  { label: 'Press', icon: Press },
];

const BEST_OF: FooterLink[] = [
  { label: 'Best of MyCultureMatch', icon: Trophy },
  { label: 'Best of Popular', icon: Star },
  { label: 'Best of Culture', icon: Book },
];

const RULES: FooterLink[] = [
  { label: 'MyCultureMatch Rules', icon: Scale, href: '/regles' },
  { label: 'Terms of Use', icon: FileText, href: '/conditions' },
  { label: 'Privacy Policy', icon: Accessibility, href: '/confidentialite' },
];

export const SidebarFooter = () => {
  const [open, setOpen] = useState(true);
  const { isSidebarCollapsed } = useUIStore();
  if (isSidebarCollapsed) return null;

  const row = ({ label, icon: Icon, badge, tab, href }: FooterLink) => {
    const className = 'flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer bg-transparent border-none';
    const content = (
      <>
        <Icon className="h-4 w-4 shrink-0 text-zinc-500" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge && <span className="text-[10px] font-black text-[#e77259]">{badge}</span>}
      </>
    );
    if (href) {
      return (
        <a
          key={label}
          href={href}
          className={className}
          onClick={(e) => { e.preventDefault(); openDocsSection(href.slice(1) as PublicDocSection); }}
        >
          {content}
        </a>
      );
    }
    return (
      <button
        key={label}
        type="button"
        onClick={() => tab && navigate(tab)}
        className={className}
      >
        {content}
      </button>
    );
  };

  return (
    <div className="flex w-full flex-col pb-4">
      <hr className="mx-4 mb-2 border-app-border" />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="mb-1 flex w-full items-center justify-between px-4 py-2 text-[11px] font-black uppercase tracking-wider text-zinc-500 cursor-pointer bg-transparent border-none"
      >
        Resources
        <ChevronUp className={`h-4 w-4 transition-transform ${open ? '' : 'rotate-180'}`} />
      </button>
      {open && (
        <div className="px-2">
          <div className="space-y-0.5">{RESOURCES.map(row)}</div>
          <hr className="my-2 border-app-border" />
          <div className="space-y-0.5">{BEST_OF.map(row)}</div>
          <hr className="my-2 border-app-border" />
          <div className="space-y-0.5">{RULES.map(row)}</div>
        </div>
      )}
    </div>
  );
};
