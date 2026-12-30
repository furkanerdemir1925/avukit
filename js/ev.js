/* Ana sayfa: hızlı süre hesabı ve araç başlığı süzgeci. */
(function () {
  const H = globalThis.HESAP, S = globalThis.SURELER, { bugun } = globalThis.BICIM;
  const islem = document.getElementById('hizli-islem'), tarih = document.getElementById('hizli-tarih');
  const [sonuc, gun, kalan, not] = ['sonuc', 'gun', 'kalan', 'not'].map((k) => document.getElementById(`hizli-${k}`));
  const yaz = (iso, sec) => new Intl.DateTimeFormat('tr-TR', { ...sec, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
  function hesapla() {
    const i = S.bul(islem.value);
    sonuc.classList.toggle('bos', !tarih.value);
    if (!tarih.value) { gun.textContent = kalan.textContent = ''; not.textContent = 'Tebliğ tarihini seçin.'; return; }
    const r = H.sonGun({ teblig: tarih.value, miktar: i.miktar, birim: i.birim, kural: i.kural });
    const uzadi = r.adimlar.some(([ad]) => ad.endsWith('uzatması')), fark = H.tarihFarki(bugun(), r.son).gun;
    gun.textContent = `${yaz(r.son, { day: 'numeric', month: 'long', year: 'numeric' })}, ${yaz(r.son, { weekday: 'long' })}`;
    kalan.textContent = r.son < bugun() ? `${fark} gün önce doldu` : fark ? `${fark} gün var` : 'Bugün son gün';
    not.textContent = `${i.miktar} ${i.birim}, ${i.madde}${uzadi ? ', adli tatille uzadı' : ''}.`;
  }
  tarih.value = bugun();
  islem.addEventListener('change', hesapla); tarih.addEventListener('input', hesapla);
  document.getElementById('hizli').addEventListener('submit', (e) => e.preventDefault());
  hesapla();

  // Başlık süzgeci: seçilen başlığın kutuları kalır, "Tümü" hepsini geri getirir
  const suzgec = document.getElementById('suzgec'), gruplar = [...document.querySelectorAll('.grup[data-k]')];
  suzgec.hidden = false;
  suzgec.addEventListener('click', (e) => {
    const d = e.target.closest('button');
    if (!d) return;
    suzgec.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === d));
    gruplar.forEach((g) => { g.hidden = Boolean(d.dataset.k) && g.dataset.k !== d.dataset.k; });
  });
})();
