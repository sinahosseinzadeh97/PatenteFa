/** The trap drill (features.md §54): real bank statements, each followed by its twin with the opposite answer. Filled by public/js/traps.js. */
export function renderTrapsScreen(): string {
  return `
<div id="screen-traps" class="screen screen-with-nav">
  <main class="page-container traps-content">
    <header class="page-header">
      <button type="button" onclick="App.handleBackNavigation()" class="icon-button" aria-label="بازگشت به فصل‌ها"><svg class="ui-icon"><use href="#i-chevron-right"/></svg></button>
      <div><span class="page-kicker">تمرین ویژه</span><h1>تله‌های کلمه‌ای</h1><p>هر جمله را بخوان و بگو درست است یا غلط. بعد جمله‌ی جفتش را می‌بینی: همان کلمه را دارد، ولی جوابش برعکس است.</p></div>
    </header>

    <div id="traps-body" class="traps-body" aria-live="polite"><div class="loading-state"><div class="skeleton-line wide"></div><div class="skeleton-line"></div><div class="skeleton-line wide"></div></div></div>
  </main>
</div>`;
}
