export const HERO_PLATE_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061107_c3030a30-c49e-4b74-be3f-c8a0750c193b.png&w=1344&q=85';

export const S2_PLATE_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061140_af2262a5-c52c-472a-be3c-ccfbdf621c3a.png&w=1344&q=85';

export const MOUNDS_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_071757_11ac0e5d-35f5-4e49-bdab-2cee6a7a2ae3.png&w=1344&q=85';

export const SHEET_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061140_b66e0e91-d128-4f2f-9076-3a6fee12924e.png&w=1024&q=85';

export const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261123_061238_19527355-b1cd-46dc-b72e-6eb7e0efd788.mp4';

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export async function cleanMoundsAndApply(
  moundL: HTMLImageElement | null,
  moundR: HTMLImageElement | null
): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = MOUNDS_URL;
    await img.decode();

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return null;

    // ponytail: half-res green cleanup costs ~4x less on phones. Ceiling: soft
    // edges; raise the 800px cap if detail matters.
    const scale = Math.min(1, 800 / w);
    const tw = Math.round(w * scale);
    const th = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, tw, th);
    const imgData = ctx.getImageData(0, 0, tw, th);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a > 0) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const m = Math.max(r, b);
        const d = (g - m) / 255;
        if (d > 0) {
          data[i + 3] = Math.round(a * (1 - smoothstep(0.10, 0.38, d)));
          data[i + 1] = Math.min(g, Math.round(m * 0.96));
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) return null;

    const blobUrl = URL.createObjectURL(blob);
    const decodes: Promise<void>[] = [];
    if (moundL) {
      moundL.src = blobUrl;
      decodes.push(moundL.decode().catch(() => undefined));
    }
    if (moundR) {
      moundR.src = blobUrl;
      decodes.push(moundR.decode().catch(() => undefined));
    }
    await Promise.all(decodes);
    return blobUrl;
  } catch {
    return null;
  }
}

interface Mp4Box {
  type: string;
  start: number;
  payloadStart: number;
  end: number;
}

