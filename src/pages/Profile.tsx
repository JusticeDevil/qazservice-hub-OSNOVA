import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { User, Shield, Loader2, Mail, Phone } from 'lucide-react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const ProfilePage = () => {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  useEffect(() => {
    async function fetchProfile() {
      try {
        if (!user) return;
        
        const { data, error } = await supabase
          .from('profiles')
          .select('full_name, contact_email, contact_phone')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) throw error;

        if (data?.full_name) {
          setFullName(data.full_name);
        } else {
          setFullName(user.user_metadata?.full_name || user.email || '');
        }
        setContactEmail((data as { contact_email?: string })?.contact_email ?? '');
        setContactPhone((data as { contact_phone?: string })?.contact_phone ?? '');
      } catch (err) {
        console.error("Ошибка fetchProfile:", err);
      } finally {
        setProfileLoading(false);
      }
    }

    fetchProfile();
  }, [user]);

  const handleProfileUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          contact_email: contactEmail.trim() || null,
          contact_phone: contactPhone.trim() || null,
        })
        .eq('user_id', user.id);

      if (error) throw error;
      toast({ title: 'Профиль успешно обновлен' });
    } catch (error: any) {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const newPassword = formData.get('newPassword') as string;

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast({ title: 'Пароль успешно обновлен' });
      (e.target as HTMLFormElement).reset();
    } catch (error: any) {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const displayRole = () => {
    const role = String(userRole || 'employee').toLowerCase();
    if (role === 'administrator' || role === 'admin') return 'Администратор';
    if (role === 'technician' || role === 'engineer') return 'Техник';
    return 'Сотрудник';
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Мой профиль</h1>
          <p className="text-muted-foreground mt-1">
            Управление аккаунтом: {user?.email} {/* Добавил email в заголовок */}
          </p>
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Личная информация
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profileLoading ? (
                <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Загрузка...</div>
              ) : (
                <form onSubmit={handleProfileUpdate} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Имя / ФИО</label>
                    <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="bg-secondary border-border" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><Mail className="h-3 w-3" /> Email (для входа)</label>
                    <Input value={user?.email ?? ''} disabled className="bg-secondary border-border opacity-60" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><Mail className="h-3 w-3" /> Контактный email (для обратной связи по заявкам)</label>
                    <Input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="example@mail.com" className="bg-secondary border-border" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><Phone className="h-3 w-3" /> Контактный телефон</label>
                    <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+7 (777) 123-45-67" className="bg-secondary border-border" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2"><Shield className="h-3 w-3" /> Ваша роль в системе</label>
                    <div className="p-2 px-3 bg-primary/10 border border-primary/20 rounded-md text-primary font-bold">
                      {displayRole()}
                    </div>
                  </div>
                  <Button type="submit" disabled={loading}>
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Сохранить изменения'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Секция безопасности */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                Безопасность
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Новый пароль</label>
                  <Input type="password" name="newPassword" placeholder="Минимум 6 символов" required minLength={6} className="bg-secondary border-border" />
                </div>
                <Button type="submit" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Обновить пароль'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </DashboardLayout>
  );
};

export default ProfilePage;