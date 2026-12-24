# O‘zimizning O‘zbekiston

[Ochiq sayt](https://ozimizning-ozbekiston.vercel.app) · 2027–2028 tanlovi uchun ishchi versiya

Hisoblar, qoralamalar, arizalar va sozlamalar umumiy bazada saqlanadi va istalgan qurilmadan ko‘rinadi. Qabul sanalarini administrator belgilaydi. Suratlar sun’iy intellekt yordamida yaratilgan, belgi vaqtinchalik. Word va Excel hujjatlari ishchi namuna.

## Ishga tushirish

Node 22+ bilan `npm ci` va `npm run dev`. Manzillar `http://127.0.0.1:3030` va `/admin`. Mahalliy ma’lumot `.local-store*` faylida turadi va Git’ga tushmaydi. `main` tarmog‘iga yuborilgan o‘zgarish Vercel’ga avtomatik chiqadi.

## Boshqaruv paneli

`/admin` sahifasida login `admin`. Boshlang‘ich parol repozitoriyda yo‘q, `lib/seed.js` faqat uning xeshini saqlaydi. Birinchi kirishda yangi parol so‘raladi, shundan keyin boshlang‘ich parol ishlamaydi.

Administrator xodim qo‘shadi (tizim bir martalik parol beradi), parollarni tiklaydi, hisoblarni bloklaydi, qabul sanalari, aloqa, maxfiylik matni va hujjat havolalarini o‘zgartiradi, sertifikat kodlarini yaratadi. Rollar: admin, office, expert, chair, appeals, coordinator, finance, auditor. Baholash amallari qabul yopilgandan keyin ochiladi. Moliya qaydini boshqa moliya xodimi tasdiqlaydi. Tizim pul jo‘natmaydi.

## Umumiy baza

| O‘zgaruvchi | Vazifa |
| --- | --- |
| BLOB_READ_WRITE_TOKEN | Yopiq Vercel Blob (`grant-kabinet`). Hozirgi ombor |
| DATABASE_URL yoki POSTGRES_URL | PostgreSQL. Mavjud bo‘lsa, Blob o‘rniga ishlatiladi. Birinchi ishga tushishda Blob’dagi ma’lumot avtomatik ko‘chadi |

Blob rejimida har bir saqlash butun bazani bitta faylga yozadi. Bu tayyorgarlik va kichik yuklama uchun. Ommaviy qabuldan oldin Vercel’da Storage → Neon orqali PostgreSQL ulang va qayta deploy qiling. Preview va production ma’lumotlari Blob’da alohida turadi.

## Sinov

`npm test` qoidalarni va to‘liq oqimni (kirish, ariza, baholash, grant, to‘lov) vaqtinchalik faylda tekshiradi. Xuddi shu oqimni PostgreSQL’da tekshirish uchun bo‘sh, bir martalik baza manzilini `GRANT_TEST_DB` ga bering.

## Rasmiy qabulgacha

- Asl logotip, nizom, Dastur, shartnoma, operator, taqvim va aloqa kanallarini tasdiqlash.
- Telefon raqamini SMS orqali tasdiqlash (hozir raqam egasi tekshirilmaydi). Xavfsizlik va maxfiylik tekshiruvi, imtiyozlarni hudud va loyiha bo‘yicha cheklash, shaxsning noyob identifikatori, tiklash jarayoni.
- Yopiq fayllar ombori, zararli fayllarni tekshirish, serverda besh betli PDF nazorati va to‘liq eksport.
- Ish kunlari, apellyatsiya muddatlari va qayta hisob, teng ball, majlis bayonnomasi, jadval, xarid, monitoring va yopish jarayonlarini yakunlash. Joriy reyestr shartnoma va bank hujjati raqamlarini saqlaydi.
- Ommaviy natijalarni e’lon qilishdan avval maxfiylik nazorati. Ishchi tizim uchun monitoring, zaxira va tiklash mashqi, haqiqiy qurilmalar, yuklama va TZdagi barcha 30 ta qabul sinovi zarur.

