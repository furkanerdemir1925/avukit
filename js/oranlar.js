/*
 * GÜNCEL ORANLAR: sitedeki bütün hesaplar bu dosyadan beslenir.
 * Bir oran değişince yalnızca burayı düzenleyin, sonra `npm run build` çalıştırın.
 *
 * ELLE GÜNCELLEME TAKVİMİ
 *   Her ayın 3'ü civarı  kira          TÜİK, TÜFE on iki aylık ortalama
 *   1 Ocak / 1 Temmuz    kidemTavani   Hazine ve Maliye Bakanlığı genelgesi
 *   1 Ocak               bordro        asgari ücret, vergi dilimleri
 *   1 Ocak               icra          Harçlar Kanunu Genel Tebliği
 *   31 Aralık / 30 Haz.  tcmb          reeskont ve avans oranı
 *   Ekim-Kasım           aaut          Avukatlık Asgari Ücret Tarifesi
 *   Her ayın 3'ü civarı  ufe           TÜİK, Yİ-ÜFE on iki aylık ortalama
 *   Aralık sonu          sinirlar, arabuluculuk, veraset, kiraGeliri, damga (üst sınır)
 *   Karar çıkınca        gecikmeZammi  Cumhurbaşkanı Kararı, Resmî Gazete
 *
 * `tahmini: true` olan her değer sitede "henüz kesinleşmedi" uyarısıyla gösterilir.
 * Resmî rakam çıkınca değeri düzeltip bu işareti silin.
 */
