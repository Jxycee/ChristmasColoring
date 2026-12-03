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


function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}


/**
 * Smoothly composites an array of captured step data URLs into a shareable timelapse video
 * with subtle step transitions and a brief hold on the final completed artwork.
 */
export async function exportTimelapseVideo(options: {
  frames: string[];
  width?: number;
  height?: number;
  fps?: number;
  frameDurationMs?: number;
  onProgress?: (pct: number) => void;
}): Promise<{ blob: Blob; mimeType: string; extension: 'mp4' | 'webm' }> {
  const validSources = (options.frames || []).filter(
    (src): src is string => typeof src === 'string' && src.trim().length > 0
  );
  if (validSources.length === 0) {
    throw new Error('No timelapse frames were provided to export.');
  }


  const codec = getSupportedVideoMimeType();
  if (!codec) {
    throw new Error(
      'This browser does not support native video recording. You can still download a crisp HD PNG or JPG photo.'
    );
  }


  const outW = options.width ?? 1080;
  const outH = options.height ?? 1440;
  const fps = Math.max(1, Math.round(options.fps ?? 30));
  const frameDurationMs = Math.max(40, options.frameDurationMs ?? 180);
  const frameIntervalMs = 1000 / fps;


  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize timelapse compositing canvas.');
  }


  if (typeof canvas.captureStream !== 'function') {
    throw new Error(
      'Canvas video capture is unavailable in this browser. Please export an HD photo instead.'
    );
  }


  // Preload all step frames cleanly before starting the MediaRecorder clock
  const loaded = (await Promise.all(validSources.map(loadImageElement))).filter(
    (img): img is HTMLImageElement => img !== null
  );
  if (loaded.length === 0) {
    throw new Error('Could not decode any timelapse frames for video export.');
  }


  const drawFitted = (img: HTMLImageElement, alpha = 1) => {
    const srcW = Math.max(1, img.naturalWidth || img.width);
    const srcH = Math.max(1, img.naturalHeight || img.height);
    const scale = Math.min(outW / srcW, outH / srcH);
    const dw = srcW * scale;
    const dh = srcH * scale;
    const dx = (outW - dw) / 2;
    const dy = (outH - dh) / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  };


  const paintBase = (img: HTMLImageElement) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    drawFitted(img, 1);
  };


  // Paint initial frame so captureStream has valid pixels immediately
  paintBase(loaded[0]);


  const ticksPerStep = Math.max(1, Math.round((frameDurationMs / 1000) * fps));
  const finalHoldMs = Math.max(1200, frameDurationMs * 4);
  const finalHoldTicks = Math.max(ticksPerStep, Math.round((finalHoldMs / 1000) * fps));
  const totalTicks = (loaded.length - 1) * ticksPerStep + finalHoldTicks;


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
      reject(new Error('Timelapse video encoding interrupted.'));
    };
  });


  recorder.start(250);


  const startMs = performance.now();
  let tickIndex = 0;


  // Render progression steps with gentle crossfade on the final tick(s) of each step
  for (let step = 0; step < loaded.length - 1; step++) {
    const currentImg = loaded[step];
    const nextImg = loaded[step + 1];
    const blendTicks = ticksPerStep >= 4 ? Math.min(2, Math.floor(ticksPerStep / 3)) : 0;


    for (let t = 0; t < ticksPerStep; t++) {
      paintBase(currentImg);
      if (blendTicks > 0 && t >= ticksPerStep - blendTicks) {
        const blendPos = (t - (ticksPerStep - blendTicks) + 1) / (blendTicks + 1);
        drawFitted(nextImg, blendPos);
      }


      tickIndex++;
      options.onProgress?.(Math.min(99, Math.round((tickIndex / totalTicks) * 100)));


      const targetMs = startMs + tickIndex * frameIntervalMs;
      const waitMs = Math.max(4, targetMs - performance.now());
      await new Promise<void>((r) => window.setTimeout(r, waitMs));
    }
  }


  // Hold cleanly on the finished artwork
  const finalImg = loaded[loaded.length - 1];
  for (let t = 0; t < finalHoldTicks; t++) {
    paintBase(finalImg);
    tickIndex++;
    options.onProgress?.(Math.min(99, Math.round((tickIndex / totalTicks) * 100)));


    const targetMs = startMs + tickIndex * frameIntervalMs;
    const waitMs = Math.max(4, targetMs - performance.now());
    await new Promise<void>((r) => window.setTimeout(r, waitMs));
  }


  recorder.stop();
  const blob = await stopPromise;
  options.onProgress?.(100);


  return {
    blob,
    mimeType: codec.mimeType,
    extension: codec.extension,
  };
}