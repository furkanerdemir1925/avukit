/* İkinci ek araç grubu: harç ve gider paylaşımı, kamu alacağı, aile, sosyal güvenlik, büro. */
(function () {
  const O = globalThis.ORANLAR, H = globalThis.HESAP, { kurus } = H;
  const { tl, yuzde, tarih, bugun, satir } = globalThis.BICIM;
  const { sayiYaz, isGunune, tamMi, sureYaz } = globalThis.EK_HESAP;
  const bordroYili = () => { const y = Number(bugun().slice(0, 4)); return O.bordro.yillar[y] ? y : Math.max(...Object.keys(O.bordro.yillar).map(Number)); };
  const asgari = () => O.bordro.yillar[bordroYili()].asgariBrut;
  /** Ödeneğe esas günlük kazanç: prime esas kazanç üst sınırıyla sınırlanır. */
  const gunlukKazanc = (brut) => kurus(Math.min(brut, asgari() * O.bordro.yillar[bordroYili()].sgkTavanKati) / 30);
  const kalanGun = (g) => (g < bugun() ? 'Bu gün geçmiş görünüyor.' : `Bugünden itibaren ${sayiYaz(H.tarihFarki(bugun(), g).gun)} gün var.`);

  /** Gecikme zammı: her oran dönemi ayrı hesaplanır; ay kesirleri günlük, aylık oranın otuzda biri. */
  function gecikmeZammi({ tutar, vade, odeme, yarim = false }) {
    const D = O.gecikmeZammi, satirlar = [];
    D.forEach(([bas, oran], i) => {
      const s = vade > bas ? vade : bas, sonraki = D[i + 1]?.[0], e = sonraki && sonraki < odeme ? sonraki : odeme;
      if (e <= s) return;
      const f = H.tarihFarki(s, e), ay = f.yil * 12 + f.ay, o = yarim ? oran / 2 : oran;
      satirlar.push({ bas: s, bit: e, ay, gun: f.artan, oran: o, tutar: kurus((tutar * o * (ay + f.artan / 30)) / 100) });
    });
    return { satirlar, toplam: kurus(satirlar.reduce((t, s) => t + s.tutar, 0)) };
  }
  const CEK = { ayni: ['Düzenlendiği yerde ödenecek', 10, 'gün'], baska: ['Başka bir yerde ödenecek', 1, 'ay'], kita: ['Başka ülkede düzenlendi, aynı kıtada', 1, 'ay'], uzak: ['Ayrı kıtada düzenlendi', 3, 'ay'] };
  const YARIM_CALISMA = { 1: 60, 2: 120, 3: 180 };

  globalThis.EK_HESAP.gecikmeZammi = gecikmeZammi;
  globalThis.ARACLAR.push(
    {
      slug: 'kismen-kabul', sekme: 'Kısmen kabul', baslik: 'Kısmen kabulde harç, gider ve vekâlet ücreti', soru: 'Kabul oranına göre kim neyi öder',
      anahtar: 'kısmen kabul kısmen ret yargılama gideri paylaştırma haklılık oranı karşı vekalet ücreti karar harcı bakiye',
      meta: 'Dava kısmen kabul edildiğinde karar harcını, tarafların vekâlet ücretini ve yargılama giderinin paylaşımını hesaplayın.',
      giris: 'Kabul edilen tutara göre harcı, iki tarafın vekâlet ücretini ve giderlerin paylaşımını gösterir.',
      alanlar: [
        { id: 'deger', ad: 'Dava değeri', tip: 'para', zorunlu: true, ornek: '1.000.000' }, { id: 'kabul', ad: 'Kabul edilen tutar', tip: 'para', zorunlu: true, ornek: '600.000' },
        { id: 'mahkeme', ad: 'Mahkeme', tip: 'secim', varsayilan: 'asliye', secenekler: () => Object.entries(O.aaut.mahkemeler).map(([k, m]) => [k, m[0]]) },
        { id: 'pesin', ad: 'Davacının yatırdığı peşin harç', tip: 'para' }, { id: 'giderA', ad: 'Davacının yargılama gideri', tip: 'para', yarim: true, ipucu: 'Bilirkişi, tebligat, keşif.' }, { id: 'giderB', ad: 'Davalının yargılama gideri', tip: 'para', yarim: true },
      ],
      bos: 'Dava değerini ve kabul edilen tutarı yazın.',
      hesapla(v) {
        if (v.kabul > v.deger) return { hata: 'Kabul edilen tutar dava değerinden büyük olamaz.' };
        const D = O.dava, oran = v.kabul / v.deger, ret = kurus(v.deger - v.kabul), karar = Math.max(kurus(v.kabul * D.nispiOran), D.maktuKarar), fark = kurus(karar - (v.pesin || 0));
        const a = H.davaVekalet(v.kabul, v.mahkeme).ucret, b = ret ? H.davaVekalet(ret, v.mahkeme).ucret : 0, gA = kurus((v.giderA || 0) * oran), gB = kurus((v.giderB || 0) * (1 - oran));
        return { sonuc: ['Kabul oranı', yuzde(oran * 100)], ustbilgi: `${tl(v.kabul)} kabul, ${tl(ret)} ret`, bolumler: [
          { baslik: 'Karar ve ilam harcı', satirlar: [satir('Karar harcı', karar, 'arti', 'kabul edilen tutar üzerinden'), ...(v.pesin ? [satir('Peşin harç', v.pesin, 'eksi'), satir(fark >= 0 ? 'Davalıdan alınacak bakiye harç' : 'Davacıya iade edilecek harç', Math.abs(fark), 'ara')] : [])] },
          { baslik: 'Vekâlet ücreti', satirlar: [satir('Davacı vekili için, davalıdan', a, 'arti', 'kabul edilen tutar üzerinden'), satir('Davalı vekili için, davacıdan', b, 'arti', 'reddedilen tutar üzerinden')] },
          { baslik: 'Yargılama giderleri', satirlar: [satir('Davalının davacıya ödeyeceği', kurus(gA + Math.min(v.pesin || 0, karar)), 'arti', v.pesin ? 'gider payı ve mahsup edilen peşin harç' : ''), satir('Davacının davalıya ödeyeceği', gB)] }],
          notlar: ['Vekâlet ücreti, tarafın kendisini vekille temsil ettirmesi hâlinde hükmedilir.', 'Manevi tazminat davasında davalı vekili için hükmedilen ücret, davacı vekili için hükmedileni geçemez (AAÜT m. 10).', ...(bugun() > D.bitis ? [`Harç oranı ${D.bitis.slice(0, 4)} tarifesidir.`] : [])] };
      },
      anlatim: '<h2>Giderler nasıl paylaştırılır?</h2><p>Davada iki taraftan her biri kısmen haklı çıkarsa mahkeme yargılama giderlerini tarafların haklılık oranına göre paylaştırır (HMK m. 326/2). Kabul oranı, kabul edilen tutarın dava değerine bölünmesiyle bulunur.</p><h2>Harç</h2><p>Karar ve ilam harcı kabul edilen tutar üzerinden hesaplanır. Davacının başta yatırdığı peşin harç bundan düşülür, kalan davalıdan alınır.</p>',
      sss: [['Reddedilen kısım için davalı lehine vekâlet ücreti nasıl belirlenir?', 'Reddedilen tutar üzerinden tarifedeki nispi oranlarla hesaplanır. Alt sınırın altına inemez, reddedilen tutarı da geçemez.']],
      ilgili: ['avukatlik-ucreti', 'dava-harci-hesaplama', 'islah-harci'], dayanak: 'HMK m. 323, 326, 330; Harçlar Kanunu m. 28 ve (1) sayılı tarife; Avukatlık Asgari Ücret Tarifesi m. 10, 13.',
    },
    {
      slug: 'islah-harci', sekme: 'Islah harcı', baslik: 'Islah harcı hesaplama', soru: 'Artırılan tutar için tamamlama harcı', anahtar: 'ıslah harcı tamamlama harcı bedel artırım talep artırım belirsiz alacak',
      meta: 'Islah veya talep artırımında artırılan tutar için yatırılacak peşin karar harcını hesaplayın.', giris: 'Dava değeri artırıldığında yatırılacak tamamlama harcını bulur.',
      alanlar: [{ id: 'eski', ad: 'Dava dilekçesindeki değer', tip: 'para', zorunlu: true, ornek: '100.000' }, { id: 'yeni', ad: 'Artırım sonrası değer', tip: 'para', zorunlu: true, ornek: '300.000' }, { id: 'cismani', ad: 'Ölüm veya bedensel zarar nedeniyle tazminat davası', tip: 'onay' }],
      bos: 'Eski ve yeni dava değerini yazın.',
      hesapla(v) {
        if (v.yeni <= v.eski) return { hata: 'Artırım sonrası değer, ilk değerden büyük olmalı.' };
        const D = O.dava, fark = kurus(v.yeni - v.eski), nispi = kurus(fark * D.nispiOran), pesin = kurus(nispi * (v.cismani ? D.pesinPayCismani : D.pesinPay));
        return { sonuc: ['Yatırılacak harç', pesin], bolumler: [{ satirlar: [satir('Artırılan tutar', fark), satir('Bu tutarın karar harcı', nispi, 'arti', `binde ${sayiYaz(D.nispiOran * 1000)}`), satir('Peşin alınan kısım', pesin, 'ara', v.cismani ? 'yirmide biri' : 'dörtte biri')] }],
          notlar: ['Eksik harç tamamlanmadan davaya devam edilmez (Harçlar Kanunu m. 30).', 'Artırım için ayrıca başvurma harcı alınmaz.', ...(bugun() > D.bitis ? [`Harç oranı ${D.bitis.slice(0, 4)} tarifesidir.`] : [])] };
      },
      anlatim: '<h2>Nasıl hesaplanır?</h2><p>Artırılan tutar, nispi karar harcı oranıyla çarpılır ve sonucun dörtte biri peşin yatırılır. Ölüm ve bedensel zarar nedeniyle açılan tazminat davalarında peşin kısım yirmide birdir.</p>',
      sss: [['Belirsiz alacak davasında artırım için de harç yatırılır mı?', 'Evet. Talep artırımıyla eklenen tutar için peşin harç tamamlanır.']],
      ilgili: ['dava-harci-hesaplama', 'kismen-kabul', 'avukatlik-ucreti'], dayanak: 'Harçlar Kanunu m. 28, 30 ve (1) sayılı tarife; HMK m. 107, 176-182.',
    },
    {
      slug: 'gecikme-zammi', sekme: 'Gecikme zammı', baslik: 'Gecikme zammı hesaplama', soru: 'Vergi ve adli para cezası borcunda zam',
      anahtar: '6183 gecikme zammı gecikme faizi vergi borcu amme alacağı adli para cezası aylık oran', rakam: () => { const s = O.gecikmeZammi.filter(([b]) => b <= bugun()).pop(); return [yuzde(s[1]), 'aylık gecikme zammı']; },
      meta: 'Vergi, harç ve adli para cezası gibi kamu alacaklarında 6183 sayılı Kanuna göre gecikme zammını dönem dönem hesaplayın.', giris: 'Vadesinde ödenmeyen kamu alacağına işleyen gecikme zammını oran dönemlerine ayırarak hesaplar.',
      alanlar: [{ id: 'tutar', ad: 'Borç tutarı', tip: 'para', zorunlu: true, ornek: '100.000' }, { id: 'vade', ad: 'Vade günü', tip: 'tarih', genis: true, zorunlu: true, yarim: true }, { id: 'odeme', ad: 'Ödeme günü', tip: 'tarih', genis: true, zorunlu: true, yarim: true, varsayilan: bugun }, { id: 'yarim', ad: 'Mahkemenin verdiği para cezası (yarı oran)', tip: 'onay', ipucu: 'Adli para cezası gibi mahkemece verilen cezalarda oranın yarısı uygulanır.' }],
      bos: 'Borcu ve vade gününü yazın.',
      hesapla(v) {
        if (v.odeme <= v.vade) return { hata: 'Ödeme günü vadeden sonra olmalı.' };
        if (v.vade < O.gecikmeZammi[0][0]) return { hata: `Oran tablosu ${tarih(O.gecikmeZammi[0][0])} gününden başlıyor.` };
        const r = gecikmeZammi({ tutar: v.tutar, vade: v.vade, odeme: v.odeme, yarim: v.yarim });
        return { sonuc: ['Gecikme zammı', r.toplam], ustbilgi: `Zamla birlikte ${tl(kurus(v.tutar + r.toplam))}`, bolumler: [{ satirlar: r.satirlar.map((s) => satir(`${tarih(s.bas)} - ${tarih(s.bit)}`, s.tutar, 'arti', `${sureYaz(0, s.ay, s.gun)}, aylık ${yuzde(s.oran)}`)) }],
          notlar: ['Ay kesirleri günlük hesaplandı; bir günün oranı aylık oranın otuzda biridir. Tahsil dairesinin hesabı küçük farklar gösterebilir.', 'Vergi gecikme faizi ve pişmanlık zammı da aynı orandadır. SGK prim borçlarında hesap farklıdır (5510 sayılı Kanun m. 89).'] };
      },
      anlatim: () => `<h2>Oranlar</h2><table><thead><tr><th scope="col">Başlangıç</th><th scope="col">Aylık oran</th></tr></thead><tbody>${[...O.gecikmeZammi].reverse().map(([b, o]) => `<tr><td>${tarih(b)}</td><td>${yuzde(o)}</td></tr>`).join('')}</tbody></table>`,
      sss: [['Oran değişince eski aylara hangi oran uygulanır?', 'Her dönem kendi yürürlükteki oranıyla hesaplanır. Yeni oran yalnızca yürürlüğe girdiği günden sonrası için geçerlidir.']],
      ilgili: ['faiz-hesaplama', 'adli-para-cezasi', 'damga-vergisi'], dayanak: '6183 sayılı Kanun m. 51, 52; 27.11.2026 tarihli ve 33443 sayılı Resmî Gazete (Karar Sayısı: 12028).',
    },
    {
      slug: 'maas-haczi', yilsiz: true, sekme: 'Maaş haczi', baslik: 'Maaş haczi kesintisi hesaplama', soru: 'Aylık kesinti ve borcun biteceği ay', anahtar: 'maaş haczi dörtte bir kesinti iik 83 ücret haczi kaç ay',
      meta: 'Maaş haczinde aylık kesintiyi ve borcun kaç ayda biteceğini hesaplayın.', giris: 'Net ücretten kesilecek tutarı ve borcun kaç ayda kapanacağını gösterir.',
      alanlar: [{ id: 'net', ad: 'Aylık net ücret', tip: 'para', zorunlu: true, ornek: '40.000' }, { id: 'borc', ad: 'Dosya borcu', tip: 'para', ipucu: 'Yazarsanız borcun kaç ayda biteceği de hesaplanır.' }],
      bos: 'Net ücreti yazın.',
      hesapla(v) {
        const k = kurus(v.net / 4), ay = v.borc ? Math.ceil(v.borc / k) : 0;
        return { sonuc: ['Aylık kesinti', k], ustbilgi: ay ? `Borç ${sayiYaz(ay)} ayda biter` : undefined, bolumler: [{ satirlar: [satir('Net ücret', v.net), satir('Kesinti', k, 'eksi', 'dörtte bir'), satir('Borçluya kalan', kurus(v.net - k), 'ara'), ...(ay ? [satir('Son kesinti ayı', globalThis.BICIM.ayAdi(H.tarihEkle(bugun(), ay - 1, 'ay').slice(0, 7)))] : [])] }],
          notlar: ['Kesinti dörtte birden az olamaz. Birden fazla haciz varsa sıraya konur; öndeki bitmeden sonrakine geçilmez.', 'Nafaka alacağında dörtte bir sınırı uygulanmaz.', 'Emekli aylığı, borçlunun icra dosyasında verdiği açık rıza olmadan haczedilemez. Nafaka ve SGK alacakları bunun dışındadır.', ...(ay ? ['İşleyen faiz ve yeni masraflar süreyi uzatır.'] : [])] };
      },
      anlatim: '<h2>Ne kadarı kesilir?</h2><p>Ücretin, borçlunun ve ailesinin geçimi için gerekli miktar ayrıldıktan sonraki kısmı haczedilebilir; kesinti dörtte birden az olamaz. Uygulamada net ücretin dörtte biri kesilir.</p>',
      sss: [['İkinci bir maaş haczi gelirse ne olur?', 'Sıraya girer. İlk haczin kesintisi bitmeden ikincisi için kesinti yapılmaz.']],
      ilgili: ['icra-takibi-masrafi', 'faiz-hesaplama', 'brut-net-maas'], dayanak: '2004 sayılı İİK m. 83, 355; 5510 sayılı Kanun m. 93.',
    },
    {
      slug: 'cek-ibraz-suresi', yilsiz: true, sekme: 'Çek ibraz süresi', baslik: 'Çek ibraz süresi hesaplama', soru: 'İbraz için son gün ve zamanaşımı', anahtar: 'çek ibraz süresi 10 gün 1 ay keşide tarihi karşılıksız çek zamanaşımı',
      meta: 'Çekin düzenleme tarihine göre bankaya ibraz için son günü ve zamanaşımının dolacağı günü hesaplayın.', giris: 'Çekin bankaya ibraz edilebileceği son günü ve başvurma hakkının zamanaşımını bulur.',
      alanlar: [{ id: 'kesi', ad: 'Çekteki düzenleme tarihi', tip: 'tarih', genis: true, zorunlu: true }, { id: 'yer', ad: 'Ödeme yeri', tip: 'secim', varsayilan: 'ayni', secenekler: Object.entries(CEK).map(([k, c]) => [k, `${c[0]} (${c[1]} ${c[2]})`]) }],
      bos: 'Düzenleme tarihini yazın.',
      hesapla(v) {
        const [, n, birim] = CEK[v.yer], ham = H.tarihEkle(v.kesi, n, birim), son = isGunune(ham), z = isGunune(H.tarihEkle(son, 3, 'yıl'));
        return { sonuc: ['İbraz için son gün', tarih(son)], bolumler: [{ satirlar: [satir('Düzenleme tarihi', tarih(v.kesi)), satir(`${n} ${birim}lük süre dolar`, tarih(ham)), ...(son !== ham ? [satir('Tatilden sonraki ilk iş günü', tarih(son))] : []), satir('Zamanaşımı dolar', tarih(z), 'arti', 'ibraz süresinin bitiminden üç yıl')] }],
          notlar: [kalanGun(son), 'Süre, çekte yazılı düzenleme tarihinin ertesi günü başlar.', 'Süresinde ibraz edilmeyen çekte hamil, cirantalara ve düzenleyene başvurma hakkını ve karşılıksız çek şikâyeti yolunu kaybeder.'] };
      },
      anlatim: `<h2>İbraz süreleri</h2><table><thead><tr><th scope="col">Durum</th><th scope="col">Süre</th></tr></thead><tbody>${Object.values(CEK).map((c) => `<tr><td>${c[0]}</td><td>${c[1]} ${c[2]}</td></tr>`).join('')}</tbody></table>`,
      sss: [['Çekte zamanaşımı ne kadar?', 'Hamilin cirantalara, düzenleyene ve diğer çek borçlularına karşı başvurma hakkı, ibraz süresinin bitiminden itibaren üç yılda zamanaşımına uğrar.']],
      ilgili: ['zamanasimi-hesaplama', 'icra-takibi-masrafi', 'faiz-hesaplama'], dayanak: '6102 sayılı TTK m. 796, 808, 814.',
    },
    {
      slug: 'katilma-alacagi', yilsiz: true, sekme: 'Katılma alacağı', baslik: 'Katılma alacağı hesaplama', soru: 'Boşanmada mal paylaşımı, artık değerin yarısı', anahtar: 'mal paylaşımı boşanma katılma alacağı edinilmiş mallara katılma artık değer mal rejimi tasfiye',
      meta: 'Edinilmiş mallara katılma rejiminde eşlerin artık değerini ve katılma alacağını hesaplayın.', giris: 'İki eşin edinilmiş mallarından artık değeri ve takas sonrası katılma alacağını bulur.',
      alanlar: [
        { id: 'bMal', ad: 'Diğer eşin edinilmiş malları', tip: 'para', zorunlu: true, ornek: '3.000.000', ipucu: 'Evlilik içinde karşılığı verilerek edinilen malların bugünkü değeri.' }, { id: 'bBorc', ad: 'Bu mallara ilişkin borçlar', tip: 'para' },
        { id: 'aMal', ad: 'Davacı eşin edinilmiş malları', tip: 'para' }, { id: 'aBorc', ad: 'Bu mallara ilişkin borçlar', tip: 'para' },
      ],
      bos: 'Diğer eşin edinilmiş mallarının değerini yazın.',
      hesapla(v) {
        const aA = Math.max(0, (v.aMal || 0) - (v.aBorc || 0)), aB = Math.max(0, v.bMal - (v.bBorc || 0)), a = kurus(aB / 2), b = kurus(aA / 2), net = kurus(a - b);
        return { sonuc: [net >= 0 ? 'Davacı eşin katılma alacağı' : 'Diğer eşin katılma alacağı', Math.abs(net)], bolumler: [{ satirlar: [satir('Diğer eşin artık değeri', aB), satir('Davacı eşin artık değeri', aA), satir('Davacının payı', a, 'arti', 'diğer eşin artık değerinin yarısı'), satir('Diğer eşin payı', b, 'eksi', 'davacının artık değerinin yarısı'), satir('Takas sonrası', Math.abs(net), 'ara')] }],
          notlar: ['Evlenmeden önceki mallar, miras ve bağışla gelenler kişisel maldır ve hesaba girmez. Kişisel malların gelirleri ise edinilmiş maldır.', 'Mal rejimi boşanma davasının açıldığı gün sona erer; mallar tasfiye günündeki sürüm değeriyle hesaba katılır.', 'Borçlar malların değerini aşarsa artık değer sıfır sayılır. Değer artış payı ve denkleştirme ayrıca hesaplanır.', '1 Ocak 2002 öncesinde edinilen mallarda mal ayrılığı kuralları uygulanır.'] };
      },
      anlatim: '<h2>Nasıl hesaplanır?</h2><p>Her eşin edinilmiş mallarının toplam değerinden bu mallara ilişkin borçlar çıkarılır; kalan artık değerdir. Her eş, diğerinin artık değerinin yarısı üzerinde hak sahibidir. İki alacak takas edilir ve fark ödenir.</p>',
      sss: [['Zina nedeniyle boşanmada pay değişir mi?', 'Zina veya hayata kast nedeniyle boşanmada hâkim, kusurlu eşin payının azaltılmasına veya kaldırılmasına karar verebilir (TMK m. 236/2).']],
      ilgili: ['miras-payi', 'nafaka-artisi', 'faiz-hesaplama'], dayanak: '4721 sayılı TMK m. 218-236.',
    },
    {
      slug: 'dogum-izni', sekme: 'Doğum izni', baslik: 'Doğum izni ve analık ödeneği hesaplama', soru: '24 haftalık izin günleri ve ödenek', anahtar: 'doğum izni analık izni 24 hafta 16 hafta doğum parası süt izni yarım çalışma ücretsiz izin',
      meta: 'Doğum tarihine göre 24 haftalık analık izninin başlangıç ve bitiş günlerini, yarım çalışma ve ücretsiz izin sürelerini, analık ödeneğini hesaplayın.', giris: 'Doğum tarihinden izin günlerini ve SGK analık ödeneğini bulur.',
      alanlar: [{ id: 'dogum', ad: 'Beklenen veya gerçekleşen doğum tarihi', tip: 'tarih', genis: true, zorunlu: true }, { id: 'cogul', ad: 'Çoğul gebelik', tip: 'onay' }, { id: 'kac', ad: 'Kaçıncı doğum', tip: 'secim', varsayilan: '1', secenekler: [['1', 'Birinci'], ['2', 'İkinci'], ['3', 'Üçüncü veya sonrası']] }, { id: 'brut', ad: 'Son on iki ayın brüt aylık kazanç ortalaması', tip: 'para', ipucu: 'Yazarsanız analık ödeneği de hesaplanır.' }],
      bos: 'Doğum tarihini yazın.',
      hesapla(v) {
        const once = v.cogul ? 10 : 8, bas = H.tarihEkle(v.dogum, -once, 'hafta'), bit = H.tarihEkle(v.dogum, 16, 'hafta'), gun = (once + 16) * 7, yarim = YARIM_CALISMA[v.kac] + (v.cogul ? 30 : 0);
        const odenek = v.brut ? kurus(gunlukKazanc(v.brut) * (2 / 3) * gun) : 0;
        return { sonuc: ['Analık izni', `${tarih(bas)} - ${tarih(bit)}`], uzun: true, ustbilgi: `${once + 16} hafta, ${gun} gün`, bolumler: [
          { baslik: 'İzin günleri', satirlar: [satir('İznin başladığı gün', tarih(bas), 'arti', `doğumdan ${once} hafta önce`), satir('En geç işi bırakma günü', tarih(H.tarihEkle(v.dogum, -2, 'hafta')), 'arti', 'hekim onayıyla'), satir('İznin bittiği gün', tarih(bit), 'arti', 'doğumdan 16 hafta sonra')] },
          { baslik: 'İzinden sonra', satirlar: [satir('Yarım çalışma izni biter', tarih(H.tarihEkle(bit, yarim, 'gün')), 'arti', `${yarim} gün, ücretsiz`), satir('Altı aylık ücretsiz izin biter', tarih(H.tarihEkle(bit, 6, 'ay'))), satir('Süt izni biter', tarih(H.tarihEkle(v.dogum, 1, 'yıl')), 'arti', 'günde 1,5 saat')] },
          ...(odenek ? [{ baslik: 'Analık ödeneği', satirlar: [satir('Günlük kazancın üçte ikisi', kurus(gunlukKazanc(v.brut) * (2 / 3))), satir('Toplam ödenek', odenek, 'ara', `${gun} gün`)] }] : [])],
          notlar: ['Doğum sonrası izin 22 Nisan 2026 tarihli 7578 sayılı Kanunla 8 haftadan 16 haftaya çıktı. Bu tarihten önceki doğumlarda geçiş hükümlerini kontrol edin.', 'Doğuma iki hafta kalana kadar çalışılan süre ve erken doğumda kullanılamayan süre, doğum sonrasına eklenir.', ...(odenek ? ['Ödenek için doğumdan önceki bir yılda en az 90 gün kısa vadeli sigorta primi gerekir. Yarım çalışma ödeneği ayrıca İŞKUR tarafından ödenir.'] : []), 'Memurlar için süreler 657 sayılı Kanuna göre belirlenir.'] };
      },
      anlatim: '<h2>Süreler</h2><p>Kadın işçi doğumdan önce 8, doğumdan sonra 16 hafta olmak üzere toplam 24 hafta çalıştırılmaz. Çoğul gebelikte doğum öncesine iki hafta eklenir. İzin bitince birinci doğumda 60, ikinci doğumda 120, sonraki doğumlarda 180 gün haftalık sürenin yarısı kadar ücretsiz izin kullanılabilir.</p>',
      sss: [['Doğum izninde maaşı kim öder?', 'İşveren ücret ödemek zorunda değildir. SGK, günlük kazancın üçte ikisi kadar geçici iş göremezlik ödeneği öder.']],
      ilgili: ['rapor-parasi', 'yillik-izin', 'kidem-ihbar-tazminati'], dayanak: '4857 sayılı İş Kanunu m. 74; 5510 sayılı Kanun m. 17, 18 (7578 sayılı Kanun değişikliğiyle).',
    },
    {
      slug: 'rapor-parasi', sekme: 'Rapor parası', baslik: 'Rapor parası hesaplama', soru: 'Hastalık ve iş kazasında SGK ödeneği', anahtar: 'rapor parası geçici iş göremezlik ödeneği istirahat hastalık iş kazası sgk',
      meta: 'Hastalık veya iş kazası raporunda SGK\'nın ödeyeceği geçici iş göremezlik ödeneğini hesaplayın.', giris: 'İstirahat raporu süresince SGK\'nın ödeyeceği tutarı bulur.',
      alanlar: [{ id: 'neden', ad: 'Rapor nedeni', tip: 'radyo', varsayilan: 'hastalik', secenekler: [['hastalik', 'Hastalık'], ['kaza', 'İş kazası, meslek hastalığı']] }, { id: 'gun', ad: 'Rapor süresi', tip: 'sayi', birim: 'gün', zorunlu: true }, { id: 'brut', ad: 'Son on iki ayın brüt aylık kazanç ortalaması', tip: 'para', zorunlu: true, ornek: '60.000' }, { id: 'yatarak', ad: 'Yatarak tedavi', tip: 'onay' }, { id: 'az', ad: 'Son on iki ayda 180 günden az prim var', tip: 'onay' }],
      bos: 'Rapor süresini ve kazancı yazın.',
      hesapla(v) {
        if (!tamMi(v.gun)) return { hata: 'Rapor süresini tam gün olarak yazın.' };
        const ust = kurus((asgari() / 30) * 2), ham = gunlukKazanc(v.brut), gunluk = v.az ? Math.min(ham, ust) : ham, odenen = v.neden === 'hastalik' ? Math.max(0, v.gun - 2) : v.gun, oran = v.yatarak ? 1 / 2 : 2 / 3;
        return { sonuc: ['Ödenecek tutar', kurus(gunluk * oran * odenen)], ustbilgi: `${odenen} gün için`, bolumler: [{ satirlar: [satir('Günlük kazanç', gunluk, 'arti', v.az && ham > ust ? 'alt sınırın iki katıyla sınırlandı' : ''), satir('Günlük ödenek', kurus(gunluk * oran), 'arti', v.yatarak ? 'yarısı' : 'üçte ikisi'), satir('Ödenen gün', `${odenen} gün`, 'arti', v.neden === 'hastalik' ? 'ilk iki gün ödenmez' : '')] }],
          notlar: [v.neden === 'hastalik' ? 'Hastalıkta ödenek üçüncü günden başlar; son bir yılda en az 90 gün prim gerekir.' : 'İş kazası ve meslek hastalığında prim günü şartı aranmaz, ödenek ilk günden başlar.', 'Ödenekten gelir vergisi kesilmez. İşveren raporlu günlerin ücretini ödüyorsa ödeneği ücretten düşebilir.'] };
      },
      anlatim: '<h2>Nasıl hesaplanır?</h2><p>Günlük kazanç, son on iki aydaki prime esas kazançların prim günü sayısına bölünmesiyle bulunur. Ayaktan tedavide bunun üçte ikisi, yatarak tedavide yarısı ödenir.</p>',
      sss: [['İlk iki günün ücretini kim öder?', 'Kanun SGK\'ya bu iki gün için ödeme yükümlülüğü getirmez. İşverenin ödeyip ödemeyeceği sözleşmeye ve işyeri uygulamasına bağlıdır.']],
      ilgili: ['dogum-izni', 'brut-net-maas', 'issizlik-maasi'], dayanak: '5510 sayılı Kanun m. 17, 18, 82.',
    },
    {
      slug: 'damga-vergisi', sekme: 'Damga vergisi', baslik: 'Sözleşme damga vergisi hesaplama', soru: 'Sözleşme, kira, kefalet ve sulhnamede vergi', anahtar: 'damga vergisi sözleşme binde 9,48 kira kontratı kefalet sulhname fesihname protokol',
      meta: 'Sözleşme, kira sözleşmesi, kefalet, sulhname ve fesihnamede damga vergisini nüsha sayısına göre hesaplayın.', giris: 'Kâğıdın türüne ve tutarına göre ödenecek damga vergisini bulur.',
      alanlar: [{ id: 'kagit', ad: 'Kâğıt', tip: 'secim', varsayilan: 'sozlesme', secenekler: () => Object.entries(O.damga.kagitlar).map(([k, d]) => [k, `${d[0]} (binde ${sayiYaz(d[1])})`]) }, { id: 'tutar', ad: 'Kâğıtta yazan tutar', tip: 'para', zorunlu: true, ornek: '1.000.000', ipucu: 'Kira sözleşmesinde sözleşme süresince ödenecek toplam kira.' }, { id: 'nusha', ad: 'Nüsha sayısı', tip: 'sayi', birim: 'nüsha', zorunlu: true, varsayilan: 1 }],
      bos: 'Kâğıtta yazan tutarı yazın.',
      hesapla(v) {
        if (!tamMi(v.nusha)) return { hata: 'Nüsha sayısını tam sayı olarak yazın.' };
        const D = O.damga, [ad, binde] = D.kagitlar[v.kagit], ham = kurus((v.tutar * binde) / 1000), bir = Math.min(ham, D.ustSinir);
        return { sonuc: ['Damga vergisi', kurus(bir * v.nusha)], ustbilgi: ad, bolumler: [{ satirlar: [satir('Bir nüshanın vergisi', bir, 'arti', `binde ${sayiYaz(binde)}`), satir('Nüsha', `${v.nusha}`), ...(ham > D.ustSinir ? [satir('Üst sınır uygulandı', D.ustSinir)] : [])] }],
          notlar: ['Her nüsha ayrı vergiye tabidir. Sözleşmeye eklenen kefalet ve cezai şart gibi ayrı işlemler de ayrıca vergilendirilir.', 'Gerçek kişilerin konut olarak kiraladığı yerlerin kira sözleşmeleri damga vergisinden istisnadır.', ...(bugun() > D.bitis ? [`Üst sınır ${D.bitis.slice(0, 4)} tutarıdır; yeni tebliğle değişir.`] : [])] };
      },
      anlatim: () => `<h2>Oranlar</h2><table><thead><tr><th scope="col">Kâğıt</th><th scope="col">Oran</th></tr></thead><tbody>${Object.values(O.damga.kagitlar).map(([ad, b]) => `<tr><td>${ad}</td><td>binde ${sayiYaz(b)}</td></tr>`).join('')}</tbody></table><p>Bir kâğıttan alınacak vergi ${O.damga.bitis.slice(0, 4)} yılında ${tl(O.damga.ustSinir)} tutarını geçemez.</p>`,
      sss: [['Damga vergisini kim öder?', 'Kâğıdı imzalayanlar vergiden birlikte sorumludur. Kimin ödeyeceği sözleşmede kararlaştırılabilir.']],
      ilgili: ['kdv-hesaplama', 'isyeri-kira-stopaji', 'tapu-harci'], dayanak: '488 sayılı Damga Vergisi Kanunu m. 1, 5, 14 ve (1), (2) sayılı tablolar.',
    },
    {
      slug: 'yas-hesaplama', yilsiz: true, sekme: 'Yaş hesabı', baslik: 'Yaş hesaplama', soru: 'Olay günündeki yaş, 12, 15 ve 18 yaş günleri', anahtar: 'yaş hesaplama suç tarihinde yaş reşit ergin 18 yaş 15 yaş 12 yaş yaş küçüklüğü',
      meta: 'Doğum tarihinden olay günündeki yaşı yıl, ay ve gün olarak hesaplayın; 12, 15 ve 18 yaşın dolduğu günleri görün.', giris: 'Suç, sözleşme veya dava günündeki yaşı ve yaş sınırlarının dolduğu günleri gösterir.',
      alanlar: [{ id: 'dogum', ad: 'Doğum tarihi', tip: 'tarih', genis: true, zorunlu: true, yarim: true }, { id: 'olay', ad: 'Hesap günü', tip: 'tarih', genis: true, zorunlu: true, yarim: true, varsayilan: bugun, ipucu: 'Suç, sözleşme veya dava tarihi.' }],
      bos: 'Doğum tarihini yazın.',
      hesapla(v) {
        if (v.olay < v.dogum) return { hata: 'Hesap günü doğum tarihinden önce olamaz.' };
        const f = H.tarihFarki(v.dogum, v.olay), y = f.yil;
        const durum = y < 12 ? 'Ceza sorumluluğu yok' : y < 15 ? '12-15 yaş grubu: algılama ve yönlendirme yeteneği araştırılır' : y < 18 ? '15-18 yaş grubu: ceza indirimli uygulanır' : 'Ergin';
        return { sonuc: ['Yaş', sureYaz(f.yil, f.ay, f.artan)], uzun: true, ustbilgi: durum, bolumler: [{ satirlar: [satir('Toplam gün', `${sayiYaz(f.gun)} gün`), ...[12, 15, 18].map((n) => satir(`${n} yaşını doldurduğu gün`, tarih(H.tarihEkle(v.dogum, n, 'yıl'))))] }],
          notlar: ['Nüfus kaydında doğum günü ve ayı yoksa 1 Temmuz, yalnızca günü yoksa o ayın biri esas alınır (5490 sayılı Kanun m. 39).', 'Evlenme veya mahkeme kararıyla erginlik bu hesabın dışındadır.'] };
      },
      anlatim: '<h2>Yaş grupları</h2><table><thead><tr><th scope="col">Fiil sırasındaki yaş</th><th scope="col">Sonuç</th></tr></thead><tbody><tr><td>12 yaşını doldurmamış</td><td>Ceza sorumluluğu yok</td></tr><tr><td>12-15</td><td>Yetenek varsa indirimli ceza</td></tr><tr><td>15-18</td><td>İndirimli ceza</td></tr></tbody></table>',
      sss: [['Yaş hangi gün dolmuş sayılır?', 'Doğum gününün yıl dönümünde o yaş doldurulmuş olur.']],
      ilgili: ['tarih-hesaplama', 'ceza-zamanasimi', 'ceza-artirim-indirim'], dayanak: '5237 sayılı TCK m. 6, 31; 4721 sayılı TMK m. 11; 5490 sayılı Kanun m. 39.',
    },
  );
})();
