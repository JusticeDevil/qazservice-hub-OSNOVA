import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Search, FileText, Loader2, User, Clock, Mail, Phone, UserCircle, Bot, MessageCircle, Sparkles } from 'lucide-react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import ReactMarkdown from 'react-markdown';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { EQUIPMENT_GROUP_LABELS, getEquipmentByGroup } from '@/lib/equipment-groups';

interface MaintenanceRequest {
  id: string;
  request_number: string | null;
  title: string;
  description: string | null;
  equipment_id: string | null;
  requester_id: string | null;
  assigned_to: string | null;
  status: 'pending' | 'in_progress' | 'pending_chief_approval' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'critical';
  created_at: string;
  completed_at: string | null;
  chief_approved_at: string | null;
  chief_approved_by: string | null;
  chief_approved_to_start_at: string | null;
  chief_approved_to_start_by: string | null;
  actual_cost: number | null;
  requester_name?: string | null;
  requester_email?: string | null;
  requester_phone?: string | null;
  ai_suggestions?: {
    possible_causes?: string[];
    steps?: string[];
    summary?: string;
  } | null;
}

interface Equipment {
  id: string;
  name: string;
  category: string | null;
}

interface Profile {
  user_id: string;
  full_name: string;
  contact_email?: string | null;
  contact_phone?: string | null;
}

