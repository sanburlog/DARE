import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, X } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Image } from "@/components/ui/image";
import { CategoryPill, DifficultyBadge } from "./Badges";
import { dayKey, photoBonus } from "@/lib/game";
import { api, newIdempotencyKey, uploadPhoto } from "@/lib/api";
import { cn } from "@/lib/utils";

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", onChange);
      else mq.removeListener(onChange);
    };
  }, []);
  return isDesktop;
}

export function CompletionSheet({ assignment, open, onClose, onSubmit }) {
  const isDesktop = useIsDesktop();
  const [photoUrl, setPhotoUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [idemKey, setIdemKey] = useState("");
  const fileRef = useRef(null);
  const assignmentId = assignment ? assignment.id : null;

  // Everything resets when the sheet closes.
  useEffect(() => {
    if (!open) {
      setPhotoUrl(null);
      setUploading(false);
      setUploadError("");
      setCaption("");
      setError("");
      setSaving(false);
      setIdemKey("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }, [open]);

  // A fresh key whenever the sheet opens for a given dare.
  useEffect(() => {
    if (open && assignmentId) setIdemKey(newIdempotencyKey());
  }, [open, assignmentId]);

  if (!assignment) return null;

  const points = assignment.points;
  const bonus = photoBonus(points);
  const fromToday = assignment.assignedDate === dayKey(0);
  const canLog = fromToday && assignment.status === "active";
  const total = points + (photoUrl ? bonus : 0);

  async function handleFile(e) {
    const file = e.target.files && e.target.files[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    setUploadError("");
    if (!file.type || !file.type.startsWith("image/")) {
      setUploadError("That photo didn't upload. Try again.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("That photo is over 5 MB. Pick a smaller one and try again.");
      return;
    }
    setUploading(true);
    try {
      const res = await uploadPhoto(file);
      setPhotoUrl(res.url);
    } catch (err) {
      setUploadError("That photo didn't upload. Try again.");
      if (err && err.status === 413) setUploadError("That photo is over 5 MB. Pick a smaller one and try again.");
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    if (saving || uploading || !canLog) return;
    setError("");
    setSaving(true);
    try {
      const key = idemKey || newIdempotencyKey();
      if (!idemKey) setIdemKey(key);
      const res = await api("/complete", {
        method: "POST",
        body: {
          assignment_id: assignment.id,
          photo_url: photoUrl || undefined,
          caption: caption.trim() || undefined,
          idempotency_key: key,
        },
      });
      onSubmit && onSubmit(res);
    } catch (err) {
      const message = err && err.message ? err.message : "That didn't save. Try again.";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  const body = (
    <div className="px-5 pb-6 pt-3 md:px-0 md:pb-0 md:pt-0">
      <div className="flex flex-wrap items-center gap-2 pr-8">
        <DifficultyBadge difficulty={assignment.difficulty} />
        <CategoryPill category={assignment.category} />
      </div>
      <h2 className="mt-3.5 text-[1.3rem] font-semibold leading-[1.15] tracking-[-0.025em]">
        {assignment.dareTitle}
      </h2>

      {!canLog ? (
        <p className="mt-5 rounded-2xl border border-foreground/10 px-4 py-3.5 text-[13px] leading-relaxed text-muted-foreground">
          {assignment.status === "active"
            ? "This dare ended at midnight. It can't be logged."
            : "This dare isn't active anymore. It can't be logged."}
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Post proof and the feed sees it — and you bank a bigger reward.
          </p>

          <div>
            {photoUrl ? (
              <div className="relative h-44 overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.04]">
                <Image
                  src={photoUrl}
                  alt="Your proof for this dare"
                  fill
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl(null)}
                  aria-label="Remove photo"
                  className="press absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-black/65 text-white backdrop-blur active:scale-95"
                >
                  <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current && fileRef.current.click()}
                disabled={uploading}
                className="press flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-foreground/20 bg-foreground/[0.02] px-4 py-6 text-center hover:border-primary/50 disabled:opacity-70 active:scale-[0.99]"
              >
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <Camera className="h-5 w-5 text-foreground/50" strokeWidth={1.8} aria-hidden="true" />
                )}
                <span className="text-[13.5px] font-medium">
                  {uploading ? "Uploading…" : `Add a photo for +${bonus} xp`}
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-foreground/40">
                  Optional
                </span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              className="hidden"
              onChange={handleFile}
              tabIndex={-1}
              aria-hidden="true"
            />
            {uploadError ? (
              <p className="mt-2 text-[12.5px] text-destructive" role="alert">
                {uploadError}
              </p>
            ) : null}
            {photoUrl ? (
              <button
                type="button"
                onClick={() => fileRef.current && fileRef.current.click()}
                disabled={uploading}
                className="press mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-foreground/55 underline-offset-4 hover:text-foreground hover:underline active:scale-[0.98]"
              >
                {uploading ? "Uploading…" : "Swap photo"}
              </button>
            ) : null}
          </div>

          <textarea
            rows={3}
            maxLength={240}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="What happened?"
            aria-label="What happened?"
            className="w-full resize-none rounded-2xl border border-foreground/10 bg-foreground/[0.025] px-4 py-3 text-[14px] leading-relaxed outline-none transition-colors placeholder:text-foreground/35 focus:border-primary/50"
          />

          {error ? (
            <p className="text-[12.5px] text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            onClick={submit}
            disabled={saving || uploading}
            className="press flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground disabled:opacity-60 active:scale-[0.97]"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving…
              </>
            ) : (
              `Log it · +${total} xp`
            )}
          </button>
        </div>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
        <DialogContent
          className="max-w-md p-6"
          closeButton
          onOpenAutoFocus={(e) => {
            /* keep focus on the panel, not the first control */
          }}
        >
          <DialogTitle className="sr-only">Log your dare</DialogTitle>
          {body}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent className="md:hidden" aria-describedby={undefined}>
        <DrawerTitle className="sr-only">Log your dare</DrawerTitle>
        <div
          className="overflow-y-auto"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom), 8px)" }}
        >
          {body}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export default CompletionSheet;
