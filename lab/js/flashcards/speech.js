/* ==========================================================================
   英文發音（Phase 3；v8.3.2 手機發音修正）：只使用瀏覽器內建的 Web Speech API（speechSynthesis），
   不呼叫任何付費或外部語音服務。單字卡、智慧複習、自我測驗、自動朗讀與設定試聽都經過這個模組。
   - 美式／英式依裝置實際可用的語音為準；找不到指定口音時改用其他英文語音，並在設定中說明。
   - 每次播放前先停止上一段語音；切換卡片、離開頁面時也會停止。
   v8.3.2 手機版沒有聲音的修正：
   1. 沒有其他語音在播放時，在點擊當下「同步」送出朗讀（iPhone／iPad 的 Safari 只接受使用者點擊中送出的朗讀，
      計時器延遲送出時可能被直接丟棄）；有語音正在播放時才先停止、稍候再送出（避免部分瀏覽器吞掉新的朗讀）。
   2. iPhone／iPad：第一次在有發音功能的頁面點擊時先啟用語音（prime），之後的自動朗讀（聽力題、自動發音）才有聲音。
   3. 朗讀前若語音引擎停在「暫停」狀態先恢復；保留目前朗讀的參照，避免被回收後收不到結束事件。
   4. 語音語言代碼統一為 en-US 格式（部分 Android 瀏覽器回傳 en_us）；排除 Apple 的特效／復古語音
      （Albert、Bubbles、Whisper、Eddy 等），避免自動選到怪聲或極小聲的語音。
   5. 朗讀失敗或逾時沒有開始時，改用裝置預設語音重試一次；仍失敗才通知畫面顯示「聽不到發音」說明。
   v8.3.4 修正（iPad 自我測驗聽音辨義按「重播發音」沒有聲音）：
   6. 移除 v8.3.2 的「網頁音訊設為播放類型（navigator.audioSession）＋播放無聲音訊」：
      WebKit 的網頁語音使用自己的音訊工作階段，這兩項無法讓語音在靜音模式下出聲（有實機回報證實），
      而 iOS 27.0～27.2 的網頁語音與 <audio> 會互相中斷（WebKit bug 218815），可能讓之後的朗讀都沒有聲音。
      靜音模式下 iPhone／iPad 的網頁語音不會出聲，改以畫面提示請學生關閉靜音。
   7. 從背景回到前景時，如果語音引擎留著不屬於本站目前朗讀的佇列（卡住），先清除，下一次按發音就能播放。
   8. 手機／平板的聽力題提示（deviceHint）；問題回報資訊加入開啟方式（主畫面 App／瀏覽器）、引擎狀態與最近 5 次朗讀結果。
   ========================================================================== */

import { getVoice as voicePrefs } from '../voice.js';

const W = typeof window !== 'undefined' ? window : null;
const NAV = typeof navigator !== 'undefined' ? navigator : null;
const UA = (NAV && NAV.userAgent) || '';
const synth = W && W.speechSynthesis ? W.speechSynthesis : null;
const Utter = W ? W.SpeechSynthesisUtterance : null;
let voiceCache = [];
const listeners = new Set();
const failListeners = new Set();
let token = 0;
let repeatTimer = null;
let watchdog = null;
let current = null;        // 目前朗讀中的 utterance（保留參照：Chrome 會回收沒有被參照的 utterance，之後就不會觸發 end 事件）
let primed = false;
let inGesture = false;     // 目前是否在使用者點擊／按鍵事件中（autoUnlock 設定）
let lastCancelAt = -1e9;
let lastResult = null;     // 最近一次朗讀結果（問題回報資訊用）
const recent = [];         // v8.3.4：最近 5 次朗讀結果（問題回報資訊用；只記成功或失敗代碼，不記朗讀內容）

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export function supported() { return !!(synth && Utter); }

