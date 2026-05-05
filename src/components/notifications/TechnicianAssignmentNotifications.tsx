import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';

/**
 * Подписка на назначение заявок текущему пользователю (технику).
 * При INSERT/UPDATE в maintenance_requests, если assigned_to === текущий пользователь,
 * показывается toast с текстом заявки.
 * В Supabase: Database → Replication → включите публикацию для таблицы maintenance_requests.
 */
export function TechnicianAssignmentNotifications() {
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`assignments:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'maintenance_requests',
        },
        (payload) => {
          const newRow = payload.new as {
            assigned_to?: string | null;
            title?: string | null;
            request_number?: string | null;
            description?: string | null;
          };
          const oldRow = payload.old as { assigned_to?: string | null } | undefined;

          const assignedToMe = newRow.assigned_to === user.id;
          const wasNotAssignedToMe = !oldRow || oldRow.assigned_to !== user.id;

          if (assignedToMe && (payload.eventType === 'INSERT' || wasNotAssignedToMe)) {
            const num = newRow.request_number || '';
            const title = newRow.title || 'Без названия';
            const desc = newRow.description
              ? (newRow.description.length > 80 ? newRow.description.slice(0, 80) + '…' : newRow.description)
              : '';

            toast({
              title: 'Вам назначена заявка',
              description: [num, title, desc].filter(Boolean).join(' — ') || title,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, toast]);

  return null;
}
