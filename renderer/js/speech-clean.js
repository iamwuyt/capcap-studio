/* FrameLab Studio - Tìm chỗ nói vấp, nói lại và câu bỏ dở từ mốc từng từ. Không chạm giao diện.
   Ý tưởng từ Herk Edit Kit và Ghost Editor (MIT); luật cho tiếng Việt do FrameLab viết */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabSpeech = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const norm = (w) => String(w || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  // Lặp một từ trong tiếng Việt thường là từ láy ("từ từ", "luôn luôn"), chỉ chắc là vấp với các từ nối
  const GLUE = new Set('thì là và mà cái nó tôi mình em anh chị của cho với để khi nếu vì nên còn rồi các những một trong ở được bị sẽ đã đang này đó kia the a an i to and of in is it we you he she they that this so but'.split(' '));
  const r2 = (v) => Math.round(v * 100) / 100;

  function sentences(words, gap = 0.6) {
    const out = [];
    let cur = [];
    words.forEach((w, i) => {
      cur.push(i);
      const next = words[i + 1];
      if (!next || /[.!?…]["”']?$/.test(w.word) || next.start - w.end > gap) { out.push(cur); cur = []; }
    });
    return out;
  }
  // Tỉ lệ giống nhau theo dãy từ chung dài nhất
  function alike(a, b) {
    if (!a.length || !b.length) return 0;
    let prev = new Array(b.length + 1).fill(0);
    for (const x of a) { const row = [0]; b.forEach((y, j) => { row.push(x === y ? prev[j] + 1 : Math.max(prev[j + 1], row[j])); }); prev = row; }
    return (2 * prev[b.length]) / (a.length + b.length);
  }
  // Trả [{ kind: 'vap' | 'noi-lai' | 'bo-do', from, to, text, keep, on }]
  function find(list) {
    const words = (list || []).filter((w) => norm(w.word) && Number(w.end) > Number(w.start)).sort((a, b) => a.start - b.start);
    const key = words.map((w) => norm(w.word));
    const out = [];
    const gone = new Array(words.length).fill(false);
    const add = (kind, i, j, on, keep) => {
      if (j <= i || gone.slice(i, j).some(Boolean)) return;
      for (let k = i; k < j; k++) gone[k] = true;
      // Cắt tới đúng đầu chữ được giữ lại để không hụt tiếng
      const to = words[j] ? Math.max(words[j - 1].end, words[j].start - 0.04) : words[j - 1].end;
      out.push({ kind, from: r2(Math.max(0, words[i].start - 0.02)), to: r2(Math.min(to, words[j - 1].end + 1.2)), text: words.slice(i, j).map((w) => w.word).join(' '), keep: keep || '', on });
    };
    // Nói lại cả câu: giữ lần sau
    const sen = sentences(words);
    const toks = sen.map((s) => s.map((i) => key[i]));
    for (let a = 0; a < sen.length; a++) {
      if (gone[sen[a][0]]) continue;
      for (let b = Math.min(sen.length - 1, a + 3); b > a; b--) {
        const [x, y] = [toks[a], toks[b]];
        if (words[sen[b][0]].start - words[sen[a][0]].start > 45) continue;
        if (x.length >= 4 && y.length >= 4 && alike(x, y) >= 0.74) { add('noi-lai', sen[a][0], sen[b][0], true, words.slice(sen[b][0], sen[b][sen[b].length - 1] + 1).map((w) => w.word).join(' ')); break; }
        // Câu bỏ dở: vài từ đầu trùng với đầu câu kế tiếp
        if (b === a + 1 && x.length >= 2 && x.length <= 6 && y.length > x.length && x.every((t, k) => t === y[k])) { add('bo-do', sen[a][0], sen[b][0], true, words.slice(sen[b][0], sen[b][0] + x.length + 3).map((w) => w.word).join(' ')); break; }
      }
    }
    // Vấp: một cụm 1 đến 5 từ lặp lại ngay sau nó
    for (let i = 0; i < words.length; i++) {
      if (gone[i]) continue;
      for (let n = 5; n >= 1; n--) {
        let r = 1;
        while (i + (r + 1) * n <= words.length && key.slice(i, i + n).join(' ') === key.slice(i + r * n, i + (r + 1) * n).join(' ') && words[i + r * n].start - words[i + r * n - 1].end < 1.2) r++;
        if (r < 2) continue;
        const wait = words[i + n].start - words[i + n - 1].end;
        // Câu láy kiểu "đi đi lại lại" bỏ qua; một từ thì phải là từ nối, có ngắt hoặc lặp từ ba lần
        const sure = n >= 2 || wait > 0.22 || GLUE.has(key[i]);
        if (sure || r >= 3) add('vap', i, i + (r - 1) * n, sure, words.slice(i + (r - 1) * n, i + r * n + 2).map((w) => w.word).join(' '));
        i += r * n - 1;
        break;
      }
    }
    return out.sort((a, b) => a.from - b.from);
  }
  return { find, sentences, alike };
});
