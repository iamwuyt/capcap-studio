// Chạy bên trong cửa sổ cách ly của phòng làm việc AI. Mọi đọc ghi tệp đi qua địa chỉ phong:// do app kiểm soát
(function () {
  ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'WebTransport', 'WebSocket', 'EventSource'].forEach((k) => { try { delete window[k]; Object.defineProperty(window, k, { value: undefined }); } catch (_) { /* đã khóa */ } });
  const base = `phong://ai/${location.pathname.split('/')[1]}`;
  const url = (name) => `${base}/tep/${String(name).split('/').map(encodeURIComponent).join('/')}`;
  const call = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error((await r.text()) || `Không đọc được ${u.split('/').pop()}`); return r; };
  const files = {
    url,
    list: async () => (await call(`${base}/tep`)).json(),
    text: async (n) => (await call(url(n))).text(),
    json: async (n) => (await call(url(n))).json(),
    blob: async (n) => (await call(url(n))).blob(),
    write: async (n, data) => {
      let body = data;
      if (data instanceof HTMLCanvasElement) body = await new Promise((r) => data.toBlob(r, /\.jpe?g$/i.test(n) ? 'image/jpeg' : /\.webp$/i.test(n) ? 'image/webp' : 'image/png', 0.95));
      else if (typeof OffscreenCanvas !== 'undefined' && data instanceof OffscreenCanvas) body = await data.convertToBlob({ type: /\.jpe?g$/i.test(n) ? 'image/jpeg' : 'image/png' });
      else if (data && typeof data === 'object' && !(data instanceof Blob) && !(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) body = JSON.stringify(data);
      return (await call(url(n), { method: 'PUT', body })).json();
    }
  };
  // Âm thanh từ mảng số thực thành tệp wav
  files.wav = (n, channels, rate = 44100) => {
    const ch = Array.isArray(channels) ? channels : [channels];
    const len = ch[0].length;
    const v = new DataView(new ArrayBuffer(44 + len * ch.length * 2));
    const s = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    s(0, 'RIFF'); v.setUint32(4, 36 + len * ch.length * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch.length, true); v.setUint32(24, rate, true); v.setUint32(28, rate * ch.length * 2, true); v.setUint16(32, ch.length * 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, len * ch.length * 2, true);
    for (let i = 0; i < len; i++) for (let c = 0; c < ch.length; c++) v.setInt16(44 + (i * ch.length + c) * 2, Math.max(-1, Math.min(1, ch[c][i] || 0)) * 32767, true);
    return files.write(n, v.buffer);
  };
  window.progress = (v, note = '') => console.log(`TIEN-DO ${Number(v) || 0} ${note}`);
  const finish = (r) => fetch(`${base}/xong`, { method: 'POST', body: JSON.stringify(r) });
  window.PHONG = {
    daChay: false,
    async chay(fn, params, list) {
      window.PHONG.daChay = true;
      const media = {
        list,
        url: (id) => `${base}/pt/${encodeURIComponent((list.find((m) => m.id === id || m.name === id) || { id }).id)}`,
        image: async (id) => createImageBitmap(await (await call(media.url(id))).blob()),
        video: (id) => new Promise((ok, no) => { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = media.url(id); v.onloadeddata = () => ok(v); v.onerror = () => no(new Error(`Không mở được video ${id}`)); }),
        seek: (v, t) => new Promise((ok) => { v.onseeked = () => ok(v); v.currentTime = t; }),
        audio: async (id, rate = 44100) => new OfflineAudioContext(2, 1, rate).decodeAudioData(await (await call(media.url(id))).arrayBuffer())
      };
      try {
        const value = await fn(files, media, params, window.THREE);
        let out;
        try { out = JSON.parse(JSON.stringify(value === undefined ? null : value)); } catch (_) { out = String(value); }
        if (JSON.stringify(out).length > 200000) out = `${JSON.stringify(out).slice(0, 200000)}...`;
        await finish({ ok: true, value: out });
      } catch (err) { await finish({ ok: false, error: String((err && err.stack) || err).replace(/phong:\/\/ai\/[0-9a-f]+\/ma/g, 'mã').slice(0, 1200) }); }
    }
  };
  window.addEventListener('unhandledrejection', (e) => console.error(String((e.reason && e.reason.message) || e.reason)));
})();
