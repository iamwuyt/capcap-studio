/* Thanh điều khiển nổi khi ghi màn hình */
(() => {
  const $ = (id) => document.getElementById(id);
  let open = false;

  const setOpen = (v) => { open = v; document.body.classList.toggle('open', v); $('swap').classList.toggle('on', v); window.recAPI.resizeBar(v); };

  window.recAPI.onState((s) => {
    $('time').textContent = s.text;
    document.body.classList.toggle('paused', Boolean(s.paused));
    $('pauseIcon').setAttribute('d', s.paused ? 'M8 5l11 7-11 7z' : 'M8 5v14M16 5v14');
    $('cam').classList.toggle('on', Boolean(s.webcam));
  });

  async function showSources() {
    setOpen(true);
    const box = $('list');
    box.textContent = '';
    const region = document.createElement('button');
    region.className = 'region';
    region.textContent = 'Chọn vùng';
    region.addEventListener('click', async () => {
      setOpen(false);
      const r = await window.recAPI.pickRegion();
      if (r) window.recAPI.control({ act: 'switch', sourceId: r.sourceId, crop: r.crop });
    });
    box.appendChild(region);
    for (const s of await window.recAPI.listSources()) {
      const b = document.createElement('button');
      const img = document.createElement('img');
      const name = document.createElement('span');
      img.src = s.thumbnail;
      name.textContent = s.name;
      b.append(img, name);
      b.addEventListener('click', () => { setOpen(false); window.recAPI.control({ act: 'switch', sourceId: s.id }); });
      box.appendChild(b);
    }
  }

  $('swap').addEventListener('click', () => (open ? setOpen(false) : showSources()));
  for (const id of ['pause', 'cam', 'stop']) $(id).addEventListener('click', () => window.recAPI.control({ act: id }));
})();
