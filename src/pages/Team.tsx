import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Users, Shield, Wrench, UserCircle, Loader2 } from 'lucide-react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

interface TeamMember {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  role: 'administrator' | 'technician' | 'employee' | 'chief';
  created_at: string;
}

const TeamPage = () => {
  const { userRole } = useAuth();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTeam() {
      try {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name, avatar_url, created_at');

        if (profiles) {
          const teamWithRoles: TeamMember[] = [];
          
          for (const profile of profiles) {
            const { data: roleData } = await supabase
              .from('user_roles')
              .select('role')
              .eq('user_id', profile.user_id)
              .maybeSingle();

            teamWithRoles.push({
              ...profile,
              role: (roleData?.role as TeamMember['role']) || 'employee',
            });
          }

          setTeam(teamWithRoles);
        }
      } catch (error) {
        console.error('Error fetching team:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchTeam();
  }, []);

  const roleIcons = {
    administrator: Shield,
    chief: Shield,
    technician: Wrench,
    employee: UserCircle,
  };

  const roleColors = {
    administrator: 'bg-primary/20 text-primary border-primary/30',
    chief: 'bg-primary/20 text-primary border-primary/30',
    technician: 'bg-accent/20 text-accent border-accent/30',
    employee: 'bg-muted text-muted-foreground border-border',
  };

  const groupedTeam = {
    administrators: team.filter((m) => m.role === 'administrator'),
    chiefs: team.filter((m) => m.role === 'chief'),
    technicians: team.filter((m) => m.role === 'technician'),
    employees: team.filter((m) => m.role === 'employee'),
  };

  if (userRole !== 'administrator' && userRole !== 'chief') {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-muted-foreground">
          <Shield className="h-16 w-16 mb-4 opacity-50" />
          <h2 className="text-xl font-semibold mb-2">Доступ ограничен</h2>
          <p>Просмотр команды доступен администраторам и начальникам.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-foreground">Управление командой</h1>
          <p className="text-muted-foreground mt-1">Просмотр и управление участниками команды и ролями</p>
        </div>

        {/* Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Администраторы', count: groupedTeam.administrators.length, icon: Shield, color: 'text-primary' },
            { label: 'Начальники', count: groupedTeam.chiefs.length, icon: Shield, color: 'text-primary' },
            { label: 'Техники', count: groupedTeam.technicians.length, icon: Wrench, color: 'text-accent' },
            { label: 'Сотрудники', count: groupedTeam.employees.length, icon: Users, color: 'text-muted-foreground' },
          ].map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="border-border bg-card">
                <CardContent className="p-6 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    <p className="text-3xl font-bold text-foreground">{stat.count}</p>
                  </div>
                  <stat.icon className={cn('h-8 w-8', stat.color)} />
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Team List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {team.map((member, index) => {
              const RoleIcon = roleIcons[member.role];
              return (
                <motion.div
                  key={member.user_id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="border-border bg-card hover:shadow-glow transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="h-12 w-12 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-primary-foreground font-bold text-lg">
                          {member.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-foreground truncate">
                            {member.full_name}
                          </h3>
                          <Badge
                            variant="outline"
                            className={cn('mt-2', roleColors[member.role])}
                          >
                            <RoleIcon className="h-3 w-3 mr-1" />
                            {member.role === 'administrator' ? 'Администратор' :
                             member.role === 'chief' ? 'Начальник' :
                             member.role === 'technician' ? 'Техник' : 'Сотрудник'}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-4">
                        Присоединился {new Date(member.created_at).toLocaleDateString('ru-RU')}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeamPage;
