"use client";

import { useRef, useState } from "react";
import {
  Bold, Italic, List, ListOrdered, Heading1, Heading2, Heading3, Pilcrow, Link as LinkIcon,
  Image as ImageIcon, Video, Eye, Code, Quote, Undo2, Redo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadFilesSequentially, uploadMediaFile } from "@/lib/supabase/upload-media";

export function RichTextEditor({ value, onChange, label = "Konten artikel" }: { value: string; onChange: (html: string) => void; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(false);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const exec = (cmd: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    emit();
  };
  const emit = () => onChange(ref.current?.innerHTML ?? "");

  const insertBlock = (html: string) => {
    ref.current?.focus();
    document.execCommand("insertHTML", false, html);
    emit();
  };

  const addLink = () => {
    const url = window.prompt("URL tautan:", "https://");
    if (url) exec("createLink", url);
  };
  // Banyak gambar sekaligus: disisipkan satu-satu berurutan; satu gagal
  // dicatat dengan nama berkasnya dan tidak menghentikan sisanya.
  const onImageFiles = async (files: File[]) => {
    if (!files.length) return;
    setNotice(null);
    let anySimulated = false;
    try {
      const { failed } = await uploadFilesSequentially(files, async (file) => {
        setUploading(`Mengunggah gambar dari perangkat… (${file.name})`);
        const { url, simulated } = await uploadMediaFile(file, "news-images");
        anySimulated = anySimulated || simulated;
        insertBlock(`<figure><img src="${url}" alt="" />${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`);
        return url;
      });
      if (failed.length) setNotice(failed.map((x) => `Gagal mengunggah ${x.file.name}: ${x.message}`).join("\n"));
      else if (anySimulated) setNotice("Mode simulasi: gambar hanya pratinjau lokal dan tidak tersimpan permanen.");
    } finally { setUploading(null); }
  };
  const onVideoFile = async (file: File | undefined) => {
    if (!file) return;
    setNotice(null);
    setUploading("Mengunggah video dari perangkat…");
    try {
      const { url, simulated } = await uploadMediaFile(file, "news-videos");
      insertBlock(`<figure class="video"><video controls preload="metadata" src="${url}"></video><p><a href="${url}">Tonton video</a></p>${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`);
      if (simulated) setNotice("Mode simulasi: video hanya pratinjau lokal dan tidak tersimpan permanen.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal mengunggah video.");
    } finally { setUploading(null); }
  };
  const addVideoFromUrl = () => {
    const url = window.prompt("URL video (YouTube/TikTok/file):", "");
    if (url) insertBlock(`<figure class="video"><a href="${url}">Video: ${url}</a>${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`);
  };

  // Metadata perintah saja: akses ref terjadi saat klik, bukan saat render.
  const tools: { icon: typeof Bold; label: string; cmd: string; arg?: string }[] = [
    { icon: Undo2, label: "Undo", cmd: "undo" },
    { icon: Redo2, label: "Redo", cmd: "redo" },
    { icon: Heading1, label: "Heading 1", cmd: "formatBlock", arg: "H1" },
    { icon: Heading2, label: "Heading 2", cmd: "formatBlock", arg: "H2" },
    { icon: Heading3, label: "Heading 3", cmd: "formatBlock", arg: "H3" },
    { icon: Pilcrow, label: "Paragraf", cmd: "formatBlock", arg: "P" },
    { icon: Bold, label: "Bold", cmd: "bold" },
    { icon: Italic, label: "Italic", cmd: "italic" },
    { icon: List, label: "Daftar", cmd: "insertUnorderedList" },
    { icon: ListOrdered, label: "Daftar bernomor", cmd: "insertOrderedList" },
    { icon: Quote, label: "Kutipan", cmd: "formatBlock", arg: "BLOCKQUOTE" },
    { icon: LinkIcon, label: "Tautan", cmd: "createLink" },
  ];

  return (
    <div className="rounded-xl border bg-white">
      <input ref={imageInputRef} type="file" accept="image/*" multiple className="hidden" aria-label="Unggah gambar dari perangkat" onChange={(e) => { void onImageFiles(e.target.files ? Array.from(e.target.files) : []); e.target.value = ""; }} />
      <input ref={videoInputRef} type="file" accept="video/*" className="hidden" aria-label="Unggah video dari perangkat" onChange={(e) => { void onVideoFile(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="flex flex-wrap items-center gap-1 border-b p-2" role="toolbar" aria-label="Alat editor">
        {tools.map((t) => <Button key={t.label} type="button" variant="ghost" size="icon" aria-label={t.label} title={t.label} onClick={() => (t.cmd === "createLink" ? addLink() : exec(t.cmd, t.arg))} className="h-8 w-8"><t.icon className="h-4 w-4" /></Button>)}
        <Button type="button" variant="ghost" size="icon" aria-label="Gambar (dari perangkat)" title="Gambar (dari perangkat)" onClick={() => imageInputRef.current?.click()} className="h-8 w-8"><ImageIcon className="h-4 w-4" /></Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Video (dari perangkat)" title="Video (dari perangkat)" onClick={() => videoInputRef.current?.click()} className="h-8 w-8"><Video className="h-4 w-4" /></Button>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <Button type="button" variant="ghost" size="sm" aria-pressed={preview} onClick={() => setPreview((p) => !p)}><Eye className="h-4 w-4" /> {preview ? "Edit" : "Preview"}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => insertBlock("<p></p>")}><Code className="h-4 w-4" /> HTML</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 text-xs text-muted-foreground">
        <span className="font-medium">Caption media:</span>
        <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Teks caption untuk gambar/video" className="min-w-[160px] flex-1 rounded border px-2 py-1" aria-label="Caption media" />
        <button type="button" className="font-semibold text-royal hover:underline" onClick={addVideoFromUrl}>atau sisipkan video dari URL</button>
      </div>
      {(uploading || notice) && (
        <p role="status" className={`whitespace-pre-line border-b px-3 py-2 text-xs ${notice ? "bg-amber-50 text-amber-900" : "text-muted-foreground"}`}>
          {uploading ?? notice}
        </p>
      )}
      {preview ? (
        <div className="prose prose-slate min-h-[200px] max-w-none p-4" aria-label="Preview artikel" dangerouslySetInnerHTML={{ __html: value }} />
      ) : (
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          contentEditable
          suppressContentEditableWarning
          onInput={emit}
          onBlur={emit}
          dangerouslySetInnerHTML={{ __html: value }}
          className="prose prose-slate min-h-[240px] max-w-none p-4 outline-none focus:ring-0 [&_img]:max-w-full [&_figure]:my-3"
        />
      )}
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">Editor rich text: heading, paragraf, bold/italic, daftar, tautan, gambar, video embed, caption, preview. Konten disanitasi otomatis sebelum tampil di situs.</p>
    </div>
  );
}