/* iPhone／iPad（含以電腦版網站模式開啟的 iPad：UA 為 Macintosh 但有多點觸控） */
export const appleTouch = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && !!NAV && (NAV.maxTouchPoints || 0) > 1);
/* 需要先在點擊中啟用語音的裝置（WebKit 在 iOS／iPadOS 的限制） */
export function needsUnlock() { return supported() && appleTouch && !primed; }
export const android = /Android/i.test(UA);
/* v8.3.4：聽力題下方的裝置提示（只在手機／平板顯示；電腦版回傳空字串） */
export function deviceHint() {
  if (!supported()) return '';
  if (appleTouch) return '聽不到聲音？iPhone／iPad 開著靜音模式時網頁發音不會出聲，請先關閉靜音，再調高音量。';
  if (android) return '聽不到聲音？請按音量鍵調高「媒體」音量。';
  return '';
}
/* 主畫面 App（加入主畫面後開啟）或一般瀏覽器 */
export function displayMode() {
  try {
    if (NAV && NAV.standalone) return '主畫面 App';
    if (W && W.matchMedia && W.matchMedia('(display-mode: standalone)').matches) return '主畫面 App';
  } catch (e) { /* noop */ }
  return '瀏覽器';
}
/* App 內建瀏覽器：語音支援常不完整（例如部分 Android 版本完全沒有語音） */
export function inAppBrowser() {
  if (/ Line\/\d/.test(UA)) return 'LINE';
  if (/FBAN|FBAV|FB_IAB|FBIOS/.test(UA)) return 'Facebook';
  if (/Instagram/.test(UA)) return 'Instagram';
  if (/MicroMessenger/i.test(UA)) return 'WeChat';
  return '';
}