function readTag(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

function readBoxes(view: DataView, start: number, end: number): Mp4Box[] {
  const boxes: Mp4Box[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    let size = view.getUint32(offset);
    const type = readTag(view, offset + 4);
    let headerSize = 8;
    if (size === 1) {
      if (offset + 16 > end) break;
      size = Number(view.getBigUint64(offset + 8));
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < headerSize || offset + size > end) break;
    boxes.push({
      type,
      start: offset,
      payloadStart: offset + headerSize,
      end: offset + size,
    });
    offset += size;
  }
  return boxes;
}

function findBox(view: DataView, start: number, end: number, type: string): Mp4Box | null {
  for (const box of readBoxes(view, start, end)) {
    if (box.type === type) return box;
  }
  return null;
}

interface ParsedSample {
  offset: number;
  size: number;
  timestamp: number;
  duration: number;
  isKey: boolean;
}

interface ParsedMp4Track {
  codec: string;
  description: Uint8Array;
  samples: ParsedSample[];
}

function parseMp4VideoTrack(buffer: ArrayBuffer): ParsedMp4Track | null {
  const view = new DataView(buffer);
  const moov = findBox(view, 0, buffer.byteLength, 'moov');
  if (!moov) return null;

  const traks = readBoxes(view, moov.payloadStart, moov.end).filter((b) => b.type === 'trak');
  for (const trak of traks) {
    const mdia = findBox(view, trak.payloadStart, trak.end, 'mdia');
    if (!mdia) continue;

    const hdlr = findBox(view, mdia.payloadStart, mdia.end, 'hdlr');
    if (hdlr && hdlr.payloadStart + 12 <= hdlr.end) {
      const handlerType = readTag(view, hdlr.payloadStart + 8);
      if (handlerType !== 'vide') continue;
    }

    const mdhd = findBox(view, mdia.payloadStart, mdia.end, 'mdhd');
    let timescale = 24000;
    if (mdhd) {
      const version = view.getUint8(mdhd.payloadStart);
      if (version === 1 && mdhd.payloadStart + 24 <= mdhd.end) {
        timescale = view.getUint32(mdhd.payloadStart + 20);
      } else if (mdhd.payloadStart + 16 <= mdhd.end) {
        timescale = view.getUint32(mdhd.payloadStart + 12);
      }
    }

    const minf = findBox(view, mdia.payloadStart, mdia.end, 'minf');
    if (!minf) continue;
    const stbl = findBox(view, minf.payloadStart, minf.end, 'stbl');
    if (!stbl) continue;

    const stsd = findBox(view, stbl.payloadStart, stbl.end, 'stsd');
    const stsz = findBox(view, stbl.payloadStart, stbl.end, 'stsz');
    const stsc = findBox(view, stbl.payloadStart, stbl.end, 'stsc');
    const stco = findBox(view, stbl.payloadStart, stbl.end, 'stco');
    const co64 = findBox(view, stbl.payloadStart, stbl.end, 'co64');
    const stts = findBox(view, stbl.payloadStart, stbl.end, 'stts');
    const ctts = findBox(view, stbl.payloadStart, stbl.end, 'ctts');
    const stss = findBox(view, stbl.payloadStart, stbl.end, 'stss');

    if (!stsd || !stsz || !stsc || (!stco && !co64) || !stts) continue;

    // Parse stsd -> VisualSampleEntry -> avcC
    let description: Uint8Array | null = null;
    let codec = '';
    const entryCount = view.getUint32(stsd.payloadStart + 4);
    let entryPos = stsd.payloadStart + 8;
    for (let e = 0; e < entryCount && entryPos + 8 <= stsd.end; e++) {
      const entrySize = view.getUint32(entryPos);
      const entryType = readTag(view, entryPos + 4);
      const entryEnd = entryPos + entrySize;
      if (entryType === 'avc1' || entryType === 'avc3') {
        const subBoxesStart = entryPos + 86;
        if (subBoxesStart < entryEnd) {
          const avcC = findBox(view, subBoxesStart, entryEnd, 'avcC');
          if (avcC) {
            description = new Uint8Array(
              buffer,
              avcC.payloadStart,
              avcC.end - avcC.payloadStart
            );
            const hex = (n: number) => n.toString(16).padStart(2, '0');
            codec = `avc1.${hex(description[1])}${hex(description[2])}${hex(description[3])}`;
            break;
          }
        }
      }
      entryPos = entryEnd;
    }

    if (!description || !codec) continue;

    // Parse stsz
    const uniformSize = view.getUint32(stsz.payloadStart + 4);
    const sampleCount = view.getUint32(stsz.payloadStart + 8);
    const sampleSizes = new Uint32Array(sampleCount);
    if (uniformSize > 0) {
      sampleSizes.fill(uniformSize);
    } else {
      for (let i = 0; i < sampleCount; i++) {
        sampleSizes[i] = view.getUint32(stsz.payloadStart + 12 + i * 4);
      }
    }

    // Parse stco / co64
    const chunkOffsets: number[] = [];
    if (stco) {
      const count = view.getUint32(stco.payloadStart + 4);
      for (let i = 0; i < count; i++) {
        chunkOffsets.push(view.getUint32(stco.payloadStart + 8 + i * 4));
      }
    } else if (co64) {
      const count = view.getUint32(co64.payloadStart + 4);
      for (let i = 0; i < count; i++) {
        chunkOffsets.push(Number(view.getBigUint64(co64.payloadStart + 8 + i * 8)));
      }
    }

    // Parse stsc
    const stscCount = view.getUint32(stsc.payloadStart + 4);
    const stscEntries: { firstChunk: number; samplesPerChunk: number }[] = [];
    for (let i = 0; i < stscCount; i++) {
      const base = stsc.payloadStart + 8 + i * 12;
      stscEntries.push({
        firstChunk: view.getUint32(base),
        samplesPerChunk: view.getUint32(base + 4),
      });
    }

    // Parse stts
    const sttsCount = view.getUint32(stts.payloadStart + 4);
    const sampleDeltas = new Uint32Array(sampleCount);
    let sttsSampleIdx = 0;
    for (let i = 0; i < sttsCount; i++) {
      const base = stts.payloadStart + 8 + i * 8;
      const count = view.getUint32(base);
      const delta = view.getUint32(base + 4);
      for (let j = 0; j < count && sttsSampleIdx < sampleCount; j++) {
        sampleDeltas[sttsSampleIdx++] = delta;
      }
    }

    // Parse ctts if present
    const sampleCtos = new Int32Array(sampleCount);
    if (ctts) {
      const version = view.getUint8(ctts.payloadStart);
      const cttsCount = view.getUint32(ctts.payloadStart + 4);
      let cttsIdx = 0;
      for (let i = 0; i < cttsCount; i++) {
        const base = ctts.payloadStart + 8 + i * 8;
        const count = view.getUint32(base);
        const offset = version === 0 ? view.getUint32(base + 4) : view.getInt32(base + 4);
        for (let j = 0; j < count && cttsIdx < sampleCount; j++) {
          sampleCtos[cttsIdx++] = offset;
        }
      }
    }

    // Parse stss if present
    let syncSet: Set<number> | null = null;
    if (stss) {
      syncSet = new Set<number>();
      const count = view.getUint32(stss.payloadStart + 4);
      for (let i = 0; i < count; i++) {
        syncSet.add(view.getUint32(stss.payloadStart + 8 + i * 4));
      }
    }

    // Assemble samples
    const samples: ParsedSample[] = [];
    let sIdx = 0;
    let dts = 0;
    let stscIdx = 0;

    for (let c = 0; c < chunkOffsets.length && sIdx < sampleCount; c++) {
      const chunkNum = c + 1;
      while (
        stscIdx + 1 < stscEntries.length &&
        chunkNum >= stscEntries[stscIdx + 1].firstChunk
      ) {
        stscIdx++;
      }
      const spc = stscEntries[stscIdx]?.samplesPerChunk ?? 1;
      let curOffset = chunkOffsets[c];

      for (let k = 0; k < spc && sIdx < sampleCount; k++) {
        const size = sampleSizes[sIdx];
        const delta = sampleDeltas[sIdx] || 1;
        const cto = sampleCtos[sIdx] || 0;
        const timestamp = Math.round(((dts + cto) * 1_000_000) / timescale);
        const duration = Math.round((delta * 1_000_000) / timescale);
        const isKey = syncSet ? syncSet.has(sIdx + 1) : sIdx === 0;

        samples.push({
          offset: curOffset,
          size,
          timestamp,
          duration,
          isKey,
        });

        curOffset += size;
        dts += delta;
        sIdx++;
      }
    }

    return { codec, description, samples };
  }

  return null;
}

export interface CachedFrame {
  ts: number;
  blob: Blob;
}

export class CameraFrameCache {
  private frames: CachedFrame[] = [];
  private bitmaps = new Map<number, ImageBitmap>();
  private inFlight = new Set<number>();
  private loadingStarted = false;
  private liveVideo: HTMLVideoElement | null = null;
  private videoUnlocked = false;
  private fallbackPromise: Promise<void> | null = null;

  get ready(): boolean {
    return this.frames.length > 20;
  }

  get hasLiveVideo(): boolean {
    return Boolean(this.liveVideo && this.liveVideo.readyState >= 2);
  }

  get count(): number {
    return this.frames.length;
  }

  private ensureLiveVideo(): HTMLVideoElement {
    if (this.liveVideo) return this.liveVideo;
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.preload = 'auto';
    video.src = VIDEO_URL;
    // Keep > 0 opacity and size so iOS/WebKit compositor actively decodes frames
    video.style.position = 'fixed';
    video.style.left = '-9999px';
    video.style.top = '0';
    video.style.width = '16px';
    video.style.height = '9px';
    video.style.opacity = '0.001';
    video.style.pointerEvents = 'none';
    document.body.appendChild(video);
    this.liveVideo = video;
    return video;
  }

  unlockOnGesture(): void {
    if (this.ready || this.videoUnlocked) return;
    const video = this.ensureLiveVideo();
    this.videoUnlocked = true;
    if (video.readyState === 0) {
      video.load();
    }
    if (!this.fallbackPromise && this.loadingStarted) {
      video.play().then(() => {
        if (!this.fallbackPromise) {
          video.pause();
        }
      }).catch(() => {
        this.videoUnlocked = false;
      });
    }
  }

  async load(): Promise<void> {
    if (this.loadingStarted) return;
    this.loadingStarted = true;

    // Preload lightweight hidden video element so live scrub fallback is ready if needed
    this.ensureLiveVideo();

    try {
      if (typeof VideoDecoder !== 'undefined') {
        const loaded = await this.loadWithWebCodecs();
        if (loaded && this.frames.length > 20) return;
      }
    } catch {
      // Fall through to video element fallback
    }

    try {
      await this.loadWithVideoFallback();
    } catch {
      // Graceful fallback: live video or crossfade will be used
    }
  }

  private async decodeTrackWithConfig(
    buffer: ArrayBuffer,
    track: ParsedMp4Track,
    hardwareAcceleration: HardwareAcceleration
  ): Promise<CachedFrame[] | null> {
    const support = await VideoDecoder.isConfigSupported({
      codec: track.codec,
      description: track.description,
      hardwareAcceleration,
    });
    if (!support.supported) return null;

    // Bounded 2-canvas pool prevents mobile GPU/RAM OOM (instead of 121 canvases)
    const maxConcurrent = 2;
    const canvasPool: HTMLCanvasElement[] = [];
    for (let i = 0; i < maxConcurrent; i++) {
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 720;
      canvasPool.push(c);
    }

    let inFlightEncodes = 0;
    const collected: CachedFrame[] = [];
    const pendingBlobs: Promise<void>[] = [];
    let decodeFailed = false;
    const slotWaiters: (() => void)[] = [];

    const waitForSlot = () =>
      new Promise<void>((resolve) => {
        slotWaiters.push(resolve);
      });

    const releaseSlot = () => {
      const next = slotWaiters.shift();
      if (next) next();
    };

    const encodeQueue: Promise<void> = Promise.resolve();
    let chain = encodeQueue;

    const decoder = new VideoDecoder({
      output: (frame) => {
        const ts = frame.timestamp;
        const c = canvasPool.pop();
        if (!c) {
          // If pool temporarily empty, clone into a single temp canvas via sequential chain
          chain = chain.then(
            () =>
              new Promise<void>((resolve) => {
                const fallbackC = canvasPool.pop() ?? document.createElement('canvas');
                fallbackC.width = 1280;
                fallbackC.height = 720;
                const ctx = fallbackC.getContext('2d');
                if (ctx) ctx.drawImage(frame, 0, 0, 1280, 720);
                frame.close();
                fallbackC.toBlob(
                  (blob) => {
                    if (blob) collected.push({ ts, blob });
                    if (canvasPool.length < maxConcurrent) canvasPool.push(fallbackC);
                    releaseSlot();
                    resolve();
                  },
                  'image/jpeg',
                  0.86
                );
              })
          );
          pendingBlobs.push(chain);
          return;
        }

        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(frame, 0, 0, 1280, 720);
        }
        frame.close();
        inFlightEncodes++;

        const p = new Promise<void>((resolve) => {
          c.toBlob(
            (blob) => {
              if (blob) collected.push({ ts, blob });
              canvasPool.push(c);
              inFlightEncodes--;
              releaseSlot();
              resolve();
            },
            'image/jpeg',
            0.86
          );
        });
        pendingBlobs.push(p);
      },
      error: () => {
        decodeFailed = true;
        releaseSlot();
      },
    });

    decoder.configure({
      codec: track.codec,
      description: track.description,
      hardwareAcceleration,
    });

    for (let i = 0; i < track.samples.length; i++) {
      if (decodeFailed) break;
      while ((decoder.decodeQueueSize >= 3 || inFlightEncodes >= maxConcurrent) && !decodeFailed) {
        await Promise.race([
          waitForSlot(),
          new Promise<void>((r) => window.setTimeout(r, 16)),
        ]);
      }
      if (decodeFailed) break;
      const s = track.samples[i];
      const chunk = new EncodedVideoChunk({
        type: s.isKey ? 'key' : 'delta',
        timestamp: s.timestamp,
        duration: s.duration,
        data: new Uint8Array(buffer, s.offset, s.size),
      });
      decoder.decode(chunk);
      // Yield occasionally on mobile so UI/intro animations stay at 60fps
      if (i % 12 === 11) {
        await new Promise<void>((r) => window.setTimeout(r, 0));
      }
    }

    if (!decodeFailed) {
      await decoder.flush();
    }
    try {
      decoder.close();
    } catch {
      // Ignore
    }
    await Promise.all(pendingBlobs);

    if (decodeFailed || collected.length <= 20) return null;
    return collected;
  }

  private async loadWithWebCodecs(): Promise<boolean> {
    const res = await fetch(VIDEO_URL, { mode: 'cors' });
    if (!res.ok) return false;
    const buffer = await res.arrayBuffer();
    const track = parseMp4VideoTrack(buffer);
    if (!track || track.samples.length === 0) return false;

    let collected = await this.decodeTrackWithConfig(buffer, track, 'no-preference');
    // Retry with software decoding if hardware decoder rejects non-16-aligned 1280x716 H.264 on mobile
    if (!collected) {
      collected = await this.decodeTrackWithConfig(buffer, track, 'prefer-software');
    }
    if (!collected || collected.length <= 20) return false;

    collected.sort((a, b) => a.ts - b.ts);
    this.frames = collected;
    this.warmEdges();
    return true;
  }

  private warmEdges(): void {
    if (!this.ready) return;
    this.requestDecode(0, 0);
    this.requestDecode(this.frames.length - 1, this.frames.length - 1);
  }

  private async loadWithVideoFallback(): Promise<void> {
    if (this.fallbackPromise) return this.fallbackPromise;
    const video = this.ensureLiveVideo();

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    const collected: CachedFrame[] = [];
    const seenTimes = new Set<number>();

    this.fallbackPromise = (async () => {
      try {
        await new Promise<void>((resolve, reject) => {
          const onError = () => reject(new Error('Video load failed'));
          video.addEventListener('error', onError, { once: true });

          const captureFrame = (_now: number, metadata: VideoFrameCallbackMetadata) => {
            const ts = Math.round(metadata.mediaTime * 1_000_000);
            if (!seenTimes.has(ts) && ctx) {
              seenTimes.add(ts);
              ctx.drawImage(video, 0, 0, 1280, 720);
              canvas.toBlob(
                (blob) => {
                  if (blob) collected.push({ ts, blob });
                },
                'image/jpeg',
                0.86
              );
            }
            if (!video.ended) {
              video.requestVideoFrameCallback(captureFrame);
            }
          };

          video.addEventListener('ended', () => resolve(), { once: true });

          if ('requestVideoFrameCallback' in video) {
            video.requestVideoFrameCallback(captureFrame);
          } else {
            reject(new Error('No rVFC'));
            return;
          }

          video.play().catch(reject);
        });

        await new Promise((r) => window.setTimeout(r, 80));
        if (collected.length > 20) {
          collected.sort((a, b) => a.ts - b.ts);
          this.frames = collected;
          this.warmEdges();
        }
      } finally {
        video.pause();
        this.fallbackPromise = null;
      }
    })();

    return this.fallbackPromise;
  }

  /**
   * Live <video> fallback for camCanvas when frame cache isn't ready yet (e.g. early swipe on mobile).
   */
  startLivePlayback(forward: boolean, durationMs: number): void {
    const video = this.liveVideo;
    if (!video || video.readyState < 2 || !Number.isFinite(video.duration) || video.duration <= 0) {
      return;
    }
    if (forward) {
      try {
        video.currentTime = 0;
        video.playbackRate = Math.min(4, Math.max(0.5, video.duration / (durationMs / 1000)));
        video.play().catch(() => undefined);
      } catch {
        // Seek fallback will handle it
      }
    } else {
      video.pause();
      try {
        video.currentTime = video.duration;
      } catch {
        // Ignore
      }
    }
  }

  stopLivePlayback(): void {
    if (this.liveVideo && !this.fallbackPromise) {
      this.liveVideo.pause();
    }
  }

  drawLiveVideoAtProgress(ctx: CanvasRenderingContext2D, p: number): boolean {
    const video = this.liveVideo;
    if (!video || video.readyState < 2 || !Number.isFinite(video.duration) || video.duration <= 0) {
      return false;
    }
    const targetTime = Math.max(0, Math.min(video.duration, p * video.duration));
    if (video.paused && !video.seeking && Math.abs(video.currentTime - targetTime) > 0.025) {
      try {
        video.currentTime = targetTime;
      } catch {
        // Ignore seek error
      }
    }
    try {
      ctx.drawImage(video, 0, 0, 1280, 720);
      return true;
    } catch {
      return false;
    }
  }

  private requestDecode(idx: number, target: number): void {
    if (
      idx < 0 ||
      idx >= this.frames.length ||
      this.bitmaps.has(idx) ||
      this.inFlight.has(idx) ||
      this.inFlight.size >= 4
    ) {
      return;
    }

    this.inFlight.add(idx);
    createImageBitmap(this.frames[idx].blob)
      .then((bmp) => {
        this.inFlight.delete(idx);
        this.bitmaps.set(idx, bmp);
        this.prune(target);
      })
      .catch(() => {
        this.inFlight.delete(idx);
      });
  }

  private prune(target: number): void {
    if (this.bitmaps.size <= 24) return;
    const maxIdx = this.frames.length - 1;
    for (const [idx, bmp] of this.bitmaps.entries()) {
      if (idx === 0 || idx === maxIdx) continue;
      if (Math.abs(idx - target) > 10) {
        bmp.close();
        this.bitmaps.delete(idx);
      }
    }
  }

  drawAtProgress(ctx: CanvasRenderingContext2D, p: number, dir: 1 | -1): void {
    if (!this.ready) return;
    const maxIdx = this.frames.length - 1;
    const clamped = Math.max(0, Math.min(1, p));
    const target = Math.round(clamped * maxIdx);

    // Pre-decode target and up to 6 frames ahead in direction of travel
    for (let step = 0; step <= 6; step++) {
      this.requestDecode(target + step * dir, target);
    }

    // Draw nearest already-decoded frame at or behind target in direction of travel
    let chosen: ImageBitmap | undefined = this.bitmaps.get(target);
    if (!chosen) {
      for (let step = 1; step <= maxIdx; step++) {
        const candidate = target - step * dir;
        if (candidate < 0 || candidate > maxIdx) break;
        const bmp = this.bitmaps.get(candidate);
        if (bmp) {
          chosen = bmp;
          break;
        }
      }
    }

    // Fallback to nearest decoded in any direction if nothing behind yet
    if (!chosen && this.bitmaps.size > 0) {
      let bestDist = Infinity;
      for (const [idx, bmp] of this.bitmaps.entries()) {
        const dist = Math.abs(idx - target);
        if (dist < bestDist) {
          bestDist = dist;
          chosen = bmp;
        }
      }
    }

    if (chosen) {
      ctx.drawImage(chosen, 0, 0, 1280, 720);
    }
    this.prune(target);
  }

  dispose(): void {
    for (const bmp of this.bitmaps.values()) {
      bmp.close();
    }
    this.bitmaps.clear();
    this.inFlight.clear();
    if (this.liveVideo) {
      this.liveVideo.pause();
      this.liveVideo.removeAttribute('src');
      this.liveVideo.load();
      this.liveVideo.remove();
      this.liveVideo = null;
    }
  }
}
