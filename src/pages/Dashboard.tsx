import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Server, FileText, AlertTriangle, TrendingUp, DollarSign, Clock, Plus, Download, Database, Mail, Phone, User, RotateCcw } from 'lucide-react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { useToast } from '@/hooks/use-toast';

const MONTH_NAMES = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
type ChartPoint = { month: string; monthKey: string; cost: number; downtime: number };
type EngineerLoad = {
  user_id: string;
  full_name: string;
  in_progress: number;
  pending_acceptance: number;
  total_active: number;
  assigned_this_month: number;
  completed_this_month: number;
};
type CompletedPeriodItem = { id: string; request_number: string | null; title: string; completed_at: string | null; assigned_to: string | null };
type EngineerHoursPoint = { name: string; hours: number; completed: number };
type WorkStatusPoint = { month: string; monthKey: string; completed: number; overdue: number };

const Dashboard = () => {
  const { userRole, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [stats, setStats] = useState({
    totalEquipment: 0,
    activeEquipment: 0,
    maintenanceEquipment: 0,
    pendingRequests: 0,
    inProgressRequests: 0,
    completedRequests: 0,
    completedByMeThisMonth: 0, // сколько заявок выполнил техник за текущий месяц
  });
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartRefreshing, setChartRefreshing] = useState(false);
  const [chartsRefreshKey, setChartsRefreshKey] = useState(0);
  const [seedLoading, setSeedLoading] = useState(false);
  const [guestRequests, setGuestRequests] = useState<Array<{ id: string; title: string; created_at: string; requester_name: string | null; requester_email: string | null; requester_phone: string | null }>>([]);
  const [recentRequests, setRecentRequests] = useState<Array<{ id: string; title: string; status: string; created_at: string; requester_name: string | null; requester_email: string | null }>>([]);
  const [engineerLoad, setEngineerLoad] = useState<EngineerLoad[]>([]);
  const [engineerHoursData, setEngineerHoursData] = useState<EngineerHoursPoint[]>([]);
  const [workStatusData, setWorkStatusData] = useState<WorkStatusPoint[]>([]);
  const [periodFrom, setPeriodFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [periodTo, setPeriodTo] = useState(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [completedInPeriodCount, setCompletedInPeriodCount] = useState(0);
  const [completedInPeriodList, setCompletedInPeriodList] = useState<CompletedPeriodItem[]>([]);

  const refreshAllCharts = () => {
    setChartRefreshing(true);
    setChartsRefreshKey((k) => k + 1);
    setTimeout(() => setChartRefreshing(false), 800);
  };

  useEffect(() => {
    if (!user) return;

    async function fetchStats() {
      setLoading(true);
      try {
        if (userRole === 'employee') {
          const { data: requests } = await supabase
            .from('maintenance_requests')
            .select('status')
            .eq('requester_id', user.id);

          setStats({
            totalEquipment: 0,
            activeEquipment: 0,
            maintenanceEquipment: 0,
            pendingRequests: (requests || []).filter(r => r.status === 'pending').length,
            inProgressRequests: (requests || []).filter(r => r.status === 'in_progress').length,
            completedRequests: (requests || []).filter(r => r.status === 'completed').length,
            completedByMeThisMonth: 0,
          });
        } else {
          const [equipmentRes, requestsRes] = await Promise.all([
            supabase.from('equipment').select('status'),
            supabase.from('maintenance_requests').select('status'),
          ]);
          const equipment = equipmentRes.data ?? [];
          const requests = requestsRes.data ?? [];

          let completedByMeThisMonth = 0;
          if (userRole === 'technician' && user?.id) {
            const startOfMonth = new Date();
            startOfMonth.setDate(1);
            startOfMonth.setHours(0, 0, 0, 0);
            const { count } = await supabase
              .from('maintenance_requests')
              .select('*', { count: 'exact', head: true })
              .eq('assigned_to', user.id)
              .eq('status', 'completed')
              .gte('completed_at', startOfMonth.toISOString());
            completedByMeThisMonth = count ?? 0;
          }

          setStats({
            totalEquipment: equipment.length,
            activeEquipment: equipment.filter((e: { status: string }) => e.status === 'active').length,
            maintenanceEquipment: equipment.filter((e: { status: string }) => e.status === 'maintenance').length,
            pendingRequests: requests.filter((r: { status: string }) => r.status === 'pending').length,
            inProgressRequests: requests.filter((r: { status: string }) => r.status === 'in_progress').length,
            completedRequests: requests.filter((r: { status: string }) => r.status === 'completed').length,
            completedByMeThisMonth,
          });
        }
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, [userRole, user]);

  // Заявки с сайта (без входа) — только для админа на главном экране
  useEffect(() => {
    if (!user || (userRole !== 'administrator' && userRole !== 'chief')) return;
    async function fetchGuestRequests() {
      const { data } = await supabase
        .from('maintenance_requests')
        .select('id, title, created_at, requester_name, requester_email, requester_phone')
        .is('requester_id', null)
        .order('created_at', { ascending: false })
        .limit(10);
      setGuestRequests((data || []) as Array<{ id: string; title: string; created_at: string; requester_name: string | null; requester_email: string | null; requester_phone: string | null }>);
    }
    fetchGuestRequests();
  }, [user, userRole, chartsRefreshKey]);

  // Все последние заявки из Supabase — для админа и техника, чтобы заявки отображались в панели и учитывались везде
  useEffect(() => {
    if (!user || (userRole !== 'administrator' && userRole !== 'technician' && userRole !== 'admin' && userRole !== 'chief')) return;
    async function fetchRecentRequests() {
      const { data } = await supabase
        .from('maintenance_requests')
        .select('id, title, status, created_at, requester_name, requester_email')
        .order('created_at', { ascending: false })
        .limit(10);
      setRecentRequests((data || []) as Array<{ id: string; title: string; status: string; created_at: string; requester_name: string | null; requester_email: string | null }>);
    }
    fetchRecentRequests();
  }, [user, userRole]);

  // Real chart data from DB (admin only — техники аналитику не видят)
  useEffect(() => {
    if (!user || (userRole !== 'administrator' && userRole !== 'admin' && userRole !== 'chief')) return;

    async function fetchChartData() {
      if (!chartData.length) setChartLoading(true);
      try {
        const fetchPromise = supabase
          .from('maintenance_requests')
          .select('created_at, completed_at, actual_cost')
          .not('completed_at', 'is', null);
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timeout_fetch_chart_data')), 12000)
        );
        const result = await Promise.race([fetchPromise, timeoutPromise]) as { data: { created_at: string; completed_at: string; actual_cost: number | null }[] | null };
        const requests = result?.data ?? [];

        const now = new Date();
        const months: ChartPoint[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          months.push({
            monthKey,
            month: MONTH_NAMES[d.getMonth()],
            cost: 0,
            downtime: 0,
          });
        }

        (requests || []).forEach((r: { created_at: string; completed_at: string; actual_cost: number | null }) => {
          const completed = new Date(r.completed_at);
          const monthKey = `${completed.getFullYear()}-${String(completed.getMonth() + 1).padStart(2, '0')}`;
          const point = months.find(m => m.monthKey === monthKey);
          if (point) {
            point.cost += Number(r.actual_cost) || 0;
            const created = new Date(r.created_at);
            point.downtime += (completed.getTime() - created.getTime()) / (1000 * 60 * 60);
          }
        });

        months.forEach(p => { p.downtime = Math.round(p.downtime * 10) / 10; });
        setChartData(months);
      } catch (e) {
        console.error('Error fetching chart data:', e);
        // Фолбэк: даже при ошибке отображаем ось последних месяцев, чтобы графики не "пропадали"
        const now = new Date();
        const fallbackMonths: ChartPoint[] = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          fallbackMonths.push({
            monthKey,
            month: MONTH_NAMES[d.getMonth()],
            cost: 0,
            downtime: 0,
          });
        }
        setChartData(fallbackMonths);
      } finally {
        setChartLoading(false);
      }
    }

    fetchChartData();
  }, [user, userRole]);

  // Нагрузка инженеров: текущая + за текущий месяц
  useEffect(() => {
    if (!user || (userRole !== 'administrator' && userRole !== 'admin' && userRole !== 'chief')) return;
    async function fetchEngineerLoad() {
      const { data: roleRows } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'technician');
      const techIds = (roleRows || []).map((r: { user_id: string }) => r.user_id);
      if (!techIds.length) {
        setEngineerLoad([]);
        return;
      }
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      const startOfMonthIso = startOfMonth.toISOString();

      const [{ data: profiles }, { data: activeRequests }, { data: assignedThisMonth }, { data: completedThisMonth }] = await Promise.all([
        supabase.from('profiles').select('user_id, full_name').in('user_id', techIds),
        supabase
          .from('maintenance_requests')
          .select('assigned_to, status')
          .in('assigned_to', techIds)
          .in('status', ['in_progress', 'pending_chief_approval']),
        supabase
          .from('maintenance_requests')
          .select('assigned_to, created_at')
          .in('assigned_to', techIds)
          .gte('created_at', startOfMonthIso),
        supabase
          .from('maintenance_requests')
          .select('assigned_to, completed_at')
          .in('assigned_to', techIds)
          .eq('status', 'completed')
          .gte('completed_at', startOfMonthIso),
      ]);

      const rows: EngineerLoad[] = (profiles || []).map((p: { user_id: string; full_name: string }) => {
        const mine = (activeRequests || []).filter((r: { assigned_to: string | null }) => r.assigned_to === p.user_id);
        const mineAssignedThisMonth = (assignedThisMonth || []).filter((r: { assigned_to: string | null }) => r.assigned_to === p.user_id).length;
        const mineCompletedThisMonth = (completedThisMonth || []).filter((r: { assigned_to: string | null }) => r.assigned_to === p.user_id).length;
        const inProgress = mine.filter((r: { status: string }) => r.status === 'in_progress').length;
        const pendingAcceptance = mine.filter((r: { status: string }) => r.status === 'pending_chief_approval').length;
        return {
          user_id: p.user_id,
          full_name: p.full_name || '—',
          in_progress: inProgress,
          pending_acceptance: pendingAcceptance,
          total_active: inProgress + pendingAcceptance,
          assigned_this_month: mineAssignedThisMonth,
          completed_this_month: mineCompletedThisMonth,
        };
      }).sort((a, b) => (b.total_active + b.assigned_this_month) - (a.total_active + a.assigned_this_month));

      setEngineerLoad(rows);
    }
    fetchEngineerLoad();
  }, [user, userRole, stats.inProgressRequests, chartsRefreshKey]);

  // Выполненные работы за выбранный период
  useEffect(() => {
    if (!user || (userRole !== 'administrator' && userRole !== 'admin' && userRole !== 'chief')) return;
    async function fetchCompletedByPeriod() {
      const fromIso = new Date(`${periodFrom}T00:00:00`).toISOString();
      const toIso = new Date(`${periodTo}T23:59:59`).toISOString();
      const { data } = await supabase
        .from('maintenance_requests')
        .select('id, request_number, title, completed_at, assigned_to, status')
        .eq('status', 'completed')
        .gte('completed_at', fromIso)
        .lte('completed_at', toIso)
        .order('completed_at', { ascending: false })
        .limit(100);
      setCompletedInPeriodList((data || []) as CompletedPeriodItem[]);
      setCompletedInPeriodCount((data || []).length);
    }
    fetchCompletedByPeriod();
  }, [user, userRole, periodFrom, periodTo, chartsRefreshKey]);

  // Графики: часы работы инженеров за месяц + выполненные/просроченные работы
  useEffect(() => {
    if (!user || (userRole !== 'administrator' && userRole !== 'admin' && userRole !== 'chief')) return;
    async function fetchExtraCharts() {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      const startOfMonthIso = startOfMonth.toISOString();

      const { data: roleRows } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'technician');
      const techIds = (roleRows || []).map((r: { user_id: string }) => r.user_id);

      // 1) Часы работы инженеров за текущий месяц
      if (techIds.length > 0) {
        const [{ data: profiles }, { data: completedRequests }] = await Promise.all([
          supabase.from('profiles').select('user_id, full_name').in('user_id', techIds),
          supabase
            .from('maintenance_requests')
            .select('assigned_to, created_at, completed_at, status')
            .in('assigned_to', techIds)
            .eq('status', 'completed')
            .gte('completed_at', startOfMonthIso),
        ]);

        const byTech = new Map<string, EngineerHoursPoint>();
        (profiles || []).forEach((p: { user_id: string; full_name: string }) => {
          byTech.set(p.user_id, { name: p.full_name || '—', hours: 0, completed: 0 });
        });
        (completedRequests || []).forEach((r: { assigned_to: string | null; created_at: string; completed_at: string | null }) => {
          if (!r.assigned_to || !r.completed_at || !byTech.has(r.assigned_to)) return;
          const hours = Math.max(0, (new Date(r.completed_at).getTime() - new Date(r.created_at).getTime()) / (1000 * 60 * 60));
          const row = byTech.get(r.assigned_to)!;
          row.hours += hours;
          row.completed += 1;
        });
        const hoursRows = Array.from(byTech.values())
          .map((x) => ({ ...x, hours: Math.round(x.hours * 10) / 10 }))
          .sort((a, b) => b.hours - a.hours)
          .slice(0, 10);
        setEngineerHoursData(hoursRows);
      } else {
        setEngineerHoursData([]);
      }

      // 2) Выполненные и просроченные работы (последние 6 месяцев)
      const { data: allRequests } = await supabase
        .from('maintenance_requests')
        .select('created_at, completed_at, status');

      const now = new Date();
      const months: WorkStatusPoint[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        months.push({ monthKey, month: MONTH_NAMES[d.getMonth()], completed: 0, overdue: 0 });
      }
      const OVERDUE_HOURS = 72; // условно: заявка считается просроченной, если более 72 ч до закрытия

      (allRequests || []).forEach((r: { created_at: string; completed_at: string | null; status: string }) => {
        if (r.status === 'completed' && r.completed_at) {
          const completedAt = new Date(r.completed_at);
          const monthKey = `${completedAt.getFullYear()}-${String(completedAt.getMonth() + 1).padStart(2, '0')}`;
          const point = months.find((m) => m.monthKey === monthKey);
          if (!point) return;
          point.completed += 1;

          const hoursToClose = (completedAt.getTime() - new Date(r.created_at).getTime()) / (1000 * 60 * 60);
          if (hoursToClose > OVERDUE_HOURS) point.overdue += 1;
        } else if (r.status !== 'cancelled') {
          // открытые заявки: считаем просроченными, если старше порога; относим к месяцу создания
          const ageHours = (Date.now() - new Date(r.created_at).getTime()) / (1000 * 60 * 60);
          if (ageHours > OVERDUE_HOURS) {
            const createdAt = new Date(r.created_at);
            const monthKey = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, '0')}`;
            const point = months.find((m) => m.monthKey === monthKey);
            if (point) point.overdue += 1;
          }
        }
      });
      setWorkStatusData(months);
    }
    fetchExtraCharts();
  }, [user, userRole, stats.completedRequests, chartsRefreshKey]);

  const downloadChartsCsv = () => {
    const header = 'Месяц;Затраты (₸);Простой (часов)\n';
    const rows = chartData.map(p => `${p.month} ${p.monthKey};${p.cost};${p.downtime}`).join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `графики_затраты_простой_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Файл сохранён' });
  };

  const seedDemoData = async () => {
    if (!user) return;
    setSeedLoading(true);
    try {
      const { data: techRoles } = await supabase.from('user_roles').select('user_id').eq('role', 'technician').limit(1);
      const technicianId = techRoles?.[0]?.user_id ?? user.id;

      const { data: eqList } = await supabase.from('equipment').select('id, name').limit(10);
      const names = (eqList?.length ? eqList.map(e => e.name) : ['3D Принтер', 'Станок ЧПУ', 'Лазерный резак', 'Сканер 3D', 'Фрезерный станок']) as string[];
      const equipmentIds = (eqList?.length ? eqList.map(e => e.id) : []) as string[];
      if (!equipmentIds.length) {
        const inserts = ['3D Принтер', 'Станок ЧПУ', 'Лазерный резак'].map(name =>
          supabase.from('equipment').insert({ name, status: 'active' }).select('id').single()
        );
        const results = await Promise.all(inserts);
        results.forEach(r => { if (r.data?.id) equipmentIds.push(r.data.id); });
      }

      const now = new Date();
      const costs = [45000, 120000, 78000, 210000, 95000, 310000, 55000, 165000, 88000, 420000];
      for (let i = 0; i < 12; i++) {
        const monthOffset = -i;
        const created = new Date(now.getFullYear(), now.getMonth() + monthOffset, 5 + (i % 20), 10, 0, 0);
        const completed = new Date(created.getTime() + (2 + (i % 5)) * 24 * 60 * 60 * 1000);
        await supabase.from('maintenance_requests').insert({
          title: names[i % names.length],
          description: 'Демо-заявка для графиков',
          equipment_id: equipmentIds.length ? equipmentIds[i % equipmentIds.length] : null,
          requester_id: user.id,
          assigned_to: technicianId,
          status: 'completed',
          priority: 'medium',
          actual_cost: costs[i % costs.length],
          created_at: created.toISOString(),
          completed_at: completed.toISOString(),
        });
      }
      toast({ title: 'Демо-данные добавлены. Обновите страницу для графиков.' });
      setChartLoading(true);
      const { data: requests } = await supabase
        .from('maintenance_requests')
        .select('created_at, completed_at, actual_cost')
        .eq('status', 'completed')
        .not('completed_at', 'is', null);
      const reqs = requests || [];
      const months: ChartPoint[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        months.push({ monthKey, month: MONTH_NAMES[d.getMonth()], cost: 0, downtime: 0 });
      }
      reqs.forEach((r: { completed_at: string; created_at: string; actual_cost: number | null }) => {
        const completed = new Date(r.completed_at);
        const monthKey = `${completed.getFullYear()}-${String(completed.getMonth() + 1).padStart(2, '0')}`;
        const point = months.find(m => m.monthKey === monthKey);
        if (point) {
          point.cost += Number(r.actual_cost) || 0;
          point.downtime += (new Date(r.completed_at).getTime() - new Date(r.created_at).getTime()) / (1000 * 60 * 60);
        }
      });
      months.forEach(p => { p.downtime = Math.round(p.downtime * 10) / 10; });
      setChartData(months);
    } catch (e: any) {
      toast({ title: 'Ошибка', description: e.message, variant: 'destructive' });
    } finally {
      setSeedLoading(false);
      setChartLoading(false);
    }
  };

  const statCards = userRole === 'employee' 
    ? [
        {
          title: 'Ожидающие заявки',
          value: stats.pendingRequests,
          icon: FileText,
          color: 'text-accent',
          bgColor: 'bg-accent/10',
        },
        {
          title: 'В работе',
          value: stats.inProgressRequests,
          icon: TrendingUp,
          color: 'text-primary',
          bgColor: 'bg-primary/10',
        },
        {
          title: 'Завершено',
          value: stats.completedRequests,
          icon: AlertTriangle,
          color: 'text-success',
          bgColor: 'bg-success/10',
        },
      ]
    : [
        {
          title: 'Всего оборудования',
          value: stats.totalEquipment,
          icon: Server,
          color: 'text-primary',
          bgColor: 'bg-primary/10',
        },
        {
          title: 'Активные активы',
          value: stats.activeEquipment,
          icon: TrendingUp,
          color: 'text-success',
          bgColor: 'bg-success/10',
        },
        {
          title: 'В ожидании ремонта',
          value: stats.maintenanceEquipment,
          icon: AlertTriangle,
          color: 'text-warning',
          bgColor: 'bg-warning/10',
        },
        {
          title: 'Ожидающие заявки',
          value: stats.pendingRequests,
          icon: FileText,
          color: 'text-accent',
          bgColor: 'bg-accent/10',
        },
        ...(userRole === 'technician'
          ? [
              {
                title: 'Выполнено за месяц',
                value: stats.completedByMeThisMonth,
                icon: Clock,
                color: 'text-primary',
                bgColor: 'bg-primary/10',
              },
            ]
          : []),
      ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Дашборд</h1>
            <p className="text-muted-foreground mt-1">
              {userRole === 'employee' 
                ? 'Добро пожаловать! Просмотр ваших заявок.'
                : 'Добро пожаловать! Обзор ваших операций.'}
            </p>
          </div>
          {userRole === 'employee' && (
            <Button variant="hero" size="lg" onClick={() => navigate('/dashboard/requests')}>
              <Plus className="h-5 w-5 mr-2" />
              Создать заявку
            </Button>
          )}
        </div>

        {/* Stats Grid */}
        <div className={`grid gap-4 ${userRole === 'employee' ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
          {statCards.map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="border-border bg-card hover:shadow-glow transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{stat.title}</p>
                      <p className="text-3xl font-bold text-foreground mt-1">
                        {loading ? '—' : stat.value}
                      </p>
                    </div>
                    <div className={`p-3 rounded-lg ${stat.bgColor}`}>
                      <stat.icon className={`h-6 w-6 ${stat.color}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Последние заявки из Supabase — отображаются в панели у админа и техника, учитываются в «Все заявки» и в истории ТО */}
        {(userRole === 'administrator' || userRole === 'technician' || userRole === 'admin' || userRole === 'chief') && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <Card className="border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle>Последние заявки</CardTitle>
                <Button variant="outline" size="sm" onClick={() => navigate('/dashboard/requests')}>
                  Все заявки
                </Button>
              </CardHeader>
              <CardContent>
                {recentRequests.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Пока нет заявок. Заявки из Supabase появятся здесь и на странице «Все заявки».</p>
                ) : (
                  <ul className="space-y-3">
                    {recentRequests.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-secondary/50 border border-border text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground truncate">{r.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {new Date(r.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                            {(r.requester_name || r.requester_email) && ` · ${r.requester_name || r.requester_email}`}
                          </p>
                        </div>
                        <span className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded ${
                          r.status === 'completed' ? 'bg-success/20 text-success' :
                          r.status === 'pending_chief_approval' ? 'bg-warning/20 text-warning' :
                          r.status === 'in_progress' ? 'bg-primary/20 text-primary' :
                          r.status === 'cancelled' ? 'bg-muted text-muted-foreground' : 'bg-accent/20 text-accent'
                        }`}>
                          {r.status === 'pending' && 'Ожидает'}
                          {r.status === 'in_progress' && 'В работе'}
                          {r.status === 'pending_chief_approval' && 'Ожидает подтверждения'}
                          {r.status === 'completed' && 'Завершено'}
                          {r.status === 'cancelled' && 'Отменено'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Заявки с сайта (без входа) — имя, email, телефон на главном экране для админа */}
        {(userRole === 'administrator' || userRole === 'chief') && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
            <Card className="border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle>Заявки с сайта (без входа)</CardTitle>
                <Button variant="outline" size="sm" onClick={() => navigate('/dashboard/requests')}>
                  Все заявки
                </Button>
              </CardHeader>
              <CardContent>
                {guestRequests.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Пока нет заявок, созданных через форму на главной странице.</p>
                ) : (
                  <ul className="space-y-4">
                    {guestRequests.map((r) => (
                      <li key={r.id} className="p-3 rounded-lg bg-secondary/50 border border-border">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium text-foreground">{r.title}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(r.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                          <span className="flex items-center gap-1.5 text-foreground">
                            <User className="h-3.5 w-3 text-muted-foreground" />
                            {r.requester_name || '—'}
                          </span>
                          <span className="flex items-center gap-1.5 text-foreground">
                            <Mail className="h-3.5 w-3 text-muted-foreground" />
                            {r.requester_email || '—'}
                          </span>
                          <span className="flex items-center gap-1.5 text-foreground">
                            <Phone className="h-3.5 w-3 text-muted-foreground" />
                            {r.requester_phone || '—'}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Charts — только для администратора (техники не видят аналитику) */}
        {(userRole === 'administrator' || userRole === 'admin' || userRole === 'chief') && (
        <>
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={refreshAllCharts} disabled={chartRefreshing}>
            <RotateCcw className={`h-4 w-4 mr-1 ${chartRefreshing ? 'animate-spin' : ''}`} />
            Обновить все графики
          </Button>
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Cost Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-primary" />
                  Ежемесячные затраты на обслуживание (₸)
                </CardTitle>
                <Button variant="outline" size="sm" onClick={downloadChartsCsv} disabled={!chartData.length}>
                  <Download className="h-4 w-4 mr-1" />
                  Скачать CSV
                </Button>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  {chartLoading ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground">Загрузка...</div>
                  ) : !chartData.length ? (
                    <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-2">
                      <p>Нет данных за последние 6 месяцев</p>
                          {(userRole === 'administrator' || userRole === 'chief') && (
                        <Button variant="outline" size="sm" onClick={seedDemoData} disabled={seedLoading}>
                          {seedLoading ? 'Создание...' : 'Заполнить демо-данные'}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(205, 75%, 50%)" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="hsl(205, 75%, 50%)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 25%, 22%)" />
                        <XAxis dataKey="month" stroke="hsl(215, 15%, 55%)" fontSize={12} />
                        <YAxis 
                          stroke="hsl(215, 15%, 55%)" 
                          fontSize={12}
                          tickFormatter={(value) => `${(value / 1000).toFixed(0)}к ₸`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(220, 25%, 12%)',
                            border: '1px solid hsl(215, 25%, 22%)',
                            borderRadius: '8px',
                          }}
                          labelStyle={{ color: 'hsl(210, 20%, 95%)' }}
                          formatter={(value: number) => [`${value.toLocaleString('ru-RU')} ₸`, 'Затраты']}
                        />
                        <Area
                          type="monotone"
                          dataKey="cost"
                          stroke="hsl(205, 75%, 50%)"
                          strokeWidth={2}
                          fillOpacity={1}
                          fill="url(#colorCost)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Downtime Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            <Card className="border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-accent" />
                  Простой оборудования (часы)
                </CardTitle>
                {chartData.length > 0 && (
                  <Button variant="outline" size="sm" onClick={downloadChartsCsv} disabled={!chartData.length}>
                    <Download className="h-4 w-4 mr-1" />
                    Скачать CSV
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  {chartLoading ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground">Загрузка...</div>
                  ) : !chartData.length ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                      Нет данных
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 25%, 22%)" />
                        <XAxis dataKey="month" stroke="hsl(215, 15%, 55%)" fontSize={12} />
                        <YAxis stroke="hsl(215, 15%, 55%)" fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(220, 25%, 12%)',
                            border: '1px solid hsl(215, 25%, 22%)',
                            borderRadius: '8px',
                          }}
                          labelStyle={{ color: 'hsl(210, 20%, 95%)' }}
                          formatter={(value: number) => [value, 'Часов простоя']}
                        />
                        <Bar dataKey="downtime" fill="hsl(185, 80%, 45%)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {(userRole === 'administrator' || userRole === 'chief') && (
            <div className="lg:col-span-2 flex justify-end">
              <Button variant="secondary" onClick={seedDemoData} disabled={seedLoading}>
                <Database className="h-4 w-4 mr-2" />
                {seedLoading ? 'Создание демо-заявок...' : 'Заполнить демо-данные для графиков'}
              </Button>
            </div>
          )}
        </div>
        </>
        )}

        {/* Дополнительные графики — рядом с основными графиками */}
        {(userRole === 'administrator' || userRole === 'admin' || userRole === 'chief') && (
          <div className="grid lg:grid-cols-2 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
            >
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Часы работы инженеров за месяц</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    {!engineerHoursData.length ? (
                      <div className="h-full flex items-center justify-center text-muted-foreground">
                        Нет данных по инженерам за текущий месяц
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={engineerHoursData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 25%, 22%)" />
                          <XAxis dataKey="name" stroke="hsl(215, 15%, 55%)" fontSize={12} interval={0} angle={-12} textAnchor="end" height={60} />
                          <YAxis stroke="hsl(215, 15%, 55%)" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'hsl(220, 25%, 12%)',
                              border: '1px solid hsl(215, 25%, 22%)',
                              borderRadius: '8px',
                            }}
                            labelStyle={{ color: 'hsl(210, 20%, 95%)' }}
                            formatter={(value: number, name: string) =>
                              name === 'hours' ? [`${value} ч`, 'Часы'] : [value, 'Завершено заявок']}
                          />
                          <Bar dataKey="hours" fill="hsl(205, 75%, 50%)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
            >
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Выполненные и просроченные работы</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    {!workStatusData.length ? (
                      <div className="h-full flex items-center justify-center text-muted-foreground">
                        Нет данных
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={workStatusData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 25%, 22%)" />
                          <XAxis dataKey="month" stroke="hsl(215, 15%, 55%)" fontSize={12} />
                          <YAxis stroke="hsl(215, 15%, 55%)" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'hsl(220, 25%, 12%)',
                              border: '1px solid hsl(215, 25%, 22%)',
                              borderRadius: '8px',
                            }}
                            labelStyle={{ color: 'hsl(210, 20%, 95%)' }}
                          />
                          <Bar dataKey="completed" name="Выполнено" fill="hsl(145, 65%, 45%)" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="overdue" name="Просрочено" fill="hsl(5, 80%, 55%)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        )}

        {(userRole === 'administrator' || userRole === 'admin' || userRole === 'chief') && (
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle>Нагрузка инженеров (текущая и за месяц)</CardTitle>
              </CardHeader>
              <CardContent>
                {engineerLoad.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Нет данных по нагрузке инженеров.</p>
                ) : (
                  <ul className="space-y-2">
                    {engineerLoad.map((eng) => (
                      <li key={eng.user_id} className="p-2 rounded-lg bg-secondary/50 border border-border flex items-center justify-between gap-3">
                        <span className="text-sm text-foreground">{eng.full_name}</span>
                        <span className="text-xs text-muted-foreground">
                          Сейчас: {eng.total_active} (в работе {eng.in_progress}, на подтверждении {eng.pending_acceptance}) ·
                          За месяц: назначено {eng.assigned_this_month}, завершено {eng.completed_this_month}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle>Завершённые работы за период</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input type="date" value={periodFrom} onChange={(e) => setPeriodFrom(e.target.value)} className="bg-secondary border-border" />
                  <Input type="date" value={periodTo} onChange={(e) => setPeriodTo(e.target.value)} className="bg-secondary border-border" />
                </div>
                <p className="text-sm text-muted-foreground">Количество завершённых заявок: <span className="text-foreground font-medium">{completedInPeriodCount}</span></p>
                {completedInPeriodList.length === 0 ? (
                  <p className="text-sm text-muted-foreground">За выбранный период завершённых заявок нет.</p>
                ) : (
                  <ul className="space-y-2 max-h-56 overflow-y-auto">
                    {completedInPeriodList.map((r) => (
                      <li key={r.id} className="p-2 rounded-lg bg-secondary/50 border border-border text-sm">
                        <p className="font-medium text-foreground">
                          {(r.request_number ? `№ ${r.request_number}` : 'Заявка')} · {r.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Выполнено: {r.completed_at ? new Date(r.completed_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Quick Actions (внизу страницы) */}
        {(userRole === 'administrator' || userRole === 'technician' || userRole === 'chief') && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 }}
          >
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle>Быстрые действия</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/equipment')}
                    className="px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                  >
                    Просмотр оборудования
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/requests')}
                    className="px-4 py-2 rounded-lg bg-accent/10 text-accent hover:bg-accent/20 transition-colors"
                  >
                    Управление заявками
                  </button>
                  {(userRole === 'administrator' || userRole === 'chief') && (
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard/team')}
                      className="px-4 py-2 rounded-lg bg-success/10 text-success hover:bg-success/20 transition-colors"
                    >
                      Управление командой
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
