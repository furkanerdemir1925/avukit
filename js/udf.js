/* UDF açıcı: UYAP belgesini tarayıcıda okur ve sayfa olarak çizer. Dosya hiçbir yere gönderilmez. */
(function () {
  const SINIR = 60 * 1024 * 1024;

  /** ZIP içinden adı verilen dosyayı çıkarır. */
  async function zipten(tampon, ad) {
    const v = new DataView(tampon), n = v.byteLength;
    let s = n - 22;
    while (s >= 0 && s > n - 65558 && v.getUint32(s, true) !== 0x06054b50) s--;
    if (s < 0 || v.getUint32(s, true) !== 0x06054b50) throw new Error('zip');
    let p = v.getUint32(s + 16, true);
    for (let i = v.getUint16(s + 10, true); i > 0; i--) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
      const yontem = v.getUint16(p + 10, true), boy = v.getUint32(p + 20, true), adBoy = v.getUint16(p + 28, true), yer = v.getUint32(p + 42, true);
      const dosyaAdi = new TextDecoder().decode(new Uint8Array(tampon, p + 46, adBoy));
      if (dosyaAdi === ad) {
        const bas = yer + 30 + v.getUint16(yer + 26, true) + v.getUint16(yer + 28, true);
        const ham = new Uint8Array(tampon, bas, boy);
        if (yontem === 0) return ham;
        if (yontem !== 8) throw new Error('zip');
        const okur = new Blob([ham]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const parcalar = []; let toplam = 0;
        for (;;) {
          const { done, value } = await okur.read();
          if (done) break;
          toplam += value.length;
          if (toplam > SINIR) { okur.cancel(); throw new Error('buyuk'); }
          parcalar.push(value);
        }
        return new Uint8Array(await new Blob(parcalar).arrayBuffer());
      }
      p += 46 + adBoy + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    throw new Error('icerik');
  }

  const renk = (d) => { const n = Number(d); return d !== null && Number.isFinite(n) ? `#${((n >>> 0) & 0xffffff).toString(16).padStart(6, '0')}` : null; };
  const sayi = (e, ad) => { const n = Number(e.getAttribute(ad)); return Number.isFinite(n) ? Math.max(-500, Math.min(2000, n)) : 0; };
  /** Girinti belgedeki gibi durur; ekran A4 yazı alanından (453 pt) darsa aynı oranda küçülür. */
  const girinti = (n) => (n > 0 ? `min(${n}pt, ${(n / 4.53).toFixed(2)}%)` : '0');
  const HIZA = { 0: 'left', 1: 'center', 2: 'right', 3: 'justify' };

  function ciz(xml) {
    const belge = new DOMParser().parseFromString(xml, 'application/xml');
    if (belge.querySelector('parsererror')) throw new Error('icerik');
    const kok = belge.documentElement;
    const cocuk = (ad) => [...kok.children].find((c) => c.tagName === ad);
    const metin = cocuk('content')?.textContent, ogeler = cocuk('elements');
    if (metin === undefined || !ogeler) throw new Error('icerik');
    const dilim = (e) => { const b = Number(e.getAttribute('startOffset')) || 0; return metin.slice(b, b + (Number(e.getAttribute('length')) || 0)).replace(/[\n\u200b\ufffc]/g, ''); };
    const yeni = (t) => document.createElement(t);

    function paragraf(p) {
      const d = yeni('p'), s = d.style;
      s.textAlign = HIZA[p.getAttribute('Alignment')] ?? 'left';
      s.paddingLeft = girinti(sayi(p, 'LeftIndent')); s.paddingRight = girinti(sayi(p, 'RightIndent'));
      s.textIndent = `${sayi(p, 'FirstLineIndent')}pt`; s.marginTop = `${Math.max(0, sayi(p, 'SpaceAbove'))}pt`; s.marginBottom = `${Math.max(0, sayi(p, 'SpaceBelow'))}pt`;
      const ara = sayi(p, 'LineSpacing');
      s.lineHeight = String(1.2 * (ara >= 1 ? Math.min(ara, 4) : 1 + Math.max(0, ara)));
      if (p.getAttribute('Bulleted') === 'true') d.classList.add('madde');
      for (const c of p.children) {
        if (c.tagName === 'image') {
          const veri = (c.getAttribute('imageData') || '').replace(/\s/g, '');
          const tur = veri.startsWith('/9j/') ? 'jpeg' : veri.startsWith('iVBOR') ? 'png' : null;
          if (!tur || !/^[A-Za-z0-9+/=]+$/.test(veri)) continue;
          const g = yeni('img'); g.src = `data:image/${tur};base64,${veri}`; g.alt = 'Belgedeki görsel';
          if (sayi(c, 'width') > 0) g.style.width = `${sayi(c, 'width')}pt`;
          d.append(g); continue;
        }
        const k = yeni('span');
        k.textContent = c.tagName === 'tab' ? '\t' : c.tagName === 'field' && !c.hasAttribute('startOffset') ? c.getAttribute('fieldName') || '' : dilim(c);
        if (c.getAttribute('bold') === 'true') k.style.fontWeight = '700';
        if (c.getAttribute('italic') === 'true') k.style.fontStyle = 'italic';
        if (c.getAttribute('underline') === 'true') k.style.textDecoration = 'underline';
        if (sayi(c, 'size') > 0) k.style.fontSize = `${Math.min(96, sayi(c, 'size'))}pt`;
        const on = renk(c.getAttribute('foreground')); if (on && on !== '#000000') k.style.color = on;
        const aile = c.getAttribute('family'); if (aile && /^[\p{L}\d .-]{1,60}$/u.test(aile)) k.style.fontFamily = `"${aile}", serif`;
        d.append(k);
      }
      if (!d.textContent && !d.querySelector('img')) d.append(yeni('br'));
      return d;
    }
    function tablo(t) {
      const x = yeni('table'), g = yeni('tbody');
      const enler = (t.getAttribute('columnSpans') || '').split(',').map(Number).filter((n) => n > 0);
      if (enler.length) { const top = enler.reduce((a, b) => a + b, 0), cg = yeni('colgroup'); enler.forEach((n) => { const c = yeni('col'); c.style.width = `${(n / top) * 100}%`; cg.append(c); }); x.append(cg); }
      if (/none/i.test(t.getAttribute('border') || '')) x.classList.add('cizgisiz');
      for (const r of t.children) {
        if (r.tagName !== 'row') continue;
        const tr = yeni('tr');
        for (const c of r.children) {
          if (c.tagName !== 'cell') continue;
          const td = yeni('td'), kol = Number(c.getAttribute('colspan'));
          if (kol > 1 && kol < 100) td.colSpan = kol;
          if (/none/i.test(c.getAttribute('border') || '')) td.style.border = '0';
          td.append(...hepsi(c)); tr.append(td);
        }
        g.append(tr);
      }
      x.append(g); return x;
    }
    function hepsi(e) {
      const c = [];
      for (const o of e.children) {
        if (o.tagName === 'paragraph') c.push(paragraf(o));
        else if (o.tagName === 'table') c.push(tablo(o));
        else if (o.tagName === 'header' || o.tagName === 'footer') { const b = yeni('div'); b.className = o.tagName; b.append(...hepsi(o)); c.push(b); }
        else if (o.tagName === 'page-break') { const b = yeni('div'); b.className = 'sayfa-sonu'; c.push(b); }
      }
      return c;
    }
    const kutu = yeni('div');
    kutu.append(...hepsi(ogeler));
    // Alt bilgi belgenin sonunda durur
    kutu.querySelectorAll(':scope > .footer').forEach((f) => kutu.append(f));
    return { kutu, metin: metin.replace(/[\u200b\ufffc]/g, '') };
  }

  async function oku(tampon) {
    const b = new Uint8Array(tampon);
    const zip = b[0] === 0x50 && b[1] === 0x4b;
    return ciz(new TextDecoder('utf-8').decode(zip ? await zipten(tampon, 'content.xml') : b));
  }
  globalThis.UDF = { oku };

  const alan = document.getElementById('udf-alan');
  if (!alan) return;
  const secici = document.getElementById('udf-dosya'), durum = document.getElementById('udf-durum');
  const sonuc = document.getElementById('udf-sonuc'), sayfa = document.getElementById('udf-sayfa');
  let metin = '', ad = '';
  const HATALAR = { buyuk: 'Dosya açılamayacak kadar büyük.', zip: 'Bu dosya UDF gibi görünmüyor. Uzantısı .udf olan özgün belgeyi seçin.', icerik: 'Dosyanın içinde okunabilir bir UYAP belgesi bulunamadı.' };
  async function ac(dosya) {
    if (!dosya) return;
    durum.className = ''; durum.textContent = 'Açılıyor…';
    try {
      if (dosya.size > SINIR) throw new Error('buyuk');
      const r = await oku(await dosya.arrayBuffer());
      metin = r.metin; ad = dosya.name.replace(/\.udf$/i, '');
      sayfa.replaceChildren(...r.kutu.childNodes);
      sonuc.hidden = false; durum.textContent = dosya.name;
      sonuc.scrollIntoView({ block: 'start' });
    } catch (e) {
      sonuc.hidden = true; durum.className = 'dokum-hata';
      durum.textContent = HATALAR[e.message] ?? 'Dosya okunamadı. Bozuk olabilir; UYAP\'tan yeniden indirip deneyin.';
    }
  }
  secici.addEventListener('change', () => { ac(secici.files[0]); secici.value = ''; });
  for (const o of ['dragenter', 'dragover']) alan.addEventListener(o, (e) => { e.preventDefault(); alan.classList.add('uzerinde'); });
  for (const o of ['dragleave', 'drop']) alan.addEventListener(o, () => alan.classList.remove('uzerinde'));
  alan.addEventListener('drop', (e) => { e.preventDefault(); ac(e.dataTransfer.files[0]); });
  document.getElementById('udf-pdf').addEventListener('click', () => { const t = document.title; document.title = ad || t; window.print(); document.title = t; });
  document.getElementById('udf-kopyala').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(metin); b.textContent = 'Kopyalandı'; } catch { b.textContent = 'Kopyalanamadı'; }
    setTimeout(() => { b.textContent = 'Metni kopyala'; }, 2000);
  });
  document.getElementById('udf-metin').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff', metin], { type: 'text/plain;charset=utf-8' })); a.download = `${ad || 'belge'}.txt`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
})();