const RequestsPage = () => {
  const { userRole, user } = useAuth();
  const { toast } = useToast();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [technicians, setTechnicians] = useState<Profile[]>([]);
  const [requesterProfiles, setRequesterProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);
  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [completingRequestId, setCompletingRequestId] = useState<string | null>(null);
  const [completeActualCost, setCompleteActualCost] = useState<string>('');
  const [completeSubmitting, setCompleteSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [plannedDialogOpen, setPlannedDialogOpen] = useState(false);
  const [plannedSubmitting, setPlannedSubmitting] = useState(false);
  const [plannedEquipmentId, setPlannedEquipmentId] = useState('');
  const [plannedTechnicianId, setPlannedTechnicianId] = useState('');
  const [plannedDate, setPlannedDate] = useState(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [plannedNote, setPlannedNote] = useState('');
  const [bulkPlannedDialogOpen, setBulkPlannedDialogOpen] = useState(false);
  const [bulkPlannedSubmitting, setBulkPlannedSubmitting] = useState(false);
  const [bulkPlannedMonth, setBulkPlannedMonth] = useState(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [autoAssignLoading, setAutoAssignLoading] = useState(false);
  const [assigningRequestId, setAssigningRequestId] = useState<string | null>(null);
  const [aiAnalyzingId, setAiAnalyzingId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatRequest, setChatRequest] = useState<MaintenanceRequest | null>(null);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [expandedAiRequestId, setExpandedAiRequestId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    equipment_id: '',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'critical',
    status: 'pending' as 'pending' | 'in_progress' | 'pending_chief_approval' | 'completed' | 'cancelled',
  });
  const [equipmentType, setEquipmentType] = useState<string>('');
  const [customEquipmentName, setCustomEquipmentName] = useState('');

  const subItemsFromDb = equipmentType && equipmentType !== 'other'
    ? equipment.filter((e) => (e.category || '') === equipmentType)
    : [];
  const subItemsFixed = equipmentType && equipmentType !== 'other' ? getEquipmentByGroup(equipmentType) : [];
  const subItemNamesFromDb = new Set(subItemsFromDb.map((e) => e.name));
  const equipmentByCategory = [
    ...subItemsFromDb,
    ...subItemsFixed.filter((name) => !subItemNamesFromDb.has(name)).map((name) => ({ id: name, name, category: equipmentType })),
  ];
  const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

  const fetchData = async () => {
    try {
      // RLS policies will automatically filter for employees (only their own requests)
      // For employees, we explicitly filter by requester_id for clarity
      let query = supabase
        .from('maintenance_requests')
        .select('*');
      
      if (userRole === 'employee') {
        query = query.eq('requester_id', user?.id);
      }
      
      const { data: requestsData } = await query.order('created_at', { ascending: false });
      const typedRequestsData = (requestsData ?? []) as MaintenanceRequest[];

      const { data: equipmentData } = await supabase.from('equipment').select('id, name, category');
      
      // Список техников загружается в отдельном useEffect (как на странице «Управление командой»)

      // Fetch requester profiles (for "who created" contact info)
      const requesterIds = [...new Set(typedRequestsData.map((r) => r.requester_id).filter(Boolean))] as string[];
      if (requesterIds.length > 0) {
        const { data: reqProfiles } = await supabase
          .from('profiles')
          .select('user_id, full_name, contact_email, contact_phone')
          .in('user_id', requesterIds);
        const map: Record<string, Profile> = {};
        (reqProfiles || []).forEach((p: Profile) => { map[p.user_id] = p; });
        setRequesterProfiles(map);
      } else {
        setRequesterProfiles({});
      }

      setRequests(typedRequestsData);
      setEquipment(equipmentData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user?.id, userRole]);

  // Список техников: сначала RPC (если есть в БД), иначе — все профили + роль по каждому (как на странице «Управление командой»)
  useEffect(() => {
    if (!user || (userRole !== 'administrator' && userRole !== 'technician' && userRole !== 'chief')) {
      setTechnicians([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        let list: Profile[] = [];
        const { data: rpcData, error: rpcError } = await supabase.rpc('get_assignable_users' as any);
        if (!rpcError && rpcData && Array.isArray(rpcData) && rpcData.length > 0) {
          list = rpcData.map((row: { user_id: string; full_name: string }) => ({
            user_id: row.user_id,
            full_name: row.full_name || '—',
          }));
        }
        if (list.length === 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('user_id, full_name, contact_email, contact_phone');
          if (profiles && profiles.length > 0) {
            for (const profile of profiles) {
              if (cancelled) return;
              const { data: roleData } = await supabase
                .from('user_roles')
                .select('role')
                .eq('user_id', profile.user_id)
                .maybeSingle();
              const role = (roleData?.role as string) || 'employee';
              if (role === 'technician') list.push(profile);
            }
          }
        }
        if (list.length === 0) {
          const { data: roleRows } = await supabase
            .from('user_roles')
            .select('user_id')
            .eq('role', 'technician');
          const techIds = (roleRows || []).map((r: { user_id: string }) => r.user_id);
          if (techIds.length > 0) {
            const { data: profilesByRole } = await supabase
              .from('profiles')
              .select('user_id, full_name, contact_email, contact_phone')
              .in('user_id', techIds);
            if (profilesByRole?.length) list = profilesByRole;
          }
        }
        if (!cancelled) setTechnicians(list);
      } catch (err) {
        if (!cancelled) setTechnicians([]);
        console.error('Error fetching technicians:', err);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id, userRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);

    try {
      // Get equipment name for title
      let equipmentName = 'Оборудование';
      let equipmentId: string | null = null;
      
      if (equipmentType === 'other') {
        equipmentName = customEquipmentName;
        const existingEq = equipment.find(eq => eq.name === customEquipmentName);
        if (existingEq) {
          equipmentId = existingEq.id;
        } else {
          const { data: newEq, error: eqError } = await supabase
            .from('equipment')
            .insert({ name: customEquipmentName, status: 'active' })
            .select()
            .single();
          if (!eqError && newEq) {
            equipmentId = newEq.id;
          }
        }
      } else {
        const sel = formData.equipment_id;
        if (sel && sel !== '__create__') {
          if (isUuid(sel)) {
            const foundEq = equipment.find((eq) => eq.id === sel);
            equipmentName = foundEq?.name || equipmentType;
            equipmentId = sel;
          } else {
            equipmentName = sel;
            const foundEq = equipment.find((eq) => eq.name === sel);
            if (foundEq) {
              equipmentId = foundEq.id;
            } else {
              const { data: newEq, error: eqError } = await supabase
                .from('equipment')
                .insert({ name: sel, category: equipmentType, status: 'active' })
                .select()
                .single();
              if (!eqError && newEq) equipmentId = newEq.id;
            }
          }
        } else {
          equipmentName = equipmentType;
          const { data: newEq, error: eqError } = await supabase
            .from('equipment')
            .insert({ name: equipmentType, category: equipmentType, status: 'active' })
            .select()
            .single();
          if (!eqError && newEq) equipmentId = newEq.id;
        }
      }
      
      const { data: inserted, error } = await supabase
        .from('maintenance_requests')
        .insert({
          title: equipmentName,
          description: formData.description,
          equipment_id: equipmentId,
          priority: formData.priority,
          status: formData.status,
          requester_id: user?.id,
        })
        .select('id')
        .single();

      if (error) throw error;
      const newId = inserted?.id;
      toast({ title: 'Заявка успешно отправлена' });
      setDialogOpen(false);
      resetForm();
      fetchData();

      if (newId && formData.description?.trim()) {
        setAiAnalyzingId(newId);
        (async () => {
          try {
            const { data: aiData, error: aiError } = await supabase.functions.invoke('ai-assistant', {
              body: {
                action: 'analyze',
                description: formData.description,
                equipment_name: equipmentName,
              },
            });
            if (!aiError && aiData?.suggestions) {
              await supabase
                .from('maintenance_requests')
                .update({ ai_suggestions: aiData.suggestions })
                .eq('id', newId);
              fetchData();
            }
          } catch (_e) {
            /* ignore */
          } finally {
            setAiAnalyzingId(null);
          }
        })();
      }
    } catch (error: any) {
      toast({
        title: 'Ошибка',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setFormLoading(false);
    }
  };

  const handleStatusChange = async (id: string, status: MaintenanceRequest['status']) => {
    if (status === 'completed') {
      setCompletingRequestId(id);
      setCompleteActualCost('');
      setCompleteDialogOpen(true);
      return;
    }
    try {
      const updates: any = { status };
      const { error } = await supabase
        .from('maintenance_requests')
        .update(updates)
        .eq('id', id);

      if (error) throw error;
      toast({ title: 'Статус обновлен' });
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Ошибка',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleCompleteWithCost = async () => {
    if (!completingRequestId) return;
    setCompleteSubmitting(true);
    try {
      const actualCost = completeActualCost.trim() ? parseFloat(completeActualCost.replace(/,/, '.')) : null;
      if (completeActualCost.trim() && (isNaN(actualCost!) || actualCost! < 0)) {
        toast({ title: 'Введите корректную сумму', variant: 'destructive' });
        setCompleteSubmitting(false);
        return;
      }
      const { error } = await supabase
        .from('maintenance_requests')
        .update({
          status: 'pending_chief_approval',
          completed_at: new Date().toISOString(),
          actual_cost: actualCost,
        })
        .eq('id', completingRequestId);

      if (error) throw error;
      toast({ title: 'Заявка отмечена выполненной. Ожидает подтверждения начальника.' });
      setCompleteDialogOpen(false);
      setCompletingRequestId(null);
      setCompleteActualCost('');
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Ошибка',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setCompleteSubmitting(false);
    }
  };

  const handleChiefApproveToStart = async (id: string) => {
    try {
      const { error } = await supabase
        .from('maintenance_requests')
        .update({
          chief_approved_to_start_at: new Date().toISOString(),
          chief_approved_to_start_by: user?.id ?? null,
        })
        .eq('id', id);
      if (error) throw error;
      toast({ title: 'Заявка разрешена к выполнению. Можно назначить техника.' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    }
  };

  const handleChiefRejectToStart = async (request: MaintenanceRequest) => {
    try {
      const rejectStamp = new Date().toLocaleString('ru-RU');
      const newDescription = `${request.description || ''}\n\n[Отказ в начале работ] ${rejectStamp}`.trim();
      const { error } = await supabase
        .from('maintenance_requests')
        .update({
          status: 'cancelled',
          description: newDescription,
        })
        .eq('id', request.id);
      if (error) throw error;
      toast({ title: 'Выполнение отклонено', description: 'Заявка переведена в статус «Отменено».' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    }
  };

  const handleChiefApprove = async (id: string) => {
    try {
      const { error } = await supabase
        .from('maintenance_requests')
        .update({
          status: 'completed',
          chief_approved_at: new Date().toISOString(),
          chief_approved_by: user?.id ?? null,
        })
        .eq('id', id);
      if (error) throw error;
      toast({ title: 'Приём работы подтверждён. Заявка учтена в отчётах.' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    }
  };

  const handleAssign = async (id: string, technicianId: string) => {
    if (!technicianId) return;
    setAssigningRequestId(id);
    try {
      const { error } = await supabase
        .from('maintenance_requests')
        .update({ assigned_to: technicianId, status: 'in_progress' })
        .eq('id', id);

      if (error) throw error;
      toast({ title: 'Техник назначен' });
      await fetchData();
    } catch (error: any) {
      toast({
        title: 'Ошибка',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setAssigningRequestId(null);
    }
  };

  const handleCreatePlannedMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plannedEquipmentId || !plannedTechnicianId || !plannedDate) {
      toast({ title: 'Заполните обязательные поля', variant: 'destructive' });
      return;
    }
    setPlannedSubmitting(true);
    try {
      const eq = equipment.find((x) => x.id === plannedEquipmentId);
      const equipmentName = eq?.name || 'Оборудование';
      const plannedDescription = [
        `[Плановое ТО] Дата по графику: ${plannedDate}`,
        plannedNote.trim() ? `Комментарий: ${plannedNote.trim()}` : '',
      ].filter(Boolean).join('\n');

      const { error } = await supabase
        .from('maintenance_requests')
        .insert({
          title: `Плановое ТО: ${equipmentName}`,
          description: plannedDescription,
          equipment_id: plannedEquipmentId,
          requester_id: user?.id ?? null,
          assigned_to: plannedTechnicianId,
          priority: 'medium',
          status: 'in_progress',
          chief_approved_to_start_at: new Date().toISOString(),
          chief_approved_to_start_by: user?.id ?? null,
        });
      if (error) throw error;

      toast({ title: 'Плановое ТО создано', description: 'Техник назначен и получил уведомление.' });
      setPlannedDialogOpen(false);
      setPlannedEquipmentId('');
      setPlannedTechnicianId('');
      setPlannedNote('');
      fetchData();
    } catch (error: any) {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    } finally {
      setPlannedSubmitting(false);
    }
  };

  const handleCreateBulkMonthlyMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkPlannedMonth) {
      toast({ title: 'Укажите месяц', variant: 'destructive' });
      return;
    }
    if (!technicians.length) {
      toast({ title: 'Нет техников', description: 'Сначала добавьте хотя бы одного техника.', variant: 'destructive' });
      return;
    }

    setBulkPlannedSubmitting(true);
    try {
      const [yearStr, monthStr] = bulkPlannedMonth.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);
      const monthStart = new Date(year, month - 1, 1, 0, 0, 0);
      const monthEnd = new Date(year, month, 0, 23, 59, 59);
      const scheduleDate = `${yearStr}-${monthStr}-01`;

      const { data: equipmentRows, error: eqError } = await supabase
        .from('equipment')
        .select('id, name, status')
        .neq('status', 'inactive')
        .order('name', { ascending: true });
      if (eqError) throw eqError;
      const equipments = (equipmentRows || []) as Array<{ id: string; name: string; status: string }>;
      if (!equipments.length) {
        toast({ title: 'Нет оборудования', description: 'Нет доступного оборудования для планового ТО.' });
        setBulkPlannedSubmitting(false);
        return;
      }

      // Не создаём дубликаты в одном месяце по той же единице оборудования.
      const { data: existingRows, error: exError } = await supabase
        .from('maintenance_requests')
        .select('equipment_id, status, title, created_at')
        .gte('created_at', monthStart.toISOString())
        .lte('created_at', monthEnd.toISOString())
        .ilike('title', 'Плановое ТО:%');
      if (exError) throw exError;
      const existingEqIds = new Set(
        (existingRows || [])
          .filter((r: { equipment_id: string | null; status: string }) => r.equipment_id && r.status !== 'cancelled')
          .map((r: { equipment_id: string | null }) => r.equipment_id as string)
      );

      const toCreate = equipments.filter((eq) => !existingEqIds.has(eq.id));
      if (!toCreate.length) {
        toast({ title: 'Нечего создавать', description: 'Плановые ТО на этот месяц уже созданы.' });
        setBulkPlannedDialogOpen(false);
        setBulkPlannedSubmitting(false);
        return;
      }

      // Равномерное распределение: round-robin по всем техникам.
      const techIds = technicians.map((t) => t.user_id);
      const nowIso = new Date().toISOString();
      const inserts = toCreate.map((eq, idx) => ({
        title: `Плановое ТО: ${eq.name}`,
        description: `[Плановое ТО] Обязательное ежемесячное ТО по графику.\nДата по графику: ${scheduleDate}\nМесяц плана: ${bulkPlannedMonth}`,
        equipment_id: eq.id,
        requester_id: user?.id ?? null,
        assigned_to: techIds[idx % techIds.length],
        priority: 'medium',
        status: 'in_progress' as const,
        chief_approved_to_start_at: nowIso,
        chief_approved_to_start_by: user?.id ?? null,
      }));

      const { error: insError } = await supabase
        .from('maintenance_requests')
        .insert(inserts);
      if (insError) throw insError;

      toast({
        title: 'Ежемесячное ТО создано',
        description: `Создано заявок: ${inserts.length}. Назначение распределено равномерно между техниками.`,
      });
      setBulkPlannedDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    } finally {
      setBulkPlannedSubmitting(false);
    }
  };

  const handleChatSend = async () => {
    if (!chatRequest || !chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setChatLoading(true);
    try {
      let data: { reply?: string } | null = null;
      let err: Error | null = null;
      const payload = {
        action: 'chat',
        message: userMsg,
        history: chatMessages,
        equipment_name: chatRequest.title,
        request_description: chatRequest.description ?? undefined,
      };
      let invoked = await supabase.functions.invoke('ai-assistant', { body: payload });
      if (invoked.error) err = invoked.error as unknown as Error;
      else data = invoked.data;

      // Fallback: прямой fetch при любой ошибке invoke (сеть, CORS, 401 и т.д.)
      if (err) {
        const url = import.meta.env.VITE_SUPABASE_URL;
        const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
        if (url && key) {
          try {
            const res = await fetch(`${url}/functions/v1/ai-assistant`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`,
                'apikey': key,
              },
              body: JSON.stringify(payload),
            });
            const raw = await res.json().catch(() => ({}));
            if (res.ok && raw.reply != null) {
              data = { reply: raw.reply };
              err = null;
            } else if (!res.ok) {
              err = new Error(raw?.error ?? `${res.status} ${JSON.stringify(raw)}`);
            }
          } catch (fetchErr) {
            err = fetchErr instanceof Error ? fetchErr : new Error(String(fetchErr));
          }
        }
      }
      if (err) throw err;
      const reply = (data?.reply ?? '').trim() || 'Нет ответа';
      setChatMessages((prev) => [...prev, { role: 'model', content: reply }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const hint = msg.includes('Failed to fetch') || msg.includes('fetch') || msg.includes('Failed to send')
        ? ' Проверьте .env: VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY (используйте anon public из вкладки Legacy, не sb_publishable_). Перезапустите npm run dev.'
        : msg.includes('GEMINI') || msg.includes('API')
        ? ' Убедитесь, что в Supabase (Edge Functions → Secrets) задан секрет GEMINI_API_KEY.'
        : '';
      setChatMessages((prev) => [...prev, {
        role: 'model',
        content: `Ошибка запроса к ИИ.${hint}\n\nТехнически: ${msg}`,
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const formatSuggestionsAsMessage = (suggestions: NonNullable<MaintenanceRequest['ai_suggestions']>): string => {
    const parts: string[] = [];
    parts.push('**Предварительный план по этой заявке:**\n');
    if (suggestions.summary) parts.push(suggestions.summary + '\n');
    if (suggestions.possible_causes && suggestions.possible_causes.length > 0) {
      parts.push('\n**Возможные причины:**\n');
      suggestions.possible_causes.forEach((c) => parts.push(`* ${c}\n`));
    }
    if (suggestions.steps && suggestions.steps.length > 0) {
      parts.push('\n**Рекомендуемые шаги:**\n');
      suggestions.steps.forEach((s, i) => parts.push(`${i + 1}. ${s}\n`));
    }
    return parts.join('').trim();
  };

  const openChatForRequest = (request: MaintenanceRequest) => {
    setChatRequest(request);
    const suggestions = request.ai_suggestions;
    const initialMessages: { role: 'user' | 'model'; content: string }[] = [];
    if (suggestions && (suggestions.summary || (suggestions.possible_causes?.length ?? 0) > 0 || (suggestions.steps?.length ?? 0) > 0)) {
      initialMessages.push({ role: 'model', content: formatSuggestionsAsMessage(suggestions) });
    }
    setChatMessages(initialMessages);
    setChatOpen(true);

    // Если рекомендаций ещё нет, но есть описание — запросить анализ и показать в чате
    if (initialMessages.length === 0 && request.description?.trim()) {
      const loadingMsg = 'Формирую предварительный план по заявке...';
      setChatMessages((prev) => [...prev, { role: 'model', content: loadingMsg }]);
      (async () => {
        try {
          const url = import.meta.env.VITE_SUPABASE_URL;
          const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
          const payload = {
            action: 'analyze',
            description: request.description,
            equipment_name: request.title ?? undefined,
          };
          let raw: { suggestions?: typeof suggestions } = {};
          const invoked = await supabase.functions.invoke('ai-assistant', { body: payload });
          if (!invoked.error && invoked.data) {
            raw = invoked.data as { suggestions?: typeof suggestions };
          } else if (url && key) {
            const res = await fetch(`${url}/functions/v1/ai-assistant`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}`, 'apikey': key },
              body: JSON.stringify(payload),
            });
            raw = await res.json().catch(() => ({}));
          }
          const newSuggestions = raw?.suggestions;
          if (newSuggestions && (newSuggestions.summary || (newSuggestions.possible_causes?.length ?? 0) > 0 || (newSuggestions.steps?.length ?? 0) > 0)) {
            await supabase.from('maintenance_requests').update({ ai_suggestions: newSuggestions }).eq('id', request.id);
            setRequests((prev) => prev.map((r) => (r.id === request.id ? { ...r, ai_suggestions: newSuggestions } : r)));
            setChatRequest((prev) => (prev?.id === request.id ? { ...prev, ai_suggestions: newSuggestions } : prev));
            setChatMessages((prev) =>
              prev.map((m) => (m.content === loadingMsg ? { role: 'model' as const, content: formatSuggestionsAsMessage(newSuggestions) } : m))
            );
          } else {
            setChatMessages((prev) =>
              prev.map((m) => (m.content === loadingMsg ? { role: 'model' as const, content: 'Не удалось сформировать предварительный план. Задайте вопрос ниже.' } : m))
            );
          }
        } catch {
          setChatMessages((prev) =>
            prev.map((m) => (m.content === loadingMsg ? { role: 'model' as const, content: 'Ошибка при загрузке плана. Задайте вопрос ниже.' } : m))
          );
        }
      })();
    }
  };

  const resetForm = () => {
    setEquipmentType('');
    setCustomEquipmentName('');
    setFormData({
      title: '',
      description: '',
      equipment_id: '',
      priority: 'medium',
      status: 'pending',
    });
  };

  const handleAutoAssignAll = async () => {
    if (userRole !== 'administrator' && userRole !== 'admin' && userRole !== 'chief') return;
    setAutoAssignLoading(true);
    try {
      const { data, error } = await supabase.rpc('auto_assign_all_pending' as any);
      if (error) throw error;
      const rpcResult = (data ?? {}) as { assigned?: number; no_technician?: number };
      const assigned = rpcResult.assigned ?? 0;
      const noTech = rpcResult.no_technician ?? 0;
      if (assigned > 0 || noTech > 0) {
        toast({
          title: 'Автоназначение выполнено',
          description: assigned > 0
            ? `Назначено заявок: ${assigned}.${noTech > 0 ? ` Не назначено (нет техников): ${noTech}.` : ''}`
            : noTech > 0
              ? `В системе нет техников. Не назначено заявок: ${noTech}.`
              : undefined,
        });
      } else {
        toast({ title: 'Нет заявок для назначения', description: 'Все заявки уже назначены или отсутствуют заявки в ожидании.' });
      }
      fetchData();
    } catch (e: unknown) {
      toast({ title: 'Ошибка', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setAutoAssignLoading(false);
    }
  };

  const filteredRequests = requests.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const statusLabel =
      r.status === 'pending' && !r.chief_approved_to_start_at ? 'ожидает подтверждения начало' :
      r.status === 'pending' ? 'ожидание' :
      r.status === 'in_progress' ? 'в работе' :
      r.status === 'pending_chief_approval' ? 'ожидает подтверждения прием' :
      r.status === 'completed' ? 'завершено' : 'отменено';
    return (
      r.title.toLowerCase().includes(q) ||
      (r.request_number || '').toLowerCase().includes(q) ||
      statusLabel.includes(q)
    );
  });

  const priorityColors = {
    low: 'bg-muted text-muted-foreground',
    medium: 'bg-primary/20 text-primary',
    high: 'bg-warning/20 text-warning',
    critical: 'bg-destructive/20 text-destructive',
  };

  const statusColors = {
    pending: 'status-pending',
    in_progress: 'bg-primary',
    pending_chief_approval: 'bg-warning/20 text-warning',
    completed: 'status-active',
    cancelled: 'bg-muted-foreground',
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              {userRole === 'employee' ? 'Мои заявки' : 'Заявки'}
            </h1>
            <p className="text-muted-foreground mt-1">
              {userRole === 'employee' 
                ? 'Просмотр ваших заявок на техническое обслуживание'
                : 'Управление заявками на техническое обслуживание'}
            </p>
            {(userRole === 'administrator' || userRole === 'chief') && (
              <p className="text-xs text-muted-foreground mt-1">
                Новые заявки автоматически назначаются на техника с наименьшей загрузкой. Кнопка «Автоназначение» — для уже созданных заявок без назначения.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(userRole === 'administrator' || userRole === 'admin' || userRole === 'chief') && (
              <Button
                variant="outline"
                onClick={handleAutoAssignAll}
                disabled={autoAssignLoading}
                title="Назначить техников на все заявки в ожидании (по загрузке и приоритету)"
              >
                <Bot className="h-4 w-4" />
                {autoAssignLoading ? 'Назначаем...' : 'Автоназначение'}
              </Button>
            )}
            {(userRole === 'administrator' || userRole === 'chief') && (
              <Dialog open={plannedDialogOpen} onOpenChange={setPlannedDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Plus className="h-4 w-4" />
                    Плановое ТО
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-border">
                  <DialogHeader>
                    <DialogTitle>Создать обязательное плановое ТО</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreatePlannedMaintenance} className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Оборудование *</label>
                      <Select value={plannedEquipmentId} onValueChange={setPlannedEquipmentId}>
                        <SelectTrigger className="bg-secondary border-border">
                          <SelectValue placeholder="Выберите оборудование" />
                        </SelectTrigger>
                        <SelectContent>
                          {equipment.map((eq) => (
                            <SelectItem key={eq.id} value={eq.id}>{eq.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Техник *</label>
                      <Select value={plannedTechnicianId} onValueChange={setPlannedTechnicianId}>
                        <SelectTrigger className="bg-secondary border-border">
                          <SelectValue placeholder="Выберите техника" />
                        </SelectTrigger>
                        <SelectContent>
                          {technicians.map((tech) => (
                            <SelectItem key={tech.user_id} value={tech.user_id}>{tech.full_name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Дата по графику *</label>
                      <Input
                        type="date"
                        value={plannedDate}
                        onChange={(e) => setPlannedDate(e.target.value)}
                        className="bg-secondary border-border"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Комментарий (необязательно)</label>
                      <Textarea
                        value={plannedNote}
                        onChange={(e) => setPlannedNote(e.target.value)}
                        placeholder="Например: ежемесячное обязательное ТО по графику"
                        className="bg-secondary border-border"
                      />
                    </div>
                    <Button type="submit" variant="hero" className="w-full" disabled={plannedSubmitting}>
                      {plannedSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Создать и назначить'}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
            {(userRole === 'administrator' || userRole === 'chief') && (
              <Dialog open={bulkPlannedDialogOpen} onOpenChange={setBulkPlannedDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Plus className="h-4 w-4" />
                    Ежемесячное ТО (всем)
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-border">
                  <DialogHeader>
                    <DialogTitle>Распределить обязательное ежемесячное ТО</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreateBulkMonthlyMaintenance} className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Месяц плана *</label>
                      <Input
                        type="month"
                        value={bulkPlannedMonth}
                        onChange={(e) => setBulkPlannedMonth(e.target.value)}
                        className="bg-secondary border-border"
                        required
                      />
                    </div>
                    <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm text-muted-foreground">
                      Будут созданы заявки «Плановое ТО» для всего активного оборудования и равномерно распределены по всем техникам.
                      Уже созданные заявки в выбранном месяце дублироваться не будут.
                    </div>
                    <Button type="submit" variant="hero" className="w-full" disabled={bulkPlannedSubmitting}>
                      {bulkPlannedSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Подтвердить и создать'}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          <Dialog open={dialogOpen} onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button variant="hero">
                <Plus className="h-4 w-4" />
                Новая заявка
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle>Создать заявку на обслуживание</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Тип оборудования *</label>
                  <Select
                    value={equipmentType}
                    onValueChange={(value) => {
                      setEquipmentType(value);
                      setFormData((prev) => ({ ...prev, equipment_id: '' }));
                      setCustomEquipmentName('');
                    }}
                    required
                  >
                    <SelectTrigger className="bg-secondary border-border">
                      <SelectValue placeholder="Выберите тип (измерительное, обрабатывающее…)" />
                    </SelectTrigger>
                    <SelectContent>
                      {EQUIPMENT_GROUP_LABELS.map((group) => (
                        <SelectItem key={group} value={group}>
                          {group}
                        </SelectItem>
                      ))}
                      <SelectItem value="other">Другое</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {equipmentType && equipmentType !== 'other' && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Оборудование типа «{equipmentType}» *</label>
                    <Select
                      value={formData.equipment_id || (equipmentByCategory.length === 0 ? '__create__' : '')}
                      onValueChange={(value) => setFormData((prev) => ({ ...prev, equipment_id: value }))}
                      required
                    >
                      <SelectTrigger className="bg-secondary border-border">
                        <SelectValue placeholder="Выберите оборудование" />
                      </SelectTrigger>
                      <SelectContent>
                        {equipmentByCategory.map((eq) => (
                          <SelectItem key={eq.id} value={isUuid(eq.id) ? eq.id : eq.name}>
                            {eq.name}
                          </SelectItem>
                        ))}
                        {equipmentByCategory.length === 0 && (
                          <SelectItem value="__create__">Нет в списке — будет создано по типу</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {equipmentType === 'other' && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Название оборудования *</label>
                    <Input
                      value={customEquipmentName}
                      onChange={(e) => setCustomEquipmentName(e.target.value)}
                      required
                      placeholder="Введите название оборудования"
                      className="bg-secondary border-border"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Описание проблемы *</label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Подробное описание проблемы..."
                    required
                    className="bg-secondary border-border"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Приоритет *</label>
                  <Select
                    value={formData.priority}
                    onValueChange={(v) => setFormData({ ...formData, priority: v as typeof formData.priority })}
                  >
                    <SelectTrigger className="bg-secondary border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Низкий</SelectItem>
                      <SelectItem value="medium">Средний</SelectItem>
                      <SelectItem value="high">Высокий</SelectItem>
                      <SelectItem value="critical">Критический</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" variant="hero" className="w-full" disabled={formLoading}>
                  {formLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Отправить заявку'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {/* Search */}
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Поиск заявок..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-secondary border-border"
              />
            </div>
          </CardContent>
        </Card>

        {/* Requests Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredRequests.length === 0 ? (
          <Card className="border-border bg-card">
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <FileText className="h-12 w-12 mb-4 opacity-50" />
              <p>Заявки не найдены</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRequests.map((request, index) => (
              <motion.div
                key={request.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="border-border bg-card hover:shadow-glow transition-shadow">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-mono font-semibold text-primary">
                        {request.request_number
                          ? `Заявка № ${request.request_number}`
                          : `Заявка № ${request.id.slice(-8).toUpperCase()}`}
                      </span>
                      <Badge className={priorityColors[request.priority]}>
                        {request.priority === 'low' ? 'Низкий' :
                         request.priority === 'medium' ? 'Средний' :
                         request.priority === 'high' ? 'Высокий' : 'Критический'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mb-3">
                      <span className={cn('h-2.5 w-2.5 rounded-full', statusColors[request.status])} />
                        <span className="text-sm text-muted-foreground capitalize">
                          {request.status === 'pending' && !request.chief_approved_to_start_at ? 'Ожидает подтверждения (начало)' :
                           request.status === 'pending' ? 'Ожидание (можно назначить техника)' :
                           request.status === 'in_progress' ? 'В работе' :
                           request.status === 'pending_chief_approval' ? 'Ожидает подтверждения (приём)' :
                           request.status === 'completed' ? 'Завершено' : 'Отменено'}
                        </span>
                    </div>

                    <h3 className="font-semibold text-foreground mb-2 line-clamp-2">{request.title}</h3>
                    {request.description && (
                      <p className="text-sm text-muted-foreground mb-4 line-clamp-6 whitespace-pre-line break-words">
                        {request.description}
                      </p>
                    )}

                    <div className="text-xs text-muted-foreground mb-4">
                      Создано {new Date(request.created_at).toLocaleDateString('ru-RU')}
                    </div>

                    {/* Анализ ИИ в процессе */}
                    {aiAnalyzingId === request.id && (
                      <div className="mb-4 p-3 rounded-lg bg-primary/10 border border-primary/20 flex items-center gap-2 text-sm text-primary">
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                        Анализ ИИ...
                      </div>
                    )}

                    {/* Советы ИИ — предварительный план по описанию заявки (свёрнут по умолчанию) */}
                    {request.ai_suggestions && aiAnalyzingId !== request.id && (
                      <div className="mb-4 rounded-lg bg-primary/5 border border-primary/20 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setExpandedAiRequestId((id) => (id === request.id ? null : request.id))}
                          className="w-full p-3 text-left flex items-center justify-between gap-2 hover:bg-primary/10 transition-colors"
                        >
                          <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                            <Sparkles className="h-3.5 w-3.5" />
                            Советы ИИ
                          </div>
                          <span className="text-xs text-primary shrink-0">
                            {expandedAiRequestId === request.id ? 'Свернуть' : 'Развернуть'}
                          </span>
                        </button>
                        <div
                          className={cn(
                            'px-3 pb-3 transition-[max-height] duration-200 ease-out',
                            expandedAiRequestId === request.id ? 'max-h-[2000px]' : 'max-h-0 overflow-hidden'
                          )}
                        >
                          <p className="text-xs text-muted-foreground mb-2">
                            Предварительный план действий по описанию заявки (для техника).
                          </p>
                          {request.ai_suggestions.summary && (
                            <p className="text-sm text-foreground mb-2">{request.ai_suggestions.summary}</p>
                          )}
                          {request.ai_suggestions.possible_causes && request.ai_suggestions.possible_causes.length > 0 && (
                            <div className="mb-2">
                              <span className="text-xs font-medium text-muted-foreground">Возможные причины: </span>
                              <ul className="text-sm list-disc list-inside mt-1">
                                {request.ai_suggestions.possible_causes.map((c, i) => (
                                  <li key={i}>{c}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {request.ai_suggestions.steps && request.ai_suggestions.steps.length > 0 && (
                            <div>
                              <span className="text-xs font-medium text-muted-foreground">Рекомендуемые шаги: </span>
                              <ol className="text-sm list-decimal list-inside mt-1 space-y-0.5">
                                {request.ai_suggestions.steps.map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ol>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Кто создал заявку */}
                    {(userRole === 'administrator' || userRole === 'technician' || userRole === 'chief') &&
                      (request.requester_id || request.requester_name || request.requester_email || request.requester_phone) && (
                      <div className="mb-4 p-3 rounded-lg bg-secondary/50 border border-border">
                        <div className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                          <UserCircle className="h-3.5 w-3.5" />
                          {request.requester_id ? 'Создал заявку (для обратной связи)' : 'Заявка с сайта (без входа)'}
                        </div>
                        <ul className="text-sm space-y-1">
                          <li className="flex items-center gap-2">
                            <User className="h-3 w-3 text-muted-foreground" />
                            <span className="text-foreground">
                              {request.requester_id
                                ? (requesterProfiles[request.requester_id]?.full_name ?? '—')
                                : (request.requester_name || '—')}
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Mail className="h-3 w-3 text-muted-foreground" />
                            <span>
                              {request.requester_id
                                ? (requesterProfiles[request.requester_id]?.contact_email ?? '—')
                                : (request.requester_email || '—')}
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
                            <span className="break-all">
                              {request.requester_id
                                ? (requesterProfiles[request.requester_id]?.contact_phone ?? '—')
                                : (request.requester_phone || '—')}
                            </span>
                          </li>
                        </ul>
                      </div>
                    )}

                    {/* Кто назначен на заявку (техник) */}
                    {(userRole === 'administrator' || userRole === 'technician' || userRole === 'chief') && request.assigned_to && (
                      <p className="text-sm text-muted-foreground mb-2 flex items-center gap-1.5">
                        <User className="h-3.5 w-3 shrink-0" />
                        Назначен: <span className="text-foreground font-medium">{technicians.find(t => t.user_id === request.assigned_to)?.full_name ?? '—'}</span>
                      </p>
                    )}

                    {/* Техник отметил выполнение — показываем блок; начальник подтверждает → status completed, учёт в графиках */}
                    {(userRole === 'administrator' || userRole === 'chief') && (request.status === 'completed' || request.status === 'pending_chief_approval') && request.completed_at && (
                      <div className="mb-4 p-3 rounded-lg bg-primary/5 border border-primary/20">
                        <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {request.status === 'completed' ? 'Приём работы подтверждён' : 'Ожидает подтверждения'}
                        </div>
                        <div className="text-sm text-foreground">
                          Выполнено техником: {new Date(request.completed_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                          {request.assigned_to && (
                            <span className="block mt-1 text-muted-foreground">
                              Выполнил: {technicians.find(t => t.user_id === request.assigned_to)?.full_name ?? '—'}
                            </span>
                          )}
                          {request.actual_cost != null && (
                            <span className="block mt-1 text-primary font-medium">
                              Стоимость ремонта: {Number(request.actual_cost).toLocaleString('ru-RU')} ₸
                            </span>
                          )}
                          {request.status === 'pending_chief_approval' && userRole === 'chief' && (
                            <Button
                              variant="success"
                              size="sm"
                              className="mt-2 w-full"
                              onClick={() => handleChiefApprove(request.id)}
                            >
                              Подтвердить приём работы
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Подтверждение начальника перед работой: разрешить выполнение заявки */}
                    {userRole === 'chief' && request.status === 'pending' && !request.chief_approved_to_start_at && (
                      <div className="mb-4 p-3 rounded-lg bg-warning/10 border border-warning/30">
                        <p className="text-sm text-foreground mb-2">Ожидает подтверждения для начала работ.</p>
                        <Button
                          variant="default"
                          size="sm"
                          className="w-full text-center min-w-0"
                          onClick={() => handleChiefApproveToStart(request.id)}
                        >
                          <span className="truncate">Разрешить выполнение</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full text-center min-w-0 mt-2 border-destructive/50 text-destructive hover:bg-destructive/10"
                          onClick={() => handleChiefRejectToStart(request)}
                        >
                          <span className="truncate">Запретить выполнение</span>
                        </Button>
                      </div>
                    )}
                    {request.status === 'pending' && request.chief_approved_to_start_at && (userRole === 'administrator' || userRole === 'chief') && (
                      <p className="text-xs text-muted-foreground mb-2">Начальник разрешил выполнение. Назначьте техника.</p>
                    )}

                    {/* Назначить техника — только после подтверждения начальника */}
                    {(userRole === 'administrator' || userRole === 'chief') && request.status === 'pending' && request.chief_approved_to_start_at && (
                      <div className="space-y-2">
                        <label className="text-xs text-muted-foreground flex items-center gap-1">
                          <User className="h-3 w-3" />
                          Назначить техника
                        </label>
                        <Select
                          disabled={assigningRequestId === request.id}
                          onValueChange={(v) => handleAssign(request.id, v)}
                        >
                          <SelectTrigger className="bg-secondary border-border h-9">
                            {assigningRequestId === request.id ? (
                              <span className="flex items-center gap-2">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                Назначаем...
                              </span>
                            ) : (
                              <SelectValue placeholder="Выберите техника" />
                            )}
                          </SelectTrigger>
                          <SelectContent>
                            {technicians.map((tech) => (
                              <SelectItem key={tech.user_id} value={tech.user_id}>
                                {tech.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {technicians.length === 0 && (
                          <p className="text-xs text-warning mt-1">
                            В системе нет техников. Зарегистрируйте пользователя с ролью «Техник» (при регистрации выберите «Техник / Инженер»).
                          </p>
                        )}
                      </div>
                    )}

                    {/* Только техник отмечает выполнение; админ и начальник не видят эту кнопку */}
                    {userRole === 'technician' && request.status === 'in_progress' && (
                      <Button
                        variant="success"
                        size="sm"
                        className="w-full"
                        onClick={() => handleStatusChange(request.id, 'completed')}
                      >
                        Отметить выполненным
                      </Button>
                    )}

                    {/* AI Помощник — только у техника */}
                    {userRole === 'technician' && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full mt-2"
                        onClick={() => openChatForRequest(request)}
                      >
                        <MessageCircle className="h-4 w-4" />
                        AI Помощник
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}

        {/* AI Помощник — панель чата */}
        <Sheet open={chatOpen} onOpenChange={setChatOpen}>
          <SheetContent side="right" className="flex flex-col w-full sm:max-w-md">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                AI Помощник
              </SheetTitle>
              {chatRequest && (
                <p className="text-sm text-muted-foreground font-normal">
                  Заявка: {chatRequest.title}
                </p>
              )}
            </SheetHeader>
            <div className="flex-1 flex flex-col min-h-0 mt-4">
              <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4">
                {chatMessages.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Задайте вопрос по ремонту и обслуживанию оборудования. Контекст заявки уже передан ИИ.
                  </p>
                )}
                {chatMessages.map((m, i) => (
                  <div
                    key={i}
                    className={cn(
                      'rounded-lg px-3 py-2 text-sm max-w-[90%]',
                      m.role === 'user'
                        ? 'bg-primary text-primary-foreground ml-auto'
                        : 'bg-secondary text-foreground'
                    )}
                  >
                    {m.role === 'model' ? (
                      <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5 prose-headings:font-semibold prose-headings:mb-1 prose-headings:mt-2 first:prose-headings:mt-0 prose-strong:font-semibold text-foreground prose-headings:text-foreground prose-p:text-foreground prose-li:text-foreground prose-strong:text-foreground [&_*]:text-foreground">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    ) : (
                      m.content
                    )}
                  </div>
                ))}
                {chatLoading && (
                  <div className="rounded-lg px-3 py-2 text-sm bg-secondary text-muted-foreground flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Ответ ИИ...
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Вопрос по оборудованию..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleChatSend()}
                  className="bg-secondary border-border flex-1"
                  disabled={chatLoading}
                />
                <Button onClick={handleChatSend} disabled={chatLoading || !chatInput.trim()}>
                  {chatLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Отправить'}
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>

        {/* Диалог: указать стоимость при завершении */}
        <Dialog open={completeDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setCompleteDialogOpen(false);
            setCompletingRequestId(null);
            setCompleteActualCost('');
          }
        }}>
          <DialogContent className="bg-card border-border">
            <DialogHeader>
              <DialogTitle>Завершить заявку</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Укажите фактическую стоимость ремонта (сколько потрачено на запчасти и работы). Поле можно оставить пустым.
              </p>
              <div className="space-y-2">
                <label className="text-sm font-medium">Стоимость ремонта (₸)</label>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  placeholder="0"
                  value={completeActualCost}
                  onChange={(e) => setCompleteActualCost(e.target.value)}
                  className="bg-secondary border-border"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => { setCompleteDialogOpen(false); setCompletingRequestId(null); }}>
                  Отмена
                </Button>
                <Button variant="success" onClick={handleCompleteWithCost} disabled={completeSubmitting}>
                  {completeSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Отметить выполненным'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default RequestsPage;
