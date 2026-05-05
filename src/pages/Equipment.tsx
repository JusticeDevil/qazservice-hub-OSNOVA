import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Search, Edit2, Trash2, Server, Loader2, Database, History } from 'lucide-react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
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
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { EQUIPMENT_GROUPS } from '@/lib/equipment-groups';

interface Equipment {
  id: string;
  name: string;
  description: string | null;
  serial_number: string | null;
  location: string | null;
  status: 'active' | 'maintenance' | 'inactive';
  category: string | null;
  enterprise_id: string | null;
  created_at: string;
  next_maintenance_date: string | null;
}

interface Enterprise {
  id: string;
  name: string;
}

const EquipmentPage = () => {
  const { userRole } = useAuth();
  const { toast } = useToast();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [enterprises, setEnterprises] = useState<Enterprise[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    serial_number: '',
    location: '',
    status: 'active' as 'active' | 'maintenance' | 'inactive',
    category: '',
    enterprise_id: '',
  });
  const [equipmentType, setEquipmentType] = useState<string>('');
  const [customEquipmentName, setCustomEquipmentName] = useState('');
  const [seedLoading, setSeedLoading] = useState(false);

  // История обслуживания по устройству
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyEquipment, setHistoryEquipment] = useState<Equipment | null>(null);
  const [historyRequests, setHistoryRequests] = useState<Array<{
    id: string;
    title: string;
    status: string;
    created_at: string;
    completed_at: string | null;
    actual_cost: number | null;
  }>>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const EQUIPMENT_CATALOG: Array<{
    name: string;
    description: string;
    serial_number: string;
    location: string;
    category: string;
    next_maintenance_days: number;
  }> = [
    // Металлорежущие станки
    { name: 'Токарный станок', description: 'Универсальный токарный станок для механической обработки тел вращения. Используется в механическом цехе.', serial_number: 'MS-TOK-001', location: 'Механический цех', category: 'Металлорежущие станки', next_maintenance_days: 14 },
    { name: 'Фрезерный станок', description: 'Вертикально-фрезерный станок для обработки заготовок. Универсальное оборудование машиностроительного производства.', serial_number: 'MS-MIL-002', location: 'Механический цех', category: 'Металлорежущие станки', next_maintenance_days: 14 },
    { name: 'Сверлильный станок', description: 'Вертикально-сверлильный станок для сверления, зенкерования и развёртывания отверстий.', serial_number: 'MS-SVR-003', location: 'Механический цех', category: 'Металлорежущие станки', next_maintenance_days: 14 },
    { name: 'Шлифовальный станок', description: 'Круглошлифовальный или плоскошлифовальный станок для финишной обработки деталей.', serial_number: 'MS-SHL-004', location: 'Механический цех', category: 'Металлорежущие станки', next_maintenance_days: 14 },
    { name: 'Станок ЧПУ', description: 'Станок с числовым программным управлением для фрезерной и токарной обработки. Высокая точность и повторяемость.', serial_number: 'MS-CNC-005', location: 'Механический цех', category: 'Металлорежущие станки', next_maintenance_days: 14 },
    { name: 'Расточной станок', description: 'Горизонтально-расточной станок для расточки отверстий и фрезерования крупных заготовок.', serial_number: 'MS-RAS-006', location: 'Механический цех', category: 'Металлорежущие станки', next_maintenance_days: 21 },
    // Кузнечно-прессовое оборудование
    { name: 'Гидравлический пресс', description: 'Гидравлический пресс для штамповки и гибки металла. Кузнечно-прессовый участок.', serial_number: 'MS-GID-007', location: 'Кузнечно-прессовый цех', category: 'Кузнечно-прессовое оборудование', next_maintenance_days: 21 },
    { name: 'Кривошипный пресс', description: 'Кривошипный пресс для холодной штамповки и вырубки. Высокая производительность.', serial_number: 'MS-KRV-008', location: 'Кузнечно-прессовый цех', category: 'Кузнечно-прессовое оборудование', next_maintenance_days: 21 },
    { name: 'Гильотинные ножницы', description: 'Гильотинные ножницы для резки листового металла. Резка до 20 мм.', serial_number: 'MS-GIL-009', location: 'Кузнечно-прессовый цех', category: 'Кузнечно-прессовое оборудование', next_maintenance_days: 14 },
    { name: 'Листогибочный пресс', description: 'Листогибочный пресс для гибки листового металла. Универсальная оснастка.', serial_number: 'MS-LST-010', location: 'Кузнечно-прессовый цех', category: 'Кузнечно-прессовое оборудование', next_maintenance_days: 21 },
    // Сварочное оборудование
    { name: 'Сварочный полуавтомат', description: 'Полуавтоматическая сварка в среде защитного газа. Сварочный участок.', serial_number: 'MS-SVH-011', location: 'Сварочный участок', category: 'Сварочное оборудование', next_maintenance_days: 7 },
    { name: 'Аргонодуговая сварка', description: 'Оборудование для аргонодуговой сварки (TIG). Сварка нержавейки и цветных металлов.', serial_number: 'MS-ARG-012', location: 'Сварочный участок', category: 'Сварочное оборудование', next_maintenance_days: 7 },
    { name: 'Точечная сварка', description: 'Машина контактной точечной сварки для сварки листовых конструкций.', serial_number: 'MS-TOCH-013', location: 'Сварочный участок', category: 'Сварочное оборудование', next_maintenance_days: 14 },
    { name: 'Плазморез', description: 'Установка плазменной резки металла. Высокая скорость реза листового металла.', serial_number: 'MS-PLM-014', location: 'Сварочный участок', category: 'Сварочное оборудование', next_maintenance_days: 7 },
    // Подъёмно-транспортное
    { name: 'Мостовой кран', description: 'Мостовой кран для перемещения грузов в пролёте цеха. Подъёмно-транспортное оборудование.', serial_number: 'MS-KRN-015', location: 'Сборочный цех', category: 'Подъёмно-транспортное', next_maintenance_days: 30 },
    { name: 'Кран-балка', description: 'Кран-балка опорная или подвесная для подъёма грузов в цехе.', serial_number: 'MS-BAL-016', location: 'Сборочный цех', category: 'Подъёмно-транспортное', next_maintenance_days: 30 },
    { name: 'Погрузчик', description: 'Вилочный или фронтальный погрузчик для перемещения материалов и заготовок.', serial_number: 'MS-POG-017', location: 'Склад', category: 'Подъёмно-транспортное', next_maintenance_days: 21 },
    { name: 'Конвейер', description: 'Конвейер ленточный или роликовый для транспортировки деталей по участку.', serial_number: 'MS-KNV-018', location: 'Сборочный цех', category: 'Подъёмно-транспортное', next_maintenance_days: 14 },
    // КИП и автоматика
    { name: 'Координатно-измерительная машина', description: 'КИМ для контроля точности деталей и оснастки. Участок контроля качества.', serial_number: 'MS-KIM-019', location: 'Отдел технического контроля', category: 'КИП и автоматика', next_maintenance_days: 60 },
    { name: 'Контрольно-измерительные приборы', description: 'Комплект КИП для контроля размеров, шероховатости и допусков деталей.', serial_number: 'MS-KIP-020', location: 'Отдел технического контроля', category: 'КИП и автоматика', next_maintenance_days: 90 },
    { name: 'Система ЧПУ', description: 'Система числового программного управления станками. Управление и диагностика.', serial_number: 'MS-SCH-021', location: 'Механический цех', category: 'КИП и автоматика', next_maintenance_days: 30 },
    { name: 'Датчики и преобразователи', description: 'Датчики положения, давления, температуры и преобразователи сигналов для автоматизации.', serial_number: 'MS-DAT-022', location: 'Участок автоматизации', category: 'КИП и автоматика', next_maintenance_days: 90 },
  ];

  const fetchEquipment = async () => {
    try {
      const [eqRes, entRes] = await Promise.all([
        supabase.from('equipment').select('*').order('created_at', { ascending: false }),
        supabase.from('enterprises').select('id, name').order('name'),
      ]);
      if (eqRes.error) throw eqRes.error;
      setEquipment((eqRes.data || []) as Equipment[]);
      setEnterprises((entRes.data || []) as Enterprise[]);
    } catch (error) {
      console.error('Error fetching equipment:', error);
    } finally {
      setLoading(false);
    }
  };

  const openHistory = async (item: Equipment) => {
    setHistoryEquipment(item);
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryRequests([]);
    try {
      const nameLike = item.name.replace(/[%_]/g, '').trim();
      const [{ data: byEquipmentId, error: byIdError }, { data: byTitle, error: byTitleError }] = await Promise.all([
        supabase
          .from('maintenance_requests')
          .select('id, title, status, created_at, completed_at, actual_cost')
          .eq('equipment_id', item.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('maintenance_requests')
          .select('id, title, status, created_at, completed_at, actual_cost')
          .ilike('title', `%${nameLike}%`)
          .order('created_at', { ascending: false }),
      ]);

      if (byIdError) throw byIdError;
      if (byTitleError) throw byTitleError;

      const mergedMap = new Map<string, {
        id: string;
        title: string;
        status: string;
        created_at: string;
        completed_at: string | null;
        actual_cost: number | null;
      }>();

      ((byEquipmentId || []) as Array<{
        id: string;
        title: string;
        status: string;
        created_at: string;
        completed_at: string | null;
        actual_cost: number | null;
      }>).forEach((r) => mergedMap.set(r.id, r));

      ((byTitle || []) as Array<{
        id: string;
        title: string;
        status: string;
        created_at: string;
        completed_at: string | null;
        actual_cost: number | null;
      }>).forEach((r) => {
        // Добираем старые заявки по названию оборудования.
        if (!mergedMap.has(r.id)) mergedMap.set(r.id, r);
      });

      const list = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setHistoryRequests(list);
    } catch (e) {
      console.error('Error fetching maintenance history:', e);
      toast({
        title: 'Не удалось загрузить историю',
        description: 'Попробуйте обновить страницу и открыть историю снова.',
        variant: 'destructive',
      });
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchEquipment();
  }, []);

  const fillEquipmentCatalog = async () => {
    setSeedLoading(true);
    try {
      const nextDate = (days: number) => {
        const d = new Date();
        d.setDate(d.getDate() + days);
        return d.toISOString().slice(0, 10);
      };
      for (const item of EQUIPMENT_CATALOG) {
        const existing = equipment.find((e) => e.name === item.name);
        const payload = {
          description: item.description,
          serial_number: item.serial_number,
          location: item.location,
          category: item.category,
          next_maintenance_date: nextDate(item.next_maintenance_days),
        };
        if (existing) {
          await supabase.from('equipment').update(payload).eq('id', existing.id);
        } else {
          await supabase.from('equipment').insert({
            name: item.name,
            status: 'active',
            ...payload,
          });
        }
      }
      toast({ title: 'Справочник оборудования заполнен' });
      fetchEquipment();
    } catch (e: unknown) {
      toast({ title: 'Ошибка', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setSeedLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);

    try {
      const payload = {
        ...formData,
        enterprise_id: formData.enterprise_id || null,
      };
      if (editingEquipment) {
        const { error } = await supabase
          .from('equipment')
          .update(payload)
          .eq('id', editingEquipment.id);

        if (error) throw error;
        toast({ title: 'Оборудование успешно обновлено' });
      } else {
        const { error } = await supabase.from('equipment').insert(payload);

        if (error) throw error;
        toast({ title: 'Оборудование успешно добавлено' });
      }

      setDialogOpen(false);
      resetForm();
      fetchEquipment();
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

  const handleDelete = async (id: string) => {
    if (!confirm('Вы уверены, что хотите удалить это оборудование?')) return;

    try {
      const { error } = await supabase.from('equipment').delete().eq('id', id);

      if (error) throw error;
      toast({ title: 'Оборудование успешно удалено' });
      fetchEquipment();
    } catch (error: any) {
      toast({
        title: 'Ошибка',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleEdit = (item: Equipment) => {
    setEditingEquipment(item);
    const defaultTypes = ['3D Принтер', 'Станок ЧПУ', 'Лазерный резак', 'Сканер 3D', 'Фрезерный станок', 'Плазменная резка', 'Измерительная система'];
    if (defaultTypes.includes(item.name)) {
      setEquipmentType(item.name);
      setCustomEquipmentName('');
    } else {
      setEquipmentType('other');
      setCustomEquipmentName(item.name);
    }
    setFormData({
      name: item.name,
      description: item.description || '',
      serial_number: item.serial_number || '',
      location: item.location || '',
      status: item.status,
      category: item.category || '',
      enterprise_id: item.enterprise_id || '',
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingEquipment(null);
    setEquipmentType('');
    setCustomEquipmentName('');
    setFormData({
      name: '',
      description: '',
      serial_number: '',
      location: '',
      status: 'active',
      category: '',
      enterprise_id: '',
    });
  };

  const filteredEquipment = equipment.filter(
    (item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.serial_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.location?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const canModify = userRole === 'administrator' || userRole === 'technician';

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Оборудование</h1>
            <p className="text-muted-foreground mt-1">
              Управление и отслеживание всего оборудования предприятия
            </p>
          </div>
          {canModify && (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={fillEquipmentCatalog} disabled={seedLoading} title="Добавить всё оборудование с описаниями">
                <Database className="h-4 w-4" />
                {seedLoading ? 'Заполняем...' : 'Заполнить справочник'}
              </Button>
            <Dialog open={dialogOpen} onOpenChange={(open) => {
              setDialogOpen(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button variant="hero">
                  <Plus className="h-4 w-4" />
                  Добавить оборудование
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-border">
                <DialogHeader>
                  <DialogTitle>
                    {editingEquipment ? 'Редактировать оборудование' : 'Добавить новое оборудование'}
                  </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Выберите оборудование *</label>
                    <Select
                      value={equipmentType}
                      onValueChange={(value) => {
                        setEquipmentType(value);
                        if (value !== 'other') {
                          setFormData({ ...formData, name: value });
                          setCustomEquipmentName('');
                        } else {
                          setFormData({ ...formData, name: '' });
                        }
                      }}
                      required
                    >
                      <SelectTrigger className="bg-secondary border-border">
                        <SelectValue placeholder="Выберите оборудование" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(EQUIPMENT_GROUPS).flatMap(([group, names]) =>
                          names.map((name) => (
                            <SelectItem key={name} value={name}>{name}</SelectItem>
                          ))
                        )}
                        <SelectItem value="other">Другое</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {equipmentType === 'other' && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Название оборудования *</label>
                      <Input
                        value={customEquipmentName}
                        onChange={(e) => {
                          setCustomEquipmentName(e.target.value);
                          setFormData({ ...formData, name: e.target.value });
                        }}
                        required
                        placeholder="Введите название оборудования"
                        className="bg-secondary border-border"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Описание</label>
                    <Textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="bg-secondary border-border"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Серийный номер</label>
                      <Input
                        value={formData.serial_number}
                        onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                        className="bg-secondary border-border"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Категория</label>
                      <Input
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        className="bg-secondary border-border"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Предприятие</label>
                    <Select
                      value={formData.enterprise_id}
                      onValueChange={(v) => setFormData({ ...formData, enterprise_id: v })}
                    >
                      <SelectTrigger className="bg-secondary border-border">
                        <SelectValue placeholder="Выберите предприятие" />
                      </SelectTrigger>
                      <SelectContent>
                        {enterprises.map((ent) => (
                          <SelectItem key={ent.id} value={ent.id}>
                            {ent.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Местоположение</label>
                      <Input
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        className="bg-secondary border-border"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Статус</label>
                      <Select
                        value={formData.status}
                        onValueChange={(v) => setFormData({ ...formData, status: v as typeof formData.status })}
                      >
                        <SelectTrigger className="bg-secondary border-border">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">Активное</SelectItem>
                          <SelectItem value="maintenance">В ремонте</SelectItem>
                          <SelectItem value="inactive">Неактивное</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button type="submit" variant="hero" className="w-full" disabled={formLoading}>
                    {formLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : editingEquipment ? 'Обновить' : 'Добавить'}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
            </div>
          )}
        </div>

        {/* Search */}
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Поиск оборудования..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-secondary border-border"
              />
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="border-border bg-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredEquipment.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Server className="h-12 w-12 mb-4 opacity-50" />
                <p>Оборудование не найдено</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-muted-foreground">Название</TableHead>
                      <TableHead className="text-muted-foreground">Серийный номер</TableHead>
                      <TableHead className="text-muted-foreground">Предприятие</TableHead>
                      <TableHead className="text-muted-foreground">Местоположение</TableHead>
                      <TableHead className="text-muted-foreground">Категория</TableHead>
                      <TableHead className="text-muted-foreground">Следующее ТО</TableHead>
                      <TableHead className="text-muted-foreground">Статус</TableHead>
                      <TableHead className="text-muted-foreground text-right">История</TableHead>
                      {canModify && <TableHead className="text-muted-foreground text-right">Действия</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEquipment.map((item, index) => (
                      <motion.tr
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="border-border hover:bg-secondary/50"
                      >
                        <TableCell className="font-medium text-foreground">{item.name}</TableCell>
                        <TableCell className="text-muted-foreground">{item.serial_number || '—'}</TableCell>
                        <TableCell className="text-muted-foreground">{item.enterprise_id ? (enterprises.find((e) => e.id === item.enterprise_id)?.name ?? '—') : '—'}</TableCell>
                        <TableCell className="text-muted-foreground">{item.location || '—'}</TableCell>
                        <TableCell className="text-muted-foreground">{item.category || '—'}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {item.next_maintenance_date
                            ? (() => {
                                const next = new Date(item.next_maintenance_date);
                                const today = new Date();
                                today.setHours(0, 0, 0, 0);
                                next.setHours(0, 0, 0, 0);
                                const days = Math.ceil((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                                if (days < 0) return <span className="text-warning">Просрочено</span>;
                                if (days === 0) return <span className="text-primary font-medium">Сегодня</span>;
                                if (days <= 14) return <span className="text-primary">Через {days} дн.</span>;
                                return next.toLocaleDateString('ru-RU');
                              })()
                            : '—'}
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2">
                            <span
                              className={cn(
                                "h-2.5 w-2.5 rounded-full",
                                item.status === 'active' && 'status-active',
                                item.status === 'maintenance' && 'status-maintenance',
                                item.status === 'inactive' && 'bg-muted-foreground'
                              )}
                            />
                            <span className="capitalize text-foreground">
                              {item.status === 'active' ? 'Активное' : item.status === 'maintenance' ? 'В ремонте' : 'Неактивное'}
                            </span>
                            </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openHistory(item)}
                            className="text-muted-foreground hover:text-foreground"
                            title="История обслуживания"
                          >
                            <History className="h-4 w-4" />
                          </Button>
                        </TableCell>
                        {canModify && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(item)}>
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              {userRole === 'administrator' && (
                                <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)}>
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        )}
                      </motion.tr>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Панель истории обслуживания по устройству */}
        <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
          <SheetContent className="bg-card border-border flex flex-col w-full sm:max-w-lg">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                История обслуживания
              </SheetTitle>
            </SheetHeader>
            {historyEquipment && (
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                {historyEquipment.name}
                {historyEquipment.serial_number && ` · ${historyEquipment.serial_number}`}
              </p>
            )}
            <div className="flex-1 overflow-y-auto min-h-0">
              {historyLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : historyRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6">По этому устройству заявок пока нет.</p>
              ) : (
                <ul className="space-y-3 pr-2">
                  {historyRequests.map((req) => (
                    <li
                      key={req.id}
                      className="p-3 rounded-lg bg-secondary/50 border border-border text-sm"
                    >
                      <div className="font-medium text-foreground">{req.title}</div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-muted-foreground">
                        <span>
                          Создано: {new Date(req.created_at).toLocaleDateString('ru-RU', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </span>
                        <span className={cn(
                          'font-medium',
                          req.status === 'completed' && 'text-success',
                          req.status === 'pending_chief_approval' && 'text-warning',
                          req.status === 'in_progress' && 'text-primary',
                          req.status === 'cancelled' && 'text-muted-foreground'
                        )}>
                          {req.status === 'pending' && 'Ожидает'}
                          {req.status === 'in_progress' && 'В работе'}
                          {req.status === 'pending_chief_approval' && 'Ожидает подтверждения'}
                          {req.status === 'completed' && 'Завершено'}
                          {req.status === 'cancelled' && 'Отменено'}
                        </span>
                        {req.completed_at && (
                          <span>
                            Завершено: {new Date(req.completed_at).toLocaleDateString('ru-RU', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </span>
                        )}
                        {req.actual_cost != null && req.actual_cost > 0 && (
                          <span className="text-foreground">Стоимость: {Number(req.actual_cost).toLocaleString('ru-RU')} ₸</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </DashboardLayout>
  );
};

export default EquipmentPage;
