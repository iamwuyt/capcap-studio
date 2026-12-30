/* FrameLab Studio - Bộ ghi màn hình: ghép nguồn hình lên một khung cố định nên đổi được nguồn khi đang ghi */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabRecorder = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);

  // Khung ghi giữ tỷ lệ của nguồn đầu tiên, giới hạn theo chiều cao đã chọn
  function outputSize(srcW, srcH, crop, maxH) {
    const w = srcW * (crop ? crop.w : 1);
    const h = srcH * (crop ? crop.h : 1);
    const k = maxH > 0 ? Math.min(1, maxH / Math.min(w, h)) : 1;
    return { width: even(w * k), height: even(h * k) };
  }

  // Đặt nguồn vào giữa khung ghi, không méo hình
  function fitRect(srcW, srcH, dstW, dstH) {
    const k = Math.min(dstW / srcW, dstH / srcH);
    const w = srcW * k;
    const h = srcH * k;
    return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
  }

  // Đọc khung hình thẳng từ luồng, vẫn chạy khi cửa sổ FrameLab đang thu nhỏ
  function frameReader(stream) {
    const track = stream.getVideoTracks()[0];
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    let frame = null;
    let closed = false;
    (async () => {
      while (!closed) {
        const { value, done } = await reader.read().catch(() => ({ done: true }));
        if (done) break;
        if (closed) { value.close(); break; }
        if (frame) frame.close();
        frame = value;
      }
    })();
    return {
      track,
      get frame() { return frame; },
      async first(timeoutMs = 6000) {
        const end = performance.now() + timeoutMs;
        while (!frame && performance.now() < end) await new Promise((r) => setTimeout(r, 20));
        if (!frame) throw new Error('Nguồn này không gửi hình');
        return frame;
      },
      close() {
        closed = true;
        reader.cancel().catch(() => {});
        stream.getTracks().forEach((t) => t.stop());
        if (frame) { frame.close(); frame = null; }
      }
    };
  }

  const desktopVideo = (sourceId, fps) => navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: sourceId, maxFrameRate: fps, maxWidth: 7680, maxHeight: 4320 } }
  });

  async function systemAudio(screenId) {
    const st = await navigator.mediaDevices.getUserMedia({
      audio: { mandatory: { chromeMediaSource: 'desktop' } },
      video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: screenId, maxFrameRate: 1 } }
    });
    st.getVideoTracks().forEach((t) => t.stop());
    return st;
  }

  function createRecorder({ fps = 30, maxH = 1080, bitrate = 4500000, onChunk, onWarn = () => {}, onSourceEnded = () => {} }) {
    let source = null;
    let crop = null;
    let cam = null;
    let recorder = null;
    let timer = null;
    let writer = null;
    let generator = null;
    let audioCtx = null;
    const audioStreams = [];
    let canvas = null;
    let ctx = null;
    let startedAt = 0;
    let pausedAt = 0;
    let pausedMs = 0;

    async function openSource(sourceId, nextCrop) {
      const reader = frameReader(await desktopVideo(sourceId, fps));
      try { await reader.first(); } catch (err) { reader.close(); throw err; }
      reader.track.addEventListener('ended', () => { if (source === reader) onSourceEnded(); });
      const old = source;
      source = reader;
      crop = nextCrop || null;
      if (old) old.close();
    }

    function drawFrame() {
      const { width, height } = canvas;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
      const f = source && source.frame;
      if (f) {
        const c = crop || { x: 0, y: 0, w: 1, h: 1 };
        const sw = f.displayWidth * c.w;
        const sh = f.displayHeight * c.h;
        const d = fitRect(sw, sh, width, height);
        ctx.drawImage(f, f.displayWidth * c.x, f.displayHeight * c.y, sw, sh, d.x, d.y, d.w, d.h);
      }
      const w = cam && cam.frame;
      if (w) {
        const size = Math.min(width, height) * 0.26;
        const r = size / 2;
        const cx = width - r - size * 0.14;
        const cy = height - r - size * 0.14;
        const side = Math.min(w.displayWidth, w.displayHeight);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2, size * 0.03);
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.clip();
        ctx.translate(cx, cy);
        ctx.scale(-1, 1);
        ctx.drawImage(w, (w.displayWidth - side) / 2, (w.displayHeight - side) / 2, side, side, -r, -r, size, size);
        ctx.restore();
      }
    }

    async function pushFrame() {
      if (!writer || (recorder && recorder.state === 'paused') || writer.desiredSize <= 0) return;
      drawFrame();
      const vf = new VideoFrame(canvas, { timestamp: Math.round(performance.now() * 1000) });
      await writer.write(vf).catch(() => vf.close());
    }

    async function setupAudio(useMic, useSystem, screenId) {
      if (useSystem) await systemAudio(screenId).then((s) => audioStreams.push(s)).catch(() => onWarn('Không thu được tiếng máy'));
      if (useMic) await navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then((s) => audioStreams.push(s)).catch(() => onWarn('Không thu được Micro'));
      const live = audioStreams.filter((s) => s.getAudioTracks().length > 0);
      if (live.length === 0) return [];
      audioCtx = new AudioContext({ sampleRate: 48000 });
      await audioCtx.resume().catch(() => {});
      const dest = audioCtx.createMediaStreamDestination();
      live.forEach((s) => audioCtx.createMediaStreamSource(s).connect(dest));
      return dest.stream.getAudioTracks();
    }

    function cleanup() {
      clearInterval(timer);
      timer = null;
      if (source) source.close();
      if (cam) cam.close();
      source = cam = null;
      if (writer) writer.close().catch(() => {});
      writer = null;
      if (generator) generator.stop();
      audioStreams.splice(0).forEach((s) => s.getTracks().forEach((t) => t.stop()));
      if (audioCtx) audioCtx.close().catch(() => {});
      audioCtx = null;
    }

    async function start({ sourceId, crop: firstCrop, screenId, mic, system, webcam }) {
      try {
        await openSource(sourceId, firstCrop);
        const f = source.frame;
        const size = outputSize(f.displayWidth, f.displayHeight, crop, maxH);
        canvas = new OffscreenCanvas(size.width, size.height);
        ctx = canvas.getContext('2d', { alpha: false });
        if (webcam) await setWebcam(true);
        const audio = await setupAudio(mic, system, screenId || sourceId);
        generator = new MediaStreamTrackGenerator({ kind: 'video' });
        writer = generator.writable.getWriter();
        const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
        recorder = new MediaRecorder(new MediaStream([generator, ...audio]), { mimeType: mime, videoBitsPerSecond: bitrate });
        recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) onChunk(ev.data); };
        recorder.start(1000);
        startedAt = performance.now();
        timer = setInterval(pushFrame, 1000 / fps);
        await pushFrame();
        return size;
      } catch (err) {
        cleanup();
        throw err;
      }
    }

    async function setWebcam(on) {
      if (!on) { if (cam) cam.close(); cam = null; return false; }
      if (cam) return true;
      try {
        cam = frameReader(await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: 640, height: 480 } }));
        return true;
      } catch (_) {
        cam = null;
        onWarn('Không mở được webcam');
        return false;
      }
    }

    function togglePause() {
      if (!recorder) return false;
      if (recorder.state === 'recording') { recorder.pause(); pausedAt = performance.now(); return true; }
      if (recorder.state === 'paused') { pausedMs += performance.now() - pausedAt; recorder.resume(); }
      return false;
    }

    function elapsed() {
      if (!startedAt) return 0;
      const now = recorder && recorder.state === 'paused' ? pausedAt : performance.now();
      return Math.max(0, (now - startedAt - pausedMs) / 1000);
    }

    async function stop() {
      const sec = elapsed();
      if (recorder && recorder.state !== 'inactive') {
        await new Promise((resolve) => { recorder.addEventListener('stop', resolve, { once: true }); recorder.stop(); });
      }
      cleanup();
      return sec;
    }

    return { start, stop, togglePause, elapsed, setWebcam, switchSource: openSource, hasWebcam: () => Boolean(cam) };
  }

  return { createRecorder, outputSize, fitRect };
});
