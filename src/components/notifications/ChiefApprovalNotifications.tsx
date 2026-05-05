import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';

/**
 * Уведомления шефу:
 * показываем toast, когда заявка переходит в статус `pending_chief_approval`
 * (техник отметил выполнение, шеф должен подтвердить приём).
 */
export function ChiefApprovalNotifications() {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user?.id) return;
    if (userRole !== 'chief') return;

    const channel = supabase
      .channel(`chief-approval:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'maintenance_requests',
        },
        (payload) => {
          const eventType = payload.eventType as
            | 'INSERT'
            | 'UPDATE'
            | 'DELETE'
            | string;

          const newRow = payload.new as
            | {
                id?: string;
                request_number?: string | null;
                title?: string | null;
                status?: string | null;
                chief_approved_to_start_at?: string | null;
              }
            | null;

          const oldRow = payload.old as
            | {
                status?: string | null;
                chief_approved_to_start_at?: string | null;
              }
            | null;

          if (!newRow?.status) return;

          const status = newRow.status;
          const chiefApprovedToStartAt = newRow.chief_approved_to_start_at;

          // 1) Уведомление на подтверждение перед началом работ:
          // создаётся заявка со статусом pending, но chief_approved_to_start_at ещё пустой.
          if (
            eventType === 'INSERT' &&
            status === 'pending' &&
            !chiefApprovedToStartAt
          ) {
            const num = newRow.request_number || '';
            const title = newRow.title || 'Заявка без названия';

            toast({
              title: 'Нужно разрешить выполнение',
              description: [num ? `№ ${num}` : null, title].filter(Boolean).join(' — '),
            });
            return;
          }

          // 2) Уведомление на подтверждение приёма результата:
          // техник перевёл заявку в pending_chief_approval, и у шефа появляется задача подтвердить.
          const becamePendingChief = status === 'pending_chief_approval';
          const wasAlreadyPendingChief = oldRow?.status === 'pending_chief_approval';

          if (becamePendingChief && !wasAlreadyPendingChief) {
            const num = newRow.request_number || '';
            const title = newRow.title || 'Заявка без названия';

            toast({
              title: 'Заявка на подтверждение',
              description: [num ? `№ ${num}` : null, title].filter(Boolean).join(' — '),
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, userRole, toast]);

  // Надёжный fallback: опрос БД, чтобы уведомления работали даже если realtime не настроен
  useEffect(() => {
    if (!user?.id) return;
    if (userRole !== 'chief') return;

    let cancelled = false;
    let lastCheckedAt = Date.now();

    const POLL_MS = 8000;
    const poll = async () => {
      const since = new Date(lastCheckedAt).toISOString();
      lastCheckedAt = Date.now();

      // 1) Нужно разрешить выполнение (pending, но разрешения на старт ещё нет)
      const { data: pendingToApprove, error: errPending } = await supabase
        .from('maintenance_requests')
        .select('id, request_number, title, status, updated_at, chief_approved_to_start_at')
        .eq('status', 'pending')
        .is('chief_approved_to_start_at', null)
        .gte('updated_at', since)
        .order('updated_at', { ascending: false })
        .limit(20);

      if (!cancelled && !errPending && (pendingToApprove ?? []).length > 0) {
        for (const r of pendingToApprove ?? []) {
          const key = `${r.id}:start`;
          if (notifiedKeysRef.current.has(key)) continue;
          notifiedKeysRef.current.add(key);

          const num = r.request_number || '';
          const title = r.title || 'Заявка без названия';
          toast({
            title: 'Нужно разрешить выполнение',
            description: [num ? `№ ${num}` : null, title].filter(Boolean).join(' — '),
          });
        }
      }

      // 2) Нужно подтвердить приём работы (pending_chief_approval)
      const { data: pendingChiefApproval, error: errApprove } = await supabase
        .from('maintenance_requests')
        .select('id, request_number, title, status, updated_at')
        .eq('status', 'pending_chief_approval')
        .gte('updated_at', since)
        .order('updated_at', { ascending: false })
        .limit(20);

      if (!cancelled && !errApprove && (pendingChiefApproval ?? []).length > 0) {
        for (const r of pendingChiefApproval ?? []) {
          const key = `${r.id}:accept`;
          if (notifiedKeysRef.current.has(key)) continue;
          notifiedKeysRef.current.add(key);

          const num = r.request_number || '';
          const title = r.title || 'Заявка без названия';
          toast({
            title: 'Заявка на подтверждение',
            description: [num ? `№ ${num}` : null, title].filter(Boolean).join(' — '),
          });
        }
      }
    };

    // Первый запуск сразу после монтирования
    poll();
    const intervalId = setInterval(poll, POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [user?.id, userRole, toast]);

  return null;
}

