# Nexus Desktop

Windows 11 x64 için **0.2.0 önizleme**. [Nexus](https://github.com/yigit32111/nexus) hesabını tek bir WebView2 penceresinde kullan.

## Giriş

Uygulamayı açtığında [Nexus’un giriş formu](https://nexus-ifn5.onrender.com/login) otomatik olarak gelir. E-posta adresin ve şifrenle giriş yapabilirsin. Aynı form üzerinden hesap oluşturabilir veya şifreni sıfırlayabilirsin. Geçerli bir masaüstü oturumun varsa doğrudan çalışma alanın açılır. Ortak bilgisayarda uygulamayı kapatmadan önce hesabından çıkış yap.

Sohbetler, modeller, hafıza, araştırma, dosyalar, Çalışma, yönetim paneli ve diğer web özellikleri hesabının planına ve yetkilerine göre açılır. Mikrofon gibi özellikler Windows ve WebView2 izinlerine bağlıdır. İnternet bağlantısı gerekir. Çevrimdışı başlatırsan bağlantı geldiğinde uygulama yeniden dener.

**0.1.0’dan yükseltme** — Yerel model desteği ve ayrı bulut penceresi kaldırıldı. Eski yerel konuşmalar otomatik taşınmaz veya silinmez. Bu sürüm onları görüntülemez. Gerekli konuşmaları yükseltmeden önce eski sürümden kopyala.

## Nasıl çalışır?

- Paket içindeki sayfa yalnızca bağlantı durumunu gösterir ve beklemeden giriş adresine yönlendirir. Giriş, kayıt, parola sıfırlama ve oturum yönetimi doğrudan Nexus web uygulamasında çalışır.
- Masaüstü, web’in tanıtım videosunu oturum süresince atlar. Giriş ekranının animasyonları Windows’un hareket azaltma tercihini izler.
- Ana pencere Nexus adresinde kalır. Yeni sekme isteyen HTTPS kaynak bağlantıları kullanıcı tıklamasıyla varsayılan tarayıcıya gider. Uygulama uzak sayfaya yerel komut, dosya sistemi veya kabuk izni vermez.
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

Arayüz testleri örnek web yanıtları kullanır ve canlı hesaba bağlanmaz. Windows'ta sürüm kontrolü için yeni oturum, tekrar açılış, çıkış, parola sıfırlama, mikrofon, dosya ekleme, indirme ve kaynak bağlantılarını ayrıca dene.

Kurucular `src-tauri/target/release/bundle/nsis` ve `src-tauri/target/release/bundle/msi` altında oluşur. [Windows derlemesi](https://github.com/yigit32111/NEXUS-DESKTOP/actions/workflows/windows.yml) başarılı olursa iki kurucu ve SHA-256 değerleri 14 gün saklanır. Önizleme kurucuları kod imzası içermez.
