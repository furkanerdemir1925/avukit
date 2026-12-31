/* Hesaplama araçlarının tanımı: form alanları, döküm ve açıklama metinleri. */
(function () {
  const O = globalThis.ORANLAR, H = globalThis.HESAP;

  const sayi = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tl = (x) => `${sayi.format(x)} TL`;
  const yuzde = (x, h = 2) => `%${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: h }).format(x)}`;
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const tarih = (iso) => { const [y, a, g] = iso.split('-'); return `${g}.${a}.${y}`; };
  const ayAdi = (k) => { const [y, a] = k.split('-'); return `${AYLAR[a - 1]} ${y}`; };
  const bugun = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const sureYaz = (s) => [[s.yil, 'yıl'], [s.ay, 'ay'], [s.gun, 'gün']].filter(([n]) => n).map(([n, b]) => `${n} ${b}`).join(' ') || '0 gün';

  const kiraAylari = () => {
    const k = Object.keys(O.kira).sort();
    const [y, a] = k[k.length - 1].split('-').map(Number);
    const sonraki = a === 12 ? `${y + 1}-01` : `${y}-${String(a + 1).padStart(2, '0')}`;
    return [[sonraki, `${ayAdi(sonraki)} (açıklanmadı)`], ...k.reverse().map((x) => [x, ayAdi(x)])];
  };
  const guncelKira = () => { const k = Object.keys(O.kira).sort(); const b = bugun().slice(0, 7); return O.kira[b] !== undefined ? b : k[k.length - 1]; };
  const faizBugun = (tur) => H.faizDonemleri(tur).filter((d) => d.bas <= bugun()).pop();
  const bordroYili = () => { const y = Number(bugun().slice(0, 4)), k = Object.keys(O.bordro.yillar).map(Number); return k.includes(y) ? y : Math.max(...k); };

  const satir = (ad, tutar, tip = 'arti', not = '') => ({ ad, tutar, tip, not });
  const TAHMINI_VERGI = '2027 gelir vergisi tarifesi henüz yayımlanmadı. Hesap, yeniden değerleme oranına göre beklenen dilimlerle yapıldı.';

  const ARACLAR = [
    {
      slug: 'kira-artisi', sekme: 'Kira artışı', baslik: 'Kira artışı hesaplama',
      soru: 'Kiranıza en fazla ne kadar zam yapılabilir',
      rakam: () => [yuzde(O.kira[guncelKira()]), `${ayAdi(guncelKira())} kira üst sınırı`],
      meta: 'Konut ve işyeri kirasında yasal artış üst sınırını TÜFE on iki aylık ortalamasına göre hesaplayın.',
      giris: 'Yenilenen dönemde istenebilecek en yüksek kirayı ve istenen tutarın sınırı aşıp aşmadığını gösterir.',
      alanlar: [
        { id: 'bedel', ad: 'Şu anki aylık kira', tip: 'para', zorunlu: true, ornek: '20.000' },
        { id: 'ay', ad: 'Kira döneminin yenilendiği ay', tip: 'secim', secenekler: kiraAylari, varsayilan: guncelKira, ipucu: 'Sözleşmenin yıl dönümünün denk geldiği ay.' },
        { id: 'sozlesme', ad: 'Sözleşmedeki artış oranı', tip: 'oran', ipucu: 'Sözleşmede oran yazmıyorsa boş bırakın.' },
        { id: 'istenen', ad: 'Kiraya verenin istediği kira', tip: 'para', ipucu: 'Karşılaştırmak istemiyorsanız boş bırakın.' },
      ],
      bos: 'Şu anki kirayı yazın, yeni kira burada hesaplansın.',
      hesapla(v) {
        const r = H.kira({ bedel: v.bedel, ay: v.ay, sozlesmeOrani: v.sozlesme, istenen: v.istenen });
        if (!r) return { hata: `${ayAdi(v.ay)} için geçerli oran henüz tabloda yok. TÜİK, bir önceki ayın verisini her ayın ilk günlerinde açıklar.` };
        const notlar = [];
        if (v.sozlesme !== null && v.sozlesme < r.yasal) notlar.push(`Sözleşmedeki ${yuzde(v.sozlesme)} yasal sınırın altında olduğu için o uygulandı.`);
        if (v.sozlesme !== null && v.sozlesme > r.yasal) notlar.push(`Sözleşmedeki ${yuzde(v.sozlesme)} yasal sınırı aşıyor; yasal sınır uygulandı.`);
        if (r.fazla > 0) notlar.push(`İstenen kira ${yuzde(r.istenenOran)} artış demek. Üst sınırın üzerinde kalan kısım ayda ${tl(r.fazla)}, yılda ${tl(r.fazla * 12)}.`);
        if (r.fazla === 0) notlar.push(`İstenen kira ${yuzde(r.istenenOran)} artış demek ve üst sınırın içinde.`);
        return {
          sonuc: ['Yeni aylık kira, en fazla', r.yeni],
          bolumler: [{ satirlar: [
            satir('Şu anki kira', v.bedel),
            satir('Artış', r.artis, 'arti', `${yuzde(r.oran)}, ${v.sozlesme !== null && v.sozlesme < r.yasal ? 'sözleşme oranı' : `${ayAdi(v.ay)} yasal sınırı`}`),
          ] }],
          notlar,
        };
      },
      anlatim: `
        <h2>Artış nasıl sınırlanıyor?</h2>
        <p>Konut ve çatılı işyeri kiralarında artış, bir önceki kira yılının tüketici fiyat endeksindeki on iki aylık ortalamalara göre değişim oranını geçemez. Sözleşmede daha yüksek bir oran yazsa bile bu sınır uygulanır; daha düşük bir oran yazıyorsa düşük olan geçerlidir.</p>
        <p>Haberlerde öne çıkan yıllık enflasyon ile bu oran aynı şey değildir. Kira için on iki aylık ortalamaya bakılır.</p>
        <h2>Beş yılı dolan sözleşmelerde kira tespiti</h2>
        <p>Beş yıldan uzun süren veya beş yıldan sonra yenilenen sözleşmelerde yeni kirayı hâkim, taşınmazın durumunu ve emsal kiraları da gözeterek belirleyebilir. Bu durumda yukarıdaki üst sınır bağlayıcı olmaz.</p>
        <p>Tespit edilen kiranın yeni dönemin başından geçerli olması için davanın dönem başlamadan en az otuz gün önce açılması ya da bu süre içinde yazılı bildirim yapılıp davanın yeni dönem bitene kadar açılması gerekir.</p>`,
      sss: () => { const g = guncelKira(); return [
        [`${ayAdi(g)} kira artış oranı yüzde kaç?`, `${ayAdi(g)} ayında yenilenen konut ve çatılı işyeri kiralarında üst sınır ${yuzde(O.kira[g])}. 20.000 TL kira en fazla ${tl(H.kira({ bedel: 20000, ay: g }).yeni)} olabilir.`],
        ['İşyeri kirasında farklı bir oran mı uygulanır?', 'Hayır. Konut ve çatılı işyeri kiralarında aynı üst sınır geçerlidir.'],
        ['Yüzde 25 sınırı hâlâ geçerli mi?', 'Hayır. Konut kiralarına özgü geçici sınır 1 Temmuz 2024 günü sona erdi. O günden beri yalnızca TÜFE on iki aylık ortalaması uygulanır.'],
      ]; },
      ilgili: ['faiz-hesaplama', 'icra-takibi-masrafi', 'avukatlik-ucreti'],
      dayanak: 'Türk Borçlar Kanunu m. 344, 345. Oranlar: TÜİK, TÜFE on iki aylık ortalamalara göre değişim.',
    },

    {
      slug: 'kidem-ihbar-tazminati', sekme: 'Kıdem ve ihbar', baslik: 'Kıdem ve ihbar tazminatı hesaplama',
      soru: 'İşten çıkınca elinize kaç para geçer',
      rakam: () => { const t = H.kidemTavani(bugun()); return [tl(t.tutar), t.eski ? `${tarih(O.kidemTavani.bitis)} gününe kadarki tavan` : 'yıl başına kıdem tavanı']; },
      meta: 'Kıdem tazminatı, ihbar tazminatı ve kullanılmayan yıllık izin ücretini brütten nete kalem kalem hesaplayın.',
      giris: 'Kıdem, ihbar ve kullanılmayan izin ücretini kesintileriyle birlikte gösterir.',
      alanlar: [
        { id: 'giris', ad: 'İşe giriş tarihi', tip: 'tarih', zorunlu: true, yarim: true },
        { id: 'cikis', ad: 'İşten çıkış tarihi', tip: 'tarih', zorunlu: true, varsayilan: bugun, yarim: true },
        { id: 'neden', ad: 'İşten nasıl ayrıldınız', tip: 'secim', varsayilan: 'isveren', secenekler: [
          ['isveren', 'İşveren çıkardı'],
          ['hakli', 'Haklı nedenle kendim ayrıldım (İş K. m. 24)'],
          ['ozel', 'Emeklilik, askerlik veya evlilik'],
          ['istifa', 'Neden göstermeden istifa ettim'],
          ['kusur', 'Kusurum nedeniyle çıkarıldım (İş K. m. 25/II)'],
          ['vefat', 'İşçinin ölümü'],
        ] },
        { id: 'tur', ad: 'Girilen ücret', tip: 'radyo', varsayilan: 'brut', secenekler: [['brut', 'Brüt'], ['net', 'Net (ele geçen)']] },
        { id: 'ucret', ad: 'Son aylık ücret', tip: 'para', zorunlu: true, ornek: '60.000' },
        { id: 'yanHak', ad: 'Aylık yan haklar, brüt', tip: 'para', ipucu: 'Yemek, yol, düzenli ikramiyenin aylık payı gibi para ile ölçülebilen haklar.' },
        { id: 'izin', ad: 'Kullanılmayan yıllık izin', tip: 'sayi', birim: 'gün' },
        { id: 'ihbarKullandi', ad: 'İhbar süresi kullandırıldı', tip: 'onay', goster: (v) => v.neden === 'isveren' },
      ],
      bos: 'Tarihleri ve son ücreti yazın, tazminat burada hesaplansın.',
      hesapla(v) {
        const yil = Number(v.cikis.slice(0, 4));
        if (v.cikis < v.giris) return { hata: 'Çıkış tarihi giriş tarihinden önce görünüyor. Tarihleri kontrol edin.' };
        if (!O.vergiDilimleri[yil]) return { hata: `${yil} yılı için oran tablosu yok. ${Object.keys(O.vergiDilimleri)[0]} ile ${Object.keys(O.vergiDilimleri).pop()} arasında bir çıkış tarihi seçin.` };
        const notlar = [];
        let brut = v.ucret;
        if (v.tur === 'net') {
          if (!O.bordro.yillar[yil]) return { hata: `${yil} yılı için netten brüte çevirme yapılamıyor. Brüt ücreti bordrodan bakıp yazın.` };
          brut = H.maas({ tutar: v.ucret, yon: 'net', yil }).aylar[0].brut;
          notlar.push(`Net ${tl(v.ucret)} yaklaşık ${tl(brut)} brüt kabul edildi (ocak ayı vergi dilimiyle). Kesin sonuç için bordrodaki brüt ücreti girin.`);
        }
        const k = H.kidem({ giris: v.giris, cikis: v.cikis, brut, yanHak: v.yanHak || 0, neden: v.neden, izinGunu: v.izin || 0, ihbarKullandi: v.neden === 'isveren' && v.ihbarKullandi });
        const bolumler = [];
        if (k.kidem.brut) bolumler.push({ baslik: 'Kıdem tazminatı', satirlar: [
          satir('Brüt kıdem tazminatı', k.kidem.brut, 'arti', `${tl(k.kidem.esas)} × ${sureYaz(k.sure)}`),
          satir('Damga vergisi', k.kidem.damga, 'eksi'), satir('Net kıdem tazminatı', k.kidem.net, 'ara')] });
        if (k.ihbar.brut) bolumler.push({ baslik: 'İhbar tazminatı', satirlar: [
          satir('Brüt ihbar tazminatı', k.ihbar.brut, 'arti', `${k.ihbar.hafta} haftalık ücret`),
          satir('Gelir vergisi', k.ihbar.vergi, 'eksi'), satir('Damga vergisi', k.ihbar.damga, 'eksi'), satir('Net ihbar tazminatı', k.ihbar.net, 'ara')] });
        if (k.izin.brut) bolumler.push({ baslik: 'Yıllık izin ücreti', satirlar: [
          satir('Brüt izin ücreti', k.izin.brut, 'arti', `${k.izin.gun} gün`),
          satir('SGK ve işsizlik primi', k.izin.prim, 'eksi'), satir('Gelir ve damga vergisi', k.izin.vergi + k.izin.damga, 'eksi'), satir('Net izin ücreti', k.izin.net, 'ara')] });

        if (k.hak.kidem && k.sure.yil < 1) notlar.push('Aynı işverende bir yıl dolmadığı için kıdem tazminatı doğmuyor.');
        if (v.neden === 'istifa') notlar.push('Neden göstermeden istifada kıdem ve ihbar tazminatı doğmaz. Ödenmeyen ücret, fazla mesai veya mobbing gibi bir neden ispatlanırsa ayrılış haklı fesih sayılabilir.');
        if (v.neden === 'kusur') notlar.push('Bu tür fesihte tazminat ödenmez. Ancak nedeni ispat yükü işverendedir; fesih haksız bulunursa kıdem ve ihbar tazminatı istenebilir.');
        if (v.neden === 'hakli') notlar.push('Haklı nedenle ayrılan işçi kıdem tazminatı alır, ihbar tazminatı alamaz.');
        if (k.kidem.brut && k.tavanUygulandi) notlar.push(`Ücret, çıkış tarihindeki ${tl(k.tavan.tutar)} tavanını aştığı için kıdem tavandan hesaplandı.`);
        if (k.ihbar.brut || k.izin.brut) notlar.push(`Gelir vergisi, yıl içinde biriken matrah ${tl(k.birikmisMatrah)} varsayılarak hesaplandı.`);
        const damga = [];
        if (k.tavan.eski && k.kidem.brut) { damga.push('Tahmini'); notlar.unshift(`${tarih(v.cikis)} için geçerli kıdem tavanı henüz girilmedi; önceki dönemin ${tl(k.tavan.tutar)} tavanı kullanıldı.`); }
        if (k.vergiTahmini && (k.ihbar.brut || k.izin.brut)) { damga.push('Tahmini'); notlar.unshift(TAHMINI_VERGI); }
        return { sonuc: ['Net toplam', k.toplamNet], ustbilgi: `Hizmet süresi: ${sureYaz(k.sure)}`, bolumler, notlar, damga: damga[0] };
      },
      anlatim: `
        <h2>Kıdem tazminatı</h2>
        <p>Aynı işverende en az bir yıl çalışan işçiye her tam yıl için otuz günlük brüt ücreti ödenir; artan ay ve günler oranlanır. Ücrete yemek, yol ve düzenli ikramiye gibi haklar eklenir. Her yıl için ödenecek tutar, çıkış günündeki tavanı geçemez. Kıdemden yalnızca damga vergisi kesilir.</p>
        <h2>İhbar tazminatı</h2>
        <table><thead><tr><th scope="col">Çalışma süresi</th><th scope="col">Bildirim süresi</th></tr></thead><tbody>
          <tr><td>6 aydan az</td><td>2 hafta</td></tr><tr><td>6 ay ile 1,5 yıl arası</td><td>4 hafta</td></tr>
          <tr><td>1,5 yıl ile 3 yıl arası</td><td>6 hafta</td></tr><tr><td>3 yıldan fazla</td><td>8 hafta</td></tr></tbody></table>
        <p>Süre kullandırılmadan çıkarılan işçiye bu süreye ait ücret ödenir. İhbar tazminatında tavan yoktur; gelir vergisi ve damga vergisi kesilir.</p>
        <h2>Süreler</h2>
        <p>Kıdem, ihbar ve yıllık izin ücreti alacaklarında zamanaşımı beş yıldır. Dava açmadan önce arabulucuya başvurmak zorunludur. İşe iade isteyenlerin fesih bildiriminden itibaren bir ay içinde arabulucuya başvurması gerekir.</p>`,
      sss: () => { const t = H.kidemTavani(bugun()); return [
        ['Kıdem tazminatı tavanı ne kadar?', `${t.eski ? `${tarih(O.kidemTavani.bitis)} gününe kadar uygulanan tavan` : 'Yürürlükteki tavan'} her hizmet yılı için ${tl(t.tutar)}. Fesih tarihindeki tavan esas alınır.`],
        ['İhbar tazminatında tavan uygulanır mı?', 'Hayır. İhbar tazminatı giydirilmiş brüt ücretin tamamı üzerinden hesaplanır.'],
        ['Kıdem tazminatına hangi faiz işletilir?', 'Fesih tarihinden itibaren mevduata uygulanan en yüksek faiz istenir. İhbar tazminatı ve yıllık izin ücretinde kanuni faiz uygulanır.'],
      ]; },
      ilgili: ['fazla-mesai-ucreti', 'brut-net-maas', 'faiz-hesaplama'],
      dayanak: '4857 sayılı İş Kanunu m. 17, 24, 25, 59; 1475 sayılı Kanun m. 14; 7036 sayılı Kanun m. 3. Tavan: Hazine ve Maliye Bakanlığı genelgesi.',
    },

    {
      slug: 'icra-takibi-masrafi', sekme: 'İcra masrafı', baslik: 'İcra takibi masrafı hesaplama',
      soru: 'Takip açma masrafı ve borcun son hâli',
      rakam: () => [tl(O.icra.basvurmaHarci), bugun() > O.icra.bitis ? `${O.icra.bitis.slice(0, 4)} başvurma harcı` : 'icra başvurma harcı'],
      meta: 'İcra takibi açılış masrafını, tahsil harcını, vekâlet ücretini ve borçlunun ödeyeceği toplamı hesaplayın.',
      giris: 'Takibi açarken yatırılacak masrafı ve dosya kapanırken borçlunun ödeyeceği toplamı ayrı ayrı gösterir.',
      alanlar: [
        { id: 'taraf', ad: 'Hangi taraftasınız', tip: 'radyo', varsayilan: 'alacakli', secenekler: [['alacakli', 'Alacaklı'], ['borclu', 'Borçlu']] },
        { id: 'asil', ad: 'Asıl alacak', tip: 'para', zorunlu: true, ornek: '100.000' },
        { id: 'faiz', ad: 'Takip gününe kadar işlemiş faiz', tip: 'para', ipucu: '<a href="faiz-hesaplama.html">Faizi ayrıca hesaplayın</a>, sonucu buraya yazın.' },
        { id: 'tur', ad: 'Takip türü', tip: 'secim', varsayilan: 'ilamsiz', secenekler: [
          ['ilamsiz', 'İlamsız (fatura, sözleşme, borç ilişkisi)'], ['kambiyo', 'Kambiyo senedi (çek, bono)'], ['ilamli', 'İlamlı (mahkeme kararı)']] },
        { id: 'borclu', ad: 'Borçlu sayısı', tip: 'sayi', varsayilan: 1, enaz: 1, birim: 'kişi', yarim: true },
        { id: 'asama', ad: 'Borç ne zaman ödenir?', tip: 'secim', varsayilan: 'hacizOncesi', secenekler: [
          ['sure', 'Ödeme süresi içinde'], ['hacizOncesi', 'Süre geçtikten sonra, hacizden önce'], ['hacizSonrasi', 'Hacizden sonra, satıştan önce'], ['satis', 'Haczedilen mal satılarak'], ['maas', 'Maaş haczi ile']] },
        { id: 'avukat', ad: 'Alacaklıyı avukat temsil ediyor', tip: 'onay', varsayilan: true },
      ],
      bos: 'Alacak tutarını yazın, masraf dökümü burada oluşsun.',
      hesapla(v) {
        const r = H.icra({ asil: v.asil, islemisFaiz: v.faiz || 0, tur: v.tur, borclu: Math.max(1, Math.round(v.borclu || 1)), avukat: v.avukat, asama: v.asama });
        const acilis = { baslik: 'Takip açılırken alacaklı yatırır', satirlar: [
          satir('Başvurma harcı', r.basvurma),
          ...(r.pesin ? [satir('Peşin harç', r.pesin, 'arti', 'binde 5')] : []),
          ...(v.avukat ? [satir('Vekâletname suret harcı', r.suret), satir('Vekâlet pulu', r.pul)] : []),
          satir('Tebligat', r.tebligat, 'arti', `${tl(O.icra.tebligat)} × borçlu sayısı`),
          satir('Açılış masrafı', r.acilis, 'ara')] };
        const kapanis = { baslik: 'Dosya kapanırken borçlu öder', satirlar: [
          satir('Takip tutarı', r.matrah, 'arti', v.faiz ? 'asıl alacak ve işlemiş faiz' : ''),
          satir('Takip masrafı', r.masraf, 'arti', v.avukat ? 'başvurma ve suret harcı, tebligat' : 'başvurma harcı, tebligat'),
          satir('Tahsil harcı', r.tahsil, 'arti', yuzde(r.oran * 100) + (r.pesin ? ', peşin harç dahil' : '')),
          ...(v.avukat ? [satir('İcra vekâlet ücreti', r.vekalet.ucret, 'arti', `${r.vekalet.maktu ? 'maktu' : 'nispi'}${v.asama === 'sure' ? ', dörtte üçü' : ''}`)] : []),
          satir('Borçlunun ödeyeceği', r.borcluToplam, 'ara')] };
        const eline = { baslik: 'Alacaklıya ödenirken', satirlar: [
          satir('Takip tutarı', r.matrah), satir('Cezaevi harcı', r.cezaevi, 'eksi', '%2, borçluya yansıtılmaz'), satir('Alacaklıya kalan', r.alacakliya, 'ara', 'geri alınan masraflar hariç')] };
        const notlar = ['Takipten sonra işleyen faiz ile haciz, kıymet takdiri ve satış masrafları dahil değildir. Kesin tutarı icra dairesinin kapak hesabı gösterir.'];
        const eski = bugun() > O.icra.bitis;
        if (eski) notlar.unshift(`Harç tutarları ${tarih(O.icra.bitis)} gününe kadar geçerliydi. Yeni yılın tarifesi henüz girilmedi.`);
        const alacakli = v.taraf === 'alacakli';
        return {
          sonuc: alacakli ? ['Takip açılışında yatırılacak', r.acilis] : ['Dosyayı kapatmak için yaklaşık', r.borcluToplam],
          bolumler: alacakli ? [acilis, kapanis, eline] : [kapanis], notlar, damga: eski ? 'Eski tarife' : undefined,
        };
      },
      anlatim: `
        <h2>Masrafı kim öder?</h2>
        <p>Takibi açarken harç ve tebligat giderini alacaklı yatırır. Borç tahsil edilince bu masraf, tahsil harcı ve tarifeye göre hesaplanan vekâlet ücreti borçluya yüklenir. Yüzde iki cezaevi harcı ise alacaklının payından kesilir.</p>
        <h2>Tahsil harcı ne zaman ödendiğine göre değişir</h2>
        <table><thead><tr><th scope="col">Ödeme zamanı</th><th scope="col">Oran</th></tr></thead><tbody>
          <tr><td>Tebliğden sonra, hacizden önce</td><td>%4,55</td></tr><tr><td>Hacizden sonra, satıştan önce</td><td>%9,10</td></tr>
          <tr><td>Haczedilen mal satılarak</td><td>%11,38</td></tr><tr><td>Maaş haczi ile</td><td>%4,55</td></tr></tbody></table>
        <h2>İtiraz ve ödeme süreleri</h2>
        <p>İlamsız takipte yedi gün içinde itiraz edilebilir. Kambiyo senedine dayanan takipte itiraz ve şikâyet süresi beş gün, ödeme süresi on gündür. Ödeme süresi içinde yapılan ödemede vekâlet ücretinin dörtte üçü istenir.</p>`,
      sss: () => [
        ['İcraya başvurma harcı ne kadar?', `${O.icra.bitis.slice(0, 4)} yılında ${tl(O.icra.basvurmaHarci)}. Avukatla açılan takipte ${tl(O.icra.vekaletSuretHarci)} vekâletname suret harcı da alınır.`],
        ['Peşin harç hangi takiplerde alınır?', 'İlama dayanmayan takiplerde alacağın binde beşi peşin alınır ve tahsil harcından düşülür. İlamlı takipte peşin harç yoktur.'],
        ['Tahsil harcı takipten sonra işleyen faizden de alınır mı?', 'Hayır. Harçlar Kanunu m. 20 uyarınca takipten sonra işleyen faiz harcın hesabına katılmaz.'],
        ['Takipten vazgeçilirse ne kadar harç ödenir?', 'Vazgeçilen miktara ait tahsil harcının yarısı alınır. Haczedilen mal satıldıktan sonra vazgeçilirse harcın tamamı alınır (Harçlar Kanunu m. 23).'],
      ],
      ilgili: ['faiz-hesaplama', 'avukatlik-ucreti', 'kira-artisi'],
      dayanak: '492 sayılı Harçlar Kanunu m. 20, 29 ve (1) sayılı tarife; 2004 sayılı İcra ve İflas Kanunu m. 62, 168; 2548 sayılı Kanun; AAÜT m. 11.',
    },

    {
      slug: 'brut-net-maas', sekme: 'Brüt ve net maaş', baslik: 'Brütten nete, netten brüte maaş hesaplama',
      soru: 'Elinize geçen maaş, ay ay',
      rakam: () => { const y = bordroYili(); return [tl(H.maas({ tutar: O.bordro.yillar[y].asgariBrut, yon: 'brut', yil: y }).aylar[0].net), `${y} net asgari ücret`]; },
      meta: 'Brüt maaşı nete, net maaşı brüte çevirin. On iki aylık SGK, gelir vergisi ve damga vergisi dökümü.',
      giris: 'Vergi dilimi yıl içinde değiştiği için on iki ayı ayrı ayrı hesaplar.',
      alanlar: [
        { id: 'yon', ad: 'Çevirme yönü', tip: 'radyo', varsayilan: 'brut', secenekler: [['brut', 'Brütten nete'], ['net', 'Netten brüte']] },
        { id: 'tutar', ad: 'Aylık maaş', tip: 'para', zorunlu: true, ornek: '60.000' },
        { id: 'yil', ad: 'Yıl', tip: 'secim', secenekler: () => Object.keys(O.bordro.yillar).reverse().map((y) => [y, O.vergiDilimleri[y].tahmini ? `${y} (vergi dilimleri tahmini)` : y]), varsayilan: () => String(bordroYili()) },
      ],
      bos: 'Maaşı yazın, on iki aylık döküm burada oluşsun.',
      hesapla(v) {
        const yil = Number(v.yil), r = H.maas({ tutar: v.tutar, yon: v.yon, yil }), o = r.aylar[0], net = v.yon === 'net';
        const notlar = [];
        if (r.tahmini) notlar.push(TAHMINI_VERGI);
        if (o.brut < r.asgariBrut - .01) notlar.push(`Bu tutar ${yil} brüt asgari ücretinin (${tl(r.asgariBrut)}) altında. Tam zamanlı işte asgari ücretin altında ödeme yapılamaz.`);
        const hedef = net ? 'brut' : 'net';
        const degisen = r.aylar.find((a) => Math.abs(a[hedef] - o[hedef]) > .02);
        if (degisen) notlar.push(net ? `Net sabit kalırken brüt, vergi dilimi nedeniyle ${AYLAR[degisen.ay - 1].toLocaleLowerCase('tr')} ayından itibaren değişir.` : `Vergi dilimi nedeniyle ele geçen tutar ${AYLAR[degisen.ay - 1].toLocaleLowerCase('tr')} ayından itibaren değişir.`);
        notlar.push('Ek vergi indirimi (engellilik, sendika, sigorta gibi) ve SGK teşvikleri hesaba katılmadı.');
        return {
          sonuc: [net ? 'Ocak ayı brüt maaş' : 'Ocak ayı net maaş', o[hedef]],
          bolumler: [{ baslik: 'Ocak ayı', satirlar: [
            satir('Brüt maaş', o.brut), satir('SGK işçi payı', o.sgk, 'eksi', '%14'), satir('İşsizlik sigortası', o.issizlik, 'eksi', '%1'),
            satir('Gelir vergisi', o.vergi, 'eksi', 'asgari ücret istisnası düşülmüş'), satir('Damga vergisi', o.damga, 'eksi'), satir('Net maaş', o.net, 'ara')] },
          { baslik: 'Yılın toplamı', satirlar: [
            satir(net ? 'Aylık ortalama brüt' : 'Aylık ortalama net', r.yillik[hedef] / 12, 'bilgi'),
            satir('Yıllık net', r.yillik.net, 'bilgi'), satir('İşverene yıllık maliyet', r.yillik.maliyet, 'bilgi', 'teşviksiz')] }],
          tablo: { baslik: `${yil} aylık döküm`, basliklar: ['Ay', 'Brüt', 'SGK ve işsizlik', 'Gelir vergisi', 'Damga', 'Net'],
            satirlar: r.aylar.map((a) => [AYLAR[a.ay - 1], ...[a.brut, a.sgk + a.issizlik, a.vergi, a.damga, a.net].map((x) => sayi.format(x))]) },
          notlar, damga: r.tahmini ? 'Tahmini' : undefined,
        };
      },
      anlatim: `
        <h2>Brütten nete giden yol</h2>
        <p>Brüt ücretten önce yüzde 14 SGK ve yüzde 1 işsizlik primi kesilir. Kalan tutar gelir vergisi matrahıdır. Asgari ücrete denk gelen kısmın gelir ve damga vergisi alınmaz; bu istisna her çalışanın bordrosunda uygulanır.</p>
        <h2>Maaş neden yıl içinde düşer?</h2>
        <p>Gelir vergisi, yılbaşından itibaren biriken matraha göre artan oranlıdır. Birikim bir üst dilime geçince aynı brütten daha çok vergi kesilir. Netten brüte anlaşmalarda bu fark işverenin maliyetine yansır.</p>
        <p>İşçilik alacağı davalarında hesap brüt ücret üzerinden yapılır. Bordroda görünen ücret gerçek ücretten düşükse, gerçek ücret banka kaydı, tanık ve emsal ücret araştırmasıyla ortaya konabilir.</p>`,
      sss: () => Object.keys(O.bordro.yillar).reverse().slice(0, 2).map((y) => [`${y} net asgari ücret ne kadar?`, `${y} yılında brüt asgari ücret ${tl(O.bordro.yillar[y].asgariBrut)}, net ${tl(H.maas({ tutar: O.bordro.yillar[y].asgariBrut, yon: 'brut', yil: Number(y) }).aylar[0].net)}.`]).concat([
        ['İşçilik alacağı davasında net ücret nasıl kullanılır?', 'Net ücret önce brüte çevrilir, alacaklar brüt üzerinden hesaplanır. Kıdemde ücrete yemek, yol ve düzenli ikramiye gibi haklar da eklenir.'],
      ]),
      ilgili: ['kidem-ihbar-tazminati', 'fazla-mesai-ucreti'],
      dayanak: '5510 sayılı Kanun m. 80-82; 193 sayılı Gelir Vergisi Kanunu m. 23/18, 103; 488 sayılı Damga Vergisi Kanunu.',
    },

    {
      slug: 'faiz-hesaplama', sekme: 'Faiz', baslik: 'Yasal faiz ve ticari faiz hesaplama',
      soru: 'Alacağınıza bugüne kadar işleyen faiz',
      rakam: () => { const f = faizBugun('yasal'); return [yuzde(f.oran), f.tahmini ? 'yıllık kanuni faiz (tahmini)' : 'yıllık kanuni faiz']; },
      meta: 'Kanuni faiz, ticari temerrüt (avans) faizi ve sözleşme faizini dönem dönem hesaplayın.',
      giris: 'Oran değişikliklerini dönemlere böler ve her dönemin faizini ayrı yazar.',
      alanlar: [
        { id: 'anapara', ad: 'Anapara', tip: 'para', zorunlu: true, ornek: '100.000' },
        { id: 'tur', ad: 'Faiz türü', tip: 'secim', varsayilan: 'yasal', secenekler: [['yasal', 'Kanuni faiz'], ['avans', 'Ticari temerrüt faizi (avans)'], ['sozlesme', 'Oranı elle gir']] },
        { id: 'oran', ad: 'Yıllık oran', tip: 'oran', zorunlu: true, goster: (v) => v.tur === 'sozlesme' },
        { id: 'bas', ad: 'Faizin başladığı gün', tip: 'tarih', zorunlu: true, yarim: true },
        { id: 'bit', ad: 'Hesap günü', tip: 'tarih', zorunlu: true, varsayilan: bugun, yarim: true },
      ],
      bos: 'Anaparayı ve faizin başladığı günü yazın, dönemler burada sıralansın.',
      hesapla(v) {
        if (v.bit <= v.bas) return { hata: 'Hesap günü, faizin başladığı günden sonra olmalı.' };
        const r = H.faiz({ anapara: v.anapara, bas: v.bas, bit: v.bit, tur: v.tur, oran: v.oran || 0 });
        if (r.hata) return { hata: `Bu faiz türünde oran tablosu ${tarih(r.hata)} gününden başlıyor. Daha geç bir başlangıç seçin.` };
        const notlar = [];
        if (r.tahmini) notlar.push('2027 oranı, Merkez Bankasının 31 Aralık 2026 günü uygulayacağı orana bağlıdır. Hesapta şu an yürürlükteki oran kullanıldı.');
        if (v.tur === 'yasal' && v.bas < O.yeniKanuniFaizBaslangici && v.bit > O.yeniKanuniFaizBaslangici) notlar.push('Kanuni faizin hesaplanma yöntemi 31.07.2026 günü değişti. Önceki günlere eski oran, sonraki günlere yeni oran uygulandı.');
        notlar.push('Basit faizdir; faize faiz işletilmedi. Yıl 365 gün alındı.');
        return {
          sonuc: ['Faizle birlikte toplam', r.toplam],
          bolumler: [{ baslik: 'İşleyen faiz', satirlar: [
            ...r.satirlar.map((s) => satir(`${tarih(s.bas)} - ${tarih(s.bit)}`, s.tutar, 'arti', `${s.gun} gün, yıllık ${yuzde(s.oran)}${s.tahmini ? ' (tahmini)' : ''}`)),
            satir('Toplam faiz', r.faiz, 'ara')] }, { satirlar: [satir('Anapara', v.anapara)] }],
          notlar, damga: r.tahmini ? 'Tahmini' : undefined,
        };
      },
      anlatim: `
        <h2>Hangi faiz uygulanır?</h2>
        <p>Sözleşmede oran yoksa kanuni faiz uygulanır. Ticari işlerde, daha yüksek olduğu sürece Merkez Bankasının avans oranı istenebilir. Kıdem tazminatında ise bankaların mevduata uyguladığı en yüksek faiz geçerlidir; bankalardan öğrenilen oran "Oranı elle gir" seçeneğiyle hesaplanabilir.</p>
        <h2>Kanuni faiz artık sabit değil</h2>
        <p>31 Temmuz 2026'dan itibaren kanuni faiz, Merkez Bankasının önceki yılın 31 Aralık günü uyguladığı reeskont oranının yüzde sekseni olarak belirleniyor. 30 Haziran'daki oran beş puan veya daha çok farklıysa yılın ikinci yarısında yeni oran geçerli oluyor.</p>
        <h2>Faiz ne zaman başlar?</h2>
        <p>Kural olarak borçlunun temerrüde düştüğü gün başlar: kararlaştırılan ödeme günü, ihtarnamede verilen sürenin sonu ya da takip veya dava günü. Haksız fiilde olay günü esas alınır.</p>`,
      sss: () => { const y = faizBugun('yasal'), a = faizBugun('avans'); return [
        ['Yasal faiz oranı yüzde kaç?', `${tarih(y.bas)} gününden beri yıllık ${yuzde(y.oran)}${y.tahmini ? ' (kesinleşmesi bekleniyor)' : ''}.`],
        ['Ticari temerrüt faizi yüzde kaç?', `Avans faizi ${tarih(a.bas)} gününden beri yıllık ${yuzde(a.oran)}${a.tahmini ? ' (kesinleşmesi bekleniyor)' : ''}.`],
        ['Devam eden dosyalarda yeni kanuni faiz uygulanır mı?', 'Evet, değişikliğin yürürlüğe girdiği 31 Temmuz 2026 gününden sonraki süre için. Önceki günlere eski oran uygulanır; araç dönemleri kendisi böler (3095 sayılı Kanun geçici m. 1, 2).'],
      ]; },
      ilgili: ['icra-takibi-masrafi', 'kidem-ihbar-tazminati', 'avukatlik-ucreti'],
      dayanak: '3095 sayılı Kanun m. 1, 2, 3 (7589 sayılı Kanunla değişik); Türk Borçlar Kanunu m. 117, 120. Oranlar: TCMB.',
    },

    {
      slug: 'fazla-mesai-ucreti', sekme: 'Fazla mesai', baslik: 'Fazla mesai ücreti hesaplama',
      soru: 'Mesai, hafta tatili ve bayram ücretiniz',
      rakam: () => ['1,5 kat', 'saatlik mesai ücreti'],
      meta: 'Fazla mesai, hafta tatili ve bayram çalışması alacağını brüt ve net olarak hesaplayın.',
      giris: 'Fazla mesai, hafta tatili ve bayram çalışmasının karşılığını birlikte hesaplar.',
      alanlar: [
        { id: 'brut', ad: 'Aylık brüt ücret', tip: 'para', zorunlu: true, ornek: '45.000', ipucu: 'Yalnızca neti biliyorsanız <a href="brut-net-maas.html">brüte çevirin</a>.' },
        { id: 'saat', ad: 'Haftada 45 saati aşan süre', tip: 'sayi', birim: 'saat', yarim: true },
        { id: 'hafta', ad: 'Kaç hafta sürdü?', tip: 'sayi', birim: 'hafta', yarim: true },
        { id: 'tatil', ad: 'Çalışılan hafta tatili', tip: 'sayi', birim: 'gün', yarim: true },
        { id: 'bayram', ad: 'Çalışılan bayram ve genel tatil', tip: 'sayi', birim: 'gün', yarim: true },
        { id: 'dilim', ad: 'Gelir vergisi dilimi', tip: 'secim', varsayilan: '15', secenekler: [['15', '%15'], ['20', '%20'], ['27', '%27'], ['35', '%35'], ['40', '%40']] },
        { id: 'indirim', ad: 'Mahkeme indirimi varsayımı', tip: 'oran', ipucu: 'Mesai tanıkla ispatlanırsa mahkeme uygun bir indirim yapabilir. İndirimsiz görmek için boş bırakın.' },
      ],
      bos: 'Ücreti ve çalışılan süreyi yazın, alacak burada hesaplansın.',
      hesapla(v) {
        if (!((v.saat && v.hafta) || v.tatil || v.bayram)) return { eksik: 'Haftalık mesai saatiyle hafta sayısını ya da çalışılan tatil günlerini yazın.' };
        if (v.indirim > 100) return { hata: 'İndirim oranı yüzde 100\'den büyük olamaz.' };
        const r = H.fazlaMesai({ brut: v.brut, haftalikSaat: v.saat || 0, hafta: v.hafta || 0, tatilGunu: v.tatil || 0, bayramGunu: v.bayram || 0, indirim: (v.indirim || 0) / 100, vergiOrani: v.dilim / 100 });
        const s = [];
        if (r.mesai) s.push(satir('Fazla mesai', r.mesai, 'arti', `${v.saat * v.hafta} saat × ${tl(r.saatlik)} × 1,5`));
        if (r.tatil) s.push(satir('Hafta tatili çalışması', r.tatil, 'arti', `${v.tatil} gün × ${tl(r.gunluk)} × 1,5`));
        if (r.bayram) s.push(satir('Bayram ve genel tatil', r.bayram, 'arti', `${v.bayram} gün × ${tl(r.gunluk)}`));
        if (r.indirimTutari) s.push(satir('Mahkeme indirimi', r.indirimTutari, 'eksi', yuzde(v.indirim)));
        s.push(satir('Brüt alacak', r.brut, 'ara'));
        const notlar = ['Bütün süre için aynı ücret kullanıldı. Dava hesabında her dönemin kendi ücreti esas alınır.'];
        if (v.hafta > 261) notlar.unshift('Zamanaşımı beş yıldır; girdiğiniz süre beş yılı aşıyor.');
        return { sonuc: ['Net alacak, yaklaşık', r.net], bolumler: [{ satirlar: s }, { baslik: 'Kesintiler', satirlar: [
          satir('SGK ve işsizlik primi', r.prim, 'eksi'), satir('Gelir vergisi', r.vergi, 'eksi'), satir('Damga vergisi', r.damga, 'eksi')] }], notlar };
      },
      anlatim: `
        <h2>Mesai nasıl hesaplanır?</h2>
        <p>Haftalık kırk beş saati aşan her saat, saatlik ücretin bir buçuk katıyla ödenir. Saatlik ücret, aylık brüt ücretin 225'e bölünmesiyle bulunur. Hafta tatilinde çalışana ek bir buçuk günlük, bayram ve genel tatilde çalışana ek bir günlük ücret ödenir.</p>
        <h2>Nasıl ispatlanır?</h2>
        <p>Puantaj, giriş çıkış kaydı, yazışma ve tanık delil olabilir. İmzalı bordroda mesai ödemesi görünüyorsa daha fazlasını ispat zorlaşır; ihtirazi kayıt konup konmadığına bakın.</p>
        <h2>Sözleşmede "mesai ücrete dahildir" yazıyorsa</h2>
        <p>Bu hüküm yılda en çok 270 saat için geçerli kabul edilir. Aşan kısım ayrıca istenebilir. Ücreti ödenmeyen fazla mesai, işçiye haklı fesih imkânı verebilir.</p>`,
      sss: () => [
        ['Fazla mesai alacağında zamanaşımı kaç yıldır?', 'Beş yıldır. Süre, her ayın ücretinin ödenmesi gereken günden ayrı ayrı işler.'],
        ['Hakkaniyet indirimi ne zaman yapılır?', 'Fazla çalışma tanık beyanına dayanıyorsa mahkeme uygun bir indirim yapabilir. Yazılı kayıtla ispatlanan çalışmada indirim yapılmaz.'],
        ['Fazla mesaiye hangi faiz uygulanır?', 'Ücret niteliğinde olduğu için mevduata uygulanan en yüksek faiz istenir (İş Kanunu m. 34).'],
      ],
      ilgili: ['kidem-ihbar-tazminati', 'brut-net-maas', 'faiz-hesaplama'],
      dayanak: '4857 sayılı İş Kanunu m. 32, 34, 41, 46, 47; 2429 sayılı Kanun.',
    },

    {
      slug: 'avukatlik-ucreti', sekme: 'Vekâlet ücreti', baslik: 'Vekâlet ücreti hesaplama',
      soru: 'Davayı kaybedenin ödeyeceği avukatlık ücreti',
      rakam: () => [yuzde(O.aaut.nispi[0][1] * 100), `ilk ${new Intl.NumberFormat('tr-TR').format(O.aaut.nispi[0][0])} TL için nispi oran`],
      meta: 'Avukatlık Asgari Ücret Tarifesine göre dava ve icra vekâlet ücretini hesaplayın.',
      giris: 'Karşı tarafa yükletilecek vekâlet ücretini Avukatlık Asgari Ücret Tarifesine göre hesaplar.',
      alanlar: [
        { id: 'is', ad: 'İşin türü', tip: 'radyo', varsayilan: 'dava', secenekler: [['dava', 'Dava'], ['icra', 'İcra takibi']] },
        { id: 'tutar', ad: 'Kabul edilen veya takip edilen tutar', tip: 'para', zorunlu: true, ornek: '500.000', ipucu: 'Kira tespiti, tahliye ve nafaka davalarında bir yıllık tutarı yazın.' },
        { id: 'mahkeme', ad: 'Mahkeme', tip: 'secim', varsayilan: 'asliye', goster: (v) => v.is === 'dava', secenekler: () => Object.entries(O.aaut.mahkemeler).map(([k, [ad]]) => [k, ad]) },
        { id: 'sure', ad: 'Borç ödeme süresi içinde ödendi', tip: 'onay', goster: (v) => v.is === 'icra' },
      ],
      bos: 'Tutarı yazın, tarifeye göre ücret burada hesaplansın.',
      hesapla(v) {
        const notlar = [], n = H.nispi(v.tutar);
        const dilimler = { baslik: 'Nispi tarife', satirlar: [...n.satirlar.map((s) => satir(`${sayi.format(s.matrah)} TL`, s.tutar, 'arti', yuzde(s.oran * 100))), satir('Nispi ücret', n.toplam, 'ara')] };
        let ucret, bolumler = [dilimler];
        if (v.is === 'dava') {
          const r = H.davaVekalet(v.tutar, v.mahkeme);
          ucret = r.ucret;
          if (r.altUygulandi) notlar.push(`Nispi ücret, bu mahkeme için belirlenen ${tl(r.alt)} alt sınırın altında kaldığı için alt sınır uygulandı.`);
          if (r.tavanUygulandi) notlar.push('Ücret, kabul edilen tutarı geçemeyeceği için tutarla sınırlandı.');
        } else {
          const r = H.icraVekalet(v.tutar, v.sure);
          ucret = r.ucret;
          if (r.maktu) { bolumler = [{ baslik: 'Maktu tarife', satirlar: [satir('İcra takibi maktu ücreti', r.tam, 'ara')] }]; notlar.push(`${tl(O.aaut.icraMaktuSiniri)} ve altındaki takiplerde maktu ücret uygulanır; ücret takip tutarını geçemez.`); }
          if (v.sure) notlar.push('Ödeme süresi içinde ödendiği için ücretin dörtte üçü alındı.');
        }
        notlar.push('Bu tutar karşı tarafa yükletilecek ücrettir. Müvekkille kararlaştırılan akdi ücret ayrıdır ve tarifenin altında olamaz.');
        return { sonuc: ['Vekâlet ücreti', ucret], bolumler, notlar };
      },
      anlatim: () => `
        <h2>Tarifedeki maktu ücretler</h2>
        <p>Konusu para olmayan işlerde aşağıdaki tutarlar uygulanır. Bunlar tarifenin en az tutarlarıdır.</p>
        <table><thead><tr><th scope="col">İş</th><th scope="col">En az ücret</th></tr></thead><tbody>${O.aaut.maktu.map(([a, t]) => `<tr><td>${a}</td><td>${new Intl.NumberFormat('tr-TR').format(t)} TL</td></tr>`).join('')}</tbody></table>
        <h2>İki ayrı vekâlet ücreti vardır</h2>
        <p>Mahkemenin veya icra dairesinin karşı tarafa yüklediği ücret tarifeye göre belirlenir. Avukatla müvekkil arasındaki ücret ise aralarındaki sözleşmeye bağlıdır. Mahkeme, karar gününde yürürlükte olan tarifeyi uygular.</p>`,
      sss: () => [
        ['İcra takibinde vekâlet ücreti ne kadar?', `${tl(O.aaut.icraMaktuSiniri)} ve altındaki takiplerde maktu ${tl(O.aaut.icraMaktu)} uygulanır ve ücret takip tutarını geçemez. Bu tutarın üzerinde nispi tarife uygulanır.`],
        ['Nispi ücret maktunun altında kalırsa ne olur?', 'Mahkemenin maktu ücreti uygulanır. Ancak ücret, kabul veya reddedilen tutarı geçemez (AAÜT m. 13).'],
        ['Hangi tarihteki tarife esas alınır?', 'Hükmün verildiği tarihte yürürlükte olan tarife (AAÜT m. 21).'],
      ],
      ilgili: ['icra-takibi-masrafi', 'faiz-hesaplama', 'kira-artisi'],
      dayanak: 'Avukatlık Asgari Ücret Tarifesi m. 9, 11, 13, 21 (3 Kasım 2026 tarihli ve 33419 sayılı Resmî Gazete); 1136 sayılı Avukatlık Kanunu m. 164.',
    },
  ];

  globalThis.ARACLAR = ARACLAR;
  /** "25.000,50", "25000.50" ve "25000" yazımlarını kabul eder. */
  function sayiOku(m) {
    m = m.replace(/[^\d.,]/g, '');
    if (!m) return null;
    if (m.includes(',')) m = m.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(m)) m = m.replace(/\./g, '');
    const n = Number(m);
    return Number.isFinite(n) ? n : null;
  }
  globalThis.BICIM = { sayiOku, tl, yuzde, tarih, ayAdi, bugun, sayi, satir };
})();
