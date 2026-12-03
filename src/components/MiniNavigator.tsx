import React, { useCallback, useEffect, useRef } from 'react';
import { Maximize2 } from 'lucide-react';
import { computeMinimapViewport, mapMinimapPointToPan } from '../lib/canvasTransform';

interface MiniNavigatorProps {
  visible: boolean;
  zoom: number;
  pan: { x: number; y: number };
  rotation: number;
  paintCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  fxCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  lineArtCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  paperContainerRef: React.RefObject<HTMLDivElement | null>;
  paperTextureOn: boolean;
  /** Increment whenever paint/FX updates so the minimap refreshes promptly */
  snapshotVersion: number;
  onPanTo: (nextPan: { x: number; y: number }) => void;
  onResetView: () => void;
}

const MINI_W = 108;
const MINI_H = 144;

export const MiniNavigator: React.FC<MiniNavigatorProps> = ({
  visible,
  zoom,
  pan,
  rotation,
  paintCanvasRef,
  fxCanvasRef,
  lineArtCanvasRef,
  viewportRef,
  paperContainerRef,
  paperTextureOn,
  snapshotVersion,
  onPanTo,
  onResetView,
}) => {
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  const redrawMinimap = useCallback(() => {
    const mini = miniCanvasRef.current;
    if (!mini) return;
    const ctx = mini.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = paperTextureOn ? '#FCFBF8' : '#FFFFFF';
    ctx.fillRect(0, 0, MINI_W, MINI_H);

    if (paintCanvasRef.current) {
      ctx.drawImage(paintCanvasRef.current, 0, 0, MINI_W, MINI_H);
    }
    if (fxCanvasRef.current) {
      ctx.drawImage(fxCanvasRef.current, 0, 0, MINI_W, MINI_H);
    }
    if (lineArtCanvasRef.current) {
      ctx.drawImage(lineArtCanvasRef.current, 0, 0, MINI_W, MINI_H);
    }
  }, [fxCanvasRef, lineArtCanvasRef, paintCanvasRef, paperTextureOn]);

  useEffect(() => {
    if (!visible) return;
    redrawMinimap();
  }, [visible, snapshotVersion, zoom, redrawMinimap]);

  const navigateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const mini = miniCanvasRef.current;
      const paper = paperContainerRef.current;
      if (!mini || !paper) return;
      const rect = mini.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const v = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      const nextPan = mapMinimapPointToPan({
        u,
        v,
        paperBaseW: paper.offsetWidth,
        paperBaseH: paper.offsetHeight,
        zoom,
        rotationDeg: rotation,
      });
      onPanTo(nextPan);
    },
    [onPanTo, paperContainerRef, rotation, zoom]
  );

  if (!visible) return null;

  const viewportW = viewportRef.current?.clientWidth || 720;
  const viewportH = viewportRef.current?.clientHeight || 720;
  const paperBaseW = paperContainerRef.current?.offsetWidth || 540;
  const paperBaseH = paperContainerRef.current?.offsetHeight || 720;

  const box = computeMinimapViewport({
    viewportW,
    viewportH,
    paperBaseW,
    paperBaseH,
    zoom,
    panX: pan.x,
    panY: pan.y,
    rotationDeg: rotation,
  });

  const rectW = Math.max(12, Math.min(MINI_W * 1.4, box.boxWFrac * MINI_W));
  const rectH = Math.max(12, Math.min(MINI_H * 1.4, box.boxHFrac * MINI_H));
  const leftPx = box.centerU * MINI_W;
  const topPx = box.centerV * MINI_H;

  return (
    <div
      data-studio-overlay="true"
      aria-label="Zoom Navigator"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className="absolute top-3 left-3 z-20 bg-[#FAF9F7]/92 dark:bg-[#1B1A18]/92 backdrop-blur-md border border-[#DFDBD2] dark:border-[#34302C] rounded-2xl shadow-lg dark:shadow-[0_12px_32px_rgba(0,0,0,0.6)] p-2 flex flex-col gap-1.5 select-none"
    >
      <div
        className="relative rounded-lg overflow-hidden border border-[#DCD6CB] dark:border-white/30 bg-[#FCFBF8] cursor-grab active:cursor-grabbing touch-none"
        style={{ width: MINI_W, height: MINI_H }}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          navigateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (!draggingRef.current) return;
          navigateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          draggingRef.current = false;
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          draggingRef.current = false;
        }}
      >
        <canvas
          ref={miniCanvasRef}
          width={MINI_W}
          height={MINI_H}
          className="w-full h-full block pointer-events-none"
        />

        {/* Zoomed & Rotated Viewport Frame */}
        <div
          className="absolute pointer-events-none border-[2px] border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/14 dark:bg-[#74C6A3]/18 shadow-[0_0_0_1px_rgba(255,255,255,0.75)] rounded-[3px]"
          style={{
            width: rectW,
            height: rectH,
            left: leftPx,
            top: topPx,
            transform: `translate(-50%, -50%) rotate(${box.rotDeg}deg)`,
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-1 px-0.5">
        <span className="text-[11px] font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={onResetView}
          title="Fit full page in view"
          className="min-h-[28px] px-2 rounded-lg bg-white dark:bg-[#262421] border border-[#E0DBD1] dark:border-[#3A3631] text-[11px] font-medium text-[#1E4D3B] dark:text-[#74C6A3] hover:bg-[#F3F0EA] dark:hover:bg-[#302D29] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Fit</span>
        </button>
      </div>
    </div>
  );
};
