"use client";

import Image from "next/image";
import { startTransition, useActionState, useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { FormMessage } from "@/components/SubmitButton";
import type { FormState } from "@/lib/validation";

// ─── Generic field helpers ─────────────────────────────────────────────

export function Field({
  label,
  name,
  error,
  hint,
  textarea,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; error?: string; hint?: string; textarea?: boolean; rows?: number }) {
  return (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      {textarea ? (
        <textarea id={name} name={name} className="input" aria-invalid={!!error} rows={(rest as { rows?: number }).rows ?? 5}
          defaultValue={rest.defaultValue as string} maxLength={rest.maxLength} dir={rest.dir} />
      ) : (
        <input id={name} name={name} className="input" aria-invalid={!!error} {...rest} />
      )}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Checkbox({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-brand" />
      {label}
    </label>
  );
}

/** Submit button for destructive actions that asks for confirmation first. */
export function ConfirmButton({ children, className = "btn-danger" }: { children: React.ReactNode; className?: string }) {
  const { t } = useI18n();
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(t.admin.confirmDelete)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/** Wraps a form bound to a server action with useActionState and shows its error/success message. */
export function ActionForm({
  action,
  children,
  className = "space-y-5",
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: (state: FormState) => React.ReactNode;
  className?: string;
  submitLabel?: string;
}) {
  const { t, locale } = useI18n();
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
      // Submit via transition so fields are not reset when validation fails
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className={className}
    >
      <input type="hidden" name="locale" value={locale} />
      {children(state)}
      <FormMessage error={state.error} message={state.message} />
      <button type="submit" disabled={pending} className="btn-primary">{pending ? t.common.saving : (submitLabel ?? t.common.save)}</button>
    </form>
  );
}

// ─── Image uploader ───────────────────────────────────────────────────

export function ImageUploader({ name, initial, max = 12 }: { name: string; initial: string[]; max?: number }) {
  const { t } = useI18n();
  const [images, setImages] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const uploaded: string[] = [];
    for (const file of Array.from(files).slice(0, max - images.length)) {
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Upload failed");
        uploaded.push(json.url);
      } catch (e) {
        setError(`${file.name}: ${(e as Error).message}`);
      }
    }
    setImages((prev) => (max === 1 ? uploaded.slice(-1).concat(prev).slice(0, 1) : [...prev, ...uploaded]));
    setBusy(false);
  }

  return (
    <div>
      <input type="hidden" name={name} value={JSON.stringify(images)} />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {images.map((src, i) => (
          <div key={src} className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-sand">
            <Image src={src} alt="" fill sizes="150px" className="object-cover" />
            {i === 0 && max > 1 && <span className="absolute start-1 top-1 rounded bg-ink px-1.5 text-[10px] text-white">★</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-black/60 p-1 text-[11px] text-white">
              {i > 0 ? (
                <button type="button" onClick={() => setImages((p) => [src, ...p.filter((x) => x !== src)])}>{t.admin.makeMain}</button>
              ) : <span />}
              <button type="button" onClick={() => setImages((p) => p.filter((x) => x !== src))} aria-label={t.common.remove}>✕</button>
            </div>
          </div>
        ))}
        {images.length < max && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-line text-center text-xs text-muted hover:bg-white">
            <span className="text-2xl">+</span>
            {busy ? t.admin.uploading : t.admin.upload}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} className="sr-only" disabled={busy}
              onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{t.admin.uploadHelp}</p>
      {error && <p role="alert" className="mt-1 text-xs text-sale">{error}</p>}
    </div>
  );
}
