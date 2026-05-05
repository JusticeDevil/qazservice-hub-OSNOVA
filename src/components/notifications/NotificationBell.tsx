import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/integrations/supabase/client';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface AssignedRequest {
  id: string;
  request_number: string | null;
  title: string;
  status: string;
  priority: string;
  updated_at: string;
  chief_approved_to_start_at?: string | null;
}

const statusLabel: Record<string, string> = {
  pending: 'Ожидает',
  in_progress: 'В работе',
  pending_chief_approval: 'На согласовании',
  completed: 'Выполнена',
  cancelled: 'Отменена',
};

/** Показываем только заявки, обновлённые за последние 48 часов */
const RECENT_HOURS = 48;

function fetchAssignedRecent(userId: string) {
  const since = new Date(Date.now() - RECENT_HOURS * 60 * 60 * 1000).toISOString();
  return supabase
    .from('maintenance_requests')
    .select('id, request_number, title, status, priority, updated_at')
    .eq('assigned_to', userId)
    .gte('updated_at', since)
    .order('updated_at', { ascending: false })
    .limit(10)
    .then(({ data, error }) => (error ? [] : ((data as AssignedRequest[]) ?? [])));
}

function fetchChiefPendingRecent() {
  const since = new Date(Date.now() - RECENT_HOURS * 60 * 60 * 1000).toISOString();
  return supabase
    .from('maintenance_requests')
    .select('id, request_number, title, status, priority, updated_at')
    .eq('status', 'pending_chief_approval')
    .gte('updated_at', since)
    .order('updated_at', { ascending: false })
    .limit(10)
    .then(({ data, error }) => (error ? [] : ((data as AssignedRequest[]) ?? [])));
}

function fetchChiefStartApprovalRecent() {
  const since = new Date(Date.now() - RECENT_HOURS * 60 * 60 * 1000).toISOString();
  return supabase
    .from('maintenance_requests')
    .select('id, request_number, title, status, priority, updated_at, chief_approved_to_start_at')
    .eq('status', 'pending')
    // В состоянии pending шеф должен разрешить начало работ:
    // если chief_approved_to_start_at пустой — значит разрешения ещё нет
    .is('chief_approved_to_start_at', null)
    .gte('updated_at', since)
    .order('updated_at', { ascending: false })
    .limit(10)
    .then(({ data, error }) => (error ? [] : ((data as AssignedRequest[]) ?? [])));
}

export function NotificationBell() {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<AssignedRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const isTechnician = userRole === 'technician' || userRole === 'administrator';
  const isChief = userRole === 'chief';

  const activeCount = isChief
    ? list.filter((r) => r.status === 'pending_chief_approval' || (r.status === 'pending' && !r.chief_approved_to_start_at)).length
    : list.filter((r) => r.status === 'in_progress' || r.status === 'pending_chief_approval').length;

  function getChiefLabel(r: AssignedRequest) {
    if (r.status === 'pending' && !r.chief_approved_to_start_at) return 'На согласовании (начало работ)';
    if (r.status === 'pending_chief_approval') return 'На согласовании (выполненных работ)';
    return statusLabel[r.status] ?? r.status;
  }

  function fetchChiefNeedsApprovalRecent() {
    return Promise.all([fetchChiefStartApprovalRecent(), fetchChiefPendingRecent()])
      .then(([start, pending]) => {
        const merged = [...start, ...pending];
        // сортируем по обновлению (в Supabase time может быть строкой ISO)
        merged.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
        // ограничим общий список
        return merged.slice(0, 10);
      });
  }

  // Предзагрузка при входе в кабинет — данные уже есть при открытии попапа
  useEffect(() => {
    if (!user?.id || (!isTechnician && !isChief)) return;
    let cancelled = false;
    const promise = isChief ? fetchChiefNeedsApprovalRecent() : fetchAssignedRecent(user.id);
    promise.then((data) => {
      if (!cancelled) setList(data);
    });
    return () => { cancelled = true; };
  }, [user?.id, isTechnician, isChief]);

  // При открытии попапа — обновляем в фоне, но сразу показываем кэш
  useEffect(() => {
    if (!user?.id || (!isTechnician && !isChief) || !open) return;
    setLoading(true);
    const promise = isChief ? fetchChiefNeedsApprovalRecent() : fetchAssignedRecent(user.id);
    promise.then((data) => {
      setList(data);
      setLoading(false);
    });
  }, [user?.id, isTechnician, isChief, open]);

  if (!user?.id || (!isTechnician && !isChief)) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative p-2 text-sidebar-foreground hover:bg-sidebar-accent rounded-lg"
          aria-label="Уведомления"
        >
          <Bell className="h-5 w-5" />
          {activeCount > 0 && (
            <span className="absolute top-1 right-1 h-4 min-w-4 px-1 flex items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
              {activeCount > 9 ? '9+' : activeCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="p-2 border-b border-border">
          <p className="text-sm font-medium text-foreground">Недавние заявки</p>
          <p className="text-xs text-muted-foreground">Назначены вам за последние {RECENT_HOURS} ч</p>
        </div>
        <div className="max-h-72 overflow-y-auto">
          {loading && list.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Загрузка...</p>
          ) : list.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Нет недавних заявок</p>
          ) : (
            <ul className="py-1">
              {list.map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() => {
                      setOpen(false);
                      navigate('/dashboard/requests');
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 text-sm hover:bg-muted/50",
                      (r.status === 'in_progress' || r.status === 'pending_chief_approval' || (isChief && r.status === 'pending' && !r.chief_approved_to_start_at)) && "bg-primary/5"
                    )}
                  >
                    <span className="font-medium text-foreground block truncate">
                      {r.request_number || '—'} {r.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {isChief ? getChiefLabel(r) : (statusLabel[r.status] ?? r.status)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="p-2 border-t border-border">
          <button
            onClick={() => {
              setOpen(false);
              navigate('/dashboard/requests');
            }}
            className="text-xs text-primary hover:underline"
          >
            Перейти к заявкам →
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
