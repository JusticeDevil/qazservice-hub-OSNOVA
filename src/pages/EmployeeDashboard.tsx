import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FileText, Loader2, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

interface MaintenanceRequest {
  id: string;
  request_number: string | null;
  title: string;
  description: string | null;
  status: 'pending' | 'in_progress' | 'pending_chief_approval' | 'completed' | 'cancelled';
  chief_approved_to_start_at: string | null;
  priority: 'low' | 'medium' | 'high' | 'critical';
  created_at: string;
}

const EmployeeDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState<string>('');
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    async function fetchData() {
      try {
        if (!user) return;

        // Получаем профиль пользователя
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', user.id)
          .maybeSingle();

        if (profile?.full_name) {
          setFullName(profile.full_name);
        } else {
          setFullName(user.email ?? '');
        }

        // Получаем только его собственные заявки
        const { data: requestsData } = await supabase
          .from('maintenance_requests')
          .select('*')
          .eq('requester_id', user.id)
          .order('created_at', { ascending: false });

        setRequests((requestsData || []) as MaintenanceRequest[]);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [user]);

  const filteredRequests = requests.filter((r) =>
    (r.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.description || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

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
        {/* Приветствие и кнопка создания заявки */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              Добро пожаловать{fullName ? `, ${fullName}!` : '!'}
            </h1>
            <p className="text-muted-foreground mt-1">
              Здесь отображаются только ваши заявки на техническое обслуживание.
            </p>
          </div>
          <Button
            variant="hero"
            size="lg"
            onClick={() => navigate('/dashboard/requests')}
          >
            <Plus className="h-5 w-5 mr-2" />
            Создать новую заявку
          </Button>
        </div>

        {/* Поиск по своим заявкам */}
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <div className="relative">
              <Input
                placeholder="Поиск по вашим заявкам..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-secondary border-border"
              />
            </div>
          </CardContent>
        </Card>

        {/* Список заявок */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredRequests.length === 0 ? (
          <Card className="border-border bg-card">
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <FileText className="h-12 w-12 mb-4 opacity-50" />
              <p>У вас пока нет заявок</p>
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
                          {request.status === 'pending' && !request.chief_approved_to_start_at ? 'Ожидает подтверждения начальника' :
                           request.status === 'pending' ? 'Ожидание' :
                           request.status === 'in_progress' ? 'В работе' :
                           request.status === 'pending_chief_approval' ? 'Ожидает подтверждения' :
                           request.status === 'completed' ? 'Завершено' : 'Отменено'}
                        </span>
                    </div>

                    <h3 className="font-semibold text-foreground mb-2 line-clamp-2">
                      {request.title}
                    </h3>
                    {request.description && (
                      <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                        {request.description}
                      </p>
                    )}

                    <div className="text-xs text-muted-foreground">
                      Создано {new Date(request.created_at).toLocaleDateString('ru-RU')}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default EmployeeDashboard;

