const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const VERI_DOSYASI = path.join(__dirname, "data", "odmd-verileri.json");

app.use(express.static(path.join(__dirname, "public")));

// Veri dosyası her istekte yeniden okunur: aylık güncellemede sunucuyu
// yeniden başlatmaya gerek yok, sayfayı yenilemek yeterli.
app.get("/api/veri", (req, res) => {
  fs.readFile(VERI_DOSYASI, "utf8", (err, icerik) => {
    if (err) {
      res.status(500).json({ hata: "Veri dosyası okunamadı: data/odmd-verileri.json" });
      return;
    }
    try {
      res.set("Cache-Control", "no-store").json(JSON.parse(icerik));
    } catch (e) {
      res.status(500).json({ hata: "Veri dosyası geçerli JSON değil: " + e.message });
    }
  });
});

app.listen(PORT, () => {
  console.log(`Türkiye Otomotiv Pazarı karşılaştırma aracı: http://localhost:${PORT}`);
});
