import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Rise from "@/components/Rise";
import PageHeader from "@/components/PageHeader";
import { FilterPill } from "@/components/MoreDares";
import { Skeleton } from "@/components/ui/skeleton";
import { useResource } from "@/lib/cache";
import { useAuth } from "@/lib/auth";
import { CATEGORIES, DIFFICULTIES } from "@/lib/game";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const ADMIN_KEY_PREFIX = "admin:";
const DEFAULT_ADD = { title: "", category: "Social", difficulty: "Medium", points: "50" };

function fetchAdmin(q, difficulty) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (difficulty && difficulty !== "All") params.set("difficulty", difficulty);
  const qs = params.toString();
  return api(`/admin/dares${qs ? `?${qs}` : ""}`);
}

function saveError(err) {
  toast.error("That didn't save", { description: err && err.message ? err.message : "Try again." });
}

function AdminSkeleton() {
  return (
    <div className="space-y-5 md:space-y-6" aria-label="Loading the dare bank">
      <div>
        <Skeleton className="h-2.5 w-16 rounded-full" />
        <Skeleton className="mt-3 h-8 w-56 rounded-xl" />
        <Skeleton className="mt-3 h-3 w-full max-w-xl rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:max-w-md md:gap-3">
        <Skeleton className="h-24 rounded-3xl" />
        <Skeleton className="h-24 rounded-3xl" />
      </div>
      <Skeleton className="h-28 rounded-3xl" />
      <div className="glass rounded-3xl p-4 md:p-5">
        <div className="space-y-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-6 w-6 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-2/3 rounded-full" />
                <Skeleton className="h-2.5 w-1/3 rounded-full" />
              </div>
              <Skeleton className="h-9 w-9 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function fieldClass(extra) {
  return cn(
    "h-11 w-full rounded-2xl border border-foreground/10 px-3.5 text-[13.5px] outline-none transition-colors focus:border-primary/50",
    extra
  );
}

function CategorySelect({ value, onChange, id, label }) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={fieldClass("bg-background")}
    >
      {CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </select>
  );
}

function DifficultySelect({ value, onChange, id, label }) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={fieldClass("bg-background")}
    >
      {DIFFICULTIES.map((d) => (
        <option key={d} value={d}>
          {d}
        </option>
      ))}
    </select>
  );
}