globalThis.ORANLAR = {
  // Anahtar: kira döneminin YENİLENDİĞİ ay. Oran, bir önceki ayın TÜFE verisidir.
  kira: {
    '2025-01': 58.51, '2025-02': 56.35, '2025-03': 53.83, '2025-04': 51.26,
    '2025-05': 48.73, '2025-06': 45.80, '2025-07': 43.23, '2025-08': 41.13,
    '2025-09': 39.62, '2025-10': 38.36, '2025-11': 37.15, '2025-12': 35.91,
    '2026-01': 34.88, '2026-02': 33.98, '2026-03': 33.39, '2026-04': 32.82,
    '2026-05': 32.43, '2026-06': 32.24, '2026-07': 32.03, '2026-08': 31.90,
    '2026-09': 31.79, '2026-10': 31.49, '2026-11': 31.23, '2026-12': 31.13,
  },

  // Her satır, başladığı günden bir sonraki satıra kadar geçerlidir. Son satır `bitis` tarihinde dolar.
  kidemTavani: {
    bitis: '2026-12-31',
    donemler: [
      ['2020-01-01', 6730.15], ['2020-07-01', 7117.17],
      ['2021-01-01', 7638.96], ['2021-07-01', 8284.51],
      ['2022-01-01', 10848.59], ['2022-07-01', 15371.40],
      ['2023-01-01', 19982.83], ['2023-07-01', 23489.83],
      ['2024-01-01', 35058.58], ['2024-07-01', 41828.42],
      ['2025-01-01', 46655.43], ['2025-07-01', 53919.68],
      ['2026-01-01', 64948.77], ['2026-07-01', 73729.87],
    ],
  },

  // Ücret gelirlerine uygulanan gelir vergisi tarifesi: [üst sınır, oran]
  vergiDilimleri: {
    2021: { dilimler: [[24000, .15], [53000, .20], [190000, .27], [650000, .35], [Infinity, .40]] },
    2022: { dilimler: [[32000, .15], [70000, .20], [250000, .27], [880000, .35], [Infinity, .40]] },
    2023: { dilimler: [[70000, .15], [150000, .20], [550000, .27], [1900000, .35], [Infinity, .40]] },
    2024: { dilimler: [[110000, .15], [230000, .20], [870000, .27], [3000000, .35], [Infinity, .40]] },
    2025: { dilimler: [[158000, .15], [330000, .20], [1200000, .27], [4300000, .35], [Infinity, .40]] },
    2026: { dilimler: [[190000, .15], [400000, .20], [1500000, .27], [5300000, .35], [Infinity, .40]] },
    2027: { tahmini: true, dilimler: [[240000, .15], [500000, .20], [1900000, .27], [6700000, .35], [Infinity, .40]] },
  },

  bordro: {
    damga: 0.00759,
    sgkIsci: 0.14,
    issizlikIsci: 0.01,
    yillar: {
      2025: { asgariBrut: 26005.50, sgkTavanKati: 7.5, isverenPayi: 0.2275 },
      2026: { asgariBrut: 33030.00, sgkTavanKati: 9, isverenPayi: 0.2375 },
      2027: { asgariBrut: 42966.00, sgkTavanKati: 9, isverenPayi: 0.2375 },
    },
  },

  // TCMB'nin o gün yürürlükte olan oranları. Kanuni faiz ve avans faizi bunlardan türetilir (3095 s.K. m.1-2).
  tcmb: {
    2017: { aralik: { reeskont: 8.75, avans: 9.75 } },
    2018: { haziran: { reeskont: 18.50, avans: 19.50 }, aralik: { reeskont: 18.50, avans: 19.50 } },
    2019: { haziran: { reeskont: 18.50, avans: 19.50 }, aralik: { reeskont: 12.75, avans: 13.75 } },
    2020: { haziran: { reeskont: 9.00, avans: 10.00 }, aralik: { reeskont: 15.75, avans: 16.75 } },
    2021: { haziran: { reeskont: 15.75, avans: 16.75 }, aralik: { reeskont: 14.75, avans: 15.75 } },
    2022: { haziran: { reeskont: 14.75, avans: 15.75 }, aralik: { reeskont: 9.75, avans: 10.75 } },
    2023: { haziran: { reeskont: 15.75, avans: 16.75 }, aralik: { reeskont: 43.25, avans: 44.25 } },
    2024: { haziran: { reeskont: 50.75, avans: 51.75 }, aralik: { reeskont: 48.25, avans: 49.25 } },
    2025: { haziran: { reeskont: 43.25, avans: 44.25 }, aralik: { reeskont: 38.75, avans: 39.75 } },
    // 17.12.2026'dan beri yürürlükte. 31 Aralık'ta değişmezse tahmini işaretini silin.
    2026: { haziran: { reeskont: 38.75, avans: 39.75 }, aralik: { reeskont: 36.75, avans: 37.75, tahmini: true } },
  },
  // 31.07.2026 öncesinde kanuni faiz sabit oranla belirleniyordu.
  eskiKanuniFaiz: [['2006-01-01', 9], ['2024-06-01', 24]],
  yeniKanuniFaizBaslangici: '2026-07-31',

  icra: {
    bitis: '2026-12-31',
    basvurmaHarci: 732,
    vekaletSuretHarci: 104,
    vekaletPulu: 164,
    tebligat: 300,
    pesinHarc: 0.005,
    cezaeviHarci: 0.02,
    tahsilHarci: { sure: .0455, hacizOncesi: .0455, hacizSonrasi: .0910, satis: .1138, maas: .0455 },
  },

  // Harçlar Kanunu (1) sayılı tarife, yargı harçları
  dava: {
    bitis: '2026-12-31',
    basvurma: { asliye: 732, sulh: 335.20 },
    maktuKarar: 732,
    nispiOran: 0.06831,
    pesinPay: 1 / 4,
    pesinPayCismani: 1 / 20,
    kanunYolu: [['İstinaf başvurma harcı, bölge adliye mahkemesi hukuk dairesi', 2002], ['Temyiz başvurma harcı, Yargıtay hukuk dairesi', 3608.50], ['Keşif harcı', 5188], ['İhtiyati tedbir, ihtiyati haciz ve delil tespiti kararı', 1206]],
  },

  makbuz: { stopaj: 0.20, kdv: 0.20 },

  // 6183 sayılı Kanun m. 51: [başlangıç, aylık yüzde]. Son satır: 27.11.2026 tarihli 33443 sayılı RG, Karar Sayısı 12028.
  gecikmeZammi: [['2010-10-19', 1.4], ['2018-09-05', 2], ['2019-07-01', 2.5], ['2019-10-02', 2], ['2019-12-30', 1.6], ['2022-07-21', 2.5], ['2023-11-14', 3.5], ['2024-05-21', 4.5], ['2025-11-13', 3.7], ['2026-11-27', 3.2]],
  // 488 sayılı Kanun (1) sayılı tablo: [ad, binde]. Üst sınır 71 Seri No.lu Tebliğ (2026).
  damga: {
    bitis: '2026-12-31', ustSinir: 29115961.10,
    kagitlar: { sozlesme: ['Sözleşme, taahhütname, temlikname', 9.48], kira: ['Kira sözleşmesi', 1.89], kefalet: ['Kefalet, teminat ve rehin senedi', 9.48], sulh: ['Sulhname ve tahkimname', 9.48], fesih: ['Fesihname', 1.89], arac: ['İkinci el araç satış sözleşmesi', 1.89] },
  },
  tapuHarci: 0.02, // alıcı ve satıcı için ayrı ayrı

  // Yİ-ÜFE on iki aylık ortalamalara göre değişim. Anahtar, `kira` gibi artışın yapıldığı aydır.
  ufe: {
    '2026-01': 25.36, '2026-02': 25.39, '2026-03': 25.60, '2026-04': 25.98, '2026-05': 26.48, '2026-06': 26.96,
    '2026-07': 27.26, '2026-08': 27.54, '2026-09': 27.76, '2026-10': 27.81, '2026-11': 27.83, '2026-12': 27.89,
  },

  // Kanun yolu parasal sınırları; dava tarihindeki yılın sınırı uygulanır.
  sinirlar: {
    2024: { senet: 23450, hmk: { istinaf: 28250, temyiz: 378290 }, iik: { istinaf: 66090, temyiz: 378290 }, iyuk: { istinaf: 31000, temyiz: 920000 } },
    2025: { senet: 33000, hmk: { istinaf: 40000, temyiz: 544000 }, iik: { istinaf: 95000, temyiz: 544000 }, iyuk: { istinaf: 44000, temyiz: 1324000 } },
    2026: { senet: 41000, hmk: { istinaf: 50000, temyiz: 682000 }, iik: { istinaf: 119000, temyiz: 682000 }, iyuk: { istinaf: 55000, temyiz: 1661000 } },
    2027: { senet: 52000, hmk: { istinaf: 63000, temyiz: 871000 }, iik: { istinaf: 152000, temyiz: 871000 }, iyuk: { istinaf: 70000, temyiz: 2123000 } },
  },

  arabuluculuk: {
    // 26.12.2025 tarihli ve 33119 sayılı Resmî Gazete. dilim: [genişlik, bir arabulucu, birden fazla arabulucu]
    2026: {
      enAz: 9000, enAzTicari: 13000,
      dilim: [[600000, 6, 9], [960000, 5, 7.5], [1560000, 4, 6], [3120000, 3, 4.5], [9360000, 2, 3], [12480000, 1.5, 2.5], [24960000, 1, 1.5], [Infinity, .5, 1]],
      // [ad, iki tarafta taraf başına, 3-5 taraf, 6-10 taraf, 11 ve üzeri]
      saat: {
        diger: ['Diğer', 1000, 2200, 2300, 2400], aile: ['Aile hukuku', 1000, 2200, 2300, 2400], ticari: ['Ticari', 1500, 3200, 3300, 3400], isci: ['İşçi ve işveren', 1130, 2460, 2560, 2660],
        tuketici: ['Tüketici', 1000, 2200, 2300, 2400], kira: ['Kira, komşu hakkı, kat mülkiyeti', 1170, 2540, 2640, 2740], ortaklik: ['Ortaklığın giderilmesi', 1170, 2540, 2640, 2740],
      },
    },
    // 29.12.2026 tarihli ve 33475 sayılı Resmî Gazete. Birden fazla arabulucuda ücret yarısı kadar artar.
    2027: { ilkIki: 6000, sonraki: 2000, ekTaraf: 300, dilim: [[800000, 7], [800000, 6.5], [1600000, 5.5], [1600000, 4.5], [2400000, 3.5], [3200000, 3], [4000000, 2.75], [4800000, 2.5], [5600000, 1.75], [Infinity, 1]] },
  },

  // Seri No: 57 Veraset ve İntikal Vergisi Genel Tebliği. dilim: [genişlik, miras, bağış]
  veraset: {
    bitis: '2026-12-31',
    istisna: { altsoy: 2907136, esTek: 5817845, bagis: 66935 },
    dilim: [[3000000, .01, .10], [7000000, .03, .15], [15000000, .05, .20], [30000000, .07, .25], [Infinity, .10, .30]],
  },

  // 332 Seri No.lu Gelir Vergisi Genel Tebliği. dilim: ücret dışındaki gelirler, [genişlik, oran]
  kiraGeliri: {
    yil: 2026, istisna: 58000, istisnaSiniri: 1500000, isyeriBeyan: 400000,
    dilim: [[190000, .15], [210000, .20], [600000, .27], [4300000, .35], [Infinity, .40]],
  },

  // 3 Kasım 2026 tarihli ve 33419 sayılı Resmî Gazete
  aaut: {
    baslangic: '2026-11-03',
    // [dilim genişliği, oran]
    nispi: [
      [800000, .16], [800000, .15], [1600000, .14], [1600000, .13], [2400000, .11],
      [3200000, .08], [4000000, .05], [4800000, .03], [5600000, .02], [Infinity, .01],
    ],
    icraMaktu: 12500,
    icraMaktuSiniri: 78125,
    // Para ile ölçülebilen davalarda nispi ücretin alt sınırı
    mahkemeler: {
      asliye: ['Asliye hukuk, iş, ticaret veya aile mahkemesi', 62000],
      sulh: ['Sulh hukuk mahkemesi', 40000],
      tuketici: ['Tüketici mahkemesi', 30000],
      fikri: ['Fikri ve sınai haklar mahkemesi', 70000],
    },
    maktu: [
      ['Büroda sözlü danışma, ilk bir saat', 5500],
      ['Büroda sözlü danışma, sonraki her saat', 2400],
      ['Yazılı danışma, ilk bir saat', 9000],
      ['Dilekçe, ihbarname, ihtarname', 7500],
      ['Kira sözleşmesi hazırlanması', 10000],
      ['İcra dairesinde takip', 12500],
      ['Tahliyeye ilişkin icra takibi', 26000],
      ['İcra mahkemesinde duruşmalı iş', 23000],
      ['Ceza soruşturma evresi', 15000],
      ['Sulh hukuk mahkemesinde dava', 40000],
      ['Asliye mahkemesinde dava', 62000],
      ['Tüketici mahkemesinde dava', 30000],
      ['Ağır ceza mahkemesinde dava', 86000],
      ['İdare veya vergi mahkemesi, duruşmasız', 40000],
      ['İdare veya vergi mahkemesi, duruşmalı', 52000],
      ['Anayasa Mahkemesine bireysel başvuru, duruşmasız', 55000],
    ],
  },
};
