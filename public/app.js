"use strict";

(async function () {
  const AY_TAM = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
    "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  const AY_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz",
    "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

  const fmtTam = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
  const fmt1 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtEsnek = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

  const SVG_NS = "http://www.w3.org/2000/svg";
  function s(etiket, nitelikler, ebeveyn) {
    const el = document.createElementNS(SVG_NS, etiket);
    for (const k in nitelikler) el.setAttribute(k, nitelikler[k]);
    if (ebeveyn) ebeveyn.appendChild(el);
    return el;
  }
  function e(etiket, sinif, ebeveyn, metin) {
    const el = document.createElement(etiket);
    if (sinif) el.className = sinif;
    if (metin !== undefined) el.textContent = metin;
    if (ebeveyn) ebeveyn.appendChild(el);
    return el;
  }

  function ayTam(ym) { const [y, a] = ym.split("-"); return AY_TAM[+a - 1] + " " + y; }
  function ayKisa(ym) { return AY_KISA[+ym.split("-")[1] - 1]; }

  // ── Veriyi yükle ─────────────────────────────────────────────────────────
  let veri;
  try {
    const yanit = await fetch("/api/veri", { cache: "no-store" });
    if (!yanit.ok) throw new Error("HTTP " + yanit.status);
    veri = await yanit.json();
  } catch (hata) {
    const ana = document.querySelector("main");
    ana.textContent = "";
    e("p", "kart", ana, "Veri yüklenemedi (" + hata.message + "). data/odmd-verileri.json dosyasını kontrol edin.");
    return;
  }

  const aySayisi = veri.aylar.length;
  const durum = { a: null, b: null, donem: Math.min(12, aySayisi) };

  const adlar = veri.markalar.map(m => m.ad).sort((x, y) => x.localeCompare(y, "tr"));
  durum.a = adlar.includes("Renault") ? "Renault" : adlar[0];
  durum.b = adlar.includes("Volkswagen") ? "Volkswagen" : adlar[1];

  function marka(ad) { return veri.markalar.find(m => m.ad === ad); }
  function payDizisi(m) { return m.aylikSatis.map((v, i) => v / veri.toplamPazar[i] * 100); }

  // Başlık ve kaynak notu
  document.getElementById("veri-donemi").textContent =
    ayTam(veri.aylar[0]) + " – " + ayTam(veri.aylar[aySayisi - 1]);
  document.getElementById("kaynak-notu").textContent =
    "Kaynak: " + veri.kaynak + " · Son güncelleme: " + veri.sonGuncelleme;

  // ── Kontroller ───────────────────────────────────────────────────────────
  const sec1 = document.getElementById("marka1");
  const sec2 = document.getElementById("marka2");
  for (const ad of adlar) {
    sec1.appendChild(new Option(ad, ad));
    sec2.appendChild(new Option(ad, ad));
  }
  sec1.value = durum.a;
  sec2.value = durum.b;

  function seciciTazele() {
    for (const secim of sec1.options) secim.disabled = secim.value === durum.b;
    for (const secim of sec2.options) secim.disabled = secim.value === durum.a;
  }
  sec1.addEventListener("change", () => { durum.a = sec1.value; seciciTazele(); ciz(); });
  sec2.addEventListener("change", () => { durum.b = sec2.value; seciciTazele(); ciz(); });
  seciciTazele();

  for (const dugme of document.querySelectorAll(".donem-grubu button")) {
    dugme.addEventListener("click", () => {
      durum.donem = Math.min(+dugme.dataset.ay, aySayisi);
      document.querySelectorAll(".donem-grubu button").forEach(b => b.classList.toggle("secili", b === dugme));
      ciz();
    });
  }

  // ── Araç ipucu yardımcıları ──────────────────────────────────────────────
  function ipucuKur(sarici) {
    const kutu = e("div", "arac-ipucu", sarici);
    return {
      goster(baslik, satirlar, solPx, ustPx, sinirW) {
        kutu.textContent = "";
        e("div", "baslik", kutu, baslik);
        for (const st of satirlar) {
          const satir = e("div", "satir", kutu);
          const anahtar = e("span", "cizgi-anahtar", satir);
          anahtar.style.background = st.renk;
          e("span", "sayi", satir, st.sayi);
          e("span", "ad", satir, st.ad);
        }
        kutu.style.display = "block";
        const gen = kutu.offsetWidth;
        let sol = solPx + 14;
        if (sol + gen > sinirW - 4) sol = solPx - gen - 14;
        kutu.style.left = Math.max(4, sol) + "px";
        kutu.style.top = ustPx + "px";
      },
      gizle() { kutu.style.display = "none"; }
    };
  }

  // ── Çizgi grafik ─────────────────────────────────────────────────────────
  // seriler: [{ad, renk, degerler}] — degerler pencereyle aynı uzunlukta
  function cizgiGrafik(kok, ayPencere, seriler, yBicim, ucBicim, ariaEtiket) {
    kok.textContent = "";
    const w = Math.max(kok.clientWidth || 0, 320);
    const h = 290, ustPad = 14, altPad = 30, solPad = 56, sagPad = 88;
    const cizimW = w - solPad - sagPad, cizimH = h - ustPad - altPad;
    const n = ayPencere.length;

    const enBuyuk = Math.max(1, ...seriler.flatMap(sr => sr.degerler));
    const kaba = enBuyuk * 1.06 / 4;
    const us = Math.pow(10, Math.floor(Math.log10(kaba)));
    const oran = kaba / us;
    const adim = (oran >= 5 ? 10 : oran >= 2.5 ? 5 : oran >= 2 ? 2.5 : oran >= 1 ? 2 : 1) * us;
    const tavan = adim * Math.ceil(enBuyuk * 1.04 / adim);

    const x = i => solPad + (n === 1 ? cizimW / 2 : i * cizimW / (n - 1));
    const y = v => ustPad + cizimH * (1 - v / tavan);

    const svg = s("svg", {
      viewBox: "0 0 " + w + " " + h, width: w, height: h,
      tabindex: 0, role: "img", "aria-label": ariaEtiket + " Değerleri ok tuşlarıyla ay ay gezebilirsiniz; ayrıntılar tablo görünümünde de yer alır."
    }, kok);

    // Izgara + y eksen etiketleri
    for (let t = adim; t <= tavan + 1e-9; t += adim) {
      s("line", { x1: solPad, x2: w - sagPad, y1: y(t), y2: y(t), class: "izgara-cizgi" }, svg);
      s("text", { x: solPad - 8, y: y(t), "text-anchor": "end", "dominant-baseline": "central", class: "eksen-yazi" }, svg)
        .textContent = yBicim(t);
    }
    s("line", { x1: solPad, x2: w - sagPad, y1: y(0), y2: y(0), class: "eksen-cizgi" }, svg);

    // X eksen etiketleri (dar alanda seyrelt, son ay hep görünür)
    const seyrek = cizimW / n < 34 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      if ((n - 1 - i) % seyrek !== 0) continue;
      s("text", { x: x(i), y: h - 8, "text-anchor": "middle", class: "eksen-yazi" }, svg)
        .textContent = ayKisa(ayPencere[i]);
    }

    // Çizgiler
    for (const sr of seriler) {
      const yol = sr.degerler.map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v)).join(" ");
      const p = s("path", { d: yol, fill: "none", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
      p.style.stroke = sr.renk;
    }

    // Uç işaretleri + seçici uç etiketleri (çakışırsa ayır, kılavuzla bağla)
    const uclar = seriler.map(sr => {
      const gercekY = y(sr.degerler[n - 1]);
      return { sr, gercekY, etiketY: gercekY };
    });
    if (uclar.length === 2 && Math.abs(uclar[0].gercekY - uclar[1].gercekY) < 18) {
      const orta = (uclar[0].gercekY + uclar[1].gercekY) / 2;
      const ust = uclar[0].gercekY <= uclar[1].gercekY ? uclar[0] : uclar[1];
      const alt = ust === uclar[0] ? uclar[1] : uclar[0];
      ust.etiketY = orta - 10;
      alt.etiketY = orta + 10;
    }
    for (const uc of uclar) {
      const sonX = x(n - 1);
      if (Math.abs(uc.etiketY - uc.gercekY) > 1) {
        s("line", { x1: sonX + 6, y1: uc.gercekY, x2: sonX + 16, y2: uc.etiketY, class: "izgara-cizgi" }, svg);
      }
      const isaret = s("circle", { cx: sonX, cy: uc.gercekY, r: 4.5, "stroke-width": 2 }, svg);
      isaret.style.fill = uc.sr.renk;
      isaret.style.stroke = "var(--yuzey)";
      const anahtar = s("rect", { x: sonX + 18, y: uc.etiketY - 1.5, width: 10, height: 3, rx: 1.5 }, svg);
      anahtar.style.fill = uc.sr.renk;
      s("text", { x: sonX + 32, y: uc.etiketY, "dominant-baseline": "central", class: "uc-etiket" }, svg)
        .textContent = ucBicim(uc.sr.degerler[n - 1]);
    }

    // Kılavuz (crosshair) + araç ipucu
    const kilavuzGrup = s("g", { visibility: "hidden" }, svg);
    const kilavuz = s("line", { y1: ustPad, y2: h - altPad, class: "kilavuz" }, kilavuzGrup);
    const noktalar = seriler.map(sr => {
      const nk = s("circle", { r: 4, "stroke-width": 2 }, kilavuzGrup);
      nk.style.fill = sr.renk;
      nk.style.stroke = "var(--yuzey)";
      return nk;
    });
    const ipucu = ipucuKur(kok);

    function gosterIdx(i) {
      const px = x(i);
      kilavuzGrup.setAttribute("visibility", "visible");
      kilavuz.setAttribute("x1", px); kilavuz.setAttribute("x2", px);
      seriler.forEach((sr, k) => {
        noktalar[k].setAttribute("cx", px);
        noktalar[k].setAttribute("cy", y(sr.degerler[i]));
      });
      ipucu.goster(ayTam(ayPencere[i]),
        seriler.map(sr => ({ renk: sr.renk, sayi: ucBicim(sr.degerler[i]), ad: sr.ad })),
        px * (svg.getBoundingClientRect().width / w), ustPad, kok.clientWidth);
    }
    function gizle() { kilavuzGrup.setAttribute("visibility", "hidden"); ipucu.gizle(); }

    let klavyeIdx = n - 1;
    const tutucu = s("rect", { x: solPad - 12, y: 0, width: cizimW + 24, height: h, fill: "transparent" }, svg);
    tutucu.addEventListener("pointermove", ev => {
      const r = svg.getBoundingClientRect();
      const px = (ev.clientX - r.left) * (w / r.width);
      const i = Math.max(0, Math.min(n - 1, Math.round((px - solPad) / (cizimW / (n - 1 || 1)))));
      klavyeIdx = i;
      gosterIdx(i);
    });
    tutucu.addEventListener("pointerleave", () => { if (document.activeElement !== svg) gizle(); });
    svg.addEventListener("focus", () => gosterIdx(klavyeIdx));
    svg.addEventListener("blur", gizle);
    svg.addEventListener("keydown", ev => {
      if (ev.key === "ArrowRight") klavyeIdx = Math.min(n - 1, klavyeIdx + 1);
      else if (ev.key === "ArrowLeft") klavyeIdx = Math.max(0, klavyeIdx - 1);
      else if (ev.key === "Home") klavyeIdx = 0;
      else if (ev.key === "End") klavyeIdx = n - 1;
      else if (ev.key === "Escape") { gizle(); return; }
      else return;
      ev.preventDefault();
      gosterIdx(klavyeIdx);
    });
  }

  // ── KPI kutucukları ──────────────────────────────────────────────────────
  function minigrafik(degerler, renk) {
    const w = 112, h = 34, p = 4, n = degerler.length;
    let enAz = Math.min(...degerler), enCok = Math.max(...degerler);
    if (enCok === enAz) enCok = enAz + 1;
    const x = i => p + i * (w - 2 * p) / (n - 1);
    const y = v => p + (h - 2 * p) * (1 - (v - enAz) / (enCok - enAz));
    const svg = s("svg", { viewBox: "0 0 " + w + " " + h, width: w, height: h, "aria-hidden": "true" });
    const yol = s("path", {
      d: degerler.map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v)).join(" "),
      fill: "none", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round"
    }, svg);
    yol.style.stroke = "var(--vurgusuz)";
    const nokta = s("circle", { cx: x(n - 1), cy: y(degerler[n - 1]), r: 3.5, "stroke-width": 2 }, svg);
    nokta.style.fill = renk;
    nokta.style.stroke = "var(--yuzey)";
    return svg;
  }

  function deltaSatiri(ebeveyn, fark, metin, kiyas) {
    const kutu = e("div", "delta", ebeveyn);
    const yon = e("span", "yon " + (fark > 0 ? "arti" : fark < 0 ? "eksi" : ""), kutu);
    yon.textContent = (fark > 0 ? "▲ " : fark < 0 ? "▼ " : "• ") + metin;
    e("span", "kiyas", kutu, kiyas);
  }

  function kpiCiz() {
    const bolge = document.getElementById("kpi");
    bolge.textContent = "";
    const son = aySayisi - 1, onceki = aySayisi - 2;

    [[marka(durum.a), "var(--seri-1)"], [marka(durum.b), "var(--seri-2)"]].forEach(([m, renk]) => {
      const sutun = e("div", "kpi-sutun", bolge);
      const baslik = e("div", "kpi-baslik", sutun);
      const nokta = e("span", "nokta", baslik);
      nokta.style.background = renk;
      e("h3", null, baslik, m.ad);
      const dizi = e("div", "tile-dizi", sutun);

      // 1) Son ay satış + eğilim (trend oku + 12 aylık mini grafik)
      const t1 = e("div", "tile", dizi);
      e("p", "etiket", t1, "Aylık satış · " + ayTam(veri.aylar[son]));
      e("div", "deger", t1, fmtTam.format(m.aylikSatis[son]));
      const satisFark = onceki >= 0 ? (m.aylikSatis[son] - m.aylikSatis[onceki]) / m.aylikSatis[onceki] * 100 : 0;
      deltaSatiri(t1, satisFark, "%" + fmt1.format(Math.abs(satisFark)), "önceki aya göre");
      t1.appendChild(minigrafik(m.aylikSatis, renk));

      // 2) Pazar payı
      const paylar = payDizisi(m);
      const t2 = e("div", "tile", dizi);
      e("p", "etiket", t2, "Pazar payı · " + ayTam(veri.aylar[son]));
      e("div", "deger", t2, "%" + fmt1.format(paylar[son]));
      const payFark = onceki >= 0 ? paylar[son] - paylar[onceki] : 0;
      deltaSatiri(t2, Math.abs(payFark) < 0.05 ? 0 : payFark, fmt1.format(Math.abs(payFark)) + " puan", "önceki aya göre");

      // 3) Dönem toplamı
      const toplam = m.aylikSatis.reduce((a, b) => a + b, 0);
      const t3 = e("div", "tile", dizi);
      e("p", "etiket", t3, "Son " + aySayisi + " ay toplam");
      e("div", "deger", t3, fmtTam.format(toplam));
      const toplamPay = toplam / veri.toplamPazar.reduce((a, b) => a + b, 0) * 100;
      const alt = e("div", "delta", t3);
      e("span", "kiyas", alt, "dönem payı %" + fmt1.format(toplamPay));
    });
  }

  // ── Segment kırılımı ─────────────────────────────────────────────────────
  const SEG_RENK = ["var(--seg-1)", "var(--seg-2)", "var(--seg-3)", "var(--seg-4)", "var(--seg-5)"];

  function segmentCiz() {
    const kok = document.getElementById("grafik-segment");
    kok.textContent = "";
    const sarici = e("div", null, kok);
    sarici.style.position = "relative";
    const ipucu = ipucuKur(sarici);

    [[marka(durum.a), "var(--seri-1)"], [marka(durum.b), "var(--seri-2)"]].forEach(([m, renk]) => {
      const satir = e("div", "seg-satir", sarici);
      const ad = e("div", "seg-ad", satir);
      const nokta = e("span", "nokta", ad);
      nokta.style.background = renk;
      e("span", null, ad, m.ad);

      const ozet = veri.segmentler
        .map((sg, i) => ({ sg, pay: m.segmentKirilimi[i] }))
        .filter(o => o.pay > 0)
        .map(o => o.sg + " %" + o.pay).join(", ");
      const bar = e("div", "seg-bar", satir);
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", m.ad + " segment kırılımı: " + ozet);

      const yillik = m.aylikSatis.reduce((a, b) => a + b, 0);
      veri.segmentler.forEach((sg, i) => {
        const pay = m.segmentKirilimi[i];
        if (!pay) return;
        const parca = e("div", "seg-parca " + (i < 2 ? "acik" : "koyu"), bar);
        parca.style.background = SEG_RENK[i];
        parca.style.flexGrow = pay;
        parca.tabIndex = 0;
        parca.setAttribute("aria-label", sg + ": yüzde " + pay);
        const goster = () => {
          const rSarici = sarici.getBoundingClientRect();
          const rParca = parca.getBoundingClientRect();
          ipucu.goster(m.ad + " — " + sg,
            [{ renk: SEG_RENK[i], sayi: "%" + pay, ad: "≈ " + fmtTam.format(Math.round(yillik * pay / 100)) + " adet / " + aySayisi + " ay" }],
            rParca.left - rSarici.left + rParca.width / 2,
            rParca.top - rSarici.top - 8, sarici.clientWidth);
        };
        parca.addEventListener("pointerenter", goster);
        parca.addEventListener("pointerleave", () => ipucu.gizle());
        parca.addEventListener("focus", goster);
        parca.addEventListener("blur", () => ipucu.gizle());
      });
    });

    // Sığan parçalara iç etiket (%) yaz — ölçmeden etiket basma
    requestAnimationFrame(() => {
      for (const parca of sarici.querySelectorAll(".seg-parca")) {
        if (parca.clientWidth >= 44) {
          const pay = parca.style.flexGrow;
          e("span", "ic-etiket", parca, "%" + pay);
        }
      }
    });

    const gosterge = e("div", "seg-gosterge", kok);
    veri.segmentler.forEach((sg, i) => {
      const mA = marka(durum.a), mB = marka(durum.b);
      if (!mA.segmentKirilimi[i] && !mB.segmentKirilimi[i]) return;
      const oge = e("span", "oge", gosterge);
      const kutu = e("span", "kutu", oge);
      kutu.style.background = SEG_RENK[i];
      e("span", null, oge, sg);
    });
  }

  // ── Tablo görünümü ───────────────────────────────────────────────────────
  function tabloCiz(ayIdx0) {
    const kok = document.getElementById("tablo");
    kok.textContent = "";
    const mA = marka(durum.a), mB = marka(durum.b);
    const payA = payDizisi(mA), payB = payDizisi(mB);

    const sarici1 = e("div", "tablo-sarici", kok);
    const tablo = e("table", null, sarici1);
    e("caption", null, tablo, "Aylık satış ve pazar payı (adet · %)");
    const bas = e("tr", null, e("thead", null, tablo));
    for (const h of ["Ay", mA.ad + " satış", mA.ad + " pay", mB.ad + " satış", mB.ad + " pay", "Toplam pazar"]) e("th", null, bas, h);
    const govde = e("tbody", null, tablo);
    let topA = 0, topB = 0, topPazar = 0;
    for (let i = ayIdx0; i < aySayisi; i++) {
      const satir = e("tr", null, govde);
      e("td", null, satir, ayTam(veri.aylar[i]));
      e("td", null, satir, fmtTam.format(mA.aylikSatis[i]));
      e("td", null, satir, "%" + fmt1.format(payA[i]));
      e("td", null, satir, fmtTam.format(mB.aylikSatis[i]));
      e("td", null, satir, "%" + fmt1.format(payB[i]));
      e("td", null, satir, fmtTam.format(veri.toplamPazar[i]));
      topA += mA.aylikSatis[i]; topB += mB.aylikSatis[i]; topPazar += veri.toplamPazar[i];
    }
    const dip = e("tr", null, e("tfoot", null, tablo));
    e("td", null, dip, "Dönem toplamı");
    e("td", null, dip, fmtTam.format(topA));
    e("td", null, dip, "%" + fmt1.format(topA / topPazar * 100));
    e("td", null, dip, fmtTam.format(topB));
    e("td", null, dip, "%" + fmt1.format(topB / topPazar * 100));
    e("td", null, dip, fmtTam.format(topPazar));

    const sarici2 = e("div", "tablo-sarici", kok);
    const tablo2 = e("table", null, sarici2);
    e("caption", null, tablo2, "Segment kırılımı (markanın satışları içindeki %)");
    const bas2 = e("tr", null, e("thead", null, tablo2));
    for (const h of ["Segment", mA.ad, mB.ad]) e("th", null, bas2, h);
    const govde2 = e("tbody", null, tablo2);
    veri.segmentler.forEach((sg, i) => {
      if (!mA.segmentKirilimi[i] && !mB.segmentKirilimi[i]) return;
      const satir = e("tr", null, govde2);
      e("td", null, satir, sg);
      e("td", null, satir, "%" + mA.segmentKirilimi[i]);
      e("td", null, satir, "%" + mB.segmentKirilimi[i]);
    });
  }

  // ── Ana çizim ────────────────────────────────────────────────────────────
  function gostergeDoldur(hedefId) {
    const kutu = document.getElementById(hedefId);
    kutu.textContent = "";
    [[durum.a, "var(--seri-1)"], [durum.b, "var(--seri-2)"]].forEach(([ad, renk]) => {
      const oge = e("span", "oge", kutu);
      const anahtar = e("span", "cizgi-anahtar", oge);
      anahtar.style.background = renk;
      e("span", null, oge, ad);
    });
  }

  function grafikleriCiz() {
    const ayIdx0 = aySayisi - durum.donem;
    const ayPencere = veri.aylar.slice(ayIdx0);
    const mA = marka(durum.a), mB = marka(durum.b);

    cizgiGrafik(document.getElementById("grafik-satis"), ayPencere,
      [{ ad: mA.ad, renk: "var(--seri-1)", degerler: mA.aylikSatis.slice(ayIdx0) },
       { ad: mB.ad, renk: "var(--seri-2)", degerler: mB.aylikSatis.slice(ayIdx0) }],
      v => fmtTam.format(v), v => fmtTam.format(v),
      mA.ad + " ile " + mB.ad + " aylık satış adedi karşılaştırması, " + ayTam(ayPencere[0]) + " – " + ayTam(ayPencere[ayPencere.length - 1]) + ".");

    cizgiGrafik(document.getElementById("grafik-pay"), ayPencere,
      [{ ad: mA.ad, renk: "var(--seri-1)", degerler: payDizisi(mA).slice(ayIdx0) },
       { ad: mB.ad, renk: "var(--seri-2)", degerler: payDizisi(mB).slice(ayIdx0) }],
      v => "%" + fmtEsnek.format(v), v => "%" + fmt1.format(v),
      mA.ad + " ile " + mB.ad + " pazar payı karşılaştırması, " + ayTam(ayPencere[0]) + " – " + ayTam(ayPencere[ayPencere.length - 1]) + ".");
  }

  function ciz() {
    gostergeDoldur("gosterge-satis");
    gostergeDoldur("gosterge-pay");
    kpiCiz();
    grafikleriCiz();
    segmentCiz();
    tabloCiz(aySayisi - durum.donem);
  }

  let boyutZamanlayici = null;
  window.addEventListener("resize", () => {
    if (boyutZamanlayici) return;
    boyutZamanlayici = requestAnimationFrame(() => {
      boyutZamanlayici = null;
      grafikleriCiz();
      segmentCiz();
    });
  });

  ciz();
})();
