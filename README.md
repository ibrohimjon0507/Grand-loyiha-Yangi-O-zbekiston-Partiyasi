# O‘zimizning O‘zbekiston

[Ochiq sayt](https://ozimizning-ozbekiston.vercel.app) · 2027–2028 tanlovi uchun ishchi versiya

Ochiq sahifalar va brauzer qoralamasi sozlamalarsiz ishlaydi. Rasmiy qabul yopiq. Suratlar sun’iy intellekt yordamida yaratilgan, belgi vaqtinchalik. Word va Excel hujjatlari ishchi namuna.

## Ishga tushirish

Node 24 bilan `npm ci` va `npm run dev`. Mahalliy manzil `http://127.0.0.1:3030`. Vercel uchun `public` va `api/grant.js` ishlatiladi. `local.js` faqat ishlab chiqish uchun. Yangilash main tarmog‘i orqali. Xatoda Vercel Deployments ichidan oldingi tekshirilgan versiyani tanlang va bazaning sxemasi mosligini tekshiring.

## Sinov serveri

Alohida PostgreSQL bazasida `psql "$DATABASE_URL" -f schema.sql` orqali jadvallar yarating. Tasdiqlangan joylashuv va saqlash tartibisiz shaxsiy ma’lumotlardan foydalanmang. Kalitlarni faqat server muhitida saqlang.

| O‘zgaruvchi | Vazifa |
| --- | --- |
| DATABASE_URL | PostgreSQL manzili |
| AUTH_KEY | Kamida 32 belgili tasodifiy maxfiy kalit |
| SMS_URL, SMS_KEY | HTTPS vositachi xizmat. Bearer kalit bilan JSON POST, phone va code, muvaffaqiyatda 2xx |
| CONTACT, PRIVACY | Tasdiqlangan aloqa, ish vaqti va maxfiylik xabarnomasi |
| GRANT_YEAR | Tanlov yili |
| OPEN_AT, CLOSE_AT | Vaqt zonasi bilan ISO 8601. Yakun vaqti kirmaydi. Dastlab 20 kun |
| STAFF_JSON | Telefon raqami bo‘yicha role va factor maydonlari bo‘lgan JSON obyekt. Har bir xodimning ikkinchi omili alohida va kamida 12 belgili |

Xodimlar uchun office, expert, chair, appeals, coordinator, finance va auditor rollari bor. Kotibiyat shaxs va hujjatlarni tashqi tekshirgach anonim matn va uchta ekspert raqamini kiritadi. Ekspert manfaatlar to‘qnashuvi yo‘qligini tasdiqlaydi. Rais bayonnoma asosida grantni qayd etadi. Moliya xodimi tashqarida bajarilgan bank operatsiyasini kiritadi, boshqa moliya xodimi tasdiqlaydi. Tizim pul jo‘natmaydi.

## Sinov

`npm test` qoidalarni tekshiradi. Integratsiya testi faqat bir martalik mahalliy bazada bajariladi. Bo‘sh test klasterida grant rolini yarating, PostgreSQL portini 56483 ga sozlang, postgres bazasiga schema.sql ni qo‘llang. Keyin `GRANT_TEST_DB=postgres://grant@127.0.0.1:56483/postgres node --test --test-force-exit`. Test sun’iy yozuvlar yaratadi va SMS xizmatini taqlid qiladi. Yakunda sinov klasterini ajrating.

## Rasmiy qabulgacha

- Asl logotip, nizom, Dastur, shartnoma, operator, taqvim va aloqa kanallarini tasdiqlash.
- Xavfsizlik va maxfiylik tekshiruvi, imtiyozlarni hudud va loyiha bo‘yicha cheklash, shaxsning noyob identifikatori, xodimlar boshqaruvi va tiklash jarayoni.
- Yopiq fayllar ombori, zararli fayllarni tekshirish, serverda besh betli PDF nazorati va to‘liq eksport.
- Ish kunlari, apellyatsiya muddatlari va qayta hisob, teng ball, majlis bayonnomasi, jadval, xarid, monitoring va yopish jarayonlarini yakunlash. Joriy reyestr shartnoma va bank hujjati raqamlarini saqlaydi.
- Ommaviy natijalarni e’lon qilishdan avval maxfiylik nazorati. Ishchi tizim uchun monitoring, zaxira va tiklash mashqi, haqiqiy qurilmalar, yuklama va TZdagi barcha 30 ta qabul sinovi zarur.

