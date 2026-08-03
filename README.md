# Türkiye Otomotiv Pazarı — Marka Karşılaştırma Aracı

ODMD (Otomotiv Distribütörleri ve Mobilite Derneği) aylık bülten verilerine
dayalı, iki markayı kafa kafaya karşılaştıran web uygulaması.

- **Aylık satış adedi** — iki markanın 12 aylık seyri, kılavuz çizgili
  (crosshair) araç ipucuyla
- **Pazar payı (%)** — aylık pay eğrileri
- **Segment kırılımı** — markanın satışlarının A/B/C/D/E+ segmentlerine dağılımı
- **KPI kartları** — son ay satışı, pazar payı, dönem toplamı; önceki aya göre
  değişim trend oklarıyla (▲/▼) ve 12 aylık mini grafikle
- Dönem filtresi (son 3 / 6 / 12 ay), tablo görünümü, karanlık mod, klavye
  ile gezilebilir grafikler

## Kurulum ve çalıştırma

```bash
npm install
npm start
```

Tarayıcıda **http://localhost:3000** adresini açın.

## Veriyi her ay güncelleme

Bütün rakamlar tek dosyada durur: **`data/odmd-verileri.json`**. Sunucu bu
dosyayı her istekte yeniden okur; dosyayı düzenledikten sonra sayfayı
yenilemek yeterlidir, sunucuyu yeniden başlatmak gerekmez.

Yeni ODMD bülteni yayımlandığında:

1. `aylar` dizisine yeni ayı ekleyin (ör. `"2026-01"`).
2. `toplamPazar` dizisine o ayın toplam otomobil perakende satışını ekleyin.
3. Her markanın `aylikSatis` dizisine o ayki satış adedini ekleyin.
4. `sonGuncelleme` alanını güncelleyin.

`aylar`, `toplamPazar` ve tüm `aylikSatis` dizilerinin uzunlukları eşit
olmalıdır. `segmentKirilimi` alanı `segmentler` dizisiyle aynı sırada, toplamı
100 olan yüzdelerdir.

> **Not:** Depodaki mevcut rakamlar ODMD bültenlerine dayalı *yaklaşık*
> değerlerdir; resmî raporlama için güncel ODMD bülteniyle doğrulayın
> (https://www.odmd.org.tr).

## Proje yapısı

```
├── server.js               # Express sunucusu (+ /api/veri ucu)
├── data/
│   └── odmd-verileri.json  # Aylık güncellenen tek veri dosyası
└── public/
    ├── index.html
    ├── style.css           # Aydınlık/karanlık tema, kurumsal görünüm
    └── app.js              # Grafikler (SVG), KPI, tablo — bağımlılıksız
```
