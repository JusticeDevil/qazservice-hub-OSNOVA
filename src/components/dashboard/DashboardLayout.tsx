import { useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Server, 
  FileText, 
  Users, 
  Settings, 
  LogOut,
  Menu,
  X,
  Wrench
} from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, userRole, user } = useAuth();

  // Логика переключения меню в зависимости от роли
  const navItems =
    userRole === 'employee'
      ? [
          { icon: LayoutDashboard, label: 'Мой кабинет', path: '/employee-dashboard' },
          { icon: FileText, label: 'Мои заявки', path: '/dashboard/requests' },
          { icon: Settings, label: 'Мой профиль', path: '/profile' },
        ]
      : [
          { icon: LayoutDashboard, label: 'Дашборд', path: '/dashboard' },
          { icon: Server, label: 'Оборудование', path: '/dashboard/equipment' },
          { icon: FileText, label: userRole === 'chief' ? 'Заявки на подтверждение' : 'Все заявки', path: '/dashboard/requests' },
          { icon: Users, label: 'Персонал', path: '/dashboard/team' },
          { icon: Settings, label: 'Настройки', path: '/dashboard/settings' },
        ];

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const roleLabel =
    userRole === 'administrator'
      ? 'Администратор'
      : userRole === 'technician'
        ? 'Техник'
        : userRole === 'chief'
          ? 'Начальник'
          : userRole === 'employee'
            ? 'Сотрудник'
            : userRole ?? '';

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar для ПК */}
      <aside
        className={cn(
          "hidden md:flex flex-col fixed left-0 top-0 h-full bg-sidebar border-r border-sidebar-border transition-all duration-300 z-40",
          sidebarOpen ? "w-64" : "w-16"
        )}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-sidebar-border">
          {sidebarOpen && (
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent">
                <Wrench className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-bold text-sidebar-foreground">Qaz<span className="text-primary">Service</span></span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <NotificationBell />
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 text-sidebar-foreground hover:bg-sidebar-accent rounded-lg">
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav className="flex-1 py-4 px-2 overflow-y-auto">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <li key={item.path}>
                  <button
                    onClick={() => navigate(item.path)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                      isActive ? "bg-primary text-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent"
                    )}
                  >
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                    {sidebarOpen && <span>{item.label}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          {sidebarOpen ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                  {user?.email?.[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-sidebar-foreground truncate">{user?.email}</p>
                  <p className="text-xs text-muted-foreground">{roleLabel}</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="w-full justify-start text-red-400 hover:text-red-500 hover:bg-red-50/10" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-2" /> Выйти
              </Button>
            </div>
          ) : (
            <button onClick={handleSignOut} className="w-full flex items-center justify-center p-2 text-sidebar-foreground hover:bg-sidebar-accent rounded-lg">
              <LogOut className="h-5 w-5" />
            </button>
          )}
        </div>
      </aside>

      <main className={cn("flex-1 transition-all duration-300 pt-16 md:pt-0", sidebarOpen ? "md:ml-64" : "md:ml-16")}>
        <div className="min-h-screen p-6">{children}</div>
      </main>
    </div>
  );
}