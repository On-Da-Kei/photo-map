"use client";

import { useState } from "react";
import type { PhotoDTO } from "@/lib/photos/repo";
import { PhotoGrid } from "./PhotoGrid";
import { PhotoViewer } from "./PhotoViewer";

export function Album({ photos }: { photos: PhotoDTO[] }) {
  const [open, setOpen] = useState<PhotoDTO | null>(null);
  return (
    <>
      <PhotoGrid photos={photos} onSelect={setOpen} />
      {open && <PhotoViewer photo={open} onClose={() => setOpen(null)} />}
    </>
  );
}
