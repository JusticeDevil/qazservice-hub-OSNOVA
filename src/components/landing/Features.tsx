import { motion } from 'framer-motion';
import { Server, FileText, BarChart3, Users, Bell, Shield } from 'lucide-react';

const features = [
  {
    icon: Server,
    title: 'Отслеживание оборудования',
    description:
      'Мониторинг и управление всеми корпоративными активами в реальном времени с индикаторами статуса и историей обслуживания.',
  },
  {
    icon: FileText,
    title: 'Автоматизированные заявки',
    description:
      'Сотрудник описывает проблему — система не просто регистрирует заявку: ИИ анализирует текст и формирует для техника предварительный план действий.',
  },
  {
    icon: BarChart3,
    title: 'Аналитический дашборд',
    description:
      'Мощная аналитика затрат на обслуживание, простоев оборудования и показателей операционной эффективности.',
  },
  {
    icon: Users,
    title: 'Управление командой',
    description:
      'Контроль доступа на основе ролей с выделенными порталами для администраторов, техников и сотрудников.',
  },
  {
    icon: Bell,
    title: 'Умные уведомления',
    description:
      'Автоматические оповещения о графиках обслуживания, обновлениях заявок и критических изменениях статуса оборудования.',
  },
  {
    icon: Shield,
    title: 'Корпоративная безопасность',
    description:
      'Банковский уровень безопасности с шифрованием данных, журналами аудита и инфраструктурой, готовой к соответствию требованиям.',
  },
];

export function Features() {
  return (
    <section id="features" className="py-24 bg-gradient-to-b from-background to-secondary/20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="text-primary font-medium text-sm uppercase tracking-wider">Возможности</span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mt-2 mb-4">
            Все что вам нужно
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Учёт оборудования, заявки, назначение исполнителей и отчётность в одном месте.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="group p-6 rounded-xl bg-card border border-border hover:border-primary/50 transition-all duration-300 hover:shadow-glow"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-300">
                <feature.icon className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-2">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
