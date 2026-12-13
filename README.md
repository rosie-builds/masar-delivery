# مسار — Masar Delivery

نظام شركة توصيل: تطبيق ويندوز للديسپاتشر (Electron + SQLite) + تطبيق مندوب للموبايل بيتربط عليه على نفس الشبكة.

A delivery-company operations system: a Windows dispatcher app (Electron + SQLite) and a driver app that talks to it over the LAN.

## اللي بيعمله / What it does

**تطبيق الويندوز (الديسپاتشر)**

- استلام أوردرات من تليفون / واتساب / إدخال يدوي: عميل، عنوان، محافظة ومنطقة، قيمة بضاعة، قيمة توصيل، تحصيل كاش أو مدفوع مقدمًا.
- لوحة توزيع (Kanban) بخمس حالات: جديد → مُوزّع → في الطريق → تم التسليم / فشل. سحب وإفلات لتغيير الحالة، وتوزيع على مندوب.
- شاشة مندوبين: الشيفت، الحِمل الحالي، كاش في الإيد، نسبة العمولة.
- تسوية حساب آخر اليوم لكل مندوب: كاش محصّل − عمولة − مصاريف وبنزين = المستحق للشركة، مع قفل التسوية وطباعة PDF.
- مصاريف وبنزين لكل مندوب مع تصدير CSV.
- تقارير: يوم بيوم، أداء كل مندوب، المحافظات والمناطق، مصادر الأوردرات، متوسط زمن التسليم — تصدير PDF وCSV.
- عربي/إنجليزي بضغطة، RTL مضبوط، وكل التقارير والفواتير بتطلع عربي صح.
- أوفلاين بالكامل؛ قاعدة بيانات SQLite حقيقية على الجهاز.

**تطبيق المندوب (موبايل)**

- دخول بكود المندوب + رقم سري.
- أوردراته الحالية واللي خلّصها النهاردة، مع اتصال مباشر وخريطة للعنوان.
- «استلمت الشحنة» → «سلّمت» (بمبلغ التحصيل) أو «مش قادر» (بسبب).
- حساب اليوم: كاش في الإيد، عمولة، تسليمات، ومصاريف.
- بيشتغل من المتصفح على نفس الواي فاي (`http://<ip>:7717/driver`) أو كـ APK أندرويد (Capacitor).

## التشغيل / Run

```bash
npm install
npm run build          # renderer
npm start              # build + open the app

cd driver-app && npm install && npm run build   # the driver bundle served at /driver
```

المتطلبات: Node 18+ (مش محتاج أي native modules — بيستخدم `node:sqlite` المدمج في Electron).

## السيرفر المحلي للمندوب / Driver server

التطبيق بيفتح سيرفر HTTP على البورت 7717 (قابل للتغيير من الإعدادات) وبايْن في شاشة **الإعدادات** رابط زي:

```
http://192.168.1.10:7717/driver
```

المندوب يفتح الرابط ده من موبايله (نفس الشبكة) أو يكتبه في تطبيق الأندرويد.

بيانات دخول المندوبين التجريبية: `DR-01` … `DR-06` / PIN `1234`.

## قاعدة البيانات / Database

`masar.db` في مجلد بيانات التطبيق (SQLite، WAL). الجداول: `orders`, `order_events`, `drivers`, `governorates`, `areas`, `settlements`, `expenses`, `settings`.

**قواعد مفروضة من الداتابيز نفسها (Triggers)** — مش من الشاشة:

| القاعدة | اللي بيمنعه |
| --- | --- |
| `trg_order_status_guard` | مفيش «تم التسليم» من غير مندوب، ولا تحصيل صفر لأوردر كاش، ومفيش رجوع لأوردر متسلّم أو ملغي. |
| `trg_order_driver_active` | مفيش توزيع على مندوب خارج الشيفت. |
| `trg_order_status_event` | كل تغيير حالة بيتسجل تلقائيًا في سجل الأوردر. |
| `trg_settlement_locked` | التسوية المقفولة مش بتتعدّل. |
| `trg_expense_after_settlement` | مفيش مصروف يتضاف على يوم اتقفل حسابه. |

أي عميل (الشاشة، تطبيق المندوب، أو `sqlite3` من التيرمنال) بياخد نفس الرفض.

## البناء للنشر / Build

- ويندوز: `.github/workflows/build-windows.yml` → Setup + Portable x64 exe (electron-builder).
- أندرويد: `.github/workflows/build-apk.yml` → `npx cap add android` + Gradle `assembleRelease` → APK واحد.

## لقطات الشاشة / Screenshots

في مجلد `screenshots/`:

| الملف | الشاشة |
| --- | --- |
| 01-dashboard-ar.png | لوحة التحكم |
| 02-orders-ar.png | الأوردرات والفلاتر |
| 03-new-order-ar.png | استلام أوردر جديد |
| 04-order-detail-ar.png | تفاصيل الأوردر وسجله |
| 05-board-ar.png | لوحة التوزيع |
| 06-drivers-ar.png | المندوبين |
| 07-settlement-ar.png | تسوية حساب مندوب |
| 08-expenses-ar.png | المصاريف والبنزين |
| 09-reports-ar.png | التقارير |
| 10-settings-pairing-ar.png | الإعدادات وربط الموبايل |
| 11-dashboard-en.png | الواجهة بالإنجليزي (LTR) |
| 12…15-driver-app-*.png | تطبيق المندوب: دخول، أوردرات، تسليم، حساب |
| 16-db-rule-offshift-driver.png | رفض الداتابيز: توزيع على مندوب خارج الشيفت |
| 17-db-rule-settled-day.png | رفض الداتابيز: مصروف على يوم مقفول |

## اختبار آلي / Automated click-through test

`test/drive.js` (ويندوز) و`test/driver-app.js` (الموبايل) بيفتحوا التطبيق الحقيقي، يضغطوا على الشاشات، ينفذوا أوردر وتسوية وتصدير PDF/CSV، ويصوّروا الشاشات. محتاجين `puppeteer-core` + Electron مع `--remote-debugging-port`.
