/* Her sayfada çalışır: araç araması ve son açılan araçlar. */
(function () {
  const ARACLAR = globalThis.ARACLAR;
  const oku = (k) => { try { const d = JSON.parse(localStorage.getItem(k)); return Array.isArray(d) ? d.filter((s) => ARACLAR.some((a) => a.slug === s)) : []; } catch { return []; } };
  const yaz = (k, d) => { try { localStorage.setItem(k, JSON.stringify(d)); } catch { /* gizli pencerede kayıt kapalı olabilir */ } };

  // --- Arama ---------------------------------------------------------------
  const sade = (m) => m.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const dizin = ARACLAR.map((a) => ({ a, ad: sade(`${a.sekme} ${a.baslik}`), hepsi: sade(`${a.sekme} ${a.baslik} ${a.soru} ${a.anahtar} ${a.kategori.ad}`) }));
  function ara(m) {
    const p = sade(m).split(/\s+/).filter(Boolean);
    if (!p.length) return dizin.map((d) => d.a);
    return dizin.filter((d) => p.every((x) => d.hepsi.includes(x))).sort((x, y) => p.every((k) => y.ad.includes(k)) - p.every((k) => x.ad.includes(k))).map((d) => d.a);
  }
  function baglan(giris, liste, bosken) {
    let secili = -1;
    const sec = (i) => {
      const s = liste.querySelectorAll('a');
      secili = s.length ? (i + s.length) % s.length : -1;
      s.forEach((x, n) => x.setAttribute('aria-selected', n === secili));
      if (s[secili]) { giris.setAttribute('aria-activedescendant', s[secili].id); s[secili].scrollIntoView({ block: 'nearest' }); } else giris.removeAttribute('aria-activedescendant');
    };
    const ciz = () => {
      const goster = bosken || giris.value.trim();
      liste.hidden = !goster; giris.setAttribute('aria-expanded', !!goster);
      if (!goster) return;
      const r = ara(giris.value);
      liste.replaceChildren(...(r.length ? r.map((a, i) => {
        const l = document.createElement('a'), b = document.createElement('b'), s = document.createElement('span'), k = document.createElement('small');
        l.href = `${a.slug}.html`; l.id = `${liste.id}-${i}`; l.className = a.kategori.renk; l.tabIndex = -1; l.setAttribute('role', 'option');
        b.textContent = a.baslik; s.textContent = a.soru; k.textContent = a.kategori.ad; l.append(b, s, k); return l;
      }) : [Object.assign(document.createElement('p'), { textContent: `"${giris.value.trim()}" ile eşleşen araç yok. Daha kısa bir sözcük deneyin.` })]));
      sec(r.length ? 0 : -1);
    };
    giris.addEventListener('input', ciz);
    giris.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sec(secili + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sec(secili - 1); }
      else if (e.key === 'Enter') { const h = liste.querySelectorAll('a')[secili]; if (h && !liste.hidden) { e.preventDefault(); location.href = h.href; } }
      else if (e.key === 'Escape' && !bosken && giris.value) { e.preventDefault(); giris.value = ''; ciz(); }
    });
    return ciz;
  }
  const pencere = document.getElementById('arama'), giris = document.getElementById('arama-giris');
  const ciz = baglan(giris, document.getElementById('arama-liste'), true);
  const acilirlar = [...document.querySelectorAll('.acilir')], kapat = () => acilirlar.forEach((d) => { d.open = false; });
  const ac = () => { document.getElementById('yan').classList.remove('acik'); document.getElementById('perde').hidden = true; kapat(); giris.value = ''; ciz(); pencere.showModal(); giris.focus(); };
  document.querySelectorAll('[data-ara]').forEach((b) => b.addEventListener('click', ac));
  pencere.addEventListener('click', (e) => { if (e.target === pencere) pencere.close(); });
  document.getElementById('arama-kapat').addEventListener('click', () => pencere.close());
  const evGiris = document.getElementById('ev-giris');
  if (evGiris) {
    baglan(evGiris, document.getElementById('ev-liste'), false);
    // Ara düğmesi ilk sonuca götürür; kutu boşsa yazmaya çağırır
    document.getElementById('ev-dugme').addEventListener('click', () => { const h = document.querySelector('#ev-liste a'); if (h && evGiris.value.trim()) location.href = h.href; else evGiris.focus(); });
  }
  document.addEventListener('keydown', (e) => {
    const yaziyor = e.target.closest?.('input, select, textarea, [contenteditable]');
    if (e.key === '/' && !yaziyor) { e.preventDefault(); if (!pencere.open) ac(); }
  });

  // Menü başlıkları: açık bırakılanlar sonraki sayfada da açık kalır
  const basliklar = [...document.querySelectorAll('.yan details')];
  let acik = [];
  try { const d = JSON.parse(localStorage.getItem('menu')); if (Array.isArray(d)) acik = d; } catch { /* kayıt yok */ }
  basliklar.forEach((d) => { if (acik.includes(d.dataset.kategori)) d.open = true; });
  requestAnimationFrame(() => document.documentElement.classList.add('hazir'));
  basliklar.forEach((d) => d.querySelector('summary').addEventListener('click', () => setTimeout(() => yaz('menu', basliklar.filter((x) => x.open).map((x) => x.dataset.kategori)))));

  // Tarihe bağlı rakamlar ziyaret gününe göre yenilenir
  document.querySelectorAll('[data-rakam]').forEach((el) => {
    const [deger, ad] = ARACLAR.find((t) => t.slug === el.dataset.rakam).rakam();
    el.querySelector('b').textContent = deger; el.querySelector('.ad').textContent = ad;
  });

  // Oran tablolarında bugün geçerli olan satır
  const bugun = globalThis.BICIM.bugun();
  document.querySelectorAll('[data-donem]').forEach((t) => {
    const s = [...t.querySelectorAll('[data-bas]')].filter((x) => bugun.startsWith(x.dataset.bas) || x.dataset.bas <= bugun).sort((a, b) => b.dataset.bas.localeCompare(a.dataset.bas))[0];
    if (!s) return;
    // Sütun grafiğinde değer niteliklerde, tabloda hücrelerde durur
    const [ad, deger] = s.dataset.ad ? [s.dataset.ad, s.dataset.deger] : s.cells.length === 2 ? [s.cells[0].textContent.trim(), s.cells[1].textContent.trim()] : [];
    const ozet = t.closest('.oran-kart')?.querySelector('.oran-simdi');
    if (ozet && ad) {
      ozet.querySelector('b').textContent = deger;
      ozet.querySelector('span').textContent = /^\d{2}\.\d{2}\.\d{4}/.test(ad) ? `${ad.slice(0, 10)} gününden beri${ad.slice(10)}` : ad;
      ozet.hidden = false;
    }
    s.classList.add('simdi');
    if (s.cells) s.cells[0].append(Object.assign(document.createElement('em'), { className: 'isaret', textContent: 'şu an' }));
    else t.scrollLeft = s.offsetLeft - t.offsetLeft - (t.clientWidth - s.offsetWidth) / 2;
  });

  // --- Tema ve telefonda menü --------------------------------------------------
  const kok = document.documentElement, tema = document.getElementById('tema');
  const temaYaz = () => { const k = kok.dataset.tema === 'koyu'; tema.setAttribute('aria-pressed', k); };
  tema.addEventListener('click', () => {
    if (kok.dataset.tema === 'koyu') delete kok.dataset.tema; else kok.dataset.tema = 'koyu';
    try { localStorage.setItem('tema', kok.dataset.tema ?? 'acik'); } catch { /* kayıt kapalı */ }
    temaYaz();
  });
  temaYaz();
  const yan = document.getElementById('yan'), perde = document.getElementById('perde'), menuAc = document.getElementById('menu-ac');
  const menu = (acikMi) => { yan.classList.toggle('acik', acikMi); perde.hidden = !acikMi; menuAc.setAttribute('aria-expanded', acikMi); if (acikMi) yan.querySelector('a').focus(); };
  menuAc.addEventListener('click', () => menu(true));
  perde.addEventListener('click', () => menu(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && yan.classList.contains('acik')) { menu(false); menuAc.focus(); } });
  // Üst menü listeleri: biri açılınca öteki kapanır; dışına basınca ya da Esc ile hepsi kapanır
  acilirlar.forEach((d) => d.addEventListener('toggle', () => { if (d.open) acilirlar.forEach((x) => { if (x !== d) x.open = false; }); }));
  document.addEventListener('click', (e) => { if (!e.target.closest('.acilir')) kapat(); });
  document.addEventListener('keydown', (e) => { const d = acilirlar.find((x) => x.open); if (e.key === 'Escape' && d) { d.open = false; d.querySelector('summary').focus(); } });
  // Rehberden gelen bağlantı bir soruyu gösteriyorsa cevabını aç
  const soruAc = () => {
    const h = location.hash.slice(1), d = h && document.getElementById(h), y = d?.closest?.('.yaprak');
    if (y) { const r = y.closest('.dosya').querySelectorAll('.sekmeler input')[[...y.parentNode.children].indexOf(y)]; if (r) r.checked = true; if (d.tagName !== 'DETAILS') y.closest('.dosya').scrollIntoView(); }
    if (d?.tagName === 'DETAILS') { d.open = true; d.scrollIntoView({ block: 'center' }); }
  };
  addEventListener('hashchange', soruAc); soruAc();
})();
