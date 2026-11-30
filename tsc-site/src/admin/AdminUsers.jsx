import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useToast } from "../components/Toast";
import AdminPageHeader from "./AdminPageHeader";

const ROLES = [
  {
    value: "editor",
    label: "Editor",
    hint: "CMS, media, enquiries & recruitment",
  },
  {
    value: "admin",
    label: "Administrator",
    hint: "Operations & HR (no team management)",
  },
  {
    value: "hr",
    label: "HR",
    hint: "Recruitment, screening & HR workspace",
  },
];

function RoleSelect({ value, onChange, disabled }) {
  const active = ROLES.find((r) => r.value === value) || ROLES[0];
  return (
    <div className="admin-users__role-field">
      <div className="admin-users__role-select-wrap">
        <select
          className="admin-users__role-select"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-label="User role"
        >
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      <p className="admin-users__role-hint">{active.hint}</p>
    </div>
  );
}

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
      toast.success("User created. Copy the temporary password now.");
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

  async function copyTempPassword() {
    if (!lastTempPassword) return;
    try {
      await navigator.clipboard.writeText(lastTempPassword);
      toast.success("Password copied.");
    } catch {
      toast.error("Could not copy — select and copy manually.");
    }
  }

  if (loading) {
    return <p className="admin-settings__loading">Loading team…</p>;
  }

  const modules = meta?.modules || [];

  function moduleChips(user) {
    const labels = modules
      .filter((m) => user.permissions?.[m.key])
      .map((m) => m.label);
    if (!labels.length) {
      return <span className="admin-users__chip admin-users__chip--muted">No modules</span>;
    }
    return labels.map((label) => (
      <span key={label} className="admin-users__chip">
        {label}
      </span>
    ));
  }

  function roleBadge(userRole) {
    if (userRole === "owner") {
      return <span className="admin-users__badge admin-users__badge--owner">Owner</span>;
    }
    const label = ROLES.find((r) => r.value === userRole)?.label || userRole;
    return <span className="admin-users__badge">{label}</span>;
  }

  return (
    <div className="admin-panel admin-users">
      <AdminPageHeader
        eyebrow="Team"
        title="Admin users"
        description="Create editors, admins, or HR staff and control which modules they can access."
      />

      <div className="admin-users__layout">
        <form className="admin-settings__card admin-users__card" onSubmit={onCreate}>
          <h2 className="admin-users__card-title">Add user</h2>
          <div className="admin-users__create-grid">
            <label className="admin-settings__field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@example.com"
                required
                autoComplete="off"
              />
            </label>
            <div className="admin-settings__field">
              <span>Role</span>
              <RoleSelect value={role} onChange={setRole} disabled={busy} />
            </div>
          </div>
          <div className="admin-users__submit-row">
            <button type="submit" className="admin-btn" disabled={busy}>
              {busy ? "Creating…" : "Create user"}
            </button>
          </div>
          {lastTempPassword ? (
            <div className="admin-users__temp-banner" role="status">
              <div className="admin-users__temp-banner-head">
                <strong>One-time password</strong>
                <button
                  type="button"
                  className="admin-users__copy-btn"
                  onClick={copyTempPassword}
                >
                  Copy
                </button>
              </div>
              <code className="admin-users__temp-code">{lastTempPassword}</code>
              <p className="admin-users__temp-note">
                Share securely. It is not shown again after you leave this page.
              </p>
            </div>
          ) : null}
        </form>

        <section className="admin-settings__card admin-users__card admin-users__card--team">
          <h2 className="admin-users__card-title">Team members</h2>
          <div className="admin-users__thead" aria-hidden="true">
            <span>User</span>
            <span>Module access</span>
            <span>Status</span>
          </div>
          <ul className="admin-users__list">
            {items.map((u) => (
              <li key={u.id} className="admin-users__row">
                <div className="admin-users__identity">
                  <span className="admin-users__email">{u.email}</span>
                  <span className="admin-users__meta">
                    {roleBadge(u.role)}
                    {!u.isActive ? (
                      <span className="admin-users__badge admin-users__badge--inactive">
                        Inactive
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="admin-users__modules">{moduleChips(u)}</div>
                <div className="admin-users__actions">
                  {u.role !== "owner" ? (
                    <button
                      type="button"
                      className="admin-settings__ghost-btn"
                      onClick={() => toggleActive(u)}
                    >
                      {u.isActive ? "Deactivate" : "Activate"}
                    </button>
                  ) : (
                    <span className="admin-users__owner-lock">Protected</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
