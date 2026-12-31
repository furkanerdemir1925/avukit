/* Ana sayfa: hızlı tazminat hesabı. */
(function () {
  const { bugun, tl, sayi, sayiOku } = globalThis.BICIM, arac = globalThis.ARACLAR.find((a) => a.slug === 'kidem-ihbar-tazminati');
  const [neden, giris, ucret, sonuc, tutar, sure, not] = ['neden', 'giris', 'ucret', 'sonuc', 'tutar', 'sure', 'not'].map((k) => document.getElementById(`hizli-${k}`));
  const satirlar = document.getElementById('hizli-satirlar');
  const satir = ([ad, deger]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = ad; dd.textContent = deger; d.append(dt, dd); return d; };
  function yaz(metin, para = '', calisma = '', kalemler = []) { sonuc.classList.toggle('bos', !para); tutar.textContent = para; sure.textContent = calisma; not.textContent = metin; satirlar.replaceChildren(...kalemler.map(satir)); }
  // Hesap ayrıntılı araçla aynı fonksiyondan geçer; burada yalnız üç bilgi sorulur
  function hesapla() {
    const maas = sayiOku(ucret.value);
    if (!giris.value || !maas) { yaz('İşe giriş tarihinizi ve maaşınızı yazın, tutar burada çıksın.'); return; }
    const r = arac.hesapla({ giris: giris.value, cikis: bugun(), neden: neden.value, tur: 'net', ucret: maas, yanHak: null, izin: null, ihbarKullandi: false });
    if (r.hata) { yaz(giris.value > bugun() ? 'İşe giriş tarihi bugünden sonra olamaz.' : r.hata); return; }
    if (!r.sonuc[1]) { yaz(neden.value === 'istifa' ? 'Neden göstermeden istifada tazminat çıkmaz. Ödenmeyen maaş veya mesai gibi bir nedeniniz varsa "Haklı nedenle ayrıldım" seçeneğiyle deneyin.' : 'Aynı işyerinde bir yıl dolmadan kıdem tazminatı çıkmaz.'); return; }
    yaz('', tl(r.sonuc[1]), '', [['Hizmet süresi', r.ustbilgi.replace('Hizmet süresi: ', '')], ...r.bolumler.map((b) => [`Net ${b.baslik.toLocaleLowerCase('tr')}`, tl(b.satirlar.at(-1).tutar)])]);
  }
  for (const e of [neden, giris, ucret]) { e.addEventListener('input', hesapla); e.addEventListener('change', hesapla); }
  ucret.addEventListener('blur', () => { const n = sayiOku(ucret.value); ucret.value = n === null ? '' : sayi.format(n); });
  document.getElementById('hizli').addEventListener('submit', (e) => e.preventDefault());
  hesapla();
})();
