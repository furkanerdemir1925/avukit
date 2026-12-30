/* Üyelik ekranları. Sunucu yoksa (statik barındırma) üyelikle ilgili her şey gizli kalır. */
(function () {
  const ARACLAR = globalThis.ARACLAR;
  const $ = (id) => document.getElementById(id);
  async function api(yontem, yol, govde) {
    let y;
    try { y = await fetch(`api/${yol}`, { method: yontem, headers: govde ? { 'content-type': 'application/json' } : {}, body: govde && JSON.stringify(govde) }); }
    catch { throw new Error('Sunucuya ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin.'); }
    const v = await y.json().catch(() => ({}));
    if (!y.ok) throw Object.assign(new Error(v.hata || 'İşlem tamamlanamadı. Biraz sonra yeniden deneyin.'), { kod: y.status });
    return v;
  }
  const donus = () => { const d = new URLSearchParams(location.search).get('donus') ?? ''; return /^[a-z-]+\.html$/.test(d) ? d : 'hesabim.html'; };

  function formBagla(id, gonder) {
    const f = $(id);
    if (!f) return;
    f.addEventListener('submit', async (o) => {
      o.preventDefault();
      const b = f.querySelector('button[type=submit]'), m = f.querySelector('.mesaj');
      m.textContent = ''; m.classList.remove('dokum-hata'); b.disabled = true;
      try { await gonder(Object.fromEntries(new FormData(f)), f, m); }
      catch (h) { m.textContent = h.message; m.classList.add('dokum-hata'); }
      b.disabled = false;
    });
  }
  formBagla('giris-form', async (v) => { await api('POST', 'giris', v); location.href = donus(); });
  formBagla('kayit-form', async (v) => { await api('POST', 'kayit', v); location.href = donus(); });
  formBagla('sifre-form', async (v, f, m) => { await api('POST', 'sifre', v); f.reset(); m.textContent = 'Şifreniz değişti. Diğer cihazlardaki oturumlar kapatıldı.'; });
  formBagla('silme-form', async (v) => { await api('POST', 'hesap-sil', v); location.href = 'index.html'; });
  document.querySelectorAll('[data-donus]').forEach((a) => { a.href += location.search; });

  // --- Araç sayfası: kaydet ve yeniden aç --------------------------------------
  function aracSayfasi(uye) {
    const F = globalThis.ARAC_FORMU, ac = $('kaydet');
    if (!F || !ac) return;
    ac.hidden = false;
    const ANAHTAR = 'bekleyen';
    ac.addEventListener('click', () => {
      if (uye) { const f = $('kaydet-form'); f.hidden = !f.hidden; f.querySelector('.mesaj').textContent = ''; if (!f.hidden) $('kayit-adi').focus(); return; }
      sessionStorage.setItem(ANAHTAR, JSON.stringify({ slug: F.slug, girdiler: F.girdiler() }));
      location.href = `giris.html?donus=${F.slug}.html`;
    });
    formBagla('kaydet-form', async (v, f, m) => {
      const s = F.sonuc();
      await api('POST', 'hesaplar', { arac: F.slug, baslik: v.baslik, girdiler: F.girdiler(), sonucAd: s.ad, sonuc: s.deger });
      f.reset(); m.replaceChildren('Kaydedildi. ', Object.assign(document.createElement('a'), { href: 'hesabim.html', textContent: 'Kayıtlarımı aç' }));
    });
    const bekleyen = sessionStorage.getItem(ANAHTAR);
    if (bekleyen && uye) {
      sessionStorage.removeItem(ANAHTAR);
      const b = JSON.parse(bekleyen);
      if (b.slug === F.slug) { F.doldur(b.girdiler); $('kaydet-form').hidden = false; }
    }
    const id = new URLSearchParams(location.search).get('kayit');
    if (id && uye) api('GET', `hesaplar/${encodeURIComponent(id)}`).then((h) => { if (h.arac === F.slug) F.doldur(h.girdiler); }).catch((h) => alert(h.message));
  }

  // --- Hesabım -----------------------------------------------------------------
  async function hesabim(uye) {
    if (!$('kayitlar')) return;
    if (!uye) { location.replace('giris.html'); return; }
    $('uye-ad').textContent = uye.ad; $('uye-eposta').textContent = uye.eposta;
    $('hesabim').hidden = false;
    $('cikis').addEventListener('click', async () => { await api('POST', 'cikis', {}); location.href = 'index.html'; });
    const ul = $('kayitlar');
    const { hesaplar } = await api('GET', 'hesaplar');
    const bosMu = () => { $('kayit-yok').hidden = !!ul.children.length; };
    for (const h of hesaplar) {
      const a = ARACLAR.find((x) => x.slug === h.arac);
      if (!a) continue;
      const li = document.createElement('li'); li.className = a.kategori.renk;
      const ek = (e, s, m) => { const n = document.createElement(e); if (s) n.className = s; n.textContent = m; return n; };
      const bag = ek('a', '', h.baslik || a.baslik); bag.href = `${a.slug}.html?kayit=${h.id}`;
      const govde = document.createElement('div');
      govde.append(bag, ek('small', '', `${h.baslik ? `${a.sekme}, ` : ''}${new Date(h.olusturma).toLocaleDateString('tr-TR')}`));
      const sonuc = document.createElement('div'); sonuc.className = 'kayit-sonuc'; sonuc.append(ek('b', '', h.sonuc), ek('small', '', h.sonucAd));
      const sil = ek('button', '', 'Sil'); sil.type = 'button'; sil.setAttribute('aria-label', `Sil: ${bag.textContent}`);
      sil.addEventListener('click', async () => {
        if (!sil.dataset.onay) { sil.dataset.onay = '1'; sil.textContent = 'Silmeyi onayla'; setTimeout(() => { delete sil.dataset.onay; sil.textContent = 'Sil'; }, 4000); return; }
        try { await api('DELETE', `hesaplar/${h.id}`); li.remove(); bosMu(); } catch (e) { alert(e.message); }
      });
      li.append(govde, sonuc, sil); ul.append(li);
    }
    bosMu();
  }

  if (!location.protocol.startsWith('http')) return;
  api('GET', 'ben').then(({ uye }) => {
    const l = $('uye-baglanti');
    l.hidden = false;
    if (uye) { l.textContent = 'Hesabım'; l.href = 'hesabim.html'; if ($('giris-form') || $('kayit-form')) { location.replace(donus()); return; } }
    document.querySelectorAll('[data-uyelik]').forEach((e) => { e.hidden = !!uye && e.dataset.uyelik === 'yok'; });
    aracSayfasi(uye);
    return hesabim(uye);
  }).catch(() => { /* üyelik sunucusu yok */ });
})();
