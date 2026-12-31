/* Tarih alanı: gg.aa.yyyy diye yazılır ya da sitenin takviminden seçilir.
   Asıl <input type="date"> gizli kalır; değer ve olaylar onun üzerinden yürür, öteki betikler farkı görmez.
   JavaScript ya da popover desteği yoksa tarayıcının alanı çalışmaya devam eder. */
(function () {
  if (!globalThis.YERLESTIR) return;
  const { bugun } = globalThis.BICIM, { tarihEkle, haftaGunu } = globalThis.HESAP, T = globalThis.SURELER.tatiller;
  const asil = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const svg = (d) => `<svg class="ikon" viewBox="0 0 256 256" aria-hidden="true"><path d="${d}"/></svg>`;
  // Phosphor: calendar-dots-regular, caret-right-bold
  const TAKVIM = svg('M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Zm-68-76a12,12,0,1,1-12-12A12,12,0,0,1,140,132Zm44,0a12,12,0,1,1-12-12A12,12,0,0,1,184,132ZM96,172a12,12,0,1,1-12-12A12,12,0,0,1,96,172Zm44,0a12,12,0,1,1-12-12A12,12,0,0,1,140,172Zm44,0a12,12,0,1,1-12-12A12,12,0,0,1,184,172Z'), OK = svg('M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z');
  const bicim = (sec) => { const f = new Intl.DateTimeFormat('tr-TR', { ...sec, timeZone: 'UTC' }); return (g) => f.format(new Date(`${g}T00:00:00Z`)); };
  const uzun = bicim({ day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }), ayYil = bicim({ month: 'long', year: 'numeric' }), ayAdi = bicim({ month: 'long' });
  const iki = (n) => String(n).padStart(2, '0');
  const yazi = (g) => (g ? g.split('-').reverse().join('.') : '');

  /** "1.2.2026", "01/02/2026" → "2026-02-01"; eksikse '', takvimde yoksa null. */
  function coz(m) {
    const p = m.trim().match(/^(\d{1,2})[.\/\- ]+(\d{1,2})[.\/\- ]+(\d{4})$/);
    if (!p) return '';
    const [g, a, y] = [+p[1], +p[2], +p[3]], t = new Date(Date.UTC(y, a - 1, g));
    return y >= 1900 && y <= 2100 && t.getUTCMonth() === a - 1 && t.getUTCDate() === g ? `${y}-${iki(a)}-${iki(g)}` : null;
  }
  /** Yazarken noktaları koyar. */
  function noktala(m) {
    const iso = m.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (iso) return `${iki(iso[3])}.${iki(iso[2])}.${iso[1]}`;
    const p = [''], boy = [2, 2, 4];
    for (const h of m) {
      const i = p.length - 1;
      if (/\d/.test(h)) { if (p[i].length < boy[i]) p[i] += h; else if (i < 2) p.push(h); }
      else if (p[i] && i < 2) { p[i] = iki(p[i]); p.push(''); }
    }
    const i = p.length - 1;
    return p.join('.') + (i < 2 && p[i].length === 2 ? '.' : '');
  }

  /** Ayın resmî tatilleri: { gün: ad } ve altına yazılacak satırlar. */
  function tatiller(ay) {
    const gunler = {}, satir = [], yil = ay.slice(0, 4);
    if (yil < T.ilkYil || yil > T.sonYil) return { gunler, satir: [`Resmî tatiller ${T.ilkYil}-${T.sonYil} için işaretlenir.`] };
    const ad = ayAdi(`${ay}-01`), ekle = (g, a) => { gunler[g] = gunler[g] ? `${gunler[g]}, ${a}` : a; };
    const sirali = [];
    for (const [k, a] of Object.entries(T.sabit)) if (k.slice(0, 2) === ay.slice(5)) { ekle(`${yil}-${k}`, a); sirali.push([+k.slice(3), /^\d/.test(a) ? a : `${+k.slice(3)} ${ad} ${a}`]); }
    for (const [b, s, a] of T.dini) {
      const ic = [];
      for (let g = b; g <= s; g = tarihEkle(g, 1, 'gün')) if (g.startsWith(ay)) { ekle(g, a); ic.push(+g.slice(8)); }
      if (ic.length) sirali.push([ic[0], `${ic[0]}${ic.length > 1 ? `-${ic.at(-1)}` : ''} ${ad} ${a}`]);
    }
    for (const g of [...T.yarim, `${yil}-10-28`]) if (g.startsWith(ay)) { ekle(g, 'öğleden sonra tatil'); sirali.push([+g.slice(8), `${+g.slice(8)} ${ad} öğleden sonra`]); }
    return { gunler, satir: sirali.sort((x, y) => x[0] - y[0]).map((x) => x[1]) };
  }

  const yap = (ad, ozellik = {}, ...ic) => {
    const e = document.createElement(ad);
    for (const [k, d] of Object.entries(ozellik)) if (k in e && k !== 'role') e[k] = d; else e.setAttribute(k, d);
    e.append(...ic); return e;
  };

  document.querySelectorAll('main input[type=date]').forEach((alan) => {
    const etiket = alan.labels[0], ad = (etiket.contains(alan) ? etiket.querySelector('span') : etiket).firstChild.textContent.trim();
    const giris = yap('input', { type: 'text', id: `${alan.id}-yazi`, className: 'tarih-yazi', inputMode: 'numeric', autocomplete: 'off', placeholder: 'gg.aa.yyyy', maxLength: 10 });
    const dugme = yap('button', { type: 'button', className: 'tarih-ac', 'aria-label': `Takvimi aç: ${ad}`, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', innerHTML: TAKVIM });
    const kap = yap('span', { className: 'tarih' }, giris, dugme);
    const hata = yap('small', { className: 'tarih-hata', id: `${alan.id}-hata`, role: 'alert', hidden: true });
    const kutu = yap('div', { className: 'takvim', popover: 'manual', role: 'dialog', 'aria-label': `Takvim: ${ad}` });
    const tanim = alan.getAttribute('aria-describedby');
    giris.setAttribute('aria-describedby', [tanim, hata.id].filter(Boolean).join(' '));

    alan.hidden = true;
    alan.before(kap); kap.after(hata); document.body.append(kutu);
    if (etiket.htmlFor) etiket.htmlFor = giris.id;

    let acik = false, gorunum = 'gun', odak = '';
    const deger = () => asil.get.call(alan);
    const sinirla = (g) => (g < alan.min ? alan.min : g > alan.max ? alan.max : g);
    const uyar = (m) => { hata.textContent = m; hata.hidden = !m; giris.toggleAttribute('aria-invalid', !!m); if (m) giris.setAttribute('aria-invalid', 'true'); };
    const goster = () => { giris.value = yazi(deger()); uyar(''); };
    function ata(g, tamam = true) {
      if (g === deger()) return;
      asil.set.call(alan, g);
      for (const t of tamam ? ['input', 'change'] : ['input']) alan.dispatchEvent(new Event(t, { bubbles: true }));
    }

    // --- Takvim ---------------------------------------------------------------
    const GORUNUM = {
      gun: {
        baslik: () => ayYil(odak), sonraki: 'ay', sayfa: [1, 'ay'], onceki: 'Önceki ay', ileri: 'Sonraki ay', kolon: 7, birim: 'gün',
        hucreler() {
          const ay = odak.slice(0, 7), t = tatiller(ay), bos = (haftaGunu(`${ay}-01`) + 6) % 7, l = Array(bos).fill(null);
          for (let g = `${ay}-01`; g.startsWith(ay); g = tarihEkle(g, 1, 'gün')) l.push({ g, metin: +g.slice(8), ad: uzun(g) + (t.gunler[g] ? `, ${t.gunler[g]}` : ''), tatil: !!t.gunler[g], secili: g === deger(), simdi: g === bugun(), kapali: g < alan.min || g > alan.max });
          while (l.length < 42) l.push(null);
          return [l, t.satir];
        },
      },
      ay: {
        baslik: () => odak.slice(0, 4), sonraki: 'yil', sayfa: [1, 'yıl'], onceki: 'Önceki yıl', ileri: 'Sonraki yıl', kolon: 3, birim: 'ay',
        hucreler() {
          const y = odak.slice(0, 4);
          return [Array.from({ length: 12 }, (_, i) => { const a = `${y}-${iki(i + 1)}`; return { g: tarihEkle(odak, i + 1 - +odak.slice(5, 7), 'ay'), metin: ayAdi(`${a}-01`), ad: ayYil(`${a}-01`), secili: deger().startsWith(a), simdi: bugun().startsWith(a), kapali: `${a}-31` < alan.min || `${a}-01` > alan.max }; }), []];
        },
      },
      yil: {
        ilk: () => Math.floor(+odak.slice(0, 4) / 20) * 20, baslik() { return `${this.ilk()}-${this.ilk() + 19}`; },
        sayfa: [20, 'yıl'], onceki: 'Önceki 20 yıl', ileri: 'Sonraki 20 yıl', kolon: 4, birim: 'yıl',
        hucreler() {
          return [Array.from({ length: 20 }, (_, i) => { const y = this.ilk() + i; return { g: tarihEkle(odak, y - +odak.slice(0, 4), 'yıl'), metin: y, ad: String(y), secili: deger().startsWith(`${y}-`), simdi: bugun().startsWith(`${y}-`), kapali: `${y}` < alan.min.slice(0, 4) || `${y}` > alan.max.slice(0, 4) }; }), []];
        },
      },
    };
    function ciz(odakla) {
      const v = GORUNUM[gorunum], [hucre, notlar] = v.hucreler(), don = tarihEkle(odak, v.sayfa[0], v.sayfa[1]), geri = tarihEkle(odak, -v.sayfa[0], v.sayfa[1]);
      const kes = { gun: 7, ay: 4, yil: 4 }[gorunum];
      const cevir = (yon, g, ad) => yap('button', { type: 'button', className: `takvim-ok ${yon}`, 'aria-label': ad, innerHTML: OK, disabled: sinirla(g).slice(0, kes) === odak.slice(0, kes), onclick: () => { odak = sinirla(g); ciz(); kutu.querySelector(`.${yon}`).focus(); } });
      const baslik = yap('button', { type: 'button', className: 'takvim-ad', 'aria-live': 'polite', disabled: !v.sonraki, onclick: () => { gorunum = v.sonraki; ciz(true); } }, v.baslik());
      if (v.sonraki) baslik.insertAdjacentHTML('beforeend', OK);
      const izgara = yap('div', { className: `takvim-izgara ${gorunum}`, role: 'grid', 'aria-label': v.baslik() });
      if (gorunum === 'gun') izgara.append(yap('div', { role: 'row' }, ...[['Pt', 'Pazartesi'], ['Sa', 'Salı'], ['Ça', 'Çarşamba'], ['Pe', 'Perşembe'], ['Cu', 'Cuma'], ['Ct', 'Cumartesi'], ['Pz', 'Pazar']].map(([k, u]) => yap('span', { role: 'columnheader', 'aria-label': u }, k))));
      for (let i = 0; i < hucre.length; i += v.kolon) {
        izgara.append(yap('div', { role: 'row' }, ...hucre.slice(i, i + v.kolon).map((h) => {
          if (!h) return yap('span', { role: 'gridcell' });
          const b = yap('button', { type: 'button', tabIndex: h.g === odak ? 0 : -1, 'aria-label': h.ad, disabled: h.kapali, onclick: () => sec(h.g) }, String(h.metin));
          if (h.tatil) b.classList.add('tatil');
          if (h.simdi) b.setAttribute('aria-current', 'date');
          return yap('span', { role: 'gridcell', 'aria-selected': String(h.secili) }, b);
        })));
      }
      const alt = yap('div', { className: 'takvim-alt' });
      if (sinirla(bugun()) === bugun()) alt.append(yap('button', { type: 'button', onclick: () => { gorunum = 'gun'; sec(bugun()); } }, 'Bugün'));
      if (deger()) alt.append(yap('button', { type: 'button', onclick: () => { ata(''); goster(); kapat(true); } }, 'Temizle'));
      const liste = notlar.map((n) => yap('p', { className: n.startsWith('Resmî') ? 'soluk' : '' }, n));
      kutu.replaceChildren(yap('div', { className: 'takvim-bas' }, cevir('geri', geri, v.onceki), baslik, cevir('ileri', don, v.ileri)), izgara, yap('div', { className: 'takvim-not' }, ...liste), alt);
      yerles();
      if (odakla) kutu.querySelector('.takvim-izgara [tabindex="0"]')?.focus({ preventScroll: true });
    }
    function sec(g) {
      if (gorunum !== 'gun') { odak = sinirla(g); gorunum = gorunum === 'yil' ? 'ay' : 'gun'; ciz(true); return; }
      ata(g); goster(); kapat(true);
    }

    const yerles = () => { if (!globalThis.YERLESTIR(kutu, kap.getBoundingClientRect())) kapat(); };
    const kayma = (e) => { if (!(e.target instanceof Node && kutu.contains(e.target))) yerles(); };
    const disari = (e) => { if (!kutu.contains(e.target) && !kap.contains(e.target) && !etiket.contains(e.target)) kapat(); };
    function ac(odakla) {
      if (!acik) {
        acik = true; gorunum = 'gun'; odak = sinirla(deger() || bugun());
        kutu.showPopover(); dugme.setAttribute('aria-expanded', 'true');
        addEventListener('scroll', kayma, true); addEventListener('resize', yerles); document.addEventListener('pointerdown', disari);
      }
      ciz(odakla);
    }
    function kapat(geriDon) {
      if (!acik) return;
      acik = false;
      kutu.hidePopover(); dugme.setAttribute('aria-expanded', 'false');
      removeEventListener('scroll', kayma, true); removeEventListener('resize', yerles); document.removeEventListener('pointerdown', disari);
      if (geriDon) dugme.focus({ preventScroll: true });
    }
    dugme.addEventListener('click', () => (acik && kutu.contains(document.activeElement) ? kapat(true) : acik ? kapat() : ac(true)));
    // Farede alana tıklamak takvimi de açar; telefonda klavyeyle üst üste binmesin diye yalnız simge açar
    giris.addEventListener('click', () => { if (matchMedia('(pointer: fine)').matches && !acik) ac(); });
    kutu.addEventListener('mousedown', (e) => { if (!e.target.closest('button')) e.preventDefault(); });
    kutu.addEventListener('focusout', (e) => { if (e.relatedTarget && !kutu.contains(e.relatedTarget) && !kap.contains(e.relatedTarget)) kapat(); });
    kutu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); if (gorunum === 'gun') kapat(true); else { gorunum = 'gun'; ciz(true); } return; }
      if (e.key === 'Tab') {
        const l = [...kutu.querySelectorAll('button:not(:disabled, [tabindex="-1"])')], i = l.indexOf(document.activeElement);
        e.preventDefault(); l.at((i + (e.shiftKey ? -1 : 1)) % l.length).focus(); return;
      }
      if (!e.target.closest('.takvim-izgara')) return;
      const v = GORUNUM[gorunum], [n, b] = v.sayfa, h = (haftaGunu(odak) + 6) % 7;
      const [kac, birim] = {
        ArrowLeft: [-1, v.birim], ArrowRight: [1, v.birim], ArrowUp: [-v.kolon, v.birim], ArrowDown: [v.kolon, v.birim],
        PageUp: e.shiftKey ? [-1, 'yıl'] : [-n, b], PageDown: e.shiftKey ? [1, 'yıl'] : [n, b],
        ...(gorunum === 'gun' && { Home: [-h, 'gün'], End: [6 - h, 'gün'] }),
      }[e.key] ?? [];
      if (birim) { e.preventDefault(); odak = sinirla(tarihEkle(odak, kac, birim)); ciz(true); }
    });

    // --- Elle yazma -----------------------------------------------------------
    giris.addEventListener('input', (e) => {
      e.stopPropagation(); uyar('');
      if (!e.inputType?.startsWith('delete') && giris.selectionStart === giris.value.length) giris.value = noktala(giris.value);
      const g = coz(giris.value);
      ata(g || '', !!g);
      if (g) kapat(); else if (g === null) uyar('Böyle bir tarih yok.');
    });
    giris.addEventListener('change', (e) => e.stopPropagation());
    giris.addEventListener('blur', () => { if (deger()) goster(); else if (giris.value && hata.hidden) uyar('Tarihi gün.ay.yıl olarak yazın.'); });
    giris.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); ac(true); }
      else if (['Escape', 'Enter', 'Tab'].includes(e.key)) kapat();
    });

    // Değeri kod değiştirirse, form temizlenirse ya da sayfaya geri dönülürse yazı da yenilensin
    Object.defineProperty(alan, 'value', { configurable: true, get: deger, set(d) { asil.set.call(alan, d); goster(); } });
    alan.form.addEventListener('reset', () => setTimeout(goster));
    addEventListener('pageshow', goster);
    goster();
  });
})();
