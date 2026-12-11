/* ==========================================================================
   個人設定：外觀（主題、字體大小）、字庫顯示、鍵盤操作、
   學習紀錄（儲存狀態、匯出、匯入驗證、合併／覆蓋、清除＋再次確認）、計算規則、
   關於本站（Phase 2.1：開發者、學校、網站簡介、目前版本、字庫資訊、原始年度網站）
   ========================================================================== */
import * as store from '../store.js';
import { getData } from '../data.js';
import { getSettings, setSetting, onSettings, importSettings, FONT_SCALES, VIEW_MODES, DISPLAY_OPTIONS } from '../settings.js';
import { computeStats, RULES } from '../progress.js';
import { esc, icon, fmtNum, fmtTime, toast, modal, downloadJSON } from '../ui.js';
import { ORIGINAL_SITES } from '../nav.js';
import { SITE, CREDIT } from '../site.js';
import * as reviewlog from '../reviewlog.js';
import * as fcSession from '../flashcards/session.js';
import { exportFc, importFc } from '../flashcards/fcsettings.js';
import { FC_SHORTCUTS } from './flashcards.js';
import { SRS_SHORTCUTS } from './review.js';
import * as srs from '../srs/engine.js';
import * as srsSession from '../srs/session.js';
import { fmtDateTime as fmtTw } from '../srs/time.js';
import * as qstore from '../quiz/qstore.js';
import { exportQz, importQz } from '../quiz/qsettings.js';
import { QUIZ_SHORTCUTS } from '../quiz/runner.js';
import * as planner from '../planner/pstore.js';
import * as analytics from '../analytics/engine.js';

const SHORTCUTS = [
  ['/', '跳到搜尋框'],
  ['1～4', '在詞條上：全部字義標記為 不熟悉／模糊印象／大致熟悉／已熟練；在字義上：只標記該字義'],
  ['0', '取消標記（回到尚未學習）'],
  ['F', '收藏／取消收藏目前的詞條或字義'],
  ['Enter', '展開清單列、開啟精簡模式的詞條；在遮罩上按 Enter 顯示答案'],
  ['↑ ↓ 或 J K', '移到上一個／下一個詞條'],
  ['Ctrl／⌘＋Z', '復原上一個熟悉度或收藏變更'],
  ['Esc', '關閉面板或對話框；在搜尋框中清除關鍵字'],
];

