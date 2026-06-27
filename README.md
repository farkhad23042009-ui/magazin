# OMBOR — omborxona boshqaruv tizimi

To'liq backend (Node.js + Express + SQLite) va frontend bitta papkada.
Barcha ma'lumotlar serverda (`data/ombor.db`) saqlanadi — istalgan qurilmadan
kirsangiz bir xil ma'lumotlarni ko'rasiz.

## Ishga tushirish

```bash
cd ombor-app
npm install
npm start
```

Brauzerda oching: http://localhost:3000

## Dastlabki kirish

Birinchi marta ishga tushirilganda terminalda quyidagi ma'lumotlar chiqadi:

```
Login:  admin
Parol:  ombor2026
```

Kirgandan keyin pastdagi **"🔑 Login/parolni o'zgartirish"** tugmasi orqali
o'zingizning login va parolingizni qo'ying. (Eski parol — joriy parol sifatida
yuqorida ko'rsatilgan `ombor2026`)

## Tuzilma

```
ombor-app/
├── server.js          — Express + SQLite + bcrypt backend
├── package.json       — bog'liqliklar
├── data/
│   └── ombor.db       — SQLite ma'lumotlar bazasi (avto yaratiladi)
├── public/
│   └── index.html     — frontend (barcha UI)
└── README.md
```

## API

- `POST /api/login` — `{username, password}` → cookie sessiya
- `POST /api/logout` — chiqish
- `GET  /api/me` — joriy foydalanuvchi
- `POST /api/change-credentials` — `{currentPassword, newUsername, newPhone, newPassword}`
- `GET  /api/kv/:key` — ma'lumot olish (mahsulotlar, faollik tarixi)
- `POST /api/kv/:key` — `{value}` — ma'lumot saqlash

## Xavfsizlik

- Parollar `bcrypt` bilan hash qilinadi
- Sessiya tokenlar `httpOnly` cookie da, 30 kun amal qiladi
- Barcha API endpoint lar (login dan tashqari) autentifikatsiya talab qiladi

## Portni o'zgartirish

```bash
PORT=8080 npm start
```

## Ma'lumotlarni zaxiralash

Faqat `data/ombor.db` faylini nusxa olib qo'ying — hammasi shu fayl ichida.
