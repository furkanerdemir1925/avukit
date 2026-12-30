/* Hesaplama motoru. Ekranla ilgisi yoktur; oranları ORANLAR'dan okur. */
(function () {
  const O = globalThis.ORANLAR;
  const GUN = 86400000;
  const kurus = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

  // --- Tarih ---------------------------------------------------------------
  const gun = (iso) => { const [y, a, g] = iso.split('-').map(Number); return Date.UTC(y, a - 1, g) / GUN; };
  const iso = (n) => new Date(n * GUN).toISOString().slice(0, 10);
  const ayEkle = (isoT, n) => {
    const [y, a, g] = isoT.split('-').map(Number);
    const son = new Date(Date.UTC(y, a - 1 + n + 1, 0)).getUTCDate();
    return Date.UTC(y, a - 1 + n, Math.min(g, son)) / GUN;
  };
  /** İki tarih arası hizmet süresi; ilk ve son gün dahildir. */
  function sure(bas, bit) {
    const son = gun(bit) + 1;
    let ay = 0;
    while (ayEkle(bas, ay + 1) <= son) ay++;
    return { yil: Math.floor(ay / 12), ay: ay % 12, gun: son - ayEkle(bas, ay), toplamAy: ay, toplamGun: son - gun(bas) };
  }

  // --- Vergi ve bordro -----------------------------------------------------
  function gelirVergisi(matrah, yil) {
    let alt = 0, v = 0;
    for (const [ust, oran] of O.vergiDilimleri[yil].dilimler) {
      if (matrah <= alt) break;
      v += (Math.min(matrah, ust) - alt) * oran;
      alt = ust;
    }
    return v;
  }
  const sgkTavani = (yil) => kurus(O.bordro.yillar[yil].asgariBrut * O.bordro.yillar[yil].sgkTavanKati);

  /** Tek ayın bordrosu. oncekiMatrah: yıl başından önceki ay sonuna kadar biriken matrah. */
  function ayBordro(brut, yil, ay, oncekiMatrah) {
    const B = O.bordro, Y = B.yillar[yil];
    const prim = Math.min(brut, sgkTavani(yil));
    const sgk = kurus(prim * B.sgkIsci), issizlik = kurus(prim * B.issizlikIsci);
    const matrah = kurus(brut - sgk - issizlik);
    const asgariMatrah = Y.asgariBrut * (1 - B.sgkIsci - B.issizlikIsci);
    const istisna = gelirVergisi(asgariMatrah * ay, yil) - gelirVergisi(asgariMatrah * (ay - 1), yil);
    const vergiHam = gelirVergisi(oncekiMatrah + matrah, yil) - gelirVergisi(oncekiMatrah, yil);
    const vergi = kurus(Math.max(0, vergiHam - istisna));
    const damga = kurus(Math.max(0, brut - Y.asgariBrut) * B.damga);
    return {
      ay, brut: kurus(brut), sgk, issizlik, matrah, vergi, damga,
      net: kurus(brut - sgk - issizlik - vergi - damga),
      maliyet: kurus(brut + prim * Y.isverenPayi),
    };
  }
  function brutBul(net, yil, ay, oncekiMatrah) {
    let a = 0, b = net * 3;
    for (let i = 0; i < 80; i++) {
      const o = (a + b) / 2;
      if (ayBordro(o, yil, ay, oncekiMatrah).net < net) a = o; else b = o;
    }
    // Kuruş yuvarlaması yüzünden net bir kuruş kayabilir; en yakın brütü seç.
    let iyi = kurus(b), fark = Infinity;
    for (let k = -3; k <= 3; k++) {
      const aday = kurus(b + k / 100), f = Math.abs(ayBordro(aday, yil, ay, oncekiMatrah).net - net);
      if (f < fark - 1e-6) { iyi = aday; fark = f; }
    }
    return iyi;
  }
  /** yon: 'brut' (brütten nete) veya 'net' (netten brüte). 12 aylık tablo döner. */
  function maas({ tutar, yon, yil }) {
    const aylar = [];
    let birikmis = 0;
    for (let ay = 1; ay <= 12; ay++) {
      const brut = yon === 'net' ? brutBul(tutar, yil, ay, birikmis) : tutar;
      const s = ayBordro(brut, yil, ay, birikmis);
      birikmis = kurus(birikmis + s.matrah);
      aylar.push(s);
    }
    const topla = (k) => kurus(aylar.reduce((t, s) => t + s[k], 0));
    const yillik = Object.fromEntries(['brut', 'sgk', 'issizlik', 'vergi', 'damga', 'net', 'maliyet'].map((k) => [k, topla(k)]));
    return { aylar, yillik, tahmini: !!O.vergiDilimleri[yil].tahmini, asgariBrut: O.bordro.yillar[yil].asgariBrut };
  }

  // --- İşçilik alacakları --------------------------------------------------
  function kidemTavani(tarih) {
    let sonuc = null;
    for (const [bas, tutar] of O.kidemTavani.donemler) if (bas <= tarih) sonuc = tutar;
    return { tutar: sonuc, eski: tarih > O.kidemTavani.bitis };
  }
  const HAKLAR = {
    isveren: { kidem: true, ihbar: true },
    hakli: { kidem: true, ihbar: false },
    ozel: { kidem: true, ihbar: false },
    vefat: { kidem: true, ihbar: false },
    istifa: { kidem: false, ihbar: false },
    kusur: { kidem: false, ihbar: false },
  };
  function ihbarHaftasi(toplamAy, toplamGunFazlasi) {
    if (toplamAy < 6) return 2;
    if (toplamAy < 18) return 4;
    if (toplamAy < 36 || (toplamAy === 36 && !toplamGunFazlasi)) return 6;
    return 8;
  }
  function kidem({ giris, cikis, brut, yanHak = 0, neden, ihbarKullandi = false, izinGunu = 0, birikmisMatrah = null }) {
    const s = sure(giris, cikis);
    const yil = Number(cikis.slice(0, 4));
    const hak = HAKLAR[neden];
    const damgaOrani = O.bordro.damga;
    const giydirilmis = brut + yanHak;
    const tavan = kidemTavani(cikis);

    // Kıdem: gelir vergisi yok, yalnızca damga vergisi.
    const kidemVar = hak.kidem && s.yil >= 1;
    const esas = Math.min(giydirilmis, tavan.tutar);
    const kBrut = kidemVar ? kurus(esas * (s.yil + s.ay / 12 + s.gun / 365)) : 0;
    const kDamga = kurus(kBrut * damgaOrani);

    // Yıl içinde biriken matrah verilmediyse çalışılan aylardan tahmin edilir.
    const Y = O.bordro.yillar[yil];
    const primOrani = O.bordro.sgkIsci + O.bordro.issizlikIsci;
    if (birikmisMatrah === null) {
      const yilBasi = `${yil}-01-01`;
      const calisilan = sure(giris > yilBasi ? giris : yilBasi, cikis);
      const prim = Y ? Math.min(brut, sgkTavani(yil)) : brut;
      birikmisMatrah = kurus((brut - prim * primOrani) * (calisilan.toplamAy + calisilan.gun / 30));
    }

    const iBrut = kurus((brut / 30) * izinGunu);
    const iPrim = kurus(iBrut * primOrani);
    const iMatrah = iBrut - iPrim;
    const iVergi = kurus(gelirVergisi(birikmisMatrah + iMatrah, yil) - gelirVergisi(birikmisMatrah, yil));
    const iDamga = kurus(iBrut * damgaOrani);

    const hafta = ihbarHaftasi(s.toplamAy, s.gun);
    const hBrut = hak.ihbar && !ihbarKullandi ? kurus((giydirilmis / 30) * hafta * 7) : 0;
    const once = birikmisMatrah + iMatrah;
    const hVergi = kurus(gelirVergisi(once + hBrut, yil) - gelirVergisi(once, yil));
    const hDamga = kurus(hBrut * damgaOrani);

    const kNet = kurus(kBrut - kDamga), hNet = kurus(hBrut - hVergi - hDamga), iNet = kurus(iBrut - iPrim - iVergi - iDamga);
    return {
      sure: s, giydirilmis, tavan, tavanUygulandi: giydirilmis > tavan.tutar, hak, birikmisMatrah,
      vergiTahmini: !!O.vergiDilimleri[yil].tahmini,
      kidem: { brut: kBrut, damga: kDamga, net: kNet, esas },
      ihbar: { hafta, brut: hBrut, vergi: hVergi, damga: hDamga, net: hNet },
      izin: { gun: izinGunu, brut: iBrut, prim: iPrim, vergi: iVergi, damga: iDamga, net: iNet },
      toplamNet: kurus(kNet + hNet + iNet), toplamBrut: kurus(kBrut + hBrut + iBrut),
    };
  }

  function fazlaMesai({ brut, haftalikSaat = 0, hafta = 0, tatilGunu = 0, bayramGunu = 0, indirim = 0, vergiOrani = .15 }) {
    const saatlik = brut / 225, gunluk = brut / 30;
    const mesai = kurus(saatlik * 1.5 * haftalikSaat * hafta);
    const tatil = kurus(gunluk * 1.5 * tatilGunu);
    const bayram = kurus(gunluk * bayramGunu);
    const ara = kurus(mesai + tatil + bayram);
    const indirimTutari = kurus(ara * indirim);
    const toplam = kurus(ara - indirimTutari);
    const prim = kurus(toplam * (O.bordro.sgkIsci + O.bordro.issizlikIsci));
    const vergi = kurus((toplam - prim) * vergiOrani);
    const damga = kurus(toplam * O.bordro.damga);
    return { saatlik: kurus(saatlik), gunluk: kurus(gunluk), mesai, tatil, bayram, indirimTutari, brut: toplam, prim, vergi, damga, net: kurus(toplam - prim - vergi - damga) };
  }

  // --- Kira ----------------------------------------------------------------
  function kira({ bedel, ay, sozlesmeOrani = null, istenen = null }) {
    const yasal = O.kira[ay];
    if (yasal === undefined) return null;
    const oran = sozlesmeOrani !== null && sozlesmeOrani < yasal ? sozlesmeOrani : yasal;
    const yeni = kurus(bedel * (1 + oran / 100));
    const fazla = istenen !== null ? kurus(Math.max(0, istenen - yeni)) : null;
    return { yasal, oran, yeni, artis: kurus(yeni - bedel), fazla, istenenOran: istenen !== null ? (istenen / bedel - 1) * 100 : null };
  }

  // --- Faiz ----------------------------------------------------------------
  /** 3095 s.K.: 31 Aralık oranı izleyen yıl geçerli; 30 Haziran oranı 5 puan veya daha çok farklıysa ikinci yarıda o geçerli. */
  function tcmbDonemleri(alan, carpan, ilkYil) {
    const d = [];
    for (const y of Object.keys(O.tcmb).map(Number).sort((a, b) => a - b)) {
      const ara = O.tcmb[y].aralik;
      if (!ara || y + 1 < ilkYil) continue;
      d.push({ bas: `${y + 1}-01-01`, oran: kurus(ara[alan] * carpan), tahmini: !!ara.tahmini });
      const haz = O.tcmb[y + 1]?.haziran;
      if (haz && Math.abs(haz[alan] - ara[alan]) >= 5) d.push({ bas: `${y + 1}-07-01`, oran: kurus(haz[alan] * carpan), tahmini: !!haz.tahmini });
    }
    return d;
  }
  function faizDonemleri(tur) {
    if (tur === 'avans') return tcmbDonemleri('avans', 1, 2018);
    const esik = O.yeniKanuniFaizBaslangici;
    const yeni = tcmbDonemleri('reeskont', .8, 2026);
    const baslarken = yeni.filter((d) => d.bas <= esik).pop();
    return [
      ...O.eskiKanuniFaiz.map(([bas, oran]) => ({ bas, oran, tahmini: false })),
      { ...baslarken, bas: esik },
      ...yeni.filter((d) => d.bas > esik),
    ];
  }
  function faiz({ anapara, bas, bit, tur, oran = 0 }) {
    const donemler = tur === 'sozlesme' ? [{ bas: '1900-01-01', oran, tahmini: false }] : faizDonemleri(tur);
    if (bas < donemler[0].bas) return { hata: donemler[0].bas };
    const b0 = gun(bas), b1 = gun(bit), satirlar = [];
    donemler.forEach((d, i) => {
      const s = Math.max(b0, gun(d.bas)), e = Math.min(b1, i + 1 < donemler.length ? gun(donemler[i + 1].bas) : b1);
      if (e <= s) return;
      const son = satirlar[satirlar.length - 1];
      if (son && son.oran === d.oran && son.tahmini === d.tahmini) { son.gun += e - s; son.bit = iso(e); }
      else satirlar.push({ bas: iso(s), bit: iso(e), gun: e - s, oran: d.oran, tahmini: d.tahmini });
    });
    for (const s of satirlar) s.tutar = kurus((anapara * s.oran * s.gun) / 36500);
    const toplam = kurus(satirlar.reduce((t, s) => t + s.tutar, 0));
    return { satirlar, faiz: toplam, toplam: kurus(anapara + toplam), tahmini: satirlar.some((s) => s.tahmini) };
  }

  // --- Vekâlet ücreti ve icra ----------------------------------------------
  function nispi(tutar) {
    let kalan = tutar, v = 0;
    const satirlar = [];
    for (const [genislik, oran] of O.aaut.nispi) {
      if (kalan <= 0) break;
      const p = Math.min(kalan, genislik);
      satirlar.push({ matrah: p, oran, tutar: kurus(p * oran) });
      v += p * oran; kalan -= p;
    }
    return { toplam: kurus(v), satirlar };
  }
  function davaVekalet(tutar, mahkeme) {
    const n = nispi(tutar), alt = O.aaut.mahkemeler[mahkeme][1];
    const altUygulandi = n.toplam < alt;
    const ham = Math.max(n.toplam, alt);
    return { ...n, alt, altUygulandi, tavanUygulandi: ham > tutar, ucret: kurus(Math.min(ham, tutar)) };
  }
  /** AAÜT m.11: sınırın altında maktu (alacağı geçemez), üstünde nispi; ödeme süresinde ödenirse dörtte üçü. */
  function icraVekalet(tutar, suresinde) {
    const maktu = tutar <= O.aaut.icraMaktuSiniri;
    const tam = maktu ? Math.min(O.aaut.icraMaktu, tutar) : nispi(tutar).toplam;
    return { maktu, tam: kurus(tam), ucret: kurus(suresinde ? tam * .75 : tam) };
  }
  function icra({ asil, islemisFaiz = 0, tur, borclu = 1, avukat = true, asama }) {
    const I = O.icra;
    const matrah = kurus(asil + islemisFaiz);
    const pesin = tur === 'ilamli' ? 0 : kurus(matrah * I.pesinHarc);
    const suret = avukat ? I.vekaletSuretHarci : 0, pul = avukat ? I.vekaletPulu : 0;
    const tebligat = kurus(I.tebligat * borclu);
    const acilis = kurus(I.basvurmaHarci + pesin + suret + pul + tebligat);
    const oran = I.tahsilHarci[asama];
    const tahsil = kurus(matrah * oran);
    const vekalet = avukat ? icraVekalet(matrah, asama === 'sure') : { ucret: 0 };
    const masraf = kurus(I.basvurmaHarci + suret + tebligat);
    const cezaevi = kurus(matrah * I.cezaeviHarci);
    return {
      matrah, basvurma: I.basvurmaHarci, pesin, suret, pul, tebligat, acilis,
      oran, tahsil, kalanTahsil: kurus(Math.max(0, tahsil - pesin)), vekalet, masraf, cezaevi,
      borcluToplam: kurus(matrah + masraf + tahsil + vekalet.ucret),
      alacakliya: kurus(matrah - cezaevi),
    };
  }

  // --- Dava harcı ve makbuz -------------------------------------------------
  function davaHarci({ tur, mahkeme, deger = 0, cismani = false, avukat = true }) {
    const D = O.dava;
    const basvurma = D.basvurma[mahkeme];
    const nispi = kurus(deger * D.nispiOran);
    const karar = tur === 'maktu' ? D.maktuKarar : Math.max(nispi, D.maktuKarar);
    const pay = cismani ? D.pesinPayCismani : D.pesinPay;
    // Peşin kısım maktu karar harcının altında tahsil edilmez.
    const pesin = tur === 'maktu' ? karar : Math.max(kurus(karar * pay), D.maktuKarar);
    const suret = avukat ? O.icra.vekaletSuretHarci : 0, pul = avukat ? O.icra.vekaletPulu : 0;
    return { basvurma, nispi, karar, pesin, suret, pul, altSinir: tur !== 'maktu' && kurus(karar * pay) < D.maktuKarar,
      kalan: kurus(karar - pesin), toplam: kurus(basvurma + pesin + suret + pul) };
  }
  /** esas: 'brut', 'net' (stopaj sonrası ele geçen) veya 'kdvli' (KDV dahil tutar). */
  function makbuz({ tutar, esas, stopajli }) {
    const s = stopajli ? O.makbuz.stopaj : 0, k = O.makbuz.kdv;
    const brut = kurus(esas === 'net' ? tutar / (1 - s) : esas === 'kdvli' ? tutar / (1 + k) : tutar);
    const stopaj = kurus(brut * s), kdv = kurus(brut * k);
    return { brut, stopaj, net: kurus(brut - stopaj), kdv, tahsil: kurus(brut - stopaj + kdv) };
  }

  // --- Yazıyla tutar ---------------------------------------------------------
  const BIR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  const ON = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
  const BASAMAK = ['', 'bin', 'milyon', 'milyar', 'trilyon'];
  function yaziyla(n) {
    if (n === 0) return ['sıfır'];
    const k = [];
    for (let b = 0; n > 0; b++, n = Math.floor(n / 1000)) {
      const u = n % 1000;
      if (!u) continue;
      const y = Math.floor(u / 100), p = [];
      if (y) p.push(...(y > 1 ? [BIR[y]] : []), 'yüz');
      if (Math.floor((u % 100) / 10)) p.push(ON[Math.floor((u % 100) / 10)]);
      if (u % 10 && !(b === 1 && u === 1)) p.push(BIR[u % 10]); // "bir bin" değil "bin"
      if (b) p.push(BASAMAK[b]);
      k.unshift(...p);
    }
    return k;
  }
  function tutarYazi(tutar) {
    const toplam = Math.round(tutar * 100), lira = Math.floor(toplam / 100), kr = toplam % 100;
    const kur = (ara) => [lira || !kr ? `${yaziyla(lira).join(ara)} Türk lirası` : '', kr ? `${yaziyla(kr).join(ara)} kuruş` : ''].filter(Boolean).join(' ');
    return { ayri: kur(' '), bitisik: kur('') };
  }

  // --- Tarih ve süre ---------------------------------------------------------
  function tarihEkle(isoT, n, birim) {
    if (birim === 'gün') return iso(gun(isoT) + n);
    if (birim === 'hafta') return iso(gun(isoT) + 7 * n);
    return iso(ayEkle(isoT, birim === 'yıl' ? 12 * n : n));
  }
  function tarihFarki(a, b) {
    if (b < a) [a, b] = [b, a];
    let ay = 0;
    while (ayEkle(a, ay + 1) <= gun(b)) ay++;
    let isGunu = 0;
    for (let g = gun(a) + 1; g <= gun(b); g++) if (!tatilMi(iso(g))) isGunu++;
    return { gun: gun(b) - gun(a), yil: Math.floor(ay / 12), ay: ay % 12, artan: gun(b) - ayEkle(a, ay), isGunu };
  }
  const haftaGunu = (isoT) => new Date(gun(isoT) * GUN).getUTCDay();
  /** Hafta sonu veya resmî tatilse adını döner. */
  function tatilMi(isoT) {
    const T = globalThis.SURELER.tatiller;
    const ad = T.sabit[isoT.slice(5)] ?? T.dini.find(([b, s]) => isoT >= b && isoT <= s)?.[2];
    if (ad) return ad;
    const h = haftaGunu(isoT);
    return h === 6 ? 'cumartesi' : h === 0 ? 'pazar' : null;
  }
  /** kural: adli tatil kuralının anahtarı ya da null. */
  function sonGun({ teblig, miktar, birim, kural = null, eTebligat = false }) {
    const adimlar = [];
    let bas = teblig;
    if (eTebligat) { bas = tarihEkle(teblig, 5, 'gün'); adimlar.push(['Tebliğ edilmiş sayılan gün', bas]); }
    let son = tarihEkle(bas, miktar, birim);
    adimlar.push(['Sürenin bittiği gün', son]);
    const k = kural && globalThis.SURELER.adliTatil[kural];
    const y = son.slice(0, 4);
    if (k && son >= `${y}-07-20` && son <= `${y}-08-31`) { son = tarihEkle(`${y}-08-31`, k.ek, 'gün'); adimlar.push([`${k.ad} uzatması`, son]); }
    let neden, ilk = son;
    while ((neden = tatilMi(son))) { adimlar.push([`Tatil: ${neden}`, son]); son = tarihEkle(son, 1, 'gün'); }
    if (son !== ilk) adimlar.push(['İlk iş günü', son]);
    return { son, adimlar, haftaGunu: haftaGunu(son) };
  }

  globalThis.HESAP = { davaHarci, makbuz, tutarYazi, tarihEkle, tarihFarki, haftaGunu, tatilMi, sonGun, kurus, sure, gelirVergisi, sgkTavani, maas, kidemTavani, kidem, fazlaMesai, kira, faizDonemleri, faiz, nispi, davaVekalet, icraVekalet, icra };
})();
