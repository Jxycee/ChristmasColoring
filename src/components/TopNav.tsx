import React from 'react';
import type { User } from 'firebase/auth';
import { LogIn, LogOut } from 'lucide-react';
import type { AppView } from '../types';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'library', label: 'Library' },
  { id: 'gallery', label: 'Saved Projects' },
  { id: 'custom', label: 'Custom Art' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#FAF9F7]/96 backdrop-blur-md border-b border-[#DFDBD2] shadow-[0_1px_12px_rgba(31,29,27,0.05)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#1F1D1B] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D3B] rounded-md"
        >
          Hearth &amp; Hue
        </button>

        {/* Zone 2: Clean single-line typography nav links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4D3B] rounded-sm ${
                  isActive
                    ? 'text-[#1E4D3B] font-semibold'
                    : 'text-[#4B4640] hover:text-[#1F1D1B]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[13px] h-[2px] bg-[#1E4D3B]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary auth action */}
        <div className="flex items-center gap-3 shrink-0">
          {authLoading ? (
            <span className="text-xs text-[#7A746B] whitespace-nowrap">Loading…</span>
          ) : user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${user.displayName || user.email || 'Artist'}`}
              className="inline-flex items-center gap-2.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DFDBD2] bg-white text-sm font-medium text-[#1F1D1B] hover:bg-[#F3F0EA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              <LogOut className="w-4 h-4 text-[#5C574F]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4D3B] text-white text-sm font-medium hover:bg-[#173D2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact touch nav strip strictly for narrow phones/portrait tablets (< md) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden border-t border-[#ECE8E0] px-3 py-1.5 flex items-center justify-around gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-[#1E4D3B]/10 text-[#1E4D3B] font-semibold'
                  : 'text-[#5C574F] hover:text-[#1F1D1B]'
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
