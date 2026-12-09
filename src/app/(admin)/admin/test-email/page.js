import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/serverAuth";
import { DEVELOPER_EMAILS, isDeveloperEmail } from "@/lib/infrastructureConstants";
import {
  EMAIL_TEST_CATALOG,
  getEmailTestProviderStatus,
} from "@/services/emailTestService";
import { AdminTestEmailView } from "@/components/admin/dev/AdminTestEmailView";

export const metadata = {
  title: "Test Email Sistem",
  description: "Panel internal developer untuk menguji pengiriman seluruh template email.",
};

export const dynamic = "force-dynamic";

export default async function AdminTestEmailPage() {
  const { authenticated, user } = await getAuthenticatedUser();
  if (!authenticated || !user || !isDeveloperEmail(user.email)) {
    redirect("/admin");
  }

  return (
    <AdminTestEmailView
      initialTemplates={EMAIL_TEST_CATALOG}
      initialProviders={getEmailTestProviderStatus()}
      initialRecipients={DEVELOPER_EMAILS}
      defaultRecipient={user.email.toLowerCase().trim()}
    />
  );
}

