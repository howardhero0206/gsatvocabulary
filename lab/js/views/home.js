/* ==========================================================================
   學習總覽（Dashboard）：所有數字皆由字庫與個人紀錄即時計算；新使用者從 0 開始
   ========================================================================== */
import * as store from '../store.js';
import { LEVELS } from '../levels.js';
import { getData } from '../data.js';
import { getLastView } from '../settings.js';
import { computeStats, RULES } from '../progress.js';
import { esc, icon, fmtNum, fmtPct, fmtTime } from '../ui.js';
import { ORIGINAL_SITES, openLibraryWith, setPendingScroll } from '../nav.js';
import { CREDIT } from '../site.js';
import { peek as peekFlashcards, tally as fcTally } from '../flashcards/session.js';
import { MODE_LABEL } from '../flashcards/deck.js';

export function createHomeView(root) {
  const data = getData();

  function relTime(ts) {
    if (!ts) return '';
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return '剛剛';
    if (m < 60) return `${m} 分鐘前`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} 小時前`;
    const d = Math.round(h / 24);
    return d < 30 ? `${d} 天前` : fmtTime(ts).slice(0, 10);
  }

  /* 單字卡：有尚未完成的一輪時顯示「繼續練習」（Phase 3） */
  function flashcardCard() {
    const fs = peekFlashcards();
    const active = fs && fs.status === 'active';
    const t = active ? fcTally(fs) : null;
    return `<section class="card resume fc-home" aria-labelledby="h-fc" data-fc-home="${active ? 'active' : 'idle'}">
        <div class="resume-icon">${icon('cards')}</div>
        <div class="resume-body">
          <h2 class="resume-title" id="h-fc">${active ? '繼續單字卡練習' : '單字卡練習'}</h2>
          ${active
            ? `<p class="resume-desc">上次練習：${esc(MODE_LABEL[fs.config && fs.config.mode] || '單字卡')}・已完成 <strong>${fmtNum(t.handled)}</strong> / ${fmtNum(t.total)} 張（${esc(relTime(fs.updatedAt))}）</p>`
            : `<p class="resume-desc">點一下翻面、左右滑動標記會與不會，評價會直接更新妳每個字義的熟悉度。</p>`}
        </div>
        ${active
          ? `<a class="btn primary" href="#/flashcards?resume=1">繼續練習${icon('arrow-right')}</a>`
          : `<a class="btn" href="#/flashcards">開始單字卡</a>`}
      </section>`;
  }

  function render() {
    const st = computeStats(data);
    const lv = getLastView();
    const lastEntry = lv && data.byId.get(lv.entryId);
    const weakEntries = data.entries.filter(e => (e.senses || []).some(s => store.getSenseLevel(s.senseId) === 1)).length;
    const vagueEntries = data.entries.filter(e => (e.senses || []).some(s => store.getSenseLevel(s.senseId) === 2)).length;
    const isNew = !st.learnedSenses && !st.favEntries;

    const tile = (label, value, foot, attrs = '') =>
      `<div class="card stat" ${attrs}><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`;

    root.innerHTML = `
    <div class="view">
      <header class="page-head home-head">
        <div>
          <p class="hero-eyebrow">GSAT Vocabulary Lab</p>
          <h1 class="page-title">學習總覽</h1>
          <p class="hero-motto" lang="en">${esc(CREDIT.motto)}</p>
          <p class="page-desc">${isNew
            ? '歡迎使用！在字庫中為每個字義標記熟悉度，這裡會即時統計妳的學習進度。'
            : `首次學習 ${esc(fmtTime(st.firstStudiedAt))}｜最近學習 ${esc(fmtTime(st.lastStudiedAt))}`}</p>
        </div>
        <div class="hero-actions">
          <a class="btn primary" href="#/library">${icon('book')}瀏覽歷屆學測字庫</a>
        </div>
      </header>

      <section class="card resume" aria-labelledby="h-resume">
        <div class="resume-icon">${icon('clock')}</div>
        <div class="resume-body">
          <h2 class="resume-title" id="h-resume">接續上次瀏覽</h2>
          ${lastEntry
            ? `<p class="resume-desc">上次看到 <strong class="resume-word">${esc(lastEntry.headword)}</strong>（${lv.view === 'my' ? '我的單字本' : '歷屆學測字庫'}・${esc(relTime(lv.at))}）</p>`
            : `<p class="resume-desc">還沒有瀏覽紀錄。開始瀏覽字庫後，這裡會記住妳看到的位置。</p>`}
        </div>
        ${lastEntry
          ? `<button type="button" class="btn primary" data-act="resume">繼續${icon('arrow-right')}</button>`
          : `<a class="btn" href="#/library">從 A 開始</a>`}
      </section>

      ${flashcardCard()}

      <section class="section" aria-labelledby="h-stats">
        <div class="section-head"><h2 class="section-title" id="h-stats">學習統計</h2><span class="section-note">依個別字義的熟悉度即時計算</span></div>
        <div class="stats">
          ${tile('全部詞條', fmtNum(st.entries), `單字 ${fmtNum(data.counts.words)}・片語 ${fmtNum(data.counts.phrases)}`, 'data-stat="entries"')}
          ${tile('全部字義', fmtNum(st.senses), `原題 ${fmtNum(data.counts.original)}・延伸 ${fmtNum(st.senses - data.counts.original)}`, 'data-stat="senses"')}
          ${tile('已學習詞條', fmtNum(st.learnedEntries), `占全部 ${fmtPct(st.learnedEntries, st.entries)}`, 'data-stat="learnedEntries"')}
          ${tile('已熟練詞條', fmtNum(st.masteredEntries), '所有字義皆已熟練', 'data-stat="masteredEntries"')}
          ${tile('已熟練字義', fmtNum(st.masteredSenses), `已學習字義 ${fmtNum(st.learnedSenses)}`, 'data-stat="masteredSenses"')}
          ${tile('尚未學習', fmtNum(st.unlearnedEntries) + '<span class="unit">詞條</span>', `${fmtNum(st.unlearnedSenses)} 個字義尚未標記`, 'data-stat="unlearned"')}
          ${tile('個人收藏', fmtNum(st.favEntries) + '<span class="unit">詞條</span>', `其中個別收藏字義 ${fmtNum(st.favSenses)} 個`, 'data-stat="fav"')}
          ${tile('字義掌握率', fmtPct(st.masteredSenses, st.senses), `已熟練 ${fmtNum(st.masteredSenses)} / ${fmtNum(st.senses)} 個字義`, 'data-stat="mastery"')}
        </div>
      </section>

      <section class="section" aria-labelledby="h-dist">
        <div class="section-head"><h2 class="section-title" id="h-dist">字義熟悉度分布</h2><span class="section-note">點選各級可直接查看該熟悉度的字義</span></div>
        <div class="card progress-card">
          <div class="dist-bar" role="img" aria-label="${LEVELS.map(l => `${l.label} ${st.senseDist[l.value]} 個字義`).join('，')}">
            ${LEVELS.map(l => st.senseDist[l.value] ? `<span class="lv-${l.value}" style="width:${(st.senseDist[l.value] / st.senses) * 100}%"></span>` : '').join('')}
          </div>
          <div class="dist-legend">
            ${LEVELS.map(l => `<button type="button" class="dist-item" data-level="${l.value}">
              <span class="top"><span class="lv-dot lv-${l.value}"></span>${l.label}</span>
              <span class="num">${fmtNum(st.senseDist[l.value])}</span>
              <span class="pct">${fmtPct(st.senseDist[l.value], st.senses)}</span>
            </button>`).join('')}
          </div>
        </div>
      </section>

      <section class="section" aria-labelledby="h-quick">
        <div class="section-head"><h2 class="section-title" id="h-quick">快速進入</h2></div>
        <div class="quick">
          <button type="button" class="quick-item" data-quick="weak">
            <span class="qi-icon">${icon('target')}</span>
            <span><span class="qi-title">不熟悉單字清單</span><span class="qi-desc">${weakEntries ? `${fmtNum(weakEntries)} 個詞條有標記為「不熟悉」的字義` : '目前沒有標記為「不熟悉」的字義'}</span></span>
          </button>
          <button type="button" class="quick-item" data-quick="vague">
            <span class="qi-icon">${icon('refresh')}</span>
            <span><span class="qi-title">模糊印象清單</span><span class="qi-desc">${vagueEntries ? `${fmtNum(vagueEntries)} 個詞條有標記為「模糊印象」的字義` : '目前沒有標記為「模糊印象」的字義'}</span></span>
          </button>
          <button type="button" class="quick-item" data-quick="new">
            <span class="qi-icon">${icon('shuffle')}</span>
            <span><span class="qi-title">隨機學習新詞條</span><span class="qi-desc">從 ${fmtNum(st.unlearnedEntries)} 個尚未學習的詞條隨機開始</span></span>
          </button>
          <a class="quick-item" href="#/my">
            <span class="qi-icon">${icon('star')}</span>
            <span><span class="qi-title">我的單字本</span><span class="qi-desc">${st.favEntries ? `${fmtNum(st.favEntries)} 個收藏詞條` : '還沒有收藏'}</span></span>
          </a>
        </div>
      </section>

      <section class="section" aria-labelledby="h-years">
        <div class="section-head"><h2 class="section-title" id="h-years">各年度學習進度</h2><span class="section-note">依該年度出處的字義計算</span></div>
        <div class="table-wrap"><div class="card">
          <table class="year-table">
            <thead><tr><th scope="col">年度</th><th scope="col" class="num">詞條</th><th scope="col" class="num">字義</th><th scope="col" class="num hide-sm">已學習</th><th scope="col" class="num">已熟練</th><th scope="col" class="hide-sm">熟悉度分布</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead>
            <tbody>
              ${st.byYear.map(r => `<tr data-row-year="${r.year}">
                <th scope="row"><strong>${r.year}</strong> 學測</th>
                <td class="num">${fmtNum(r.entries)}</td>
                <td class="num">${fmtNum(r.senses)}</td>
                <td class="num hide-sm">${fmtNum(r.learned)}</td>
                <td class="num">${fmtNum(r.mastered)}<span class="pct-sm">${fmtPct(r.mastered, r.senses)}</span></td>
                <td class="hide-sm"><div class="mini-bar" role="img" aria-label="${LEVELS.map(l => `${l.label} ${r.dist[l.value]}`).join('，')}">${LEVELS.map(l => r.dist[l.value] ? `<span class="lv-${l.value}" style="width:${(r.dist[l.value] / r.senses) * 100}%"></span>` : '').join('')}</div></td>
                <td class="act"><button type="button" class="btn sm" data-year="${r.year}">查看</button></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div></div>
      </section>

      <section class="section" aria-labelledby="h-rules">
        <div class="section-head"><h2 class="section-title" id="h-rules">熟悉度計算規則</h2></div>
        <div class="card rules">
          <ol>${RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
        </div>
      </section>

      <section class="section" aria-labelledby="h-origin">
        <div class="section-head"><h2 class="section-title" id="h-origin">原始年度網站</h2><span class="section-note">保留原本依大題整理的版面</span></div>
        <div class="origin-grid">
          ${ORIGINAL_SITES.map(o => `<a class="origin-link" href="${esc(o.href)}" target="_blank" rel="noopener">
            <span class="y">${o.year}</span><span class="d">學測單字總整理 ${icon('external', 'icon-sm')}</span></a>`).join('')}
        </div>
      </section>
    </div>`;
  }

  function onClick(e) {
    if (e.target.closest('[data-act="resume"]')) {
      const lv = getLastView();
      if (!lv) return;
      setPendingScroll(lv.entryId);
      const hash = lv.view === 'my' ? '#/my' : '#/library';
      if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash;
      return;
    }
    const lv = e.target.closest('[data-level]');
    if (lv) { openLibraryWith({ levels: [Number(lv.dataset.level)] }); return; }
    const yr = e.target.closest('[data-year]');
    if (yr) { openLibraryWith({ years: [Number(yr.dataset.year)], sort: 'question' }); return; }
    const q = e.target.closest('[data-quick]');
    if (!q) return;
    if (q.dataset.quick === 'weak') openLibraryWith({ levels: [1], sort: 'alpha' });
    if (q.dataset.quick === 'vague') openLibraryWith({ levels: [2], sort: 'alpha' });
    if (q.dataset.quick === 'new') openLibraryWith({ learned: 'unlearned', sort: 'random', seed: 1 + Math.floor(Math.random() * 2147483646) });
  }
  root.addEventListener('click', onClick);

  const unsub = store.subscribe(evt => { if (evt.type !== 'saved' && evt.type !== 'error') render(); });
  render();
  return { destroy() { unsub(); root.removeEventListener('click', onClick); } };
}
