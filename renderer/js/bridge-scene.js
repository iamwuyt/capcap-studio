/* CapCap Studio - Lệnh của Agent cho tab Mở rộng: tạo cảnh, sửa cảnh, xem thử, dựng cả video, chạy công cụ */
(function (root) {
  const Forms = root.CapCapForms;
  const Scenes = root.CapCapScenes;
  const Studio = root.CapCapStudio;
  const Edit = root.CapCapBridgeEdit;
  const TYPES = new Set(['create_scene', 'update_scene', 'review_scene', 'make_video', 'list_extras', 'run_tool']);
  const quiet = { say() {}, check() {} };
  const text = (v) => (v === undefined || v === null ? '' : String(v));
  const flag = (v) => v === true || v === 'true' || v === 1;

  // Cảnh từ lệnh: html | template + values | brief (AI trong app vẽ)
  async function build(act, old, onNote) {
    const base = old ? Studio.restore(old) : {};
    const style = act.style !== undefined ? Forms.findStyle(act.style) : base.style;
    if (act.style && !style) throw new Error(`Không có phong cách "${act.style}", tra bằng list_extras {kind: "style"}`);
    const images = act.images !== undefined ? Studio.images(Array.isArray(act.images) ? act.images : [act.images]) : (base.images && base.images.length ? base.images : Studio.images());
    const clear = act.transparent !== undefined ? flag(act.transparent) : base.clear;
    const secs = Number(act.secs || act.duration) || base.secs;
    const o = { style, images, clear, secs };
    if (act.html) return { ...Studio.spec({ ...o, clear: Boolean(clear), html: text(act.html) }), own: true };
    const tpl = act.template || (!act.brief && !act.ask && old && old.tpl);
    if (tpl) {
      const T = Scenes.byId.get(tpl);
      if (!T) throw new Error(`Không có cảnh mẫu "${tpl}". Có: ${Scenes.LIST.map((x) => x.id).join(', ')}`);
      const given = act.values || act.v || {};
      const odd = Object.keys(given).filter((k) => !T.f.some((x) => x.k === k));
      if (odd.length) throw new Error(`Cảnh "${tpl}" không có ô ${odd.join(', ')}. Các ô: ${T.f.map((x) => `${x.k} (${x.label})`).join(', ')}`);
      return Studio.compose({ ...o, tpl, v: { ...(old && old.tpl === tpl ? old.v : {}), ...given }, clear: act.transparent === undefined && !old ? undefined : clear });
    }
    if (act.brief || act.ask) {
      if (!Studio.canWrite()) throw new Error('App chưa gắn AI để tự vẽ. Hãy tự viết html cho cảnh (xem list_extras {kind: "guide"}) hoặc dùng template');
      return Studio.draw({ ...o, brief: text(act.brief || (old && old.brief) || act.ask), ask: act.ask ? text(act.ask) : undefined, html: act.ask && old ? old.html : undefined, shot: act.shot, clear: Boolean(clear) }, { say: onNote, check() {} });
    }
    throw new Error('Cần html, template hoặc brief');
  }
  const nameOf = (act, o) => text(act.name || (o.tpl ? Scenes.byId.get(o.tpl).name : text(act.brief).split(/\s+/).slice(0, 5).join(' ')) || 'Cảnh').slice(0, 40);
  async function report(o, result, act, api, artifacts) {
    const rep = await Studio.look(o, Array.isArray(act.times) ? act.times.map(Number) : undefined);
    const list = Forms.problems(rep);
    if (list.length) result.issues = list;
    if (rep.notes && rep.notes.length) result.notes = rep.notes;
    if (rep.sheet) {
      const s = await api.bridgeSaveSnapshot({ dataUrl: rep.sheet, filename: `canh_${Date.now()}.jpg` });
      if (s && s.ok) { result.sheet = s.filePath; artifacts.snapshots.push(s.filePath); }
    }
    return rep;
  }

  async function run(t, act, h) {
    const { ctx, result, logs, notes, artifacts, fail, history, note } = h;
    const { state, api } = ctx;
    if (t === 'list_extras') {
      if (act.kind === 'guide') { result.text = guide(); logs.push('Hướng dẫn viết cảnh'); return; }
      const got = act.kind === 'tool' ? (() => { const all = root.CapCapTools.describe(text(act.query)); return { total: all.length, items: all.slice(0, Number(act.limit) || 60) }; })()
        : act.kind === 'pixel' ? (() => { const w = Forms.plain(act.query).split(/\s+/).filter(Boolean); const all = root.CapCapPxList.filter((x) => w.every((q) => Forms.plain(`${x.id} ${x.name} ${x.group}`).includes(q))); return { total: all.length, items: all.slice(0, Number(act.limit) || 80).map((x) => ({ id: x.id, name: x.name, group: x.group })) }; })()
          : Forms.catalog(act.kind, act.query, Number(act.limit) || 60);
      if (!got) { fail('kind phải là template, style, shot, form, tool, pixel hoặc guide'); return; }
      Object.assign(result, got);
      logs.push(`${got.total} mục`);
      return;
    }
    if (t === 'run_tool') {
      if (act.clipId) { const c = state.clips.find((x) => x.id === act.clipId); if (!c) { fail('Không tìm thấy clip'); return; } state.selectedClipId = c.id; if (state.currentTime < c.start || state.currentTime >= c.start + c.duration) state.currentTime = c.start + Math.min(0.2, c.duration / 2); }
      if (act.time !== undefined) state.currentTime = Math.max(0, Number(act.time) || 0);
      const had = new Set(state.mediaLibrary.map((m) => m.id));
      logs.push(await root.CapCapTools.call(text(act.tool), act.options || {}, act.action || 'run', act.region || null));
      const media = state.mediaLibrary.filter((m) => !had.has(m.id)).map((m) => ({ id: m.id, name: m.name, type: m.type, duration: m.duration }));
      if (media.length) result.media = media;
      return;
    }
    if (t === 'make_video') {
      const run2 = { ...quiet, say: note };
      const vids = Studio.videos();
      const images = Studio.images();
      let plan;
      if (Array.isArray(act.scenes) && act.scenes.length) {
        plan = Forms.tidyPlan({ title: act.title, music: act.music === true || act.music === undefined ? '' : act.music, scenes: act.scenes }, { images, videos: vids, draw: Studio.canWrite(), brief: act.title });
        const st = Forms.findStyle(act.style);
        plan.style = (st || Forms.STYLES[0]).id;
        if (plan.scenes.length < act.scenes.length) notes.push(`Đã bỏ ${act.scenes.length - plan.scenes.length} cảnh sai mẫu hoặc trống`);
        if (!plan.scenes.length) { fail('Không có cảnh nào dùng được, xem list_extras {kind: "template"}'); return; }
      } else {
        const form = act.form ? (Forms.formById.get(act.form) || Forms.FORMS.find((f) => Forms.plain(f.name).includes(Forms.plain(act.form)))) : null;
        if (act.form && !form) { fail(`Không có dạng "${act.form}", tra bằng list_extras {kind: "form"}`); return; }
        if (!Studio.canWrite()) { fail('App chưa gắn AI nên không tự lập phân cảnh. Hãy gửi scenes do bạn viết'); return; }
        if (!text(act.brief).trim()) { fail('Cần brief: chủ đề và ý chính'); return; }
        plan = await Studio.plan({ form: form ? form.id : '', brief: text(act.brief), style: act.style, secs: act.secs, voice: Boolean(act.voice) }, run2);
      }
      const voice = !act.voice ? '' : (/^(free|api):/.test(act.voice) ? act.voice : `free:${act.voice === true || !/Neural|gtts/.test(act.voice) ? 'vi-VN-HoaiMyNeural' : act.voice}`);
      const r = await Studio.film(plan, { voice, music: act.music !== false, subs: act.subs !== false }, run2);
      if (r.bad.length) notes.push(...r.bad);
      Object.assign(result, { start: r.start, secs: r.secs, scenes: plan.scenes.map((s) => ({ kind: s.kind, tpl: s.tpl, secs: s.secs })) });
      logs.push(`Đã dựng ${plan.scenes.length} cảnh, ${r.secs}s`);
      return;
    }
    const target = act.clipId || act.where || act.index !== undefined ? Edit.targets(state, act)[0] : (t === 'update_scene' ? state.clips.find((c) => c.id === state.selectedClipId) : null);
    const old = target ? Studio.sceneOf(target) : null;
    if ((t === 'update_scene' || (t === 'review_scene' && target)) && !old) { fail(target ? 'Clip này không phải cảnh của Xưởng cảnh' : 'Không tìm thấy cảnh cần sửa'); return; }
    const o = await build(act, t === 'review_scene' && old && !act.html && !act.template && !act.values && !act.brief && !act.ask ? { ...old } : old, note).catch((err) => {
      // Chỉ xem lại cảnh có sẵn: không cần nội dung mới
      if (t === 'review_scene' && old) return Studio.restore(old);
      throw err;
    });
    if (t === 'review_scene') { await report(o, result, act, api, artifacts); logs.push(result.issues ? `${result.issues.length} điểm cần sửa` : 'Không thấy lỗi, tự mở ảnh sheet để xem'); return; }
    if (o.own) {
      note('Xem lại cảnh');
      const rep = await report(o, result, act, api, artifacts);
      if (rep.failed || (rep.errors || []).length) { fail(`Cảnh chưa chạy được: ${rep.errors[0]}`); return; }
    } else if (o.sheet) {
      const s = await api.bridgeSaveSnapshot({ dataUrl: o.sheet, filename: `canh_${Date.now()}.jpg` });
      if (s && s.ok) { result.sheet = s.filePath; artifacts.snapshots.push(s.filePath); }
      if (o.left && o.left.length) result.issues = o.left;
    }
    note('Quay cảnh');
    const item = await Studio.bake(o, nameOf(act, o), quiet);
    history();
    if (t === 'update_scene') {
      Studio.swap(target, item, true);
      logs.push(`Đã cập nhật cảnh "${item.name}"`);
      return;
    }
    if (act.addToTimeline === false) { result.mediaId = item.id; logs.push(`Đã tạo cảnh "${item.name}", chưa đặt lên dòng thời gian`); return; }
    const at = Edit.when(state, act, item);
    const v1 = state.clips.filter((c) => c.track === 'V1' && !c.disabled);
    const start = at !== undefined ? at : (o.clear ? state.currentTime : v1.reduce((m, c) => Math.max(m, c.start + c.duration), 0));
    const busy = v1.some((c) => start < c.start + c.duration - 0.02 && start + item.duration > c.start + 0.02);
    const track = act.track || (o.clear || busy ? ctx.freeOverlayTrack(start, item.duration) : 'V1');
    ctx.addMediaToTimeline(item.id, start, track);
    const c = state.clips.find((x) => x.id === state.selectedClipId);
    if (c) {
      const skip = {};
      ['html', 'template', 'values', 'v', 'brief', 'ask', 'style', 'secs', 'transparent', 'images', 'shot', 'name', 'times', 'addToTimeline', 'start', 'after', 'before', 'duration', 'track'].forEach((k) => { skip[k] = undefined; });
      Edit.apply(state, c, { ...act, ...skip, start }, notes, true);
      logs.push(`Đã thêm cảnh "${item.name}" lên ${c.track} tại ${Edit.r3(c.start)}s, dài ${Edit.r3(c.duration)}s`);
    }
  }
  const guide = () => {
    const [w, h] = Studio.size();
    const p = Forms.scenePrompt({ brief: '', secs: 4, w, h, images: [], style: null });
    return p.system.replace(/^You are[^\n]*\n/, '').replace(/\nAnswer with the HTML only[^\n]*$/, '\nPass the fragment as create_scene {html, secs, transparent, start}. Then open the returned sheet image, fix with update_scene {clipId, html}.');
  };
  // Danh mục dạng chữ đặt cạnh các tệp kho để Agent đọc thư mục tra thẳng
  function files() {
    const row = (list, f) => `${list.map(f).join('\n')}\n`;
    return {
      mau_canh: `# ${Scenes.LIST.length} cảnh mẫu cho create_scene {template, values} và make_video. Mã | Tên | Dùng khi | Ô chữ\n${row(Scenes.LIST, (T) => [T.id, T.name + (T.clear ? ' (phủ lên video)' : ''), T.use, T.f.map((x) => `${x.k} = ${x.label}${x.t === 'lines' ? ' (mảng dòng)' : x.t === 'img' ? ' (anh1, anh2)' : ''}`).join('; ')].join(' | '))}`,
      phong_cach: `# ${Forms.STYLES.length} phong cách. Mã | Tên | Nhóm | Màu | Mô tả\n${row(Forms.STYLES, (s) => [s.id, s.name, s.group, s.pal.join(' '), s.look].join(' | '))}`,
      cu_may: `# ${Forms.SHOTS.length} cú máy. Mã | Tên | Cách làm\n${row(Forms.SHOTS, (s) => [s.id, s.name, s.how].join(' | '))}`,
      dang_video: `# ${Forms.FORMS.length} dạng video. Mã | Tên | Nhóm | Giây | Cách kể | Trình tự\n${row(Forms.FORMS, (f) => [f.id, f.name, Forms.GROUPS[f.g], f.secs, f.how, f.beats.map((b) => `${b[0]}: ${b[1]}`).join(' > ')].join(' | '))}`,
      cong_cu: `# Công cụ cho run_tool {tool, options, action}\n${row(root.CapCapTools.describe(), (t) => JSON.stringify(t))}`,
      guide: guide()
    };
  }
  root.CapCapBridgeScene = { TYPES, run, guide, files };
})(typeof window !== 'undefined' ? window : globalThis);
