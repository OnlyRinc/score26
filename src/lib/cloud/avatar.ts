"use client";
// Profilbild: Foto laden, im Kreis ausrichten (verschieben/zoomen) und als kleines Quadrat speichern.

export function loadImage(file: File): Promise<{ img: HTMLImageElement; url: string }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Bild konnte nicht gelesen werden")); };
    img.src = url;
  });
}

/** Ausschnitt in der Vorschau: view = Kantenlänge der Vorschau, zoom ≥ 1, dx/dy = Verschiebung in Pixeln der Vorschau */
export interface Crop { view: number; zoom: number; dx: number; dy: number }

/** Größe des Bildes in der Vorschau (kürzere Seite füllt den Kreis bei zoom 1) */
export function displaySize(iw: number, ih: number, view: number, zoom: number) {
  const s = (view * zoom) / Math.min(iw, ih);
  return { w: iw * s, h: ih * s };
}

/** Verschiebung so begrenzen, dass der Kreis immer ganz mit Bild gefüllt ist */
export function clampOffset(iw: number, ih: number, c: Crop): Crop {
  const { w, h } = displaySize(iw, ih, c.view, c.zoom);
  const mx = (w - c.view) / 2, my = (h - c.view) / 2;
  return { ...c, dx: Math.max(-mx, Math.min(mx, c.dx)), dy: Math.max(-my, Math.min(my, c.dy)) };
}

export function renderAvatar(img: HTMLImageElement, c: Crop, size = 256): string {
  const { w, h } = displaySize(img.naturalWidth, img.naturalHeight, c.view, c.zoom);
  const k = size / c.view;
  const left = c.view / 2 - w / 2 + c.dx, top = c.view / 2 - h / 2 + c.dy;
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Bild konnte nicht bearbeitet werden");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, left * k, top * k, w * k, h * k);
  return canvas.toDataURL("image/jpeg", 0.82);
}
