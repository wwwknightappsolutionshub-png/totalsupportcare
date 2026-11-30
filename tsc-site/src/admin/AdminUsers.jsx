import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useToast } from "../components/Toast";
import AdminPageHeader from "./AdminPageHeader";

const ROLE_OPTIONS = ["admin", "editor", "hr"];

export default function AdminUsers() {
  const toast = useToast();
  const [meta, setMeta] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [busy, setBusy] = useState(false);
  const [lastTempPassword, setLastTempPassword] = useState("");

  async function load() {
    const [m, list] = await Promise.all([api.adminUsersMeta(), api.adminUsers()]);
    setMeta(m);
    setItems(list.items || []);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (err) {
        if (!cancelled) toast.error(err.message || "Could not load team");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  async function onCreate(e) {
    e.preventDefault();
    setBusy(true);
    setLastTempPassword("");
    try {
      const data = await api.createAdminUser({ email, role });
      setLastTempPassword(data.temporaryPassword || "");
      setEmail("");
      await load();
      toast.success("User created. Share the temporary password securely.");
    } catch (err) {
      toast.error(err.message || "Could not create user");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(user) {
    try {
      await api.patchAdminUser(user.id, { is_active: !user.isActive });
      await load();
      toast.success(user.isActive ? "User deactivated." : "User reactivated.");
    } catch (err) {
      toast.error(err.message || "Update failed");
    }
  }

  if (loading) {
    return <p className="admin-settings__loading">Loading team…</p>;
  }

  const modules = meta?.modules || [];

  return (
    <div className="admin-panel">
      <AdminPageHeader
        eyebrow="Team"
        title="Admin users"
        description="Create editors, admins, or HR staff and control which modules they can access."
      />

      <form className="admin-settings__card" onSubmit={onCreate}>
        <h2>Add user</h2>
        <div className="admin-settings__fields admin-settings__fields--2">
          <label className="admin-settings__field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="admin-settings__field">
            <span>Role</span>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button type="submit" className="admin-btn" disabled={busy}>
          {busy ? "Creating…" : "Create user"}
        </button>
        {lastTempPassword ? (
          <p className="admin-settings__hint">
            Temporary password (copy now):{" "}
            <code>{lastTempPassword}</code>
          </p>
        ) : null}
      </form>

      <div className="admin-settings__card">
        <h2>Team members</h2>
        <ul className="admin-settings__table-body">
          {items.map((u) => (
            <li key={u.id} className="admin-settings__table-row admin-settings__table-row--3">
              <span>
                {u.email}{" "}
                <small>({u.role}{u.isActive ? "" : ", inactive"})</small>
              </span>
              <span>
                {modules
                  .filter((m) => u.permissions?.[m.key])
                  .map((m) => m.label)
                  .join(", ") || "—"}
              </span>
              {u.role !== "owner" ? (
                <button
                  type="button"
                  className="admin-settings__ghost-btn"
                  onClick={() => toggleActive(u)}
                >
                  {u.isActive ? "Deactivate" : "Activate"}
                </button>
              ) : (
                <span>Owner</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}