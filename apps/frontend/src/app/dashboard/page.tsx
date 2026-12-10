import { DashboardPage } from "@/widgets/dashboard";
import { RouteGuard } from "@/features/auth";

export const metadata = {
  title: "Дашборд — SkillMap",
  description:
    "Прогресс до цели, следующий шаг, учебный ритм недели и последние достижения.",
};

export default function DashboardRoute() {
  return (
    <RouteGuard>
      <DashboardPage />
    </RouteGuard>
  );
}
