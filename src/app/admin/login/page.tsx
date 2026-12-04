import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { SetupNotice } from "@/components/admin/setup-notice";
import { isAdmin, isAdminConfigured } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  if (!isAdminConfigured()) {
    return <SetupNotice database={isDatabaseConfigured()} password={false} />;
  }
  if (await isAdmin()) redirect("/admin");
  return (
    <div className="admin-login order-card">
      <p className="mono order-card-label">Staff only</p>
      <h1 className="order-step-title">Sign in to manage orders</h1>
      <LoginForm />
    </div>
  );
}
