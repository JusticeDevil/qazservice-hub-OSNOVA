import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { User } from '@supabase/supabase-js';

export type UserRole = 'administrator' | 'technician' | 'employee' | 'chief';

type AuthContextType = {
  user: User | null;
  userRole: string | null;
  loading: boolean;
  signIn: (e: string, p: string) => Promise<any>;
  signUp: (e: string, p: string, name: string, role: string) => Promise<any>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const roleRequestSeq = useRef(0);

  const roleCacheKey = (userId: string) => `qazservice_role_${userId}`;
  const getCachedRole = (userId: string): string | null => {
    try {
      return localStorage.getItem(roleCacheKey(userId));
    } catch {
      return null;
    }
  };
  const setCachedRole = (userId: string, role: string) => {
    try {
      localStorage.setItem(roleCacheKey(userId), role);
    } catch {
      // ignore
    }
  };
  const clearCachedRole = (userId?: string | null) => {
    if (!userId) return;
    try {
      localStorage.removeItem(roleCacheKey(userId));
    } catch {
      // ignore
    }
  };

  const fetchRole = async (userId: string): Promise<string | null> => {
    try {
      const roleQuery = supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('role_fetch_timeout')), 2500)
      );
      const result = await Promise.race([roleQuery, timeout]) as { data: { role?: string } | null; error: Error | null };
      const { data, error } = result;

      if (error) throw error;
      return data?.role || null;
    } catch (err) {
      console.error("Ошибка получения роли:", err);
      return null;
    }
  };

  useEffect(() => {
    let cancelled = false;
    const applyUserWithRole = async (sessionUser: User | null) => {
      if (cancelled) return;
      if (!sessionUser) {
        setUser(null);
        setUserRole(null);
        setLoading(false);
        return;
      }

      setUser(sessionUser);
      const cachedRole = getCachedRole(sessionUser.id);
      if (cachedRole) {
        // Показываем роль моментально из кэша, затем синхронизируем с БД.
        setUserRole(cachedRole);
      } else {
        setUserRole(null);
      }
      // Критично: не блокируем интерфейс ожиданием роли из БД.
      setLoading(false);

      const seq = ++roleRequestSeq.current;
      const fetchedRole = await fetchRole(sessionUser.id);
      if (cancelled || seq !== roleRequestSeq.current) return;

      if (fetchedRole) {
        setUserRole(fetchedRole);
        setCachedRole(sessionUser.id, fetchedRole);
      }
    };

    const initializeAuth = async () => {
      try {
        // Восстанавливаем сессию при загрузке.
        const { data: { session } } = await supabase.auth.getSession();
        await applyUserWithRole(session?.user ?? null);
      } catch (err) {
        console.error("Ошибка инициализации авторизации:", err);
        if (!cancelled) {
          setUser(null);
          setUserRole(null);
          setLoading(false);
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await applyUserWithRole(session?.user ?? null);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, pass: string) => {
    return await supabase.auth.signInWithPassword({ email, password: pass });
  };

  const signUp = async (email: string, pass: string, fullName: string, role: string) => {
    return await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: { full_name: fullName, role: role },
      },
    });
  };

  const signOut = async () => {
    clearCachedRole(user?.id ?? null);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, userRole, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within AuthProvider');
  return context;
};