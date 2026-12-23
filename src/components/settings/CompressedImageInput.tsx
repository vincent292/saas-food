"use client";

import { ImagePlus, UploadCloud } from "lucide-react";
import { type DragEvent, type RefObject, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;
const MAX_IMAGE_SIDE = 2400;

export function CompressedImageInput({
  name,
  label,
  help,
  previewClassName,
  acceptPdf,
  required,
  className,
  inputRef,
  multiple,
  onPreviewUrlChange,
}: {
  name: string;
  label: string;
  help?: string;
  previewClassName?: string;
  acceptPdf?: boolean;
  required?: boolean;
  className?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  multiple?: boolean;
  onPreviewUrlChange?: (url: string) => void;
}) {
  const fallbackInputRef = useRef<HTMLInputElement>(null);
  const resolvedInputRef = inputRef ?? fallbackInputRef;
  const dragDepthRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function handleChange(files: FileList | File[] | null | undefined) {
    const selectedFiles = Array.from(files ?? []);
    setErrorMessage("");
    if (!selectedFiles.length) {
      setSelectedLabel("");
      setPreviewUrl("");
      onPreviewUrlChange?.("");
      return;
    }

    try {
      const dataTransfer = new DataTransfer();
      let firstPreviewFile: File | null = null;
      const acceptedNames: string[] = [];

      for (const file of selectedFiles) {
        if (file.type.startsWith("image/")) {
          const converted = await toHighQualityWebp(file);
          dataTransfer.items.add(converted);
          acceptedNames.push(file.name);
          firstPreviewFile ??= converted;
          continue;
        }

        if (acceptPdf && file.type === "application/pdf") {
          dataTransfer.items.add(file);
          acceptedNames.push(file.name);
          continue;
        }
      }

      if (!dataTransfer.files.length) {
        setSelectedLabel("");
        setPreviewUrl("");
        onPreviewUrlChange?.("");
        return;
      }

      if (resolvedInputRef.current) {
        resolvedInputRef.current.files = dataTransfer.files;
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      const nextPreviewUrl = firstPreviewFile ? URL.createObjectURL(firstPreviewFile) : "";
      setPreviewUrl(nextPreviewUrl);
      onPreviewUrlChange?.(nextPreviewUrl);
      setSelectedLabel(
        acceptedNames.length > 1
          ? `${acceptedNames.length} archivos seleccionados`
          : (acceptedNames[0] ?? ""),
      );
    } catch {
      setErrorMessage("No se pudo procesar la imagen. Intenta con otro archivo.");
    }
  }

  function handleDragEnter(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    void handleChange(event.dataTransfer?.files);
  }

  const hidePreview = previewClassName?.split(/\s+/).includes("hidden");
  const isSquarePreview = previewClassName?.split(/\s+/).includes("aspect-square");

  return (
    <label
      className={cn("block min-w-0 space-y-1.5 text-sm font-semibold text-[var(--color-body)]", className)}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <span className="block text-xs font-black uppercase tracking-[0.1em] text-[var(--muted)]">{label}</span>

      <div
        className={cn(
          "group relative flex cursor-pointer items-center gap-3.5 rounded-2xl border-2 border-dashed p-3 transition-all",
          isDragging
            ? "border-[var(--primary)] bg-[var(--primary-light)] ring-4 ring-[var(--accent-ring)]"
            : "border-[var(--border-strong)] bg-[var(--color-surface)] hover:border-[var(--primary)] hover:bg-white",
        )}
      >
        <input
          accept={acceptPdf ? "image/*,.pdf" : "image/*"}
          className="sr-only"
          multiple={multiple}
          name={name}
          onChange={(event) => void handleChange(event.currentTarget.files)}
          ref={resolvedInputRef}
          required={required}
          type="file"
        />

        {!hidePreview ? (
          <div
            className={cn(
              "grid shrink-0 place-items-center overflow-hidden rounded-xl border border-[var(--border)] bg-white text-[var(--muted)]",
              isSquarePreview ? "h-16 w-16" : "h-16 w-20",
            )}
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt={label} className="h-full w-full object-cover" src={previewUrl} />
            ) : (
              <ImagePlus className="h-5 w-5 transition-transform group-hover:scale-105" />
            )}
          </div>
        ) : null}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start gap-2 text-sm font-bold leading-snug text-[var(--color-heading)]">
            <UploadCloud className={cn("mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]", isDragging && "animate-bounce")} />
            <span className="break-words">
              {isDragging
                ? "Suelta aquí para cargar"
                : selectedLabel || (acceptPdf ? "Arrastra imagen o PDF, o haz clic" : "Arrastra tu imagen o haz clic")}
            </span>
          </div>
          {help ? (
            <p className="text-xs font-medium leading-4 text-[var(--muted)]">{help}</p>
          ) : (
            <p className="text-xs font-medium leading-4 text-[var(--muted)]">
              {acceptPdf ? "Imagen o PDF" : "JPG, PNG o imagen desde tu dispositivo"}
            </p>
          )}
          {errorMessage ? <span className="block text-xs font-bold text-[var(--color-danger)]">{errorMessage}</span> : null}
        </div>
      </div>
    </label>
  );
}

async function toHighQualityWebp(file: File): Promise<File> {
  if (file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }
  if (file.type === "image/webp" && file.size <= MAX_IMAGE_BYTES) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      return file;
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);

    let quality = 0.94;
    let blob = await canvasToWebpBlob(canvas, quality);

    while (blob.size > MAX_IMAGE_BYTES && quality > 0.8) {
      quality -= 0.04;
      blob = await canvasToWebpBlob(canvas, quality);
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "imagen";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("webp-encode-failed"));
        }
      },
      "image/webp",
      quality,
    );
  });
}
