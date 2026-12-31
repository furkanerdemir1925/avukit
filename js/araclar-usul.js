/* Dava, süre, belge ve büro araçları; kategoriler ve arama sözcükleri. */
(function () {
  const O = globalThis.ORANLAR, H = globalThis.HESAP, S = globalThis.SURELER;
  const { tl, yuzde, tarih, bugun, sayi, satir } = globalThis.BICIM;
  const GUNLER = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];
  const gunlu = (iso) => `${tarih(iso)} ${GUNLER[H.haftaGunu(iso)]}`;
  const eskiHarc = () => bugun() > O.dava.bitis;

  globalThis.ARACLAR.push(
    {
      slug: 'sure-hesaplama', yilsiz: true, sekme: 'Süre hesabı', baslik: 'Dava ve itiraz süresi hesaplama',
      soru: 'İstinaf, temyiz, itiraz ve cevap süresinin son günü',
      anahtar: 'istinaf temyiz itiraz cevap son gün adli tatil tebligat e-tebligat hak düşürücü',
      meta: 'İstinaf, temyiz, ödeme emrine itiraz, cevap ve dava açma süresinin son gününü adli tatil, e-tebligat ve resmî tatile göre hesaplayın.',
      giris: 'Tebliğ tarihini yazın; adli tatil, e-tebligat ve resmî tatiller hesaba katılsın.',
      alanlar: [
        { id: 'islem', ad: 'İşlem', tip: 'secim', varsayilan: S.gruplar[0].isler[0].id, secenekler: () => [...S.gruplar.map((g) => ({ grup: g.ad, secenekler: g.isler.map((i) => [i.id, `${i.ad}, ${i.miktar} ${i.birim}`]) })), { grup: 'Diğer', secenekler: [['ozel', 'Süreyi elle gir']] }] },
        { id: 'miktar', ad: 'Süre', tip: 'sayi', birim: '', zorunlu: true, yarim: true, goster: (v) => v.islem === 'ozel' },
        { id: 'birim', ad: 'Birim', tip: 'secim', varsayilan: 'gün', yarim: true, secenekler: [['gün', 'Gün'], ['hafta', 'Hafta'], ['ay', 'Ay'], ['yıl', 'Yıl']], goster: (v) => v.islem === 'ozel' },
        { id: 'kural', ad: 'Adli tatil kuralı', tip: 'secim', varsayilan: 'yok', secenekler: () => [['yok', 'Uygulanmaz'], ...Object.entries(S.adliTatil).map(([k, a]) => [k, a.secenek])], goster: (v) => v.islem === 'ozel' },
        { id: 'teblig', ad: 'Tebliğ tarihi', tip: 'tarih', genis: true, zorunlu: true, ipucu: 'Süre tefhimle başlıyorsa tefhim gününü yazın.' },
        { id: 'eteb', ad: 'Elektronik tebligat (muhatabın adresine ulaştığı günü yazdım)', tip: 'onay' },
        { id: 'tatilsiz', ad: 'Adli tatilde de görülen iş', tip: 'onay', goster: (v) => { const i = S.bul(v.islem); return i ? !!i.kural : v.kural !== 'yok'; } },
      ],
      bos: 'Tebliğ tarihini yazın, son gün burada hesaplansın.',
      hesapla(v) {
        const i = S.bul(v.islem) ?? { ad: 'Elle girilen süre', miktar: v.miktar, birim: v.birim, kural: v.kural === 'yok' ? null : v.kural };
        if (!Number.isInteger(i.miktar) || i.miktar > 3650) return { hata: 'Süreyi tam sayı olarak yazın.' };
        const r = H.sonGun({ teblig: v.teblig, miktar: i.miktar, birim: i.birim, kural: v.tatilsiz ? null : i.kural, eTebligat: v.eteb });
        const notlar = [];
        if (i.not) notlar.push(i.not);
        if (i.kural && !v.tatilsiz && r.adimlar.some(([ad]) => ad.endsWith('uzatması'))) notlar.push(S.adliTatil[i.kural].uyari);
        if (S.tatiller.yarim.includes(r.son) || r.son.endsWith('-10-28')) notlar.push('Son gün yarım gün tatil. Elden yapılacak işlemi saat 13.00\'ten önce bitirin.');
        if (r.son.slice(0, 4) < S.tatiller.ilkYil) notlar.push(`${S.tatiller.ilkYil} öncesinin dinî bayram günleri tabloda yok; son günü takvimden kontrol edin.`);
        const kalan = H.tarihFarki(bugun(), r.son).gun;
        notlar.push(r.son < bugun() ? `Bu süre ${kalan} gün önce doldu.` : kalan === 0 ? 'Bugün son gün.' : `Bugünden itibaren ${kalan} gün var.`);
        if (r.son.slice(0, 4) > S.tatiller.sonYil) notlar.unshift(`${S.tatiller.sonYil} sonrasının dinî bayram günleri tabloda yok; son günü takvimden kontrol edin.`);
        notlar.push('Süreyi kaçırmamak için sonucu tebliğ mazbatası ve ilgili maddeyle karşılaştırın. İdari izin süreyi uzatmaz. Kadastro, kamulaştırma ve vergi usulündeki özel süreler kapsam dışıdır.');
        return { sonuc: ['Son gün', gunlu(r.son)], ustbilgi: `${i.ad}, ${i.miktar} ${i.birim}${i.madde ? ` (${i.madde})` : ''}`,
          bolumler: [{ satirlar: [satir(v.eteb ? 'Adrese ulaştığı gün' : 'Tebliğ', gunlu(v.teblig)), ...r.adimlar.map(([ad, t]) => satir(ad, gunlu(t))), satir('Son gün', gunlu(r.son), 'ara')] }], notlar };
      },
      anlatim: () => `
        <h2>Süreler nasıl işler?</h2>
        <p>Gün olarak belirlenen sürede tebliğ günü sayılmaz. Hafta ve ay olarak belirlenen süre, son hafta veya ayda başladığı güne denk gelen günde biter. Son gün tatile rastlarsa süre, tatili izleyen ilk iş gününde sona erer.</p>
        <h2>Kanun yolu ve itiraz süreleri</h2>
        <table><thead><tr><th scope="col">İşlem</th><th scope="col">Dayanak</th><th scope="col">Süre</th></tr></thead><tbody>${S.gruplar.flatMap((g) => g.isler).map((i) => `<tr><td>${i.ad}</td><td>${i.madde}</td><td>${i.miktar} ${i.birim}</td></tr>`).join('')}</tbody></table>
        <h2>Adli tatil</h2>
        <p>Adli tatil her yıl 20 Temmuz'da başlar, 31 Ağustos'ta biter. Bu aralıkta dolan süreler ${Object.values(S.adliTatil).map((a) => a.metin).join(', ')} uzamış sayılır. Adli tatilde de görülen işlerde uzama olmaz.</p>`,
      sss: () => [
        ['Elektronik tebligat ne zaman yapılmış sayılır?', 'Muhatabın elektronik adresine ulaştığı tarihi izleyen beşinci günün sonunda (7201 sayılı Kanun m. 7/a). Belgenin daha önce açılması bu tarihi değiştirmez.'],
        ['Son gün hafta sonuna gelirse ne olur?', 'Süre, tatili izleyen ilk iş gününün mesai bitimine kadar uzar. UYAP üzerinden yapılan işlemlerde aynı gün saat 00.00\'a kadar vakit vardır.'],
        ['İcra takibinde itiraz süresi adli tatilde uzar mı?', 'Hayır. Ödeme emrine itiraz süresi adli tatil uzatmasından yararlanmaz. İcra mahkemesinin baktığı işler de ivedi sayılır (İİK m. 18) ve adli tatilde görülür.'],
      ],
      ilgili: ['tarih-hesaplama', 'dava-harci-hesaplama', 'avukatlik-ucreti'],
      dayanak: S.dayanak,
    },

    {
      slug: 'dava-harci-hesaplama', sekme: 'Dava harcı', baslik: 'Dava harcı hesaplama',
      soru: 'Başvurma, peşin ve karar harcı',
      anahtar: 'peşin harç nispi maktu başvurma karar ilam harcı dava açma masrafı binde 68,31 istinaf harcı',
      meta: 'Nispi ve maktu davalarda başvurma harcı, peşin harç ile karar ve ilam harcını hesaplayın.',
      giris: 'Dava açılırken yatırılacak harcı ve hüküm sonunda kalan karar harcını gösterir.',
      alanlar: [
        { id: 'tur', ad: 'Davanın konusu', tip: 'radyo', varsayilan: 'nispi', secenekler: [['nispi', 'Para veya değeri belli'], ['maktu', 'Değeri belli değil']] },
        { id: 'deger', ad: 'Dava değeri', tip: 'para', zorunlu: true, ornek: '500.000', goster: (v) => v.tur === 'nispi' },
        { id: 'mahkeme', ad: 'Mahkeme', tip: 'secim', varsayilan: 'asliye', secenekler: [['asliye', 'Asliye hukuk, ticaret, iş, aile, idare'], ['sulh', 'Sulh hukuk, icra mahkemesi']] },
        { id: 'cismani', ad: 'Ölüm veya bedensel zarar nedeniyle tazminat', tip: 'onay', goster: (v) => v.tur === 'nispi' },
        { id: 'avukat', ad: 'Dava vekille açılıyor', tip: 'onay', varsayilan: true },
      ],
      bos: 'Dava değerini yazın, harç dökümü burada oluşsun.',
      hesapla(v) {
        const r = H.davaHarci({ tur: v.tur, mahkeme: v.mahkeme, deger: v.deger || 0, cismani: v.cismani, avukat: v.avukat });
        const n = v.tur === 'nispi', notlar = [];
        if (r.altSinir) notlar.push(`Peşin kısım, ${tl(O.dava.maktuKarar)} maktu karar harcının altında kaldığı için bu tutardan alındı.`);
        notlar.push('Gider avansı ayrıca yatırılır; tutarı taraf sayısına ve davanın türüne göre değişir.');
        if (n) notlar.push('Tüketicinin açtığı davalar gibi harçtan muaf işlerde bu tutarlar alınmaz.');
        if (eskiHarc()) notlar.unshift(`Harç tutarları ${tarih(O.dava.bitis)} gününe kadar geçerliydi. Yeni yılın tarifesi henüz girilmedi.`);
        return { sonuc: ['Dava açılırken yatırılacak', r.toplam], damga: eskiHarc() ? 'Eski tarife' : undefined, bolumler: [
          { baslik: 'Dava açılırken', satirlar: [satir('Başvurma harcı', r.basvurma, 'arti', 'her davada bir kez'), satir(n ? 'Peşin karar harcı' : 'Maktu karar harcı', r.pesin, 'arti', n ? (v.cismani ? 'son harcın yirmide biri, baştan yatırılır' : 'son harcın dörtte biri, baştan yatırılır') : ''),
            ...(v.avukat ? [satir('Vekâletname suret harcı', r.suret), satir('Vekâlet pulu', r.pul)] : []), satir('Toplam', r.toplam, 'ara')] },
          ...(n ? [{ baslik: 'Davanın tamamı kabul edilirse', satirlar: [satir('Karar ve ilam harcı', r.karar, 'arti', `kaybeden öder, binde ${new Intl.NumberFormat('tr-TR').format(O.dava.nispiOran * 1000)}`), satir('Peşin yatırılan', r.pesin, 'eksi'), satir('Kalan harç', r.kalan, 'ara')] }] : []),
        ], notlar };
      },
      anlatim: () => `
        <h2>Hangi harçlar alınır?</h2>
        <p>Her davada maktu başvurma harcı alınır. Konusu para olan veya para ile ölçülebilen davalarda buna, dava değerinin binde 68,31'i oranında karar ve ilam harcı eklenir. Bunun dörtte biri dava açılırken, kalanı kararın tebliğinden itibaren bir ay içinde ödenir. Ölüm ve bedensel zarar nedeniyle açılan tazminat davalarında peşin kısım yirmide birdir.</p>
        <h2>Kanun yolu ve diğer harçlar</h2>
        <table><thead><tr><th scope="col">Harç</th><th scope="col">${O.dava.bitis.slice(0, 4)} tutarı</th></tr></thead><tbody>${O.dava.kanunYolu.map(([a, t]) => `<tr><td>${a}</td><td>${tl(t)}</td></tr>`).join('')}</tbody></table>`,
      sss: () => [
        ['Asliye hukuk mahkemesinde başvurma harcı ne kadar?', `${O.dava.bitis.slice(0, 4)} yılında ${tl(O.dava.basvurma.asliye)}. Sulh hukuk mahkemesinde ${tl(O.dava.basvurma.sulh)}.`],
        ['Dava reddedilirse nispi harç ödenir mi?', `Hayır. Ret kararında maktu karar harcı (${tl(O.dava.maktuKarar)}) alınır; fazla yatırılan peşin harç istek üzerine geri verilir.`],
        ['Kalan harç ödenmezse karar tebliğe çıkar mı?', 'Evet. Bakiye karar harcının ödenmemesi hükmün tebliğine, takibe konulmasına ve kanun yoluna başvurulmasına engel olmaz (Harçlar Kanunu m. 28/a).'],
      ],
      ilgili: ['avukatlik-ucreti', 'sure-hesaplama', 'icra-takibi-masrafi'],
      dayanak: '492 sayılı Harçlar Kanunu m. 28 ve (1) sayılı tarife; 98 Seri No.lu Harçlar Kanunu Genel Tebliği.',
    },

    {
      slug: 'tarih-hesaplama', yilsiz: true, sekme: 'Tarih hesabı', baslik: 'Tarih ve gün hesaplama',
      soru: 'İki tarih arası, gün ekleme ve iş günü',
      anahtar: 'gün sayısı iki tarih arası kaç gün iş günü ekle çıkar',
      meta: 'İki tarih arasındaki gün, ay, yıl ve iş günü sayısını bulun; tarihe gün, hafta, ay veya yıl ekleyin.',
      giris: 'İki tarih arasını sayar veya bir tarihe süre ekler. Resmî tatilleri iş günü saymaz.',
      alanlar: [
        { id: 'is', ad: 'Hesap', tip: 'radyo', varsayilan: 'fark', secenekler: [['fark', 'İki tarih arası'], ['ekle', 'Süre ekle veya çıkar']] },
        { id: 'bas', ad: 'Başlangıç', tip: 'tarih', genis: true, zorunlu: true, varsayilan: bugun },
        { id: 'bit', ad: 'Bitiş', tip: 'tarih', genis: true, zorunlu: true, goster: (v) => v.is === 'fark' },
        { id: 'miktar', ad: 'Süre', tip: 'sayi', birim: '', zorunlu: true, yarim: true, goster: (v) => v.is === 'ekle' },
        { id: 'birim', ad: 'Birim', tip: 'secim', varsayilan: 'gün', yarim: true, secenekler: [['gün', 'Gün'], ['hafta', 'Hafta'], ['ay', 'Ay'], ['yıl', 'Yıl']], goster: (v) => v.is === 'ekle' },
        { id: 'geri', ad: 'Geriye doğru say', tip: 'onay', goster: (v) => v.is === 'ekle' },
      ],
      bos: 'Tarihleri yazın, sonuç burada görünsün.',
      hesapla(v) {
        if (v.is === 'ekle') {
          if (!Number.isInteger(v.miktar) || v.miktar > 36500) return { hata: 'Süreyi tam sayı olarak yazın.' };
          const s = H.tarihEkle(v.bas, v.geri ? -v.miktar : v.miktar, v.birim), t = H.tatilMi(s);
          return { sonuc: ['Bulunan tarih', gunlu(s)], bolumler: [{ satirlar: [satir('Başlangıç', gunlu(v.bas)), satir(v.geri ? 'Çıkarılan süre' : 'Eklenen süre', `${v.miktar} ${v.birim}`)] }], notlar: t && t !== 'cumartesi' && t !== 'pazar' ? [`Bu gün resmî tatil: ${t}.`] : [] };
        }
        const r = H.tarihFarki(v.bas, v.bit);
        if (r.gun > 36600) return { hata: 'En çok yüz yıllık bir aralık hesaplanabilir. Tarihleri kontrol edin.' };
        const son = v.bas > v.bit ? v.bas : v.bit, ilk = v.bas > v.bit ? v.bit : v.bas;
        return { sonuc: ['Aradaki süre', `${new Intl.NumberFormat('tr-TR').format(r.gun)} gün`], bolumler: [{ satirlar: [
          satir('Başlangıç', gunlu(ilk)), satir('Bitiş', gunlu(son)), satir('Yıl, ay, gün', `${r.yil} yıl ${r.ay} ay ${r.artan} gün`), satir('İş günü', `${r.isGunu} gün`)] }],
          notlar: ['Başlangıç günü sayılmaz, bitiş günü sayılır.', ...(ilk.slice(0, 4) < S.tatiller.ilkYil || son.slice(0, 4) > S.tatiller.sonYil ? [`Dinî bayramlar yalnızca ${S.tatiller.ilkYil} ile ${S.tatiller.sonYil} yılları arasında iş günü sayısından düşülür.`] : [])] };
      },
      anlatim: `<h2>Gün nasıl sayılır?</h2><p>Başlangıç günü sayılmaz, bitiş günü sayılır. İş günü hesabında cumartesi, pazar ve resmî tatiller dışarıda bırakılır. Yarım gün tatil olan arife günleri iş günü sayılır.</p><p>Usul süresi hesaplıyorsanız <a href="sure-hesaplama.html">süre hesaplama</a> aracını kullanın; o araç adli tatili ve elektronik tebligatı da dikkate alır.</p>`,
      sss: () => [['Ay olarak verilen süre 31 çeken aydan başlarsa ne olur?', 'Bitiş ayında o gün yoksa süre ayın son günü biter. 31 Ocak gününe bir ay eklenince şubat ayının son günü bulunur.']],
      ilgili: ['sure-hesaplama', 'faiz-hesaplama', 'kidem-ihbar-tazminati'],
      dayanak: '6100 sayılı HMK m. 92, 93; 2429 sayılı Ulusal Bayram ve Genel Tatiller Hakkında Kanun.',
    },

    {
      slug: 'udf-acma', yilsiz: true, sekme: 'UDF aç', baslik: 'UDF dosyası açma ve PDF yapma', ozel: 'udf',
      soru: 'UYAP belgesini programsız aç, PDF yap',
      anahtar: 'udf açma udf pdf çevirme uyap doküman editörü udf word metin dönüştürme',
      meta: 'UDF dosyasını UYAP Doküman Editörü kurmadan tarayıcıda açın, PDF olarak kaydedin veya metnini kopyalayın. Dosya cihazınızdan çıkmaz.',
      giris: 'UYAP Doküman Editörü kurmadan belgeyi görün, PDF olarak kaydedin veya metnini alın. Dosya cihazınızdan çıkmaz.',
      alanlar: [],
      anlatim: `<h2>UDF nedir?</h2><p>UDF, UYAP'ta dilekçe, karar ve tutanakların tutulduğu belge biçimidir. Word ve PDF okuyucular bu biçimi açmaz; normalde UYAP Doküman Editörü gerekir. Bu sayfa belgeyi doğrudan tarayıcıda okur.</p>
        <h2>UDF nasıl PDF yapılır?</h2><p>Dosyayı seçin, belge açılınca "PDF olarak kaydet" düğmesine basın ve yazdırma penceresinde hedef olarak PDF'i seçin.</p>
        <h2>Sınırları</h2><p>Metin, biçim, tablo ve görseller gösterilir. Sayfa düzeni özgün programdakinden biraz farklı olabilir. Elektronik imza doğrulanmaz; resmî işlemde belgenin aslını kullanın.</p>`,
      sss: () => [
        ['Dosyam bir yere yükleniyor mu?', 'Hayır. Belge tarayıcınızın içinde açılır, sunucuya gönderilmez ve kaydedilmez.'],
        ['UDF dosyası telefonda açılır mı?', 'Evet. Bu sayfayı telefonun tarayıcısında açıp dosyayı seçmeniz yeterlidir.'],
        ['UDF belgesini Word\'e nasıl aktarırım?', '"Metni kopyala" düğmesiyle metni alıp Word\'e yapıştırabilirsiniz. Tablo ve görseller bu yolla aktarılmaz.'],
      ],
      ilgili: ['tutari-yaziya-cevirme', 'sure-hesaplama', 'dava-harci-hesaplama'],
    },

    {
      slug: 'tutari-yaziya-cevirme', yilsiz: true, sekme: 'Tutarı yazıya çevir', baslik: 'Tutarı yazıya çevirme',
      soru: 'Senet, makbuz ve dilekçe için yazıyla tutar',
      anahtar: 'rakamı yazıya çevirme sayı okunuşu yalnız çek senet yazıyla para',
      meta: 'Rakamla yazılan parayı senet, çek, makbuz ve dilekçe için yazıya çevirin.',
      giris: 'Rakamla yazdığınız tutarı bitişik, ayrı ve büyük harfli olarak yazıya döker.',
      alanlar: [{ id: 'tutar', ad: 'Tutar', tip: 'para', zorunlu: true, ornek: '25.750,50' }],
      bos: 'Tutarı yazın, yazıyla karşılığı burada görünsün.',
      hesapla(v) {
        if (v.tutar >= 1e13) return { hata: 'En çok 9 trilyon 999 milyar TL çevrilebilir.' };
        const r = H.tutarYazi(v.tutar), b = r.bitisik;
        return { sonuc: ['Yazıyla', r.ayri], uzun: true, bolumler: [{ satirlar: [
          satir('Çek, senet ve makbuz için', `Yalnız ${b}`, 'metin'), satir('Büyük harfle', b.toLocaleUpperCase('tr-TR'), 'metin'), satir('Dilekçe için', `${sayi.format(v.tutar)} TL (${r.ayri})`, 'metin')] }], notlar: [] };
      },
      anlatim: `<h2>Bitişik mi ayrı mı yazılır?</h2><p>Sayılar metin içinde ayrı yazılır: yirmi beş bin. Çek, senet ve makbuz gibi para belgelerinde araya ekleme yapılmasın diye bitişik yazılır: yirmibeşbin.</p>`,
      sss: () => [['Senette rakam ve yazı farklıysa hangisi geçerlidir?', 'Yazıyla gösterilen bedel geçerlidir (Türk Ticaret Kanunu m. 676).']],
      ilgili: ['serbest-meslek-makbuzu', 'udf-acma', 'icra-takibi-masrafi'],
      dayanak: '6102 sayılı Türk Ticaret Kanunu m. 676, 778; TDK Yazım Kılavuzu, sayıların yazılışı.',
    },

    {
      slug: 'serbest-meslek-makbuzu', sekme: 'Meslek makbuzu', baslik: 'Serbest meslek makbuzu hesaplama',
      soru: 'Brüt, net, stopaj ve KDV',
      anahtar: 'smm avukat makbuz stopaj kdv net brüt tahsilat',
      meta: 'Avukat serbest meslek makbuzunda brüt ücret, stopaj, KDV ve tahsil edilecek tutarı hesaplayın.',
      giris: 'Brütten, netten veya KDV dahil tutardan makbuzun bütün satırlarını çıkarır.',
      alanlar: [
        { id: 'esas', ad: 'Anlaşılan tutar', tip: 'secim', varsayilan: 'brut', secenekler: [['brut', 'Brüt ücret (KDV hariç)'], ['net', 'Net ücret (stopaj sonrası, KDV hariç)'], ['kdvli', 'KDV dahil tutar']] },
        { id: 'tutar', ad: 'Tutar', tip: 'para', zorunlu: true, ornek: '50.000' },
        { id: 'musteri', ad: 'Ödemeyi yapan', tip: 'radyo', varsayilan: 'kisi', secenekler: [['kisi', 'Gerçek kişi'], ['sirket', 'Şirket veya kurum']] },
      ],
      bos: 'Tutarı yazın, makbuz satırları burada oluşsun.',
      hesapla(v) {
        const st = v.musteri === 'sirket', r = H.makbuz({ tutar: v.tutar, esas: v.esas, stopajli: st });
        return { sonuc: ['Tahsil edilecek', r.tahsil], bolumler: [{ baslik: 'Makbuz', satirlar: [
          satir('Brüt ücret', r.brut), satir('Gelir vergisi stopajı', r.stopaj, 'eksi', st ? yuzde(O.makbuz.stopaj * 100) : 'ödeyen kesinti yapmaz'), satir('Net ücret', r.net, 'ara'),
          satir('KDV', r.kdv, 'arti', yuzde(O.makbuz.kdv * 100)), satir('Tahsil edilecek', r.tahsil, 'ara')] }],
          notlar: [st ? 'Stopajı ödemeyi yapan keser ve sizin adınıza vergi dairesine yatırır; yıllık beyannamede mahsup edilir.' : 'Vergi kesme yükümlülüğü olmayan gerçek kişi stopaj yapmaz. Ticari işi için ödeme yapan tacir ise stopaj yapar; o durumda "Şirket veya kurum" seçin.', 'KDV tevkifatı ve indirimli oran uygulanan işler hesaba katılmadı.'] };
      },
      anlatim: `<h2>Stopaj ne zaman kesilir?</h2><p>Şirketler, kamu kurumları, dernekler ve ticari kazancı gerçek usulde vergilenenler avukata ödeme yaparken yüzde 20 gelir vergisi keser. Bu yükümlülüğü olmayan gerçek kişiler kesinti yapmaz. KDV her iki durumda da brüt ücret üzerinden yüzde 20 hesaplanır.</p>
        <h2>Karşı taraf vekâlet ücreti</h2><p>Mahkemenin hükmettiği tutara KDV'nin dahil olup olmadığı makbuzu değiştirir. KDV dahil kabul ediyorsanız "KDV dahil tutar" seçeneği brüt ücreti geriye doğru bulur.</p>`,
      sss: () => [['Net ücretten brüte nasıl dönülür?', 'Stopaj kesilecekse net ücret 0,80\'e bölünür. 80.000 TL net ücretin brütü 100.000 TL, stopajı 20.000 TL, KDV\'si 20.000 TL\'dir.']],
      ilgili: ['avukatlik-ucreti', 'tutari-yaziya-cevirme'],
      dayanak: '193 sayılı Gelir Vergisi Kanunu m. 65, 94; 3065 sayılı Katma Değer Vergisi Kanunu.',
    },
  );

  // Eski araçların arama sözcükleri
  Object.entries({
    'kira-artisi': 'tüfe zam oranı ev sahibi kiracı kira tespiti', 'kidem-ihbar-tazminati': 'işçi alacağı tazminat tavan izin ücreti fesih',
    'icra-takibi-masrafi': 'kapak hesabı tahsil harcı peşin harç takip açma cezaevi harcı', 'brut-net-maas': 'ücret bordro asgari ücret netten brüte vergi dilimi',
    'faiz-hesaplama': 'yasal faiz kanuni avans ticari temerrüt işlemiş faiz', 'fazla-mesai-ucreti': 'fazla çalışma hafta tatili ubgt işçilik', 'avukatlik-ucreti': 'aaüt vekalet ücreti nispi maktu tarife',
  }).forEach(([s, a]) => { globalThis.ARACLAR.find((t) => t.slug === s).anahtar = a; });

  const KATEGORILER = [
    { id: 'is', ad: 'İş ve maaş', renk: 'yesil', araclar: ['kidem-ihbar-tazminati', 'brut-net-maas', 'issizlik-maasi', 'fazla-mesai-ucreti', 'yillik-izin', 'ise-iade-tazminati', 'rapor-parasi', 'dogum-izni'] },
    { id: 'kira', ad: 'Kira ve taşınmaz', renk: 'pembe', araclar: ['kira-artisi', 'tahliye-suresi', 'tapu-harci', 'kira-geliri-vergisi', 'isyeri-kira-stopaji'] },
    { id: 'miras', ad: 'Aile ve miras', renk: 'turkuaz', araclar: ['miras-payi', 'veraset-intikal-vergisi', 'katilma-alacagi', 'nafaka-artisi'] },
    { id: 'icra', ad: 'İcra ve alacak', renk: 'mavi', araclar: ['icra-takibi-masrafi', 'faiz-hesaplama', 'maas-haczi', 'cek-ibraz-suresi', 'gecikme-zammi'] },
    { id: 'dava', ad: 'Dava ve süre', renk: 'lila', araclar: ['sure-hesaplama', 'dava-harci-hesaplama', 'avukatlik-ucreti', 'istinaf-temyiz-siniri', 'arabuluculuk-ucreti', 'kismen-kabul', 'islah-harci', 'zamanasimi-hesaplama', 'tarih-hesaplama'] },
    { id: 'ceza', ad: 'Ceza ve infaz', renk: 'turuncu', araclar: ['infaz-hesaplama', 'ceza-artirim-indirim', 'ceza-zamanasimi', 'adli-para-cezasi'] },
    { id: 'belge', ad: 'Belge ve vergi', renk: 'sari', araclar: ['udf-acma', 'tutari-yaziya-cevirme', 'serbest-meslek-makbuzu', 'kdv-hesaplama', 'damga-vergisi', 'yas-hesaplama'] },
  ];
  for (const k of KATEGORILER) for (const s of k.araclar) globalThis.ARACLAR.find((t) => t.slug === s).kategori = k;
  globalThis.KATEGORILER = KATEGORILER;
})();
