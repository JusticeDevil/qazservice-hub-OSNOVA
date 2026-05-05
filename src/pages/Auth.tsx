import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('employee'); 
  
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) throw error;
        navigate('/'); // Идем на корень, RootRedirect сам разберется куда дальше
      } else {
        const { error } = await signUp(email, password, fullName, role);
        if (error) throw error;
        
        toast({ 
          title: "Успех!", 
          description: "Регистрация прошла успешно. Теперь войдите." 
        });
        
        setIsLogin(true);
        setPassword('');
      }
    } catch (error: any) {
      toast({ 
        variant: "destructive", 
        title: "Ошибка", 
        description: error.message || "Произошла ошибка" 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 bg-[#111] p-8 rounded-xl border border-white/10 shadow-2xl">
        <h1 className="text-2xl font-bold text-white text-center mb-6">
          {isLogin ? 'Вход в QazService' : 'Регистрация'}
        </h1>
        
        {!isLogin && (
          <>
            <div className="space-y-2">
              <Label className="text-white">ФИО</Label>
              <Input 
                value={fullName} 
                onChange={(e) => setFullName(e.target.value)} 
                required 
                className="bg-black/50 border-white/20 text-white"
                placeholder="Иванов Иван"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white">Выберите роль</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="bg-black/50 border-white/20 text-white">
                  <SelectValue placeholder="Выберите роль" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="administrator">Администратор</SelectItem>
                  <SelectItem value="technician">Техник / Инженер</SelectItem>
                  <SelectItem value="employee">Сотрудник</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        )}

        <div className="space-y-2">
          <Label className="text-white">Email</Label>
          <Input 
            type="email" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            required 
            className="bg-black/50 border-white/20 text-white"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-white">Пароль</Label>
          <Input 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required 
            className="bg-black/50 border-white/20 text-white"
          />
        </div>

        <Button type="submit" disabled={isLoading} className="w-full bg-blue-600 hover:bg-blue-700 mt-4">
          {isLoading ? 'Загрузка...' : (isLogin ? 'Войти' : 'Создать аккаунт')}
        </Button>

        <p className="text-center text-gray-400 text-sm mt-4 cursor-pointer hover:text-white" 
           onClick={() => { setIsLogin(!isLogin); setPassword(''); }}>
          {isLogin ? 'Нет аккаунта? Регистрация' : 'Есть аккаунт? Войти'}
        </p>
      </form>
    </div>
  );
}