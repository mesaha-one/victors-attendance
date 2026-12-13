/* =========================================================================
   شركة فيكتورز لإدارة العاملين - VICTORS STAFF MANAGEMENT
   Application Controller
   - 100% offline, all data stored in localStorage
   ========================================================================= */
(function () {
  'use strict';

  /* =========================== CONFIG =================================== */

  var ADMIN_PASSWORD = 'osama230';

  var KEY = {
    employees: 'victors_employees_v1',
    attendance: 'victors_attendance_v1',
    leaves: 'victors_leaves_v1',
    deductions: 'victors_deductions_v1'
  };

  var LOGO = 'assets/vector_logo_circle.png';

  var AR_MONTHS = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];
  var AR_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  /* ============================ STATE =================================== */

  var state = {
    employees: [],
    attendance: [],
    leaves: [],
    deductions: [],
    adminAuthed: false,
    activeView: 'homePortalView'
  };

  var memoryStore = {}; // fallback when localStorage is unavailable
  var beepCtx = null;

  /* ========================= STORAGE HELPERS ============================ */

  function storageAvailable() {
    try {
      var k = '__victors_test__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }
  var HAS_LS = storageAvailable();

  function readStore(key, fallback) {
    try {
      var raw = HAS_LS ? window.localStorage.getItem(key) : memoryStore[key];
      if (!raw) return fallback.slice();
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback.slice();
    } catch (e) {
      return fallback.slice();
    }
  }

  function writeStore(key, value) {
    var raw = JSON.stringify(value);
    try {
      if (HAS_LS) window.localStorage.setItem(key, raw);
      else memoryStore[key] = raw;
    } catch (e) {
      memoryStore[key] = raw;
      toast('تعذر الحفظ على الجهاز، البيانات في الذاكرة فقط', 'error');
    }
  }

  function saveAll() {
    writeStore(KEY.employees, state.employees);
    writeStore(KEY.attendance, state.attendance);
    writeStore(KEY.leaves, state.leaves);
    writeStore(KEY.deductions, state.deductions);
  }

  /* ============================ UTILITIES =============================== */

  function $(id) { return document.getElementById(id); }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' +
      Math.random().toString(36).slice(2, 8);
  }

  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function dateKeyFromParts(y, m, day) {
    return y + '-' + pad2(m) + '-' + pad2(day);
  }

  function parseDateKey(key) {
    var p = String(key || '').split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function fmtDate(key) {
    var d = parseDateKey(key);
    if (isNaN(d.getTime())) return key || '—';
    return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function weekdayOf(key) {
    var d = parseDateKey(key);
    if (isNaN(d.getTime())) return '';
    return AR_DAYS[d.getDay()];
  }

  function fmtTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function fmtTimeShort(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function hoursBetween(fromIso, toIso) {
    if (!fromIso) return 0;
    var a = new Date(fromIso).getTime();
    var b = toIso ? new Date(toIso).getTime() : Date.now();
    if (isNaN(a) || isNaN(b) || b < a) return 0;
    return (b - a) / 3600000;
  }

  function fmtDuration(hours) {
    if (!hours || hours <= 0) return '0 س 0 د';
    var totalMin = Math.round(hours * 60);
    var h = Math.floor(totalMin / 60);
    var m = totalMin % 60;
    return h + ' س ' + m + ' د';
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  /* ============================ FEEDBACK ================================ */

  function beep(kind) {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!beepCtx) beepCtx = new Ctx();
      if (beepCtx.state === 'suspended' && beepCtx.resume) beepCtx.resume();
      var osc = beepCtx.createOscillator();
      var gain = beepCtx.createGain();
      var t = beepCtx.currentTime;
      osc.type = 'sine';
      if (kind === 'error') {
        osc.frequency.setValueAtTime(320, t);
        osc.frequency.setValueAtTime(210, t + 0.14);
      } else if (kind === 'warn') {
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.setValueAtTime(440, t + 0.14);
      } else {
        osc.frequency.setValueAtTime(760, t);
        osc.frequency.setValueAtTime(1080, t + 0.12);
      }
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(gain);
      gain.connect(beepCtx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    } catch (e) { /* silent */ }
  }

  function toast(message, type) {
    var box = $('toastContainer');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    var icons = { success: '✅', error: '⛔', warn: '⚠️', info: 'ℹ️' };
    el.innerHTML = '<span>' + (icons[type] || icons.info) + '</span><span>' +
      escapeHtml(message) + '</span>';
    // keep the stack short so it never covers the interface
    while (box.children.length >= 3) {
      box.removeChild(box.firstChild);
    }
    box.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('hide');
      window.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 320);
    }, 3600);
  }

  function setFeedback(kind, title, sub, note) {
    var box = $('terminalFeedbackBox');
    if (!box) return;
    box.className = 'terminal-feedback' + (kind ? ' ' + kind : '');
    box.innerHTML =
      '<img src="' + LOGO + '" class="feedback-logo" alt="شركة فيكتورز لإدارة العاملين">' +
      '<div class="feedback-name">' + escapeHtml(title) + '</div>' +
      '<div class="feedback-time">' + escapeHtml(sub || '') + '</div>' +
      (note ? '<div class="feedback-note">' + escapeHtml(note) + '</div>' : '');
  }

  /* ============================= CLOCK ================================= */

  function tickClock() {
    var now = new Date();
    var dateTxt = AR_DAYS[now.getDay()] + ' ' + pad2(now.getDate()) + '/' +
      pad2(now.getMonth() + 1) + '/' + now.getFullYear();
    var timeTxt = pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' +
      pad2(now.getSeconds());

    var dEl = $('liveClockDate');
    var tEl = $('liveClockTime');
    if (dEl) dEl.textContent = dateTxt;
    if (tEl) tEl.textContent = timeTxt;

    var pdEl = $('portalLiveDate');
    var ptEl = $('portalLiveTime');
    if (pdEl) pdEl.textContent = dateTxt;
    if (ptEl) ptEl.textContent = timeTxt;

    // keep live durations fresh while the terminal or feed is open
    if (state.activeView === 'liveFeedView') renderLiveFeed();
  }

  /* ============================= VIEWS ================================= */

  function switchView(viewId) {
    if (!viewId) return;

    if (viewId === 'adminView' && !state.adminAuthed) {
      openAdminModal();
      return;
    }

    var views = document.querySelectorAll('.view-section');
    for (var i = 0; i < views.length; i++) {
      views[i].classList.remove('active');
    }
    var target = $(viewId);
    if (target) target.classList.add('active');

    var navBtns = document.querySelectorAll('.btn-nav');
    for (var j = 0; j < navBtns.length; j++) {
      navBtns[j].classList.toggle('active', navBtns[j].getAttribute('data-target') === viewId);
    }

    state.activeView = viewId;

    if (viewId === 'liveFeedView') renderLiveFeed();
    if (viewId === 'adminView') {
      renderAdmin();
      renderEmployees();
      renderAttendanceTable();
      renderLeaves();
      renderDeductions();
      renderReportSelects();
      previewMonthlyReport();
    }
    if (viewId === 'terminalView') {
      var inp = $('terminalCodeInput');
      if (inp) window.setTimeout(function () { inp.focus(); }, 60);
    }
    renderStats();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ============================ EMPLOYEES ============================== */

  function findEmployeeByCode(code) {
    var c = String(code || '').trim().toLowerCase();
    if (!c) return null;
    for (var i = 0; i < state.employees.length; i++) {
      if (String(state.employees[i].code).trim().toLowerCase() === c) return state.employees[i];
    }
    return null;
  }

  function findEmployeeById(id) {
    for (var i = 0; i < state.employees.length; i++) {
      if (state.employees[i].id === id) return state.employees[i];
    }
    return null;
  }

  function nextAvailableCode() {
    var max = 100;
    for (var i = 0; i < state.employees.length; i++) {
      var n = parseInt(state.employees[i].code, 10);
      if (!isNaN(n) && n > max) max = n;
    }
    var candidate = max + 1;
    while (findEmployeeByCode(String(candidate))) candidate++;
    return String(candidate);
  }

  function codeExists(code, exceptId) {
    var c = String(code).trim().toLowerCase();
    for (var i = 0; i < state.employees.length; i++) {
      var emp = state.employees[i];
      if (emp.id === exceptId) continue;
      if (String(emp.code).trim().toLowerCase() === c) return true;
    }
    return false;
  }

  function sortedEmployees() {
    return state.employees.slice().sort(function (a, b) {
      var na = parseInt(a.code, 10), nb = parseInt(b.code, 10);
      if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
      return String(a.code).localeCompare(String(b.code), 'ar');
    });
  }

  /* =========================== ATTENDANCE ============================== */

  function todayRecordFor(emp) {
    var today = todayKey();
    for (var i = 0; i < state.attendance.length; i++) {
      var r = state.attendance[i];
      if (r.date !== today) continue;
      if (r.empId && emp.id && r.empId === emp.id) return r;
      if (!r.empId && String(r.code) === String(emp.code)) return r;
    }
    return null;
  }

  function recordsForDate(dateKey) {
    var out = [];
    for (var i = 0; i < state.attendance.length; i++) {
      if (state.attendance[i].date === dateKey) out.push(state.attendance[i]);
    }
    return out;
  }

  function punch(kind) {
    var input = $('terminalCodeInput');
    var code = input ? String(input.value || '').trim() : '';

    if (!code) {
      setFeedback('warn', 'أدخل كود الموظف أولاً', 'اكتب الكود أو استخدم لوحة الأرقام', 'مثال: 101');
      toast('اكتب كود الموظف أولاً', 'warn');
      beep('warn');
      if (input) input.focus();
      return;
    }

    var emp = findEmployeeByCode(code);
    if (!emp) {
      setFeedback('error', 'كود غير موجود', 'الكود "' + code + '" غير مسجل في النظام',
        'راجع الكود أو أضف الموظف من لوحة الإدارة');
      toast('كود الموظف ' + code + ' غير موجود', 'error');
      beep('error');
      if (input) { input.select(); }
      return;
    }

    var rec = todayRecordFor(emp);

    if (kind === 'in') {
      if (rec && rec.inTime) {
        setFeedback('warn', 'مسجل حضور بالفعل', emp.name + ' — ' + fmtTime(rec.inTime),
          'لو انتهى الدوام اضغط تسجيل انصراف');
        toast('الموظف سجل حضوره اليوم بالفعل', 'warn');
        beep('warn');
        clearTerminalInput();
        return;
      }
      var nowIso = new Date().toISOString();
      if (rec) {
        rec.inTime = nowIso;
        rec.name = emp.name;
        rec.code = emp.code;
        rec.dept = emp.dept || '';
      } else {
        rec = {
          id: uid('att'),
          empId: emp.id,
          code: emp.code,
          name: emp.name,
          dept: emp.dept || '',
          date: todayKey(),
          inTime: nowIso,
          outTime: null
        };
        state.attendance.push(rec);
      }
      saveAll();
      setFeedback('success', 'تم تسجيل الحضور — ' + emp.name,
        fmtTime(nowIso) + '  •  ' + fmtDate(rec.date),
        'كود الموظف: ' + emp.code + (emp.dept ? '  •  ' + emp.dept : ''));
      toast('تم تسجيل حضور ' + emp.name, 'success');
      beep('success');
      clearTerminalInput();
      renderLiveFeed();
      renderRecentActivity();
      renderStats();
      renderAttendanceTable();
      return;
    }

    // punch out
    if (!rec || !rec.inTime) {
      setFeedback('error', 'لا يوجد تسجيل حضور اليوم', emp.name + ' لم يسجل حضور اليوم',
        'سجل الحضور أولاً ثم سجل الانصراف');
      toast('لا يوجد حضور مسجل لهذا الموظف اليوم', 'error');
      beep('error');
      clearTerminalInput();
      return;
    }
    if (rec.outTime) {
      setFeedback('warn', 'مسجل انصراف بالفعل', emp.name + ' — ' + fmtTime(rec.outTime),
        'مدة العمل: ' + fmtDuration(hoursBetween(rec.inTime, rec.outTime)));
      toast('الموظف سجل انصرافه اليوم بالفعل', 'warn');
      beep('warn');
      clearTerminalInput();
      return;
    }

    rec.outTime = new Date().toISOString();
    rec.name = emp.name;
    rec.code = emp.code;
    rec.dept = emp.dept || '';
    saveAll();

    setFeedback('success', 'تم تسجيل الانصراف — ' + emp.name,
      fmtTime(rec.outTime) + '  •  ' + fmtDate(rec.date),
      'مدة العمل اليوم: ' + fmtDuration(hoursBetween(rec.inTime, rec.outTime)));
    toast('تم تسجيل انصراف ' + emp.name, 'success');
    beep('success');
    clearTerminalInput();
    renderLiveFeed();
    renderRecentActivity();
    renderStats();
    renderAttendanceTable();
  }

  function smartPunch() {
    var input = $('terminalCodeInput');
    var code = input ? String(input.value || '').trim() : '';
    if (!code) return;
    var emp = findEmployeeByCode(code);
    if (!emp) { punch('in'); return; }
    var rec = todayRecordFor(emp);
    if (rec && rec.inTime && !rec.outTime) punch('out');
    else punch('in');
  }

  function clearTerminalInput() {
    var input = $('terminalCodeInput');
    if (input) {
      input.value = '';
      input.focus();
    }
  }

  function handleNumpad(val) {
    var input = $('terminalCodeInput');
    if (!input) return;
    if (val === 'clear') {
      input.value = '';
    } else if (val === 'backspace') {
      input.value = input.value.slice(0, -1);
    } else {
      input.value = (input.value + val).slice(0, 12);
    }
    input.focus();
  }

  /* ============================== RENDER =============================== */

  function renderStats() {
    var today = todayKey();
    var recs = recordsForDate(today);
    var present = 0, departed = 0;
    for (var i = 0; i < recs.length; i++) {
      if (recs[i].inTime) present++;
      if (recs[i].outTime) departed++;
    }
    var total = state.employees.length;

    var pairs = [
      ['portalStatTotalEmployees', total],
      ['portalStatPresentToday', present],
      ['portalStatDepartedToday', departed],
      ['statTotalEmployees', total],
      ['statPresentToday', present],
      ['statDepartedToday', departed]
    ];
    for (var k = 0; k < pairs.length; k++) {
      var el = $(pairs[k][0]);
      if (el) el.textContent = String(pairs[k][1]);
    }
  }

  function renderRecentActivity() {
    var list = $('recentActivityList');
    if (!list) return;
    var recs = recordsForDate(todayKey());
    var events = [];
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      if (r.inTime) events.push({ t: r.inTime, name: r.name, type: 'in' });
      if (r.outTime) events.push({ t: r.outTime, name: r.name, type: 'out' });
    }
    events.sort(function (a, b) { return new Date(b.t) - new Date(a.t); });
    events = events.slice(0, 8);

    if (!events.length) {
      list.innerHTML = '<li class="empty-note">لا توجد حركات مسجلة اليوم بعد</li>';
      return;
    }

    var html = '';
    for (var j = 0; j < events.length; j++) {
      var e = events[j];
      html += '<li class="activity-item">' +
        '<span class="act-main">' +
        '<span class="act-badge ' + e.type + '">' + (e.type === 'in' ? 'حضور' : 'انصراف') + '</span>' +
        '<span class="act-name">' + escapeHtml(e.name) + '</span>' +
        '</span>' +
        '<span class="act-time">' + fmtTime(e.t) + '</span>' +
        '</li>';
    }
    list.innerHTML = html;
  }

  function renderLiveFeed() {
    var body = $('liveFeedTableBody');
    if (!body) return;
    var recs = recordsForDate(todayKey());
    recs.sort(function (a, b) { return new Date(a.inTime || 0) - new Date(b.inTime || 0); });

    if (!recs.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="6">لا توجد حركات حضور أو انصراف مسجلة اليوم</td></tr>';
      return;
    }

    var html = '';
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      var hours = r.inTime ? hoursBetween(r.inTime, r.outTime) : 0;
      var hoursCell = r.inTime
        ? (r.outTime ? fmtDuration(hours) : fmtDuration(hours) + '<span class="live-dot"></span>')
        : '—';
      html += '<tr>' +
        '<td class="cell-mono">' + escapeHtml(r.code) + '</td>' +
        '<td class="cell-name">' + escapeHtml(r.name) + '</td>' +
        '<td>' + escapeHtml(r.dept || '—') + '</td>' +
        '<td class="cell-mono">' + fmtTimeShort(r.inTime) + '</td>' +
        '<td class="cell-mono">' + fmtTimeShort(r.outTime) + '</td>' +
        '<td class="cell-mono">' + hoursCell + '</td>' +
        '</tr>';
    }
    body.innerHTML = html;
  }

  function renderEmployees() {
    var body = $('employeesTableBody');
    if (!body) return;
    var q = $('searchEmployeeInput') ? String($('searchEmployeeInput').value || '').trim().toLowerCase() : '';
    var list = sortedEmployees();

    if (q) {
      list = list.filter(function (e) {
        return String(e.name).toLowerCase().indexOf(q) !== -1 ||
          String(e.code).toLowerCase().indexOf(q) !== -1 ||
          String(e.dept || '').toLowerCase().indexOf(q) !== -1;
      });
    }

    if (!list.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="7">' +
        (state.employees.length ? 'لا يوجد موظف مطابق للبحث' : 'لا يوجد موظفون مسجلون بعد — أضف أول موظف من النموذج أعلى الصفحة') +
        '</td></tr>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      html += '<tr>' +
        '<td class="cell-mono">' + escapeHtml(e.code) + '</td>' +
        '<td class="cell-name">' + escapeHtml(e.name) + '</td>' +
        '<td class="cell-mono" dir="ltr" style="text-align:right">' + escapeHtml(e.phone || '—') + '</td>' +
        '<td>' + escapeHtml(e.address || '—') + '</td>' +
        '<td class="cell-mono">' + (e.birthDate ? fmtDate(e.birthDate) : '—') + '</td>' +
        '<td>' + escapeHtml(e.dept || '—') + '</td>' +
        '<td>' +
        '<button type="button" class="btn-mini btn-mini-edit" data-action="edit-emp" data-id="' + escapeHtml(e.id) + '">تعديل</button> ' +
        '<button type="button" class="btn-mini btn-mini-del" data-action="del-emp" data-id="' + escapeHtml(e.id) + '">حذف</button>' +
        '</td>' +
        '</tr>';
    }
    body.innerHTML = html;
  }

  function renderAttendanceTable() {
    var body = $('adminAttendanceTableBody');
    if (!body) return;
    var list = state.attendance.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return new Date(b.inTime || 0) - new Date(a.inTime || 0);
    }).slice(0, 500);

    if (!list.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="8">لا توجد حركات مسجلة بعد</td></tr>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var status = r.outTime
        ? '<span class="st-ok">مكتمل</span>'
        : '<span class="st-open">لم يسجل انصراف</span>';
      var dur = r.inTime ? fmtDuration(hoursBetween(r.inTime, r.outTime)) : '—';
      html += '<tr>' +
        '<td class="cell-mono">' + fmtDate(r.date) + '</td>' +
        '<td class="cell-mono">' + escapeHtml(r.code) + '</td>' +
        '<td class="cell-name">' + escapeHtml(r.name) + '</td>' +
        '<td class="cell-mono">' + fmtTimeShort(r.inTime) + '</td>' +
        '<td class="cell-mono">' + fmtTimeShort(r.outTime) + '</td>' +
        '<td class="cell-mono">' + dur + '</td>' +
        '<td>' + status + '</td>' +
        '<td><button type="button" class="btn-mini btn-mini-del" data-action="del-att" data-id="' + escapeHtml(r.id) + '">حذف</button></td>' +
        '</tr>';
    }
    body.innerHTML = html;
  }

  function renderLeaves() {
    var body = $('leavesTableBody');
    if (!body) return;
    var list = state.leaves.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 300);
    if (!list.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="5">لا توجد إجازات مسجلة</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      html += '<tr>' +
        '<td class="cell-mono">' + escapeHtml(l.code) + '</td>' +
        '<td class="cell-name">' + escapeHtml(l.name) + '</td>' +
        '<td class="cell-mono">' + fmtDate(l.date) + '</td>' +
        '<td>' + escapeHtml(l.type || '—') + '</td>' +
        '<td><button type="button" class="btn-mini btn-mini-del" data-action="del-leave" data-id="' + escapeHtml(l.id) + '">حذف</button></td>' +
        '</tr>';
    }
    body.innerHTML = html;
  }

  function renderDeductions() {
    var body = $('deductionsTableBody');
    if (!body) return;
    var list = state.deductions.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 300);
    if (!list.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="5">لا توجد خصومات مسجلة</td></tr>';
      return;
    }
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      html += '<tr>' +
        '<td class="cell-mono">' + escapeHtml(d.code) + '</td>' +
        '<td class="cell-name">' + escapeHtml(d.name) + '</td>' +
        '<td class="cell-mono">' + fmtDate(d.date) + '</td>' +
        '<td>' + escapeHtml(d.value || '—') + '</td>' +
        '<td><button type="button" class="btn-mini btn-mini-del" data-action="del-ded" data-id="' + escapeHtml(d.id) + '">حذف</button></td>' +
        '</tr>';
    }
    body.innerHTML = html;
  }

  function fillEmployeeSelect(selectEl, includeAll, allLabel) {
    if (!selectEl) return;
    var prev = selectEl.value;
    var html = includeAll ? '<option value="">' + escapeHtml(allLabel || 'كل الموظفين') + '</option>' : '';
    var list = sortedEmployees();
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      html += '<option value="' + escapeHtml(e.id) + '">' + escapeHtml(e.code + ' — ' + e.name) + '</option>';
    }
    selectEl.innerHTML = html;
    if (prev) {
      var still = false;
      for (var j = 0; j < selectEl.options.length; j++) {
        if (selectEl.options[j].value === prev) { still = true; break; }
      }
      selectEl.value = still ? prev : (includeAll ? '' : (selectEl.options[0] ? selectEl.options[0].value : ''));
    }
  }

  function renderReportSelects() {
    fillEmployeeSelect($('reportEmployeeSelect'), true, 'كل الموظفين');
    fillEmployeeSelect($('leaveEmployeeSelect'), false, '');
    fillEmployeeSelect($('deductionEmployeeSelect'), false, '');
  }

  function renderAdmin() {
    renderStats();
    renderEmployees();
    renderAttendanceTable();
    renderLeaves();
    renderDeductions();
  }

  /* ======================== EMPLOYEE FORM ============================== */

  function resetEmployeeForm() {
    var form = $('addEmployeeForm');
    if (form) form.reset();
    var editId = $('empEditIdInput');
    if (editId) editId.value = '';
    var btn = $('btnSubmitEmployee');
    if (btn) btn.innerHTML = '💾 حفظ الموظف في النظام';
  }

  function handleEmployeeSubmit(ev) {
    ev.preventDefault();

    var editId = $('empEditIdInput') ? String($('empEditIdInput').value || '').trim() : '';
    var codeRaw = $('empCodeInput') ? String($('empCodeInput').value || '').trim() : '';
    var name = $('empNameInput') ? String($('empNameInput').value || '').trim() : '';
    var phone = $('empPhoneInput') ? String($('empPhoneInput').value || '').trim() : '';
    var address = $('empAddressInput') ? String($('empAddressInput').value || '').trim() : '';
    var birth = $('empBirthDateInput') ? String($('empBirthDateInput').value || '').trim() : '';
    var dept = $('empDeptInput') ? String($('empDeptInput').value || '').trim() : '';

    if (!name) { toast('اسم الموظف مطلوب', 'error'); return; }
    if (!phone) { toast('رقم التليفون مطلوب', 'error'); return; }
    if (!address) { toast('عنوان المنزل مطلوب', 'error'); return; }
    if (!birth) { toast('تاريخ الميلاد مطلوب', 'error'); return; }

    var code = codeRaw || nextAvailableCode();
    if (codeExists(code, editId)) {
      toast('الكود ' + code + ' مستخدم بالفعل، اختر كوداً آخر', 'error');
      return;
    }

    if (editId) {
      var emp = findEmployeeById(editId);
      if (!emp) { toast('الموظف غير موجود', 'error'); resetEmployeeForm(); return; }
      var oldCode = emp.code;
      emp.code = code;
      emp.name = name;
      emp.phone = phone;
      emp.address = address;
      emp.birthDate = birth;
      emp.dept = dept;

      if (oldCode !== code) {
        // keep history attached to the same person
        [state.attendance, state.leaves, state.deductions].forEach(function (arr) {
          for (var i = 0; i < arr.length; i++) {
            if (arr[i].empId === emp.id || String(arr[i].code) === String(oldCode)) {
              arr[i].code = code;
              arr[i].name = name;
            }
          }
        });
      } else {
        [state.attendance, state.leaves, state.deductions].forEach(function (arr) {
          for (var i = 0; i < arr.length; i++) {
            if (arr[i].empId === emp.id) arr[i].name = name;
          }
        });
      }

      saveAll();
      toast('تم تحديث بيانات ' + name, 'success');
      beep('success');
    } else {
      state.employees.push({
        id: uid('emp'),
        code: code,
        name: name,
        phone: phone,
        address: address,
        birthDate: birth,
        dept: dept,
        createdAt: new Date().toISOString()
      });
      saveAll();
      toast('تمت إضافة ' + name + ' بكود ' + code, 'success');
      beep('success');
    }

    resetEmployeeForm();
    renderEmployees();
    renderReportSelects();
    renderStats();
  }

  function startEditEmployee(id) {
    var emp = findEmployeeById(id);
    if (!emp) return;
    $('empEditIdInput').value = emp.id;
    $('empCodeInput').value = emp.code;
    $('empNameInput').value = emp.name;
    $('empPhoneInput').value = emp.phone || '';
    $('empAddressInput').value = emp.address || '';
    $('empBirthDateInput').value = emp.birthDate || '';
    $('empDeptInput').value = emp.dept || '';
    var btn = $('btnSubmitEmployee');
    if (btn) btn.innerHTML = '✏️ تحديث بيانات الموظف';
    toast('تعديل بيانات ' + emp.name, 'info');
    var form = $('addEmployeeForm');
    if (form && form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if ($('empNameInput')) $('empNameInput').focus();
  }

  function deleteEmployee(id) {
    var emp = findEmployeeById(id);
    if (!emp) return;
    if (!window.confirm('حذف الموظف "' + emp.name + '" (كود ' + emp.code + ')؟\nسيتم حذف بياناته من قائمة الموظفين، ويظل سجل الحضور محفوظاً.')) return;
    state.employees = state.employees.filter(function (e) { return e.id !== id; });
    saveAll();
    renderEmployees();
    renderReportSelects();
    renderStats();
    toast('تم حذف ' + emp.name, 'success');
  }

  /* ========================= LEAVES & DEDUCTIONS ======================== */

  function handleLeaveSubmit(ev) {
    ev.preventDefault();
    var empId = $('leaveEmployeeSelect') ? $('leaveEmployeeSelect').value : '';
    var date = $('leaveDateInput') ? $('leaveDateInput').value : '';
    var type = $('leaveTypeSelect') ? $('leaveTypeSelect').value : 'سنوية';
    var notes = $('leaveNotesInput') ? String($('leaveNotesInput').value || '').trim() : '';

    var emp = findEmployeeById(empId);
    if (!emp) { toast('اختر موظفاً أولاً', 'error'); return; }
    if (!date) { toast('اختر تاريخ الإجازة', 'error'); return; }

    for (var i = 0; i < state.leaves.length; i++) {
      var l = state.leaves[i];
      if (l.date === date && (l.empId === emp.id || String(l.code) === String(emp.code))) {
        toast('هناك إجازة مسجلة بالفعل لهذا الموظف في نفس اليوم', 'warn');
        return;
      }
    }

    state.leaves.push({
      id: uid('lv'),
      empId: emp.id,
      code: emp.code,
      name: emp.name,
      date: date,
      type: type,
      notes: notes
    });
    saveAll();
    renderLeaves();
    previewMonthlyReport();
    var notesEl = $('leaveNotesInput');
    if (notesEl) notesEl.value = '';
    toast('تم تسجيل إجازة ' + emp.name, 'success');
    beep('success');
  }

  function handleDeductionSubmit(ev) {
    ev.preventDefault();
    var empId = $('deductionEmployeeSelect') ? $('deductionEmployeeSelect').value : '';
    var date = $('deductionDateInput') ? $('deductionDateInput').value : '';
    var value = $('deductionDaysInput') ? String($('deductionDaysInput').value || '').trim() : '';
    var reason = $('deductionReasonInput') ? String($('deductionReasonInput').value || '').trim() : '';

    var emp = findEmployeeById(empId);
    if (!emp) { toast('اختر موظفاً أولاً', 'error'); return; }
    if (!date) { toast('اختر تاريخ الخصم', 'error'); return; }
    if (!value) { toast('اكتب قيمة الخصم', 'error'); return; }

    state.deductions.push({
      id: uid('dd'),
      empId: emp.id,
      code: emp.code,
      name: emp.name,
      date: date,
      value: value,
      reason: reason
    });
    saveAll();
    renderDeductions();
    previewMonthlyReport();
    var daysEl = $('deductionDaysInput');
    var reasonEl = $('deductionReasonInput');
    if (daysEl) daysEl.value = '';
    if (reasonEl) reasonEl.value = '';
    toast('تم تسجيل خصم على ' + emp.name, 'success');
    beep('success');
  }

  /* ========================== MONTHLY REPORT ============================ */

  function monthLabel(monthKey) {
    var p = String(monthKey || '').split('-');
    var y = Number(p[0]), m = Number(p[1]);
    if (!y || !m) return monthKey;
    return AR_MONTHS[m - 1] + ' ' + y;
  }

  function buildReportRows(monthKey, empIdFilter) {
    var p = String(monthKey || '').split('-');
    var year = Number(p[0]);
    var month = Number(p[1]);
    if (!year || !month) return { rows: [], employees: [], daysCount: 0 };

    var daysInMonth = new Date(year, month, 0).getDate();
    var now = new Date();
    var isCurrent = (now.getFullYear() === year && now.getMonth() + 1 === month);
    var isFuture = (year > now.getFullYear()) ||
      (year === now.getFullYear() && month > now.getMonth() + 1);
    var lastDay = isFuture ? 0 : (isCurrent ? now.getDate() : daysInMonth);

    var emps = sortedEmployees().filter(function (e) {
      return !empIdFilter || e.id === empIdFilter;
    });

    var rows = [];
    for (var e = 0; e < emps.length; e++) {
      var emp = emps[e];
      for (var d = 1; d <= lastDay; d++) {
        var key = dateKeyFromParts(year, month, d);
        var att = null, lv = null, dd = null;
        for (var i = 0; i < state.attendance.length; i++) {
          var r = state.attendance[i];
          if (r.date === key && (r.empId === emp.id || String(r.code) === String(emp.code))) { att = r; break; }
        }
        for (var j = 0; j < state.leaves.length; j++) {
          var l = state.leaves[j];
          if (l.date === key && (l.empId === emp.id || String(l.code) === String(emp.code))) { lv = l; break; }
        }
        for (var k = 0; k < state.deductions.length; k++) {
          var q = state.deductions[k];
          if (q.date === key && (q.empId === emp.id || String(q.code) === String(emp.code))) { dd = q; break; }
        }
        rows.push({
          empId: emp.id,
          code: emp.code,
          name: emp.name,
          date: key,
          dayLabel: fmtDate(key) + ' - ' + weekdayOf(key),
          inTime: att && att.inTime ? fmtTimeShort(att.inTime) : '—',
          outTime: att && att.outTime ? fmtTimeShort(att.outTime) : '—',
          leave: lv ? (lv.type || 'إجازة') : '—',
          deduction: dd ? (dd.value || 'خصم') : '—',
          hours: att && att.inTime ? hoursBetween(att.inTime, att.outTime) : 0
        });
      }
    }
    return { rows: rows, employees: emps, daysCount: lastDay };
  }

  function previewMonthlyReport() {
    var body = $('reportPreviewTableBody');
    if (!body) return;
    var monthKey = $('reportMonthSelect') ? $('reportMonthSelect').value : '';
    if (!monthKey) {
      var now = new Date();
      monthKey = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
      if ($('reportMonthSelect')) $('reportMonthSelect').value = monthKey;
    }
    var empId = $('reportEmployeeSelect') ? $('reportEmployeeSelect').value : '';

    if (!state.employees.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="6">لا يوجد موظفون مسجلون بعد</td></tr>';
      return;
    }

    var built = buildReportRows(monthKey, empId);
    var rows = built.rows;

    // only show days that carry data, plus keep the first rows readable
    var dataRows = rows.filter(function (r) {
      return r.inTime !== '—' || r.leave !== '—' || r.deduction !== '—';
    });

    if (!rows.length || !dataRows.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="6">لا توجد حركات مسجلة في ' +
        escapeHtml(monthLabel(monthKey)) + '</td></tr>';
      return;
    }

    var shown = dataRows.slice(0, 400);
    var html = '';
    for (var i = 0; i < shown.length; i++) {
      var r = shown[i];
      html += '<tr>' +
        '<td class="cell-name">' + escapeHtml(r.name) + ' <span style="color:#94a3b8;font-weight:600">(' + escapeHtml(r.code) + ')</span></td>' +
        '<td class="cell-mono">' + escapeHtml(r.dayLabel) + '</td>' +
        '<td class="cell-mono">' + escapeHtml(r.inTime) + '</td>' +
        '<td class="cell-mono">' + escapeHtml(r.outTime) + '</td>' +
        '<td>' + (r.leave === '—' ? '—' : '<span class="st-leave">' + escapeHtml(r.leave) + '</span>') + '</td>' +
        '<td>' + escapeHtml(r.deduction) + '</td>' +
        '</tr>';
    }
    if (dataRows.length > shown.length) {
      html += '<tr class="empty-row"><td colspan="6">يتم عرض أول ' + shown.length +
        ' صف — ملف الإكسيل يحتوي على كل البيانات</td></tr>';
    }
    body.innerHTML = html;
  }

  function exportExcel() {
    if (typeof XLSX === 'undefined') {
      toast('مكتبة الإكسيل لم يتم تحميلها', 'error');
      return;
    }
    if (!state.employees.length) {
      toast('لا يوجد موظفون لتصدير كشفهم', 'error');
      return;
    }

    var monthKey = $('reportMonthSelect') ? $('reportMonthSelect').value : '';
    if (!monthKey) {
      var now = new Date();
      monthKey = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
    }
    var empId = $('reportEmployeeSelect') ? $('reportEmployeeSelect').value : '';
    var built = buildReportRows(monthKey, empId);
    var rows = built.rows;
    var emps = built.employees;

    var scopeLabel = empId
      ? (emps[0] ? emps[0].name + ' (' + emps[0].code + ')' : 'موظف')
      : 'جميع الموظفين';

    var aoa = [];
    aoa.push(['شركة فيكتورز لإدارة العاملين']);
    aoa.push(['كشف الحضور والانصراف الشهري — VICTORS STAFF MANAGEMENT']);
    aoa.push(['الشهر: ' + monthLabel(monthKey), '', 'النطاق: ' + scopeLabel]);
    aoa.push(['تاريخ الطباعة: ' + fmtDate(todayKey())]);
    aoa.push([]);
    aoa.push(['الموظف', 'التاريخ واليوم', 'مواعيد الحضور اليومي', 'مواعيد الانصراف', 'خانة الإجازات', 'خانة الخصم']);

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      aoa.push([
        r.name + ' (' + r.code + ')',
        r.dayLabel,
        r.inTime,
        r.outTime,
        r.leave,
        r.deduction
      ]);
    }

    var ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 26 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: 1 } },
      { s: { r: 2, c: 2 }, e: { r: 2, c: 5 } },
      { s: { r: 3, c: 0 }, e: { r: 3, c: 5 } }
    ];
    // right-to-left sheet
    if (!ws['!views']) ws['!views'] = [];
    ws['!views'].push({ RTL: true });

    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'كشف الحضور');

    // summary sheet
    var sAoa = [];
    sAoa.push(['شركة فيكتورز لإدارة العاملين — ملخص ' + monthLabel(monthKey)]);
    sAoa.push([]);
    sAoa.push(['الكود', 'اسم الموظف', 'القسم', 'أيام الحضور', 'إجمالي ساعات العمل', 'عدد أيام الإجازة', 'عدد الخصومات']);
    for (var e = 0; e < emps.length; e++) {
      var emp = emps[e];
      var presentDays = 0, totalHours = 0, leaveDays = 0, dedCount = 0;
      for (var x = 0; x < rows.length; x++) {
        if (rows[x].empId !== emp.id) continue;
        if (rows[x].inTime !== '—') { presentDays++; totalHours += rows[x].hours; }
        if (rows[x].leave !== '—') leaveDays++;
        if (rows[x].deduction !== '—') dedCount++;
      }
      sAoa.push([
        emp.code, emp.name, emp.dept || '—', presentDays,
        Math.round(totalHours * 100) / 100, leaveDays, dedCount
      ]);
    }
    var ws2 = XLSX.utils.aoa_to_sheet(sAoa);
    ws2['!cols'] = [{ wch: 10 }, { wch: 28 }, { wch: 20 }, { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 14 }];
    ws2['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }];
    if (!ws2['!views']) ws2['!views'] = [];
    ws2['!views'].push({ RTL: true });
    XLSX.utils.book_append_sheet(wb, ws2, 'ملخص الشهر');

    if (!wb.Workbook) wb.Workbook = {};
    wb.Workbook.Views = [{ RTL: true }];

    // ASCII file name: some browsers replace a non-Latin download name with a generic one
    var fileName = empId && emps[0]
      ? 'VICTORS_Attendance_' + emps[0].code + '_' + monthKey + '.xlsx'
      : 'VICTORS_Attendance_Report_' + monthKey + '.xlsx';

    try {
      XLSX.writeFile(wb, fileName);
      toast('تم إنشاء ملف الإكسيل: ' + fileName, 'success');
      beep('success');
    } catch (err) {
      toast('تعذر إنشاء الملف: ' + (err && err.message ? err.message : 'خطأ غير معروف'), 'error');
    }
  }

  /* ============================ BACKUP ================================= */

  function exportBackup() {
    var payload = {
      app: 'VICTORS Staff Management',
      version: 1,
      exportedAt: new Date().toISOString(),
      employees: state.employees,
      attendance: state.attendance,
      leaves: state.leaves,
      deductions: state.deductions
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'VICTORS_backup_' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast('تم تنزيل النسخة الاحتياطية', 'success');
  }

  function handleRestore(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.employees)) {
          toast('الملف غير صالح — لا يحتوي على بيانات موظفين', 'error');
          return;
        }
        if (!window.confirm('استعادة النسخة الاحتياطية؟\nسيتم استبدال البيانات الحالية بالبيانات الموجودة في الملف.')) {
          ev.target.value = '';
          return;
        }
        state.employees = Array.isArray(data.employees) ? data.employees : [];
        state.attendance = Array.isArray(data.attendance) ? data.attendance : [];
        state.leaves = Array.isArray(data.leaves) ? data.leaves : [];
        state.deductions = Array.isArray(data.deductions) ? data.deductions : [];
        saveAll();
        renderAdmin();
        renderReportSelects();
        previewMonthlyReport();
        renderLiveFeed();
        renderRecentActivity();
        renderStats();
        toast('تمت استعادة النسخة الاحتياطية بنجاح', 'success');
      } catch (err) {
        toast('تعذر قراءة الملف — تأكد أنه ملف JSON صحيح', 'error');
      }
      ev.target.value = '';
    };
    reader.readAsText(file);
  }

  /* ============================== ADMIN ================================ */

  function openAdminModal() {
    if (state.adminAuthed) {
      switchView('adminView');
      return;
    }
    var modal = $('adminAuthModal');
    if (!modal) return;
    modal.classList.add('active');
    var input = $('adminPasswordInput');
    if (input) {
      input.value = '';
      window.setTimeout(function () { input.focus(); }, 80);
    }
  }

  function closeAdminModal() {
    var modal = $('adminAuthModal');
    if (modal) modal.classList.remove('active');
  }

  function handleAdminAuth(ev) {
    ev.preventDefault();
    var input = $('adminPasswordInput');
    var val = input ? String(input.value || '') : '';
    if (val === ADMIN_PASSWORD) {
      state.adminAuthed = true;
      closeAdminModal();
      if (input) input.value = '';
      switchView('adminView');
      toast('مرحباً بك في لوحة الإدارة', 'success');
      beep('success');
    } else {
      var content = document.querySelector('#adminAuthModal .modal-content');
      if (content) {
        content.classList.remove('shake');
        void content.offsetWidth;
        content.classList.add('shake');
      }
      toast('كلمة المرور غير صحيحة', 'error');
      beep('error');
      if (input) { input.select(); }
    }
  }

  function adminLogout() {
    state.adminAuthed = false;
    switchView('homePortalView');
    toast('تم قفل لوحة الإدارة', 'info');
  }

  /* ============================== INIT ================================= */

  function initDefaults() {
    var now = new Date();
    var today = todayKey(now);
    var month = now.getFullYear() + '-' + pad2(now.getMonth() + 1);

    if ($('reportMonthSelect')) $('reportMonthSelect').value = month;
    if ($('leaveDateInput')) $('leaveDateInput').value = today;
    if ($('deductionDateInput')) $('deductionDateInput').value = today;
  }

  function bindEvents() {
    // header navigation
    var navBtns = document.querySelectorAll('.btn-nav');
    for (var i = 0; i < navBtns.length; i++) {
      navBtns[i].addEventListener('click', function () {
        switchView(this.getAttribute('data-target'));
      });
    }

    // numpad
    var numBtns = document.querySelectorAll('.numpad-btn');
    for (var j = 0; j < numBtns.length; j++) {
      numBtns[j].addEventListener('click', function () {
        handleNumpad(this.getAttribute('data-val'));
      });
    }

    var punchIn = $('btnPunchIn');
    if (punchIn) punchIn.addEventListener('click', function () { punch('in'); });
    var punchOut = $('btnPunchOut');
    if (punchOut) punchOut.addEventListener('click', function () { punch('out'); });

    var codeInput = $('terminalCodeInput');
    if (codeInput) {
      codeInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          smartPunch();
        }
      });
    }

    // admin auth
    var authForm = $('adminAuthForm');
    if (authForm) authForm.addEventListener('submit', handleAdminAuth);
    var closeAuth = $('closeAdminAuthModal');
    if (closeAuth) closeAuth.addEventListener('click', closeAdminModal);
    var authModal = $('adminAuthModal');
    if (authModal) {
      authModal.addEventListener('click', function (ev) {
        if (ev.target === authModal) closeAdminModal();
      });
    }

    var logoutBtn = $('btnAdminLogout');
    if (logoutBtn) logoutBtn.addEventListener('click', adminLogout);

    // admin tabs
    var tabBtns = document.querySelectorAll('.admin-tab-btn');
    for (var k = 0; k < tabBtns.length; k++) {
      tabBtns[k].addEventListener('click', function () {
        var targetId = this.getAttribute('data-tab');
        for (var t = 0; t < tabBtns.length; t++) tabBtns[t].classList.remove('active');
        this.classList.add('active');
        var contents = document.querySelectorAll('.admin-tab-content');
        for (var c = 0; c < contents.length; c++) contents[c].classList.remove('active');
        var target = $(targetId);
        if (target) target.classList.add('active');
        if (targetId === 'adminTabReports') {
          renderReportSelects();
          previewMonthlyReport();
        }
        if (targetId === 'adminTabLeaves') {
          renderReportSelects();
          renderLeaves();
          renderDeductions();
        }
        if (targetId === 'adminTabAttendance') renderAttendanceTable();
        if (targetId === 'adminTabEmployees') renderEmployees();
      });
    }

    // employees
    var empForm = $('addEmployeeForm');
    if (empForm) empForm.addEventListener('submit', handleEmployeeSubmit);

    var autoBtn = $('btnAutoGenerateCode');
    if (autoBtn) {
      autoBtn.addEventListener('click', function () {
        var code = nextAvailableCode();
        if ($('empCodeInput')) $('empCodeInput').value = code;
        toast('تم توليد الكود: ' + code, 'info');
      });
    }

    var search = $('searchEmployeeInput');
    if (search) search.addEventListener('input', renderEmployees);

    var empBody = $('employeesTableBody');
    if (empBody) {
      empBody.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('button[data-action]') : null;
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        if (action === 'edit-emp') startEditEmployee(id);
        if (action === 'del-emp') deleteEmployee(id);
      });
    }

    // attendance table delete
    var attBody = $('adminAttendanceTableBody');
    if (attBody) {
      attBody.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('button[data-action="del-att"]') : null;
        if (!btn) return;
        var id = btn.getAttribute('data-id');
        if (!window.confirm('حذف هذه الحركة من السجل؟')) return;
        state.attendance = state.attendance.filter(function (r) { return r.id !== id; });
        saveAll();
        renderAttendanceTable();
        renderLiveFeed();
        renderRecentActivity();
        renderStats();
        previewMonthlyReport();
        toast('تم حذف الحركة', 'success');
      });
    }

    // leaves
    var leaveForm = $('addLeaveForm');
    if (leaveForm) leaveForm.addEventListener('submit', handleLeaveSubmit);
    var leaveBody = $('leavesTableBody');
    if (leaveBody) {
      leaveBody.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('button[data-action="del-leave"]') : null;
        if (!btn) return;
        var id = btn.getAttribute('data-id');
        if (!window.confirm('حذف هذه الإجازة؟')) return;
        state.leaves = state.leaves.filter(function (l) { return l.id !== id; });
        saveAll();
        renderLeaves();
        previewMonthlyReport();
        toast('تم حذف الإجازة', 'success');
      });
    }

    // deductions
    var dedForm = $('addDeductionForm');
    if (dedForm) dedForm.addEventListener('submit', handleDeductionSubmit);
    var dedBody = $('deductionsTableBody');
    if (dedBody) {
      dedBody.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('button[data-action="del-ded"]') : null;
        if (!btn) return;
        var id = btn.getAttribute('data-id');
        if (!window.confirm('حذف هذا الخصم؟')) return;
        state.deductions = state.deductions.filter(function (d) { return d.id !== id; });
        saveAll();
        renderDeductions();
        previewMonthlyReport();
        toast('تم حذف الخصم', 'success');
      });
    }

    // reports
    var monthSel = $('reportMonthSelect');
    if (monthSel) monthSel.addEventListener('change', previewMonthlyReport);
    var repEmp = $('reportEmployeeSelect');
    if (repEmp) repEmp.addEventListener('change', previewMonthlyReport);
    var exportBtn = $('btnExportExcelReport');
    if (exportBtn) exportBtn.addEventListener('click', exportExcel);

    // backup
    var backupBtn = $('btnExportBackup');
    if (backupBtn) backupBtn.addEventListener('click', exportBackup);
    var restoreInput = $('restoreFileInput');
    if (restoreInput) restoreInput.addEventListener('change', handleRestore);

    // keyboard: escape closes the admin modal
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeAdminModal();
    });
  }

  function init() {
    state.employees = readStore(KEY.employees, []);
    state.attendance = readStore(KEY.attendance, []);
    state.leaves = readStore(KEY.leaves, []);
    state.deductions = readStore(KEY.deductions, []);

    initDefaults();
    bindEvents();
    renderStats();
    renderRecentActivity();
    renderLiveFeed();
    renderReportSelects();
    previewMonthlyReport();
    tickClock();
    window.setInterval(tickClock, 1000);

    if (!HAS_LS) {
      toast('تحذير: المتصفح يمنع التخزين المحلي، البيانات لن تُحفظ بعد إغلاق البرنامج', 'warn');
    }
  }

  /* ========================= PUBLIC API ================================ */

  window.switchView = switchView;
  window.openAdminModal = openAdminModal;
  window.closeAdminModal = closeAdminModal;
  window.previewMonthlyReport = previewMonthlyReport;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
