// Shown in the admin area until the Vercel project has what it needs.
export function SetupNotice({ database, password }: { database: boolean; password: boolean }) {
  return (
    <div className="admin-setup order-card">
      <p className="mono order-card-label">Finish setup in Vercel</p>
      <h1 className="order-step-title">Online orders aren&rsquo;t switched on yet</h1>
      <p>
        Until this is done, the order form falls back to downloading a
        spreadsheet and opening an email. In the Vercel dashboard, open the
        <strong> unitedmedwear</strong> project and:
      </p>
      <ol className="admin-setup-steps">
        <li className={database ? "is-done" : ""}>
          <strong>Add a database.</strong> Storage → Create Database → Neon
          (Postgres), connect it to this project. It adds <code>DATABASE_URL</code>{" "}
          automatically. {database ? "✓ Connected" : ""}
        </li>
        <li className={password ? "is-done" : ""}>
          <strong>Set an admin password.</strong> Settings → Environment
          Variables → add <code>ADMIN_PASSWORD</code> with a long password.{" "}
          {password ? "✓ Set" : ""}
        </li>
        <li>
          <strong>Redeploy</strong> so the new settings take effect
          (Deployments → ⋯ → Redeploy).
        </li>
      </ol>
    </div>
  );
}
