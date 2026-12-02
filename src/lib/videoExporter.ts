import type { FxStroke } from '../types';
import { ANIMATED_FX_LOOP_SECONDS, renderAnimatedFxLayer } from './animatedFx';

export interface VideoExportParams {
  paintCanvas: HTMLCanvasElement;
  lineArtCanvas: HTMLCanvasElement;
  fxStrokes: FxStroke[];
  paperTextureOn: boolean;
  /** Logical canvas dimensions (e.g. 900x1200) */
  baseWidth: number;
  baseHeight: number;
  /** Output video dimensions (e.g. 1080x1440) */
  outWidth?: number;
  outHeight?: number;
  fps?: number;
  durationSec?: number;
  onProgress?: (pct: number) => void;
}

export interface VideoExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  mimeType: string;
}

export function getSupportedVideoMimeType(): { mimeType: string; extension: 'mp4' | 'webm' } | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return null;
  }
  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    } catch {
      // Continue probing
    }
  }
  return null;
}

/**
 * Renders a seamless 4-second looping video (30fps) compositing warm cotton paper,
 * static paint layer, living Animated Light FX at exact loop timestamps, and crisp ink outlines.
 */
export async function exportAnimatedLoopVideo(
  params: VideoExportParams
): Promise<VideoExportResult> {
  const codec = getSupportedVideoMimeType();
  if (!codec) {
    throw new Error(
      'This browser does not support native video recording. You can still download a crisp HD PNG or JPG photo.'
    );
  }

  const outW = params.outWidth ?? 1080;
  const outH = params.outHeight ?? 1440;
  const fps = params.fps ?? 30;
  const durationSec = params.durationSec ?? ANIMATED_FX_LOOP_SECONDS;
  const totalFrames = Math.max(1, Math.round(fps * durationSec));
  const frameIntervalMs = 1000 / fps;
  const scale = outW / params.baseWidth;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize video compositing canvas.');
  }

  if (typeof canvas.captureStream !== 'function') {
    throw new Error(
      'Canvas video capture is unavailable in this browser. Please export an HD photo instead.'
    );
  }

  const drawFrame = (timeSec: number) => {
    ctx.fillStyle = params.paperTextureOn ? '#FCFBF8' : '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(params.paintCanvas, 0, 0, outW, outH);
    renderAnimatedFxLayer(ctx, params.fxStrokes, timeSec, scale);
    ctx.drawImage(params.lineArtCanvas, 0, 0, outW, outH);
  };

  // Paint initial frame so stream has valid pixels immediately
  drawFrame(0);

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: codec.mimeType,
    videoBitsPerSecond: 6_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(chunks, { type: codec.mimeType }));
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((t) => t.stop());
      reject(new Error('Video encoding interrupted.'));
    };
  });

  recorder.start(250);

  const startMs = performance.now();
  for (let frame = 0; frame < totalFrames; frame++) {
    const tSec = (frame / totalFrames) * durationSec;
    drawFrame(tSec);
    params.onProgress?.(Math.min(99, Math.round(((frame + 1) / totalFrames) * 100)));

    const targetMs = startMs + (frame + 1) * frameIntervalMs;
    const waitMs = Math.max(4, targetMs - performance.now());
    await new Promise<void>((r) => window.setTimeout(r, waitMs));
  }

  recorder.stop();
  const blob = await stopPromise;
  params.onProgress?.(100);

  return {
    blob,
    extension: codec.extension,
    mimeType: codec.mimeType,
  };
}
