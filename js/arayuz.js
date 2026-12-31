/* Formu okur, hesabı çalıştırır, dökümü yazar. */
(function () {
  const { tl, sayiOku } = globalThis.BICIM;
  const yazT = (x) => (typeof x === 'number' ? tl(x) : x);
  const al = (x) => (typeof x === 'function' ? x() : x);

  const form = document.querySelector('form[data-arac]');
  if (!form) return;
  const arac = globalThis.ARACLAR.find((t) => t.slug === form.dataset.arac);
  const kagit = document.getElementById('dokum');

  const bicimle = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(n);

  function oku() {
    const v = {};
    for (const a of arac.alanlar) {
      const el = form.elements[a.id];
      if (a.tip === 'onay') v[a.id] = el.checked;
      else if (['para', 'sayi', 'oran'].includes(a.tip)) v[a.id] = sayiOku(el.value);
      else v[a.id] = el.value;
    }
    return v;
  }

  const e = (etiket, sinif, metin) => { const n = document.createElement(etiket); if (sinif) n.className = sinif; if (metin !== undefined) n.textContent = metin; return n; };

  function satirYaz(s) {
    const li = e('div', `satir satir-${s.tip}`);
    const ad = e('dt', '', s.ad);
    if (s.not) ad.append(e('small', '', s.not));
    li.append(ad, e('dd', '', (s.tip === 'eksi' && s.tutar ? '−' : '') + yazT(s.tutar)));
    return li;
  }

  function yaz(r) {
    const govde = kagit.querySelector('.dokum-govde');
    govde.replaceChildren();
    const doluMu = !!r.sonuc;
    kagit.querySelector('.dokum-islem').hidden = !doluMu;
    kagit.classList.toggle('bos', !doluMu);
    if (!doluMu) { govde.append(e('p', r.hata ? 'dokum-hata' : 'dokum-bos', r.hata || r.eksik)); return; }

    const [ad, tutar] = r.sonuc;
    const bas = e('div', 'sonuc');
    bas.append(e('span', '', ad), e('strong', r.uzun ? 'uzun' : '', yazT(tutar)));
    if (r.ustbilgi) bas.append(e('small', '', r.ustbilgi));
    if (r.damga) bas.append(e('em', 'kase', r.damga));
    govde.append(bas);
    // Zaman çizelgesi: tarihleri sırayla gösterir (örn. infazda kurumdan ayrılma ve salıverilme günleri)
    if (r.zaman?.length) {
      const ol = e('ol', 'zaman');
      ol.append(...r.zaman.map((z) => { const li = e('li', z.ana ? 'ana' : ''); li.append(e('span', '', z.ad), e('b', '', z.deger)); if (z.alt) li.append(e('small', '', z.alt)); return li; }));
      govde.append(ol);
    }
    for (const b of r.bolumler) {
      const s = e('section');
      if (b.baslik) s.append(e('h3', '', b.baslik));
      const dl = e('dl'); dl.append(...b.satirlar.map(satirYaz)); s.append(dl); govde.append(s);
    }
    if (r.adimlar?.length) {
      const sec = e('section'); sec.append(e('h3', '', 'Hesap adım adım'));
      const ol = e('ol', 'adimlar'); ol.append(...r.adimlar.map((n) => e('li', '', n))); sec.append(ol); govde.append(sec);
    }
    if (r.notlar?.length) { const ul = e('ul', 'notlar'); ul.append(...r.notlar.map((n) => e('li', '', n))); govde.append(ul); }

    const eski = document.getElementById('aylik');
    if (eski) {
      eski.replaceChildren(); eski.hidden = !r.tablo;
      if (r.tablo) {
        const t = e('table'), tb = e('tbody'), thead = e('thead'), tr = e('tr');
        t.append(e('caption', '', r.tablo.baslik));
        r.tablo.basliklar.forEach((h) => { const th = e('th', '', h); th.scope = 'col'; tr.append(th); });
        thead.append(tr);
        r.tablo.satirlar.forEach((s) => { const x = e('tr'); s.forEach((h, i) => { const c = e(i ? 'td' : 'th', '', h); if (!i) c.scope = 'row'; x.append(c); }); tb.append(x); });
        t.append(thead, tb); eski.append(t);
      }
    }
  }

  function guncelle() {
    const v = oku();
    for (const a of arac.alanlar) {
      if (!a.goster) continue;
      const kutu = form.querySelector(`[data-alan="${a.id}"]`);
      kutu.hidden = !a.goster(v);
    }
    const eksik = arac.alanlar.some((a) => a.zorunlu && (!a.goster || a.goster(v)) && !v[a.id]);
    yaz(eksik ? { eksik: arac.bos } : arac.hesapla(v));
    if (eksik) { const t = document.getElementById('aylik'); if (t) t.hidden = true; }
  }

  // Bugüne bağlı varsayılanlar sayfa açılınca konur
  for (const a of arac.alanlar) {
    if (typeof a.varsayilan === 'function') form.elements[a.id].value = al(a.varsayilan);
    if (['para', 'sayi', 'oran'].includes(a.tip)) {
      form.elements[a.id].addEventListener('blur', (o) => { const n = sayiOku(o.target.value); o.target.value = n === null ? '' : bicimle(n); });
    }
  }
  form.addEventListener('input', guncelle);
  form.addEventListener('change', guncelle);
  form.addEventListener('submit', (o) => o.preventDefault());
  form.addEventListener('reset', () => setTimeout(() => {
    for (const a of arac.alanlar) if (typeof a.varsayilan === 'function') form.elements[a.id].value = al(a.varsayilan);
    guncelle();
  }));

  document.getElementById('yazdir').addEventListener('click', () => window.print());
  document.getElementById('kopyala').addEventListener('click', async (o) => {
    const b = o.currentTarget;
    const satirlar = [arac.baslik, ''];
    kagit.querySelectorAll('.sonuc, .zaman li, .dokum-govde h3, .satir, .adimlar li, .notlar li').forEach((n) => {
      if (n.matches('.sonuc')) satirlar.push(`${n.children[0].textContent}: ${n.children[1].textContent}`);
      else if (n.matches('h3')) satirlar.push('', n.textContent);
      else if (n.matches('.satir')) satirlar.push(`${n.querySelector('dt').firstChild.textContent}: ${n.querySelector('dd').textContent}`);
      else satirlar.push('', n.textContent);
    });
    try { await navigator.clipboard.writeText(satirlar.join('\n')); b.textContent = 'Kopyalandı'; }
    catch { b.textContent = 'Kopyalanamadı'; }
    setTimeout(() => { b.textContent = 'Dökümü kopyala'; }, 2000);
  });
  guncelle();

  if (arac.kayitsiz) return;
  // Üyelik betiği kaydetmek ve kaydı geri yüklemek için kullanır
  globalThis.ARAC_FORMU = {
    slug: arac.slug,
    girdiler: () => Object.fromEntries(arac.alanlar.map((a) => [a.id, a.tip === 'onay' ? form.elements[a.id].checked : form.elements[a.id].value])),
    sonuc: () => ({ ad: kagit.querySelector('.sonuc span').textContent, deger: kagit.querySelector('.sonuc strong').textContent }),
    doldur(g) {
      for (const a of arac.alanlar) {
        if (!(a.id in g)) continue;
        const el = form.elements[a.id];
        if (a.tip === 'onay') el.checked = g[a.id] === true;
        else if (a.tip !== 'secim' || [...el.options].some((o) => o.value === g[a.id])) el.value = g[a.id];
      }
      guncelle();
    },
  };
})();
