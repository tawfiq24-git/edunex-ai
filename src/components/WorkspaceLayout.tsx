import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Compass,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { markNotificationRead } from '../lib/firestoreService';
import type { AppView, NotificationDoc, StudentProfile, UserDoc } from '../types';

interface WorkspaceLayoutProps {
  activeView: AppView;
  currentUser: UserDoc;
  studentProfile: StudentProfile | null;
  notifications: NotificationDoc[];
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigate: (view: AppView) => void;
  onLogout: () => Promise<void>;
  onRefreshNotifications: () => Promise<void>;
  children: React.ReactNode;
}

interface NavItem {
  view: AppView;
  label: string;
  group: 'overview' | 'modules' | 'account';
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { view: 'dashboard', label: 'Student Dashboard', group: 'overview', icon: LayoutDashboard },
  { view: 'admin', label: 'Admin Console', group: 'overview', icon: ShieldCheck, adminOnly: true },
  { view: 'admission', label: 'Admission Assistant', group: 'modules', icon: GraduationCap },
  { view: 'students', label: 'Student Management', group: 'modules', icon: Users },
  { view: 'performance', label: 'Performance Predict', group: 'modules', icon: LineChart },
  { view: 'resume', label: 'Resume Analyzer', group: 'modules', icon: FileText },
  { view: 'career', label: 'Career Engine', group: 'modules', icon: Compass },
  { view: 'learning', label: 'Learning Roadmaps', group: 'modules', icon: BookOpen },
  { view: 'interview', label: 'Interview Prep', group: 'modules', icon: MessageSquare },
  { view: 'profile', label: 'Profile & Settings', group: 'account', icon: Settings },
];

export function WorkspaceLayout({
  activeView,
  currentUser,
  studentProfile,
  notifications,
  darkMode,
  onToggleDarkMode,
  onNavigate,
  onLogout,
  onRefreshNotifications,
  children,
}: WorkspaceLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const isAdmin = currentUser.role === 'admin';
  const visibleItems = useMemo(
    () => NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin),
    [isAdmin]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [searchQuery, visibleItems]);

  const activeLabel = visibleItems.find((i) => i.view === activeView)?.label ?? 'Workspace';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSelectNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
    setSearchQuery('');
  };

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    await onRefreshNotifications();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
        >
          EduNex AI
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <div className="px-3 mb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
            Workspace
          </div>
          <div className="space-y-1">
            {visibleItems
              .filter((i) => i.group === 'overview')
              .map((item) => {
                const Icon = item.icon;
                const active = activeView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => handleSelectNav(item.view)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <div>
          <div className="px-3 mb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
            Intelligence Modules
          </div>
          <div className="space-y-1">
            {visibleItems
              .filter((i) => i.group === 'modules')
              .map((item) => {
                const Icon = item.icon;
                const active = activeView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => handleSelectNav(item.view)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <div>
          <div className="px-3 mb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
            Account
          </div>
          <div className="space-y-1">
            {visibleItems
              .filter((i) => i.group === 'account')
              .map((item) => {
                const Icon = item.icon;
                const active = activeView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => handleSelectNav(item.view)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-3">
          <img
            src={currentUser.photoUrl || '/src/assets/images/avatar_student_default_1797157947030.jpg'}
            alt={studentProfile?.fullName || currentUser.displayName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {studentProfile?.fullName || currentUser.displayName}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {isAdmin ? 'Administrator' : studentProfile?.program || 'Student'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-[270px] max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              <span>EduNex AI</span>
              <span className="mx-2">/</span>
              <span className="font-semibold text-slate-900 dark:text-white">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Live Module Search */}
            <div className="relative hidden md:block w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to module..."
                aria-label="Jump to module"
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 z-30">
                  {searchResults.map((res) => (
                    <button
                      key={res.view}
                      type="button"
                      onClick={() => handleSelectNav(res.view)}
                      className="w-full text-left px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {res.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 px-1.5 min-w-[18px] h-[18px] text-[10px] font-mono font-bold rounded-full bg-blue-700 text-white flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                      No notifications yet. Activity from your modules will appear here.
                    </p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-lg border text-xs ${
                            n.read
                              ? 'border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                              : 'border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-medium">
                            <span>{n.title}</span>
                            <span className="text-[11px] text-cyan-700 dark:text-cyan-400">{n.module}</span>
                          </div>
                          <p className="mt-1 leading-relaxed">{n.message}</p>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => void handleMarkRead(n.id)}
                              className="mt-1.5 text-[11px] font-medium text-blue-700 dark:text-cyan-400 hover:underline"
                            >
                              Mark as read
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
