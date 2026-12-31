/* Ceza, aile ve miras, taşınmaz, iş, tarife ve büro araçları. Oranlar ORANLAR'dan okunur. */
(function () {
  const O = globalThis.ORANLAR, H = globalThis.HESAP, { kurus } = H;
  const { tl, yuzde, tarih, ayAdi, bugun, satir } = globalThis.BICIM;
  const sayiYaz = (x, h = 2) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: h }).format(x);
  const yilOf = (iso) => Number(iso.slice(0, 4));
  const tamMi = (...n) => n.every((x) => x === null || Number.isInteger(x));
  const sureYaz = (y, a, g) => [[y, 'yıl'], [a, 'ay'], [g, 'gün']].filter(([n]) => n).map(([n, b]) => `${sayiYaz(n)} ${b}`).join(' ') || '0 gün';
  const isGunune = (iso) => { while (H.tatilMi(iso)) iso = H.tarihEkle(iso, 1, 'gün'); return iso; };
  /** dilimler: [[genişlik, oran], ...] */
  function dilimle(tutar, dilimler) {
    let kalan = tutar, toplam = 0; const satirlar = [];
    for (const [g, o] of dilimler) {
      if (kalan <= 0) break;
      const p = Math.min(kalan, g), t = kurus(p * o);
      satirlar.push([p, o, t]); toplam += t; kalan -= p;
    }
    return { toplam: kurus(toplam), satirlar };
  }
  const dilimTablosu = (b, d) => `<table><thead><tr><th scope="col">${b}</th><th scope="col">Oran</th></tr></thead><tbody>${d.map(([g, o], i) => `<tr><td>${g === Infinity ? 'Üzeri' : `${i ? 'Sonraki' : 'İlk'} ${sayiYaz(g)} TL`}</td><td>${yuzde(o * 100)}</td></tr>`).join('')}</tbody></table>`;
  const evet = (v) => v === true;

  // --- İnfaz -----------------------------------------------------------------
  // g6: geçici m. 6 (30.03.2020 ve öncesi), g10: geçici m. 10/6 (31.07.2023 ve öncesi) uygulanır mı?
  const SUCLAR = [
    ['genel', 'Aşağıdakilerin dışındaki suçlar', 1 / 2, true, true],
    ['yaralama', 'Eşe, üstsoya, altsoya, kardeşe veya savunmasız kişiye karşı yaralama', 1 / 2, false, true],
    ['oldurme', 'Kasten öldürme (TCK 81, 82, 83)', 2 / 3, false, true],
    ['oldurme2', 'Kasten öldürme (TCK 82/1-d, e, f) veya depremde öldürme', 2 / 3, false, false],
    ['iskence', 'İşkence, eziyet, ölümle sonuçlanan yaralama (TCK 94-96, 87/2-d)', 2 / 3, false, true],
    ['ozel', 'Özel hayata karşı suçlar (TCK 132-138)', 2 / 3, false, true],
    ['taciz', 'Cinsel taciz, reşit olmayanla ilişki (TCK 105, 104/1)', 2 / 3, false, true],
    ['saldiri', 'Cinsel saldırının temel hâli (TCK 102/1)', 2 / 3, false, false],
    ['cinsel', 'Nitelikli cinsel saldırı, çocuğun istismarı (TCK 102/2, 103, 104/2-3)', 3 / 4, false, false],
    ['uyusturucu', 'Uyuşturucu imal ve ticareti (TCK 188)', 3 / 4, false, true],
    ['orgut', 'Örgüt kurma veya örgüt faaliyetinde işlenen suç', 2 / 3, true, false],
    ['devlet', 'Devlet sırlarına karşı suçlar, casusluk (TCK 326-339)', 2 / 3, false, false],
    ['teror', 'Terörle Mücadele Kanunu kapsamındaki suçlar', 3 / 4, false, false],
  ];
  const ORAN_AD = { [1 / 2]: '1/2', [2 / 3]: '2/3', [3 / 4]: '3/4' };
  const gunYaz = (g) => sureYaz(Math.floor(g / 365), Math.floor((g % 365) / 30), (g % 365) % 30);
  function infaz(v) {
    const [, , temel, g6, g10] = SUCLAR.find(([k]) => k === v.suc);
    const toplam = (v.yil || 0) * 365 + (v.ay || 0) * 30 + (v.gun || 0);
    let oran = temel;
    if (['cinsel', 'uyusturucu'].includes(v.suc) && v.sucTarihi < '2014-06-28') oran = 2 / 3;
    if (v.tekerrur === 'ilk') oran = Math.max(oran, 2 / 3);
    if (v.tekerrur === 'ikinci') oran = Math.max(oran, 3 / 4);
    const kosullu = Math.ceil(kurus(toplam * oran));
    const altiVar = g6 && v.sucTarihi <= '2020-03-30', onVar = g10 && v.sucTarihi <= '2023-07-31';
    const dsYil = Math.max(altiVar ? 3 : 1, v.durum === 'cocuk' ? (altiVar ? 4 : 2) : v.durum === 'hasta' ? 3 : 0);
    const enAz = v.sucTarihi >= '2025-06-04' ? Math.max(5, Math.ceil(kosullu / 10)) : 0;
    let kurum = Math.min(kosullu, Math.max(kosullu - dsYil * 365, enAz)), ek = 0;
    if (onVar) {
      const aday = Math.min(kosullu, Math.max(kosullu - (dsYil + 3) * 365, (toplam < 3650 ? 30 : 90) + 90));
      if (aday < kurum) { kurum = aday; ek = 3; }
    }
    const mahsup = v.mahsup || 0;
    return { toplam, oran, kosullu, dsYil: dsYil + ek, ek, enAz, kurum, altiVar, kalanKurum: Math.max(0, kurum - mahsup), kalanKosullu: Math.max(0, kosullu - mahsup), kalanTam: Math.max(0, toplam - mahsup), mahsup };
  }

  // --- Ceza zamanaşımı (ay) ----------------------------------------------------
  const CEZA_SINIFI = [['agir', 'Ağırlaştırılmış müebbet hapis', 30, 40], ['muebbet', 'Müebbet hapis', 25, 30], ['yirmi', 'Yirmi yıl veya daha fazla hapis', 20, 24], ['bes', 'Beş yıldan fazla, yirmi yıldan az hapis', 15, 20], ['az', 'Beş yıl veya daha az hapis ya da adli para cezası', 8, 10]];
  const YAS = { yetiskin: 1, on5: 2 / 3, on2: 1 / 2 };

  // --- Miras --------------------------------------------------------------------
  const obeb = (a, b) => (b ? obeb(b, a % b) : a);
  const kesir = (p, q = 1) => { const d = obeb(p, q) || 1; return { p: p / d, q: q / d }; };
  const carp = (a, b) => kesir(a.p * b.p, a.q * b.q), topla = (a, b) => kesir(a.p * b.q + b.p * a.q, a.q * b.q);
  function miras({ es, cocuk = 0, olmusCocuk = 0, ana, baba, kardes = 0, buyuk }) {
    const pay = [], ekle = (ad, n, tek, sakli) => { if (n && tek.p) pay.push({ ad, n, tek, sakli: carp(tek, sakli) }); };
    const TAM = kesir(1), YARIM = kesir(1, 2), CEYREK = kesir(1, 4), YOK = kesir(0);
    const kok = cocuk + olmusCocuk;
    if (kok) {
      ekle('Eş', es ? 1 : 0, CEYREK, TAM);
      const tek = carp(es ? kesir(3, 4) : TAM, kesir(1, kok));
      ekle('Çocuk', cocuk, tek, YARIM); ekle('Ölmüş çocuğun altsoyu', olmusCocuk, tek, YARIM);
    } else if (ana || baba || kardes) {
      const zumre = es ? YARIM : TAM;
      ekle('Eş', es ? 1 : 0, YARIM, TAM);
      // Ölmüş ana veya babanın payı kendi altsoyuna, altsoyu yoksa diğer tarafa kalır.
      const sag = (ana ? 1 : 0) + (baba ? 1 : 0), taraf = carp(zumre, YARIM);
      const buPay = kardes || sag === 2 ? taraf : zumre;
      ekle('Ana', ana ? 1 : 0, buPay, CEYREK); ekle('Baba', baba ? 1 : 0, buPay, CEYREK);
      if (kardes && sag < 2) ekle('Kardeş', kardes, carp(sag ? taraf : zumre, kesir(1, kardes)), YOK);
    } else if (buyuk) {
      ekle('Eş', es ? 1 : 0, kesir(3, 4), kesir(3, 4));
      ekle('Büyük ana ve büyük baba zümresi, toplam', 1, es ? CEYREK : TAM, YOK);
    } else ekle(es ? 'Eş' : 'Devlet', 1, TAM, es ? kesir(3, 4) : YOK);
    const sakli = pay.reduce((t, x) => topla(t, carp(x.sakli, kesir(x.n))), YOK);
    return { pay, sakli, serbest: kesir(sakli.q - sakli.p, sakli.q) };
  }
  const kesirYaz = (k) => (k.p === k.q ? 'tamamı' : `${k.p}/${k.q}`);

  // --- Zamanaşımı türleri: [id, ad, yıl, başlangıç, uzun süre, uzun sürenin başlangıcı, madde] ---
  const ZAMAN = [
    { grup: 'Alacak', l: [['genel', 'Genel alacak', 10, 'Alacağın muaccel olduğu gün', 0, '', 'TBK m. 146'], ['kira', 'Kira bedeli ve diğer dönemsel edimler', 5, 'Ödeme günü', 0, '', 'TBK m. 147'], ['vekalet', 'Vekâlet ve komisyon sözleşmesinden alacak', 5, 'Alacağın muaccel olduğu gün', 0, '', 'TBK m. 147'], ['zengin', 'Sebepsiz zenginleşme', 2, 'Geri isteme hakkının öğrenildiği gün', 10, 'Zenginleşmenin gerçekleştiği gün', 'TBK m. 82'], ['ilam', 'İlama bağlı alacağın takibi', 10, 'Son işlem günü', 0, '', 'İİK m. 39']] },
    { grup: 'İşçilik', l: [['kidem', 'Kıdem, ihbar tazminatı ve yıllık izin ücreti', 5, 'Sözleşmenin sona erdiği gün', 0, '', '4857 s.K. ek m. 3'], ['ucret', 'Ücret, fazla mesai, tatil ücreti', 5, 'Ücretin ödenmesi gereken gün', 0, '', '4857 s.K. m. 32']] },
    { grup: 'Tazminat', l: [['haksiz', 'Haksız fiil', 2, 'Zararın ve sorumlunun öğrenildiği gün', 10, 'Fiilin işlendiği gün', 'TBK m. 72'], ['trafik', 'Trafik kazası, maddi zarar', 2, 'Zararın ve sorumlunun öğrenildiği gün', 10, 'Kaza günü', 'KTK m. 109'], ['bosanma', 'Boşanma nedeniyle tazminat ve yoksulluk nafakası', 1, 'Boşanma kararının kesinleştiği gün', 0, '', 'TMK m. 178'], ['tasinir', 'Taşınır satışında ayıp', 2, 'Teslim günü', 0, '', 'TBK m. 231'], ['yapi', 'Taşınmaz yapının ayıbı', 5, 'Mülkiyetin geçtiği gün', 0, '', 'TBK m. 244']] },
    { grup: 'Kambiyo ve miras', l: [['bono', 'Bono, düzenleyene karşı', 3, 'Vade günü', 0, '', 'TTK m. 749, 778'], ['cek', 'Çek', 3, 'İbraz süresinin bittiği gün', 0, '', 'TTK m. 814'], ['tenkis', 'Tenkis davası (hak düşürücü süre)', 1, 'Saklı payın zedelendiğinin öğrenildiği gün', 10, 'Mirasın veya vasiyetnamenin açıldığı gün', 'TMK m. 571']] },
  ];
  const zamanBul = (id) => ZAMAN.flatMap((g) => g.l).find((x) => x[0] === id);

  // --- Tahliye ---------------------------------------------------------------------
  const TAHLIYE = {
    taahhut: ['Tahliye taahhüdü', 'Taahhüt edilen tahliye günü', 'TBK m. 352/1', (t) => [['Dava veya icra takibi için son gün', H.tarihEkle(t, 1, 'ay')]]],
    ihtiyac: ['Konut veya işyeri ihtiyacı', 'Sözleşmenin veya uzayan yılın bittiği gün', 'TBK m. 350/1', (t) => [['Dava için son gün', H.tarihEkle(t, 1, 'ay')]]],
    malik: ['Yeni malikin ihtiyacı', 'Taşınmazın edinildiği gün', 'TBK m. 351', (t) => [['Yazılı bildirim için son gün', H.tarihEkle(t, 1, 'ay')], ['Dava bu günden sonra açılır', H.tarihEkle(t, 6, 'ay')]]],
    ihtar: ['İki haklı ihtar', 'İhtarların yapıldığı kira yılının bittiği gün', 'TBK m. 352/2', (t) => [['Dava için son gün', H.tarihEkle(t, 1, 'ay')]]],
    odeme: ['Kira borcu, ihtar veya ödeme emri', 'İhtarın kiracıya tebliğ edildiği gün', 'TBK m. 315', (t) => [['Kiracının ödeme süresinin son günü', H.tarihEkle(t, 30, 'gün')]]],
    onyil: ['On yıllık uzama süresinin dolması', 'İlk sözleşme süresinin bittiği gün', 'TBK m. 347', (t) => { const s = H.tarihEkle(t, 10, 'yıl'), b = H.tarihEkle(s, 1, 'yıl'); return [['Fesih bildirimi için son gün', H.tarihEkle(b, -3, 'ay')], ['On yıllık uzama süresi biter', s], ['Sözleşme bu gün sona erer', b]]; }],
  };

  const KESIRLER = [['1/6', 1, 6], ['1/5', 1, 5], ['1/4', 1, 4], ['1/3', 1, 3], ['1/2', 1, 2], ['2/3', 2, 3], ['3/4', 3, 4], ['5/6', 5, 6]];
  const adimSecenek = [['', 'Yok'], { grup: 'İndirim', secenekler: KESIRLER.map(([a, p, q]) => [`-${p}/${q}`, `${a} indir`]) }, { grup: 'Artırım', secenekler: [...KESIRLER.map(([a, p, q]) => [`+${p}/${q}`, `${a} artır`]), ['+1/1', '1 kat artır']] }];
  const sinirYili = (iso) => (O.sinirlar[yilOf(iso)] ? yilOf(iso) : null);

  globalThis.EK_HESAP = { infaz, miras, dilimle, sayiYaz, isGunune, tamMi, sureYaz };

  globalThis.ARACLAR.push(
    {
      slug: 'istinaf-temyiz-siniri', sekme: 'İstinaf ve temyiz sınırı', baslik: 'İstinaf ve temyiz sınırı', soru: 'Karar kesin mi, kanun yolu açık mı',
      anahtar: 'kesinlik sınırı parasal sınır istinaf temyiz hmk 341 362 iyuk 45 46 iik 363 senetle ispat',
      meta: 'Dava tarihine ve değere göre istinaf ve temyiz yolunun açık olup olmadığını görün. HMK, İİK ve İYUK parasal sınırları.',
      giris: 'Dava tarihindeki parasal sınıra göre kararın kesin olup olmadığını gösterir.',
      alanlar: [
        { id: 'kol', ad: 'Mahkeme', tip: 'secim', varsayilan: 'hmk', secenekler: [['hmk', 'Hukuk mahkemesi'], ['iik', 'İcra mahkemesi'], ['iyuk', 'İdare veya vergi mahkemesi']] },
        { id: 'tarih', ad: 'Dava veya şikâyet tarihi', tip: 'tarih', genis: true, zorunlu: true, varsayilan: bugun },
        { id: 'deger', ad: 'Dava değeri', tip: 'para', zorunlu: true, ornek: '100.000', ipucu: 'Faiz ve yargılama gideri hariç, asıl alacağı yazın.' },
      ],
      bos: 'Dava değerini yazın, kanun yolu burada görünsün.',
      hesapla(v) {
        const y = sinirYili(v.tarih);
        if (!y) return { hata: `${yilOf(v.tarih)} yılının sınırı tabloda yok. Tablo ${Object.keys(O.sinirlar).join(', ')} yıllarını içerir.` };
        const s = O.sinirlar[y][v.kol], i = v.deger > s.istinaf, t = v.deger > s.temyiz, notlar = [];
        if (v.kol === 'hmk') notlar.push('Manevi tazminat davalarında miktara bakılmadan istinafa gidilebilir (HMK m. 341/2).', 'Alacağın bir kısmı dava edildiyse sınır, alacağın tamamına göre belirlenir.');
        if (v.tarih < '2025-06-04') notlar.push('4 Haziran 2025 öncesinde açılan davalarda karar tarihindeki sınırı esas alan Yargıtay kararları var. Dosyanızdaki karar tarihine göre de kontrol edin.');
        notlar.push('Miktara bağlı olmayan, kanunun ayrıca kesin saydığı veya temyize açtığı kararlar bu hesabın dışındadır.');
        return { sonuc: ['Kanun yolu', i ? (t ? 'İstinaf açık, temyiz sınırı da aşılıyor' : 'İstinaf açık, temyiz kapalı') : 'Karar miktar yönünden kesin'], uzun: true, ustbilgi: `${y} yılının sınırları uygulandı`, bolumler: [{ satirlar: [satir('Dava değeri', v.deger), satir('İstinaf sınırı', s.istinaf), satir('Temyiz sınırı', s.temyiz)] }], notlar };
      },
      anlatim: () => `<h2>Parasal sınırlar</h2><table><thead><tr><th scope="col">Yıl</th><th scope="col">İstinaf (HMK)</th><th scope="col">Temyiz (HMK)</th></tr></thead><tbody>${Object.entries(O.sinirlar).reverse().map(([y, s]) => `<tr><td>${y}</td><td>${tl(s.hmk.istinaf)}</td><td>${tl(s.hmk.temyiz)}</td></tr>`).join('')}</tbody></table><p>Senetle ispat sınırında işlemin yapıldığı tarih esas alınır. Bu sınır ${Object.entries(O.sinirlar).slice(-2).map(([y, s]) => `${y} yılında ${tl(s.senet)}`).join(', ')}.</p>`,
      sss: () => [['Dava tarihi mi, karar tarihi mi esas alınır?', '4 Haziran 2025 tarihli değişiklikten beri dava tarihi esas alınır. Dava sürerken sınır yükselse bile davanın açıldığı yılın sınırı uygulanır.']],
      ilgili: ['sure-hesaplama', 'dava-harci-hesaplama', 'zamanasimi-hesaplama'], dayanak: 'HMK m. 341, 362, ek m. 1; İİK m. 363, 364, ek m. 1; İYUK m. 45, 46, ek m. 1; VUK Genel Tebliği (Sıra No: 599).',
    },
    {
      slug: 'arabuluculuk-ucreti', sekme: 'Arabuluculuk ücreti', baslik: 'Arabuluculuk ücreti hesaplama', soru: '2026 ve 2027 tarifesine göre arabulucu ücreti',
      anahtar: 'arabulucu ücreti tarife anlaşma yüzde saat ücreti dava şartı', meta: 'Anlaşma tutarına veya görüşme saatine göre arabulucu ücretini 2026 ve 2027 tarifeleriyle hesaplayın.',
      giris: 'Anlaşılan tutara veya görüşme süresine göre arabulucuya ödenecek ücreti gösterir.',
      alanlar: [
        { id: 'tarih', ad: 'Arabuluculuğun sona erdiği gün', tip: 'tarih', zorunlu: true, varsayilan: bugun, ipucu: 'O gün yürürlükte olan tarife uygulanır.' },
        { id: 'esas', ad: 'Uyuşmazlık', tip: 'radyo', varsayilan: 'para', secenekler: [['para', 'Para ile ölçülüyor'], ['saat', 'Para ile ölçülmüyor']] },
        { id: 'tur', ad: 'Uyuşmazlığın türü', tip: 'secim', varsayilan: 'diger', secenekler: () => Object.entries(O.arabuluculuk[2026].saat).map(([k, d]) => [k, d[0]]) },
        { id: 'tutar', ad: 'Anlaşılan tutar', tip: 'para', zorunlu: true, ornek: '500.000', goster: (v) => v.esas === 'para' },
        { id: 'saat', ad: 'Görüşme süresi', tip: 'sayi', birim: 'saat', zorunlu: true, yarim: true, varsayilan: 2, goster: (v) => v.esas === 'saat' },
        { id: 'taraf', ad: 'Taraf sayısı', tip: 'sayi', birim: '', zorunlu: true, yarim: true, varsayilan: 2, goster: (v) => v.esas === 'saat' },
        { id: 'anlasma', ad: 'Anlaşma sağlandı', tip: 'onay', varsayilan: true, goster: (v) => v.esas === 'saat' },
        { id: 'cok', ad: 'Birden fazla arabulucu görev yaptı', tip: 'onay', goster: (v) => v.esas === 'para' },
      ],
      bos: 'Anlaşılan tutarı yazın, ücret burada hesaplansın.',
      hesapla(v) {
        const y = yilOf(v.tarih), T = O.arabuluculuk[y], yeni = y >= 2027;
        if (!T) return { hata: `${y} yılının tarifesi tabloda yok.` };
        const enAz = yeni ? T.ilkIki * 2 : ['ticari', 'ortaklik'].includes(v.tur) && v.esas === 'para' ? T.enAzTicari : T.enAz;
        const notlar = ['Ücret aksi kararlaştırılmadıkça taraflarca eşit ödenir. Makbuzda KDV ayrıca eklenir.'];
        let ham, satirlar;
        if (v.esas === 'para') {
          const d = dilimle(v.tutar, T.dilim.map(([g, a, b]) => [g, (v.cok && !yeni ? b : a) / 100]));
          satirlar = d.satirlar.map(([p, o, t], i) => satir(`${i ? 'Sonraki' : 'İlk'} ${tl(p)}`, t, 'arti', yuzde(o * 100)));
          ham = d.toplam;
          if (v.cok && yeni) { const e = kurus(ham / 2); satirlar.push(satir('Birden fazla arabulucu', e, 'arti', 'yarısı oranında artış')); ham = kurus(ham + e); }
          notlar.push('Kiralananın tahliyesinde bir yıllık kiranın yarısını, kira tespitinde yıllık kira farkını tutar olarak yazın.');
        } else {
          if (!tamMi(v.saat, v.taraf) || v.taraf < 2) return { hata: 'Saati tam sayı, taraf sayısını en az 2 olarak yazın.' };
          if (yeni) {
            const ek = Math.min(10, v.taraf - 2);
            satirlar = [satir('İlk iki saat', T.ilkIki), satir('Sonraki saatler', Math.max(0, v.saat - 2) * T.sonraki), satir('Ek taraf', ek * T.ekTaraf, 'arti', `${ek} kişi`)];
          } else {
            const [, iki, bes, on, cok] = T.saat[v.tur], birim = v.taraf === 2 ? iki * 2 : v.taraf <= 5 ? bes : v.taraf <= 10 ? on : cok;
            satirlar = [satir('Saat ücreti', birim, 'arti', v.taraf === 2 ? `taraf başına ${tl(iki)}` : ''), satir('Süre', `${v.saat} saat`)];
            ham = birim * v.saat;
          }
          if (yeni) ham = satirlar.reduce((t, s) => t + s.tutar, 0);
          notlar.push('Dava şartı arabuluculukta anlaşma olmazsa ilk iki saatin ücreti Adalet Bakanlığı bütçesinden karşılanır.');
        }
        const anlasti = v.esas === 'para' || v.anlasma, ucret = anlasti ? Math.max(ham, enAz) : ham;
        if (ucret > ham) notlar.unshift(`Hesaplanan ${tl(ham)}, anlaşma hâlindeki en az ücretin altında kaldığı için ${tl(enAz)} uygulandı.`);
        return { sonuc: ['Arabulucu ücreti', ucret], ustbilgi: `${y} tarifesi`, bolumler: [{ satirlar: [...satirlar, satir('Ücret', ucret, 'ara')] }], notlar };
      },
      anlatim: () => `<h2>2027 tarifesinde oranlar</h2>${dilimTablosu('Anlaşılan tutar', O.arabuluculuk[2027].dilim.map(([g, a]) => [g, a / 100]))}<h2>2026 tarifesinde oranlar</h2>${dilimTablosu('Anlaşılan tutar', O.arabuluculuk[2026].dilim.map(([g, a]) => [g, a / 100]))}`,
      sss: () => [['Anlaşma olursa en az ne kadar ödenir?', `2026 yılında ${tl(O.arabuluculuk[2026].enAz)}, ticari uyuşmazlık ve ortaklığın giderilmesinde ${tl(O.arabuluculuk[2026].enAzTicari)}. 2027 yılında ${tl(O.arabuluculuk[2027].ilkIki * 2)}.`]],
      ilgili: ['avukatlik-ucreti', 'dava-harci-hesaplama', 'ise-iade-tazminati'], dayanak: '2026 tarifesi: 26.12.2025 tarihli, 33119 sayılı Resmî Gazete. 2027 tarifesi: 29.12.2026 tarihli, 33475 sayılı Resmî Gazete.',
    },
    {
      slug: 'zamanasimi-hesaplama', yilsiz: true, sekme: 'Alacak zamanaşımı', baslik: 'Zamanaşımı süresi hesaplama', soru: 'Alacak, tazminat ve kambiyo zamanaşımı',
      anahtar: 'zamanaşımı alacak haksız fiil kıdem işçilik çek bono trafik kazası', meta: 'Alacak, haksız fiil, işçilik alacağı, çek, bono ve tenkis davasında zamanaşımının dolacağı günü hesaplayın.',
      giris: 'Alacağın türüne göre zamanaşımının dolacağı günü bulur.',
      alanlar: [
        { id: 'tur', ad: 'Alacak veya dava', tip: 'secim', varsayilan: 'genel', secenekler: () => ZAMAN.map((g) => ({ grup: g.grup, secenekler: g.l.map((x) => [x[0], x[1]]) })) },
        { id: 'bas', ad: 'Sürenin başladığı gün', tip: 'tarih', genis: true, zorunlu: true, ipucu: 'Muaccel olma, öğrenme, fesih veya vade günü.' },
        { id: 'olay', ad: 'Olay veya fiil günü', tip: 'tarih', genis: true, ipucu: 'On yıllık üst süre buradan hesaplanır.', goster: (v) => !!zamanBul(v.tur)[4] },
        { id: 'durma', ad: 'Arabuluculukta geçen süre', tip: 'sayi', birim: 'gün' },
      ],
      bos: 'Sürenin başladığı günü yazın.',
      hesapla(v) {
        const [, ad, yil, basAd, uzun, uzunAd, madde] = zamanBul(v.tur);
        if (!tamMi(v.durma)) return { hata: 'Gün sayısını tam sayı olarak yazın.' };
        if (uzun && v.olay && v.olay > v.bas) return { hata: 'Olay günü, öğrenme gününden sonra olamaz.' };
        const ek = (t) => H.tarihEkle(t, v.durma || 0, 'gün'), a = ek(H.tarihEkle(v.bas, yil, 'yıl')), b = uzun && v.olay ? ek(H.tarihEkle(v.olay, uzun, 'yıl')) : null;
        const ham = b && b < a ? b : a, son = isGunune(ham);
        const notlar = [son < bugun() ? 'Bu süre dolmuş görünüyor.' : `Bugünden itibaren ${sayiYaz(H.tarihFarki(bugun(), son).gun)} gün var.`, 'Dava, takip, borcun ikrarı gibi nedenler zamanaşımını keser ve süre yeniden başlar.'];
        if (['haksiz', 'trafik'].includes(v.tur)) notlar.push('Fiil aynı zamanda suçsa ve ceza kanunu daha uzun zamanaşımı öngörüyorsa o süre uygulanır.');
        if (v.bas <= '2020-06-15' && son >= '2020-03-13') notlar.push('13 Mart ile 15 Haziran 2020 arasında süreler durmuştu (7226 sayılı Kanun geçici m. 1). Bu süre hesaba katılmadı.');
        return { sonuc: ['Son gün', tarih(son)], ustbilgi: `${ad}, ${madde}`, bolumler: [{ satirlar: [satir(basAd, tarih(v.bas)), satir(`${yil} yıllık süre dolar`, tarih(a)), ...(b ? [satir(uzunAd, tarih(v.olay)), satir(`${uzun} yıllık üst süre dolar`, tarih(b))] : []), ...(son !== ham ? [satir('Tatilden sonraki ilk iş günü', tarih(son))] : [])] }], notlar };
      },
      anlatim: () => `<h2>Sık karşılaşılan süreler</h2><table><thead><tr><th scope="col">Alacak</th><th scope="col">Dayanak</th><th scope="col">Süre</th></tr></thead><tbody>${ZAMAN.flatMap((g) => g.l).map((x) => `<tr><td>${x[1]}</td><td>${x[6]}</td><td>${x[2]} yıl${x[4] ? `, en çok ${x[4]} yıl` : ''}</td></tr>`).join('')}</tbody></table>`,
      sss: [['Arabuluculukta zamanaşımı işler mi?', 'Hayır. Dava şartı arabuluculukta büroya başvurudan son tutanağa kadar geçen sürede zamanaşımı durur (6325 sayılı Kanun m. 18/A).']],
      ilgili: ['sure-hesaplama', 'tarih-hesaplama', 'ceza-zamanasimi'], dayanak: '6098 sayılı TBK m. 72, 82, 146-161, 231, 244; 4857 sayılı Kanun m. 32, ek m. 3; 6102 sayılı TTK m. 749, 814; TMK m. 178, 571.',
    },
    {
      slug: 'infaz-hesaplama', sekme: 'İnfaz ve yatar', baslik: 'İnfaz ve yatar hesaplama', soru: 'Koşullu salıverilme ve denetimli serbestlik',
      anahtar: 'yatar hesaplama koşullu salıverilme denetimli serbestlik infaz şartlı tahliye müddetname tekerrür 11. yargı paketi', meta: 'Süreli hapis cezasında koşullu salıverilme oranını, denetimli serbestliği ve kurumda geçecek süreyi 5275 sayılı Kanunun güncel metnine göre hesaplayın.',
      giris: 'Süreli hapis cezasında kurumda geçecek süreyi, denetimli serbestliğe ayrılma ve koşullu salıverilme günlerini tahmin eder.',
      alanlar: [
        { id: 'yil', ad: 'Ceza, yıl', tip: 'sayi', birim: 'yıl', varsayilan: 5 }, { id: 'ay', ad: 'Ay', tip: 'sayi', birim: 'ay', yarim: true, varsayilan: 0 }, { id: 'gun', ad: 'Gün', tip: 'sayi', birim: 'gün', yarim: true, varsayilan: 0 },
        { id: 'suc', ad: 'Suç', tip: 'secim', varsayilan: 'genel', secenekler: SUCLAR.map(([k, ad]) => [k, ad]) },
        { id: 'sucTarihi', ad: 'Suç tarihi', tip: 'tarih', genis: true, zorunlu: true, yarim: true }, { id: 'giris', ad: 'İnfazın başladığı gün', tip: 'tarih', genis: true, zorunlu: true, yarim: true, varsayilan: bugun },
        { id: 'tekerrur', ad: 'Tekerrür', tip: 'secim', varsayilan: 'yok', secenekler: [['yok', 'Yok'], ['ilk', 'İlk kez mükerrir'], ['ikinci', 'İkinci kez mükerrir']] },
        { id: 'mahsup', ad: 'Gözaltı ve tutuklulukta geçen süre', tip: 'sayi', birim: 'gün' },
        { id: 'durum', ad: 'Özel durum', tip: 'secim', varsayilan: 'yok', secenekler: [['yok', 'Yok'], ['cocuk', '0-6 yaşında çocuğu olan kadın'], ['hasta', 'Raporlu ağır hastalık, engellilik, kocama']] },
      ],
      bos: 'Cezayı ve suç tarihini yazın, süreler burada hesaplansın.',
      hesapla(v) {
        if (!tamMi(v.yil, v.ay, v.gun, v.mahsup)) return { hata: 'Süreleri tam sayı olarak yazın.' };
        const r = infaz(v);
        if (!r.toplam) return { hata: 'Ceza süresini yazın.' };
        const gunu = (n) => tarih(H.tarihEkle(v.giris, n, 'gün'));
        const notlar = ['Tahmini hesaptır; kesin günler infaz savcılığının müddetnamesinde yazar. Yıl 365, ay 30 gün sayıldı.', 'İyi hâl ve denetimli serbestlik talebi gerekir; karar infaz hâkimine aittir. Açık kuruma ayrılma şartları ayrıca aranır.'];
        if (r.ek) notlar.push('31 Temmuz 2023 ve öncesinde işlenen suç olduğu için denetimli serbestlik üç yıl erkene alındı (geçici m. 10/6). Kapalı kurumda en az bir veya üç ay, açık kurumda en az üç ay kalma şartı hesaba katıldı.');
        if (r.altiVar) notlar.push('30 Mart 2020 ve öncesinde işlenen suç olduğu için bir yıllık süre üç yıl uygulandı (geçici m. 6).');
        if (r.enAz) notlar.push('4 Haziran 2025 ve sonrasında işlenen suçta, koşullu salıverilmeye kadar geçecek sürenin en az onda biri kurumda geçer; bu süre beş günden az olamaz.');
        if (v.tekerrur === 'ilk') notlar.push('İlk tekerrürde eklenen süre, tekerrüre esas alınan cezanın en ağırından fazla olamaz (m. 108/2). Bu sınır hesaba katılmadı.');
        notlar.push('Çocuk hükümlüler, müebbet hapis, birden fazla cezanın toplanması ve disiplin cezaları kapsam dışıdır.');
        const adimlar = [
          `Toplam ceza: ${gunYaz(r.toplam)}, yani ${sayiYaz(r.toplam)} gün.`,
          `Koşullu salıverilme oranı ${ORAN_AD[r.oran]}: cezanın ${sayiYaz(r.kosullu)} günü bu oranla infaz edilir.`,
          `Bu ${sayiYaz(r.kosullu)} günün denetimli serbestlikte geçebilecek kısmı (en çok ${r.dsYil} yıl) ayrılır; kurumda geçecek süre ${sayiYaz(r.kurum)} gün kalır.`,
          ...(r.mahsup ? [`Gözaltı ve tutuklulukta geçen ${sayiYaz(r.mahsup)} gün düşülür; kurumda kalacak süre ${sayiYaz(r.kalanKurum)} gün olur.`] : []),
        ];
        const zaman = [
          { ad: 'İnfazın başladığı gün', deger: tarih(v.giris) },
          { ad: 'Denetimli serbestliğe ayrılma', deger: gunu(r.kalanKurum), alt: r.kalanKurum ? `Kurumda ${gunYaz(r.kalanKurum)}` : 'Kurumda geçecek süre mahsupla doluyor', ana: true },
          { ad: 'Koşullu salıverilme', deger: gunu(r.kalanKosullu), alt: `Denetimli serbestlikte ${gunYaz(r.kosullu - r.kurum)}` },
          { ad: 'Cezanın tamamının bittiği gün', deger: gunu(r.kalanTam) },
        ];
        return { sonuc: ['Kurumda geçecek süre', r.kalanKurum ? gunYaz(r.kalanKurum) : 'Yok, süre mahsupla doluyor'], uzun: true, damga: 'Tahmini', ustbilgi: `Koşullu salıverilme oranı ${ORAN_AD[r.oran]}, denetimli serbestlik en çok ${r.dsYil} yıl`, zaman, adimlar, bolumler: [
          { baslik: 'Süreler', satirlar: [satir('Toplam ceza', gunYaz(r.toplam)), satir('Koşullu salıverilmeye kadar', gunYaz(r.kosullu)), satir('Denetimli serbestlikte', gunYaz(r.kosullu - r.kurum)), satir('Mahsup', `${sayiYaz(r.mahsup)} gün`), satir('Kurumda kalacak süre', gunYaz(r.kalanKurum), 'ara')] }], notlar };
      },
      anlatim: () => {
        const o = { yil: 5, ay: 0, gun: 0, suc: 'genel', sucTarihi: '2025-09-01', giris: '2026-01-05', tekerrur: 'yok', mahsup: 0, durum: 'yok' }, r = infaz(o);
        return `<h2>Hesap nasıl yapılır</h2>
<ol class="sirali"><li>Ceza güne çevrilir. Yıl 365, ay 30 gün sayılır.</li><li>Suçun türüne ve tekerrüre göre koşullu salıverilme oranı bulunur; cezanın bu oran kadarı infaz edilir.</li><li>Bu sürenin son kısmı denetimli serbestlikte geçebilir. Kalan süre kurumda geçer.</li><li>Gözaltında ve tutuklulukta geçen günler kurumda geçecek süreden düşülür.</li></ol>
<div class="ornek"><b>Örnek</b><p>${tarih(o.sucTarihi)} tarihinde işlenen, yukarıdaki listenin dışında kalan bir suçtan ${gunYaz(r.toplam)} hapis cezası. Oran ${ORAN_AD[r.oran]} olduğundan koşullu salıverilmeye kadar ${gunYaz(r.kosullu)} geçmesi gerekir. Denetimli serbestlik en çok ${r.dsYil} yıl olduğundan kurumda geçecek süre ${gunYaz(r.kurum)} olur. İnfaz ${tarih(o.giris)} günü başlarsa denetimli serbestliğe ayrılma günü ${tarih(H.tarihEkle(o.giris, r.kalanKurum, 'gün'))} olarak hesaplanır.</p></div>
<h2>Koşullu salıverilme oranları</h2><table><thead><tr><th scope="col">Suç</th><th scope="col">Oran</th></tr></thead><tbody>${SUCLAR.map(([, ad, x]) => `<tr><td>${ad}</td><td>${ORAN_AD[x]}</td></tr>`).join('')}</tbody></table><p>İlk kez mükerrir olanlarda oran en az 2/3, ikinci kez mükerrir olanlarda en az 3/4 uygulanır.</p>
<h2>Denetimli serbestlik</h2><p>Cezanın son kısmının kurum dışında, denetim altında geçirilmesidir. Kural olarak koşullu salıverilmeye bir yıl kala başlar. 0-6 yaşında çocuğu olan kadınlarda iki, hayatını yalnız sürdüremeyen hasta, engelli ve yaşlılarda üç yıldır. Suç tarihi 30 Mart 2020 veya 31 Temmuz 2023 öncesindeyse kanundaki istisnalar dışında süre uzar.</p><p>4 Haziran 2025 ve sonrasında işlenen suçlarda, koşullu salıverilmeye kadar geçecek sürenin en az onda biri kurumda geçirilir; bu süre beş günden az olamaz.</p>
<h2>İstisnalar ve önemli notlar</h2>
<ul class="duz"><li>Sonuç tahminidir. Kesin günler infaz savcılığının düzenlediği müddetnamede yazar.</li><li>Koşullu salıverilme için iyi hâl, denetimli serbestlik için talep gerekir; karar infaz hâkimine aittir. Açık kuruma ayrılma şartları ayrıca aranır.</li><li>İlk tekerrürde eklenen süre, tekerrüre esas alınan cezanın en ağırından fazla olamaz (m. 108/2). Araç bu sınırı hesaba katmaz.</li><li>Çocuk hükümlüler, müebbet hapis, birden fazla cezanın toplanması ve disiplin cezaları kapsam dışıdır.</li></ul>
<h2>İlgili mevzuat</h2>
<table class="duz-tablo"><thead><tr><th scope="col">Madde</th><th scope="col">Konu</th></tr></thead><tbody><tr><td>5275 sayılı Kanun m. 107</td><td>Koşullu salıverilme ve oranları</td></tr><tr><td>5275 sayılı Kanun m. 105/A</td><td>Denetimli serbestlik</td></tr><tr><td>5275 sayılı Kanun m. 108</td><td>Mükerrirlere özgü infaz</td></tr><tr><td>5275 sayılı Kanun geçici m. 6, 9, 10, 11</td><td>Suç tarihine bağlı geçiş hükümleri</td></tr><tr><td>3713 sayılı Kanun m. 17</td><td>Terör suçlarında koşullu salıverilme</td></tr><tr><td>5237 sayılı TCK m. 63</td><td>Gözaltı ve tutukluluğun mahsubu</td></tr></tbody></table>`;
      },
      sss: [['Denetimli serbestlikten sonra en az kaç gün yatılır?', '4 Haziran 2025 ve sonrasında işlenen suçlarda, koşullu salıverilmeye kadar geçirilmesi gereken sürenin en az onda biri kurumda geçirilir. Bu süre beş günden az olamaz.'], ['Tutuklulukta geçen süre düşer mi?', 'Evet. Gözaltında ve tutuklulukta geçen süre cezadan indirilir (TCK m. 63).']],
      ilgili: ['ceza-artirim-indirim', 'ceza-zamanasimi', 'adli-para-cezasi'], dayanak: '5275 sayılı Kanun m. 105/A, 107, 108, geçici m. 6, 9, 10, 11 (7550 ve 7571 sayılı Kanun değişiklikleriyle); 3713 sayılı Kanun m. 17.',
    },
    {
      slug: 'ceza-artirim-indirim', yilsiz: true, sekme: 'Ceza artırım ve indirim', baslik: 'Ceza artırım ve indirim hesaplama', soru: 'Temel cezadan sonuç cezaya adım adım',
      anahtar: 'takdiri indirim tck 62 teşebbüs haksız tahrik artırım sonuç ceza 1/6', meta: 'Temel hapis cezasına artırım ve indirimleri sırayla uygulayın, sonuç cezayı yıl, ay ve gün olarak görün.',
      giris: 'Temel cezaya artırım ve indirimleri yazdığınız sırayla uygular.',
      alanlar: [
        { id: 'yil', ad: 'Temel ceza, yıl', tip: 'sayi', birim: 'yıl', varsayilan: 3 }, { id: 'ay', ad: 'Ay', tip: 'sayi', birim: 'ay', yarim: true, varsayilan: 0 }, { id: 'gun', ad: 'Gün', tip: 'sayi', birim: 'gün', yarim: true, varsayilan: 0 },
        ...[1, 2, 3, 4, 5].map((n) => ({ id: `a${n}`, ad: `${n}. işlem`, tip: 'secim', yarim: n > 1, varsayilan: n === 1 ? '-1/6' : '', secenekler: adimSecenek })),
      ],
      bos: 'Temel cezayı yazın.',
      hesapla(v) {
        if (!tamMi(v.yil, v.ay, v.gun)) return { hata: 'Süreleri tam sayı olarak yazın.' };
        let g = ((v.yil || 0) * 12 + (v.ay || 0)) * 30 + (v.gun || 0);
        if (!g) return { hata: 'Temel cezayı yazın.' };
        const yaz = (n) => sureYaz(Math.floor(n / 360), Math.floor((n % 360) / 30), n % 30), satirlar = [satir('Temel ceza', yaz(g))];
        for (const n of [1, 2, 3, 4, 5]) {
          const s = v[`a${n}`]; if (!s) continue;
          const [p, q] = s.slice(1).split('/').map(Number), art = s[0] === '+';
          g = Math.floor((g * (art ? q + p : q - p)) / q);
          satirlar.push(satir(`${p === q ? '1 kat' : `${p}/${q}`} ${art ? 'artırım' : 'indirim'}`, yaz(g)));
        }
        const notlar = ['Bir ay 30 gün sayıldı, gün altındaki kesirler atıldı.'];
        if (g > 30 * 360) notlar.unshift('Süreli hapiste sonuç ceza otuz yıldan fazla olamaz (TCK m. 61/7).');
        if (g <= 360) notlar.push('Bir yıl ve altındaki hapis kısa sürelidir; seçenek yaptırımlara çevrilebilir (TCK m. 49, 50).');
        if (g <= 720) notlar.push('İki yıl ve altındaki hapiste diğer koşullar varsa erteleme değerlendirilebilir (TCK m. 51).');
        return { sonuc: ['Sonuç ceza', yaz(Math.min(g, 10800))], bolumler: [{ satirlar }], notlar };
      },
      anlatim: `<h2>İşlemler hangi sırayla yapılır?</h2><p>TCK m. 61 uyarınca önce temel ceza belirlenir, sonra nitelikli hâller uygulanır. Ardından sırasıyla teşebbüs, iştirak, zincirleme suç, haksız tahrik, yaş küçüklüğü, akıl hastalığı, şahsi sebepler ve takdiri indirim gelir. Her işlem bir öncekinin sonucuna uygulanır.</p>`,
      sss: [['Takdiri indirim ne kadar olur?', 'Süreli hapis cezasında en çok altıda bir oranında indirim yapılır (TCK m. 62).']],
      ilgili: ['infaz-hesaplama', 'adli-para-cezasi', 'ceza-zamanasimi'], dayanak: '5237 sayılı TCK m. 49-51, 61, 62.',
    },
    {
      slug: 'ceza-zamanasimi', yilsiz: true, sekme: 'Ceza zamanaşımı', baslik: 'Dava ve ceza zamanaşımı hesaplama', soru: 'TCK 66 ve 68 süreleri, kesilme dahil',
      anahtar: 'tck 66 67 68 dava zamanaşımı ceza zamanaşımı olağanüstü zamanaşımı kesilme', meta: 'Suçun cezasına, failin yaşına ve son kesme işlemine göre dava ve ceza zamanaşımının dolacağı günü hesaplayın.',
      giris: 'Dava veya ceza zamanaşımının dolacağı günü, kesilme hâlindeki üst sınırla birlikte gösterir.',
      alanlar: [
        { id: 'tur', ad: 'Hesap', tip: 'radyo', varsayilan: 'dava', secenekler: [['dava', 'Dava zamanaşımı'], ['ceza', 'Ceza zamanaşımı']] },
        { id: 'sinif', ad: 'Ceza', tip: 'secim', varsayilan: 'az', secenekler: CEZA_SINIFI.map(([k, ad]) => [k, ad]), ipucu: 'Dava zamanaşımında kanundaki cezanın üst sınırı, ceza zamanaşımında hükmedilen ceza.' },
        { id: 'yas', ad: 'Failin suç tarihindeki yaşı', tip: 'secim', varsayilan: 'yetiskin', secenekler: [['yetiskin', '18 ve üzeri'], ['on5', '15-18 arası'], ['on2', '12-15 arası']] },
        { id: 'bas', ad: 'Suç tarihi veya hükmün kesinleştiği gün', tip: 'tarih', genis: true, zorunlu: true },
        { id: 'kesen', ad: 'Zamanaşımını kesen son işlem', tip: 'tarih', genis: true, ipucu: 'Sorgu, tutuklama, iddianame, mahkûmiyet kararı gibi.', goster: (v) => v.tur === 'dava' },
      ],
      bos: 'Suç tarihini yazın.',
      hesapla(v) {
        const s = CEZA_SINIFI.find(([k]) => k === v.sinif), dava = v.tur === 'dava', ay = Math.round((dava ? s[2] : s[3]) * 12 * YAS[v.yas]), yaz = (n) => sureYaz(Math.floor(n / 12), n % 12, 0);
        if (dava && v.kesen && v.kesen < v.bas) return { hata: 'Kesen işlem suç tarihinden önce olamaz.' };
        const olagan = H.tarihEkle(v.bas, ay, 'ay'), ust = H.tarihEkle(v.bas, ay * 1.5, 'ay');
        const kesik = dava && v.kesen ? H.tarihEkle(v.kesen, ay, 'ay') : null, son = kesik ? (kesik < ust ? kesik : ust) : olagan;
        if (kesik && v.kesen > olagan) return { hata: `Zamanaşımı, yazdığınız işlemden önce ${tarih(olagan)} günü dolmuş görünüyor. Arada başka bir kesme işlemi varsa onu yazın.` };
        return { sonuc: ['Zamanaşımının dolduğu gün', tarih(son)], ustbilgi: `Süre ${yaz(ay)}`, bolumler: [{ satirlar: [satir(dava ? 'Suç tarihi' : 'Kesinleşme', tarih(v.bas)), ...(kesik ? [satir('Son kesen işlem', tarih(v.kesen)), satir('Kesilmeden sonra yeniden dolar', tarih(kesik)), satir('Üst sınır, en geç', tarih(ust), 'arti', yaz(ay * 1.5))] : [])] }],
          notlar: [son < bugun() ? 'Bu süre dolmuş görünüyor.' : `Bugünden itibaren ${sayiYaz(H.tarihFarki(bugun(), son).gun)} gün var.`, dava ? 'Üstsoyun çocuğa karşı işlediği suçlarda süre, çocuğun 18 yaşını doldurduğu gün başlar (TCK m. 66/6). Durma sebepleri hesaba katılmadı.' : 'İnfaz herhangi bir nedenle kesilmişse süre kesildiği günden başlar.', 'Soykırım, insanlığa karşı suç ve yurt dışında işlenen bazı devlete karşı suçlarda zamanaşımı işlemez.'] };
      },
      anlatim: `<h2>Süreler</h2><table><thead><tr><th scope="col">Ceza</th><th scope="col">Dava zamanaşımı</th><th scope="col">Ceza zamanaşımı</th></tr></thead><tbody>${CEZA_SINIFI.map(([, ad, d, c]) => `<tr><td>${ad}</td><td>${d} yıl</td><td>${c} yıl</td></tr>`).join('')}</tbody></table><p>Suç tarihinde 12-15 yaşında olanlar için sürenin yarısı, 15-18 yaşında olanlar için üçte ikisi uygulanır. Kesilme hâlinde dava zamanaşımı en çok yarısı kadar uzar.</p>`,
      sss: [['Zamanaşımını hangi işlemler keser?', 'Şüphelinin savcı huzurunda ifadesinin alınması veya sorguya çekilmesi, tutuklama kararı, iddianame düzenlenmesi ve mahkûmiyet kararı dava zamanaşımını keser (TCK m. 67/2).']],
      ilgili: ['infaz-hesaplama', 'ceza-artirim-indirim', 'zamanasimi-hesaplama'], dayanak: '5237 sayılı TCK m. 66, 67, 68.',
    },
    {
      slug: 'adli-para-cezasi', yilsiz: true, sekme: 'Adli para cezası', baslik: 'Adli para cezası hesaplama', soru: 'Gün karşılığı, hapisten çevirme ve taksit',
      anahtar: 'adli para cezası gün taksit hapis çevirme tck 52 50', meta: 'Gün sayısına veya kısa süreli hapse göre adli para cezasını, alt ve üst sınırını ve taksitini hesaplayın.',
      giris: 'Gün sayısından veya kısa süreli hapisten adli para cezasını bulur.',
      alanlar: [
        { id: 'esas', ad: 'Hesap', tip: 'radyo', varsayilan: 'gun', secenekler: [['gun', 'Gün sayısından'], ['hapis', 'Hapisten çevirme']] },
        { id: 'gun', ad: 'Tam gün sayısı', tip: 'sayi', birim: 'gün', zorunlu: true, goster: (v) => v.esas === 'gun' },
        { id: 'ay', ad: 'Hapis, ay', tip: 'sayi', birim: 'ay', yarim: true, goster: (v) => v.esas === 'hapis' }, { id: 'hgun', ad: 'Hapis, gün', tip: 'sayi', birim: 'gün', yarim: true, goster: (v) => v.esas === 'hapis' },
        { id: 'eski', ad: 'Suç 1 Haziran 2024 öncesinde işlendi', tip: 'onay' },
        { id: 'birim', ad: 'Bir günün karşılığı', tip: 'para', ipucu: 'Boş bırakırsanız kanundaki alt sınır uygulanır.' }, { id: 'taksit', ad: 'Taksit sayısı', tip: 'sayi', birim: 'taksit' },
      ],
      bos: 'Gün sayısını yazın.',
      hesapla(v) {
        const [alt, ust] = v.eski ? [20, 100] : [100, 500], g = v.esas === 'gun' ? v.gun : (v.ay || 0) * 30 + (v.hgun || 0), b = v.birim ?? alt;
        if (!g || !tamMi(g, v.taksit)) return { hata: 'Süreyi tam sayı olarak yazın.' };
        if (v.esas === 'gun' && g < 5) return { hata: 'Adli para cezası beş günden az olamaz.' };
        if (v.esas === 'hapis' && g > 365) return { hata: 'Yalnızca bir yıl veya daha kısa hapis cezası paraya çevrilebilir.' };
        if (b < alt || b > ust) return { hata: `Bir günün karşılığı ${tl(alt)} ile ${tl(ust)} arasında olmalı.` };
        if (v.taksit !== null && (v.taksit < 4 || v.taksit > 24)) return { hata: 'Taksit sayısı en az 4 olabilir; taksitler iki yılı geçemez.' };
        return { sonuc: ['Adli para cezası', kurus(g * b)], ustbilgi: `${sayiYaz(g)} gün, günü ${tl(b)}`, bolumler: [{ satirlar: [satir('En az', g * alt), satir('En çok', g * ust), ...(v.taksit ? [satir('Aylık taksit', kurus((g * b) / v.taksit), 'arti', `${v.taksit} taksit`)] : [])] }], notlar: [...(v.eski ? ['Eski suçta günlük tutar için lehe kanun değerlendirmesi yapıldı; 20-100 TL aralığı alındı.'] : []), 'Bir taksit zamanında ödenmezse kalanın tamamı istenir. Ödenmeyen kısım hapse çevrilebilir.'] };
      },
      anlatim: `<h2>Nasıl hesaplanır?</h2><p>Hâkim önce tam gün sayısını, sonra kişinin ekonomik durumuna göre bir günün karşılığını belirler. İkisinin çarpımı cezayı verir. Bir günün karşılığı 1 Haziran 2024 ve sonrasında işlenen suçlarda 100 ile 500 TL arasındadır.</p>`,
      sss: [['Adli para cezası taksitlendirilir mi?', 'Evet. Hâkim bir yıla kadar süre verebilir veya iki yılı geçmemek üzere en az dört taksit belirleyebilir (TCK m. 52/4).']],
      ilgili: ['ceza-artirim-indirim', 'infaz-hesaplama', 'ceza-zamanasimi'], dayanak: '5237 sayılı TCK m. 50, 52 (7499 sayılı Kanun değişikliğiyle); 5275 sayılı Kanun m. 106.',
    },
    {
      slug: 'miras-payi', yilsiz: true, sekme: 'Miras payı', baslik: 'Miras payı ve saklı pay hesaplama', soru: 'Yasal pay, saklı pay ve tasarruf oranı',
      anahtar: 'miras veraset saklı pay tenkis eş çocuk kardeş ana baba tereke mirasçı', meta: 'Eş, çocuk, ana baba ve kardeşlerin yasal miras payını, saklı payını ve tasarruf edilebilir kısmı hesaplayın.',
      giris: 'Mirasçıların yasal payını, saklı payını ve vasiyetle serbestçe bırakılabilecek kısmı gösterir.',
      alanlar: [
        { id: 'es', ad: 'Sağ kalan eş var', tip: 'onay', varsayilan: true },
        { id: 'cocuk', ad: 'Sağ çocuk', tip: 'sayi', birim: 'kişi', yarim: true, varsayilan: 2 }, { id: 'olmus', ad: 'Altsoyu olan ölmüş çocuk', tip: 'sayi', birim: 'kişi', yarim: true, varsayilan: 0 },
        ...[{ id: 'ana', ad: 'Ana sağ', tip: 'onay' }, { id: 'baba', ad: 'Baba sağ', tip: 'onay' }, { id: 'kardes', ad: 'Kardeş', tip: 'sayi', birim: 'kişi', ipucu: 'Ana baba bir kardeşler.' }].map((a) => ({ ...a, goster: (v) => !v.cocuk && !v.olmus })),
        { id: 'buyuk', ad: 'Büyük ana, büyük baba veya onların çocukları var', tip: 'onay', goster: (v) => !v.cocuk && !v.olmus && !v.ana && !v.baba && !v.kardes },
        { id: 'tereke', ad: 'Terekenin net değeri', tip: 'para', ornek: '3.000.000' },
      ],
      bos: 'Mirasçıları yazın.',
      hesapla(v) {
        if (!tamMi(v.cocuk, v.olmus, v.kardes) || (v.cocuk || 0) + (v.olmus || 0) + (v.kardes || 0) > 100) return { hata: 'Kişi sayılarını kontrol edin.' };
        const r = miras({ es: evet(v.es), cocuk: v.cocuk || 0, olmusCocuk: v.olmus || 0, ana: evet(v.ana), baba: evet(v.baba), kardes: v.kardes || 0, buyuk: evet(v.buyuk) });
        const deger = (k) => (v.tereke ? `${kesirYaz(k)}, ${tl(kurus((v.tereke * k.p) / k.q))}` : kesirYaz(k));
        return { sonuc: ['Vasiyetle bırakılabilecek kısım', v.tereke ? kurus((v.tereke * r.serbest.p) / r.serbest.q) : kesirYaz(r.serbest)], ustbilgi: v.tereke ? `Terekenin ${kesirYaz(r.serbest)} oranı` : undefined, bolumler: [
          { baslik: 'Yasal pay', satirlar: r.pay.map((x) => satir(x.n > 1 ? `${x.ad}, her biri` : x.ad, deger(x.tek), 'arti', x.n > 1 ? `${x.n} kişi` : '')) },
          { baslik: 'Saklı pay', satirlar: r.pay.some((x) => x.sakli.p) ? r.pay.filter((x) => x.sakli.p).map((x) => satir(x.n > 1 ? `${x.ad}, her biri` : x.ad, deger(x.sakli))) : [satir('Saklı paylı mirasçı', 'yok')] }],
          notlar: ['Eşin mal rejiminden doğan alacağı terekeden önce ayrılır; burada net terekeyi yazın.', ...(v.olmus ? ['Ölmüş çocuğun payı kendi altsoyu arasında eşit bölünür.'] : []), 'Mirasın reddi, mirastan yoksunluk ve yarım kan kardeşlik hesaba katılmadı.'] };
      },
      anlatim: '<h2>Eşin payı</h2><p>Eş, altsoyla birlikte mirasçı olursa mirasın dörtte birini, ana ve baba zümresiyle yarısını, büyük ana ve büyük baba zümresiyle dörtte üçünü alır. Hiçbiri yoksa mirasın tamamı eşindir.</p><h2>Saklı pay</h2><p>Altsoyun saklı payı yasal payının yarısı, ana ve babanın dörtte biridir. Eşin saklı payı altsoy veya ana baba zümresiyle birlikteyse yasal payının tamamı, diğer hâllerde dörtte üçüdür. Kardeşlerin saklı payı yoktur.</p>',
      sss: [['Çocuk varsa ana ve baba mirasçı olur mu?', 'Hayır. Altsoy varken ana ve baba zümresi mirasçı olmaz.'], ['Boşanan eş mirasçı olur mu?', 'Hayır. Boşanma kesinleşince eşler birbirine yasal mirasçı olamaz (TMK m. 181).']],
      ilgili: ['veraset-intikal-vergisi', 'zamanasimi-hesaplama', 'tapu-harci'], dayanak: '4721 sayılı TMK m. 495-501, 505, 506.',
    },
    {
      slug: 'veraset-intikal-vergisi', sekme: 'Veraset vergisi', baslik: 'Veraset ve intikal vergisi hesaplama', soru: 'Miras ve bağışta istisna, vergi, taksit',
      anahtar: 'veraset intikal vergisi miras vergisi bağış hibe istisna beyanname', meta: 'Mirasta ve bağışta istisnayı düşerek veraset ve intikal vergisini ve altı taksitini hesaplayın.',
      giris: 'Bir mirasçının veya bağış alanın ödeyeceği vergiyi ve taksitlerini hesaplar.',
      alanlar: [
        { id: 'tur', ad: 'İntikal', tip: 'radyo', varsayilan: 'miras', secenekler: [['miras', 'Miras'], ['bagis', 'Bağış']] },
        { id: 'kisi', ad: 'Mirasçı', tip: 'secim', varsayilan: 'fur', secenekler: [['fur', 'Çocuk, torun veya çocukla birlikte eş'], ['es', 'Eş, altsoy yok'], ['diger', 'Diğer mirasçı']], goster: (v) => v.tur === 'miras' },
        { id: 'tutar', ad: 'Bu kişiye geçen değer', tip: 'para', zorunlu: true, ornek: '5.000.000', ipucu: 'Borç ve cenaze gideri düşüldükten sonraki pay.' },
        { id: 'yakin', ad: 'Bağış ana, baba, eş veya çocuktan', tip: 'onay', goster: (v) => v.tur === 'bagis' },
      ],
      bos: 'Kişiye geçen değeri yazın.',
      hesapla(v) {
        const V = O.veraset, miras_ = v.tur === 'miras', ist = miras_ ? { fur: V.istisna.altsoy, es: V.istisna.esTek, diger: 0 }[v.kisi] : V.istisna.bagis, matrah = Math.max(0, v.tutar - ist);
        const d = dilimle(matrah, V.dilim.map(([g, a, b]) => [g, miras_ ? a : v.yakin ? b / 2 : b])), eski = bugun() > V.bitis;
        return { sonuc: ['Ödenecek vergi', d.toplam], damga: eski ? 'Eski tarife' : undefined, bolumler: [{ satirlar: [satir('Geçen değer', v.tutar), satir('İstisna', Math.min(ist, v.tutar), 'eksi'), satir('Vergi matrahı', matrah, 'ara'), ...d.satirlar.map(([p, o, t], i) => satir(`${i ? 'Sonraki' : 'İlk'} ${tl(p)}`, t, 'arti', yuzde(o * 100))), satir('Altı taksitin her biri', kurus(d.toplam / 6), 'arti', 'üç yıl, mayıs ve kasım')] }],
          notlar: [...(eski ? [`Tarife ${tarih(V.bitis)} gününe kadarki intikaller içindir.`] : []), `${yilOf(V.bitis)} yılındaki intikallerin tarifesi uygulandı.`, ...(miras_ ? ['Ölüm Türkiye\'de gerçekleştiyse ve mirasçı Türkiye\'deyse beyanname dört ay içinde verilir.'] : ['Bağışta beyanname, malın edinildiği günden itibaren bir ay içinde verilir.'])] };
      },
      anlatim: () => `<h2>${O.veraset.bitis.slice(0, 4)} tarifesi, miras</h2>${dilimTablosu('Matrah', O.veraset.dilim)}<h2>${O.veraset.bitis.slice(0, 4)} tarifesi, bağış</h2>${dilimTablosu('Matrah', O.veraset.dilim.map(([g, , b]) => [g, b]))}<p>Ana, baba, eş ve çocuklardan yapılan bağışlarda oranların yarısı uygulanır.</p>`,
      sss: () => [['Çocuklar için istisna ne kadar?', `${O.veraset.bitis.slice(0, 4)} yılında eş ve çocukların her biri için ${tl(O.veraset.istisna.altsoy)}. Altsoy yoksa eş için ${tl(O.veraset.istisna.esTek)}.`]],
      ilgili: ['miras-payi', 'tapu-harci', 'kira-geliri-vergisi'], dayanak: '7338 sayılı Veraset ve İntikal Vergisi Kanunu m. 4, 9, 16, 19; Seri No: 57 Genel Tebliğ.',
    },
    {
      slug: 'nafaka-artisi', sekme: 'Nafaka artışı', baslik: 'Nafaka artışı hesaplama', soru: 'ÜFE veya TÜFE ile yeni nafaka',
      anahtar: 'nafaka artış oranı üfe tüfe iştirak yoksulluk nafakası', meta: 'Nafakanın yıllık artışını ÜFE veya TÜFE on iki aylık ortalamasına göre hesaplayın.',
      giris: 'Kararda yazan endekse göre yeni nafakayı bulur.',
      alanlar: [
        { id: 'tutar', ad: 'Şu anki aylık nafaka', tip: 'para', zorunlu: true, ornek: '10.000' },
        { id: 'ay', ad: 'Artışın yapılacağı ay', tip: 'secim', varsayilan: () => (O.ufe[bugun().slice(0, 7)] ? bugun().slice(0, 7) : Object.keys(O.ufe).sort().pop()), secenekler: () => Object.keys(O.ufe).sort().reverse().map((k) => [k, ayAdi(k)]) },
        { id: 'endeks', ad: 'Kararda yazan ölçü', tip: 'secim', varsayilan: 'ufe', secenekler: [['ufe', 'ÜFE'], ['tufe', 'TÜFE'], ['oran', 'Sabit oran']] },
        { id: 'oran', ad: 'Artış oranı', tip: 'oran', zorunlu: true, goster: (v) => v.endeks === 'oran' },
      ],
      bos: 'Şu anki nafakayı yazın.',
      hesapla(v) {
        const o = v.endeks === 'oran' ? v.oran : v.endeks === 'ufe' ? O.ufe[v.ay] : O.kira[v.ay], art = kurus((v.tutar * o) / 100), yeni = kurus(v.tutar + art);
        return { sonuc: ['Yeni aylık nafaka', yeni], bolumler: [{ satirlar: [satir('Şu anki nafaka', v.tutar), satir('Artış', art, 'arti', yuzde(o)), satir('Yıllık toplam', kurus(yeni * 12))] }], notlar: v.endeks === 'oran' ? [] : ['On iki aylık ortalamalara göre değişim oranı kullanıldı. Kararda yıllık değişim yazıyorsa o oranı "Sabit oran" ile girin.', 'Ay, artışın yapıldığı aydır; oran bir önceki ayın verisidir.'] };
      },
      anlatim: () => `<h2>Aylara göre oranlar</h2><table><thead><tr><th scope="col">Ay</th><th scope="col">ÜFE</th><th scope="col">TÜFE</th></tr></thead><tbody>${Object.keys(O.ufe).sort().reverse().map((k) => `<tr><td>${ayAdi(k)}</td><td>${yuzde(O.ufe[k])}</td><td>${yuzde(O.kira[k])}</td></tr>`).join('')}</tbody></table>`,
      sss: [['Kararda artış yazmıyorsa nafaka kendiliğinden artar mı?', 'Hayır. Artış için nafaka artırım davası açılması gerekir (TMK m. 176, 331).']],
      ilgili: ['kira-artisi', 'miras-payi', 'faiz-hesaplama'], dayanak: 'TMK m. 176, 182, 330, 331. Oranlar: TÜİK, on iki aylık ortalamalara göre değişim.',
    },
    {
      slug: 'tahliye-suresi', yilsiz: true, sekme: 'Tahliye süreleri', baslik: 'Kiracı tahliyesinde süre hesaplama', soru: 'Taahhüt, ihtiyaç, ihtar ve on yıl',
      anahtar: 'tahliye taahhüdü ihtiyaç iki haklı ihtar on yıl kiracı çıkarma dava süresi yeni malik', meta: 'Tahliye taahhüdü, ihtiyaç, iki haklı ihtar, yeni malik ve on yıllık uzamada bildirim ve dava sürelerini hesaplayın.',
      giris: 'Tahliye nedenine göre bildirim ve dava günlerini gösterir.',
      alanlar: [
        { id: 'neden', ad: 'Tahliye nedeni', tip: 'secim', varsayilan: 'taahhut', secenekler: Object.entries(TAHLIYE).map(([k, t]) => [k, t[0]]) },
        { id: 'gun', ad: 'Esas alınacak gün', tip: 'tarih', genis: true, zorunlu: true, ipucu: 'Her nedende hangi günün yazılacağı aşağıdaki tabloda.' },
      ],
      bos: 'Nedeni seçip günü yazın.',
      hesapla(v) {
        const [ad, gunAd, madde, f] = TAHLIYE[v.neden], l = f(v.gun).map(([a, t]) => [a, /son gün/.test(a) && v.neden !== 'onyil' ? isGunune(t) : t]), [sAd, sG] = l[0];
        const notlar = [sG < bugun() ? 'Bu gün geçmiş görünüyor.' : `Bugünden itibaren ${sayiYaz(H.tarihFarki(bugun(), sG).gun)} gün var.`, 'Kira uyuşmazlığında davadan önce arabulucuya başvurmak gerekir; ilamsız icra yoluyla tahliye bunun dışındadır.'];
        if (['ihtiyac', 'ihtar', 'taahhut'].includes(v.neden)) notlar.push('Kiraya veren dava açacağını bu süre içinde yazılı bildirirse dava süresi bir kira yılı uzar (TBK m. 353).');
        if (v.neden === 'odeme') notlar.push('Otuz günlük süre konut ve çatılı işyeri kiralarındadır. Diğer kiralarda en az on gün verilir.');
        if (v.neden === 'onyil') notlar.push('Bildirim, on yıllık uzama süresini izleyen uzama yılının bitiminden en az üç ay önce yapılır ve yazılı olmalıdır. Bu gün kaçarsa bir sonraki uzama yılı için aynı süre işler.');
        return { sonuc: [sAd, tarih(sG)], ustbilgi: `${ad}, ${madde}`, bolumler: [{ satirlar: [satir(gunAd, tarih(v.gun)), ...l.map(([a, t]) => satir(a, tarih(t)))] }], notlar };
      },
      anlatim: `<h2>Hangi nedende hangi süre?</h2><table><thead><tr><th scope="col">Neden</th><th scope="col">Yazılacak gün</th><th scope="col">Dayanak</th></tr></thead><tbody>${Object.values(TAHLIYE).map((t) => `<tr><td>${t[0]}</td><td>${t[1]}</td><td>${t[2]}</td></tr>`).join('')}</tbody></table>`,
      sss: [['Tahliye taahhüdü ne zaman verilmiş olmalı?', 'Taahhüt yazılı olmalı ve kiralananın tesliminden sonra verilmelidir (TBK m. 352/1). Sözleşmeyle aynı gün alınan taahhüt geçersiz sayılabilir.']],
      ilgili: ['kira-artisi', 'sure-hesaplama', 'isyeri-kira-stopaji'], dayanak: '6098 sayılı TBK m. 315, 347, 350-353; 6325 sayılı Kanun m. 18/B.',
    },
    {
      slug: 'tapu-harci', sekme: 'Tapu harcı', baslik: 'Tapu harcı hesaplama', soru: 'Alıcı ve satıcının ödeyeceği harç', anahtar: 'tapu harcı alım satım alıcı satıcı yüzde 2 emlak değeri',
      meta: 'Satış bedeli ve emlak vergisi değerine göre alıcı ile satıcının ödeyeceği tapu harcını hesaplayın.', giris: 'Taşınmaz satışında alıcı ve satıcının ödeyeceği harcı gösterir.',
      alanlar: [{ id: 'bedel', ad: 'Satış bedeli', tip: 'para', zorunlu: true, ornek: '4.000.000' }, { id: 'emlak', ad: 'Emlak vergisi değeri', tip: 'para', ipucu: 'Satış bedelinden yüksekse harç bu değerden alınır.' }],
      bos: 'Satış bedelini yazın.',
      hesapla(v) {
        const m = Math.max(v.bedel, v.emlak || 0), h = kurus(m * O.tapuHarci);
        return { sonuc: ['Toplam tapu harcı', h * 2], bolumler: [{ satirlar: [satir('Harca esas değer', m), satir('Alıcının harcı', h, 'arti', 'binde 20'), satir('Satıcının harcı', h, 'arti', 'binde 20'), satir('Toplam', h * 2, 'ara')] }], notlar: ['Döner sermaye ücreti ayrıca ödenir; tutarı tapu müdürlüğüne göre değişir.', 'Bedelin eksik gösterildiği anlaşılırsa fark üzerinden harç ve ceza istenir.'] };
      },
      anlatim: '<h2>Harcı kim öder?</h2><p>Kanuna göre alıcı ve satıcı ayrı ayrı binde 20 öder. Taraflar harcın tamamını birinin ödemesini kararlaştırabilir.</p>', sss: [['Tapu harcı hangi değerden alınır?', 'Beyan edilen satış bedelinden alınır. Bu bedel emlak vergisi değerinden düşük olamaz.']],
      ilgili: ['miras-payi', 'kira-geliri-vergisi', 'veraset-intikal-vergisi'], dayanak: '492 sayılı Harçlar Kanunu m. 63 ve (4) sayılı tarife.',
    },
    {
      slug: 'kira-geliri-vergisi', sekme: 'Kira geliri vergisi', baslik: 'Kira geliri vergisi hesaplama', soru: 'İstisna, gider ve ödenecek vergi', anahtar: 'kira gelir vergisi gmsi konut istisnası götürü gider beyanname mart',
      meta: 'Konut ve işyeri kira gelirinde istisna, götürü veya gerçek gider ve ödenecek gelir vergisini hesaplayın.', giris: 'Yıllık kira geliri için beyannamede çıkacak vergiyi hesaplar.',
      alanlar: [
        { id: 'tur', ad: 'Taşınmaz', tip: 'radyo', varsayilan: 'konut', secenekler: [['konut', 'Konut'], ['isyeri', 'İşyeri']] }, { id: 'kira', ad: 'Yıllık brüt kira geliri', tip: 'para', zorunlu: true, ornek: '360.000' },
        { id: 'istisnasiz', ad: 'Konut istisnasından yararlanamıyor', tip: 'onay', goster: (v) => v.tur === 'konut', ipucu: 'Ticari, zirai veya mesleki kazancını beyan edenler ile toplam geliri sınırı aşanlar yararlanamaz.' },
        { id: 'gider', ad: 'Gider yöntemi', tip: 'radyo', varsayilan: 'goturu', secenekler: [['goturu', 'Götürü, %15'], ['gercek', 'Gerçek gider']] }, { id: 'tutar', ad: 'Belgeli gider toplamı', tip: 'para', goster: (v) => v.gider === 'gercek' },
      ],
      bos: 'Yıllık kira gelirini yazın.',
      hesapla(v) {
        const K = O.kiraGeliri, konut = v.tur === 'konut';
        if (!konut && v.kira <= K.isyeriBeyan) return { sonuc: ['Beyanname', 'Gerekmez'], ustbilgi: `Stopajlı işyeri kirası ${tl(K.isyeriBeyan)} sınırını aşmıyor`, bolumler: [{ satirlar: [satir('Yıllık brüt kira', v.kira), satir('Kiracının kestiği stopaj', kurus(v.kira * .2))] }], notlar: ['Kiracı stopaj yapmıyorsa bu sınır uygulanmaz.'] };
        const ist = konut && !v.istisnasiz ? Math.min(K.istisna, v.kira) : 0, kalan = v.kira - ist;
        const gider = v.gider === 'goturu' ? kurus(kalan * .15) : Math.min(kalan, kurus(((v.tutar || 0) * kalan) / v.kira)), matrah = kurus(kalan - gider);
        const vergi = dilimle(matrah, K.dilim).toplam, stopaj = konut ? 0 : kurus(v.kira * .2), son = kurus(vergi - stopaj);
        return { sonuc: [son < 0 ? 'İade alınacak vergi' : 'Ödenecek vergi', Math.abs(son)], bolumler: [{ satirlar: [satir('Yıllık kira', v.kira), ...(ist ? [satir('Konut istisnası', ist, 'eksi')] : []), satir(v.gider === 'goturu' ? 'Götürü gider' : 'Gerçek gider', gider, 'eksi', ist && v.gider === 'gercek' ? 'istisnaya düşen kısım çıkarıldı' : ''), satir('Vergi matrahı', matrah, 'ara'), satir('Gelir vergisi', vergi), ...(stopaj ? [satir('Kesilen stopaj', stopaj, 'eksi')] : [])] }],
          notlar: [`${K.yil} yılında elde edilen kira için hesaplandı. Beyanname izleyen yılın mart ayında verilir, vergi mart ve temmuzda iki taksitte ödenir.`, 'Başka geliriniz yok sayıldı; varsa vergi dilimi değişir.', ...(v.gider === 'goturu' ? ['Götürü gideri seçen iki yıl gerçek gidere dönemez.'] : [])] };
      },
      anlatim: () => `<h2>${O.kiraGeliri.yil} vergi dilimleri</h2>${dilimTablosu('Matrah', O.kiraGeliri.dilim)}<p>Bir yılda konuttan elde edilen kiranın ${tl(O.kiraGeliri.istisna)} tutarındaki kısmı vergiden istisnadır. Başka gelirleriyle birlikte toplamı ${tl(O.kiraGeliri.istisnaSiniri)} tutarını aşanlar istisnadan yararlanamaz.</p>`,
      sss: () => [['Kira geliri ne zaman beyan edilir?', `${O.kiraGeliri.yil} yılının kira geliri ${O.kiraGeliri.yil + 1} yılının mart ayında beyan edilir.`]], ilgili: ['isyeri-kira-stopaji', 'kira-artisi', 'tapu-harci'], dayanak: '193 sayılı Gelir Vergisi Kanunu m. 21, 74, 86, 103; 332 Seri No.lu Genel Tebliğ.',
    },
    {
      slug: 'isyeri-kira-stopaji', sekme: 'İşyeri kira stopajı', baslik: 'İşyeri kira stopajı hesaplama', soru: 'Brütten nete, netten brüte işyeri kirası', anahtar: 'kira stopajı işyeri brüt net muhtasar yüzde 20',
      meta: 'İşyeri kirasında brüt ve net tutarı, yüzde 20 stopajı ve varsa KDV tutarını hesaplayın.', giris: 'İşyeri kirasında kiracının keseceği stopajı ve kiraya verene geçecek tutarı bulur.',
      alanlar: [{ id: 'esas', ad: 'Yazdığınız tutar', tip: 'radyo', varsayilan: 'net', secenekler: [['net', 'Net kira'], ['brut', 'Brüt kira']] }, { id: 'tutar', ad: 'Aylık kira', tip: 'para', zorunlu: true, ornek: '40.000' }, { id: 'kdv', ad: 'Kiraya veren KDV mükellefi', tip: 'onay' }],
      bos: 'Aylık kirayı yazın.',
      hesapla(v) {
        const brut = kurus(v.esas === 'net' ? v.tutar / .8 : v.tutar), s = v.kdv ? 0 : kurus(brut * .2), k = v.kdv ? kurus(brut * .2) : 0;
        if (v.kdv && v.esas === 'net') return { hata: 'Kiraya veren KDV mükellefiyse kira faturayla ödenir ve stopaj kesilmez. Tutarı brüt olarak yazın.' };
        return { sonuc: ['Kiraya verene ödenecek', kurus(brut - s + k)], bolumler: [{ satirlar: [satir('Brüt kira', brut), ...(s ? [satir('Stopaj', s, 'eksi', '%20')] : []), ...(k ? [satir('KDV', k, 'arti', '%20')] : []), satir('Yıllık stopaj', kurus(s * 12))] }], notlar: v.kdv ? ['Taşınmaz ticari işletmeye kayıtlıysa fatura düzenlenir ve stopaj yapılmaz.'] : ['Kiracı stopajı muhtasar beyannameyle vergi dairesine öder.', 'Sözleşmede kiranın net mi brüt mü olduğunu açıkça yazın.'] };
      },
      anlatim: '<h2>Net kira nasıl brüte çevrilir?</h2><p>Net tutar 0,80 sayısına bölünür. 40.000 TL net kiranın brütü 50.000 TL, stopajı 10.000 TL olur.</p>', sss: [['Konut kirasında stopaj var mı?', 'Konut olarak kullanılan ve kiracısı gerçek kişi olan yerlerde stopaj yapılmaz.']],
      ilgili: ['kira-geliri-vergisi', 'kira-artisi', 'kdv-hesaplama'], dayanak: '193 sayılı Gelir Vergisi Kanunu m. 94/1-5; 3065 sayılı KDV Kanunu m. 1, 17/4-d.',
    },
    {
      slug: 'yillik-izin', yilsiz: true, sekme: 'Yıllık izin', baslik: 'Yıllık izin hesaplama', soru: 'Hak edilen gün ve kullanılmayan izin ücreti', anahtar: 'yıllık izin kaç gün izin ücreti 14 20 26 kıdem', meta: 'İşe giriş tarihine göre hak edilen yıllık izni ve kullanılmayan izin ücretini hesaplayın.',
      giris: 'Çalışma süresine ve yaşa göre bugüne kadar hak edilen toplam izni bulur.',
      alanlar: [{ id: 'giris', ad: 'İşe giriş tarihi', tip: 'tarih', genis: true, zorunlu: true, yarim: true }, { id: 'bit', ad: 'Hesap günü veya çıkış', tip: 'tarih', genis: true, zorunlu: true, yarim: true, varsayilan: bugun }, { id: 'dogum', ad: 'Doğum tarihi', tip: 'tarih', genis: true, ipucu: '18 yaş ve altında, 50 yaş ve üstünde izin en az 20 gündür.' }, { id: 'yeralti', ad: 'Yer altı işinde çalışıyor', tip: 'onay' }, { id: 'kullanilan', ad: 'Kullanılan izin', tip: 'sayi', birim: 'gün' }, { id: 'brut', ad: 'Son brüt ücret', tip: 'para' }],
      bos: 'İşe giriş tarihini yazın.',
      hesapla(v) {
        if (v.bit < v.giris) return { hata: 'Hesap günü, giriş tarihinden önce olamaz.' };
        if (!tamMi(v.kullanilan)) return { hata: 'Kullanılan izni tam gün olarak yazın.' };
        const gruplar = []; let toplam = 0, y = 0;
        for (let n = 1; H.tarihEkle(v.giris, n, 'yıl') <= H.tarihEkle(v.bit, 1, 'gün'); n++) {
          const t = H.tarihEkle(v.giris, n, 'yıl'), yas = v.dogum ? H.tarihFarki(v.dogum, t).yil : null;
          let g = n <= 5 ? 14 : n < 15 ? 20 : 26;
          if (yas !== null && (yas <= 18 || yas >= 50)) g = Math.max(20, g);
          if (v.yeralti) g += 4;
          toplam += g; y = n;
          const s = gruplar[gruplar.length - 1]; if (s && s.g === g) s.son = n; else gruplar.push({ ilk: n, son: n, g });
        }
        if (!y) return { hata: 'Yıllık izin hakkı bir yıl dolunca doğar. Yazdığınız aralık bir yıldan kısa.' };
        const kalan = toplam - (v.kullanilan || 0);
        return { sonuc: ['Kalan izin', `${sayiYaz(kalan)} gün`], ustbilgi: `${y} tam yıl çalışma`, bolumler: [{ satirlar: [...gruplar.map((s) => satir(s.ilk === s.son ? `${s.ilk}. yıl` : `${s.ilk}. yıldan ${s.son}. yıla`, `${(s.son - s.ilk + 1) * s.g} gün`, 'arti', `yılda ${s.g} gün`)), satir('Hak edilen toplam', `${toplam} gün`), satir('Kullanılan', `${v.kullanilan || 0} gün`), ...(v.brut && kalan > 0 ? [satir('Kalan iznin brüt ücreti', kurus((v.brut / 30) * kalan), 'ara')] : [])] }], notlar: ['Süreler kanundaki en az günlerdir; sözleşmeyle artırılabilir.', 'Hafta tatili ve genel tatil günleri izin süresinden sayılmaz.', 'Kullanılmayan iznin ücreti ancak sözleşme sona erince istenebilir.'] };
      },
      anlatim: '<h2>Kaç gün izin var?</h2><table><thead><tr><th scope="col">Çalışma süresi</th><th scope="col">Yıllık izin</th></tr></thead><tbody><tr><td>1 yıldan 5 yıla kadar, 5 dahil</td><td>14 gün</td></tr><tr><td>5 yıldan fazla, 15 yıldan az</td><td>20 gün</td></tr><tr><td>15 yıl ve üzeri</td><td>26 gün</td></tr></tbody></table>', sss: [['İzin hakkı devreder mi?', 'Evet. Kullanılmayan izin sonraki yıla geçer, kaybolmaz.']],
      ilgili: ['kidem-ihbar-tazminati', 'ise-iade-tazminati', 'brut-net-maas'], dayanak: '4857 sayılı İş Kanunu m. 53-61.',
    },
    {
      slug: 'ise-iade-tazminati', sekme: 'İşe iade', baslik: 'İşe iade tazminatı hesaplama', soru: 'Boşta geçen süre ve işe başlatmama', anahtar: 'işe iade boşta geçen süre işe başlatmama tazminatı 4 ay 8 ay', meta: 'İşe iade davasında boşta geçen süre ücretini ve işe başlatmama tazminatını kesintileriyle hesaplayın.',
      giris: 'Boşta geçen süre ücretini ve işe başlatmama tazminatını net olarak gösterir.',
      alanlar: [{ id: 'brut', ad: 'Dava tarihindeki brüt ücret', tip: 'para', zorunlu: true, ornek: '60.000' }, { id: 'yan', ad: 'Aylık yan haklar, brüt', tip: 'para', ipucu: 'Yalnızca boşta geçen süre ücretine eklenir.' }, { id: 'bosta', ad: 'Boşta geçen süre', tip: 'sayi', birim: 'ay', yarim: true, varsayilan: 4 }, { id: 'taz', ad: 'Başlatmama tazminatı', tip: 'sayi', birim: 'ay', yarim: true, varsayilan: 4 }, { id: 'vergi', ad: 'Gelir vergisi dilimi', tip: 'secim', varsayilan: '15', secenekler: [['15', '%15'], ['20', '%20'], ['27', '%27'], ['35', '%35'], ['40', '%40']] }],
      bos: 'Dava tarihindeki ücreti yazın.',
      hesapla(v) {
        if (v.bosta > 4) return { hata: 'Boşta geçen süre için en çok dört aylık ücret istenebilir.' };
        if (v.taz && (v.taz < 4 || v.taz > 8)) return { hata: 'İşe başlatmama tazminatı en az 4, en çok 8 aylık ücrettir.' };
        const B = O.bordro, bb = kurus((v.brut + (v.yan || 0)) * (v.bosta || 0)), prim = kurus(bb * (B.sgkIsci + B.issizlikIsci)), gv = kurus((bb - prim) * (Number(v.vergi) / 100)), dv = kurus(bb * B.damga), bn = kurus(bb - prim - gv - dv);
        const tb = kurus(v.brut * (v.taz || 0)), td = kurus(tb * B.damga), tn = kurus(tb - td);
        return { sonuc: ['Net toplam', kurus(bn + tn)], ustbilgi: `Brüt toplam ${tl(kurus(bb + tb))}`, bolumler: [
          { baslik: 'Boşta geçen süre', satirlar: [satir('Brüt ücret ve haklar', bb, 'arti', `${v.bosta || 0} ay`), satir('SGK ve işsizlik primi', prim, 'eksi'), satir('Gelir vergisi', gv, 'eksi', `%${v.vergi}`), satir('Damga vergisi', dv, 'eksi'), satir('Net', bn, 'ara')] },
          { baslik: 'İşe başlatmama tazminatı', satirlar: [satir('Brüt tazminat', tb, 'arti', `${v.taz || 0} ay, çıplak ücret`), satir('Damga vergisi', td, 'eksi'), satir('Net', tn, 'ara')] }],
          notlar: ['Tazminat yalnızca işveren işçiyi bir ay içinde işe başlatmazsa ödenir. Boşta geçen süre ücreti her iki durumda da ödenir.', 'SGK tavanı ve asgari ücret vergi istisnası hesaba katılmadı.', 'İşe başlatılmazsa kıdem ve ihbar tazminatı farkı ayrıca doğabilir.'] };
      },
      anlatim: '<h2>Süreler</h2><p>İşçi, fesih bildiriminin tebliğinden itibaren bir ay içinde arabulucuya başvurur. Anlaşma olmazsa son tutanaktan itibaren iki hafta içinde dava açılır. Karar kesinleşip tebliğ edilince işçi on iş günü içinde işverene başvurmalı, işveren de bir ay içinde işe başlatmalıdır.</p>', sss: [['Kimler işe iade davası açabilir?', 'En az otuz işçi çalışan işyerinde, en az altı ay kıdemi olan ve belirsiz süreli sözleşmeyle çalışan işçi açabilir. Yer altı işlerinde kıdem aranmaz.']],
      ilgili: ['kidem-ihbar-tazminati', 'issizlik-maasi', 'arabuluculuk-ucreti'], dayanak: '4857 sayılı İş Kanunu m. 18-21; Gelir Vergisi Kanunu m. 25/1-7.',
    },
    {
      slug: 'issizlik-maasi', sekme: 'İşsizlik maaşı', baslik: 'İşsizlik maaşı hesaplama', soru: 'Aylık tutar ve kaç ay ödeneceği', anahtar: 'işsizlik ödeneği işkur maaş kaç ay 600 gün', meta: 'Son dört ayın brüt kazancına ve prim gününe göre işsizlik ödeneğini ve kaç ay ödeneceğini hesaplayın.',
      giris: 'Son dört ayın kazancına göre aylık işsizlik ödeneğini ve süresini bulur.',
      alanlar: [{ id: 'yil', ad: 'Ödeneğin alınacağı yıl', tip: 'secim', varsayilan: () => (O.bordro.yillar[yilOf(bugun())] ? bugun().slice(0, 4) : Object.keys(O.bordro.yillar).pop()), secenekler: () => Object.keys(O.bordro.yillar).reverse().map((y) => [y, y]) }, { id: 'brut', ad: 'Son dört ayın brüt aylık ortalaması', tip: 'para', zorunlu: true, ornek: '45.000' }, { id: 'gun', ad: 'Son üç yıldaki prim günü', tip: 'sayi', birim: 'gün', zorunlu: true, varsayilan: 900 }],
      bos: 'Brüt kazanç ortalamasını yazın.',
      hesapla(v) {
        if (v.gun < 600) return { hata: 'Ödenek için son üç yılda en az 600 gün işsizlik sigortası primi gerekir.' };
        const ust = kurus(O.bordro.yillar[v.yil].asgariBrut * .8), ham = kurus(v.brut * .4), b = Math.min(ham, ust), d = kurus(b * O.bordro.damga), ay = v.gun >= 1080 ? 10 : v.gun >= 900 ? 8 : 6, net = kurus(b - d);
        return { sonuc: ['Aylık ödenek', net], ustbilgi: `${ay} ay ödenir`, bolumler: [{ satirlar: [satir('Kazancın yüzde kırkı', ham), ...(ham > ust ? [satir('Üst sınır uygulandı', ust, 'arti', 'brüt asgari ücretin yüzde sekseni')] : []), satir('Damga vergisi', d, 'eksi'), satir('Süre boyunca toplam', kurus(net * ay), 'ara')] }], notlar: ['Fesihten önceki 120 gün hizmet sözleşmesiyle çalışmış olmak gerekir.', 'Fesihten sonraki otuz gün içinde İŞKUR\'a başvurulmazsa geciken süre ödenekten düşülür.', 'İstifa edene ve haklı nedenle işten çıkarılana ödenek bağlanmaz.'] };
      },
      anlatim: '<h2>Kaç ay ödenir?</h2><table><thead><tr><th scope="col">Son üç yıldaki prim günü</th><th scope="col">Süre</th></tr></thead><tbody><tr><td>600 gün</td><td>6 ay</td></tr><tr><td>900 gün</td><td>8 ay</td></tr><tr><td>1080 gün</td><td>10 ay</td></tr></tbody></table>', sss: () => [['En yüksek işsizlik maaşı ne kadar?', Object.entries(O.bordro.yillar).slice(-2).map(([y, b]) => { const u = kurus(b.asgariBrut * .8); return `${y} yılında ${tl(kurus(u - kurus(u * O.bordro.damga)))}`; }).join(', ') + '.']],
      ilgili: ['kidem-ihbar-tazminati', 'ise-iade-tazminati', 'brut-net-maas'], dayanak: '4447 sayılı İşsizlik Sigortası Kanunu m. 50, 51.',
    },
    {
      slug: 'kdv-hesaplama', yilsiz: true, sekme: 'KDV ve tevkifat', baslik: 'KDV ve tevkifat hesaplama', soru: 'KDV dahil, hariç ve tevkifatlı tutar', anahtar: 'kdv dahil hariç tevkifat 9/10 5/10 fatura', meta: 'KDV dahil veya hariç tutardan KDV tutarını, tevkifatı ve ödenecek toplamı hesaplayın.', giris: 'KDV dahil veya hariç tutarı çevirir, tevkifatı ayırır.',
      alanlar: [{ id: 'yon', ad: 'Yazdığınız tutar', tip: 'radyo', varsayilan: 'haric', secenekler: [['haric', 'KDV hariç'], ['dahil', 'KDV dahil']] }, { id: 'tutar', ad: 'Tutar', tip: 'para', zorunlu: true, ornek: '10.000' }, { id: 'oran', ad: 'KDV oranı', tip: 'secim', yarim: true, varsayilan: '20', secenekler: [['20', '%20'], ['10', '%10'], ['1', '%1']] }, { id: 'tev', ad: 'Tevkifat', tip: 'secim', yarim: true, varsayilan: '0', secenekler: [['0', 'Yok'], ...[2, 3, 4, 5, 7, 9, 10].map((n) => [String(n), `${n}/10`])] }],
      bos: 'Tutarı yazın.',
      hesapla(v) {
        const o = Number(v.oran) / 100, m = kurus(v.yon === 'haric' ? v.tutar : v.tutar / (1 + o)), k = v.yon === 'haric' ? kurus(m * o) : kurus(v.tutar - m), t = kurus((k * Number(v.tev)) / 10);
        return { sonuc: t ? ['Satıcıya ödenecek', kurus(m + k - t)] : v.yon === 'haric' ? ['KDV dahil toplam', kurus(m + k)] : ['KDV hariç tutar', m], bolumler: [{ satirlar: [satir('KDV hariç tutar', m), satir('KDV', k, 'arti', `%${v.oran}`), satir('KDV dahil toplam', kurus(m + k), 'ara'), ...(t ? [satir('Alıcının vergi dairesine ödeyeceği', t, 'arti', `${v.tev}/10 tevkifat`), satir('Satıcının beyan edeceği KDV', kurus(k - t))] : [])] }], notlar: t ? ['Tevkifat oranı işin türüne ve alıcıya göre değişir; oranı KDV Genel Uygulama Tebliğinden kontrol edin.'] : [] };
      },
      anlatim: '<h2>KDV dahil tutardan KDV nasıl ayrılır?</h2><p>Yüzde 20 oranında dahil tutar 1,20 sayısına bölünür. 12.000 TL dahil tutarın 10.000 TL tutarı matrah, 2.000 TL tutarı KDV olur.</p>', sss: [['Avukatlık hizmetinde KDV oranı kaç?', 'Genel oran olan yüzde 20 uygulanır.']], ilgili: ['serbest-meslek-makbuzu', 'isyeri-kira-stopaji', 'tutari-yaziya-cevirme'], dayanak: '3065 sayılı KDV Kanunu m. 9, 28; KDV Genel Uygulama Tebliği.',
    },
  );
})();
