// FrameLab Gemini Task Live Folder Bridge v1.1
// Enables real-time remote control and live visual co-editing between
// Gemini Task and FrameLab Desktop via <FrameLab Projects>/connect-bridge.
// Agent Pill 3 states:
//   - Gray (idle): no active task
//   - Green (editing): Gemini Task is actively editing
//   - Red (paused): user clicked Agent to stop OR interacted with timeline (auto-resumes after 10s idle)

(function (global) {
  function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)));
  }

  // Chỉ báo thuộc tính khác mặc định để trạng thái gọn
  function extraOf(c) {
    const o = {};
    const put = (k, v, d) => { if (v !== undefined && v !== null && v !== '' && v !== d) o[k] = v; };
    put('scale', c.scale, 100); put('posX', c.posX, 0); put('posY', c.posY, 0); put('rotation', c.rotation, 0); put('opacity', c.opacity, 100);
    put('blendMode', c.blendMode, 'normal'); put('strength', c.strength, 100); put('lut', c.lutName); put('motion', c.mg && c.mg.tpl); put('fadeIn', c.fadeIn, 0); put('fadeOut', c.fadeOut, 0);
    if (c.keyframes && c.keyframes.length) o.keyframes = c.keyframes.length;
    if (c.keys) o.keys = Object.fromEntries(Object.entries(c.keys).map(([k, l]) => [k, l.length]));
    if (c.cut) o.cut = c.cut;
    if (c.speedRamp && c.speedRamp !== 'none') o.speedRamp = c.speedRamp;
    if (c.cam !== undefined) o.cam = c.cam + 1;
    if (c.behindPerson) o.behindPerson = true;
    if (c.cutMask) o.cutMask = { kind: c.cutMask.kind, feather: c.cutMask.feather, invert: c.cutMask.invert, moc: (c.cutMask.kf || c.cutMask.p || []).length };
    if (c.art) o.art = { kind: c.art.kind, style: c.art.style };
    if (c.stabilize) o.stabilize = (c.stab && c.stab.mode) || 'mid';
    return o;
  }

  function buildStateSnapshot(ctx) {
    const { state, $, getTotalDuration } = ctx;
    const isHomeOpen = Boolean($ && $('homeScreen') && $('homeScreen').classList.contains('open'));
    const clips = (state.clips || []).map((c) => ({
      id: c.id,
      track: c.track,
      type: c.type,
      name: c.name || '',
      mediaId: c.mediaId || '',
      filePath: c.filePath || '',
      start: Number((Number(c.start) || 0).toFixed(3)),
      duration: Number((Number(c.duration) || 0).toFixed(3)),
      trimStart: Number((Number(c.trimStart) || 0).toFixed(3)),
      speed: Number(c.speed || 1),
      volumeDb: c.volumeDb !== undefined ? Number(c.volumeDb) : 0,
      disabled: Boolean(c.disabled),
      text: c.text !== undefined ? String(c.text) : undefined,
      fontFamily: c.fontFamily || undefined,
      fontSize: c.fontSize !== undefined ? Number(c.fontSize) : undefined,
      captionAnim: c.captionAnim || undefined,
      color: c.color || undefined,
      yPos: c.yPos !== undefined ? Number(c.yPos) : undefined,
      filter: c.filter || c.filterPreset || undefined,
      effect: c.effect || undefined,
      transition: c.transition || undefined,
      ...extraOf(c)
    }));
    const mediaLibrary = (state.mediaLibrary || []).map((m) => ({
      id: m.id,
      name: m.name || '',
      type: m.type || '',
      filePath: m.filePath || '',
      duration: Number((Number(m.duration) || 0).toFixed(3)),
      width: m.width || 0,
      height: m.height || 0,
      hasAudio: Boolean(m.hasAudio)
    }));

    return {
      screen: isHomeOpen ? 'home' : 'editor',
      project: {
        name: (state.project && state.project.name) || 'FrameLab',
        ratio: (state.project && state.project.ratio) || '9:16',
        fps: (state.project && state.project.fps) || 30,
        filePath: state.currentProjectFilePath || ''
      },
      currentTime: Number((Number(state.currentTime) || 0).toFixed(3)),
      totalDuration: Number((typeof getTotalDuration === 'function' ? getTotalDuration() : 0).toFixed(3)),
      isPlaying: Boolean(state.isPlaying),
      selectedClipId: state.selectedClipId || null,
      // Chỗ người dùng vừa chỉ trên khung hình: "chỗ này" trong câu họ nói là nó
      pointed: state.pointed || undefined,
      clipCount: clips.length,
      mediaCount: mediaLibrary.length,
      mediaLibrary,
      clips
    };
  }

  function describeAction(act) {
    if (!act || !act.type) return 'Thao tác không xác định';
    const t = String(act.type).toLowerCase();
    const map = {
      ping: 'Kiểm tra kết nối FrameLab',
      create_project: `Tạo dự án mới "${act.name || 'FrameLab'}"`,
      open_project: `Mở dự án "${act.name || act.filePath || ''}"`,
      save_project: 'Lưu dự án hiện tại',
      import_media: `Nhập tệp "${String(act.filePath || '').split(/[\\/]/).pop() || 'media'}"`,
      add_clip: act.asset || act.effect || act.filter ? `Thêm "${String(act.asset || act.effect || act.filter).slice(0, 28)}"` : `Chèn clip lên ${act.track || 'V1'}`,
      update_clip: `Cập nhật clip ${act.clipId || act.track || ''}`,
      delete_clip: act.clearTrack ? `Xóa toàn bộ track ${act.clearTrack}` : `Xóa clip ${act.clipId || ''}`,
      batch_captions: `Chèn ${Array.isArray(act.captions) ? act.captions.length : 0} dòng phụ đề lên T1`,
      seek: `Chuyển đầu phát tới ${Number(act.time || 0).toFixed(1)}s`,
      play: 'Phát xem trước',
      pause: 'Tạm dừng xem trước',
      select_clip: `Chọn clip ${act.clipId || ''}`,
      capture_snapshot: 'Chụp khung hình xem trước',
      vision_feedback: 'Phân tích khung hình trực quan cho Gemini',
      export_video: 'Xuất video bằng FFmpeg',
      trim_silence: 'Cắt khoảng lặng tự động',
      add_text: `Thêm chữ "${String(act.text || '').slice(0, 24)}"`,
      style_all_text: 'Định dạng toàn bộ phụ đề T1',
      add_bgm: 'Chèn nhạc nền vào A1',
      update_audio: 'Chỉnh thông số âm thanh',
      apply_filter: 'Áp bộ lọc màu lên V1',
      apply_effect: 'Áp hiệu ứng lên V1',
      apply_transition: 'Gắn hiệu ứng chuyển tiếp V1',
      set_speed: `Chỉnh tốc độ ${act.speed || 1}x`,
      cut_range: `Cắt đoạn ${act.start || 0}s - ${act.end || 0}s`,
      set_ratio: `Đổi tỷ lệ ${act.ratio || '9:16'}`,
      search_assets: `Tìm "${String(act.query || '').slice(0, 24)}" trong kho`,
      split_clip: 'Tách clip',
      duplicate_clip: 'Nhân đôi clip',
      replace_media: 'Thay nguồn clip',
      remove_range: `Bỏ đoạn ${act.start || 0}s - ${act.end || 0}s`,
      arrange: `Sắp xếp ${act.track || 'V1'}`,
      undo: 'Hoàn tác',
      review_video: 'Xem lại bản dựng',
      snap_to_beat: 'Khớp chỗ cắt theo nhịp',
      create_scene: 'Tạo cảnh chuyển động',
      update_scene: 'Sửa cảnh',
      review_scene: 'Xem thử cảnh',
      make_video: 'Dựng cả video',
      list_extras: 'Tra tab Mở rộng',
      lab: { js: 'Chạy mã trong phòng AI', ffmpeg: 'Chạy FFmpeg trong phòng AI', import: 'Đưa tệp vào dự án' }[act.op] || 'Làm trong phòng AI',
      view_media: 'Xem tư liệu',
      review_draft: 'Xem bản nháp có tiếng',
      job: 'Việc chạy nền',
      reserve: 'Giữ chỗ trên dòng thời gian',
      release: 'Thôi giữ chỗ',
      variant: 'Đổi bản dựng',
      compare_variants: 'So các bản dựng',
      channel: 'Chọn kênh',
      save_recipe: 'Lưu công thức',
      apply_recipe: 'Dựng theo công thức',
      learn_sample: 'Học video mẫu',
      apply_sample: 'Dựng theo video mẫu',
      swarm: 'Chia việc cho subagent',
      lessons: act.propose ? 'Đề xuất cải thiện' : act.note ? 'Ghi kinh nghiệm' : 'Đọc kinh nghiệm',
      run_tool: `Chạy công cụ ${act.tool || ''}`
    };
    return map[t] || `Thực thi ${t}`;
  }

  // ===== Danh mục cho Agent: nhận mã, tên tiếng Việt hoặc từ khóa =====
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const SAME = [[/\b(vay may|whip pan|whip|lia may|quet may)\b/g, 'lia may mo'], [/\b(zoom giat|zoom punch|punch in)\b/g, 'dap can canh'], [/\b(giat|shake)\b/g, 'rung'], [/\b(fade in|fade out|crossfade|cross fade)\b/g, 'fade'], [/\b(flash)\b/g, 'chop'], [/\b(spin)\b/g, 'xoay'], [/\b(glitch)\b/g, 'nhieu'], [/\b(light leak)\b/g, 'ro sang']];
  const LOOKS = { transition: ['VIDEO_TRANSITIONS', 'chuyển tiếp'], effect: ['VIDEO_EFFECTS', 'hiệu ứng'], filter: ['COLOR_FILTERS', 'bộ lọc'] };

  function findLook(Catalog, kind, query) {
    const list = (Catalog && Catalog[LOOKS[kind][0]]) || [];
    const raw = String(query === undefined || query === null ? '' : query).trim();
    const byId = list.find((x) => x.id === raw);
    if (byId) return { hit: byId, near: [] };
    const alias = (q) => SAME.reduce((s, [re, to]) => s.replace(re, to), q);
    const q0 = plain(raw);
    const exact = list.find((x) => plain(x.name) === q0 || plain(x.id) === q0) || (q0 && list.find((x) => plain(x.name) === alias(q0)));
    if (exact) return { hit: exact, near: [] };
    const words = alias(q0).split(' ').filter((w) => w.length > 1);
    const near = list.map((x) => { const hay = ` ${plain(x.name)} ${plain(x.id)} ${plain(x.group)} `; return [words.filter((w) => hay.includes(` ${w} `)).length, x]; })
      .filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, 12).map(([, x]) => x);
    return { hit: null, near: near.length ? near : list.slice(0, 12) };
  }

  // Đổi tên thành mã trước khi áp; không có thì báo kiểu gần nhất thay vì áp bừa
  function resolveLooks(Catalog, act, logs) {
    if (!Catalog) return true;
    const t = String(act.type).toLowerCase();
    const pairs = t === 'apply_transition' ? [['transition', 'transitionId', 'transitionName']] : t === 'apply_effect' ? [['effect', 'effectId', 'effectName']]
      : t === 'apply_filter' ? [['filter', 'filterId', 'filterName']] : ['update_clip', 'duplicate_clip', 'replace_media', 'import_media'].includes(t) || (t === 'add_clip' && (act.mediaId || act.mediaName || act.asset)) ? [['transition', 'transition'], ['effect', 'effect'], ['filter', 'filter']] : [];
    let ok = true;
    for (const [kind, key, nameKey] of pairs) {
      const want = act[key] !== undefined ? act[key] : nameKey && act[nameKey];
      if (want === undefined || want === null) continue;
      const { hit, near } = findLook(Catalog, kind, want);
      if (hit) { act[key] = hit.id; continue; }
      logs.push(`Chưa áp ${LOOKS[kind][1]} vì không có "${want}". Kiểu gần nhất: ${near.map((x) => `${x.id} (${x.name})`).join(', ')}`);
      delete act[key];
      if (nameKey) { delete act[nameKey]; ok = false; }
    }
    return ok;
  }

  const agentGuide = (Catalog) => {
    if (!Catalog) return undefined;
    const pick = (list, ids) => ids.map((id) => list.find((x) => x.id === id)).filter(Boolean).map((x) => `${x.id} = ${x.name}`).join('; ');
    return {
      doc: 'Danh sách lệnh đầy đủ nằm trong HUONG-DAN.md, danh mục tài nguyên trong thư mục kho của cầu nối.',
      nhanh: 'Gộp nhiều thao tác vào một lệnh. Đặt as: "ten" cho clip vừa tạo rồi dùng "$ten" ở các thao tác sau trong cùng lệnh. Mọi thuộc tính của update_clip dùng được ngay trong add_clip, add_text.',
      taiNguyen: 'add_clip {asset: "tên hoặc từ khóa", kind} tìm trong mọi kho rồi tự tải và đặt lên timeline. Xem trước bằng search_assets {query, kind}. fontFamily, captionAnim, motion, lut cũng nhận tên hoặc từ khóa.',
      dungMoiDangVideo: 'Không có cảnh quay vẫn dựng được: create_scene {template, values} hoặc create_scene {html} do bạn viết (đọc XUONG-CANH.md), make_video {scenes} dựng trọn video có giọng đọc, nhạc, run_tool chạy mọi công cụ. Tra bằng list_extras hoặc các tệp mau_canh, phong_cach, cu_may, dang_video, cong_cu trong thư mục kho.',
      nhieuTay: 'Video dài hoặc người dùng muốn nhanh: chia cho tới 10 subagent bằng swarm {op: "open", parts}, mỗi subagent một con trỏ và một phần riêng, chạy cùng lúc. Xem mục NHIỀU SUBAGENT.',
      kinhNghiem: 'Biết dạng video rồi thì gọi lessons {form} trước khi dựng để tránh lỗi người dùng từng sửa. Người dùng góp ý trong đoạn chat thì ghi lại bằng lessons {form, note}.',
      viec: 'Dựng và sửa video ngay trong FrameLab bằng framelab_edit, xuất bằng export_video. Không dựng thay bằng ffmpeg hay công cụ khác, trừ khi người dùng yêu cầu làm ngoài FrameLab.',
      chuyenTiep: `Có ${Catalog.VIDEO_TRANSITIONS.length - 1} kiểu, không chỉ fade/wipeleft/dissolve. Gắn riêng từng chỗ nối: update_clip {clipId của clip đứng sau, transition}. transition nhận mã, tên tiếng Việt hoặc từ khóa; không khớp sẽ trả về các kiểu gần nhất. Hay dùng: ${pick(Catalog.VIDEO_TRANSITIONS, ['t2_whip', 't2_x_m_whipup', 't2_x_m_whipdiag', 'zoomin', 't2_through', 't2_x_m_doublezoom', 't2_slam', 't2_jolt', 't2_x_m_beat', 't2_speed', 't2_burst', 't2_leak', 't2_digital', 'fadewhite', 'fadeblack', 'smoothleft', 't2_defocus', 't2_x_m_cube'])}`,
      hieuUng: `Có ${Catalog.VIDEO_EFFECTS.length - 1} hiệu ứng, dùng update_clip {clipId, effect} theo mã, tên hoặc từ khóa. Hay dùng: ${pick(Catalog.VIDEO_EFFECTS, ['zoom_in', 'zoom_out', 'shake_soft', 'shake_hard', 'm_beatzoom', 'm_stepzoom', 'flash_white', 'glitch_rgb', 'vignette_dark'])}`,
      boLoc: `Có ${Catalog.COLOR_FILTERS.length - 1} bộ lọc màu (Fujifilm, Kodak, điện ảnh, vintage...), dùng update_clip {clipId, filter} theo mã, tên hoặc từ khóa.`,
      lopRieng: 'Kết hợp nhiều hiệu ứng, bộ lọc: add_clip {effect hoặc filter, start, duration, strength 0-100} không kèm mediaId sẽ tạo một lớp riêng phủ lên mọi hình bên dưới; thêm nhiều lớp cùng lúc sẽ chồng lên nhau. Xóa bằng delete_clip.',
      tocDo: 'Speed ramp: thêm nhiều clip cùng nguồn sát nhau, mỗi clip có trimStart, duration và speed riêng (0.2 đến 5).',
      xemLai: 'Dựng xong BẮT BUỘC gọi review_video, tự mở ảnh sheet để xem, sửa lỗi rồi xem lại. Sau đó kể kết quả và hỏi người dùng trong đoạn chat có xuất không. Chỉ khi họ đồng ý mới gửi export_video kèm userSaid là nguyên văn câu trả lời. App chặn export_video nếu thiếu một trong các bước này.',
      khongChu: 'Bản không chữ: delete_clip {clearTrack: "T1"} cho từng track chữ rồi xem lại và xuất với tên khác.'
    };
  };

  const agentNote = (status, sec) => (status === 'paused_manual'
    ? 'Người dùng đã bấm dừng Agent. Vẫn gửi lệnh bằng framelab_edit: lệnh được xếp hàng và tự chạy khi họ bấm lại ô Agent trên thanh tiêu đề. Nhắc họ bấm rồi chờ bằng framelab_result; không chuyển sang dựng ngoài FrameLab.'
    : status === 'paused_timeline'
      ? `Người dùng vừa thao tác trên timeline, Agent tự chạy tiếp sau ${sec} giây. Cứ gửi lệnh bình thường.`
      : 'Sẵn sàng nhận lệnh.');

  // Thao tác chỉ đổi dữ liệu: chưa cần vẽ ngay
  const QUICK = new Set(['add_clip', 'update_clip', 'delete_clip', 'batch_captions', 'add_text', 'split_clip', 'duplicate_clip', 'replace_media', 'remove_range', 'arrange', 'snap_to_beat', 'import_media', 'search_assets', 'ping', 'select_clip', 'apply_filter', 'apply_effect', 'apply_transition', 'update_audio', 'set_speed', 'style_all_text']);

  // fit dùng được ở mọi lệnh: "cover" phủ kín khung, "contain" vừa khung
  function fitClip(ctx, c, fit) {
    if (fit === undefined || !c) return;
    const m = (ctx.state.mediaLibrary || []).find((x) => x.id === c.mediaId);
    c.scale = fit === 'contain' || !fit ? 100 : ctx.coverScale && m && m.width && m.height ? Math.ceil(ctx.coverScale(m) * 10) / 10 : c.scale;
  }

  // Tìm và tải trước tài nguyên của từng lệnh, chạy song song 4 luồng. Lỗi của lệnh nào chỉ dừng lệnh đó
  async function prepareAssets(assets, list, logs, onStep) {
    const out = list.map(() => ({ set: {} }));
    if (!assets) return out;
    const near = (q, kind) => { const l = kind ? assets.near(q, kind) : []; return l.length ? `. Gần nhất: ${l.join(', ')}` : ''; };
    const jobs = [];
    const job = (i, fn) => jobs.push(async () => { try { await fn(); } catch (err) { out[i].error = String((err && err.message) || err); } });
    if (list.some((a) => a && (a.asset || a.lut))) await assets.refresh();
    list.forEach((a, i) => {
      if (!a || !a.type) return;
      const t = String(a.type).toLowerCase();
      if (a.asset !== undefined && ['add_clip', 'replace_media'].includes(t)) {
        const kind = a.kind || (/^A/.test(a.track || '') ? ['music', 'sfx', 'media'] : ['media', 'sticker', 'overlay', 'bg', 'motion', 'music', 'sfx', 'effect', 'transition', 'photo', 'video']);
        const row = assets.pick(a.asset, kind, a);
        if (!row) { out[i].error = `Không có tài nguyên "${a.asset}"${near(a.asset, kind)}`; return; }
        out[i].row = row;
        // Hiệu ứng, bộ lọc có sẵn trong app thành một lớp riêng; chuyển tiếp thì phải gắn vào clip
        if (row.preset && ['effect', 'filter'].includes(row.kind)) Object.assign(out[i].set, { [row.kind]: row.id });
        else if (row.preset) out[i].error = `"${row.name}" là ${row.kind}, dùng update_clip {${row.kind === 'text_effect' ? 'captionAnim' : row.kind === 'text_motion' ? 'motion' : row.kind}: "${row.id}"}`;
        else if (row.kind === 'font') out[i].error = `"${row.name}" là phông, dùng fontFamily`;
        else if (row.type === 'lut') out[i].error = `"${row.name}" là bộ màu, dùng update_clip {lut: "${row.name}"}`;
        else job(i, async () => { out[i].media = await assets.fetch(row); });
      } else if (t === 'replace_media' && a.filePath && !a.mediaId) job(i, async () => { out[i].media = await assets.file(a.filePath); });
      const from = (v, kind, key) => {
        if (v === undefined || v === null || v === '' || v === false || plain(v) === 'none') return;
        const row = assets.pick(v, kind);
        if (!row) { logs.push(`Không có ${key} "${v}"${near(v, kind)}`); out[i].set[key] = undefined; return; }
        return row;
      };
      const anim = from(a.captionAnim, 'text_effect', 'captionAnim');
      if (anim) out[i].set.captionAnim = anim.id;
      const mo = from(a.motion, 'text_motion', 'motion');
      if (mo) out[i].set.motion = mo.id;
      const font = from(a.fontFamily, 'font', 'fontFamily');
      if (font) { out[i].set.fontFamily = font.id; job(i, () => assets.font(font)); }
      if (Array.isArray(a.captions)) {
        out[i].set.captions = a.captions.map((cap) => {
          const c = { ...cap };
          const f = from(cap && cap.fontFamily, 'font', 'fontFamily'); const e = from(cap && cap.captionAnim, 'text_effect', 'captionAnim');
          if (f) { c.fontFamily = f.id; job(i, () => assets.font(f)); }
          if (e) c.captionAnim = e.id;
          return c;
        });
      }
      if (a.lut !== undefined) {
        if (!a.lut || plain(a.lut) === 'none') Object.assign(out[i].set, { lutPath: '', lutName: '' });
        else {
          const row = assets.rows().filter((r) => r.type === 'lut').find((r) => plain(r.name) === plain(a.lut) || r.id === a.lut) || assets.rows().filter((r) => r.type === 'lut').find((r) => plain(r.name).includes(plain(a.lut)));
          if (!row) logs.push(`Không có bộ màu .cube "${a.lut}" trong Kho chung`);
          else job(i, async () => { Object.assign(out[i].set, await assets.lut(row)); });
        }
      }
    });
    if (jobs.length) {
      if (jobs.length > 1) onStep(0, list.length, `Chuẩn bị ${jobs.length} tài nguyên`, {});
      let n = 0;
      await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => { while (n < jobs.length) await jobs[n++](); }));
    }
    return out;
  }

  // Subagent phải ở đúng lớp được giao, app không tự dời sang lớp khác nếu chỗ đó còn trống
  function stay(state, c, act) {
    const t = String(act.track || '').toUpperCase();
    if (!act.inLane || !c || c.track === t || c.track[0] !== t[0]) return;
    if (!state.clips.some((x) => x !== c && x.track === t && x.start < c.start + c.duration - 0.02 && x.start + x.duration > c.start + 0.02)) c.track = t;
  }

  // Đặt tệp lên timeline đúng kiểu của nó: nhãn dán nhỏ, hiệu ứng phủ kín và lọc nền đen, nhạc xuống lớp tiếng
  function placeMedia(ctx, m, act, row, notes) {
    const { state } = ctx;
    const Edit = global.FrameLabBridgeEdit;
    const kind = row ? row.kind : '';
    let at = Edit.when(state, act, m);
    const over = ['sticker', 'overlay', 'effect', 'motion', 'transition'].includes(kind);
    let track = act.track || null;
    if (at === undefined && (over || kind === 'sfx' || kind === 'music')) at = kind === 'music' && !state.clips.some((c) => c.track === 'A1') ? 0 : state.currentTime;
    if (kind === 'transition' && act.start === undefined) {
      const cuts = state.clips.filter((c) => c.track === 'V1' && c.start > 0.05).map((c) => c.start);
      if (cuts.length) at = Math.max(0, cuts.reduce((p, c) => (Math.abs(c - at) < Math.abs(p - at) ? c : p)) - m.duration / 2);
    }
    const long = Number(act.duration) || (Number(act.end) ? Number(act.end) - (at || 0) : 0) || m.duration;
    if (!track && over && ctx.freeOverlayTrack) track = ctx.freeOverlayTrack(at, long);
    if (!track && m.type === 'audio' && ctx.findFreeTrack) track = ctx.findFreeTrack('A', at || 0, act.end === 'video' ? Edit.videoEnd(state) - (at || 0) : long);
    if (!track && at === undefined) track = 'V1';
    ctx.addMediaToTimeline(m.id, at === undefined ? null : at, track, Boolean(act.inLane));
    const c = (state.clips || []).find((x) => x.id === state.selectedClipId);
    if (!c) return null;
    const cover = ctx.coverScale && m.width && m.height && m.type !== 'audio' ? ctx.coverScale(m) : 100;
    if (kind === 'sticker') c.scale = /^l_/.test(row.id) ? 55 : 30;
    if (['effect', 'transition'].includes(kind)) { c.scale = cover; if (!m.hasAlpha) c.blendMode = 'screen'; }
    if (act.fit === 'cover' || act.fit === true || (act.fit === undefined && kind === 'bg')) c.scale = cover; else if (act.fit === 'contain') c.scale = 100;
    Edit.apply(state, c, { ...act, start: undefined, after: undefined, before: undefined, effect: row && row.kind === 'effect' ? undefined : act.effect }, notes, true);
    stay(state, c, act);
    return c;
  }

  async function executeBridgeActions(ctx, actions, options = {}) {
    const {
      $, state, api, Pro,
      pushHistory, addMediaItems, addMediaToTimeline, addTextClip,
      loadProjectIntoEditor, createNewProjectAndEnter, saveCurrentProjectSilently,
      togglePlay, getTotalDuration, getExportDimensions,
      renderTimeline, renderMediaPanel, renderInspector, renderPreview, showToast,
      aiEditorExecuteActions
    } = ctx;

    const Edit = global.FrameLabBridgeEdit;
    const assets = ctx.assets || null;
    const list = Array.isArray(actions) ? actions : [];
    const logs = [];
    const results = [];
    const artifacts = { snapshots: [], exports: [] };
    // Cả loạt lệnh chỉ dành khoảng 1,5 giây cho con trỏ và nhịp nghỉ, dù có bao nhiêu thao tác
    const paced = options.stepDelayMs !== undefined && options.stepDelayMs !== null;
    const stepDelayMs = paced ? Math.max(0, Number(options.stepDelayMs) || 0) : Math.min(220, Math.round(1500 / Math.max(1, list.length)));
    const onStep = typeof options.onStep === 'function' ? options.onStep : () => {};

    const beforeClipsSnapshot = JSON.parse(JSON.stringify(state.clips || []));
    let historySaved = false;
    const ensureHistory = () => {
      if (!historySaved && typeof pushHistory === 'function') {
        pushHistory(`${options.agent || 'Gemini'} Agent`);
        historySaved = true;
      }
    };

    const refreshAll = () => {
      if (typeof renderTimeline === 'function') renderTimeline();
      if (typeof renderMediaPanel === 'function') renderMediaPanel();
      if (typeof renderInspector === 'function') renderInspector();
      if (typeof renderPreview === 'function') renderPreview();
    };

    // Tên đặt bằng "as" dùng lại được ở các thao tác sau: "$ten", "$last" là clip vừa tạo
    const refs = new Map();
    const real = (v) => (typeof v === 'string' && v.startsWith('$') ? refs.get(v.slice(1)) || v : v);
    const unref = (a) => { ['clipId', 'after', 'before'].forEach((k) => { if (a[k] !== undefined) a[k] = real(a[k]); }); ['clipIds', 'order'].forEach((k) => { if (Array.isArray(a[k])) a[k] = a[k].map(real); }); };

    // Tra tên và tải mọi tài nguyên của cả loạt cùng lúc trước khi dựng
    const ready = options.ready ? options.ready.items : await prepareAssets(assets, list, logs, onStep);
    if (options.ready) logs.push(...options.ready.logs);
    const quiet = ctx.batch || null;
    let drawn = Date.now();
    if (quiet) quiet.begin(`${options.agent || 'Gemini'} Agent`);
    try {
    for (let i = 0; i < list.length; i++) {
      if (!list[i] || !list[i].type) continue;
      if (typeof options.halted === 'function' && options.halted()) { logs.push('Đã dừng'); break; }
      const act = { ...list[i], ...(ready[i] || {}).set };
      const t = String(act.type).toLowerCase();
      unref(act);
      if (quiet) quiet.hold(QUICK.has(t));
      if (typeof options.beforeStep === 'function') {
        await options.beforeStep(i + 1, list.length, act, stepDelayMs);
      }
      onStep(i + 1, list.length, describeAction(act), act);
      const result = { type: t, ok: true };
      results.push(result);
      const logAt = logs.length;
      const had = new Set((state.clips || []).map((c) => c.id));
      const fail = (msg) => { result.ok = false; logs.push(msg); };
      const notes = [];
      const bad = (ready[i] || {}).error;

      const known = !bad && resolveLooks(ctx.Catalog, act, logs);
      const media = (ready[i] || {}).media;

      if (bad) {
        fail(bad);
      } else if (!known) {
        result.ok = false; // đã ghi kiểu gần nhất vào nhật ký
      } else if (t === 'ping') {
        logs.push('Pong: FrameLab đang hoạt động và sẵn sàng nhận lệnh');
      } else if (t === 'create_project') {
        if (typeof createNewProjectAndEnter === 'function') {
          if (state.clips.length > 0 && typeof saveCurrentProjectSilently === 'function') await saveCurrentProjectSilently();
          createNewProjectAndEnter(act.ratio || '9:16');
          if (act.name) {
            state.project.name = String(act.name);
            if ($ && $('projectTitleInput')) $('projectTitleInput').value = state.project.name;
          }
          if (act.fps) state.project.fps = Number(act.fps) || 30;
          if (typeof saveCurrentProjectSilently === 'function') await saveCurrentProjectSilently();
          logs.push(`Đã tạo và mở dự án "${state.project.name}"`);
        }
      } else if (t === 'open_project') {
        let targetPath = act.filePath || '';
        if (!targetPath && act.name && api && api.listRecentProjects) {
          const recents = await api.listRecentProjects().catch(() => []);
          const q = String(act.name).toLowerCase();
          const hit = recents.find((p) => String(p.name || '').toLowerCase() === q || String(p.name || '').toLowerCase().includes(q));
          if (hit) targetPath = hit.filePath;
        }
        if (targetPath && api && api.openProjectByPath) {
          const opened = await api.openProjectByPath(targetPath);
          if (opened && opened.data && typeof loadProjectIntoEditor === 'function') {
            if (state.clips.length > 0 && typeof saveCurrentProjectSilently === 'function') await saveCurrentProjectSilently();
            loadProjectIntoEditor(opened.data, opened.filePath, opened);
            logs.push(`Đã mở dự án "${state.project.name}"`);
          } else {
            fail(`Không thể mở dự án tại ${targetPath}`);
          }
        } else {
          fail('Không tìm thấy dự án khớp yêu cầu');
        }
      } else if (t === 'save_project') {
        if (typeof saveCurrentProjectSilently === 'function') {
          const saved = await saveCurrentProjectSilently();
          logs.push(saved && saved.filePath ? `Đã lưu dự án tại ${saved.filePath}` : 'Đã lưu dự án');
        }
      } else if (t === 'import_media') {
        const fp = String(act.filePath || '').trim();
        if (!fp) {
          fail('Bỏ qua import_media vì thiếu filePath');
        } else if (api && api.bridgeProbeFile) {
          const probed = await api.bridgeProbeFile(fp);
          if (!probed || !probed.ok) {
            fail(`Không tìm thấy tệp media: ${fp}`);
          } else {
            const addedItems = typeof addMediaItems === 'function' ? addMediaItems([probed]) : [];
            const item = addedItems[0];
            logs.push(`Đã nhập media "${probed.name}" vào Kho dự án`);
            if (item && act.addToTimeline !== false && typeof addMediaToTimeline === 'function') {
              const at = Edit.when(state, act, item);
              addMediaToTimeline(item.id, at === undefined ? null : at, act.track || null);
              const created = (state.clips || []).find((c) => c.id === state.selectedClipId);
              if (created) { fitClip(ctx, created, act.fit); Edit.apply(state, created, { ...act, start: undefined }, notes, true); }
              logs.push(`Đã đặt "${probed.name}" lên dòng thời gian`);
            }
          }
        }
      } else if (t === 'search_assets') {
        if (!assets) fail('Chưa sẵn sàng tìm tài nguyên');
        else {
          const found = await assets.search(act);
          if (found.error) fail(found.error);
          else { Object.assign(result, found); logs.push(`Tìm "${act.query || ''}": ${found.total} mục`); }
        }
      } else if (t === 'add_clip' && (act.effect || act.filter) && !act.mediaId && !act.mediaName && !media) {
        // Lớp hiệu ứng hoặc bộ lọc riêng, chồng được nhiều lớp
        const kind = act.effect ? 'effect' : 'filter';
        const { hit, near } = findLook(ctx.Catalog, kind, act[kind]);
        if (!hit || !ctx.addLook) fail(`Chưa thêm lớp vì không có "${act[kind]}". Kiểu gần nhất: ${near.map((q) => `${q.id} (${q.name})`).join(', ')}`);
        else {
          const c = ctx.addLook(kind, hit.id, (Edit.when(state, act, null) ?? null) !== null ? { start: Edit.when(state, act, null), duration: Number(act.duration) || (act.end === 'video' ? Edit.videoEnd(state) - Edit.when(state, act, null) : Number(act.end) - Edit.when(state, act, null)) || 3 } : null);
          if (c) Edit.apply(state, c, { ...act, effect: undefined, filter: undefined, start: undefined, end: undefined, duration: undefined }, notes, true);
          logs.push(c ? `Đã thêm lớp ${kind === 'effect' ? 'hiệu ứng' : 'bộ lọc'} ${hit.name} trên ${c.track}, ${c.start}s dài ${c.duration}s` : 'Chưa có video để thêm lớp');
        }
      } else if (t === 'add_clip') {
        const item = media || (act.mediaId && (state.mediaLibrary || []).find((m) => m.id === act.mediaId))
          || (act.mediaName && (state.mediaLibrary || []).find((m) => String(m.name || '').toLowerCase().includes(String(act.mediaName).toLowerCase())));
        if (item && typeof addMediaToTimeline === 'function') {
          const c = placeMedia(ctx, item, act, (ready[i] || {}).row, notes);
          logs.push(`Đã chèn "${item.name}" lên ${c ? c.track : (act.track || 'V1')}${c ? ` tại ${Edit.r3(c.start)}s, dài ${Edit.r3(c.duration)}s` : ''}`);
        } else fail('Không tìm thấy media trong kho để chèn clip');
      } else if (t === 'split_clip') {
        const at = Edit.targets(state, act);
        const cuts = Array.isArray(act.times) ? act.times.map(Number) : act.time !== undefined ? [Number(act.time)] : [];
        ensureHistory();
        let n = 0;
        at.forEach((c) => {
          const marks = act.every ? Array.from({ length: Math.min(500, Math.ceil(c.duration / Math.max(0.1, Number(act.every)))) }, (_, k) => c.start + (k + 1) * Math.max(0.1, Number(act.every))) : cuts;
          [...marks].sort((x, y) => y - x).forEach((m) => { if (Edit.splitAt(state, c, m)) n += 1; });
        });
        if (n) logs.push(`Đã tách ${n} chỗ`); else fail(at.length ? 'Mốc tách không nằm trong clip' : 'Không tìm thấy clip cần tách');
      } else if (t === 'duplicate_clip') {
        const at = Edit.targets(state, act);
        if (!at.length) fail('Không tìm thấy clip cần nhân đôi');
        else {
          ensureHistory();
          at.forEach((c) => {
            const copy = { ...JSON.parse(JSON.stringify(c)), id: Edit.newId(c) };
            if (act.start === undefined && !act.after) copy.start = Edit.r3(Edit.end(c));
            Edit.apply(state, copy, act, notes, false);
            state.clips.push(copy);
            state.selectedClipId = copy.id;
          });
          logs.push(`Đã nhân đôi ${at.length} clip`);
        }
      } else if (t === 'replace_media') {
        const at = Edit.targets(state, act).filter((c) => c.mediaId);
        const item = media || (state.mediaLibrary || []).find((m) => m.id === act.mediaId);
        if (!at.length || !item) fail(item ? 'Không tìm thấy clip cần thay' : 'Không tìm thấy tệp thay thế');
        else {
          ensureHistory();
          at.forEach((c) => {
            if ((item.type === 'audio') !== (c.type === 'audio')) return notes.push(`Không thay ${c.type} bằng ${item.type}`);
            Object.assign(c, { mediaId: item.id, name: item.name, filePath: item.filePath, type: item.type, hasAudio: item.hasAudio, sourceDuration: item.duration, trimStart: 0 });
            delete c.stab;
            Edit.apply(state, c, act, notes, false);
          });
          logs.push(`Đã thay nguồn ${at.length} clip bằng "${item.name}"`);
        }
      } else if (t === 'remove_range') {
        const from = Number(act.start) || 0;
        const to = Number(act.end) || 0;
        if (to <= from) fail('remove_range cần start nhỏ hơn end');
        else { ensureHistory(); const n = Edit.removeRange(state, from, to, act); logs.push(`Đã bỏ đoạn ${from}s - ${to}s (${n} clip)${act.ripple === false ? '' : ' và dồn phần sau lên'}`); }
      } else if (t === 'arrange') {
        ensureHistory();
        const n = Edit.closeGaps(state, act.track || 'V1', act.order, Number(act.gap) || 0);
        if (n) logs.push(`Đã xếp sát ${n} clip trên ${act.track || 'V1'}`); else fail(`${act.track || 'V1'} chưa có clip`);
      } else if (t === 'snap_to_beat') {
        const b = ctx.review ? await ctx.review.beats() : { beats: [] };
        if (!b.clip) fail('Chưa có nhạc để khớp nhịp');
        else if (b.beats.length < 3) fail('Không dò được nhịp của bài nhạc này');
        else { ensureHistory(); const n = global.FrameLabReview.snapCuts(state, b.beats, Math.min(1, Number(act.maxShift) || 0.35)); logs.push(n ? `Đã dời ${n} chỗ cắt về đúng nhịp` : 'Các chỗ cắt đã đúng nhịp hoặc nhịp ở quá xa'); }
      } else if (t === 'review_video') {
        if (!ctx.review) fail('Chưa sẵn sàng xem lại');
        else if (!state.clips.length) fail('Chưa có gì để xem lại');
        else {
          const rep = await ctx.review.run({ job: options.jobId || '', onStep: (n, all) => onStep(i + 1, list.length, `Xem lại bản dựng ${n}/${all}`, act) });
          Object.assign(result, { summary: rep.summary, issues: rep.issues, music: rep.music, sheet: rep.sheet, next: rep.issues.some((x) => x.level === 'loi') ? 'Tự mở ảnh sheet để xem, sửa các mục level "loi" (gửi fix hoặc cách khác), rồi review_video lại.' : 'Tự mở ảnh sheet để xem nội dung, chính tả, chủ thể. Ổn thì kể ngắn gọn cho người dùng và hỏi trong đoạn chat có xuất không. Chưa được xuất khi họ chưa trả lời.' });
          if (rep.sheet) artifacts.snapshots.push(rep.sheet);
          logs.push(rep.summary);
        }
      } else if (global.FrameLabBridgeScene && global.FrameLabBridgeScene.TYPES.has(t)) {
        // Tab Mở rộng: cảnh, dựng cả video, công cụ. Báo tiến độ lên thanh của Agent
        try {
          await global.FrameLabBridgeScene.run(t, act, { ctx, bridgeDir: options.bridgeDir, result, logs, notes, artifacts, fail, history: ensureHistory, note: (m) => onStep(i + 1, list.length, m, act), baked: (ready[i] || {}).scene, who: options.agent, session: options.session || options.agent || 'Gemini', jobId: list.length === 1 ? options.jobId : '' });
        } catch (err) { fail(String((err && err.message) || err)); }
      } else if (t === 'undo') {
        if (ctx.undo) { ctx.undo(); logs.push('Đã hoàn tác lần sửa trước'); } else fail('Không hoàn tác được');
      } else if (t === 'update_clip') {
        const targets = Edit.targets(state, act);
        if (targets.length > 0) {
          ensureHistory();
          targets.forEach((c) => { fitClip(ctx, c, act.fit); Edit.apply(state, c, act, notes, false); });
          state.selectedClipId = targets[0].id;
          logs.push(`Đã cập nhật ${targets.length} clip`);
        } else {
          fail('Không tìm thấy clip cần cập nhật');
        }
      } else if (t === 'delete_clip') {
        ensureHistory();
        const before = state.clips.length;
        const goner = act.clearTrack ? state.clips.filter((c) => c.track === act.clearTrack) : Edit.targets(state, act);
        state.clips = state.clips.filter((c) => !goner.includes(c));
        // Xóa rồi dồn: phần sau trên cùng lớp lùi lên đúng bằng đoạn vừa bỏ
        if (act.ripple) goner.sort((a, b) => b.start - a.start).forEach((x) => state.clips.forEach((c) => { if (c.track === x.track && c.start >= Edit.end(x) - 0.02) c.start = Math.max(0, Edit.r3(c.start - x.duration)); }));
        if (state.selectedClipId && !state.clips.some((c) => c.id === state.selectedClipId)) {
          state.selectedClipId = null;
        }
        if (before === state.clips.length) fail('Không tìm thấy clip cần xóa'); else logs.push(`Đã xóa ${before - state.clips.length} clip`);
      } else if (t === 'batch_captions') {
        const captions = Array.isArray(act.captions) ? act.captions : [];
        if (captions.length > 0 && typeof addTextClip === 'function') {
          ensureHistory();
          if (act.clearExisting) {
            state.clips = state.clips.filter((c) => c.track !== 'T1');
          }
          const preset = Pro && Pro.QUICK_TEXT_PRESETS
            ? Pro.QUICK_TEXT_PRESETS.find((p) => p.id === act.preset)
            : null;
          for (const cap of captions) {
            if (!cap || !String(cap.text || '').trim()) continue;
            const startSec = Math.max(0, Number(cap.start) || 0);
            const dur = Math.max(0.2, Number(cap.duration) || 2);
            const fontId = cap.fontFamily || act.fontFamily || (preset && preset.fontFamily) || null;
            addTextClip(String(cap.text).trim(), startSec, dur, fontId);
            const added = (state.clips || []).find((c) => c.id === state.selectedClipId);
            if (added) {
              added.caption = true;
              Edit.apply(state, added, { ...act, ...cap, text: undefined, start: undefined, duration: undefined, captions: undefined, clearExisting: undefined, captionAnim: undefined }, notes, true);
              if (cap.captionAnim || act.captionAnim || (preset && preset.captionAnim)) {
                added.captionAnim = cap.captionAnim || act.captionAnim || preset.captionAnim;
                added.karaoke = added.captionAnim === 'karaoke';
              }
              if (cap.fontSize || act.fontSize || (preset && preset.fontSize)) {
                added.fontSize = Number(cap.fontSize || act.fontSize || preset.fontSize);
              }
              if (cap.color || act.color) added.color = cap.color || act.color;
              if (cap.yPos !== undefined || act.yPos !== undefined) {
                added.yPos = Number(cap.yPos !== undefined ? cap.yPos : act.yPos);
              }
              if (preset) {
                added.strokeWidth = preset.strokeWidth;
                added.strokeColor = preset.strokeColor;
              }
            }
          }
          logs.push(`Đã chèn ${captions.length} dòng phụ đề`);
        }
      } else if (t === 'seek') {
        state.currentTime = Math.max(0, Number(act.time) || 0);
        logs.push(`Đã chuyển đầu phát tới ${state.currentTime.toFixed(2)}s`);
      } else if (t === 'play') {
        if (!state.isPlaying && typeof togglePlay === 'function') togglePlay();
        logs.push('Đã bật phát xem trước');
      } else if (t === 'pause') {
        if (state.isPlaying && typeof togglePlay === 'function') togglePlay();
        logs.push('Đã tạm dừng xem trước');
      } else if (t === 'select_clip') {
        const hit = (state.clips || []).find((c) => c.id === act.clipId);
        if (hit) {
          state.selectedClipId = hit.id;
          state.currentTime = Number(hit.start) || 0;
          logs.push(`Đã chọn clip "${hit.name || hit.id}"`);
        }
      } else if (t === 'capture_snapshot') {
        if (act.time !== undefined && act.time !== null) {
          state.currentTime = Math.max(0, Number(act.time));
          if (typeof renderPreview === 'function') renderPreview();
          await waitMs(80);
        }
        const canvas = $ && $('previewCanvas');
        if (canvas && api && api.bridgeSaveSnapshot) {
          const dataUrl = ctx.captureFrame ? ctx.captureFrame('image/jpeg', 0.88) : canvas.toDataURL('image/jpeg', 0.88);
          const snapRes = await api.bridgeSaveSnapshot({
            dataUrl,
            filename: act.filename || `snap_${Date.now()}.jpg`
          });
          if (snapRes && snapRes.ok) {
            artifacts.snapshots.push(snapRes.filePath);
            logs.push(`Đã chụp khung hình tại ${state.currentTime.toFixed(2)}s: ${snapRes.filePath}`);
          } else {
            logs.push('Không chụp được khung hình xem trước');
          }
        }
      } else if (t === 'vision_feedback') {
        if (act.time !== undefined && act.time !== null) {
          state.currentTime = Math.max(0, Number(act.time));
          if (typeof renderPreview === 'function') renderPreview();
          await waitMs(80);
        }
        const canvas = $ && $('previewCanvas');
        const AiAuto = global.FrameLabAiAutomation || null;
        if (canvas && api && api.bridgeSaveVisionFeedback) {
          const dataUrl = ctx.captureFrame ? ctx.captureFrame('image/png') : canvas.toDataURL('image/png');
          const report = AiAuto ? AiAuto.analyzePreviewLayoutForVision(canvas.width, canvas.height, state.renderedLayers, state.clips, state.currentTime) : { time: state.currentTime };
          const vfRes = await api.bridgeSaveVisionFeedback({ dataUrl, report });
          if (vfRes && vfRes.ok) {
            artifacts.snapshots.push(vfRes.imagePath);
            logs.push(`Đã gửi Vision Feedback: ${vfRes.reportPath}`);
          }
        }
      } else if (t === 'export_video') {
        const wait = ctx.review ? ctx.review.why(act, options.jobId || '') : '';
        if (wait) fail(wait);
        else if (api && api.exportTimeline) {
          if (typeof ctx.ensureCaptionFonts === 'function') await ctx.ensureCaptionFonts();
          const EXT = { gif: 'gif', mp3: 'mp3', wav: 'wav', 'mov-trong': 'mov', 'webm-trong': 'webm' };
          const kind = act.format && act.format !== 'mp4' ? String(act.format) : '';
          if (kind && !EXT[kind]) fail(`format chỉ nhận mp4, ${Object.keys(EXT).join(', ')}`);
          else if (!kind && !((p) => p.videoClips.length + p.overlayClips.length + (p.captions || []).length + (p.motionSource || []).length)(ctx.collectExportClips())) {
            fail('Chưa có gì để xuất');
          } else {
            const dims = typeof getExportDimensions === 'function' ? getExportDimensions() : [1080, 1920];
            const baseName = String(act.filename || state.project.name || 'FrameLab-Export').replace(/[\\/:*?"<>|]/g, '_');
            const outPath = `${options.bridgeDir || ''}/exports/${baseName.replace(/\.(mp4|mov|webm|gif|mp3|wav)$/i, '')}.${EXT[kind] || 'mp4'}`;
            const only = kind.endsWith('-trong') && act.onlyLayers !== false && act.onlyLayers !== 'false';
            const job = {
              outputPath: outPath,
              width: Number(act.width) || dims[0],
              height: Number(act.height) || dims[1],
              fps: Number(act.fps) || (state.project && state.project.fps) || 30,
              codec: act.codec || 'libx264',
              crf: Number(act.crf) || 20,
              targetLoudness: Number((state.settings && state.settings.targetLoudness) || -16),
              totalDuration: typeof getTotalDuration === 'function' ? getTotalDuration() : 0,
              kind, noBase: Boolean(kind),
              ...ctx.collectExportClips(),
              ...(only ? { videoClips: [] } : {})
            };
            if (kind === 'mp3' || kind === 'wav') { delete job.motionSource; job.motionClips = []; } else if (ctx.renderMotionClips) job.motionClips = await ctx.renderMotionClips(job);
            // Xuất cũng là một việc nền: có phần trăm và nút dừng ở thanh tiêu đề
            const expRes = ctx.jobs ? await ctx.jobs.start('Xuất video', (j) => { ctx.exporting = j; j.onStop(() => api.cancelExport()); return api.exportTimeline(job); }, { id: options.jobId || '', who: options.agent || 'Gemini' }).done.catch((err) => ({ ok: false, error: err.message })) : await api.exportTimeline(job);
            ctx.exporting = null;
            if (expRes && expRes.ok) {
              artifacts.exports.push(expRes.outputPath);
              logs.push(`Đã xuất video thành công: ${expRes.outputPath}. Giờ đề xuất 2-4 điều nên nhớ cho lần sau bằng lessons {form, propose: ["…"]}`);
            } else {
              fail(`Xuất video không thành công${expRes && expRes.error ? `: ${expRes.error}` : ''}`);
            }
          }
        }
      } else if (typeof aiEditorExecuteActions === 'function') {
        // add_text dùng chung bộ thuộc tính với update_clip nên bộ dựng cũ chỉ cần tạo chữ
        let broke = '';
        const subLogs = await Promise.resolve().then(() => aiEditorExecuteActions([t === 'add_text' ? { ...act, start: Edit.when(state, act, null), ...(Number(act.end) ? { duration: Number(act.end) - (Edit.when(state, act, null) ?? state.currentTime) } : {}) } : act])).catch((err) => { broke = String((err && err.message) || err); return []; });
        if (Array.isArray(subLogs)) logs.push(...subLogs);
        if (t === 'add_text') { const c = (state.clips || []).find((x) => !had.has(x.id)); if (c) Edit.apply(state, c, { ...act, text: undefined, start: undefined, end: undefined, after: undefined, before: undefined, preset: undefined }, notes, true); }
        if (broke) fail(broke); else if (Array.isArray(subLogs) && !subLogs.length) fail(`${t} chưa làm gì, kiểm tra lại timeline`);
      } else {
        fail(`Chưa hỗ trợ lệnh: ${t}`);
      }

      const made = (state.clips || []).filter((c) => !had.has(c.id)).map((c) => c.id);
      if (made.length) { result.created = made; refs.set('last', made[made.length - 1]); if (act.as) refs.set(String(act.as).replace(/^\$/, ''), made[0]); }
      if (act.as) result.as = String(act.as).replace(/^\$/, '');
      logs.push(...notes);
      result.msg = logs.slice(logAt).join(' · ');
      if (options.atomic && !result.ok) {
        state.clips = JSON.parse(JSON.stringify(beforeClipsSnapshot));
        logs.push('Đã trả lại như trước vì có thao tác lỗi');
        results.forEach((r) => { delete r.created; });
        break;
      }
      // Vẽ theo nhịp thay vì sau từng thao tác
      if (!quiet) refreshAll();
      else if (!QUICK.has(t) || Date.now() - drawn > 140) { quiet.hold(false); refreshAll(); drawn = Date.now(); await waitMs(0); }
      if (paced && stepDelayMs > 0 && i < list.length - 1) await waitMs(stepDelayMs);
    }
    } finally {
      if (quiet) quiet.end();
      if (quiet) refreshAll();
    }

    // AI khác đang giữ chỗ vừa bị sửa: trả lại cả loạt
    const clash = ctx.room && options.session && !options.look ? ctx.room.touching(beforeClipsSnapshot, state.clips || [], options.session) : null;
    if (clash) {
      state.clips = JSON.parse(JSON.stringify(beforeClipsSnapshot));
      logs.push(`Đã trả lại như trước: ${clash.agent} đang giữ ${clash.what}. Sửa phần khác hoặc chờ`);
      results.forEach((r) => { if (r.created || !r.ok || !r.items) { r.ok = false; delete r.created; r.msg = logs[logs.length - 1]; } });
      refreshAll();
    }
    const AiAuto = global.FrameLabAiAutomation || null;
    const switchedProject = list.some((a) => a && (/^(create|open)_project$/i.test(String(a.type || '')) || (a.type === 'variant' && a.op !== 'list')));
    const diff = AiAuto && !switchedProject && !options.look ? AiAuto.computeTimelineDiff(beforeClipsSnapshot, state.clips || []) : { changed: false, summary: '' };
    if (diff.changed && typeof ctx.onGeminiDiffReady === 'function') {
      ctx.onGeminiDiffReady(beforeClipsSnapshot, diff, options.agent || 'Gemini');
      if (global.FrameLabLab && global.FrameLabLab.aiEdited) global.FrameLabLab.aiEdited(beforeClipsSnapshot, options.agent || 'Gemini');
    }

    // Thanh Chấp nhận / Hoàn tác đã báo có thay đổi thì không báo thêm lần nữa
    if (!diff.changed && logs.length > 0 && typeof showToast === 'function' && options.silentToast !== true) {
      showToast(`Agent đã thực thi ${logs.length} thao tác`);
    }

    const warnings = diff.changed && Edit ? Edit.check(state) : [];
    return { logs, results, warnings, artifacts, diff, refs: Object.fromEntries(refs) };
  }

  function createAgentController(options = {}) {
    const timelineResumeMs = Math.max(50, Number(options.timelineResumeMs) || 10000);
    const onChange = typeof options.onChange === 'function' ? options.onChange : () => {};

    let status = 'idle'; // 'idle' | 'editing' | 'paused_manual' | 'paused_timeline'
    let resumeAt = 0;
    let resumeTimer = null;
    let tickTimer = null;
    const waiters = [];

    function clearTimers() {
      if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
      resumeAt = 0;
    }

    function flushWaiters() {
      while (waiters.length > 0) {
        const fn = waiters.shift();
        try { fn(); } catch (_) {}
      }
    }

    function getResumeInSec() {
      if (status !== 'paused_timeline' || !resumeAt) return 0;
      return Math.max(0, Math.ceil((resumeAt - Date.now()) / 1000));
    }

    function getVisualState() {
      if (status === 'editing') return 'editing';
      if (status === 'paused_manual' || status === 'paused_timeline') return 'paused';
      return 'idle';
    }

    function notify() {
      onChange({
        status,
        visual: getVisualState(),
        resumeInSec: getResumeInSec()
      });
    }

    function setEditing(isEditing) {
      if (isEditing) {
        if (status === 'idle') {
          status = 'editing';
          notify();
        }
      } else if (status === 'editing') {
        status = 'idle';
        notify();
      }
    }

    function pauseManual() {
      clearTimers();
      status = 'paused_manual';
      notify();
    }

    function pauseByTimelineActivity(hasPendingWork) {
      if (status === 'paused_manual') return;
      clearTimers();
      status = 'paused_timeline';
      resumeAt = Date.now() + timelineResumeMs;
      notify();

      tickTimer = setInterval(() => {
        if (status !== 'paused_timeline') {
          clearTimers();
          return;
        }
        notify();
      }, 1000);

      resumeTimer = setTimeout(() => {
        clearTimers();
        if (status === 'paused_timeline') {
          const shouldEdit = typeof hasPendingWork === 'function' ? Boolean(hasPendingWork()) : Boolean(hasPendingWork);
          status = shouldEdit ? 'editing' : 'idle';
          notify();
          flushWaiters();
        }
      }, timelineResumeMs);
    }

    function resume(hasPendingWork) {
      clearTimers();
      const shouldEdit = typeof hasPendingWork === 'function' ? Boolean(hasPendingWork()) : Boolean(hasPendingWork);
      status = shouldEdit ? 'editing' : 'idle';
      notify();
      flushWaiters();
    }

    function toggleManual(hasPendingWork) {
      if (status === 'paused_manual' || status === 'paused_timeline') {
        resume(hasPendingWork);
        return status;
      }
      pauseManual();
      return status;
    }

    function isPaused() {
      return status === 'paused_manual' || status === 'paused_timeline';
    }

    function waitIfPaused() {
      if (!isPaused()) return Promise.resolve();
      return new Promise((resolve) => {
        waiters.push(resolve);
      });
    }

    function dispose() {
      clearTimers();
      flushWaiters();
    }

    return {
      getStatus: () => status,
      getVisualState,
      getResumeInSec,
      isPaused,
      setEditing,
      pauseManual,
      pauseByTimelineActivity,
      resume,
      toggleManual,
      waitIfPaused,
      dispose
    };
  }

  function init(ctx) {
    const { $, api, showToast } = ctx;
    if (!api || !api.bridgeStart) return null;

    let active = false;
    let bridgeDir = '';
    let publishTimer = null;
    let busy = false;
    let lastStepText = '';
    const queue = [];

    const pillBtn = $ && $('btnConnectBridgeTop');
    const pillLabel = $ && $('connectBridgeLabel');

    let liveBanner = typeof document !== 'undefined' ? document.getElementById('geminiLiveBanner') : null;
    if (!liveBanner && typeof document !== 'undefined') {
      liveBanner = document.createElement('div');
      liveBanner.id = 'geminiLiveBanner';
      liveBanner.className = 'gemini-live-banner';
      liveBanner.innerHTML = '<span class="gemini-live-pulse"></span><span id="geminiLiveText">Agent đang chỉnh trực tiếp...</span>';
      document.body.appendChild(liveBanner);
    }

    // Mỗi Agent một con trỏ riêng; subagent thứ n lấy màu thứ n
    const HUES = ['#22c55e', '#38bdf8', '#f472b6', '#facc15', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171', '#a3e635', '#60a5fa', '#e879f9'];
    const cursors = new Map();
    function cursorOf(key = '') {
      if (typeof document === 'undefined') return null;
      const old = cursors.get(key);
      if (old) return old;
      const used = new Set([...cursors.values()].map((c) => c.hue));
      const hue = key ? HUES.slice(1).find((h) => !used.has(h)) || HUES[1] : HUES[0];
      const el = document.createElement('div');
      if (!key) el.id = 'geminiVirtualCursor';
      el.className = 'gemini-virtual-cursor';
      if (key) el.dataset.worker = key;
      el.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="${hue}" stroke="#0b1220" stroke-width="1.6"><path d="M4 3l7.2 17.5 2.6-6.2 6.2-2.6L4 3z"/></svg><span class="gemini-cursor-tag"${key ? ` style="background:${hue}"` : ' id="geminiCursorTag"'}>Agent</span>`;
      document.body.appendChild(el);
      const c = { el, hue, tag: el.querySelector('.gemini-cursor-tag') };
      cursors.set(key, c);
      return c;
    }
    const virtualCursor = (cursorOf() || {}).el;
    const dropCursor = (key) => { const c = cursors.get(key); if (!c) return; c.el.classList.remove('visible'); cursors.delete(key); setTimeout(() => c.el.remove(), 240); };

    function resolveCursorTarget(act) {
      if (typeof document === 'undefined' || !act) return null;
      const t = String(act.type || '').toLowerCase();
      const centerOf = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 && r.height <= 0) return null;
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      };
      if (act.clipId) {
        const clipEl = document.querySelector(`[data-clip-id="${act.clipId}"]`);
        if (clipEl) return centerOf(clipEl);
      }
      if (t === 'export_video') return centerOf($ && $('btnExportTop'));
      if (t === 'play' || t === 'pause') return centerOf($ && $('btnPlayPause'));
      if (t === 'capture_snapshot' || t === 'capture_cover') return centerOf($ && $('previewCanvas'));
      if (t === 'seek') {
        const ruler = $ && $('timeRuler');
        if (ruler) {
          const r = ruler.getBoundingClientRect();
          const px = Math.min(r.width - 12, Math.max(12, (Number(act.time) || 0) * ((ctx.state && ctx.state.pxPerSec) || 60)));
          return { x: Math.round(r.left + px), y: Math.round(r.top + r.height / 2) };
        }
      }
      const trackName = act.track || ((t === 'add_text' || t === 'batch_captions' || t === 'style_all_text') ? 'T1' : ((t === 'add_bgm' || t === 'update_audio' || t === 'spectral_denoise') ? 'A1' : 'V1'));
      const lane = document.querySelector(`.track-lane[data-track="${trackName}"]`) || document.querySelector('.track-lane');
      if (lane) {
        const r = lane.getBoundingClientRect();
        const sc = $ && $('timelineScroll');
        const startSec = Number(act.start !== undefined ? act.start : ((ctx.state && ctx.state.currentTime) || 0));
        const rawX = r.left + startSec * ((ctx.state && ctx.state.pxPerSec) || 60) + 32;
        const minX = sc ? sc.getBoundingClientRect().left + 24 : r.left + 24;
        const maxX = sc ? sc.getBoundingClientRect().right - 24 : r.right - 24;
        return { x: Math.round(Math.max(minX, Math.min(maxX, rawX))), y: Math.round(r.top + r.height / 2) };
      }
      return centerOf($ && $('previewCanvas'));
    }

    async function moveVirtualCursorTo(act, labelText, ms = 220, key = '') {
      // Lệnh dày quá thì mắt không kịp nhìn, bỏ con trỏ cho nhanh
      const cur = cursorOf(key);
      if (!cur || ms < 45) return;
      const pt = resolveCursorTarget(act);
      if (!pt) return;
      cur.tag.textContent = labelText ? String(labelText).slice(0, 26) : 'Agent';
      cur.el.classList.add('visible');
      cur.el.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
      cur.el.style.transitionDuration = `${ms}ms`;
      await waitMs(ms);
      const ripple = document.createElement('div');
      ripple.className = 'gemini-cursor-ripple';
      ripple.style.left = `${pt.x}px`;
      ripple.style.top = `${pt.y}px`;
      if (key) ripple.style.borderColor = cur.hue;
      document.body.appendChild(ripple);
      setTimeout(() => { try { ripple.remove(); } catch (_) {} }, 460);
    }

    function hideVirtualCursor() {
      if (virtualCursor) virtualCursor.classList.remove('visible');
    }

    const flying = new Map(); // subagent đang chạy: mã -> số lệnh
    const hasPendingWork = () => busy || queue.length > 0 || flying.size > 0;

    function showLiveBanner(text, paused = false) {
      if (!liveBanner) return;
      const textEl = document.getElementById('geminiLiveText');
      if (textEl) textEl.textContent = text;
      liveBanner.classList.toggle('paused', Boolean(paused));
      liveBanner.classList.add('open');
    }

    function hideLiveBanner() {
      if (!liveBanner) return;
      liveBanner.classList.remove('open');
      liveBanner.classList.remove('paused');
    }

    const agentCtrl = createAgentController({
      timelineResumeMs: 10000,
      onChange: ({ status, visual, resumeInSec }) => {
        if (pillBtn) {
          pillBtn.classList.remove('state-idle', 'state-editing', 'state-paused');
          pillBtn.classList.add(`state-${visual}`);
          if (status === 'paused_timeline') {
            pillBtn.title = `Agent tạm dừng do bạn đang thao tác timeline · Tự tiếp tục sau ${resumeInSec}s. Bấm để tiếp tục ngay`;
          } else if (status === 'paused_manual') {
            pillBtn.title = 'Agent đang tạm dừng theo yêu cầu của bạn. Bấm để tiếp tục';
          } else if (status === 'editing') {
            pillBtn.title = 'Agent Gemini Task đang chỉnh sửa trực tiếp. Bấm để dừng ngay';
          } else {
            pillBtn.title = 'Agent Gemini Task đang chờ lệnh. Bấm để khóa tạm thời, chuột phải mở thư mục cầu nối';
          }
        }
        if (pillLabel) pillLabel.textContent = 'Agent';

        if (status === 'paused_timeline' && hasPendingWork()) {
          hideVirtualCursor();
          showLiveBanner(`Agent tạm dừng vì bạn đang thao tác timeline · Tự tiếp tục sau ${resumeInSec}s`, true);
        } else if (status === 'paused_manual' && hasPendingWork()) {
          hideVirtualCursor();
          showLiveBanner('Agent đã dừng theo yêu cầu · Bấm ô Agent để tiếp tục', true);
        } else if (status === 'editing' && lastStepText) {
          showLiveBanner(lastStepText, false);
        } else if (!hasPendingWork()) {
          hideVirtualCursor();
          hideLiveBanner();
        }

        scheduleStatePublish(120);
        if (!agentCtrl.isPaused() && queue.length > 0 && !busy) {
          processQueue();
        }
      }
    });

    function fullState() {
      const snap = buildStateSnapshot(ctx);
      const status = agentCtrl.getStatus();
      snap.resumeInSec = agentCtrl.getResumeInSec();
      // Dừng do người dùng chạm timeline sẽ tự hết, nên không báo ra ngoài là đang tạm dừng
      snap.agentStatus = status === 'paused_timeline' ? 'ready_soon' : status;
      snap.agentVisual = status === 'paused_timeline' ? 'idle' : agentCtrl.getVisualState();
      snap.agentNote = agentNote(status, snap.resumeInSec);
      snap.guide = agentGuide(ctx.Catalog);
      if (ctx.room) { snap.rev = ctx.room.sync(ctx.state); snap.reserved = ctx.room.held(); snap.sessions = ctx.room.sessions(); const crew = ctx.room.crewList(); if (crew.length) snap.swarm = crew; }
      if (ctx.jobs) snap.jobs = ctx.jobs.list().slice(-12);
      if (global.FrameLabLab) Object.assign(snap, global.FrameLabLab.stateOf());
      return snap;
    }

    async function publishStateNow() {
      if (!api || !api.bridgePublishState) return;
      try { await api.bridgePublishState(fullState()); } catch (_) {}
    }

    function scheduleStatePublish(delay = 320) {
      clearTimeout(publishTimer);
      publishTimer = setTimeout(publishStateNow, delay);
    }

    // Subagent chỉ cần thấy phần của mình nên đọc ít chữ hơn
    function stateFor(session) {
      const st = { ...fullState(), guide: undefined };
      const lane = ctx.room && ctx.room.lane(session);
      if (!lane) return st;
      const inLane = (c) => (!lane.tracks.length || lane.tracks.some((t) => c.track === t || (t.length === 1 && String(c.track).startsWith(t)))) && c.start < lane.to && c.start + c.duration > lane.from;
      return { ...st, clips: (st.clips || []).filter(inLane) };
    }

    // Phiên của AI gửi lệnh: Claude, Antigravity có mã riêng; Gemini Task ghi tệp thì chung một phiên theo tên
    function whoOf(payload) {
      const clean = global.FrameLabRoom ? global.FrameLabRoom.nameOf : (v, d) => v || d;
      const agent = clean(payload && payload.agent, 'Gemini');
      const session = String((payload && payload.session) || agent).replace(/[^\w .-]/g, '').slice(0, 40) || agent;
      const worker = payload && payload.worker && global.FrameLabRoom ? clean(payload.worker, '') : '';
      const key = worker ? global.FrameLabRoom.crewId(worker) : '';
      if (ctx.room) ctx.room.meet(key || session, key ? worker : agent);
      return { agent, session: key || session, worker: key ? worker : '' };
    }
    const BACK = new Set(['lab', 'view_media', 'review_draft', 'gen_media', 'learn_sample']);
    // Việc không đụng dòng thời gian thì chạy ngoài hàng đợi; trả true nếu đã nhận
    function runAside({ id, payload }) {
      const actions = Array.isArray(payload && payload.actions) ? payload.actions : (payload && payload.type ? [payload] : []);
      const first = actions[0] || {};
      const who = whoOf(payload);
      const write = (result, extra = {}) => api.bridgeWriteResult(id, { ok: true, failed: result.ok ? 0 : 1, results: [result], logs: [result.msg || ''], look: payload && payload.look ? true : undefined, artifacts: { snapshots: [], exports: [] }, ...extra }).then(() => scheduleStatePublish(60));
      if (actions.length !== 1) return false;
      if (first.type === 'job' && ctx.jobs) {
        const list = ctx.jobs.list();
        const j = first.id ? list.find((x) => x.id === first.id) : null;
        const done = first.op === 'stop' ? ctx.jobs.stop(first.id) : null;
        write(first.id && !j ? { type: 'job', ok: false, msg: `Không có việc ${first.id}` } : { type: 'job', ok: true, msg: done === null ? '' : done ? 'Đã dừng' : 'Việc này đã xong từ trước', jobs: j ? [ctx.jobs.row(ctx.jobs.get(j.id))] : list });
        return true;
      }
      if (!payload || !payload.background || !ctx.jobs || !BACK.has(first.type) || (first.type === 'lab' && first.op === 'import')) return false;
      const job = ctx.jobs.start(describeAction(first), (j) => global.FrameLabLab.aside({ ...first }, { job: j, who: who.agent, ctx }), { id, who: who.agent });
      scheduleStatePublish(30);
      job.done.then((r) => write({ type: first.type, ok: true, ...r }), (err) => write({ type: first.type, ok: false, msg: err.message, ...(job.extra || {}) }));
      return true;
    }

    // ===== NHIỀU SUBAGENT CÙNG LÚC =====
    // Tìm tệp, tải, quay cảnh, đưa con trỏ tới chỗ làm: mỗi subagent tự chạy song song.
    // Chỉ lúc ghi vào dòng thời gian mới lần lượt, mỗi lượt vài phần nghìn giây, nên không giẫm lên nhau
    const LEAD_ONLY = new Set(['export_video', 'create_project', 'open_project', 'variant', 'undo', 'set_ratio', 'make_video']);
    const chains = new Map();
    function crewBanner() {
      const l = ctx.room.crewList();
      const at = [...flying.keys()].length;
      lastStepText = `${at} Agent đang dựng${l.length ? ` · xong ${l.filter((x) => x.state === 'xong').length}/${l.length}` : ''}`;
      if (!agentCtrl.isPaused()) showLiveBanner(lastStepText, false);
    }
    function rest() {
      if (busy || queue.length || flying.size) return;
      lastStepText = '';
      hideVirtualCursor();
      if (!agentCtrl.isPaused()) { agentCtrl.setEditing(false); hideLiveBanner(); }
    }
    async function crewJob(job, who) {
      const { id, payload } = job;
      const from = Date.now();
      const { room } = ctx;
      const actions = room.dress(who.session, (Array.isArray(payload.actions) ? payload.actions : payload.type ? [payload] : []).filter((a) => a && a.type));
      const barred = actions.find((a) => LEAD_ONLY.has(String(a.type).toLowerCase()) || (a.type === 'swarm' && a.op !== 'done' && a.op !== 'status'));
      if (barred) throw new Error(`Subagent không dùng ${barred.type}. Để Agent điều phối làm sau khi mọi phần đã xong`);
      await agentCtrl.waitIfPaused();
      agentCtrl.setEditing(true);
      crewBanner();
      const early = room.refuse(ctx.state, { session: who.session, rev: payload.rev, actions });
      if (early) return { ok: false, stale: true, error: early, stateSummary: stateFor(who.session) };
      const logs = [];
      const say = (m) => { const c = cursors.get(who.session); if (c) c.tag.textContent = `${who.worker} · ${m}`.slice(0, 40); };
      const walk = async () => {
        const seen = actions.filter((a) => !['swarm', 'lessons', 'search_assets', 'list_extras'].includes(a.type)).slice(0, 6);
        for (const a of seen) { if (agentCtrl.isPaused()) return; await moveVirtualCursorTo(a, `${who.worker} · ${describeAction(a)}`.slice(0, 40), Math.min(260, 1300 / seen.length), who.session); }
      };
      const Scene = global.FrameLabBridgeScene;
      const heavy = async () => {
        const items = await prepareAssets(ctx.assets, actions, logs, () => {});
        await Promise.all(actions.map(async (a, i) => {
          if (String(a.type).toLowerCase() !== 'create_scene' || items[i].error || !Scene || !Scene.prebake) return;
          try { say('Quay cảnh'); items[i].scene = await Scene.prebake(a, ctx); } catch (err) { items[i].error = String((err && err.message) || err); }
        }));
        return items;
      };
      // Chỉ xem và tra cứu thì không giữ lượt của ai
      if (actions.length && actions.every((a) => ['review_scene', 'list_extras', 'search_assets', 'lessons', 'swarm', 'ping'].includes(String(a.type).toLowerCase()))) {
        const [res] = await Promise.all([executeBridgeActions({ ...ctx, batch: null, renderTimeline: null, renderMediaPanel: null, renderInspector: null, renderPreview: null }, actions, { look: true, stepDelayMs: 0, jobId: id, agent: who.agent, session: who.session, silentToast: true }), walk()]);
        return { ok: true, failed: res.results.filter((x) => !x.ok).length, logs: res.logs, results: res.results, artifacts: res.artifacts, look: payload.look ? true : undefined, stateSummary: { rev: room.rev() } };
      }
      const [items] = await Promise.all([heavy(), walk()]);
      await agentCtrl.waitIfPaused();
      return room.enter(who.session, async () => {
        const no = room.refuse(ctx.state, { session: who.session, rev: payload.rev, actions });
        if (no) return { ok: false, stale: true, error: no, stateSummary: stateFor(who.session) };
        agentCtrl.setEditing(true);
        const res = await executeBridgeActions(ctx, actions, { stepDelayMs: 0, atomic: Boolean(payload.atomic), jobId: id, bridgeDir: job.bridgeDir || bridgeDir, agent: who.agent, session: who.session, ready: { items, logs }, silentToast: true, onStep: (_i, _n, desc) => say(desc) });
        room.sync(ctx.state, who.session);
        room.crewDid(who.session, { edit: res.diff && res.diff.changed });
        return { ok: true, failed: res.results.filter((x) => !x.ok).length, logs: res.logs, results: res.results, refs: res.refs, warnings: res.warnings, tookMs: Date.now() - from, artifacts: res.artifacts, look: payload.look ? true : undefined, stateSummary: stateFor(who.session) };
      });
    }
    function takeCrew(job) {
      if (!job.payload || !job.payload.worker || !ctx.room) return false;
      const who = whoOf(job.payload);
      if (!who.worker) return false;
      if (!flying.has(who.session) && flying.size >= global.FrameLabRoom.MOST) { api.bridgeWriteResult(job.id, { ok: false, error: `Đang có ${global.FrameLabRoom.MOST} subagent chạy, chờ một phần xong rồi gửi lại` }); return true; }
      flying.set(who.session, (flying.get(who.session) || 0) + 1);
      cursorOf(who.session);
      const last = chains.get(who.session) || Promise.resolve();
      const run = last.then(() => crewJob(job, who)).catch((err) => ({ ok: false, error: String((err && err.message) || err) })).then((r) => api.bridgeWriteResult(job.id, { ...r, worker: who.worker })).catch(() => {}).then(() => {
        const n = flying.get(who.session) - 1;
        if (n > 0) flying.set(who.session, n); else { flying.delete(who.session); chains.delete(who.session); setTimeout(() => { if (!flying.has(who.session)) dropCursor(who.session); }, 1200); }
        if (flying.size) crewBanner(); else publishAssets();
        scheduleStatePublish(60);
        rest();
      });
      chains.set(who.session, run);
      return true;
    }

    async function processQueue() {
      if (busy || queue.length === 0) return;
      if (agentCtrl.isPaused()) return;
      busy = true;
      agentCtrl.setEditing(true);

      while (queue.length > 0) {
        await agentCtrl.waitIfPaused();
        agentCtrl.setEditing(true);
        const job = queue.shift();
        const { id, payload } = job;
        const actions = Array.isArray(payload && payload.actions)
          ? payload.actions
          : (payload && payload.type ? [payload] : []);
        lastStepText = (payload && payload.label) || 'Agent đang chỉnh trực tiếp...';
        showLiveBanner(lastStepText, false);

        const from = Date.now();
        const who = whoOf(payload);
        const room = ctx.room;
        const runIt = async () => {
          // Dựa trên bản cũ thì trả bản mới cho AI tự làm lại, không sửa chồng lên việc của người khác
          const no = room ? room.refuse(ctx.state, { session: who.session, rev: payload && payload.rev, actions }) : '';
          if (no) { await api.bridgeWriteResult(id, { ok: false, stale: true, error: no, stateSummary: { ...fullState(), guide: undefined } }); return; }
          const res = await executeBridgeActions(ctx, actions, {
            stepDelayMs: payload && payload.stepDelayMs,
            atomic: Boolean(payload && payload.atomic),
            jobId: id,
            bridgeDir: job.bridgeDir || bridgeDir,
            agent: who.agent,
            session: who.session,
            beforeStep: async (_idx, _total, act, ms) => {
              // Người dùng chen vào giữa chừng thì trả lại giao diện và mốc hoàn tác riêng cho họ
              if (agentCtrl.isPaused()) { if (ctx.batch) ctx.batch.end(); if (typeof ctx.renderTimeline === 'function') ctx.renderTimeline(); await agentCtrl.waitIfPaused(); if (ctx.batch) ctx.batch.begin('Agent'); }
              agentCtrl.setEditing(true);
              await moveVirtualCursorTo(act, describeAction(act), ms);
            },
            onStep: (idx, total, desc) => {
              lastStepText = `Agent đang edit · ${idx}/${total}: ${desc}`;
              if (!agentCtrl.isPaused()) showLiveBanner(lastStepText, false);
            }
          });
          if (room) room.sync(ctx.state, who.session);
          const stateSummary = fullState();
          await api.bridgePublishState(stateSummary);
          await api.bridgeWriteResult(id, {
            ok: true,
            look: payload && payload.look ? true : undefined,
            failed: res.results.filter((r) => !r.ok).length,
            logs: res.logs,
            results: res.results,
            refs: res.refs,
            warnings: res.warnings,
            tookMs: Date.now() - from,
            artifacts: res.artifacts,
            stateSummary: { ...stateSummary, guide: undefined }
          });
          publishAssets();
        };
        try {
          if (room) await room.enter(who.session, runIt); else await runIt();
        } catch (err) {
          await api.bridgeWriteResult(id, {
            ok: false,
            error: String((err && err.message) || err || 'Lỗi thực thi lệnh Agent')
          });
        }
      }

      busy = false;
      if (flying.size) { hideVirtualCursor(); crewBanner(); }
      rest();
    }

    // Danh mục tài nguyên thành tệp chữ trong thư mục cầu nối; chỉ ghi phần thay đổi
    const written = new Map();
    let assetTimer = null;
    function publishAssets(delay = 1500) {
      if (!ctx.assets || !api.bridgePublishAssets) return;
      clearTimeout(assetTimer);
      assetTimer = setTimeout(async () => {
        const all = { ...ctx.assets.text(), ...(global.FrameLabBridgeScene ? global.FrameLabBridgeScene.files() : {}) };
        const fresh = Object.fromEntries(Object.entries(all).filter(([k, v]) => written.get(k) !== v));
        if (!Object.keys(fresh).length) return;
        const res = await api.bridgePublishAssets(fresh).catch(() => null);
        if (res && res.ok) Object.entries(fresh).forEach(([k, v]) => written.set(k, v));
      }, delay);
    }

    async function start() {
      const res = await api.bridgeStart();
      active = Boolean(res && res.active);
      bridgeDir = (res && res.bridgeDir) || '';
      await publishStateNow();
      if (ctx.assets) ctx.assets.refresh(true).then(() => publishAssets());
      return res;
    }

    async function stop() {
      const res = await api.bridgeStop();
      active = false;
      agentCtrl.pauseManual();
      return res;
    }

    api.onBridgeCommand((cmdJob) => {
      if (runAside(cmdJob) || takeCrew(cmdJob)) return;
      queue.push(cmdJob);
      if (agentCtrl.isPaused()) {
        if (agentCtrl.getStatus() === 'paused_timeline') {
          showLiveBanner(`Agent tạm dừng vì bạn đang thao tác timeline · Tự tiếp tục sau ${agentCtrl.getResumeInSec()}s`, true);
        } else {
          showLiveBanner('Agent đã dừng theo yêu cầu · Bấm ô Agent để tiếp tục', true);
        }
        return;
      }
      processQueue();
    });

    // Detect real user interaction inside the timeline panel -> turn dot RED and auto-resume after 10s idle
    if (typeof document !== 'undefined') {
      const timelinePanel = document.querySelector('.timeline-panel');
      if (timelinePanel) {
        const handleTimelineUserAction = (e) => {
          if (e && e.isTrusted === false) return;
          agentCtrl.pauseByTimelineActivity(hasPendingWork);
        };
        ['pointerdown', 'wheel', 'dragstart', 'drop', 'keydown'].forEach((evtName) => {
          timelinePanel.addEventListener(evtName, handleTimelineUserAction, { capture: true, passive: true });
        });
      }
    }

    if (pillBtn) {
      pillBtn.addEventListener('click', async (e) => {
        if (e.shiftKey && bridgeDir && api.openInExplorer) {
          api.openInExplorer(bridgeDir);
          return;
        }
        const nextStatus = agentCtrl.toggleManual(hasPendingWork);
        if (nextStatus === 'paused_manual') {
          if (typeof showToast === 'function') showToast('Đã dừng Agent · Bấm lại ô Agent để tiếp tục');
        } else {
          if (!active) await start();
          if (typeof showToast === 'function') showToast(hasPendingWork() ? 'Agent đang tiếp tục chỉnh sửa' : 'Agent đã sẵn sàng nhận lệnh');
          if (queue.length > 0 && !busy) processQueue();
        }
      });
      pillBtn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (bridgeDir && api.openInExplorer) {
          api.openInExplorer(bridgeDir);
        }
      });
    }

    // Auto-start folder watcher silently (pill remains GRAY / idle until Gemini Task starts editing)
    start().catch(() => {});

    return {
      start,
      stop,
      publishStateNow,
      publishAssets,
      scheduleStatePublish,
      getBridgeDir: () => bridgeDir,
      isActive: () => active,
      getAgentStatus: () => agentCtrl.getStatus(),
      pauseManual: () => agentCtrl.pauseManual(),
      resume: () => agentCtrl.resume(hasPendingWork)
    };
  }

  const exported = {
    init,
    createAgentController,
    buildStateSnapshot,
    executeBridgeActions,
    stay,
    describeAction
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  global.FrameLabConnectBridge = exported;
})(typeof window !== 'undefined' ? window : globalThis);
