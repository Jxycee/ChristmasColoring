import { cloudEnabled } from '../lib/firebase';
import { ComfortButton } from './ComfortButton';
import { edition } from '../data/edition';
import React from 'react';
import type { User } from 'firebase/auth';
import { BookOpen, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import type { AppView } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  authLoading: boolean;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'library', label: 'Library' },
  { id: 'numbers', label: 'Color by Number' },
  { id: 'mysteries', label: 'Mystery Mosaics' },
  { id: 'gallery', label: 'Saved Projects' },
  { id: 'custom', label: 'Custom Art' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  user,
  authLoading,
  isDarkMode,
  onToggleDarkMode,
  onSignIn,
  onSignOut,
}) => {
  return (
    <header className="nook-nav sticky top-0 z-30 bg-[#F3EDE2]/95 dark:bg-[#161513]/95 backdrop-blur-md border-b border-[#E3DACB] dark:border-[#2C2824] shadow-[0_1px_10px_rgba(31,26,20,0.04)] dark:shadow-[0_1px_14px_rgba(0,0,0,0.4)] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#1F1D1B] dark:text-[#F3F0EA] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D3B] dark:focus-visible:ring-[#74C6A3] rounded-md"
        >
          <BookOpen aria-hidden="true" size={22} className="inline-block mr-2"/>{edition.appName}
        </button>

        {/* Zone 2: Clean single-line typography nav links */}
        <nav
          aria-label="Primary"
          className="hidden xl:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D3B] dark:focus-visible:ring-[#74C6A3] rounded-sm ${
                  isActive
                    ? 'text-[#1E4D3B] dark:text-[#74C6A3] font-semibold'
                    : 'text-[#4B4640] dark:text-[#A8A196] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[13px] h-[2px] bg-[#1E4D3B] dark:bg-[#74C6A3]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install App + Theme Toggle + Auth Action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <ComfortButton dark={isDarkMode} />
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-pressed={isDarkMode}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#1E1D1B] text-[#4B4640] dark:text-[#E7DFD2] hover:bg-[#F3F0EA] dark:hover:bg-[#292724] hover:text-[#1F1D1B] dark:hover:text-white transition-colors inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-[#F2C76E]" /> : <Moon className="w-4 h-4" />}
          </button>

          {!cloudEnabled ? <span className="text-xs">On device</span> : authLoading ? (
            <span className="text-xs text-[#7A746B] dark:text-[#9E978C] whitespace-nowrap">Loading…</span>
          ) : user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${user.displayName || user.email || 'Artist'}`}
              className="inline-flex items-center gap-2.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#1E1D1B] text-sm font-medium text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#292724] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#1E4D3B] text-white text-xs font-semibold flex items-center justify-center">
                  {(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline max-w-[110px] truncate">
                {user.displayName?.split(' ')[0] || 'Account'}
              </span>
              <LogOut className="w-4 h-4 text-[#5C574F] dark:text-[#A8A196]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4D3B] text-white text-sm font-medium hover:bg-[#173D2E] dark:hover:bg-[#256049] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Keep controls reachable when the full header cannot fit on one row. */}
      <nav
        aria-label="Mobile Navigation"
        className="xl:hidden border-t border-[#ECE8E0] dark:border-[#2C2926] px-2 py-1.5 flex items-center justify-start sm:justify-around gap-1 overflow-x-auto studio-scroll max-w-full"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3] font-semibold'
                  : 'text-[#5C574F] dark:text-[#A8A196] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
