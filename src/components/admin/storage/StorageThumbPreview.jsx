"use client";

import { useState } from "react";
import Image from "next/image";
import { FileCorruptedIcon as FileQuestion } from "@solar-icons/react/line-duotone/file-corrupted";
import { VideoFrameIcon as Video } from "@solar-icons/react/line-duotone/video-frame";
import { isVideoUrl } from "@/lib/galleryGroupHelper";
import { getFileIconAsset, isDocumentFile } from "@/lib/fileIconHelper";

export function StorageThumbPreview({
  itemKey = "",
  url = "",
  alt = "",
  sizeClass = "w-12 h-12",
  sizes = "48px",
}) {
  const [failedUrl, setFailedUrl] = useState("");
  const targetName = itemKey || url;

  if (isDocumentFile(targetName)) {
    return (
      <div
        className={`${sizeClass} rounded-md bg-slate-50 border border-slate-200 shrink-0 flex items-center justify-center p-1.5`}
      >
        <Image
          src={getFileIconAsset(targetName)}
          alt={alt || "Dokumen"}
          width={28}
          height={28}
          className="w-7 h-7 object-contain select-none"
        />
      </div>
    );
  }

  if (isVideoUrl(targetName)) {
    return (
      <div
        className={`${sizeClass} rounded-md bg-slate-900 border border-slate-200 shrink-0 flex items-center justify-center text-white`}
      >
        <Video className="w-5 h-5" />
      </div>
    );
  }

  const isBroken = !url || failedUrl === url;

  return (
    <div
      className={`${sizeClass} rounded-md bg-slate-100 overflow-hidden relative border border-slate-200 shrink-0 flex items-center justify-center`}
    >
      {!isBroken ? (
        <Image
          src={url}
          alt={alt}
          fill
          className="object-cover"
          sizes={sizes}
          unoptimized
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <FileQuestion className="w-4 h-4 text-slate-400" />
      )}
    </div>
  );
}

