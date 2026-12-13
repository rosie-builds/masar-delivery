'use strict';
const db = require('./db');

const GOVS = [
  [1, 'القاهرة', 'Cairo', 35, 1],
  [2, 'الجيزة', 'Giza', 40, 2],
  [3, 'الإسكندرية', 'Alexandria', 45, 3],
  [4, 'الدقهلية', 'Dakahlia', 50, 4],
  [5, 'الشرقية', 'Sharqia', 50, 5],
  [6, 'القليوبية', 'Qalyubia', 45, 6],
  [7, 'أسيوط', 'Assiut', 60, 7],
  [8, 'المنيا', 'Minya', 60, 8]
];

const AREAS = [
  [1, 1, 'مدينة نصر', 'Nasr City'], [2, 1, 'المعادي', 'Maadi'],
  [3, 1, 'مصر الجديدة', 'Heliopolis'], [4, 1, 'وسط البلد', 'Downtown'],
  [5, 1, 'التجمع الخامس', 'Fifth Settlement'],
  [6, 2, 'المهندسين', 'Mohandessin'], [7, 2, 'الدقي', 'Dokki'],
  [8, 2, '6 أكتوبر', '6th of October'], [9, 2, 'الشيخ زايد', 'Sheikh Zayed'],
  [10, 3, 'سموحة', 'Smouha'], [11, 3, 'العجمي', 'Agami'],
  [12, 4, 'المنصورة', 'Mansoura'], [13, 4, 'ميت غمر', 'Mit Ghamr'],
  [14, 5, 'الزقازيق', 'Zagazig'], [15, 6, 'بنها', 'Banha'],
  [16, 6, 'شبرا الخيمة', 'Shubra El Kheima'], [17, 7, 'أسيوط الجديدة', 'New Assiut'],
  [18, 8, 'المنيا', 'Minya City']
];

const DRIVERS = [
  ['DR-01', '1234', 'كريم عبد الله', 'Karim Abdallah', '01001234567', 'motorcycle', 1, 1, 'active', 5, '2024-03-11'],
  ['DR-02', '1234', 'مصطفى سيد', 'Mostafa Sayed', '01109876543', 'motorcycle', 2, 6, 'active', 5, '2024-06-02'],
  ['DR-03', '1234', 'أحمد فتحي', 'Ahmed Fathy', '01223456789', 'pickup', 1, 2, 'active', 6, '2024-01-20'],
  ['DR-04', '1234', 'محمود حسن', 'Mahmoud Hassan', '01098765432', 'motorcycle', 3, 10, 'active', 5, '2025-02-14'],
  ['DR-05', '1234', 'عمرو جمال', 'Amr Gamal', '01144556677', 'motorcycle', 2, 8, 'off', 5, '2025-05-09'],
  ['DR-06', '1234', 'هشام رشاد', 'Hesham Rashad', '01277889900', 'van', 4, 12, 'active', 5, '2025-08-30']
];

const CUSTOMERS = [
  ['أحمد سمير', '01001112233'], ['منى عبد الرحمن', '01102223344'],
  ['شركة النور للتجارة', '01003334455'], ['د. هالة فؤاد', '01204445566'],
  ['سارة إبراهيم', '01505556677'], ['محمد الشريف', '01006667788'],
  ['بوتيك لمسة', '01107778899'], ['خالد منصور', '01208889900'],
  ['نورهان عادل', '01009990011'], ['صيدلية الرحمة', '01110001122'],
  ['عمرو زكي', '01221112233'], ['ياسمين طارق', '01532223344'],
  ['مطعم بيت الكشري', '01043334455'], ['حسام الدين', '01154445566'],
  ['إيمان صلاح', '01265556677'], ['توكيل الأمانة', '01076667788'],
  ['مصطفى كامل', '01187778899'], ['دعاء محمود', '01298889900'],
  ['رضا الجمل', '01019990011'], ['فرح أحمد', '01120001122']
];

const ITEMS = [
  ['٢ تيشيرت قطن + بنطلون', 480], ['ساعة يد جلد', 1250], ['طقم مفارش سرير', 690],
  ['٣ عبوات عسل', 340], ['حقيبة لابتوب', 890], ['جزمة رياضية', 1150],
  ['مستحضرات عناية (٤ قطع)', 520], ['مفروشات صالون', 2400],
  ['فستان سواريه', 3100], ['سماعة بلوتوث', 760], ['كوليكشن أواني', 1580],
  ['٣ برفانات', 990], ['كتب تعليمية', 260], ['أدوية شهرية', 410],
  ['بوكيه ورد + شوكولاتة', 560], ['شاحن سريع + كابل', 320]
];

