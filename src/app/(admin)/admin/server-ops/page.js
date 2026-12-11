import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/serverAuth";
import { isDeveloperEmail } from "@/lib/infrastructureConstants";
import {
  getDatabaseBackupOverview,
  getVpsSystemMetrics,
} from "@/services/adminServerOpsService";
import { AdminServerOpsView } from "@/components/admin/dev/server-ops/AdminServerOpsView";

export const metadata = {
  title: "Server & Backup",
  description: "Panel internal developer untuk monitoring storage VPS, backup R2, dan runbook Docker.",
};

export const dynamic = "force-dynamic";

export default async function AdminServerOpsPage() {
  const { authenticated, user } = await getAuthenticatedUser();
  if (!authenticated || !user || !isDeveloperEmail(user.email)) {
    redirect("/admin");
  }

  const [system, backups] = await Promise.all([
    getVpsSystemMetrics(),
    getDatabaseBackupOverview(),
  ]);

  return <AdminServerOpsView initialData={{ system, backups }} />;
}

