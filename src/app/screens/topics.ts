/** Topic list and topic-practice entry. */
export function renderTopicsScreen(): string {
  return `
<div id="screen-topics" class="screen screen-with-nav">
  <main class="page-container topics-content">
    <header class="page-header">
      <button type="button" onclick="App.handleBackNavigation()" class="icon-button" aria-label="بازگشت به خانه"><svg class="ui-icon"><use href="#i-chevron-right"/></svg></button>
      <div><span class="page-kicker">یادگیری و تمرین</span><h1>فصل‌های آموزشی</h1><p>اول درس را بخوان، بعد با سؤال‌های واقعی بانک تمرین کن.</p></div>
    </header>

    <section id="learn-section" class="learn-section" aria-labelledby="learn-heading" tabindex="-1">
      <div class="section-heading-row"><div><span class="section-kicker">یادگیری گام‌به‌گام</span><h2 id="learn-heading">درس‌ها</h2></div><svg class="ui-icon"><use href="#i-route"/></svg></div>
      <button type="button" class="chapter-card glossary-entry" onclick="App.showScreen('glossary')">
        <span class="chapter-head">
          <span class="chapter-badge" aria-hidden="true">۰</span>
          <span class="chapter-head-copy">
            <span class="chapter-kicker">فصل ۰، پیش از شروع</span>
            <span class="chapter-title">واژه‌های تخصصی</span>
            <span class="glossary-entry-hint">فرمان، کلاچ، سواره‌رو، تابلوها و بقیه‌ی واژه‌های آزمون، به ایتالیایی و فارسی، با جستجو</span>
          </span>
          <span class="chapter-toggle" aria-hidden="true"><svg class="ui-icon"><use href="#i-chevron-left"/></svg></span>
        </span>
      </button>
      <button type="button" class="chapter-card glossary-entry" onclick="App.showScreen('traps')">
        <span class="chapter-head">
          <span class="chapter-badge" aria-hidden="true"><svg class="ui-icon"><use href="#i-target"/></svg></span>
          <span class="chapter-head-copy">
            <span class="chapter-kicker">تمرین ویژه، کنار درس‌ها</span>
            <span class="chapter-title">تله‌های کلمه‌ای</span>
            <span class="glossary-entry-hint">کلمه‌هایی مثل <bdi dir="ltr" lang="it">sempre</bdi>، <bdi dir="ltr" lang="it">solo</bdi> و <bdi dir="ltr" lang="it">non</bdi> جواب را تعیین نمی‌کنند. با جمله‌های واقعی بانک تمرین کن و جمله‌ی جفتش را با جواب برعکس ببین.</span>
          </span>
          <span class="chapter-toggle" aria-hidden="true"><svg class="ui-icon"><use href="#i-chevron-left"/></svg></span>
        </span>
      </button>
      <button type="button" class="chapter-card glossary-entry" onclick="App.showScreen('practical')">
        <span class="chapter-head">
          <span class="chapter-badge" aria-hidden="true"><svg class="ui-icon"><use href="#i-audio"/></svg></span>
          <span class="chapter-head-copy">
            <span class="chapter-kicker">بعد از تئوری</span>
            <span class="chapter-title">آزمونِ عملی</span>
            <span class="glossary-entry-hint">دستورهای ممتحن را به ایتالیایی بشنو و معنایشان را تمرین کن، و ببین روزِ آزمون چه می‌گذرد.</span>
          </span>
          <span class="chapter-toggle" aria-hidden="true"><svg class="ui-icon"><use href="#i-chevron-left"/></svg></span>
        </span>
      </button>
      <div id="learn-chapter" class="learn-chapter" aria-live="polite"><div class="loading-state"><div class="skeleton-line wide"></div><div class="skeleton-line"></div></div></div>
    </section>

    <div class="section-heading-row practice-heading-row"><div><span class="section-kicker">تمرین با سؤال‌های واقعی</span><h2>تمرین موضوعی</h2></div></div>

    <div class="search-field">
      <svg class="ui-icon"><use href="#i-search"/></svg>
      <label for="topics-search-input" class="visually-hidden">جستجو در موضوع‌ها</label>
      <input type="search" id="topics-search-input" placeholder="نام موضوع یا کلمه کلیدی" class="form-control" oninput="App.filterTopics()" autocomplete="off" />
    </div>

    <div id="topics-list-container" class="topics-list-container" aria-live="polite"><div class="loading-state"><div class="skeleton-line wide"></div><div class="skeleton-line"></div><div class="skeleton-line wide"></div></div></div>
  </main>
</div>`;
}
