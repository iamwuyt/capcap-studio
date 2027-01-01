/* FrameLab Studio - Lệnh của Agent cho tab Mở rộng: tạo cảnh, sửa cảnh, xem thử, dựng cả video, chạy công cụ */
(function (root) {
  const Forms = root.FrameLabForms;
  const Scenes = root.FrameLabScenes;
  const Studio = root.FrameLabStudio;
  const Edit = root.FrameLabBridgeEdit;
  const TYPES = new Set(['create_scene', 'update_scene', 'review_scene', 'make_video', 'list_extras', 'run_tool', 'gen_media', 'mcp_call', 'learn_style', ...(root.FrameLabLab ? root.FrameLabLab.TYPES : [])]);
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
    if (act.html && Studio.isTsx(act.html)) return Studio.fromTsx(text(act.html), { images, clear: Boolean(clear), secs });
    if (old && old.tsx && !act.html && !act.template && !act.brief && !act.ask) return Studio.revive({ ...old, secs: secs || old.secs });
    if (act.html) return { ...Studio.spec({ ...o, clear: Boolean(clear), html: text(act.html) }), own: true };
    if (old && old.khoP && !act.template && !act.brief && !act.ask) return Studio.fromKho(old.khoP, { images, clear, secs, v: { ...old.v, ...(act.values || act.v || {}) } });
    const tpl = act.template || (!act.brief && !act.ask && old && (old.kho ? `kho:${old.kho}` : old.tpl));
    const far = tpl && root.FrameLabKhoList.byId.get(String(tpl).replace(/^kho:/, ''));
    if (far && !Scenes.byId.has(tpl)) {
      const p = await Studio.khoGet(far.id);
      const given = act.values || act.v || {};
      const odd = Object.keys(given).filter((k) => !p.f.some((x) => x.k === k));
      if (odd.length) throw new Error(`Mẫu "${far.id}" không có ô ${odd.join(', ')}. Tra bằng list_extras {kind: "kho", id: "${far.id}"}`);
      return Studio.fromKho(p, { images, clear, secs: Number(act.secs || act.duration) || (old && old.kho === far.id ? base.secs : 0), v: { ...(old && old.kho === far.id ? old.v : {}), ...given } });
    }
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
  const nameOf = (act, o) => text(act.name || (o.khoP ? o.khoP.name : o.kho ? root.FrameLabKhoList.byId.get(o.kho).name : o.tpl ? Scenes.byId.get(o.tpl).name : text(act.brief).split(/\s+/).slice(0, 5).join(' ')) || 'Cảnh').slice(0, 40);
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

  // Vẽ, soi và quay sẵn một cảnh, chưa đụng dòng thời gian: nhiều subagent làm cùng lúc
  async function prebake(act, ctx) {
    const o = await build(act, null, () => {});
    const extra = {};
    const artifacts = { snapshots: [] };
    if (o.own) {
      const rep = await report(o, extra, act, ctx.api, artifacts);
      if (rep.failed || (rep.errors || []).length) throw new Error(`Cảnh chưa chạy được: ${rep.errors[0]}`);
    }
    return { o, extra, snapshots: artifacts.snapshots, item: await Studio.bake(o, nameOf(act, o), quiet) };
  }

  // Đặt tệp vừa tạo lên dòng thời gian; quiet: các khóa đã dùng để tạo, không phải thuộc tính clip
  const USED = ['html', 'template', 'values', 'v', 'brief', 'ask', 'style', 'secs', 'transparent', 'images', 'shot', 'name', 'times', 'addToTimeline', 'start', 'after', 'before', 'duration', 'track', 'platform', 'kind', 'model', 'prompt', 'ratio', 'extra', 'mode', 'voice', 'server', 'tool', 'args', 'takes', 'scenes', 'op', 'file', 'as', 'words', 'count'];
  function put(item, act, h, over, what) {
    const { state } = h.ctx;
    if (act.addToTimeline === false) { h.result.mediaId = item.id; h.logs.push(`Đã tạo ${what} "${item.name}", chưa đặt lên dòng thời gian`); return; }
    const at = Edit.when(state, act, item);
    const v1 = state.clips.filter((c) => c.track === 'V1' && !c.disabled);
    const sound = item.type === 'audio';
    const start = at !== undefined ? at : (over || sound ? state.currentTime : v1.reduce((m, c) => Math.max(m, c.start + c.duration), 0));
    const busy = v1.some((c) => start < c.start + c.duration - 0.02 && start + item.duration > c.start + 0.02);
    const track = act.track || (sound ? undefined : over || busy ? h.ctx.freeOverlayTrack(start, item.duration) : 'V1');
    h.ctx.addMediaToTimeline(item.id, start, track, Boolean(act.inLane));
    const c = state.clips.find((x) => x.id === state.selectedClipId);
    if (!c) return;
    const skip = Object.fromEntries(USED.map((k) => [k, undefined]));
    Edit.apply(state, c, { ...act, ...skip, start }, h.notes, true);
    root.FrameLabConnectBridge.stay(state, c, act);
    h.logs.push(`Đã thêm ${what} "${item.name}" lên ${c.track} tại ${Edit.r3(c.start)}s, dài ${Edit.r3(c.duration)}s`);
  }

  async function run(t, act, h) {
    const { ctx, result, logs, notes, artifacts, fail, history, note } = h;
    const { state, api } = ctx;
    if (root.FrameLabLab && root.FrameLabLab.TYPES.includes(t)) { await root.FrameLabLab.run(t, act, { ...h, put: (item, what) => put(item, act, h, false, what) }); return; }
    if (t === 'list_extras') {
      const more = root.FrameLabLab && root.FrameLabLab.extras(act.kind, act.query);
      if (more) { Object.assign(result, more); logs.push(more.text ? 'Đã lấy nội dung' : `${more.total} mục`); return; }
      if (act.kind === 'guide') { result.text = guide(); logs.push('Hướng dẫn viết cảnh'); return; }
      if (act.kind === 'kho') {
        const L = root.FrameLabKhoList;
        if (act.id) { const p = await Studio.khoGet(text(act.id)); Object.assign(result, { total: p.f.length, id: p.id, w: p.w, h: p.h, secs: p.secs, items: p.f.map((x) => ({ k: x.k, kind: x.t || 'chữ', now: x.d, options: x.o && x.o.map((o) => (Array.isArray(o) ? o[0] : o)) })) }); logs.push(`${p.f.length} ô`); return; }
        const w = Forms.plain(act.query).split(/\s+/).filter(Boolean);
        const all = L.LIST.filter((x) => w.every((q) => Forms.plain(`${x.id} ${x.name} ${L.GROUPS[x.g]} ${x.en}`).includes(q)));
        Object.assign(result, { total: all.length, items: all.slice(0, Number(act.limit) || 60).map((x) => ({ id: x.id, name: x.name, group: L.GROUPS[x.g], khung: x.duo ? 'mọi khung' : x.w > x.h ? 'ngang' : 'dọc', secs: x.secs })) });
        logs.push(`${all.length} mục`);
        return;
      }
      if (act.kind === 'trade') {
        const N = root.FrameLabNganh;
        const w = Forms.plain(act.query).split(/\s+/).filter(Boolean);
        const has = (t) => w.every((q) => Forms.plain(t).includes(q));
        const items = N.COLORS.filter((c) => has(c[0])).slice(0, 30).map(([name, bg, text2, main, accent, sub]) => ({ name, bg, text: text2, main, accent, sub }));
        Object.assign(result, { total: items.length, items, fonts: N.FONTS.map(([mood, head, body]) => `${mood}: ${head} + ${body}`) });
        logs.push(`${items.length} ngành`);
        return;
      }
      if (act.kind === 'platform') { const d = root.FrameLabGen.describe(); Object.assign(result, { total: d.platforms.length + d.servers.length, items: [...d.platforms, ...d.servers.map((s) => ({ server: s.name, live: s.live, tools: s.tools }))] }); logs.push(`${result.total} mục`); return; }
      const got = act.kind === 'tool' ? (() => { const all = root.FrameLabTools.describe(text(act.query)); return { total: all.length, items: all.slice(0, Number(act.limit) || 60) }; })()
        : act.kind === 'pixel' ? (() => { const w = Forms.plain(act.query).split(/\s+/).filter(Boolean); const all = root.FrameLabPxList.filter((x) => w.every((q) => Forms.plain(`${x.id} ${x.name} ${x.group}`).includes(q))); return { total: all.length, items: all.slice(0, Number(act.limit) || 80).map((x) => ({ id: x.id, name: x.name, group: x.group })) }; })()
          : Forms.catalog(act.kind, act.query, Number(act.limit) || 60);
      if (!got) { fail('kind phải là template, kho, trade, style, shot, form, tool, pixel, platform guide, handbook, skill, channel, character, recipe hoặc cost'); return; }
      Object.assign(result, got);
      logs.push(`${got.total} mục`);
      return;
    }
    if (t === 'gen_media' || t === 'mcp_call' || t === 'learn_style') {
      const Gen = root.FrameLabGen;
      const files = (list) => { if (list.length) result.media = list.map((m) => ({ id: m.id, name: m.name, type: m.type, duration: m.duration })); };
      if (t === 'learn_style') {
        const m = act.mediaId ? state.mediaLibrary.find((x) => x.id === act.mediaId && x.type === 'image') : null;
        if (!act.url && !m) { fail('Cần url của trang web hoặc mediaId của một ảnh'); return; }
        const st = await Gen.asJob(() => Gen.learnStyle({ url: act.url ? text(act.url) : '', file: m && m.filePath, name: text(act.name) }));
        Object.assign(result, { style: st.id, pal: st.pal, look: st.look });
        logs.push(`Đã lưu phong cách "${st.name}", dùng style: "${st.id}"`);
        return;
      }
      const who = h.who || 'Agent';
      if (t === 'gen_media') {
        const platform = Gen.checkGen(act);
        note('Chờ bạn cho phép trong FrameLab');
        if (!await Gen.askGen({ ...act, platform, secs: Number(act.secs || act.duration) || 0 }, who)) { fail('Người dùng không cho phép. Dùng cách khác hoặc hỏi lại họ trong đoạn chat'); return; }
        note('Đang tạo');
        const list = await Gen.asJob(() => Gen.make({ ...act, platform, images: act.images, secs: Number(act.secs || act.duration) || 0 }));
        files(list);
        const what = { video: 'video', image: 'ảnh', audio: 'âm thanh' }[list[0].type];
        // Nhiều bản: trả ảnh ghép để chọn, chưa đặt bản nào lên dòng thời gian
        if (list.length > 1 && !list.chain && Number(act.takes) > 1) {
          const sheet = await root.FrameLabLab.sheetOfItems(list);
          if (sheet) { result.sheet = sheet; artifacts.snapshots.push(sheet); }
          logs.push(`Đã tạo ${list.length} bản, xem sheet rồi đặt bản ưng nhất bằng add_clip {mediaId}`);
          return;
        }
        history();
        if (list.chain) list.forEach((m, i) => { const last = i && state.clips.find((c) => c.id === state.selectedClipId); put(m, i ? { ...act, after: undefined, before: undefined, start: last.start + last.duration, track: last.track } : act, h, false, `đoạn ${i + 1}`); });
        else put(list[0], act, h, false, what);
        return;
      }
      const s = Gen.findSrv(act.server);
      if (!act.tool) { fail('Cần tool: tên công cụ của máy chủ'); return; }
      note('Chờ bạn cho phép trong FrameLab');
      if (!await Gen.askMcp(s, text(act.tool), act.args, who)) { fail('Người dùng không cho phép. Dùng cách khác hoặc hỏi lại họ trong đoạn chat'); return; }
      const r = await Gen.asJob(() => Gen.callMcp(s.id, text(act.tool), act.args || {}));
      files(r.items);
      if (r.text) result.text = r.text.slice(0, 8000);
      logs.push(r.items.length ? `${s.name}: nhận ${r.items.length} tệp` : `${s.name}: ${r.text.replace(/\s+/g, ' ').slice(0, 300) || 'đã chạy xong'}`);
      if (r.items.length && (act.addToTimeline || act.start !== undefined || act.after !== undefined)) { history(); put(r.items[0], act, h, false, 'tệp'); }
      return;
    }
    if (t === 'run_tool') {
      // Bảng do người dùng tự bấm (nền tảng tính tiền, máy chủ, xưởng cảnh) có lệnh riêng, không chạy vòng qua đây
      const tool = root.FrameLabTools.TOOLS.find((x) => x.id === text(act.tool));
      if (tool && tool.hand) { fail(`Mục "${tool.name}" không chạy bằng run_tool. Dùng gen_media, mcp_call, learn_style, create_scene hoặc make_video`); return; }
      if (act.clipId) { const c = state.clips.find((x) => x.id === act.clipId); if (!c) { fail('Không tìm thấy clip'); return; } state.selectedClipId = c.id; if (state.currentTime < c.start || state.currentTime >= c.start + c.duration) state.currentTime = c.start + Math.min(0.2, c.duration / 2); }
      if (act.time !== undefined) state.currentTime = Math.max(0, Number(act.time) || 0);
      const had = new Set(state.mediaLibrary.map((m) => m.id));
      logs.push(await root.FrameLabTools.call(text(act.tool), act.options || {}, act.action || 'run', act.region || null, { gate: () => (ctx.review ? ctx.review.why(act, h.jobId || '') : 'Chưa xuất: cần xem lại và hỏi người dùng trước').replace('export_video', text(act.tool)), outDir: h.bridgeDir ? `${h.bridgeDir}/exports` : '' }));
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
        if (form) state.project.form = form.id;
        if (!Studio.canWrite()) { fail('App chưa gắn AI nên không tự lập phân cảnh. Hãy gửi scenes do bạn viết'); return; }
        if (!text(act.brief).trim()) { fail('Cần brief: chủ đề và ý chính'); return; }
        plan = await Studio.plan({ form: form ? form.id : '', brief: text(act.brief), style: act.style, secs: act.secs, voice: Boolean(act.voice) }, run2);
      }
      const voice = !act.voice ? '' : (/^(free|api|mimvox):/.test(act.voice) ? act.voice : `free:${act.voice === true || !/Neural|gtts/.test(act.voice) ? 'vi-VN-HoaiMyNeural' : act.voice}`);
      const r = await Studio.film(plan, { voice, music: act.music !== false, subs: act.subs !== false }, run2);
      if (r.bad.length) notes.push(...r.bad);
      Object.assign(result, { start: r.start, secs: r.secs, scenes: plan.scenes.map((s) => ({ kind: s.kind, tpl: s.tpl, secs: s.secs })) });
      logs.push(`Đã dựng ${plan.scenes.length} cảnh, ${r.secs}s`);
      return;
    }
    if (h.baked && t === 'create_scene') {
      Object.assign(result, h.baked.extra);
      artifacts.snapshots.push(...h.baked.snapshots);
      history();
      put(h.baked.item, act, h, h.baked.o.clear, `cảnh`);
      return;
    }
    const target = act.clipId || act.where || act.index !== undefined ? Edit.targets(state, act)[0] : (t === 'update_scene' ? state.clips.find((c) => c.id === state.selectedClipId) : null);
    const old = target ? Studio.sceneOf(target) : null;
    if ((t === 'update_scene' || (t === 'review_scene' && target)) && !old) { fail(target ? 'Clip này không phải cảnh của Xưởng cảnh' : 'Không tìm thấy cảnh cần sửa'); return; }
    const o = await build(act, t === 'review_scene' && old && !act.html && !act.template && !act.values && !act.brief && !act.ask ? { ...old } : old, note).catch((err) => {
      // Chỉ xem lại cảnh có sẵn: không cần nội dung mới
      if (t === 'review_scene' && old) return Studio.revive(old);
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
    put(item, act, h, o.clear, 'cảnh');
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
      cong_cu: `# Công cụ cho run_tool {tool, options, action}\n${row(root.FrameLabTools.describe(), (t) => JSON.stringify(t))}`,
      guide: guide()
    };
  }
  root.FrameLabBridgeScene = { TYPES, run, prebake, guide, files };
})(typeof window !== 'undefined' ? window : globalThis);
