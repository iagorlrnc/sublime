"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Link2, Loader2, Star, Trash2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface BaseProps {
  folder?: string;
}

interface SingleProps extends BaseProps {
  multiple?: false;
  value: string;
  onChange: (url: string) => void;
}

interface MultiProps extends BaseProps {
  multiple: true;
  value: string[];
  onChange: (urls: string[]) => void;
}

export function ImageUpload(props: SingleProps | MultiProps) {
  const { folder = "uploads" } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [showUrl, setShowUrl] = useState(false);

  const items = props.multiple ? props.value : props.value ? [props.value] : [];

  const updateList = (next: string[]) => {
    if (props.multiple) props.onChange(next);
    else props.onChange(next[0] ?? "");
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setUploading(true);
    setError(null);
    const supabase = createClient();
    const uploaded: string[] = [];

    try {
      // Cada empresa só grava na própria pasta (<company_id>/...) — regra do Storage no banco
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data: me } = user
        ? await supabase.from("profiles").select("company_id").eq("id", user.id).maybeSingle()
        : { data: null };
      const companyFolder = me?.company_id as string | undefined;
      if (!companyFolder) {
        setError("Sua conta não está vinculada a uma empresa.");
        return;
      }
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) {
          setError("Envie apenas arquivos de imagem (JPG, PNG, WebP).");
          continue;
        }
        if (file.size > 8 * 1024 * 1024) {
          setError("Cada imagem deve ter no máximo 8 MB.");
          continue;
        }
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : "jpg";
        const path = `${companyFolder}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
        const { error: uploadError } = await supabase.storage.from("media").upload(path, file, {
          cacheControl: "3600",
          upsert: false,
        });
        if (uploadError) {
          setError(`Erro no upload: ${uploadError.message}`);
          continue;
        }
        const { data } = supabase.storage.from("media").getPublicUrl(path);
        uploaded.push(data.publicUrl);
        if (!props.multiple) break;
      }

      if (uploaded.length) {
        updateList(props.multiple ? [...items, ...uploaded] : [uploaded[0]]);
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const addByUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    if (!clean.startsWith("http://") && !clean.startsWith("https://") && !clean.startsWith("/")) {
      setError("Informe uma URL válida (https://... ou /images/...).");
      return;
    }
    setError(null);
    updateList(props.multiple ? [...items, clean] : [clean]);
    setUrlInput("");
    setShowUrl(false);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    updateList(copy);
  };

  const makeCover = (idx: number) => {
    if (idx === 0) return;
    const copy = [...items];
    const [item] = copy.splice(idx, 1);
    updateList([item, ...copy]);
  };

  const remove = (idx: number) => {
    updateList(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple={Boolean(props.multiple)}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="btn btn-secondary btn-sm"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? "Enviando..." : props.multiple ? "Enviar imagens" : "Enviar imagem"}
        </button>
        <button
          type="button"
          onClick={() => setShowUrl((v) => !v)}
          className="btn btn-ghost btn-sm"
        >
          <Link2 className="h-4 w-4" /> Inserir por URL
        </button>
      </div>

      {showUrl && (
        <div className="flex gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addByUrl();
              }
            }}
            placeholder="https://... ou /images/produto.jpg"
            className="input flex-1"
          />
          <button type="button" onClick={addByUrl} className="btn btn-primary btn-sm">
            Adicionar
          </button>
        </div>
      )}

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}

      {items.length > 0 ? (
        <div className={cn("grid gap-3", props.multiple ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4" : "max-w-xs")}>
          {items.map((src, i) => (
            <div key={`${src}-${i}`} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Imagem ${i + 1}`} className="aspect-square w-full object-cover" />
              {props.multiple && i === 0 && (
                <span className="absolute top-2 left-2 rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                  Capa
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-ink-950/75 p-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                {props.multiple && i > 0 && (
                  <>
                    <button type="button" onClick={() => makeCover(i)} title="Definir como capa" className="rounded p-1 text-amber-300 hover:bg-white/15">
                      <Star className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => move(i, -1)} title="Mover para esquerda" className="rounded p-1 text-white hover:bg-white/15">
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                {props.multiple && i < items.length - 1 && (
                  <button type="button" onClick={() => move(i, 1)} title="Mover para direita" className="rounded p-1 text-white hover:bg-white/15">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button type="button" onClick={() => remove(i)} title="Remover" className="rounded p-1 text-red-300 hover:bg-red-500/30">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/30"
        >
          <ImagePlus className="h-8 w-8 text-slate-400" />
          <span className="mt-2 text-sm font-semibold text-slate-700">Clique para enviar {props.multiple ? "imagens" : "uma imagem"}</span>
          <span className="mt-0.5 text-xs text-slate-500">JPG, PNG ou WebP até 8 MB</span>
        </button>
      )}
    </div>
  );
}