export function createSettingsView(root) {
  const data = getData();
  let logCount = null;
  let logSplit = null;
  function srsText() {
    const ps = srsSession.peek();
    if (!ps) return '目前沒有進行中的複習';
    const t = srsSession.tally(ps);
    return ps.status === 'active' ? `進行中：已完成 ${fmtNum(t.handled)} / ${fmtNum(t.total)} 張（${fmtTime(ps.updatedAt)}）` : `上一輪已完成（${fmtTime(ps.finishedAt)}）`;
  }
  function migrationText() {
    const m = srs.getMigration();
    if (!srs.isReady()) return srs.getInitError() ? '讀取失敗（原始紀錄未修改）' : '讀取中…';
    if (!m) return '—';
    const st = m.status === 'done' ? '已完成' : m.status === 'failed' ? '失敗，已保留原始紀錄' : m.status;
    return `v${m.version}・${st}${m.finishedAt ? `（${fmtTw(m.finishedAt)}）` : ''}`;
  }
  function fcText() {
    const fs = fcSession.peek();
    if (!fs) return '目前沒有進行中的練習';
    const t = fcSession.tally(fs);
    return fs.status === 'active' ? `進行中：已完成 ${fmtNum(t.handled)} / ${fmtNum(t.total)} 張（${fmtTime(fs.updatedAt)}）` : `上一輪已完成（${fmtTime(fs.finishedAt)}）`;
  }
  async function refreshLogCount() {
    try {
      const all = await reviewlog.all();
      logCount = all.length;
      logSplit = { flash: all.filter(l => l.source === 'flashcards').length, srs: all.filter(l => l.source === 'srs').length };
    } catch (e) { logCount = 0; logSplit = { flash: 0, srs: 0 }; }
    const dd = root.querySelector('[data-k="logs"]');
    if (dd) dd.textContent = logText();
    const ds = root.querySelector('[data-k="srs-states"]');
    if (ds) ds.textContent = srsStatesText();
  }
  function logText() {
    if (logCount == null) return '計算中…';
    return `${fmtNum(logCount)} 筆（單字卡 ${fmtNum(logSplit.flash)}、智慧複習 ${fmtNum(logSplit.srs)}）`;
  }
  function quizText() {
    const c = qstore.counts();
    const d = qstore.peekDraft();
    return `${fmtNum(c.attempts)} 份測驗、${fmtNum(c.results)} 筆作答結果${d ? '、1 份未交卷' : ''}`;
  }
  function srsStatesText() { return srs.isReady() ? `${fmtNum(srs.allStates().length)} 個字義已排程` : '讀取中…'; }

  function render() {
    const st = getSettings();
    const ss = store.getStatus();
    const stats = computeStats(data);
    const storageText = ss.idb && ss.ls ? 'IndexedDB（主要）＋ localStorage（備援）'
      : ss.idb ? 'IndexedDB（localStorage 無法使用）'
      : ss.ls ? 'localStorage（此瀏覽器無法使用 IndexedDB）'
      : '無法儲存（瀏覽器封鎖了網站資料）';
    const sw = (key, title, desc) => `
      <div class="setting">
        <div class="setting-text"><div class="setting-title" id="lbl-${key}">${title}</div><div class="setting-desc">${desc}</div></div>
        <div class="setting-actions"><label class="switch"><input type="checkbox" data-disp="${key}" aria-labelledby="lbl-${key}" ${st[key] ? 'checked' : ''}><span class="track"></span></label></div>
      </div>`;

    root.innerHTML = `
    <div class="view">
      <header class="page-head">
        <h1 class="page-title">個人設定</h1>
        <p class="page-desc">調整外觀與顯示方式，並管理儲存在此瀏覽器中的學習紀錄。</p>
      </header>

      <section class="section" aria-labelledby="h-appearance">
        <div class="section-head"><h2 class="section-title" id="h-appearance">外觀</h2></div>
        <div class="card settings-group">
          <div class="setting">
            <div class="setting-text"><div class="setting-title">主題</div><div class="setting-desc">「跟隨系統」會依裝置的淺色／深色設定自動切換。</div></div>
            <div class="setting-actions"><div class="toggle-group" role="group" aria-label="主題">
              ${[['light', '淺色', 'sun'], ['dark', '深色', 'moon'], ['system', '跟隨系統', 'monitor']].map(([v, l, i]) =>
                `<button type="button" data-theme-set="${v}" aria-pressed="${st.theme === v}">${icon(i)}${l}</button>`).join('')}
            </div></div>
          </div>
          <div class="setting">
            <div class="setting-text"><div class="setting-title">字體大小</div><div class="setting-desc">調整全站文字大小，例句與字義會一起縮放。</div>
              <p class="font-preview" aria-hidden="true"><span class="w">abandon</span>　v. 放棄；拋棄</p></div>
            <div class="setting-actions"><div class="toggle-group" role="group" aria-label="字體大小">
              ${FONT_SCALES.map(f => `<button type="button" data-font="${f.key}" aria-pressed="${st.fontScale === f.key}">${f.label}</button>`).join('')}
            </div></div>
          </div>
        </div>
      </section>

      <section class="section" aria-labelledby="h-display">
        <div class="section-head"><h2 class="section-title" id="h-display">字庫顯示</h2><span class="section-note">也可在字庫頁工具列的「顯示」快速切換</span></div>
        <div class="card settings-group">
          <div class="setting">
            <div class="setting-text"><div class="setting-title">檢視模式</div><div class="setting-desc">卡片：完整內容；清單：一行一詞、點擊展開；精簡：方格瀏覽、點擊開啟詳細內容。</div></div>
            <div class="setting-actions"><div class="toggle-group" role="group" aria-label="檢視模式">
              ${VIEW_MODES.map(v => `<button type="button" data-view="${v.key}" aria-pressed="${st.viewMode === v.key}">${icon(v.icon)}${v.label}</button>`).join('')}
            </div></div>
          </div>
          ${DISPLAY_OPTIONS.map(o => sw(o.key, o.key === 'expandAll' ? '展開全部（關閉＝收合全部）' : '顯示' + o.label, o.desc)).join('')}
        </div>
      </section>

      <section class="section" aria-labelledby="h-keys">
        <div class="section-head"><h2 class="section-title" id="h-keys">鍵盤操作</h2><span class="section-note">字庫頁：以 Tab 移到詞條或字義後使用</span></div>
        <div class="card settings-group">
          <dl class="kv keys">${SHORTCUTS.map(([k, d]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(d)}</dd>`).join('')}</dl>
          <h3 class="about-subhead" id="h-fc-keys">單字卡</h3>
          <dl class="kv keys" aria-labelledby="h-fc-keys" data-k="fc-keys">${FC_SHORTCUTS.map(([k, d]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(d)}</dd>`).join('')}</dl>
          <h3 class="about-subhead" id="h-rv-keys">智慧複習</h3>
          <dl class="kv keys" aria-labelledby="h-rv-keys" data-k="rv-keys">${SRS_SHORTCUTS.map(([k, d]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(d)}</dd>`).join('')}</dl>
          <h3 class="about-subhead" id="h-qz-keys">自我測驗</h3>
          <dl class="kv keys" aria-labelledby="h-qz-keys" data-k="qz-keys">${QUIZ_SHORTCUTS.map(([k, d]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(d)}</dd>`).join('')}</dl>
        </div>
      </section>

      <section class="section" aria-labelledby="h-records">
        <div class="section-head"><h2 class="section-title" id="h-records">學習紀錄</h2><span class="section-note">每次標記都會自動儲存</span></div>
        <div class="card settings-group">
          <dl class="kv">
            <dt>儲存位置</dt><dd>${esc(storageText)}</dd>
            <dt>最後儲存</dt><dd data-k="saved">${fmtTime(ss.lastSavedAt)}</dd>
            <dt>已學習字義</dt><dd>${fmtNum(stats.learnedSenses)} / ${fmtNum(stats.senses)}</dd>
            <dt>已學習詞條</dt><dd>${fmtNum(stats.learnedEntries)} / ${fmtNum(stats.entries)}</dd>
            <dt>收藏</dt><dd>${fmtNum(stats.favEntries)} 個詞條（個別收藏字義 ${fmtNum(stats.favSenses)} 個）</dd>
            <dt>首次學習</dt><dd>${fmtTime(stats.firstStudiedAt)}</dd>
            <dt>最近學習</dt><dd>${fmtTime(stats.lastStudiedAt)}</dd>
            <dt>作答紀錄</dt><dd data-k="logs">${logText()}</dd>
            <dt>單字卡進度</dt><dd data-k="fc-session">${fcText()}</dd>
            <dt>智慧複習排程</dt><dd data-k="srs-states">${srsStatesText()}</dd>
            <dt>智慧複習進度</dt><dd data-k="srs-session">${srsText()}</dd>
            <dt>排程資料遷移</dt><dd data-k="srs-migration">${esc(migrationText())}</dd>
            <dt>自我測驗</dt><dd data-k="quiz">${esc(quizText())}</dd>
          </dl>
          ${ss.error ? `<div class="setting"><div class="notice">${icon('info')}<span>${esc(ss.error)}</span></div></div>` : ''}
          <div class="setting">
            <div class="setting-text"><div class="setting-title">匯出學習紀錄</div><div class="setting-desc">下載 JSON 備份檔，內含版本資訊、穩定的詞條與字義 ID、熟悉度、收藏、學習時間、全部作答紀錄（單字卡與智慧複習）、每個字義的複習排程、演算法版本、複習設定、未完成的複習進度、自我測驗紀錄（題目快照、作答、錯題本、筆記、複習清單、未交卷的測驗、本機教師題庫）、學習計畫（計畫設定與每日任務紀錄）與顯示設定，可用來備份或換裝置。</div></div>
            <div class="setting-actions"><button type="button" class="btn" data-act="export">${icon('download')}匯出 JSON</button></div>
          </div>
          <div class="setting">
            <div class="setting-text"><div class="setting-title">匯入學習紀錄</div><div class="setting-desc">選擇先前匯出的 JSON 檔（也可匯入舊版備份）；會先驗證格式並顯示內容摘要，再選擇「合併」或「覆蓋」。合併時作答紀錄、測驗與每題結果都以唯一編號去除重複，複習排程與錯題統計由合併後的紀錄重新計算，不會重複累加次數。</div></div>
            <div class="setting-actions">
              <input type="file" accept="application/json,.json" id="import-file" class="sr-only" tabindex="-1">
              <button type="button" class="btn" data-act="import">${icon('upload')}匯入 JSON</button>
            </div>
          </div>
          <div class="setting">
            <div class="setting-text"><div class="setting-title">清除個人學習紀錄</div><div class="setting-desc">刪除此瀏覽器中所有熟悉度、收藏、學習時間、最近瀏覽位置、作答紀錄、複習排程、練習進度、測驗紀錄、錯題本與學習計畫；需要再次確認，無法復原。顯示設定、複習設定、測驗設定與本機教師題庫會保留。</div></div>
            <div class="setting-actions"><button type="button" class="btn danger" data-act="clear">${icon('trash')}清除紀錄</button></div>
          </div>
          <div class="setting">
            <div class="setting-text"><div class="setting-title">由作答紀錄重新建立複習排程</div><div class="setting-desc">依目前所有作答紀錄重新計算每個字義的排程（可重複執行，不會刪除任何紀錄）。一般情況不需要使用；若排程看起來不正確可以試試。</div></div>
            <div class="setting-actions"><button type="button" class="btn" data-act="srs-rebuild" ${srs.isReady() ? '' : 'disabled'}>${icon('refresh')}重新建立</button></div>
          </div>
        </div>
        <p class="section-note note-block">學習紀錄只存在目前這個瀏覽器，不會上傳到任何伺服器。網站更新時會沿用原有紀錄（以永久不變的詞條與字義 ID 對應）；但清除瀏覽器網站資料或使用無痕模式時，紀錄可能會消失，請定期匯出備份。</p>
      </section>

      <section class="section" aria-labelledby="h-rules">
        <div class="section-head"><h2 class="section-title" id="h-rules">熟悉度計算規則</h2></div>
        <div class="card rules"><ol>${RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ol></div>
      </section>

      <section class="section about" data-section="about" aria-labelledby="h-about">
        <div class="section-head"><h2 class="section-title" id="h-about" tabindex="-1">關於本站</h2></div>
        <div class="card settings-group about-card">
          <div class="about-head">
            <span class="brand-mark" aria-hidden="true">G</span>
            <div class="about-title">
              <div class="about-name" lang="en">${esc(SITE.name)}</div>
              <div class="about-sub">${esc(SITE.nameZh)}</div>
            </div>
          </div>
          <p class="about-intro" data-k="intro">${esc(SITE.intro)}</p>
          <dl class="kv about-kv">
            <dt>開發者</dt><dd lang="en" data-k="author">${esc(CREDIT.author)}</dd>
            <dt>學校</dt><dd lang="en" data-k="school">${esc(CREDIT.school)}</dd>
            <dt>目前版本</dt><dd data-k="site-version">v${esc(SITE.version)}（${esc(SITE.phase)}）</dd>
            <dt>更新日期</dt><dd>${esc(SITE.releasedAt)}</dd>
          </dl>
          <h3 class="about-subhead" id="h-data">字庫資訊</h3>
          <dl class="kv about-kv" aria-labelledby="h-data">
            <dt>整合詞條</dt><dd>${fmtNum(data.counts.entries)}（單字 ${fmtNum(data.counts.words)}、片語 ${fmtNum(data.counts.phrases)}）</dd>
            <dt>原始詞卡（出處）</dt><dd>${fmtNum(data.counts.records)}</dd>
            <dt>字義／例句</dt><dd>${fmtNum(data.counts.senses)}／${fmtNum(data.counts.examples)}</dd>
            <dt>收錄年度</dt><dd>${data.years.join('、')}</dd>
            <dt>字庫資料版本</dt><dd>${esc(data.dataVersion || '—')}（資料結構 ${esc(data.schemaVersion || '—')}）</dd>
          </dl>
          <div class="setting">
            <div class="setting-text"><div class="setting-title">原始年度網站</div><div class="setting-desc">開啟原本依大題整理的單字總整理頁面（原檔未修改）。</div></div>
            <div class="setting-actions">${ORIGINAL_SITES.map(o => `<a class="btn sm" href="${esc(o.href)}" target="_blank" rel="noopener">${o.year}${icon('external', 'icon-sm')}</a>`).join('')}</div>
          </div>
        </div>
      </section>
    </div>`;
  }

  function stampName() {
    const d = new Date();
    const p = x => String(x).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  }
  async function doExport() {
    const obj = store.exportData(data.datasetInfo, getSettings());
    // Phase 3：同一個檔案一併備份單字卡作答紀錄與單字卡設定（選用欄位，舊版檔案沒有也能匯入）
    let logs = [];
    try { logs = await reviewlog.all(); } catch (e) { logs = []; }
    obj.reviewLogs = logs;
    obj.counts.reviewLogs = logs.length;
    obj.flashcardSettings = exportFc();
    // Phase 4：智慧複習排程、演算法版本、複習設定、未完成的複習進度（formatVersion 2）
    srsSession.flush();
    if (srs.isReady()) { obj.srs = srs.exportSrs(); obj.counts.srsStates = obj.srs.states.length; }
    // Phase 5：自我測驗（formatVersion 3）：測驗歷史與題目快照、每題作答結果、錯題本附註、複習清單、本機題庫、未交卷的測驗、測驗設定
    qstore.flushDraft();
    obj.quiz = qstore.exportQuiz();
    obj.quizSettings = exportQz();
    obj.counts.quizAttempts = obj.quiz.attempts.length;
    obj.counts.quizResults = obj.quiz.results.length;
    // Phase 6：學習計畫（formatVersion 4）：計畫設定、每日任務快照（目標與實際完成）、計畫偏好
    if (planner.isReady()) { obj.planner = planner.exportPlanner(); obj.counts.studyPlans = obj.planner.plans.length; obj.counts.planDays = obj.planner.days.length; }
    // Phase 7：學習分析（formatVersion 5）：每日熟悉度紀錄（其他分析數字都由上面的紀錄重新計算，不另外備份）
    try { await analytics.snapNow(); } catch (e) { /* noop */ }
    if (analytics.astore.isReady()) { obj.analytics = analytics.astore.exportAnalytics(); obj.counts.analyticsDays = obj.analytics.days.length; }
    downloadJSON(obj, `gsat-vocab-lab-backup-${stampName()}.json`);
    toast(`已匯出 ${fmtNum(obj.entries.length)} 筆詞條紀錄、${fmtNum(obj.senses.length)} 筆字義紀錄、${fmtNum(logs.length)} 筆作答紀錄${obj.srs ? `、${fmtNum(obj.srs.states.length)} 個字義的複習排程` : ''}、${fmtNum(obj.quiz.attempts.length)} 份測驗${obj.planner ? `、${fmtNum(obj.planner.plans.length)} 個學習計畫` : ''}`);
  }

  async function notice(title, msg) {
    await modal({ title, html: `<p>${esc(msg)}</p>`, actions: [{ label: '知道了', kind: 'primary', value: true }] });
  }

  async function doImport(file) {
    let obj;
    if (file.size > 20 * 1024 * 1024) { await notice('無法匯入', '檔案太大（超過 20 MB），不是本網站的學習紀錄檔。'); return; }
    try { obj = JSON.parse(await file.text()); }
    catch (e) { await notice('無法匯入', '檔案不是有效的 JSON 格式。'); return; }
    const parsed = store.parseImport(obj);
    if (!parsed.ok) { await notice('無法匯入', parsed.error); return; }
    const logsParsed = reviewlog.parseLogs(obj.reviewLogs);
    const srsParsed = srs.parseSrs(obj.srs);
    const quizParsed = qstore.parseQuiz(obj.quiz);
    const planParsed = planner.parsePlanner(obj.planner);
    const anParsed = analytics.astore.parseAnalytics(obj.analytics);
    const nSrsLogs = logsParsed.logs.filter(l => l.source === 'srs').length;
    const fcSettings = obj.flashcardSettings && typeof obj.flashcardSettings === 'object' ? obj.flashcardSettings : null;
    const known = parsed.entries.filter(r => data.byId.has(r.id)).length;
    const knownS = parsed.senses.filter(r => data.senseToEntry.has(r.id)).length;
    const unknown = (parsed.entries.length - known) + (parsed.senses.length - knownS);
    const ds = parsed.info.dataset || {};
    const html = `
      <p>檔案「${esc(file.name)}」驗證通過。</p>
      <dl class="kv">
        <dt>匯出時間</dt><dd>${esc(parsed.info.exportedAt ? fmtTime(Date.parse(parsed.info.exportedAt)) : '—')}</dd>
        <dt>備份格式</dt><dd>v${esc(String(parsed.info.formatVersion))}${ds.dataVersion ? `（字庫 ${esc(String(ds.dataVersion))}）` : ''}</dd>
        <dt>詞條紀錄</dt><dd>${fmtNum(parsed.entries.length)} 筆（對應目前字庫 ${fmtNum(known)} 筆）</dd>
        <dt>字義紀錄</dt><dd>${fmtNum(parsed.senses.length)} 筆（對應目前字庫 ${fmtNum(knownS)} 筆）</dd>
        ${logsParsed.present ? `<dt>作答紀錄</dt><dd>${fmtNum(logsParsed.logs.length)} 筆（單字卡 ${fmtNum(logsParsed.logs.length - nSrsLogs)}、智慧複習 ${fmtNum(nSrsLogs)}）</dd>` : ''}
        ${srsParsed.present ? `<dt>複習排程</dt><dd>${fmtNum(srsParsed.states.length)} 個字義${srsParsed.algorithm ? `（${esc(String(srsParsed.algorithm.library || ''))} ${esc(String(srsParsed.algorithm.libraryVersion || ''))}）` : ''}</dd>` : (parsed.info.formatVersion < 2 ? `<dt>複習排程</dt><dd>舊版備份沒有排程，會依作答紀錄自動建立</dd>` : '')}
        ${quizParsed.present ? `<dt>自我測驗</dt><dd>${fmtNum(quizParsed.attempts.length)} 份測驗、${fmtNum(quizParsed.results.length)} 筆作答結果、${fmtNum(Object.keys(quizParsed.notes).length)} 筆錯題附註${quizParsed.draft ? '、1 份未交卷的測驗' : ''}</dd>` : (parsed.info.formatVersion < 3 ? `<dt>自我測驗</dt><dd>舊版備份沒有測驗紀錄，目前的測驗紀錄會保留</dd>` : '')}
        ${anParsed.present ? `<dt>每日熟悉度</dt><dd>${fmtNum(anParsed.days.length)} 天的紀錄（學習分析用）</dd>` : (parsed.info.formatVersion < 5 ? `<dt>每日熟悉度</dt><dd>舊版備份沒有每日熟悉度紀錄，目前的紀錄會保留</dd>` : '')}
        ${planParsed.present ? `<dt>學習計畫</dt><dd>${fmtNum(planParsed.plans.length)} 個計畫、${fmtNum(planParsed.days.length)} 天的每日任務紀錄</dd>` : (parsed.info.formatVersion < 4 ? `<dt>學習計畫</dt><dd>舊版備份沒有學習計畫，目前的計畫會保留</dd>` : '')}
        ${parsed.invalid + logsParsed.invalid + (srsParsed.invalid || 0) + (quizParsed.invalid || 0) + (planParsed.invalid || 0) + (anParsed.invalid || 0) ? `<dt>略過</dt><dd>${fmtNum(parsed.invalid + logsParsed.invalid + (srsParsed.invalid || 0) + (quizParsed.invalid || 0) + (planParsed.invalid || 0) + (anParsed.invalid || 0))} 筆格式不正確</dd>` : ''}
      </dl>
      ${unknown ? `<p class="section-note">有 ${fmtNum(unknown)} 筆紀錄的 ID 不在目前字庫中，仍會保留，待字庫更新後可再次對應。</p>` : ''}
      <div class="radio-list" role="radiogroup" aria-label="匯入方式">
        <label class="radio-item"><input type="radio" name="imode" value="merge" checked><span><span class="t">合併</span><br><span class="d">同一詞條或字義保留較新的紀錄，其他紀錄不受影響。</span></span></label>
        <label class="radio-item"><input type="radio" name="imode" value="replace"><span><span class="t">覆蓋</span><br><span class="d">先清除目前所有紀錄，再匯入檔案內容。</span></span></label>
      </div>
      ${parsed.settings || (srsParsed.present && srsParsed.settings) ? `<label class="opt check-line"><input type="checkbox" name="isettings">一併套用檔案中的顯示設定、主題與複習設定</label>` : ''}`;
    const result = await modal({
      title: '匯入學習紀錄', html,
      actions: [
        { label: '取消', kind: 'ghost', value: null },
        { label: '匯入', kind: 'primary', value: w => ({
          mode: w.querySelector('input[name="imode"]:checked').value,
          settings: !!(w.querySelector('input[name="isettings"]') || {}).checked,
        }) },
      ],
    });
    if (!result) return;
    if (result.mode === 'replace') {
      const ok = await modal({
        title: '確定要覆蓋目前紀錄？', html: `<p>目前的熟悉度、收藏、學習時間、作答紀錄與複習排程會先被清除，再匯入檔案內容。${quizParsed.present ? '測驗紀錄與錯題本也會被檔案內容取代。' : '檔案沒有測驗紀錄，目前的測驗紀錄與錯題本會保留。'}${planParsed.present ? '學習計畫也會被檔案內容取代。' : '檔案沒有學習計畫，目前的學習計畫會保留。'}${anParsed.present ? '每日熟悉度紀錄也會被檔案內容取代。' : ''}此動作無法復原。</p>`,
        actions: [{ label: '先匯出目前紀錄', kind: '', value: 'export' }, { label: '取消', kind: 'ghost', value: null }, { label: '確定覆蓋', kind: 'danger-solid', value: 'ok' }],
      });
      if (ok === 'export') { doExport(); return; }
      if (ok !== 'ok') return;
    }
    if (result.mode === 'replace') { srsSession.clear(); srsSession.clearSprint(); }
    const r = await store.applyImport(parsed, result.mode);
    let nLogs = 0;
    try { nLogs = await reviewlog.importLogs(logsParsed.logs, result.mode); } catch (e) { nLogs = 0; }
    if (result.settings && parsed.settings) importSettings(parsed.settings);
    if (result.settings && fcSettings) importFc(fcSettings);
    let rs = null;
    try { if (srs.isReady()) rs = await srs.applySrsImport(srsParsed, result.mode, { settings: result.settings, session: true }); } catch (e) { console.error(e); }
    let qr = null;
    try { if (quizParsed.present) qr = await qstore.applyQuizImport(quizParsed, result.mode); } catch (e) { console.error(e); }
    if (result.settings && obj.quizSettings && typeof obj.quizSettings === 'object') importQz(obj.quizSettings);
    let pr = null;
    try { if (planParsed.present && planner.isReady()) pr = await planner.applyPlannerImport(planParsed, result.mode); } catch (e) { console.error(e); }
    try { if (anParsed.present && analytics.astore.isReady()) await analytics.astore.applyAnalyticsImport(anParsed, result.mode); await analytics.snapNow(); } catch (e) { console.error(e); }
    toast(result.mode === 'replace' ? '已覆蓋並匯入學習紀錄' : `已合併：更新 ${fmtNum(r.entries)} 筆詞條、${fmtNum(r.senses)} 筆字義紀錄${nLogs ? `、新增 ${fmtNum(nLogs)} 筆作答紀錄` : ''}${rs && rs.changed ? `、重新計算 ${fmtNum(rs.changed)} 個字義的排程` : ''}${qr && (qr.attempts || qr.results) ? `、新增 ${fmtNum(qr.attempts)} 份測驗` : ''}${pr && pr.plans ? `、更新 ${fmtNum(pr.plans)} 個學習計畫` : ''}`);
    render();
    refreshLogCount();
  }

  async function doClear() {
    const first = await modal({
      title: '清除所有學習紀錄？',
      html: `<p>將刪除此瀏覽器中所有熟悉度、收藏、學習時間、最近瀏覽位置、作答紀錄、複習排程、練習進度、測驗紀錄、錯題本、學習計畫與每日熟悉度紀錄，<strong>無法復原</strong>。建議先匯出備份。</p>`,
      actions: [{ label: '先匯出備份', kind: '', value: 'export' }, { label: '取消', kind: 'ghost', value: null }, { label: '繼續', kind: 'danger-solid', value: 'next' }],
    });
    if (first === 'export') { doExport(); return; }
    if (first !== 'next') return;
    const second = await modal({
      title: '再次確認',
      html: `<p>請在下方輸入「清除」兩個字，確認要刪除全部學習紀錄。</p>
        <label class="sr-only" for="confirm-clear">確認文字</label>
        <input class="input" id="confirm-clear" autocomplete="off" placeholder="清除">
        <p class="field-error" id="confirm-err" hidden>請輸入「清除」才能繼續。</p>`,
      onRender: w => { const i = w.querySelector('#confirm-clear'); setTimeout(() => i.focus(), 0); },
      actions: [
        { label: '取消', kind: 'ghost', value: null },
        { label: '確定清除', kind: 'danger-solid', value: w => {
          if (w.querySelector('#confirm-clear').value.trim() === '清除') return 'ok';
          w.querySelector('#confirm-err').hidden = false;
          return undefined;
        } },
      ],
    });
    if (second !== 'ok') return;
    await reviewlog.clearAll();
    fcSession.clear();
    try { await srs.clearAll(); } catch (e) { console.error(e); }
    try { await qstore.clearAll(); } catch (e) { console.error(e); }
    try { await planner.clearAll(); } catch (e) { console.error(e); }
    try { await analytics.astore.clearAll(); } catch (e) { console.error(e); }
    await store.clearAll();
    toast('已清除所有學習紀錄');
    render();
    refreshLogCount();
  }

  function onClick(e) {
    const t = e.target.closest('[data-theme-set]');
    if (t) return; // 由全站監聽處理
    const f = e.target.closest('button[data-font]');
    if (f) { setSetting('fontScale', f.dataset.font); return; }
    const v = e.target.closest('button[data-view]');
    if (v) { setSetting('viewMode', v.dataset.view); return; }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'export') doExport();
    if (a.dataset.act === 'import') root.querySelector('#import-file').click();
    if (a.dataset.act === 'clear') doClear();
    if (a.dataset.act === 'srs-rebuild') doRebuild(a);
  }
  async function doRebuild(btn) {
    btn.disabled = true;
    try {
      const r = await srs.rebuildAll();
      toast(`已依 ${fmtNum(r.logs)} 筆作答紀錄重新建立 ${fmtNum(r.senses)} 個字義的排程（變更 ${fmtNum(r.changed)} 個）`);
    } catch (e) { toast('重新建立失敗，原有排程沒有變更'); }
    btn.disabled = false;
    render();
  }
  function onChange(e) {
    if (e.target.matches('[data-disp]')) setSetting(e.target.dataset.disp, e.target.checked);
    if (e.target.id === 'import-file' && e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      e.target.value = '';
      doImport(f);
    }
  }
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  const unsubS = onSettings(() => {
    const focusKey = document.activeElement && (document.activeElement.dataset.font || document.activeElement.dataset.view || document.activeElement.dataset.themeSet || document.activeElement.dataset.disp);
    render();
    if (focusKey) {
      const el = root.querySelector(`[data-font="${focusKey}"], [data-view="${focusKey}"], [data-theme-set="${focusKey}"], [data-disp="${focusKey}"]`);
      if (el) el.focus({ preventScroll: true });
    }
  });
  const unsubStore = store.subscribe(evt => {
    if (evt.type === 'saved') { const dd = root.querySelector('[data-k="saved"]'); if (dd) dd.textContent = fmtTime(store.getStatus().lastSavedAt); }
    else if (evt.type !== 'error') render();
  });
  const unsubLogs = reviewlog.onLogs(() => refreshLogCount());
  const unsubSrs = srs.subscribe(evt => {
    if (evt.type === 'rate' || evt.type === 'undo') { refreshLogCount(); return; }
    render(); refreshLogCount();
  });
  render();
  refreshLogCount();
  return { destroy() { unsubS(); unsubStore(); unsubLogs(); unsubSrs(); root.removeEventListener('click', onClick); root.removeEventListener('change', onChange); } };
}
