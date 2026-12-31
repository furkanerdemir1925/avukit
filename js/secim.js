/* Tarayıcının kendi açılır listesi yerine sitenin listesi.
   Asıl <select> gizli kalır; değer ve olaylar onun üzerinden yürür, öteki betikler farkı görmez.
   JavaScript ya da popover desteği yoksa tarayıcının listesi çalışmaya devam eder. */
(function () {
  if (!HTMLElement.prototype.showPopover) return;
  const asil = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const sade = (m) => m.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim();
  const KENAR = 8, ARA = 6;

  /** Açılan kutuyu alanın altına, sığmıyorsa üstüne koyar. Alan ekrandan çıktıysa false döner. */
  function yerlestir(kutu, k, esnek) {
    const en = document.documentElement.clientWidth, boy = innerHeight;
    if (k.bottom < 0 || k.top > boy) return false;
    if (esnek) { kutu.style.minWidth = `${k.width}px`; kutu.style.maxWidth = `${Math.min(en - 2 * KENAR, Math.max(k.width, 352))}px`; }
    kutu.style.maxHeight = '';
    const ister = kutu.offsetHeight, alt = boy - k.bottom - ARA - KENAR, ust = k.top - ARA - KENAR;
    const yukari = ister > alt && ust > alt, h = Math.min(ister, yukari ? ust : alt);
    // Takvim yarım kalmasın: yer varsa alanın sağına, yoksa ekrana sığacak kadar yukarı kayar
    if (!esnek && h < ister) {
      const yan = k.right + ARA + kutu.offsetWidth + KENAR <= en;
      kutu.style.maxHeight = `${boy - 2 * KENAR}px`;
      kutu.style.left = `${yan ? k.right + ARA : Math.max(KENAR, Math.min(k.left, en - KENAR - kutu.offsetWidth))}px`;
      kutu.style.top = `${Math.max(KENAR, Math.min(k.top, boy - KENAR - ister))}px`;
      return true;
    }
    kutu.style.maxHeight = `${h}px`;
    kutu.style.left = `${Math.max(KENAR, Math.min(k.left, en - KENAR - kutu.offsetWidth))}px`;
    kutu.style.top = `${yukari ? k.top - ARA - h : k.bottom + ARA}px`;
    return true;
  }
  globalThis.YERLESTIR = yerlestir; // takvim.js de kullanır

  document.querySelectorAll('main select').forEach((sec) => {
    const kimlik = `${sec.id}-dugme`, listeId = `${sec.id}-liste`;
    const dugme = document.createElement('button'), liste = document.createElement('div');
    const etiket = sec.labels[0], ad = etiket.contains(sec) ? etiket.querySelector('span') : etiket;
    ad.id ||= `${sec.id}-ad`;

    Object.assign(dugme, { type: 'button', id: kimlik, className: 'secim' });
    for (const [k, d] of Object.entries({ role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': listeId, 'aria-labelledby': ad.id })) dugme.setAttribute(k, d);
    if (sec.hasAttribute('aria-describedby')) dugme.setAttribute('aria-describedby', sec.getAttribute('aria-describedby'));
    Object.assign(liste, { id: listeId, className: 'secim-liste', popover: 'manual' });
    liste.setAttribute('role', 'listbox'); liste.setAttribute('aria-labelledby', ad.id);

    const satirlar = [];
    const satir = (o) => {
      const s = document.createElement('div');
      s.id = `${sec.id}-s${satirlar.length}`; s.setAttribute('role', 'option'); s.textContent = o.textContent;
      satirlar.push(s); return s;
    };
    for (const c of sec.children) {
      if (c.tagName !== 'OPTGROUP') { liste.append(satir(c)); continue; }
      const g = document.createElement('div'), b = document.createElement('p');
      g.setAttribute('role', 'group'); g.setAttribute('aria-label', c.label); b.textContent = c.label; b.setAttribute('aria-hidden', 'true');
      g.append(b, ...[...c.children].map(satir)); liste.append(g);
    }

    sec.hidden = true;
    sec.before(dugme); document.body.append(liste);
    if (etiket.htmlFor) etiket.htmlFor = kimlik;

    let acik = false, sira = 0, aranan = '', zaman;
    const goster = () => {
      dugme.textContent = sec.selectedOptions[0]?.textContent ?? '';
      satirlar.forEach((s, i) => s.setAttribute('aria-selected', i === sec.selectedIndex));
    };
    const git = (i, kaydir = true) => {
      sira = Math.max(0, Math.min(satirlar.length - 1, i));
      satirlar.forEach((s, j) => s.classList.toggle('uzerinde', j === sira));
      dugme.setAttribute('aria-activedescendant', satirlar[sira].id);
      // Başlığın ilk satırındaysa başlık da görünsün
      if (kaydir) { const s = satirlar[sira], p = s.previousElementSibling; if (p?.tagName === 'P') p.scrollIntoView({ block: 'nearest' }); s.scrollIntoView({ block: 'nearest' }); }
    };
    const yerles = () => { if (!yerlestir(liste, dugme.getBoundingClientRect(), true)) kapat(); };
    const kayma = (e) => { if (e.target !== liste) yerles(); };
    const disari = (e) => { if (!liste.contains(e.target) && !dugme.contains(e.target) && !etiket.contains(e.target)) kapat(); };
    function ac() {
      if (acik) return;
      acik = true; dugme.focus({ preventScroll: true });
      liste.showPopover(); dugme.setAttribute('aria-expanded', 'true');
      yerles(); git(sec.selectedIndex);
      addEventListener('scroll', kayma, true); addEventListener('resize', yerles); document.addEventListener('pointerdown', disari);
    }
    function kapat() {
      if (!acik) return;
      acik = false; aranan = '';
      liste.hidePopover(); dugme.setAttribute('aria-expanded', 'false'); dugme.removeAttribute('aria-activedescendant');
      removeEventListener('scroll', kayma, true); removeEventListener('resize', yerles); document.removeEventListener('pointerdown', disari);
    }
    function secildi(i) {
      const degisti = i !== sec.selectedIndex;
      sec.selectedIndex = i; goster(); kapat();
      if (degisti) for (const t of ['input', 'change']) sec.dispatchEvent(new Event(t, { bubbles: true }));
    }
    function ara(harf) {
      clearTimeout(zaman); zaman = setTimeout(() => { aranan = ''; }, 700);
      aranan += harf;
      // Aynı harfe art arda basmak o harfle başlayanlar arasında gezdirir
      const tek = [...aranan].every((h) => h === aranan[0]), m = sade(tek ? aranan[0] : aranan), bas = tek ? sira + 1 : sira;
      const dizi = satirlar.map((_, i) => (bas + i) % satirlar.length), metin = (i) => sade(satirlar[i].textContent);
      const i = dizi.find((j) => metin(j).startsWith(m)) ?? dizi.find((j) => metin(j).includes(` ${m}`));
      if (i !== undefined) git(i);
    }

    dugme.addEventListener('click', () => (acik ? kapat() : ac()));
    dugme.addEventListener('blur', kapat);
    dugme.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) return;
      const t = e.key;
      if (t.length === 1 && (t !== ' ' || aranan)) {
        if (t === '/' && !aranan) return; // sitenin arama kısayolu
        e.preventDefault(); e.stopPropagation(); ac(); ara(t); return;
      }
      if (!acik) { if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End'].includes(t)) { e.preventDefault(); ac(); if (t === 'Home') git(0); if (t === 'End') git(satirlar.length - 1); } return; }
      if (t === 'Tab') { secildi(sira); return; }
      const hareket = { ArrowDown: () => git(sira + 1), ArrowUp: () => (e.altKey ? secildi(sira) : git(sira - 1)), Home: () => git(0), End: () => git(satirlar.length - 1), PageDown: () => git(sira + 8), PageUp: () => git(sira - 8), Enter: () => secildi(sira), ' ': () => secildi(sira), Escape: kapat }[t];
      if (hareket) { e.preventDefault(); hareket(); }
    });
    liste.addEventListener('mousedown', (e) => e.preventDefault()); // odak düğmede kalsın
    liste.addEventListener('pointermove', (e) => { const i = satirlar.indexOf(e.target); if (i >= 0 && i !== sira) git(i, false); });
    liste.addEventListener('click', (e) => { const i = satirlar.indexOf(e.target); if (i >= 0) secildi(i); });

    // Değeri kod değiştirirse, form temizlenirse ya da sayfaya geri dönülürse yazı da yenilensin
    Object.defineProperty(sec, 'value', { configurable: true, get() { return asil.get.call(sec); }, set(d) { asil.set.call(sec, d); goster(); } });
    sec.addEventListener('change', goster);
    sec.form.addEventListener('reset', () => setTimeout(goster));
    addEventListener('pageshow', goster);
    goster();
  });
})();
