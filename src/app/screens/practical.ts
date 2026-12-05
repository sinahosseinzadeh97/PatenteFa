/**
 * The practical exam screen (features.md §55): the examiner-command drill (filled by
 * public/js/practical.js from GET /api/learn/practical), what to say when a command is
 * not understood, and the sourced guide from foglio rosa to licence.
 */
import { LEARNER_PHRASES, PRACTICAL_GUIDE, audioPath, type GuideSection } from "../../content/practical.js";

function html(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const LATIN_RUN = /([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9'’ ./]*[A-Za-zÀ-ÿ0-9]|[A-Za-zÀ-ÿ])/;

/** Latin runs inside Persian (foglio rosa, DM 294/2025) keep their own direction. */
function mixed(text: string): string {
  return text.split(LATIN_RUN).map((part, i) => (i % 2 ? `<bdi dir="ltr" lang="it">${html(part)}</bdi>` : html(part))).join("");
}

function phraseRow(phrase: { it: string; fa: string }): string {
  return `<li class="term-row">
        <div class="term-copy"><span class="term-it" dir="ltr" lang="it">${html(phrase.it)}</span><span class="term-fa">${html(phrase.fa)}</span></div>
        <div class="term-actions"><button type="button" class="icon-button" data-it="${html(phrase.it)}" data-audio="${audioPath(phrase.it)}" onclick="App.playItalianClip(this.dataset.audio, this.dataset.it)" aria-label="شنیدن ${html(phrase.it)}"><svg class="ui-icon"><use href="#i-audio"/></svg></button></div>
      </li>`;
}

function guideSection(section: GuideSection): string {
  const points = section.points.map((point) => `<li>${mixed(point)}</li>`).join("");
  const sources = section.sources
    .map((source) => `<li><a href="${html(source.url)}" target="_blank" rel="noopener noreferrer">${html(source.label)}</a></li>`)
    .join("");
  return `<details class="guide-section" id="guide-${section.id}">
        <summary><span>${html(section.titleFa)}</span><svg class="ui-icon" aria-hidden="true"><use href="#i-chevron-down"/></svg></summary>
        <ul class="guide-points">${points}</ul>
        <p class="guide-sources-label">منبع</p>
        <ul class="guide-sources">${sources}</ul>
      </details>`;
}

export function renderPracticalScreen(): string {
  return `
<div id="screen-practical" class="screen screen-with-nav">
  <main class="page-container practical-content">
    <header class="page-header">
      <button type="button" onclick="App.handleBackNavigation()" class="icon-button" aria-label="بازگشت به فصل‌ها"><svg class="ui-icon"><use href="#i-chevron-right"/></svg></button>
      <div><span class="page-kicker">بعد از تئوری</span><h1>آزمونِ عملی</h1><p>ممتحن دستورها را بلند و به ایتالیایی می‌گوید، و در ماشین کسی برایت ترجمه نمی‌کند. اینجا شنیدنشان را تمرین کن و ببین روزِ آزمون چه می‌گذرد.</p></div>
    </header>

    <section class="practical-block" aria-labelledby="drill-heading">
      <div class="section-heading-row"><div><span class="section-kicker">تمرینِ شنیداری</span><h2 id="drill-heading">دستورهای ممتحن</h2></div><svg class="ui-icon" aria-hidden="true"><use href="#i-audio"/></svg></div>
      <div id="drill-body" class="drill-body" aria-live="polite">
        <p class="drill-intro">هر دستور را می‌شنوی، بی‌آنکه متنش را ببینی. معنایش را انتخاب کن. اگر لازم شد، دوباره گوش کن؛ در ماشین هم می‌توانی بخواهی تکرار کند.</p>
        <button type="button" class="btn btn-primary drill-start" onclick="App.startDrill()"><svg class="ui-icon" aria-hidden="true"><use href="#i-audio"/></svg><span>شروعِ تمرین</span></button>
        <p class="drill-honest">این جمله‌ها فهرستِ رسمی نیستند: جمله‌های رایجِ ممتحن‌ها و مربی‌ها هستند و هر ممتحن کمی متفاوت حرف می‌زند.</p>
      </div>
    </section>

    <section class="practical-block" aria-labelledby="phrases-heading">
      <div class="section-heading-row"><div><span class="section-kicker">جمله‌هایی که خودت می‌گویی</span><h2 id="phrases-heading">اگر نفهمیدی، بپرس</h2></div></div>
      <p class="practical-lead">حدس نزن. پیچیدن به سمتِ اشتباه از پرسیدن بدتر است.</p>
      <ul class="term-list">
      ${LEARNER_PHRASES.map(phraseRow).join("\n      ")}
      </ul>
    </section>

    <section class="practical-block" aria-labelledby="guide-heading">
      <div class="section-heading-row"><div><span class="section-kicker">قدم‌به‌قدم، با منبع</span><h2 id="guide-heading">از مجوزِ تمرین تا گواهینامه</h2></div><svg class="ui-icon" aria-hidden="true"><use href="#i-route"/></svg></div>
      ${PRACTICAL_GUIDE.map(guideSection).join("\n      ")}
      <button type="button" class="btn btn-secondary practical-glossary" onclick="App.showScreen('glossary')"><svg class="ui-icon" aria-hidden="true"><use href="#i-book"/></svg><span>واژه‌های خودرو و آزمون، در فصل ۰</span></button>
    </section>
  </main>
</div>`;
}
