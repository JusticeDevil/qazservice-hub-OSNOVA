import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Wrench, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth, UserRole } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'login' | 'register';
}

export function AuthModal({ isOpen, onClose, defaultTab = 'login' }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>(defaultTab);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const { toast } = useToast();

  // Form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('employee');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await signIn(email, password);
      if (error) {
        toast({
          title: 'Ошибка входа',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        toast({ title: 'Добро пожаловать!' });
        onClose();
      }
    } catch (err: any) {
      toast({
        title: 'Критическая ошибка',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // ПРИМЕЧАНИЕ: Роли 'administrator' и 'technician' будут 
      // преобразованы в 'admin' и 'engineer' внутри SQL-триггера в Supabase.
      const { error } = await signUp(email, password, fullName, role);
      
      if (error) {
        toast({
          title: 'Ошибка регистрации',
          description: error.message,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Аккаунт создан!',
          description: 'Теперь вы можете войти в систему.',
        });
        setTab('login');
      }
    } catch (err: any) {
      toast({
        title: 'Ошибка сервера',
        description: 'Не удалось сохранить пользователя в базу данных.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setFullName('');
    setRole('employee');
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-background/80 backdrop-blur-sm"
          onClick={onClose}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-md rounded-2xl bg-card border border-border shadow-lg overflow-hidden"
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-muted-foreground hover:text-foreground transition-colors z-10"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="p-6 pb-0">
            <div className="flex items-center gap-2 mb-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
                <Wrench className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold text-foreground">
                Qaz<span className="text-primary">Service</span>
              </span>
            </div>

            <div className="flex gap-2 p-1 rounded-lg bg-muted">
              <button
                type="button"
                onClick={() => { setTab('login'); resetForm(); }}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${
                  tab === 'login' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'
                }`}
              >
                Вход
              </button>
              <button
                type="button"
                onClick={() => { setTab('register'); resetForm(); }}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${
                  tab === 'register' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground'
                }`}
              >
                Регистрация
              </button>
            </div>
          </div>

          <div className="p-6">
            <form onSubmit={tab === 'login' ? handleLogin : handleRegister} className="space-y-4">
              {tab === 'register' && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Полное имя</label>
                  <Input
                    placeholder="Иван Иванов"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              )}
              
              <div className="space-y-2">
                <label className="text-sm font-medium">Email</label>
                <Input
                  type="email"
                  placeholder="ivan@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Пароль</label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => {
                      // Исправлено: предотвращаем submit при клике на глаз
                      setShowPassword(!showPassword);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {tab === 'register' && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Роль</label>
                  <Select 
                    value={role} 
                    onValueChange={(v) => setRole(v as UserRole)}
                  >
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Выберите роль" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employee">Сотрудник</SelectItem>
                      <SelectItem value="technician">Техник</SelectItem>
                      <SelectItem value="chief">Начальник</SelectItem>
                      <SelectItem value="administrator">Администратор</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <Button type="submit" className="w-full mt-2" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Подождите...
                  </>
                ) : (
                  tab === 'login' ? 'Войти' : 'Создать аккаунт'
                )}
              </Button>
            </form>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}