/* =====================================================
   app.js — لوحة إدارة المنيو (مطعم نايس)
   - يعمل في المتصفح فقط (يحتاج document)
   - للتشغيل: افتح index.html بـ Live Server، ولا تشغّل app.js بـ Node
   - نفس الـ API ونفس أسماء المتغيرات القديمة
   ===================================================== */
(function () {
  'use strict';

  // حماية: إذا شُغّل الملف خارج المتصفح (مثلاً Node / Code Runner) لا ينهار بخطأ document
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    console.error('app.js يعمل داخل المتصفح فقط. افتح index.html بـ Live Server.');
    return;
  }

  // كل شيء يبدأ بعد تحميل الصفحة بالكامل
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  function init() {

    /* ---------- الإعدادات والحالة ---------- */
    var API = 'https://fair-dill-431894.hostingersite.com/webhook/menu-admin';  // رابط الـ webhook (لا تغيّره)
    var CURRENCY = 'شيكل';     // العملة المعروضة (غيّرها حسب المطعم)

    var password = '';         // كلمة السر المدخلة
    var items = [];            // قائمة الأصناف
    var filter = 'all';        // all | on | off
    var demo = false;          // وضع المعاينة التجريبية
    var editingId = null;      // null = إضافة، غير ذلك = تعديل
    var deletingId = null;     // الصنف المنتظر تأكيد حذفه
    var reportDays = 1;        // فترة التقرير: 1 / 7 / 30 يوم

    var STATUS_AR = { 'new': 'جديد', accepted: 'مقبول', preparing: 'قيد التحضير',
                      delivering: 'بالتوصيل', done: 'منجز', cancelled: 'ملغي' };

    /* ---------- أدوات مساعدة ---------- */
    function $(id) { return document.getElementById(id); }

    // إنشاء عنصر بأمان (textContent يمنع حقن الأكواد)
    function el(tag, cls, text) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined) e.textContent = text;
      return e;
    }

    function fmtPrice(p) {
      var n = Number(p) || 0;
      return (n % 1 === 0 ? String(n) : n.toFixed(2));
    }

    /* ---------- الإشعارات (Toast) ---------- */
    function toast(text, type) {
      var t = el('div', 'toast ' + (type === 'err' ? 'err' : 'ok'), text);
      $('toasts').appendChild(t);
      setTimeout(function () {
        t.classList.add('out');
        setTimeout(function () { t.remove(); }, 260);
      }, 2800);
    }

    /* ---------- حالة الاتصال ---------- */
    function setStatus(state) {
      var dot = $('statusDot'), txt = $('statusText');
      if (state === 'online')       { dot.style.background = '#10B981'; dot.style.color = '#10B981'; txt.textContent = 'متصل'; }
      else if (state === 'offline') { dot.style.background = '#ef4444'; dot.style.color = '#ef4444'; txt.textContent = 'غير متصل'; }
      else                          { dot.style.background = '#f59e0b'; dot.style.color = '#f59e0b'; txt.textContent = 'تجريبي'; }
    }

    /* ---------- الاتصال بالسيرفر ---------- */
    function call(body) {
      if (demo) return demoCall(body);
      body.password = password;
      return fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) { return r.json(); })
        .then(function (d) { setStatus('online'); return d; })
        .catch(function (e) { setStatus('offline'); throw e; });
    }

    /* ---------- سيرفر وهمي للمعاينة (بيانات مؤقتة بالذاكرة) ---------- */
    var demoData = [
      { id: 'd1', category: 'حلويات',   name: 'بان كيك',       description: 'مع شوكولاتة وفواكه', price: 13, available: true },
      { id: 'd2', category: 'حلويات',   name: 'كنافة نابلسية', description: '',                   price: 10, available: true },
      { id: 'd3', category: 'حلويات',   name: 'وافل بلجيكي',   description: '',                   price: 15, available: false },
      { id: 'd4', category: 'سندويشات', name: 'برجر دجاج',     description: 'مع بطاطا',           price: 13, available: true },
      { id: 'd5', category: 'سندويشات', name: 'برجر لحمة',     description: 'لحم بقري 150غ',      price: 15, available: true },
      { id: 'd6', category: 'مشروبات',  name: 'عصير برتقال',   description: 'طازج',               price: 7,  available: true }
    ];

    function demoCall(body) {
      return new Promise(function (resolve) {
        setTimeout(function () {
          if (body.action === 'list') return resolve({ ok: true, items: demoData.slice() });
          if (body.action === 'report') {
            return resolve({ ok: true, days: body.days,
              summary: { orders: 18, sales: 262, avg: 14.5, cancelled: 2 },
              top: [ { name: 'برجر دجاج', qty: 14, sales: 182 }, { name: 'بان كيك', qty: 9, sales: 117 },
                     { name: 'وافل بلجيكي', qty: 6, sales: 90 }, { name: 'عصير برتقال', qty: 5, sales: 35 } ],
              recent: [ { order_no: 112, customer_name: 'أحمد', total: 28, status: 'preparing', created_at: new Date().toISOString() },
                        { order_no: 111, customer_name: 'سارة', total: 15, status: 'done',      created_at: new Date().toISOString() },
                        { order_no: 110, customer_name: 'خالد', total: 13, status: 'cancelled', created_at: new Date().toISOString() } ] });
          }
          if (body.action === 'settings_get') {
            return resolve({ ok: true,
              hours: [0,1,2,3,4,5,6].map(function (d) {
                return { id: 'h' + d, day_of_week: d, is_open: d !== 5, open_time: d !== 5 ? '08:00:00' : null, close_time: d !== 5 ? '22:00:00' : null }; }),
              zones: [ { id: 'z1', code: 'internal', name: 'توصيل داخل خان يونس', fee: 15, min_order: 0, is_delivery: true, active: true },
                       { id: 'z2', code: 'external', name: 'توصيل خارج خان يونس', fee: 28, min_order: 0, is_delivery: true, active: true } ] });
          }
          if (body.action === 'hours_save' || body.action === 'zone_update') return resolve({ ok: true });
          if (body.action === 'add') {
            var n = Object.assign({ id: 'd' + Date.now() }, body.item);
            demoData.push(n);
            return resolve({ ok: true, item: n });
          }
          var idx = demoData.findIndex(function (x) { return x.id === body.id; });
          if (idx < 0) return resolve({ ok: false, error: 'الصنف غير موجود' });
          if (body.action === 'update') { Object.assign(demoData[idx], body.fields); return resolve({ ok: true, item: demoData[idx] }); }
          if (body.action === 'delete') { demoData.splice(idx, 1); return resolve({ ok: true }); }
          resolve({ ok: false, error: 'عملية غير معروفة' });
        }, 150);
      });
    }

    /* ---------- تسجيل الدخول والخروج ---------- */
    function showApp() {
      $('login').classList.add('hidden');
      $('app').classList.remove('hidden');
      render();
    }

    function doLogin() {
      password = $('pw').value;
      $('loginErr').textContent = '';
      call({ action: 'list' }).then(function (d) {
        if (d && d.ok) {
          try { sessionStorage.setItem('mp', password); } catch (e) {}
          items = d.items || [];
          showApp();
        } else {
          $('loginErr').textContent = (d && d.error) || 'خطأ';
        }
      }).catch(function () {
        $('loginErr').textContent = 'تعذّر الاتصال بالسيرفر';
      });
    }

    function startDemo() {
      demo = true;
      setStatus('demo');
      call({ action: 'list' }).then(function (d) { items = d.items; showApp(); });
    }

    function logout() {
      try { sessionStorage.removeItem('mp'); } catch (e) {}
      location.reload();
    }

    /* ---------- جلب القائمة ---------- */
    function reload() {
      return call({ action: 'list' }).then(function (d) {
        if (d && d.ok) { items = d.items || []; render(); }
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); });
    }

    /* ---------- العمليات: تعديل / توفر / إضافة / حذف ---------- */
    function update(id, fields, okMsg) {
      return call({ action: 'update', id: id, fields: fields }).then(function (d) {
        if (d && d.ok) toast(okMsg || 'تم الحفظ ✅');
        else toast((d && d.error) || 'فشل الحفظ', 'err');
        return reload();
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); return reload(); });
    }

    // تبديل التوفر بضغطة واحدة (يتغيّر فوراً ثم يُحفظ)
    function toggleAvail(it) {
      it.available = !it.available;
      render();
      update(it.id, { available: it.available }, it.available ? 'رجع متوفر ✅' : 'تم تعليمه: نفذت الكمية');
    }

    function addItem(item) {
      return call({ action: 'add', item: item }).then(function (d) {
        if (d && d.ok) { toast('تمت الإضافة ✅'); closeModal(); return reload(); }
        toast((d && d.error) || 'فشلت الإضافة', 'err');
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); });
    }

    function deleteItem(id) {
      return call({ action: 'delete', id: id }).then(function (d) {
        if (d && d.ok) { toast('تم حذف الصنف 🗑'); return reload(); }
        var msg = (d && d.error) || 'فشل الحذف';
        if (msg === 'عملية غير معروفة') msg = 'الحذف غير مفعّل بالسيرفر — استخدم زر "نفذت الكمية"';
        toast(msg, 'err');
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); });
    }

    /* ---------- نافذة الإضافة / التعديل ---------- */
    function openModal(it) {
      editingId = it ? it.id : null;
      $('modalTitle').textContent = it ? 'تعديل الصنف' : 'إضافة صنف';
      $('fName').value  = it ? it.name : '';
      $('fPrice').value = it ? it.price : '';
      $('fCat').value   = it ? (it.category || '') : '';
      $('fDesc').value  = it ? (it.description || '') : '';
      $('modal').classList.remove('hidden');
      setTimeout(function () { $('fName').focus(); }, 60);
    }

    function closeModal() { $('modal').classList.add('hidden'); editingId = null; }

    function saveModal() {
      var name = $('fName').value.trim();
      var price = parseFloat($('fPrice').value);
      if (!name) { toast('اكتب اسم الصنف', 'err'); return; }
      if (isNaN(price) || price < 0) { toast('اكتب سعراً صحيحاً', 'err'); return; }
      var cat = $('fCat').value.trim();
      var desc = $('fDesc').value.trim();

      if (editingId) {
        update(editingId, { name: name, price: price, category: cat, description: desc }, 'تم تعديل الصنف ✅')
          .then(closeModal);
      } else {
        addItem({ name: name, price: price, category: cat, description: desc, available: true });
      }
    }

    /* ---------- نافذة تأكيد الحذف ---------- */
    function askDelete(it) {
      deletingId = it.id;
      $('confirmName').textContent = it.name;
      $('confirm').classList.remove('hidden');
    }
    function closeConfirm() { $('confirm').classList.add('hidden'); deletingId = null; }

    /* ---------- رسم بطاقات الأصناف ---------- */
    function render() {
      var q = $('search').value.trim();
      var grid = $('grid');
      grid.innerHTML = '';

      // عدّادات التصفية
      var on = items.filter(function (i) { return i.available; }).length;
      $('cAll').textContent = items.length;
      $('cOn').textContent = on;
      $('cOff').textContent = items.length - on;

      // اقتراحات التصنيفات في نافذة الإضافة
      var dl = $('catList'); dl.innerHTML = '';
      var seen = {};
      items.forEach(function (i) {
        if (i.category && !seen[i.category]) {
          seen[i.category] = 1;
          var o = document.createElement('option'); o.value = i.category; dl.appendChild(o);
        }
      });

      var shown = items.filter(function (i) {
        if (filter === 'on' && !i.available) return false;
        if (filter === 'off' && i.available) return false;
        if (q && (i.name || '').indexOf(q) === -1) return false;
        return true;
      });

      shown.forEach(function (it, n) {
        var card = el('div', 'glass card' + (it.available ? '' : ' off'));
        card.style.animationDelay = Math.min(n * 30, 300) + 'ms';   // ظهور متتابع ناعم

        var top = el('div', 'flex items-start justify-between gap-2');
        top.appendChild(el('h3', 'text-xl font-extrabold leading-snug', it.name));
        top.appendChild(el('span', 'tag', it.category || 'بدون تصنيف'));
        card.appendChild(top);

        if (it.description) card.appendChild(el('p', 'muted text-sm mt-1', it.description));

        var price = el('div', 'price', fmtPrice(it.price));
        price.appendChild(el('small', '', CURRENCY));
        card.appendChild(price);

        // مفتاح التوفر
        var avRow = el('div', 'mt-4 flex items-center justify-between gap-3');
        avRow.appendChild(el('span', 'font-bold ' + (it.available ? 'ok-text' : 'bad-text'),
                             it.available ? 'متوفر' : 'نفذت الكمية'));
        var sw = el('button', 'switch');
        sw.setAttribute('role', 'switch');
        sw.setAttribute('aria-checked', it.available ? 'true' : 'false');
        sw.setAttribute('aria-label', 'تبديل التوفر');
        sw.onclick = function () { toggleAvail(it); };
        avRow.appendChild(sw);
        card.appendChild(avRow);

        // تعديل / حذف
        var acts = el('div', 'mt-4 grid grid-cols-2 gap-2');
        var eb = el('button', 'btn btn-ghost btn-sm', '✏️ تعديل');
        eb.onclick = function () { openModal(it); };
        var db = el('button', 'btn btn-danger-ghost btn-sm', '🗑 حذف');
        db.onclick = function () { askDelete(it); };
        acts.appendChild(eb); acts.appendChild(db);
        card.appendChild(acts);

        grid.appendChild(card);
      });

      $('empty').classList.toggle('hidden', shown.length > 0);
    }

    /* ---------- التبويبات + التقارير ---------- */
    function showTab(name) {
      $('tabs').setAttribute('data-active', name);          // يحرّك المؤشر المنزلق
      ['menu', 'report', 'settings'].forEach(function (n) {
        var id = n.charAt(0).toUpperCase() + n.slice(1);
        $('tab' + id).classList.toggle('tab-active', n === name);
        $('view' + id).classList.toggle('hidden', n !== name);
      });
      if (name === 'report') loadReport();
      if (name === 'settings') loadSettings();
    }

    function loadReport() {
      call({ action: 'report', days: reportDays }).then(function (d) {
        if (d && d.ok) renderReport(d);
        else toast((d && d.error) || 'فشل تحميل التقرير', 'err');
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); });
    }

    function renderReport(d) {
      var s = d.summary || {};
      $('kOrders').textContent = s.orders || 0;
      $('kSales').textContent  = fmtPrice(s.sales || 0) + ' ' + CURRENCY;
      $('kAvg').textContent    = fmtPrice(Math.round((s.avg || 0) * 100) / 100) + ' ' + CURRENCY;
      $('kCancel').textContent = s.cancelled || 0;

      // أكثر الأصناف مبيعاً
      var tl = $('topList'); tl.innerHTML = '';
      var top = d.top || [];
      var max = top.length ? top[0].qty : 1;
      if (!top.length) tl.appendChild(el('p', 'muted', 'لا توجد بيانات'));
      top.forEach(function (t, i) {
        var row = el('div');
        var line = el('div', 'flex justify-between font-bold');
        line.appendChild(el('span', '', (i + 1) + '. ' + t.name));
        line.appendChild(el('span', 'muted', t.qty + ' ×'));
        row.appendChild(line);
        var bar = el('div', 'bar mt-1'); var fill = document.createElement('i');
        fill.style.width = '0%';
        bar.appendChild(fill); row.appendChild(bar);
        tl.appendChild(row);
        setTimeout(function () { fill.style.width = Math.max(4, Math.round(t.qty / max * 100)) + '%'; }, 30);
      });

      // آخر الطلبات
      var rl = $('recentList'); rl.innerHTML = '';
      var rec = d.recent || [];
      if (!rec.length) rl.appendChild(el('p', 'muted', 'لا توجد طلبات'));
      rec.forEach(function (o) {
        var row = el('div', 'order-row');
        var left = el('div');
        left.appendChild(el('div', 'font-bold', '#' + o.order_no + ' · ' + (o.customer_name || 'زبون')));
        var tm = '';
        try { tm = new Date(o.created_at).toLocaleString('ar', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }); } catch (e) {}
        left.appendChild(el('div', 'muted text-xs', tm));
        row.appendChild(left);
        var right = el('div', 'flex items-center gap-2');
        right.appendChild(el('span', 'font-bold', fmtPrice(o.total) + ' ' + CURRENCY));
        right.appendChild(el('span', 'badge s-' + o.status, STATUS_AR[o.status] || o.status));
        row.appendChild(right);
        rl.appendChild(row);
      });
    }

    /* ---------- الإعدادات: ساعات العمل ومناطق التوصيل ---------- */
    var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];  // 0 = الأحد
    var hoursState = [];       // نسخة العمل من جدول الدوام

    function loadSettings() {
      call({ action: 'settings_get' }).then(function (d) {
        if (d && d.ok) renderSettings(d);
        else toast((d && d.error) || 'فشل تحميل الإعدادات', 'err');
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); });
    }

    // مفتاح تبديل صغير
    function makeSwitch(on, onChange) {
      var sw = el('button', 'switch switch-sm');
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
      sw.onclick = function () {
        var v = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', v ? 'true' : 'false');
        onChange(v);
      };
      return sw;
    }

    function timeInput(val, onChange) {
      var i = el('input', 'field');
      i.type = 'time'; i.value = val;
      i.onchange = function () { onChange(i.value); };
      return i;
    }

    function renderSettings(d) {
      // --- ساعات العمل ---
      hoursState = (d.hours || []).map(function (h) {
        return { id: h.id, day: h.day_of_week, is_open: !!h.is_open,
                 open: (h.open_time || '08:00').slice(0, 5), close: (h.close_time || '22:00').slice(0, 5) };
      });
      var hl = $('hoursList'); hl.innerHTML = '';
      hoursState.forEach(function (h) {
        var row = el('div', 'hour-row');
        row.appendChild(el('div', 'hour-day', DAYS[h.day] || ('يوم ' + h.day)));
        var times = el('div', 'hour-times');

        function drawTimes() {
          times.innerHTML = '';
          if (!h.is_open) { times.appendChild(el('span', 'hour-closed', 'مغلق')); return; }
          times.appendChild(el('span', 'muted text-sm', 'من'));
          times.appendChild(timeInput(h.open, function (v) { h.open = v; }));
          times.appendChild(el('span', 'muted text-sm', 'إلى'));
          times.appendChild(timeInput(h.close, function (v) { h.close = v; }));
        }
        row.appendChild(makeSwitch(h.is_open, function (v) { h.is_open = v; drawTimes(); }));
        drawTimes();
        row.appendChild(times);
        hl.appendChild(row);
      });

      // --- مناطق التوصيل ---
      var zl = $('zonesList'); zl.innerHTML = '';
      (d.zones || []).forEach(function (z) {
        var st = { name: z.name, fee: z.fee, min_order: z.min_order, active: !!z.active };
        var box = el('div', 'zone' + (st.active ? '' : ' off'));

        var nm = el('input', 'field mb-3'); nm.value = st.name;
        nm.oninput = function () { st.name = nm.value; };
        box.appendChild(nm);

        if (z.is_delivery) {
          var g = el('div', 'grid grid-cols-2 gap-3 mb-3');
          var f1 = el('div'); f1.appendChild(el('label', 'lbl', 'رسوم التوصيل (' + CURRENCY + ')'));
          var fee = el('input', 'field'); fee.type = 'number'; fee.min = '0'; fee.step = '0.5'; fee.value = st.fee;
          fee.oninput = function () { st.fee = fee.value; };
          f1.appendChild(fee);
          var f2 = el('div'); f2.appendChild(el('label', 'lbl', 'حد أدنى للطلب'));
          var mn = el('input', 'field'); mn.type = 'number'; mn.min = '0'; mn.step = '0.5'; mn.value = st.min_order;
          mn.oninput = function () { st.min_order = mn.value; };
          f2.appendChild(mn);
          g.appendChild(f1); g.appendChild(f2);
          box.appendChild(g);
        } else {
          box.appendChild(el('p', 'muted text-sm mb-3', 'استلام من المطعم (بدون رسوم)'));
        }

        var foot = el('div', 'flex items-center justify-between gap-3');
        var lab = el('span', 'font-bold ' + (st.active ? 'ok-text' : 'bad-text'), st.active ? 'فعّالة' : 'موقوفة');
        foot.appendChild(lab);
        foot.appendChild(makeSwitch(st.active, function (v) {
          st.active = v; lab.textContent = v ? 'فعّالة' : 'موقوفة';
          lab.className = 'font-bold ' + (v ? 'ok-text' : 'bad-text');
          box.classList.toggle('off', !v);
        }));
        box.appendChild(foot);

        var sv = el('button', 'btn btn-green btn-sm w-full mt-3', 'حفظ المنطقة');
        sv.onclick = function () { saveZone(z, st); };
        box.appendChild(sv);
        zl.appendChild(box);
      });
    }

    function saveHours() {
      var rows = hoursState.map(function (h) {
        return { id: h.id, is_open: h.is_open, open_time: h.open, close_time: h.close };
      });
      var bad = hoursState.some(function (h) { return h.is_open && h.open >= h.close; });
      if (bad) { toast('وقت الإغلاق لازم يكون بعد وقت الفتح', 'err'); return; }
      call({ action: 'hours_save', hours: rows }).then(function (d) {
        toast(d && d.ok ? 'تم حفظ الدوام ✅' : ((d && d.error) || 'فشل الحفظ'), d && d.ok ? 'ok' : 'err');
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); });
    }

    function saveZone(z, st) {
      var fields = { name: st.name, active: st.active };
      if (z.is_delivery) { fields.fee = Number(st.fee); fields.min_order = Number(st.min_order); }
      call({ action: 'zone_update', id: z.id, fields: fields }).then(function (d) {
        toast(d && d.ok ? 'تم حفظ المنطقة ✅' : ((d && d.error) || 'فشل الحفظ'), d && d.ok ? 'ok' : 'err');
      }).catch(function () { toast('تعذّر الاتصال بالسيرفر', 'err'); });
    }

    /* ---------- الوضع الليلي / النهاري (الافتراضي: ليلي) ---------- */
    function applyTheme(dark) {
      document.documentElement.classList.toggle('dark', dark);
      $('themeBtn').textContent = dark ? '☀️' : '🌙';
      try { localStorage.setItem('dark', dark ? '1' : '0'); } catch (e) {}
    }

    /* ---------- ربط الأحداث ---------- */
    $('loginBtn').onclick = doLogin;
    $('demoBtn').onclick = startDemo;
    $('pw').onkeydown = function (e) { if (e.key === 'Enter') doLogin(); };
    $('pwToggle').onclick = function () { var p = $('pw'); p.type = p.type === 'password' ? 'text' : 'password'; };
    $('logoutBtn').onclick = logout;
    $('themeBtn').onclick = function () { applyTheme(!document.documentElement.classList.contains('dark')); };

    $('search').oninput = render;                       // بحث فوري أثناء الكتابة
    $('addBtn').onclick = function () { openModal(null); };

    $('filters').onclick = function (e) {
      var b = e.target.closest('[data-filter]');
      if (!b) return;
      filter = b.getAttribute('data-filter');
      document.querySelectorAll('#filters .chip').forEach(function (c) { c.classList.remove('chip-active'); });
      b.classList.add('chip-active');
      render();
    };

    $('tabMenu').onclick = function () { showTab('menu'); };
    $('tabReport').onclick = function () { showTab('report'); };
    $('tabSettings').onclick = function () { showTab('settings'); };
    $('saveHours').onclick = saveHours;
    $('refreshReport').onclick = loadReport;
    $('periods').onclick = function (e) {
      var b = e.target.closest('[data-days]');
      if (!b) return;
      reportDays = parseInt(b.getAttribute('data-days'), 10);
      document.querySelectorAll('#periods [data-days]').forEach(function (c) { c.classList.remove('chip-active'); });
      b.classList.add('chip-active');
      loadReport();
    };

    $('saveBtn').onclick = saveModal;
    $('cancelBtn').onclick = closeModal;
    $('modal').onclick = function (e) { if (e.target === $('modal')) closeModal(); };
    $('fDesc').onkeydown = function (e) { if (e.key === 'Enter') saveModal(); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeModal(); closeConfirm(); } });

    $('confirmYes').onclick = function () { var id = deletingId; closeConfirm(); deleteItem(id); };
    $('confirmNo').onclick = closeConfirm;
    $('confirm').onclick = function (e) { if (e.target === $('confirm')) closeConfirm(); };

    /* ---------- التشغيل الأولي ---------- */
    var saved = null;
    try { saved = localStorage.getItem('dark'); } catch (e) {}
    applyTheme(saved === null ? true : saved === '1');   // الافتراضي: ليلي

    // دخول تلقائي إذا كانت كلمة السر محفوظة بالجلسة
    try {
      var sp = sessionStorage.getItem('mp');
      if (sp) { $('pw').value = sp; doLogin(); }
    } catch (e) {}
  }
})();
