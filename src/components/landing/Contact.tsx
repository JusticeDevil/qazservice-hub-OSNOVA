import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { EQUIPMENT_GROUP_LABELS, getEquipmentByGroup } from '@/lib/equipment-groups';

export function Contact() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [equipment, setEquipment] = useState<Array<{ id: string; name: string; category: string | null }>>([]);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    equipment_id: '',
    description: '',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'critical',
  });
  const [equipmentType, setEquipmentType] = useState<string>('');
  const [customEquipmentName, setCustomEquipmentName] = useState('');

  useEffect(() => {
    async function fetchEquipment() {
      const { data } = await supabase.from('equipment').select('id, name, category');
      if (data) {
        setEquipment(data);
      }
    }
    fetchEquipment();
  }, []);

  // Первый уровень — категория (Металлорежущие станки, Сварочное и т.д.), второй — конкретное оборудование
  const subItemsFromDb = equipmentType && equipmentType !== 'other'
    ? equipment.filter((e) => (e.category || '') === equipmentType)
    : [];
  const subItemsFixed = equipmentType && equipmentType !== 'other' ? getEquipmentByGroup(equipmentType) : [];
  const subItemNamesFromDb = new Set(subItemsFromDb.map((e) => e.name));
  const subItemsMerged = [
    ...subItemsFromDb,
    ...subItemsFixed.filter((name) => !subItemNamesFromDb.has(name)).map((name) => ({ id: name, name, category: equipmentType })),
  ];
  const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    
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
      
      // Без входа: контакты пишем в description (колонки requester_* могут отсутствовать в БД до миграции)
      const contactLine = user
        ? ''
        : `\nЗаявитель: ${[formData.firstName, formData.lastName].filter(Boolean).join(' ').trim() || '—'}\nEmail: ${formData.email.trim() || '—'}\nТелефон: ${formData.phone.trim() || '—'}`;
      const description = formData.description
        ? `${formData.description}${contactLine}`
        : `Контактная форма с сайта.${contactLine}`;

      const { error } = await supabase.from('maintenance_requests').insert({
        title: equipmentName,
        description,
        equipment_id: equipmentId,
        priority: formData.priority,
        status: 'pending',
        requester_id: user?.id || null,
        requester_name: user ? null : ([formData.firstName, formData.lastName].filter(Boolean).join(' ').trim() || null),
        requester_email: user ? null : (formData.email.trim() || null),
        requester_phone: user ? null : (formData.phone.trim() || null),
      });

      if (error) throw error;
      
      toast({
        title: 'Заявка отправлена!',
        description: 'Мы свяжемся с вами в ближайшее время.',
      });
      
      setEquipmentType('');
      setCustomEquipmentName('');
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        equipment_id: '',
        description: '',
        priority: 'medium',
      });
      (e.target as HTMLFormElement).reset();
    } catch (error: any) {
      toast({
        title: 'Ошибка',
        description: error.message || 'Не удалось отправить заявку',
        variant: 'destructive',
      });
    }
    
    setLoading(false);
  };

  return (
    <section id="contact" className="py-24 bg-gradient-to-b from-secondary/20 to-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="text-primary font-medium text-sm uppercase tracking-wider">Заявка</span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mt-2 mb-4">
            Создать заявку на обслуживание
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Опишите проблему с оборудованием — заявка попадёт в систему и будет обработана службой технического обслуживания.
          </p>
        </motion.div>

        <div className="max-w-xl mx-auto">
          {/* Contact Form */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <form onSubmit={handleSubmit} className="space-y-6 p-6 rounded-xl bg-card border border-border">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Имя</label>
                  <Input 
                    placeholder="Иван" 
                    required 
                    className="bg-secondary border-border"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Фамилия</label>
                  <Input 
                    placeholder="Иванов" 
                    required 
                    className="bg-secondary border-border"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Email</label>
                <Input 
                  type="email" 
                  placeholder="ivan@example.com" 
                  required 
                  className="bg-secondary border-border"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Телефон</label>
                <Input 
                  type="tel" 
                  placeholder="+7 (777) 123-45-67" 
                  className="bg-secondary border-border"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Тип оборудования *</label>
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
                <p className="text-xs text-muted-foreground">После выбора типа ниже появится оборудование этого типа (подпункты).</p>
              </div>
              {equipmentType && equipmentType !== 'other' && (
                <div className="space-y-2 rounded-lg border border-border bg-secondary/30 p-3">
                  <label className="text-sm font-medium text-foreground">Оборудование типа «{equipmentType}» *</label>
                  <Select
                    value={formData.equipment_id || (subItemsMerged.length === 0 ? '__create__' : '')}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, equipment_id: value }))}
                    required
                  >
                    <SelectTrigger className="bg-secondary border-border">
                      <SelectValue placeholder="Выберите оборудование" />
                    </SelectTrigger>
                    <SelectContent>
                      {subItemsMerged.map((eq) => (
                        <SelectItem key={eq.id} value={isUuid(eq.id) ? eq.id : eq.name}>
                          {eq.name}
                        </SelectItem>
                      ))}
                      {subItemsMerged.length === 0 && (
                        <SelectItem value="__create__">Нет в списке — будет создано по типу</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {equipmentType === 'other' && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Название оборудования *</label>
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
                <label className="text-sm font-medium text-foreground">Описание проблемы</label>
                <Textarea
                  placeholder="Опишите проблему с оборудованием..."
                  rows={4}
                  required
                  className="bg-secondary border-border resize-none"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Приоритет</label>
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
              <Button type="submit" variant="hero" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Отправка...' : 'Отправить заявку'}
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
