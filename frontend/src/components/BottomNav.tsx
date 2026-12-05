import React from 'react';
import { BookOpen, Compass, Crown, Home, Mail, Megaphone, User } from 'lucide-react';
import { useI18n } from '../i18n';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user?: any;
  pendingNewsCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab, user, pendingNewsCount = 0 }) => {
  const { t } = useI18n();

  const navItems: Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'explore', label: t('navExplore'), icon: Compass },
    { id: 'messages', label: t('navMessages'), icon: Mail },
    { id: 'news', label: t('navNews'), icon: Megaphone },
    { id: 'dictionary', label: t('navDictionary'), icon: BookOpen },
    { id: 'profile', label: t('navProfile'), icon: User },
  ];
  if (user?.is_admin) {
    navItems.push({ id: 'admin', label: t('navAdmin'), icon: Crown, badge: pendingNewsCount > 0 ? pendingNewsCount : undefined });
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center border-t border-neutral-900 bg-black/95 px-1 py-2 backdrop-blur-md md:hidden">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-0.5 py-1 transition-colors duration-200 ${
              isActive ? 'text-skyBlue font-semibold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="relative">
              <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${isActive ? 'scale-110' : ''} transition-transform duration-200`} />
              {item.badge && (
                <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-skyBlue px-1 text-[10px] font-bold text-black">
                  {item.badge}
                </span>
              )}
            </span>
            <span className="mt-1 w-full truncate text-center text-[9px] leading-tight sm:text-[10px]">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};