"use client";

import QRCode from "qrcode";
import { useMemo } from "react";

/**
 * A QR code drawn as plain SVG rectangles, black on white, with the quiet
 * zone the standard asks for (four modules) so phones lock on quickly.
 * Size it with a width on `className`.
 */
export function Qr({ text, className, label }: { text: string; className?: string; label: string }) {
  const code = useMemo(() => {
    try {
      const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
      const size = qr.modules.size;
      const data = qr.modules.data;
      // One rect per horizontal run of dark modules keeps the SVG small.
      const runs: Array<{ x: number; y: number; w: number }> = [];
      for (let y = 0; y < size; y++) {
        let x = 0;
        while (x < size) {
          if (!data[y * size + x]) {
            x++;
            continue;
          }
          const start = x;
          while (x < size && data[y * size + x]) x++;
          runs.push({ x: start, y, w: x - start });
        }
      }
      return { size, runs };
    } catch {
      return null;
    }
  }, [text]);

  if (!code) return null;
  const quiet = 4;
  const full = code.size + quiet * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${full} ${full}`}
      shapeRendering="crispEdges"
      className={className}
      style={{ background: "#fff" }}
    >
      <rect width={full} height={full} fill="#fff" />
      {code.runs.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x + quiet} y={r.y + quiet} width={r.w} height={1} fill="#000" />
      ))}
    </svg>
  );
}
