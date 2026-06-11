import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  KeyRound,
  Pencil,
  Power,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";

import { createUser, deleteUser, getUsers, updateUser } from "@/api/authApi";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { usePageTitle } from "@/hooks/usePageTitle";
import { assignableRoleOptions, roleLabels } from "@/lib/constants";
import type {
  AdminCreateUserPayload,
  AdminUpdateUserPayload,
  AssignableRole,
  User,
  UserRole,
} from "@/types/auth";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE   = "rgba(36,31,27,0.72)";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";
const C_INK       = "#EBE0DA";

const USERS_QUERY_KEY = ["admin", "users"] as const;

const initialForm: AdminCreateUserPayload = {
  full_name: "",
  email: "",
  password: "",
  role: "NETWORK_OPERATOR",
};

type ActorRole = "ADMIN" | "NETWORK_OPERATOR" | "DATA_MLOPS_ENGINEER";

function isManagerAdminRole(role: UserRole): role is "ADMIN" | "NETWORK_MANAGER" {
  return role === "ADMIN" || role === "NETWORK_MANAGER";
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    return String(error.response?.data?.detail ?? error.message ?? fallback);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

function RoleBadge({ role }: { role: UserRole }) {
  const isAdmin = isManagerAdminRole(role);
  const style = isAdmin
    ? { borderColor: "rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }
    : role === "DATA_MLOPS_ENGINEER"
      ? { borderColor: "rgba(167,139,250,0.3)", background: "rgba(167,139,250,0.08)", color: "#c4b5fd" }
      : { borderColor: "rgba(170,203,229,0.3)", background: "rgba(170,203,229,0.08)", color: "#AACBE5" };
  return (
    <span className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium" style={style}>
      {roleLabels[role]}
    </span>
  );
}

function StatCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-6"
      style={{ background: C_SURFACE, borderColor: C_BORDER }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
      <p className="text-[11px] uppercase tracking-widest" style={{ color: C_MUTED }}>{label}</p>
      <p className="mt-3 text-3xl font-semibold" style={{ color: C_INK }}>{value}</p>
      <p className="mt-1 text-xs" style={{ color: C_MUTED }}>{sub}</p>
    </div>
  );
}

export function UsersManagementPage() {
  usePageTitle("User management");

  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<AdminCreateUserPayload>(initialForm);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState<AdminUpdateUserPayload>({});
  const [editError, setEditError] = useState<string | null>(null);

  const [resetPasswordFor, setResetPasswordFor] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: getUsers,
  });

  const createMutation = useMutation({
    mutationFn: (payload: AdminCreateUserPayload) => createUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      setForm(initialForm);
      setIsFormOpen(false);
      setFormError(null);
    },
    onError: (error) => {
      setFormError(extractErrorMessage(error, "Creation failed."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AdminUpdateUserPayload }) =>
      updateUser(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      setEditingUser(null);
      setEditForm({});
      setEditError(null);
      setResetPasswordFor(null);
      setNewPassword("");
      setResetError(null);
    },
    onError: (error) => {
      const message = extractErrorMessage(error, "Update failed.");
      if (resetPasswordFor) {
        setResetError(message);
      } else {
        setEditError(message);
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
  });

  const users = usersQuery.data ?? [];

  const totalsByRole = useMemo(() => {
    const counts: Record<ActorRole, number> = {
      ADMIN: 0,
      NETWORK_OPERATOR: 0,
      DATA_MLOPS_ENGINEER: 0,
    };
    for (const user of users) {
      if (isManagerAdminRole(user.role)) {
        counts.ADMIN += 1;
      } else {
        counts[user.role] += 1;
      }
    }
    return counts;
  }, [users]);

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (form.password.length < 8) {
      setFormError("Password must contain at least 8 characters.");
      return;
    }
    if (form.full_name.trim().length < 3) {
      setFormError("Full name must contain at least 3 characters.");
      return;
    }
    createMutation.mutate(form);
  }

  function openEdit(user: User) {
    setEditingUser(user);
    setEditForm({
      full_name: user.full_name,
      role: isManagerAdminRole(user.role) ? undefined : (user.role as AssignableRole),
    });
    setEditError(null);
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser) return;
    const payload: AdminUpdateUserPayload = {};
    if (editForm.full_name !== undefined && editForm.full_name !== editingUser.full_name) {
      payload.full_name = editForm.full_name;
    }
    if (editForm.role !== undefined && editForm.role !== editingUser.role) {
      payload.role = editForm.role;
    }
    if (Object.keys(payload).length === 0) {
      setEditingUser(null);
      return;
    }
    updateMutation.mutate({ id: editingUser.id, payload });
  }

  function handleToggleActive(user: User) {
    if (isManagerAdminRole(user.role)) return;
    updateMutation.mutate({ id: user.id, payload: { is_active: !user.is_active } });
  }

  function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetPasswordFor) return;
    if (newPassword.length < 8) {
      setResetError("Password must contain at least 8 characters.");
      return;
    }
    updateMutation.mutate({
      id: resetPasswordFor.id,
      payload: { password: newPassword },
    });
  }

  function handleDelete(user: User) {
    if (isManagerAdminRole(user.role)) return;
    if (currentUser?.id === user.id) return;
    const confirmed = window.confirm(
      `Remove the account for ${user.full_name} (${user.email})? The user will be disabled and kept in audit logs.`,
    );
    if (!confirmed) return;
    deleteMutation.mutate(user.id);
  }

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div
        className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between"
        style={{ borderColor: C_BORDER }}
      >
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>
            Admin console
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
            User management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: C_MUTED }}>
            Provision platform access for NOC Operators and MLOps Engineers. Manager (Admin) accounts are protected in
            this interface.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setIsFormOpen((value) => !value);
            setFormError(null);
          }}
        >
          {isFormOpen ? (
            <>
              <X size={16} />
              Close form
            </>
          ) : (
            <>
              <UserPlus size={16} />
              New user
            </>
          )}
        </Button>
      </div>

      {/* ── Role counters ── */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label={roleLabels["ADMIN"]}
          value={totalsByRole.ADMIN}
          sub="Managers with full administrator visibility"
        />
        <StatCard
          label={roleLabels["NETWORK_OPERATOR"]}
          value={totalsByRole.NETWORK_OPERATOR}
          sub="NOC in operational supervision"
        />
        <StatCard
          label={roleLabels["DATA_MLOPS_ENGINEER"]}
          value={totalsByRole.DATA_MLOPS_ENGINEER}
          sub="MLOps focused on models and pipelines"
        />
      </section>

      {/* ── Create form ── */}
      {isFormOpen && (
        <div
          className="relative overflow-hidden rounded-2xl border p-6"
          style={{ background: C_SURFACE, borderColor: C_BORDER }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
          <h3 className="text-base font-semibold" style={{ color: C_INK }}>Create a new account</h3>
          <p className="mt-2 text-sm" style={{ color: C_MUTED }}>
            The user can sign in immediately with the email and password you enter. You can change the password later via
            "Reset".
          </p>
          <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={handleCreate}>
            <div>
              <label className="mb-2 block text-sm" style={{ color: C_INK }} htmlFor="new_full_name">
                Full name
              </label>
              <Input
                id="new_full_name"
                value={form.full_name}
                onChange={(event) => setForm((prev) => ({ ...prev, full_name: event.target.value }))}
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm" style={{ color: C_INK }} htmlFor="new_email">
                Email
              </label>
              <Input
                id="new_email"
                type="email"
                value={form.email}
                onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm" style={{ color: C_INK }} htmlFor="new_role">
                Role
              </label>
              <Select
                id="new_role"
                value={form.role}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, role: event.target.value as AssignableRole }))
                }
              >
                {assignableRoleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-2 block text-sm" style={{ color: C_INK }} htmlFor="new_password">
                Initial password
              </label>
              <Input
                id="new_password"
                type="text"
                value={form.password}
                onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                required
                minLength={6}
              />
            </div>
            {formError && (
              <div
                className="rounded-2xl border px-4 py-3 text-sm md:col-span-2"
                style={{ borderColor: "rgba(248,113,113,0.2)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }}
              >
                {formError}
              </div>
            )}
            <div className="flex gap-3 md:col-span-2">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating..." : "Create account"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setForm(initialForm);
                  setIsFormOpen(false);
                  setFormError(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ── Users table ── */}
      <div
        className="relative overflow-hidden rounded-2xl border"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
        <div className="border-b p-5" style={{ borderColor: C_BORDER }}>
          <h3 className="text-base font-semibold" style={{ color: C_INK }}>Provisioned accounts</h3>
          <p className="mt-1 text-sm" style={{ color: C_MUTED }}>
            {users.length} account(s) registered on the platform.
          </p>
        </div>

        {usersQuery.isLoading ? (
          <div className="p-6 text-sm" style={{ color: C_MUTED }}>Loading users…</div>
        ) : usersQuery.isError ? (
          <EmptyState
            title="List unavailable"
            description="Unable to retrieve users. Check that the auth API is running."
          />
        ) : users.length === 0 ? (
          <EmptyState
            title="No user"
            description="Create the first account using the 'New user' button."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr
                  className="border-b text-[11px] uppercase tracking-[0.18em]"
                  style={{ borderColor: C_BORDER, color: C_MUTED }}
                >
                  <th className="px-5 py-4">User</th>
                  <th className="px-5 py-4">Role</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = currentUser?.id === user.id;
                  const isAdminRow = isManagerAdminRole(user.role);
                  return (
                    <tr
                      key={user.id}
                      className="border-b last:border-b-0"
                      style={{ borderColor: C_BORDER }}
                    >
                      <td className="px-5 py-4">
                        <div className="font-medium" style={{ color: C_INK }}>{user.full_name}</div>
                        <div className="text-xs" style={{ color: C_MUTED }}>{user.email}</div>
                      </td>
                      <td className="px-5 py-4">
                        <RoleBadge role={user.role} />
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs"
                          style={
                            user.is_active
                              ? { borderColor: "rgba(52,211,153,0.3)", background: "rgba(52,211,153,0.08)", color: "#86efac" }
                              : { borderColor: C_BORDER, background: "rgba(255,255,255,0.04)", color: C_MUTED }
                          }
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: user.is_active ? "#34d399" : C_MUTED }}
                          />
                          {user.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => openEdit(user)}
                            disabled={isAdminRow}
                            title={isAdminRow ? "Manager/Admin profile is protected" : "Edit"}
                          >
                            <Pencil size={14} />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setResetPasswordFor(user);
                              setNewPassword("");
                              setResetError(null);
                            }}
                          >
                            <KeyRound size={14} />
                            Reset
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => handleToggleActive(user)}
                            disabled={isAdminRow || isSelf}
                            title={
                              isAdminRow
                                ? "A Manager/Admin account cannot be disabled"
                                : user.is_active
                                  ? "Disable account"
                                  : "Re-enable account"
                            }
                          >
                            <Power size={14} />
                            {user.is_active ? "Disable" : "Re-enable"}
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => handleDelete(user)}
                            disabled={isAdminRow || isSelf}
                            title={
                              isAdminRow
                                ? "A Manager/Admin account cannot be deleted"
                                : isSelf
                                  ? "You cannot delete your own account"
                                  : "Delete"
                            }
                          >
                            <Trash2 size={14} />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Edit modal ── */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 backdrop-blur-sm"
          style={{ background: "rgba(0,0,0,0.65)" }}
          role="dialog"
          aria-modal
        >
          <div
            className="relative overflow-hidden rounded-2xl border w-full max-w-lg p-6"
            style={{ background: "rgba(20,16,12,0.95)", borderColor: C_BORDER }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em]" style={{ color: C_MUTED }}>Edit</p>
                <h3 className="mt-2 text-lg font-semibold" style={{ color: C_INK }}>{editingUser.email}</h3>
              </div>
              <button
                type="button"
                className="rounded-full border p-2 transition"
                style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.03)", color: C_INK }}
                onClick={() => { setEditingUser(null); setEditError(null); }}
              >
                <X size={16} />
              </button>
            </div>
            <form className="mt-5 space-y-4" onSubmit={handleEditSubmit}>
              <div>
                <label className="mb-2 block text-sm" style={{ color: C_INK }} htmlFor="edit_full_name">
                  Full name
                </label>
                <Input
                  id="edit_full_name"
                  value={editForm.full_name ?? ""}
                  onChange={(event) =>
                    setEditForm((prev) => ({ ...prev, full_name: event.target.value }))
                  }
                  required
                />
              </div>
              <div>
                <label className="mb-2 block text-sm" style={{ color: C_INK }} htmlFor="edit_role">
                  Role
                </label>
                <Select
                  id="edit_role"
                  value={editForm.role ?? (editingUser.role as AssignableRole)}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      role: event.target.value as AssignableRole,
                    }))
                  }
                >
                  {assignableRoleOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              {editError && (
                <div
                  className="rounded-2xl border px-4 py-3 text-sm"
                  style={{ borderColor: "rgba(248,113,113,0.2)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }}
                >
                  {editError}
                </div>
              )}
              <div className="flex gap-3">
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Saving..." : "Save"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => { setEditingUser(null); setEditError(null); }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Reset password modal ── */}
      {resetPasswordFor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 backdrop-blur-sm"
          style={{ background: "rgba(0,0,0,0.65)" }}
          role="dialog"
          aria-modal
        >
          <div
            className="relative overflow-hidden rounded-2xl border w-full max-w-md p-6"
            style={{ background: "rgba(20,16,12,0.95)", borderColor: C_BORDER }}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em]" style={{ color: C_MUTED }}>Reset password</p>
                <h3 className="mt-2 text-lg font-semibold" style={{ color: C_INK }}>
                  {resetPasswordFor.email}
                </h3>
                <p className="mt-2 text-sm" style={{ color: C_MUTED }}>
                  The new password replaces the current one. Share it securely with the user.
                </p>
              </div>
              <button
                type="button"
                className="rounded-full border p-2 transition"
                style={{ borderColor: C_BORDER, background: "rgba(255,255,255,0.03)", color: C_INK }}
                onClick={() => { setResetPasswordFor(null); setResetError(null); }}
              >
                <X size={16} />
              </button>
            </div>
            <form className="mt-5 space-y-4" onSubmit={handleResetPassword}>
              <div>
                <label className="mb-2 block text-sm" style={{ color: C_INK }} htmlFor="reset_password">
                  New password
                </label>
                <Input
                  id="reset_password"
                  type="text"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  minLength={6}
                  required
                />
              </div>
              {resetError && (
                <div
                  className="rounded-2xl border px-4 py-3 text-sm"
                  style={{ borderColor: "rgba(248,113,113,0.2)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }}
                >
                  {resetError}
                </div>
              )}
              <div className="flex gap-3">
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Updating..." : "Confirm"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => { setResetPasswordFor(null); setResetError(null); }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
