import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { ImagePlus, RefreshCw, Trash2, Loader2, AlertCircle } from "lucide-react";
import { getImageUrl } from "@/chef/lib/image-helper";

export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_BYTES = 5 * 1024 * 1024;

type Props = {
  value: string;
  placeholder: string;
  onChange: (objectPathOrPlaceholder: string) => void;
  onPendingChange: (pending: boolean) => void;
};

async function readError(res: Response, fallback: string) {
  try {
    const body = await res.json();
    if (body?.error) return String(body.error);
  } catch { /* ignore */ }
  return fallback;
}

export function DishPhotoUploader({ value, placeholder, onChange, onPendingChange }: Props) {
  const { getToken } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedFile, setFailedFile] = useState<File | null>(null);
  const pendingRef = useRef(onPendingChange);
  pendingRef.current = onPendingChange;

  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; pendingRef.current(false); }; }, []);
  const setBusy = (v: boolean) => { setPending(v); pendingRef.current(v); };
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const authed = async (url: string, body: unknown) => {
    const token = await getToken();
    return fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  };

  const upload = async (file: File) => {
    setError(null);
    setFailedFile(null);
    setBusy(true);
    try {
      const r1 = await authed("/api/storage/uploads/request-url", { name: file.name, size: file.size, contentType: file.type });
      if (!r1.ok) throw new Error(await readError(r1, "Couldn't start the upload."));
      const { uploadURL, objectPath } = await r1.json();
      const put = await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("The photo didn't reach storage.");
      const r2 = await authed("/api/storage/uploads/complete", { objectPath });
      if (!r2.ok) throw new Error(await readError(r2, "Couldn't finish the upload."));
      const done = await r2.json();
      if (!done?.objectPath) throw new Error("Upload finished without a photo path.");
      if (mounted.current) onChange(done.objectPath);
    } catch (e) {
      if (!mounted.current) return;
      setError(e instanceof Error ? e.message : "Upload failed.");
      setFailedFile(file);
      setPreview(null);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const pick = (file?: File) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Use a JPG, PNG or WEBP photo.");
      setFailedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That photo is over 5 MB. Try a smaller one.");
      setFailedFile(null);
      return;
    }
    setPreview(URL.createObjectURL(file));
    void upload(file);
  };

  const remove = () => {
    setPreview(null);
    setError(null);
    setFailedFile(null);
    onChange(placeholder);
  };

  const isPlaceholder = !value || value === placeholder;
  const shown = preview ?? getImageUrl(value || placeholder);

  return (
    <div>
      <label className="text-sm font-semibold mb-1.5 block">Dish photo</label>
      <div className="flex gap-4 items-start">
        <div className="relative w-28 h-24 sm:w-36 sm:h-28 shrink-0 rounded-xl overflow-hidden bg-secondary border border-border">
          <img src={shown} alt="Dish photo preview" className={`w-full h-full object-cover ${pending ? "opacity-50" : ""}`} data-testid="img-dish-photo-preview" />
          {pending && <div className="absolute inset-0 grid place-items-center"><Loader2 className="w-6 h-6 animate-spin text-cnd-olive" /></div>}
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => inputRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border text-sm font-semibold hover:bg-secondary/60 disabled:opacity-50" data-testid="button-pick-photo">
              <ImagePlus className="w-4 h-4" /> {isPlaceholder && !preview ? "Upload photo" : "Replace"}
            </button>
            {(!isPlaceholder || preview) && (
              <button type="button" disabled={pending} onClick={remove} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold text-muted-foreground hover:text-destructive disabled:opacity-50" data-testid="button-remove-photo">
                <Trash2 className="w-4 h-4" /> Remove
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">JPG, PNG or WEBP, up to 5 MB. Uploaded photos are public via a random, hard-to-guess link — avoid anything private.</p>
          {pending && <p className="text-xs text-cnd-olive font-semibold" role="status">Uploading… saving is paused until it finishes.</p>}
          {error && (
            <div className="text-xs text-destructive flex items-start gap-1.5" role="alert" data-testid="text-photo-error">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>
                {error}{" "}
                {failedFile && <button type="button" onClick={() => upload(failedFile)} className="underline font-semibold inline-flex items-center gap-1" data-testid="button-retry-photo"><RefreshCw className="w-3 h-3" />Retry</button>}
                {failedFile && <> or <button type="button" onClick={remove} className="underline font-semibold">use placeholder</button></>}
              </span>
            </div>
          )}
        </div>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} data-testid="input-dish-photo" />
    </div>
  );
}
