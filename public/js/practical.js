/**
 * public/js/practical.js
 * The examiner-command drill on the practical exam screen (features.md §55): hear a command
 * in Italian without seeing it, pick its Persian meaning, then see the text. Missed commands
 * can be saved to the word list, whose flashcards are the app's existing review loop.
 * Classic script loaded after glossary.js; shares the `state`, `api` and `App` globals
 * (src/app/client.ts). Nothing is stored server-side except a saved word.
 */
(function() {
  'use strict';

  state.drill = null; // { items, savedTerms, index, picks, showText }

  // One clip at a time: a new tap stops the one still playing.
  var player = null;

  /**
   * Plays a recorded clip (ElevenLabs, public/audio/practical/). A clip that cannot load
   * falls back to the device's Italian voice; a blocked autoplay does not, since the
   * learner can tap «گوش کن» and hear the real recording.
   */
  App.playItalianClip = function(src, text) {
    if (player) player.pause();
    if (!src) return App.speakItalian(text);
    player = new Audio(src);
    player.play().catch(function(err) {
      if (!err || err.name !== 'NotAllowedError') App.speakItalian(text);
    });
  };

  function esc(value) { return App.escapeHtml(value == null ? '' : String(value)); }
  function fa(n) { return Number(n || 0).toLocaleString('fa-IR'); }
  function icon(id) { return '<svg class="ui-icon" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function body() { return document.getElementById('drill-body'); }
  function current() { return state.drill && state.drill.items[state.drill.index]; }

  function speakCurrent() {
    var item = current();
    if (item) App.playItalianClip(item.audio, item.it);
  }

  function itBlock(item) {
    return '<p class="drill-it" dir="ltr" lang="it">' + esc(item.it) + '</p>';
  }

  function renderQuestion() {
    var d = state.drill;
    var item = current();
    var box = body();
    if (!box || !item) return;
    var picked = d.picks[d.index];
    var answered = picked !== undefined;
    var choices = item.choices.map(function(choice, k) {
      var cls = !answered ? '' : choice === item.fa ? ' is-right' : k === picked ? ' is-wrong' : '';
      var mark = answered && choice === item.fa ? icon('i-check') : answered && k === picked ? icon('i-x') : '';
      return '<button type="button" class="drill-choice' + cls + '"' + (answered ? ' disabled' : '') +
        ' onclick="App.pickDrill(' + k + ')">' + mark + '<span>' + esc(choice) + '</span></button>';
    }).join('');

    var listen = '<button type="button" class="btn btn-secondary drill-listen" onclick="App.replayDrill()">' + icon('i-audio') +
      '<span>' + (answered ? 'دوباره بشنو' : 'گوش کن') + '</span></button>';
    var showText = answered || d.showText;
    var textArea = showText
      ? itBlock(item)
      : '<button type="button" class="drill-reveal" onclick="App.revealDrillText()">صدا را نمی‌شنوی؟ متن را نشان بده</button>';

    var feedback = '';
    if (answered) {
      var right = item.choices[picked] === item.fa;
      feedback = '<div class="practice-feedback ' + (right ? 'is-correct' : 'is-wrong') + '">' +
        '<p class="feedback-verdict" role="status">' + icon(right ? 'i-check' : 'i-x') +
          '<span>' + (right ? 'درست فهمیدی.' : 'معنایش این بود: ' + esc(item.fa)) + '</span></p>' +
        (item.note ? '<p class="feedback-small">' + esc(item.note) + '</p>' : '') +
      '</div>' +
      '<button type="button" class="btn btn-primary drill-next" onclick="App.nextDrill()"><span>' +
        (d.index + 1 < d.items.length ? 'دستورِ بعدی' : 'دیدنِ نتیجه') + '</span>' + icon('i-chevron-left') + '</button>';
    }

    box.innerHTML =
      '<p class="drill-progress">' + fa(d.index + 1) + ' از ' + fa(d.items.length) + '</p>' +
      '<div class="drill-prompt">' + listen + textArea + '</div>' +
      '<div class="drill-choices" role="group" aria-label="معنای این دستور چیست؟">' + choices + '</div>' +
      feedback;
  }

  function savedLabel(isSaved) {
    return isSaved ? icon('i-check') + '<span>در واژه‌نامه</span>' : '<span>+ واژه‌نامه</span>';
  }

  function renderSummary() {
    var d = state.drill;
    var box = body();
    if (!box) return;
    var missed = [];
    var right = 0;
    d.items.forEach(function(item, i) {
      if (item.choices[d.picks[i]] === item.fa) right++;
      else missed.push(i);
    });
    var rows = missed.map(function(i) {
      var item = d.items[i];
      var isSaved = d.savedTerms.indexOf(item.it) !== -1;
      return '<li class="term-row">' +
        '<div class="term-copy"><span class="term-it" dir="ltr" lang="it">' + esc(item.it) + '</span><span class="term-fa">' + esc(item.fa) + '</span></div>' +
        '<div class="term-actions">' +
          '<button type="button" class="icon-button" onclick="App.speakDrillItem(' + i + ')" aria-label="شنیدن ' + esc(item.it) + '">' + icon('i-audio') + '</button>' +
          '<button type="button" class="btn btn-secondary btn-sm term-save' + (isSaved ? ' is-saved' : '') + '"' + (isSaved ? ' disabled' : '') +
            ' onclick="App.saveDrillItem(' + i + ', this)">' + savedLabel(isSaved) + '</button>' +
        '</div></li>';
    }).join('');

    box.innerHTML =
      '<p class="drill-score"><strong>' + fa(right) + ' از ' + fa(d.items.length) + '</strong> دستور را درست فهمیدی.</p>' +
      (missed.length
        ? '<p class="practical-lead">این‌ها را اشتباه فهمیدی. به واژه‌نامه اضافه‌شان کن تا فردا با کارت‌ها مرورشان کنی.</p><ul class="term-list">' + rows + '</ul>'
        : '<p class="practical-lead">همه را درست فهمیدی. یک دورِ دیگر جمله‌های تازه می‌آورد.</p>') +
      '<button type="button" class="btn btn-primary drill-start" onclick="App.startDrill()">' + icon('i-review') + '<span>دورِ دیگر</span></button>';
  }

  function renderError() {
    var box = body();
    if (!box) return;
    box.innerHTML = '<div class="empty-state" role="alert">' + icon('i-alert') +
      '<strong>دستورها بارگذاری نشدند</strong><span>اتصال را بررسی کن و دوباره تلاش کن.</span>' +
      '<button type="button" class="btn btn-secondary btn-sm" onclick="App.startDrill()">' + icon('i-review') + '<span>تلاش دوباره</span></button></div>';
  }

  App.startDrill = function() {
    var box = body();
    if (box) box.innerHTML = '<div class="loading-state"><div class="skeleton-line wide"></div><div class="skeleton-line"></div></div>';
    return api('GET', '/learn/practical')
      .then(function(data) {
        state.drill = { items: data.items || [], savedTerms: data.savedTerms || [], index: 0, picks: [], showText: false };
        if (!state.drill.items.length) return renderError();
        renderQuestion();
        speakCurrent();
      })
      .catch(renderError);
  };

  App.replayDrill = speakCurrent;

  App.revealDrillText = function() {
    if (!state.drill) return;
    state.drill.showText = true;
    renderQuestion();
  };

  App.pickDrill = function(k) {
    var d = state.drill;
    if (!d || d.picks[d.index] !== undefined) return;
    d.picks[d.index] = k;
    renderQuestion();
  };

  App.nextDrill = function() {
    var d = state.drill;
    if (!d) return;
    d.index++;
    d.showText = false;
    if (d.index >= d.items.length) return renderSummary();
    renderQuestion();
    speakCurrent();
  };

  App.speakDrillItem = function(i) {
    var item = state.drill && state.drill.items[i];
    if (item) App.playItalianClip(item.audio, item.it);
  };

  App.saveDrillItem = async function(i, btn) {
    var d = state.drill;
    var item = d && d.items[i];
    if (!item || btn.disabled) return;
    btn.disabled = true;
    btn.innerHTML = '<span>در حال ذخیره…</span>';
    try {
      await api('POST', '/vocab', { termIt: item.it, termFa: item.fa, note: item.note || undefined });
      d.savedTerms = d.savedTerms.concat(item.it);
      btn.classList.add('is-saved');
      btn.innerHTML = savedLabel(true);
      App.toast('«' + item.it + '» به واژه‌نامه اضافه شد.');
    } catch (e) {
      btn.disabled = false;
      btn.innerHTML = '<span>ذخیره نشد، دوباره</span>';
    }
  };
})();