function loadVoices() {
  if (!supported()) return [];
  try { voiceCache = synth.getVoices() || []; } catch (e) { voiceCache = []; }
  return voiceCache;
}
if (supported()) {
  loadVoices();
  const on = () => { loadVoices(); listeners.forEach(fn => { try { fn(); } catch (e) { /* noop */ } }); };
  try {
    if (synth.addEventListener) synth.addEventListener('voiceschanged', on);
    else synth.onvoiceschanged = on;
  } catch (e) { /* noop */ }
}
export function onVoices(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/* v8.3.2：朗讀失敗通知（{ code, text }）；由 app.js 顯示「聽不到發音」提示 */
export function onFail(fn) { failListeners.add(fn); return () => failListeners.delete(fn); }

/* 語言代碼統一為 BCP 47 格式：en_us → en-US、zh_TW → zh-TW */
export function normLang(l) {
  const parts = String(l || '').trim().replace(/_/g, '-').split('-').filter(Boolean);
  if (!parts.length) return '';
  parts[0] = parts[0].toLowerCase();
  if (parts[1] && parts[1].length === 2) parts[1] = parts[1].toUpperCase();
  return parts.join('-');
}
const langOf = v => normLang(v && v.lang);
const isEn = v => /^en(-|$)/.test(langOf(v));
const isUS = v => /^en-US/.test(langOf(v));
const isUK = v => /^en-(GB|UK)/.test(langOf(v));

/* Apple 的特效（Effects）與復古（Eloquence）語音：聲音怪異、唱歌或耳語，不適合單字發音，自動選擇時排除 */
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe organ|princess|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)(?=$|[\s(（])/i;
export function isNovelty(v) {
  const uri = String((v && v.voiceURI) || '');
  if (/eloquence/i.test(uri)) return true;
  if (/^com\.apple\.speech\.synthesis\.voice\.(albert|badnews|bahh|bells|boing|bubbles|cellos|deranged|goodnews|hysterical|organ|princess|trinoids|whisper|zarvox|fred|junior|kathy|ralph)$/i.test(uri)) return true;
  return NOVELTY.test(String((v && v.name) || '').trim());
}
/* 英文語音（排除特效語音；如果裝置只有特效語音才保留） */
export function englishVoices() {
  const all = (voiceCache.length ? voiceCache : loadVoices()).filter(isEn);
  const good = all.filter(v => !isNovelty(v));
  return good.length ? good : all;
}
export function voicesFor(accent) {
  const all = englishVoices();
  return all.filter(accent === 'uk' ? isUK : isUS);
}
/* 依設定挑選語音；回傳 { voice, lang, exact } */
export function pickVoice(accent, voiceURI) {
  const lang = accent === 'uk' ? 'en-GB' : 'en-US';
  const list = voicesFor(accent);
  let v = voiceURI ? list.find(x => x.voiceURI === voiceURI) : null;
  if (!v) v = list.find(x => x.localService) || list[0] || null;
  if (v) return { voice: v, lang: langOf(v) || lang, exact: true };
  const any = englishVoices();
  const fb = any.find(x => x.localService) || any[0] || null;
  return { voice: fb, lang: fb ? (langOf(fb) || lang) : lang, exact: false };
}

/* 中文語音：優先臺灣華語，其次任何中文語音；沒有時只設定 lang 讓瀏覽器自行處理 */
export function pickZhVoice() {
  const all = voiceCache.length ? voiceCache : loadVoices();
  const v = all.find(x => /^zh-TW/.test(langOf(x))) || all.find(x => /^zh/.test(langOf(x))) || null;
  return { voice: v, lang: v ? langOf(v) : 'zh-TW', exact: !!v };
}
export function hasZhVoice() { return !!pickZhVoice().voice; }

/* 朗讀用文字：去除省略號與學習用代稱，避免念出符號 */
export function speakable(text) {
  return String(text || '')
    .replace(/[’‘]/g, "'")
    .replace(/\bsb\b\.?/gi, 'somebody')
    .replace(/\bsth\b\.?/gi, 'something')
    .replace(/…|\.\.\./g, ' ')
    .replace(/[–—]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* Phase 8：暫停／繼續（部分瀏覽器不支援暫停，呼叫端需以 isPaused() 確認） */
export function pause() { if (!supported()) return false; try { synth.pause(); return true; } catch (e) { return false; } }
export function resume() { if (!supported()) return false; try { synth.resume(); return true; } catch (e) { return false; } }
export function isSpeaking() { return !!(supported() && (synth.speaking || synth.pending)); }

function synthBusy() {
  if (current) return true;
  // 剛停止其他語音（例如翻面、換題）時也視為忙碌：稍候再送出
  if (now() - lastCancelAt < 80) return true;
  try { return !!(synth.speaking || synth.pending); } catch (e) { return false; }
}
function unpause() {
  try { if (synth.paused && typeof synth.resume === 'function') synth.resume(); } catch (e) { /* noop */ }
}

export function stop() {
  token++;
  clearTimeout(repeatTimer);
  clearTimeout(watchdog);
  current = null;
  if (!supported()) return;
  lastCancelAt = now();
  try { synth.cancel(); } catch (e) { /* noop */ }
}

/* v8.3.4：從背景回到前景時清除卡住的語音佇列（Safari 有時會留著無法播放的朗讀，之後的朗讀都排在後面） */
let recoveryOn = false;
export function installRecovery() {
  if (recoveryOn || !W || !supported() || typeof document === 'undefined') return () => {};
  recoveryOn = true;
  const check = () => {
    if (document.visibilityState !== 'visible' || current) return;
    let stuck = false;
    try { stuck = !!(synth.speaking || synth.pending); } catch (e) { stuck = false; }
    if (!stuck) return;
    lastCancelAt = now();
    try { synth.cancel(); } catch (e) { /* noop */ }
  };
  const onShow = () => setTimeout(check, 0);
  document.addEventListener('visibilitychange', onShow);
  W.addEventListener('pageshow', onShow);
  return () => { recoveryOn = false; document.removeEventListener('visibilitychange', onShow); W.removeEventListener('pageshow', onShow); };
}

/* ---------------- iPhone／iPad：啟用語音 ---------------- */
/* 在使用者點擊中呼叫：送出一段無聲的空白朗讀，解除 iOS 對「非點擊時朗讀」的限制（每次載入頁面只需一次） */
export function prime() {
  if (!needsUnlock()) return false;
  primed = true;
  try {
    const u = new Utter('');
    u.volume = 0;
    unpause();
    synth.speak(u);
  } catch (e) { /* noop */ }
  return true;
}
/*
  iPhone／iPad 自動啟用語音：在 window 監聽點擊與按鍵。
  捕獲階段標記「點擊中」；冒泡階段（所有按鈕處理完之後）如果這次點擊沒有朗讀、且 shouldPrime() 為真
  （目前頁面有發音功能），就送出一次空白朗讀啟用語音。點擊本身已經朗讀時不重複啟用。
*/
export function autoUnlock(shouldPrime) {
  if (!W || !needsUnlock()) return () => {};
  const types = ['click', 'keydown'];
  const begin = () => { inGesture = true; setTimeout(() => { inGesture = false; }, 0); };
  const end = () => {
    inGesture = false;
    if (!needsUnlock()) { off(); return; }
    let ok = true;
    try { ok = !shouldPrime || !!shouldPrime(); } catch (e) { ok = false; }
    if (ok && prime()) off();
  };
  const off = () => types.forEach(t => { W.removeEventListener(t, begin, true); W.removeEventListener(t, end, false); });
  types.forEach(t => { W.addEventListener(t, begin, true); W.addEventListener(t, end, false); });
  return off;
}

function report(ok, code, text) {
  lastResult = { ok, code: code || '', at: Date.now() };
  recent.push(lastResult);
  if (recent.length > 5) recent.shift();
  if (ok) return;
  failListeners.forEach(fn => { try { fn({ code: code || 'error', text }); } catch (e) { /* noop */ } });
}
/* 問題回報資訊：語音環境摘要（不含個人資料） */
export function diagnose() {
  if (!supported()) return `不支援語音（Web Speech API）${inAppBrowser() ? `；${inAppBrowser()} 內建瀏覽器` : ''}`;
  const us = voicesFor('us'), uk = voicesFor('uk');
  const p = pickVoice('us', '');
  const parts = [`英文語音 美式 ${us.length}、英式 ${uk.length}（全部語音 ${(voiceCache.length ? voiceCache : loadVoices()).length}）`,
    `自動選用 ${p.voice ? `${p.voice.name}（${langOf(p.voice)}）` : '裝置預設'}`];
  if (appleTouch) parts.push(`iPhone／iPad：語音${primed ? '已啟用' : '尚未啟用'}`);
  parts.push(`開啟方式 ${displayMode()}`);
  if (inAppBrowser()) parts.push(`${inAppBrowser()} 內建瀏覽器`);
  let st = '';
  try { st = `${synth.speaking ? '播放中' : '閒置'}${synth.pending ? '、有排隊' : ''}${synth.paused ? '、暫停' : ''}`; } catch (e) { st = '無法讀取'; }
  parts.push(`引擎狀態 ${st}`);
  if (recent.length) parts.push(`最近 ${recent.length} 次朗讀：${recent.map(h => (h.ok ? '開始' : `失敗(${h.code})`)).join('、')}`);
  return parts.join('；');
}

/*
  播放：opts = { accent, voiceURI, rate, repeat, onend, lang }
  回傳 false 表示裝置不支援語音
*/
export function speak(text, opts = {}) {
  if (!supported()) return false;
  const zh = !!(opts.lang && /^zh/i.test(opts.lang));
  const t = zh ? String(text || '').replace(/\s+/g, ' ').trim() : speakable(text);
  if (!t) return false;
  // 有語音正在播放時才先停止；沒有時在點擊當下直接送出（iOS 需要）
  const wasBusy = synthBusy();
  token++;
  clearTimeout(repeatTimer);
  clearTimeout(watchdog);
  current = null;
  if (wasBusy) { try { synth.cancel(); } catch (e) { /* noop */ } }
  const my = token;
  const times = Math.max(1, Math.min(3, opts.repeat || 1));
  /* Phase 8：自動朗讀可念中文字義（opts.lang 'zh-TW'）；沒有中文語音的裝置由瀏覽器決定念法或略過 */
  const pick = zh ? pickZhVoice() : pickVoice(opts.accent || 'us', opts.voiceURI || '');
  const baseLang = zh ? 'zh-TW' : (opts.accent === 'uk' ? 'en-GB' : 'en-US');
  if (inGesture && appleTouch) primed = true; // 點擊中送出的朗讀本身就會啟用 iOS 語音
  let n = 0;
  let retried = false;
  const finish = () => { if (opts.onend) opts.onend(); };
  const once = (useVoice) => {
    if (my !== token) return;
    const u = new Utter(t);
    u.lang = useVoice ? (normLang(pick.lang) || baseLang) : baseLang;
    if (useVoice && pick.voice) u.voice = pick.voice;
    u.rate = opts.rate || 1;
    /* Phase 8：全站音量與音高（個人設定「語音」） */
    const vp = voicePrefs();
    u.pitch = opts.pitch || vp.pitch || 1;
    u.volume = opts.volume != null ? opts.volume : (vp.volume != null ? vp.volume : 1);
    let settled = false;
    let alive = true; // 重試時舊的 utterance 會被停止，之後它的事件一律忽略
    const settle = () => { settled = true; clearTimeout(watchdog); };
    // 第一次失敗：改用裝置預設語音（不指定 voice）重試一次
    const retry = () => {
      retried = true;
      alive = false;
      current = null;
      try { synth.cancel(); } catch (e) { /* noop */ }
      repeatTimer = setTimeout(() => once(false), 120);
    };
    const giveUp = code => {
      alive = false;
      current = null;
      if (code === 'timeout') { try { synth.cancel(); } catch (e) { /* noop */ } } // 不讓卡住的朗讀稍後突然出聲
      report(false, code, t);
      finish();
    };
    u.onstart = () => { if (my !== token || !alive) return; settle(); report(true); };
    u.onend = () => {
      if (my !== token || !alive) return;
      if (!settled) report(true);
      settle();
      if (current === u) current = null;
      n++;
      if (n < times) repeatTimer = setTimeout(() => once(useVoice), 450);
      else finish();
    };
    u.onerror = e => {
      if (my !== token || !alive) return;
      settle();
      if (current === u) current = null;
      const code = (e && e.error) || 'error';
      if (code === 'interrupted' || code === 'canceled') { finish(); return; }
      if (!retried && code !== 'not-allowed') { retry(); return; }
      giveUp(code);
    };
    current = u;
    unpause();
    try { synth.speak(u); } catch (e) { settle(); if (!retried) retry(); else giveUp('exception'); return; }
    // 逾時沒有開始（也沒有結束或錯誤）：例如 iOS 丟棄了非點擊時的朗讀、語音引擎卡住；重試一次，仍失敗才通知
    watchdog = setTimeout(() => {
      if (my !== token || settled || !alive) return;
      if (!retried) retry(); else giveUp('timeout');
    }, retried ? 5000 : 3000);
  };
  // 部分瀏覽器在 cancel() 後立刻 speak() 會被吞掉：只有剛停止其他語音時才稍微延遲
  if (wasBusy) repeatTimer = setTimeout(() => once(true), 60);
  else once(true);
  return true;
}

/* 連續播放多段（例：單字後接著例句） */
export function speakSequence(list, opts = {}) {
  const items = list.filter(Boolean);
  if (!items.length) return false;
  let i = 0;
  const next = () => {
    if (i >= items.length) return;
    const t = items[i++];
    speak(t, { ...opts, onend: i < items.length ? () => setTimeout(next, 250) : opts.onend });
  };
  if (!supported()) return false;
  next();
  return true;
}
