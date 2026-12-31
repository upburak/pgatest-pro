# PGA Test Pro

**Programlamaya Giriş ve Algoritma** dersi için yerel ağda çalışan sınav ve pratik ortamı. Öğretmen üniteleri, süreyi ve soru sayısını seçer. Öğrenciler tarayıcıdan katılır. Cevaplar sunucuda puanlanır, sınav sonuçları SQLite veritabanında saklanır.

## Kurulum

Python gerekmez. GitHub'daki **Releases** bölümünden işletim sisteminize uygun dosyayı indirin. Dosya adında sürüm numarası yazar (ör. `PGA-Test-Pro-1.5.0-Windows.exe`):

- **Windows:** `PGA-Test-Pro-<sürüm>-Windows.exe` — çift tıklayın.
- **Mac (M1/M2/M3/M4):** `PGA-Test-Pro-<sürüm>-Mac-Apple-Silicon.dmg`, **Mac (Intel):** `PGA-Test-Pro-<sürüm>-Mac-Intel.dmg` — DMG'yi açıp uygulamayı Uygulamalar klasörüne sürükleyin.

Uygulama imzasız olduğu için ilk açılışta sistem bir kez uyarır. Windows'ta **Ek bilgi → Yine de çalıştır**; Mac'te **Sistem Ayarları → Gizlilik ve Güvenlik → Yine de Aç**. Mac ağ bağlantısına izin isterse **İzin Ver** deyin; öğrenciler bu sayede bağlanır.

Terminal penceresi açılmaz. Öğretmen paneli kendiliğinden, şifre girmeden açılır ve her şey bu ekrandan yönetilir: öğrenci adresi ve QR kodu, öğretmen şifresi (**Göster** düğmesi), sınavı açma/kapatma ve **Sunucuyu kapat**. Panel penceresini kapatsanız da sunucu çalışmaya devam eder; uygulamayı yeniden açmak paneli tekrar getirir.

Sonuç veritabanı, öğretmen şifresi ve kayıt dosyası (`pgatest-pro.log`) kullanıcı klasöründe saklanır: Windows'ta `%APPDATA%\PGA Test Pro`, Mac'te `~/Library/Application Support/PGA Test Pro`. Uygulamayı güncellemek bu bilgileri silmez.

### Yeni sürüm yayınlama

1. `pytest_pro/__init__.py` içindeki `__version__` numarasını artırın.
2. `SURUM_NOTLARI.md` dosyasına bu sürümdeki yenilikleri yazın (Release açıklaması bu dosyadan alınır).
3. GitHub'da **Actions → Sürüm (Windows ve Mac uygulaması) → Run workflow** düğmesine basın.
4. Testler geçer, Windows ve Mac uygulamaları derlenip açılarak denenir, ardından Release kendiliğinden oluşur.

### Kaynaktan çalıştırma (geliştiriciler)

Python 3.9 veya üstü gerekir:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python server.py
```

Öğretmen paneline `/ogretmen` adresinden konsolda verilen şifreyle girin. Öğrenciler konsoldaki yerel ağ adresini açabilir veya paneldeki QR kodu okutabilir. Pratik modunu açtığınızda `/pratik` kullanılabilir. Panelden sınav sonuçlarını CSV olarak indirebilirsiniz. Terminalsiz masaüstü modunu kaynaktan denemek için `python uygulama.py`.

## Soru bankası

Kaynak kitap MEB, *Bilişim Teknolojileri ve Yazılım — Programlamaya Giriş ve Algoritma* (2025, ISBN 978-975-11-9130-4). Üniteler kitabın sırasındadır. Sorular bu proje için yazılmıştır.

| Ünite | Kitap sayfaları | Soru |
|---|---|---:|
| Bilişim Teknolojilerinin Programlamadaki Yeri | 12–39 | 35 |
| Algoritma ile Problem Çözme ve Akış Diyagramı | 40–81 | 140 |
| Programlamanın Temel Kavramları | 82–121 | 197 |
| Algoritma ve Akış Diyagramını Test Etme | 122–161 | 75 |
| İleri Düzey Algoritma Uygulamaları | 162–193 | 75 |

Bankada **522 soru örneği** vardır. Bunların 215'i 43 algoritma ve problem türünün beşer sayısal varyasyonudur. 96 soru doğrudan aritmetik (kalan `%`, tam bölme `//` ve üs alma `**` dahil), karşılaştırma ve mantık işlemlerinin sonucunu sorar. Diğer 187 soru farklı kavram ve durumları ele alır. Algoritma yazma ve akış diyagramı çizme veya tamamlama için 24 uygulamalı görev vardır.

Öğretmen sınav ayarlarından basit, orta, zor veya karma düzeyini seçebilir. Zorluk etiketleri kavram tanıma, uygulama ve çok adımlı akıl yürütme ölçütleriyle soru grubu bazında belirlenmiştir. Seçili ünitelerde veya türde yeterli soru yoksa ayarlar kaydedilmez. Karma sınavda mevcut düzeyler sırayla tercih edilir.

İkinci ünite seçiliyken “Algoritma yazma ve diyagram çizme soruları ekle” seçeneğinden her türün sayısı ayrı ayrı belirlenir. Her düzeydeki kullanılabilir soru sayısı farklıdır. Öğrenci algoritmayı **Atölye Algoritma Editörü** ile, akış diyagramını **Atölye Akış Diyagramı Tasarımcısı** ile hazırlar (btytechno.com/atolye yapısı). Öğretmen de panelden kendi algoritma ve diyagram sorularını, girdi ve beklenen çıktıdan oluşan testlerle ekleyebilir. Testlerin sonucu öğretmene yalnızca bilgi verir; notu öğretmen incelemesi belirler.

Algoritma ve diyagram yanıtları öğretmen incelemesi bekler. Öğretmen her cevabı doğru veya yanlış olarak işaretleyip isteğe bağlı not bırakabilir. Tüm incelemeler tamamlandığında başarı yüzdesi gösterilir. Öğrenci sonuç ekranını açık tuttuğunda sonuç kendiliğinden güncellenir. Bu sorular pratik modundaki otomatik değerlendirmeye dahil edilmez.

Soru metinleri `pytest_pro/questions/units/*.psv` dosyalarındadır. Konu ve soru türü dökümü için `python -m pytest_pro.questions.mufredat` komutunu kullanın.

Altyapı [PyTest Pro](https://github.com/upburak/pytest-pro) projesinden uyarlanmıştır. Testler için sanal ortamda `python -m pip install -r requirements-dev.txt` ve ardından `python -m pytest` komutlarını çalıştırın.
