/* Usul süreleri, adli tatil kuralları ve resmî tatiller.
   Kaynak: mevzuat.gov.tr'deki kanun metinleri (HMK, CMK, İİK, İYUK, İş K., 7201, 2429), Aralık 2026'da okundu.
   Dinî bayramlar: Diyanet İşleri Başkanlığı takvimi. */
(function () {
  const is = (id, ad, miktar, birim, madde, kural = null, not) => ({ id, ad, miktar, birim, madde, kural, not });
  const gruplar = [
    { ad: 'Hukuk davaları', isler: [
      is('hmk-istinaf', 'İstinaf', 2, 'hafta', 'HMK m. 345', 'hukuk'),
      is('hmk-temyiz', 'Temyiz', 2, 'hafta', 'HMK m. 361', 'hukuk'),
      is('hmk-istinaf-cevap', 'İstinaf veya temyize cevap', 2, 'hafta', 'HMK m. 347, 366', 'hukuk'),
      is('hmk-cevap', 'Cevap dilekçesi', 2, 'hafta', 'HMK m. 127, 317', 'hukuk', 'Mahkeme istek üzerine ek süre verebilir: yazılı yargılamada en çok bir ay, basit yargılamada en çok iki hafta.'),
      is('hmk-cevaba-cevap', 'Cevaba cevap ve ikinci cevap', 2, 'hafta', 'HMK m. 136', 'hukuk', 'Basit yargılamada cevaba cevap dilekçesi verilmez.'),
      is('hmk-bilirkisi', 'Bilirkişi raporuna itiraz', 2, 'hafta', 'HMK m. 281', 'hukuk'),
    ] },
    { ad: 'İcra ve iflas', isler: [
      is('iik-itiraz', 'İlamsız takipte ödeme emrine itiraz', 7, 'gün', 'İİK m. 62'),
      is('iik-kambiyo', 'Kambiyo takibinde itiraz ve şikâyet', 5, 'gün', 'İİK m. 168'),
      is('iik-sikayet', 'Şikâyet', 7, 'gün', 'İİK m. 16', null, 'Süre işlemin öğrenildiği günden başlar. Hakkın yerine getirilmemesi veya sürüncemede bırakılması hâlinde şikâyet süreye bağlı değildir.'),
      is('iik-istinaf', 'İcra mahkemesi kararına istinaf', 2, 'hafta', 'İİK m. 363'),
      is('iik-kaldirma', 'İtirazın kaldırılması', 6, 'ay', 'İİK m. 68, 68/a', null, 'Süre itirazın alacaklıya tebliğinden başlar.'),
      is('iik-iptal', 'İtirazın iptali davası', 1, 'yıl', 'İİK m. 67', null, 'Süre itirazın alacaklıya tebliğinden başlar.'),
    ] },
    { ad: 'İş hukuku', isler: [
      is('is-arabulucu', 'İşe iade için arabulucuya başvuru', 1, 'ay', 'İş K. m. 20', null, 'Süre fesih bildiriminin tebliğinden başlar.'),
      is('is-dava', 'İşe iade davası', 2, 'hafta', 'İş K. m. 20', null, 'Tebliğ tarihi yerine arabuluculuk son tutanağının düzenlendiği günü yazın.'),
    ] },
    { ad: 'Ceza yargılaması', isler: [
      is('cmk-istinaf', 'Ceza davasında istinaf', 2, 'hafta', 'CMK m. 273', 'ceza', 'Süre gerekçeli kararın tebliğinden başlar.'),
      is('cmk-temyiz', 'Ceza davasında temyiz', 2, 'hafta', 'CMK m. 291', 'ceza', 'Süre gerekçeli kararın tebliğinden başlar.'),
      is('cmk-itiraz', 'Karara itiraz', 2, 'hafta', 'CMK m. 268', 'ceza', 'Süre kararın öğrenildiği günden başlar. Kanunun ayrı süre koyduğu itirazlar farklıdır.'),
      is('cmk-kyok', 'Kovuşturmaya yer olmadığı kararına itiraz', 2, 'hafta', 'CMK m. 173', 'ceza'),
    ] },
    { ad: 'İdari yargı', isler: [
      is('iyuk-dava', 'İdare mahkemesinde dava', 60, 'gün', 'İYUK m. 7', 'idare', 'Özel kanununda ayrı süre varsa o uygulanır. İvedi yargılamada süre 30 gündür.'),
      is('iyuk-vergi', 'Vergi mahkemesinde dava', 30, 'gün', 'İYUK m. 7', 'idare'),
      is('iyuk-savunma', 'Savunma ve cevap', 30, 'gün', 'İYUK m. 16', 'idare'),
      is('iyuk-istinaf', 'İdari davada istinaf', 30, 'gün', 'İYUK m. 45', 'idare'),
      is('iyuk-temyiz', 'İdari davada temyiz', 30, 'gün', 'İYUK m. 46', 'idare'),
    ] },
  ];

  globalThis.SURELER = {
    gruplar,
    bul: (id) => gruplar.flatMap((g) => g.isler).find((i) => i.id === id),
    // 20 Temmuz ile 31 Ağustos arasında dolan süreye eklenen gün
    adliTatil: {
      hukuk: { ad: 'Adli tatil (HMK m. 104)', secenek: 'Hukuk davası, bir hafta uzar', ek: 7, metin: 'hukuk davalarında bir hafta',
        uyari: 'İşçinin açtığı davalar, nafaka, velayet, ihtiyati tedbir ve çekişmesiz yargı gibi adli tatilde de görülen işlerde uzama yoktur (HMK m. 103); böyleyse formdaki kutuyu işaretleyin. Bazı kararlarda uzayan sürenin sonu 8 Eylül kabul edilir, burada erken olan 7 Eylül esas alındı.' },
      ceza: { ad: 'Adli tatil (CMK m. 331)', secenek: 'Ceza işi, üç gün uzar', ek: 3, metin: 'ceza işlerinde üç gün',
        uyari: 'Tebliğ adli tatil içinde yapıldıysa sürenin 1 Eylül\'de başladığını kabul eden kararlar var. Burada daha erken olan gün esas alındı. Tutuklu işlerde uzamaya güvenmeyin.' },
      idare: { ad: 'Ara verme (İYUK m. 8)', secenek: 'İdari dava, yedi gün uzar', ek: 7, metin: 'idari yargıda yedi gün',
        uyari: 'Ara vermeden yararlanmayan tek mahkemeli yerlerde bu uzama uygulanmayabilir (İYUK m. 61).' },
    },
    tatiller: {
      sabit: { '01-01': 'Yılbaşı', '04-23': '23 Nisan', '05-01': '1 Mayıs', '05-19': '19 Mayıs', '07-15': '15 Temmuz', '08-30': '30 Ağustos', '10-29': '29 Ekim' },
      dini: [
        ['2026-03-20', '2026-03-22', 'Ramazan Bayramı'], ['2026-05-27', '2026-05-30', 'Kurban Bayramı'],
        ['2027-03-09', '2027-03-11', 'Ramazan Bayramı'], ['2027-05-16', '2027-05-19', 'Kurban Bayramı'],
        ['2028-02-26', '2028-02-28', 'Ramazan Bayramı'], ['2028-05-05', '2028-05-08', 'Kurban Bayramı'],
      ],
      // Saat 13.00'te başlayan yarım gün tatiller; 28 Ekim her yıl
      yarim: ['2026-03-19', '2026-05-26', '2027-03-08', '2027-05-15', '2028-02-25', '2028-05-04'],
      ilkYil: '2026', sonYil: '2028',
    },
    dayanak: '6100 sayılı HMK m. 92-93, 102-104; 5271 sayılı CMK m. 39, 331; 2004 sayılı İİK m. 18, 19; 2577 sayılı İYUK m. 8, 61; 7201 sayılı Tebligat Kanunu m. 7/a; 2429 sayılı Kanun.',
  };
})();
