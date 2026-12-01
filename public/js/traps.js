/**
 * public/js/traps.js
 * The trap drill («تله‌های کلمه‌ای», features.md §54): a round of real bank statements
 * from GET /api/learn/traps. After each answer the learner sees the statement's twin,
 * which shares the tempting word but has the opposite answer. Nothing is saved.
 * Classic script loaded after learn.js; renders statements with its App.lessonHtml.
 * Wrapped in a function so its helpers never replace learn.js's global ones.
 */
(function() {
  'use strict';

  state.traps = null;          // { items, index, picks } for the round on screen
  state.trapsPromise = null;

  function esc(value) { return App.escapeHtml(value == null ? '' : String(value)); }
  function fa(n) { return Number(n || 0).toLocaleString('fa-IR'); }
  function icon(id) { return '<svg class="ui-icon" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function signUrl(n) { return '/images/signs/' + n + '.png'; }
  function word(answer) { return answer === 1 ? 'VERO' : 'FALSO'; }

  function pictureHtml(statement) {
    if (statement.figure) {
      return '<figure class="practice-sign is-figure"><img src="' + signUrl(statement.figure) + '" alt="شکلِ مربوط به این سؤال" /></figure>';
    }
    return statement.sign
      ? '<figure class="practice-sign"><img src="' + signUrl(statement.sign) + '" alt="تصویر تابلوی مربوط به این سؤال" /></figure>'
      : '';
  }

  function questionHtml(round, item) {
    return '<p class="lesson-meta">جمله‌ی ' + fa(round.index + 1) + ' از ' + fa(round.items.length) + '، سؤال واقعی بانک</p>' +
      '<h2 class="visually-hidden" tabindex="-1" data-trap-heading>جمله‌ی ' + fa(round.index + 1) + '</h2>' +
      pictureHtml(item) +
      '<p class="statement-it practice-statement" dir="ltr" lang="it">' + esc(item.textIt) + '</p>' +
      '<div class="practice-tools">' +
        '<button type="button" class="tool-button" onclick="App.speakTrap()">' + icon('i-audio') + '<span>پخش ایتالیایی</span></button>' +
        (round.picks.length > round.index ? '' :
          '<button type="button" class="tool-button" aria-expanded="false" aria-controls="trap-help" onclick="App.toggleTrapHelp(this)">' +
            icon('i-globe') + '<span>کمک: ترجمه و ساختار</span></button>') +
      '</div>';
  }

  function answerRowHtml() {
    return '<div id="trap-help" class="practice-help" hidden></div>' +
      '<div class="practice-answer-row" role="group" aria-label="انتخاب پاسخ">' +
        '<button type="button" class="btn btn-falso btn-full" onclick="App.answerTrap(0)">' + icon('i-x') + '<span>FALSO</span></button>' +
        '<button type="button" class="btn btn-vero btn-full" onclick="App.answerTrap(1)">' + icon('i-check') + '<span>VERO</span></button>' +
      '</div>';
  }

  function twinHtml(twin) {
    return '<article class="trap-example">' +
      '<div class="trap-statement">' +
        (twin.sign ? '<span class="sign-tile sign-tile-sm"><img src="' + signUrl(twin.sign) + '" alt="تصویر تابلوی همین سؤال" loading="lazy" /></span>' : '') +
        '<p class="statement-it" dir="ltr" lang="it">' + esc(twin.textIt) + '</p>' +
      '</div>' +
      (twin.figure ? '<figure class="practice-sign is-figure"><img src="' + signUrl(twin.figure) + '" alt="شکلِ مربوط به این سؤال" loading="lazy" /></figure>' : '') +
      '<p class="faithful"><span class="faithful-label">ترجمه‌ی وفادار</span>' + esc(twin.translation) + '</p>' +
      '<div class="trap-verdict">' + App.lessonHtml.verdict(twin.answer) + '<p>' + esc(twin.why) + '</p></div>' +
    '</article>';
  }

  function feedbackHtml(round, item) {
    var correct = round.picks[round.index] === item.answer;
    var last = round.index === round.items.length - 1;
    var verdict = correct
      ? icon('i-check') + '<span>درست جواب دادی، پاسخ بانک: <b dir="ltr">' + word(item.answer) + '</b></span>'
      : icon('i-x') + '<span>پاسخت با پاسخ بانک یکی نبود، پاسخ درست: <b dir="ltr">' + word(item.answer) + '</b></span>';
    return '<section class="practice-feedback ' + (correct ? 'is-correct' : 'is-wrong') + '" aria-labelledby="trap-verdict">' +
      '<p id="trap-verdict" class="feedback-verdict">' + verdict + '</p>' +
      '<div class="feedback-block"><h3>چرا؟</h3><p>' + esc(item.why) + '</p>' + App.lessonHtml.rule(item.trap.rule) + '</div>' +
      '<div class="feedback-block"><h3>' + esc(item.trap.title) + '</h3>' +
        '<p class="feedback-small">جمله‌ی جفتش در بانک: همان کلمه را دارد، ولی جوابش برعکس است.</p>' +
        twinHtml(item.twin) +
        '<p class="lesson-takeaway">' + icon('i-sparkles') + '<span>' + esc(item.trap.takeaway) + '</span></p>' +
      '</div>' +
      '<div class="feedback-block"><h3>جمله، تکه‌به‌تکه</h3>' + App.lessonHtml.chunks(item.chunks) + '</div>' +
      '<div class="feedback-block"><h3>ترجمه‌ی وفادار</h3><p>' + esc(item.translation) + '</p></div>' +
      '<div class="feedback-actions">' +
        '<button type="button" class="btn btn-primary btn-full" onclick="App.nextTrap()">' +
          icon(last ? 'i-target' : 'i-chevron-left') + '<span>' + (last ? 'دیدن نتیجه' : 'جمله‌ی بعدی') + '</span></button>' +
        '<button type="button" class="btn btn-secondary btn-sm" onclick="App.openLesson(\'' + esc(item.trap.lessonId) + '\', ' + Number(item.trap.step) + ', \'traps\')">' +
          icon('i-book') + '<span>درسش: ' + esc(item.trap.lessonTitleFa) + '</span></button>' +
      '</div>' +
    '</section>';
  }

  function summaryHtml(round) {
    var right = round.items.filter(function(item, i) { return round.picks[i] === item.answer; }).length;
    return '<section class="empty-state traps-summary">' + icon('i-target') +
      '<h2 tabindex="-1" data-trap-heading>' + fa(right) + ' از ' + fa(round.items.length) + ' را درست جواب دادی</h2>' +
      '<span>این تمرین چیزی ذخیره نمی‌کند و جمله‌هایش به فهرست مرورت اضافه نمی‌شوند.</span>' +
      '<button type="button" class="btn btn-primary btn-sm" onclick="App.newTrapRound()">' + icon('i-review') + '<span>' + fa(round.items.length) + ' جمله‌ی دیگر</span></button>' +
      '<button type="button" class="btn btn-quiet btn-sm" onclick="App.showScreen(\'topics\')">برگشت به فصل‌ها</button>' +
    '</section>';
  }

  function renderTraps(focus) {
    var box = document.getElementById('traps-body');
    var round = state.traps;
    if (!box || !round) return;
    if (round.index >= round.items.length) {
      box.innerHTML = summaryHtml(round);
    } else {
      var item = round.items[round.index];
      var answered = round.picks.length > round.index;
      box.innerHTML = questionHtml(round, item) + (answered ? feedbackHtml(round, item) : answerRowHtml());
    }
    if (focus) {
      window.scrollTo(0, 0);
      var heading = box.querySelector('[data-trap-heading]');
      if (heading) heading.focus({ preventScroll: true });
    }
  }

  function renderTrapsError() {
    var box = document.getElementById('traps-body');
    if (!box) return;
    box.innerHTML = '<div class="empty-state" role="alert">' + icon('i-alert') +
      '<strong>تمرین باز نشد</strong><span>اتصال را بررسی کن.</span>' +
      '<button type="button" class="btn btn-secondary btn-sm" onclick="App.newTrapRound()">' + icon('i-review') + '<span>تلاش دوباره</span></button></div>';
  }

  /** Coming back (e.g. from a lesson opened here) keeps the round where it was. */
  App.loadTraps = function() {
    if (state.traps) {
      renderTraps(false);
      return Promise.resolve(state.traps);
    }
    return App.newTrapRound();
  };

  App.newTrapRound = function() {
    if (state.trapsPromise) return state.trapsPromise;
    var box = document.getElementById('traps-body');
    if (box) box.innerHTML = '<div class="loading-state"><div class="skeleton-line wide"></div><div class="skeleton-line"></div><div class="skeleton-line wide"></div></div>';
    state.trapsPromise = api('GET', '/learn/traps')
      .then(function(data) {
        state.traps = { items: data.items || [], index: 0, picks: [] };
        renderTraps(true);
        return state.traps;
      })
      .catch(function() {
        renderTrapsError();
        return null;
      })
      .then(function(result) {
        state.trapsPromise = null;
        return result;
      });
    return state.trapsPromise;
  };

  App.answerTrap = function(answer) {
    var round = state.traps;
    if (!round || round.picks.length > round.index) return;
    state.traps = Object.assign({}, round, { picks: round.picks.concat([answer]) });
    renderTraps(false);
    var verdict = document.getElementById('trap-verdict');
    if (verdict) verdict.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  };

  App.nextTrap = function() {
    if (!state.traps) return;
    state.traps = Object.assign({}, state.traps, { index: state.traps.index + 1 });
    renderTraps(true);
  };

  App.toggleTrapHelp = function(btn) {
    var box = document.getElementById('trap-help');
    var round = state.traps;
    if (!box || !round) return;
    // Filled on first open, so the translation is not in the page before the learner asks.
    if (!box.innerHTML) {
      var item = round.items[round.index];
      box.innerHTML = App.lessonHtml.chunks(item.chunks) +
        '<p class="faithful"><span class="faithful-label">ترجمه‌ی وفادار</span>' + esc(item.translation) + '</p>';
    }
    box.hidden = !box.hidden;
    btn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
  };

  App.speakTrap = function() {
    var round = state.traps;
    if (round && round.items[round.index]) App.speakItalian(round.items[round.index].textIt);
  };
})();
