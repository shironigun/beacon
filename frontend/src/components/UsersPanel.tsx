// Admin-only user management: list users, add a user (with role), reset a password, delete.

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Button, inputClass } from "./ui";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import KeyIcon from "@mui/icons-material/VpnKeyOutlined";

export function UsersPanel(props: { currentUser: string }) {
  const [users, setUsers] = useState<{ username: string; role: string }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [nu, setNu] = useState("");
  const [np, setNp] = useState("");
  const [nr, setNr] = useState("user");

  const load = () => api.listUsers().then((d) => setUsers(d.users)).catch((e) => setErr(String(e.message ?? e)));
  useEffect(() => {
    load();
  }, []);

  const wrap = async (fn: () => Promise<unknown>, ok: string) => {
    setErr(null);
    setMsg(null);
    try {
      await fn();
      setMsg(ok);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const add = () =>
    wrap(async () => {
      await api.createUser(nu.trim(), np, nr);
      setNu("");
      setNp("");
      setNr("user");
    }, "User created.");

  const reset = (u: string) => {
    const pw = prompt(`New password for ${u}:`);
    if (pw) wrap(() => api.resetPassword(u, pw), "Password reset.");
  };

  const del = (u: string) => {
    if (confirm(`Delete user ${u}?`)) wrap(() => api.deleteUser(u), "User deleted.");
  };

  return (
    <>
      {(err || msg) && <p className={`text-sm mb-3 ${err ? "text-[var(--open)]" : "text-[var(--closed)]"}`}>{err ?? msg}</p>}

      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden mb-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)] border-b border-[var(--border)]">
              <th className="py-2 px-3 font-medium">Username</th>
              <th className="py-2 px-3 font-medium">Role</th>
              <th className="py-2 px-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.username} className="border-b border-[var(--border)]/40">
                <td className="py-1.5 px-3 text-[var(--fg)]">
                  {u.username}
                  {u.username === props.currentUser && <span className="text-[var(--muted)]"> (you)</span>}
                </td>
                <td className="py-1.5 px-3">
                  <span className={u.role === "admin" ? "text-[var(--primary)] font-medium" : "text-[var(--muted)]"}>{u.role}</span>
                </td>
                <td className="py-1.5 px-3">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => reset(u.username)} className="p-1 rounded hover:bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--fg)] flex items-center" title="Reset password">
                      <KeyIcon sx={{ fontSize: 16 }} />
                    </button>
                    <button onClick={() => del(u.username)} className="p-1 rounded hover:bg-[var(--surface-2)] text-[var(--open)] flex items-center" title="Delete user">
                      <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <h4 className="text-sm font-semibold text-[var(--fg)] mb-2">Add user</h4>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--muted)]">Username</span>
            <input className={inputClass()} value={nu} onChange={(e) => setNu(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--muted)]">Password</span>
            <input type="password" className={inputClass()} value={np} onChange={(e) => setNp(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--muted)]">Role</span>
            <select className={inputClass()} value={nr} onChange={(e) => setNr(e.target.value)}>
              <option value="user">user</option>
              <option value="admin">admin</option>
            </select>
          </label>
          <Button variant="primary" onClick={add} disabled={!nu.trim() || !np}>
            Add
          </Button>
        </div>
      </div>
    </>
  );
}
