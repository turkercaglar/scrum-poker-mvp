# Scrum Poker MVP

Ekiplerin iş kalemlerini birlikte tahmin etmesi için geliştirilmiş, gerçek zamanlı ve yapay zeka destekli bir Scrum Poker uygulaması. Oylar açıldıktan sonra uygulama, Azure DevOps'taki geçmiş iş kalemlerine bakarak konu için bir kart önerir.

Bu proje, stajım sırasında backend ekibinin ihtiyacı için geliştirilmiştir.

## Özellikler

- **Oda oluşturma ve katılma:** 6 karakterlik oda koduyla odaya katılma ve davet bağlantısı paylaşma.
- **Gerçek zamanlı oylama:** XXS, XS, S, M, L, XL ve `?` kartlarıyla oy verme. Oylar herkese aynı anda açılır.
- **Oda yöneticisi (master):** Konuyu belirler (en fazla 80 karakter), oyları açar ve sıfırlar, yöneticiliği başka bir katılımcıya devredebilir.
- **Kopan bağlantılar:** Bağlantısı kopan katılımcının 30 saniye içinde odaya geri dönme hakkı vardır. Yönetici ayrılırsa yöneticilik otomatik olarak başka bir katılımcıya geçer. Son katılımcı da ayrılınca oda silinir.
- **Yapay zeka destekli kart önerisi:** Oylar açıldıktan sonra konu için önerilen kart, güven düzeyi, kısa bir gerekçe ve benzer geçmiş konular gösterilir.
- **Arayüz:** Tema değiştirme ve dil seçimi.

## Yapay zeka önerisi nasıl çalışır?

1. Azure DevOps REST API ile projelerdeki son 18 ayın iş kalemleri çekilir. Her projeden en fazla 75 iş kalemi alınır.
2. İş kalemlerindeki `StoryPoints`, `Effort` veya `Size` değeri karta çevrilir: ≤1 → XXS, ≤2 → XS, ≤3 → S, ≤5 → M, ≤8 → L, daha büyük → XL.
3. Yeni konuya en benzer geçmiş iş kalemleri, başlıklardaki ortak kelimelere göre puanlanarak seçilir. En fazla 30 örnek modele gönderilir.
4. OpenAI Responses API'ye (`gpt-4.1-mini`, `temperature: 0`) konu ve örnekler gönderilir. Model bir kart, güven düzeyi (low / medium / high), Türkçe bir gerekçe ve benzer konuları JSON olarak döner.
5. Yanıt doğrulanır: Listede olmayan bir kart `?` olarak, geçersiz bir güven düzeyi `medium` olarak düzeltilir.

Azure DevOps'a yalnızca okuma yapılır. Uygulama iş kalemlerine geri yazmaz.

## Teknolojiler

- **Backend:** Node.js (20+), Express, Socket.IO
- **Dağıtım:** Cloudflare Workers ve Durable Objects (Wrangler)
- **Yapay zeka:** OpenAI API
- **Entegrasyon:** Azure DevOps REST API (WIQL sorguları ve toplu iş kalemi okuma)
- **Frontend:** HTML, CSS, JavaScript

## Proje yapısı

```
├── server.js            # Yerel Node.js sunucusu (Express + Socket.IO)
├── src/                 # Oda yönetimi, oylama ve Socket.IO olayları
├── worker/              # Cloudflare Worker sürümü
│   ├── index.js         # İstek yönlendirme (/api/estimate-topic, /ws, /health)
│   ├── room-durable-object.js
│   ├── ai-estimation.js # Yapay zeka kart önerisi
│   └── azure-devops.js  # Azure DevOps API çağrıları
├── public/              # Arayüz (index.html, app.js, style.css, js/)
└── wrangler.toml        # Cloudflare yapılandırması
```

## Kurulum

### Yerel çalıştırma (Node.js)

```bash
npm install
npm start        # veya geliştirme için: npm run dev
```

Uygulama varsayılan olarak `http://localhost:3000` adresinde açılır.

> Not: Yerel Node.js sunucusu oylama özelliklerini çalıştırır. Yapay zeka önerisi (`/api/estimate-topic`) ise yalnızca Cloudflare Worker sürümünde bulunur.

### Cloudflare Workers

1. Ortam değişkenleri dosyasını oluşturun ve değerleri doldurun:

   ```bash
   cp .dev.vars.example .dev.vars
   ```

   | Değişken | Açıklama |
   | --- | --- |
   | `AI_API_KEY` | OpenAI API anahtarı |
   | `AI_API_URL` | Yapay zeka API adresi (varsayılan: OpenAI Responses API) |
   | `AI_MODEL` | Kullanılacak model (örnek: `gpt-4.1-mini`) |
   | `AZURE_DEVOPS_AUTH_HEADER` | Azure DevOps için Basic Auth başlığı |

2. Yerelde çalıştırın veya yayınlayın:

   ```bash
   npx wrangler dev
   npx wrangler deploy
   ```

Azure DevOps organizasyon adresi `worker/azure-devops.js` dosyasında tanımlıdır. Kendi organizasyonunuzla kullanmak için bu adresi değiştirin.
