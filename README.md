# Nexus Desktop

Windows 11 x64 için **0.5.0 önizleme**. [Nexus](https://github.com/yigit32111/nexus) hesabını tek bir WebView2 penceresinde kullan.

## Masaüstü araçları

Sohbet ekranında sol üstteki monitör simgesine tıkla. **Masaüstü** menüsünden pencereyi ekranın soluna veya sağına yerleştirebilir, her zaman üstte tutabilir ya da **Normal** ile önceki boyutuna dönebilirsin.

| Kısayol | İşlev |
| --- | --- |
| Ctrl + Alt + Boşluk | Nexus çalışırken mevcut sohbeti küçük pencereye alır. Küçük pencere öndeyken tekrar basarsan gizler. |
| Ctrl + Shift + D | Sohbette Masaüstü menüsünü açar veya kapatır. |
| Ctrl + Shift + F | Odak modunda kenar çubuğunu ve başlangıç önerilerini gizler. Esc ile çıkabilirsin. |
| Ctrl + Shift + S | Ekran asistanını aç. İzin verdiğin ekranın veya pencerenin tek karesi hakkında soru sor. |
| Ctrl + Shift + Y | Akıllı panoda kopyaladığın metni açıkla, özetle veya altı dilden birine çevir. |
| Ctrl + Shift + M | Nexus Live ekranını aç veya görüşmeyi bitir. |
| Ctrl + Shift + O | Klasör seç, belgeleri ara ve seçtiğin içerikleri birlikte analiz et. |

Ctrl + Alt + Boşluk genel kısayoldur. Diğer kısayollar Nexus penceresi öndeyken çalışır.

Hızlı sohbet aynı pencereyi, sohbeti ve taslağı kullanır. Alt çubukta sabitleme, ekran görüntüsü, dosya seçimi ve eski boyuta dönme seçenekleri bulunur. Başka bir uygulama genel kısayolu kullanıyorsa hızlı sohbeti menüden açabilirsin.

**Tepsiye gizle** uygulamayı çalışır durumda tutar. Windows bildirim alanındaki Nexus simgesine tıklayarak pencereyi göster veya sağ tıklayarak pencere seçeneklerine ulaş. Tepsi simgesi oluşturulamazsa uygulama simge durumuna küçülür. Tamamen kapatmak için pencereyi kapat veya tepsi menüsünde **Nexus’tan çık** seçeneğini kullan.

## Nexus Live ile sürekli konuşma

1. Sohbet modunda **Ctrl + Shift + M** tuşlarına bas. Mikrofon başlangıçta kapalıdır.
2. **Ses ayarları** bölümünde dili, sesi, okuma hızını ve ne kadar duraklayınca mesajın gönderileceğini seçebilirsin.
3. **Sürekli konuşma** açıkken **Mikrofonu aç** düğmesine bas. İzin istenirse onayla. Konuşman duraklayınca kesinleşen metin mevcut sohbete gönderilir. Yanıt seslendirilir ve yeniden konuşabilirsin. Sessizlikte yeni mesaj gönderilmez.
4. **Sesle araya gir** açıksa Nexus yanıt verirken mikrofon da açıktır. Konuşmaya başladığında yeni sözlerin algılanınca önceki yanıt kesilir. Hoparlör sesinin soru sanılmasını önlemek için kulaklık kullan. Bu seçeneği kapatırsan yanıt bitene kadar mikrofon durur. **Yanıtı kes** düğmesiyle de araya girebilirsin.
5. Dinleme açıkken **“Nexus sessize al”** veya **“Nexus görüşmeyi bitir”** diyebilirsin. Sessize aldıktan sonra tekrar başlatmak için mikrofon düğmesini kullan. Pencereyi küçültmek veya tepsiye gizlemek de görüşmeyi sessize alır.

Ses tanıma ve seslendirme WebView2’nin sunduğu ses servislerine bağlıdır. Konuşmalar bu servisler tarafından çevrimiçi işlenebilir. Nexus’a gönderilen mesajlara normal model ve kullanım limitleri uygulanır. İzin veya bağlantı hatasında dinleme durur. **Sürekli konuşma** seçeneğini kapatıp standart Nexus Live’ı da kullanabilirsin.

## Asistanlar ve bildirimler

Ekran, pano veya klasör önizlemesinde sorunu düzenle. **Taslağa ekle** ile mesajı hazırlayabilir veya **Nexus’a gönder** ile mevcut sohbetin modelini ve kullanım hakkını kullanabilirsin. Mevcut taslak veya ek varsa önce mesajını gözden geçirmen için yalnızca taslak seçeneği sunulur. Dosya ve ekran analizi Çalışma erişimi gerektirir.

- **Ekran asistanı** seçtiğin ekran veya pencereden tek kare alır. Önizleme açılmadan paylaşım durur. Ses alınmaz. **Yalnızca görsel** seçeneği soruyu eklemeden görüntüyü taslağa koyar. Windows ekran seçicisi açılamazsa Win + Shift + S ile alan seçip Ctrl + V ile Çalışma mesaj kutusuna yapıştırabilirsin.
- **Akıllı pano** açıldığında panodaki metni bir kez okumayı dener. İzin yoksa metni elle yapıştırabilirsin. En fazla 21.000 karakter kullan. Özel bilgileri gönderimden önce kaldır.
- **Sesli sohbet** Nexus Live üzerinden çalışır. Çalışma modundaysan önce Sohbet’e geçişi onayla. Mevcut mikrofon izinleri ve harcama tercihin geçerlidir. Konuşma metne dönüştürülüp sesli görüşme sırasında gönderilir.
- **Klasör analizi** alt klasörlerdeki uygun belgeleri de listeler. Belgeleri tek tek işaretle. Klasör yolları mesaja eklenmez. Bir mesajda toplam dört ek, klasör seçiminde en fazla 17 MB kullanabilirsin. PDF başına 8 MB, TXT, CSV, DOCX, XLSX ve PPTX başına 2 MB sınırı vardır. Ayrıca dosyaları sürükleyip bırakabilir veya menüden tek tek seçebilirsin.
- **Araştırma bildirimleri** varsayılan olarak açıktır. Nexus çalışırken en az 10 saniye süren araştırma görevleri ve kaynaklı sohbet yanıtları tamamlandığında genel bir Windows bildirimi gösterilir. Soru ve yanıt bildirimde yer almaz. Araştırmayı açık bırakıp uygulamayı tepsiye gizleyebilirsin. Bildirimleri Masaüstü menüsünden kapatabilirsin. Tercihin bu bilgisayarda saklanır ve Windows bildirim ayarlarına uyulur.

## Giriş

Uygulamayı açtığında [Nexus’un giriş formu](https://nexus-ifn5.onrender.com/login) otomatik olarak gelir. E-posta adresin ve şifrenle giriş yapabilirsin. Aynı form üzerinden hesap oluşturabilir veya şifreni sıfırlayabilirsin. Geçerli bir masaüstü oturumun varsa doğrudan çalışma alanın açılır. Ortak bilgisayarda uygulamayı kapatmadan önce hesabından çıkış yap.

Sohbetler, modeller, hafıza, araştırma, dosyalar, Çalışma, yönetim paneli ve diğer web özellikleri hesabının planına ve yetkilerine göre açılır. Mikrofon gibi özellikler Windows ve WebView2 izinlerine bağlıdır. İnternet bağlantısı gerekir. Çevrimdışı başlatırsan bağlantı geldiğinde uygulama yeniden dener.

**0.1.0’dan yükseltme** — Yerel model desteği ve ayrı bulut penceresi kaldırıldı. Eski yerel konuşmalar otomatik taşınmaz veya silinmez. Bu sürüm onları görüntülemez. Gerekli konuşmaları yükseltmeden önce eski sürümden kopyala.

## Nasıl çalışır?

- Paket içindeki sayfa yalnızca bağlantı durumunu gösterir ve beklemeden giriş adresine yönlendirir. Giriş, kayıt, parola sıfırlama ve oturum yönetimi doğrudan Nexus web uygulamasında çalışır.
- Masaüstü, web’in tanıtım videosunu oturum süresince atlar. Giriş ekranının animasyonları Windows’un hareket azaltma tercihini izler.
- Ana pencere Nexus adresinde kalır. Yeni sekme isteyen HTTPS kaynak bağlantıları kullanıcı tıklamasıyla varsayılan tarayıcıya gider. WebView2, Nexus sohbet sayfasından gelen kullanıcı tıklamalarında yalnızca tanımlı pencere işlemlerini kabul eder. Web sayfasına Tauri komutu, dosya sistemi veya kabuk izni verilmez.
- Dosya seçimi, sürükleyip bırakma ve indirme WebView2 üzerinden çalışır. Uygulama tek örnek çalışır. Yeniden başlatıldığında mevcut pencere öne gelir.

## Geliştirme ve paketleme

[Windows için Tauri önkoşullarını](https://v2.tauri.app/start/prerequisites/), Microsoft C++ Build Tools, WebView2, Rust stable MSVC ve Node.js 24 kur. Sağlayıcı anahtarı veya veritabanı parolası gerekmez.

```powershell
npm ci
npm run desktop
```

`npm run dev` yalnızca bağlantı sayfasını sunar. Masaüstü stilleri ve pencere davranışını görmek için `npm run desktop` kullan.

```powershell
npm test
npm run build
npx playwright install chromium
npm run test:ui
cargo test --manifest-path src-tauri/Cargo.toml --locked
npm run package:windows
```

Arayüz testleri örnek web yanıtları, yapay bir video karesi ve simüle edilmiş konuşma tanıma olayları kullanır. Canlı hesaba bağlanmaz, mikrofonu veya ekranı kaydetmez. Windows’ta kulaklık ve hoparlörle üç turluk görüşme yap. Bir dakika sessiz kalıp yeniden konuşmayı, söz kesmeyi, sessize almayı ve tepsiye gizledikten sonra mikrofonun kapandığını kontrol et. Windows’ta sürüm kontrolü için yeni oturum, tekrar açılış, çıkış, parola sıfırlama, mikrofon, dosya ekleme, indirme ve kaynak bağlantılarını ayrıca dene. Tepsi simgesini, başka bir uygulamadan hızlı sohbeti açmayı, ikinci monitörde pencere düzenlerini ve WebView2 ekran seçicisini de kontrol et.

Kurucular `src-tauri/target/release/bundle/nsis` ve `src-tauri/target/release/bundle/msi` altında oluşur. [Windows derlemesi](https://github.com/yigit32111/NEXUS-DESKTOP/actions/workflows/windows.yml) başarılı olursa iki kurucu ve SHA-256 değerleri 14 gün saklanır. Önizleme kurucuları kod imzası içermez.