const ADDRESSES = [
  '٧ شارع عباس العقاد، الدور ٣، شقة ١٢', '١٤ شارع ٩، المعادي، بجوار المترو',
  '٢٥ شارع بغداد، مصر الجديدة', 'برج النيل، كورنيش النيل، الدور ٨',
  'كومباوند بالم هيلز، فيلا ٢٢', '١٠ شارع جامعة الدول، المهندسين',
  '٣ شارع التحرير، الدقي، الدور ٢', 'الحي الأول، 6 أكتوبر، عمارة ٤٥',
  'بيفرلي هيلز، الشيخ زايد، فيلا ١٨', '٦ شارع فوزي معاذ، سموحة',
  'طريق الإسكندرية الزراعي، كوبري العجمي', '٢٢ شارع الجيش، المنصورة',
  'شارع بورسعيد، ميت غمر', '٨ شارع سعد زغلول، الزقازيق',
  '٥ شارع فريد ندا، بنها', '١٢ شارع أحمد عرابي، شبرا الخيمة',
  'الحي السادس، أسيوط الجديدة', '١٠ شارع الجمهورية، المنيا'
];

// deterministic pseudo random
let s = 20261213;
function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
function pad(n) { return String(n).padStart(2, '0'); }
function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
function dayStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

function seedIfEmpty() {
  const count = db.one('SELECT COUNT(*) AS n FROM governorates');
  if (count && count.n > 0) return false;

  db.tx(() => {
    for (const g of GOVS) db.run('INSERT INTO governorates (id,name_ar,name_en,default_fee,sort) VALUES (?,?,?,?,?)', g);
    for (const a of AREAS) db.run('INSERT INTO areas (id,gov_id,name_ar,name_en) VALUES (?,?,?,?)', a);
    for (const d of DRIVERS) db.run('INSERT INTO drivers (code,pin,name,name_en,phone,vehicle,gov_id,area_id,status,commission_rate,hired_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', d);

    const settings = {
      company_name: 'مسار للتوصيل', company_name_en: 'Masar Delivery',
      currency: 'EGP', default_fee: '40', api_port: '7717', lang: 'ar',
      phone: '0223456789', address: '١٢ شارع الجيزة، المهندسين، الجيزة',
      driver_pin_required: '1'
    };
    for (const [k, v] of Object.entries(settings)) db.run('INSERT INTO settings (key,value) VALUES (?,?)', [k, v]);

    // ---- orders across the last 13 days ----
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let seq = 1000;
    const drivers = db.all('SELECT id,status,gov_id FROM drivers');
    const activeDrivers = drivers.filter(d => d.status === 'active');

    for (let dayOffset = 12; dayOffset >= 0; dayOffset--) {
      const base = new Date(today.getTime() - dayOffset * 86400000);
      const perDay = dayOffset === 0 ? 11 : 5 + Math.floor(rnd() * 6);
      for (let i = 0; i < perDay; i++) {
        seq++;
        const [cust, phone] = pick(CUSTOMERS);
        const area = pick(AREAS);
        const govId = area[1];
        const gov = GOVS.find(g => g[0] === govId);
        const [itemsText, itemsTotal] = pick(ITEMS);
        const fee = gov[3] + (rnd() > 0.7 ? 10 : 0);
        const source = pick(['phone', 'phone', 'whatsapp', 'whatsapp', 'manual']);
        const prepaid = rnd() > 0.88;
        let created = new Date(base.getTime() + (8 + Math.floor(rnd() * 11)) * 3600000 + Math.floor(rnd() * 59) * 60000);
        const nowMs = Date.now();
        if (created.getTime() > nowMs - 25 * 60000) created = new Date(nowMs - (25 + Math.floor(rnd() * 55)) * 60000);
        const cod = prepaid ? 0 : Math.round(itemsTotal + fee);

        let status, driverId = null, assignedAt = null, pickedAt = null, deliveredAt = null, failedAt = null, collected = 0, failReason = null;
        const r = rnd();

        if (dayOffset === 0) {
          // spread today's live work across the first four drivers so every one has a real queue
          const drvId = activeDrivers[((i - 3) % 4 + 4) % 4].id;
          if (i < 3) status = 'new';
          else if (i < 5) { status = 'assigned'; driverId = drvId; }
          else if (i < 7) { status = 'out_for_delivery'; driverId = drvId; }
          else if (i < 10) { status = 'delivered'; driverId = drvId; collected = cod; }
          else { status = 'failed'; driverId = drvId; failReason = 'العميل مش بيرد'; }
        } else if (r > 0.9) {
          status = 'cancelled';
        } else if (r > 0.82) {
          status = 'failed'; driverId = pick(activeDrivers).id; failReason = pick(['العميل رفض الاستلام', 'العنوان غلط', 'مش بيرد على التليفون', 'طلب إلغاء بعد الخروج']);
        } else {
          status = 'delivered'; driverId = pick(activeDrivers).id; collected = cod;
        }

        if (driverId) assignedAt = fmt(new Date(created.getTime() + 12 * 60000));
        if (status === 'out_for_delivery') pickedAt = fmt(new Date(created.getTime() + 40 * 60000));
        if (status === 'delivered') {
          const pickT = created.getTime() + 35 * 60000;
          let delT = created.getTime() + (70 + Math.floor(rnd() * 120)) * 60000;
          if (delT > Date.now() - 3 * 60000) delT = Date.now() - (3 + Math.floor(rnd() * 25)) * 60000;
          pickedAt = fmt(new Date(Math.min(pickT, delT - 10 * 60000)));
          deliveredAt = fmt(new Date(delT));
        }
        if (status === 'failed') {
          pickedAt = fmt(new Date(created.getTime() + 30 * 60000));
          failedAt = fmt(new Date(created.getTime() + (80 + Math.floor(rnd() * 90)) * 60000));
        }

        db.run(`INSERT INTO orders (code,source,status,customer_name,customer_phone,gov_id,area_id,address,notes,items_text,items_total,delivery_fee,payment_method,cod_amount,collected_amount,driver_id,priority,created_at,assigned_at,picked_at,delivered_at,failed_at,fail_reason)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
          'ORD-' + seq, source, status, cust, phone, govId, area[0], pick(ADDRESSES),
          rnd() > 0.75 ? 'الاتصال قبل الوصول' : null, itemsText, itemsTotal, fee,
          prepaid ? 'prepaid' : 'cod', cod, collected, driverId, rnd() > 0.88 ? 1 : 0,
          fmt(created), assignedAt, pickedAt, deliveredAt, failedAt, failReason
        ]);
        const id = db.one('SELECT last_insert_rowid() AS id').id;
        db.run('INSERT INTO order_events (order_id,type,note,actor,created_at) VALUES (?,?,?,?,?)', [id, 'new', 'استلام أوردر من ' + source, 'dispatcher', fmt(created)]);
        if (assignedAt) db.run('INSERT INTO order_events (order_id,type,note,actor,created_at) VALUES (?,?,?,?,?)', [id, 'assigned', 'توزيع على مندوب', 'dispatcher', assignedAt]);
        if (pickedAt) db.run('INSERT INTO order_events (order_id,type,note,actor,created_at) VALUES (?,?,?,?,?)', [id, 'out_for_delivery', 'المندوب استلم الشحنة', 'driver', pickedAt]);
        if (deliveredAt) db.run('INSERT INTO order_events (order_id,type,note,actor,created_at) VALUES (?,?,?,?,?)', [id, 'delivered', 'تم التسليم وتحصيل ' + collected + ' ج.م', 'driver', deliveredAt]);
        if (failedAt) db.run('INSERT INTO order_events (order_id,type,note,actor,created_at) VALUES (?,?,?,?,?)', [id, 'failed', failReason, 'driver', failedAt]);
      }
    }

    // ---- expenses ----
    for (let dayOffset = 9; dayOffset >= 0; dayOffset--) {
      const d = new Date(today.getTime() - dayOffset * 86400000);
      for (const drv of [1, 2, 3, 4, 6]) {
        if (rnd() > 0.55) {
          db.run('INSERT INTO expenses (driver_id,kind,amount,note,spent_at) VALUES (?,?,?,?,?)', [drv, 'fuel', 120 + Math.floor(rnd() * 8) * 10, 'بنزين', dayStr(d)]);
        }
        if (rnd() > 0.85) {
          db.run('INSERT INTO expenses (driver_id,kind,amount,note,spent_at) VALUES (?,?,?,?,?)', [drv, 'other', 25 + Math.floor(rnd() * 5) * 5, 'باركينج / رسوم', dayStr(d)]);
        }
      }
    }

    // ---- one closed settlement per driver for yesterday ----
    const y = new Date(today.getTime() - 86400000);
    for (const drv of [1, 2, 3]) {
      const rows = db.one("SELECT COUNT(*) AS n, IFNULL(SUM(collected_amount),0) AS cod, IFNULL(SUM(delivery_fee),0) AS fees FROM orders WHERE driver_id = ? AND status = 'delivered' AND date(delivered_at) = ?", [drv, dayStr(y)]);
      const exp = db.one("SELECT IFNULL(SUM(amount),0) AS total FROM expenses WHERE driver_id = ? AND spent_at = ?", [drv, dayStr(y)]);
      const rate = db.one('SELECT commission_rate FROM drivers WHERE id = ?', [drv]).commission_rate;
      const commission = Math.round(rows.fees * rate) / 100;
      const net = Math.round((rows.cod - commission - exp.total) * 100) / 100;
      db.run('INSERT INTO settlements (driver_id,day,orders_delivered,cod_collected,fees_total,expenses_total,commission,net_due,status,closed_at,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [drv, dayStr(y), rows.n, rows.cod, rows.fees, exp.total, commission, net, 'closed', fmt(new Date(y.getTime() + 20 * 3600000)), 'تسوية يومية معتمدة']);
    }
  });
  return true;
}

module.exports = { seedIfEmpty };