function AddDareForm({ onCreated, onBusyChange }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(DEFAULT_ADD);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = form.title.trim().length > 0 && !saving;

  async function submit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    const points = Number(form.points);
    if (!Number.isInteger(points) || points < 0 || points > 999) {
      setError("Points need to be a whole number from 0 to 999.");
      return;
    }
    setError("");
    setSaving(true);
    onBusyChange && onBusyChange(true);
    try {
      const res = await api("/admin/dares", {
        method: "POST",
        body: {
          title: form.title.trim(),
          category: form.category,
          difficulty: form.difficulty,
          points,
        },
      });
      toast.success("Dare added");
      setForm(DEFAULT_ADD);
      setOpen(false);
      onCreated && onCreated(res.dare);
    } catch (err) {
      saveError(err);
    } finally {
      setSaving(false);
      onBusyChange && onBusyChange(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-foreground/20 text-[13.5px] font-medium text-foreground/70 hover:border-primary/50 hover:text-foreground active:scale-[0.98]"
      >
        <Plus className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
        New dare
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="glass space-y-3.5 rounded-3xl p-4 md:p-5">
      <div>
        <label htmlFor="new-dare-title" className="eyebrow mb-2 block">
          Title
        </label>
        <input
          id="new-dare-title"
          type="text"
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          placeholder="Think of one dare…"
          maxLength={140}
          autoComplete="off"
          className={fieldClass("bg-foreground/[0.025] text-[14.5px]")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="new-dare-category" className="eyebrow mb-2 block">
            Category
          </label>
          <CategorySelect
            id="new-dare-category"
            label="Category"
            value={form.category}
            onChange={(v) => setForm((f) => ({ ...f, category: v }))}
          />
        </div>
        <div>
          <label htmlFor="new-dare-difficulty" className="eyebrow mb-2 block">
            Difficulty
          </label>
          <DifficultySelect
            id="new-dare-difficulty"
            label="Difficulty"
            value={form.difficulty}
            onChange={(v) => setForm((f) => ({ ...f, difficulty: v }))}
          />
        </div>
        <div>
          <label htmlFor="new-dare-points" className="eyebrow mb-2 block">
            Points
          </label>
          <input
            id="new-dare-points"
            type="number"
            inputMode="numeric"
            min={0}
            max={999}
            step={1}
            value={form.points}
            onChange={(e) => setForm((f) => ({ ...f, points: e.target.value }))}
            className={fieldClass("bg-foreground/[0.025] tnum")}
          />
        </div>
      </div>

      {error ? (
        <p className="text-[12.5px] text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-2.5 pt-0.5">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setForm(DEFAULT_ADD);
            setError("");
          }}
          disabled={saving}
          className="press h-11 rounded-2xl border border-foreground/10 px-4 text-[13.5px] font-medium text-foreground/70 hover:border-primary/40 hover:text-foreground disabled:opacity-50 active:scale-[0.97]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!canSubmit}
          className="press h-11 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:cursor-default disabled:opacity-35 active:scale-[0.97]"
        >
          {saving ? "Adding…" : "Add to bank"}
        </button>
      </div>
    </form>
  );
}

function IconButton({ label, onClick, children, danger = false, disabled, type = "button" }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "press grid h-9 w-9 shrink-0 place-items-center rounded-full border border-foreground/10 text-foreground/50 disabled:opacity-40 active:scale-95",
        danger
          ? "hover:border-destructive/50 hover:text-destructive"
          : "hover:border-primary/50 hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function DareRow({ dare, confirming, onAskDelete, onCancelDelete, onDelete, onToggleActive, onSave, busy }) {
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({ title: dare.title, category: dare.category, difficulty: dare.difficulty, points: String(dare.points) });
  const [editError, setEditError] = useState("");

  useEffect(() => {
    if (!editing) {
      setEdit({ title: dare.title, category: dare.category, difficulty: dare.difficulty, points: String(dare.points) });
      setEditError("");
    }
  }, [dare, editing]);

  function startEdit() {
    setEdit({ title: dare.title, category: dare.category, difficulty: dare.difficulty, points: String(dare.points) });
    setEditError("");
    setEditing(true);
  }

  async function submitEdit(e) {
    e.preventDefault();
    const title = edit.title.trim();
    const points = Number(edit.points);
    if (!title) {
      setEditError("Give the dare a title.");
      return;
    }
    if (!Number.isInteger(points) || points < 0 || points > 999) {
      setEditError("Points need to be a whole number from 0 to 999.");
      return;
    }
    const ok = await onSave(dare.id, { title, category: edit.category, difficulty: edit.difficulty, points });
    if (ok) setEditing(false);
  }

  if (editing) {
    return (
      <li className="px-4 py-4 md:px-5">
        <form onSubmit={submitEdit} className="space-y-2.5">
          <input
            type="text"
            aria-label="Dare title"
            value={edit.title}
            onChange={(e) => setEdit((v) => ({ ...v, title: e.target.value }))}
            maxLength={140}
            autoFocus
            className={fieldClass("bg-foreground/[0.025]")}
          />
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <CategorySelect
              label="Category"
              value={edit.category}
              onChange={(v) => setEdit((old) => ({ ...old, category: v }))}
            />
            <DifficultySelect
              label="Difficulty"
              value={edit.difficulty}
              onChange={(v) => setEdit((old) => ({ ...old, difficulty: v }))}
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={999}
              step={1}
              aria-label="Points"
              value={edit.points}
              onChange={(e) => setEdit((old) => ({ ...old, points: e.target.value }))}
              className={fieldClass("bg-foreground/[0.025] tnum sm:!w-24")}
            />
          </div>
          {editError ? (
            <p className="text-[12.5px] text-destructive" role="alert">
              {editError}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <IconButton label="Cancel editing" onClick={() => setEditing(false)} disabled={busy}>
              <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </IconButton>
            <button
              type="submit"
              aria-label="Save changes"
              title="Save changes"
              disabled={busy}
              className="press grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50 active:scale-95"
            >
              <Check className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        </form>
      </li>
    );
  }

  const live = !!dare.active;
  return (
    <li className="flex items-center gap-3 px-4 py-3.5 md:px-5">
      <button
        type="button"
        role="switch"
        aria-checked={live}
        aria-label={live ? `Retire: ${dare.title}` : `Restore: ${dare.title}`}
        title={live ? "Live — tap to retire" : "Retired — tap to restore"}
        disabled={busy}
        onClick={() => onToggleActive(dare)}
        className={cn(
          "press grid h-6 w-6 shrink-0 place-items-center rounded-full border active:scale-95 disabled:opacity-50",
          live ? "border-primary bg-primary text-primary-foreground" : "border-foreground/25 bg-transparent text-transparent hover:border-primary/60"
        )}
      >
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "break-words text-[14px] font-medium leading-snug tracking-[-0.01em]",
            !live && "text-foreground/45 line-through decoration-foreground/30"
          )}
        >
          {dare.title}
        </p>
        <p className="mt-1 font-mono text-[9.5px] uppercase leading-none tracking-[0.14em] text-foreground/45 tnum">
          {dare.category} · {dare.difficulty} · +{dare.points} xp
          {!live ? " · retired" : ""}
        </p>
      </div>

      <IconButton label={`Edit: ${dare.title}`} onClick={startEdit} disabled={busy}>
        <Pencil className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
      </IconButton>

      {confirming ? (
        <button
          type="button"
          autoFocus
          onBlur={onCancelDelete}
          onClick={() => onDelete(dare)}
          disabled={busy}
          aria-label={`Confirm delete: ${dare.title}`}
          className="press h-9 shrink-0 rounded-full border border-destructive/50 bg-destructive/10 px-3 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-destructive disabled:opacity-50 active:scale-95"
        >
          Sure?
        </button>
      ) : (
        <IconButton label={`Delete: ${dare.title}`} onClick={() => onAskDelete(dare.id)} danger disabled={busy}>
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
        </IconButton>
      )}
    </li>
  );
}

export default function AdminPage() {
  const { user, ready } = useAuth();
  const isAdmin = ready && !!user && user.role === "admin";

  const [query, setQuery] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    document.title = "Dare bank — Dare";
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(query.trim()), 280);
    return () => clearTimeout(t);
  }, [query]);

  const key = `${ADMIN_KEY_PREFIX}${difficulty}:${debouncedQ}`;
  const { data, loading, error, refresh } = useResource(key, () =>
    isAdmin ? fetchAdmin(debouncedQ, difficulty) : Promise.resolve(null)
  );

  const dares = data?.dares || [];
  const total = data?.total ?? 0;
  const live = data?.live ?? 0;
  const truncated = !!data?.truncated;

  const filtersActive = query.trim() !== "" || difficulty !== "All";

  const handleCreated = useCallback(() => {
    // Clear filters so the new dare is visible at the top of the list.
    setQuery("");
    setDebouncedQ("");
    setDifficulty("All");
    refresh();
  }, [refresh]);

  const handleToggleActive = useCallback(
    async (dare) => {
      if (busyId) return;
      setBusyId(dare.id);
      try {
        await api(`/admin/dares/${encodeURIComponent(dare.id)}`, {
          method: "PATCH",
          body: { active: !dare.active },
        });
        toast.success(dare.active ? "Dare retired" : "Dare is live again");
        refresh();
      } catch (err) {
        saveError(err);
      } finally {
        setBusyId(null);
      }
    },
    [busyId, refresh]
  );

  const handleSave = useCallback(
    async (id, fields) => {
      if (busyId) return false;
      setBusyId(id);
      try {
        await api(`/admin/dares/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: fields,
        });
        toast.success("Dare updated");
        refresh();
        return true;
      } catch (err) {
        saveError(err);
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [busyId, refresh]
  );

  const handleDelete = useCallback(
    async (dare) => {
      if (busyId) return;
      setBusyId(dare.id);
      setConfirmId(null);
      try {
        await api(`/admin/dares/${encodeURIComponent(dare.id)}`, { method: "DELETE" });
        toast.success("Dare deleted");
        refresh();
      } catch (err) {
        saveError(err);
      } finally {
        setBusyId(null);
      }
    },
    [busyId, refresh]
  );

  const filterPills = useMemo(() => ["All", ...DIFFICULTIES], []);

  if (!ready) return <AdminSkeleton />;

  if (!isAdmin) {
    return (
      <div className="mx-auto w-full max-w-md pt-6">
        <div className="glass rounded-3xl px-6 py-10 text-center">
          <p className="eyebrow">Admins only</p>
          <p className="mt-4 text-[15px] leading-relaxed text-foreground/80">
            This is where the dare bank gets edited. Your account doesn't have that key.
          </p>
          <Link
            to="/"
            className="press mt-6 inline-flex h-11 items-center justify-center rounded-2xl border border-foreground/10 px-5 text-[13.5px] font-medium text-foreground/80 hover:border-primary/50 hover:text-foreground active:scale-[0.97]"
          >
            Back to today
          </Link>
        </div>
      </div>
    );
  }

  const firstLoad = loading && !data;
  const fatal = !!error && !data;

  return (
    <div className="space-y-5 md:space-y-6">
      <Rise delay={0}>
        <PageHeader
          eyebrow="Admin"
          title="The dare bank."
          subtitle="Everything here feeds the daily mission and the hand of extras. Retire a dare instead of deleting it if people might still have it open."
        />
      </Rise>

      <Rise delay={0.04}>
        <div className="grid grid-cols-2 gap-2.5 md:max-w-md md:gap-3">
          <div className="glass rounded-3xl p-4 md:p-5">
            <p className="eyebrow">In the bank</p>
            {data ? (
              <p className="mt-2 font-mono text-2xl font-semibold leading-none tracking-[-0.03em] tnum">{total}</p>
            ) : (
              <Skeleton className="mt-2 h-6 w-14 rounded-lg" />
            )}
          </div>
          <div className="glass rounded-3xl p-4 md:p-5">
            <p className="eyebrow">Live</p>
            {data ? (
              <p className="mt-2 font-mono text-2xl font-semibold leading-none tracking-[-0.03em] text-primary tnum">{live}</p>
            ) : (
              <Skeleton className="mt-2 h-6 w-14 rounded-lg" />
            )}
          </div>
        </div>
      </Rise>

      <Rise delay={0.07}>
        <div className="glass space-y-3 rounded-3xl p-4 md:p-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the bank…"
              aria-label="Search the bank"
              maxLength={80}
              autoComplete="off"
              className="h-12 w-full rounded-2xl border border-foreground/10 bg-foreground/[0.025] pl-10 pr-4 text-[14.5px] outline-none transition-colors placeholder:text-foreground/35 focus:border-primary/50"
            />
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5" aria-label="Filter by difficulty">
            {filterPills.map((d) => (
              <FilterPill key={d} active={difficulty === d} onClick={() => setDifficulty(d)} tone="lime">
                {d}
              </FilterPill>
            ))}
          </div>
        </div>
      </Rise>

      <Rise delay={0.09}>
        <AddDareForm onCreated={handleCreated} onBusyChange={setAdding} />
      </Rise>

      <Rise delay={0.11}>
        {fatal ? (
          <div className="glass rounded-3xl px-6 py-10 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">The bank didn't load.</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{error.message}</p>
            <button
              type="button"
              onClick={refresh}
              className="press mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-[0.97]"
            >
              Try again
            </button>
          </div>
        ) : firstLoad ? (
          <div className="glass rounded-3xl p-4 md:p-5" aria-hidden="true">
            <div className="space-y-4">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-6 w-6 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3 rounded-full" />
                    <Skeleton className="h-2.5 w-1/3 rounded-full" />
                  </div>
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <Skeleton className="h-9 w-9 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        ) : dares.length === 0 ? (
          <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">
              Nothing matches that.
            </p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              {filtersActive ? "Try a different word or difficulty." : "Add the first dare above."}
            </p>
          </div>
        ) : (
          <div className={cn("glass overflow-hidden rounded-3xl transition-opacity", loading && "opacity-70")}>
            <ul className="divide-y divide-foreground/10">
              {dares.map((dare) => (
                <DareRow
                  key={dare.id}
                  dare={dare}
                  confirming={confirmId === dare.id}
                  onAskDelete={(id) => setConfirmId(id)}
                  onCancelDelete={() => setConfirmId((cur) => (cur === dare.id ? null : cur))}
                  onDelete={handleDelete}
                  onToggleActive={handleToggleActive}
                  onSave={handleSave}
                  busy={busyId === dare.id || adding}
                />
              ))}
            </ul>
          </div>
        )}

        {truncated ? (
          <p className="mt-3 text-center font-mono text-[9.5px] uppercase tracking-[0.18em] text-foreground/40">
            Showing the first 100 · narrow with search
          </p>
        ) : null}
      </Rise>
    </div>
  );
}
