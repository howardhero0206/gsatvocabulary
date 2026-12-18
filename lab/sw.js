/* ==========================================================================
   GSAT Vocabulary Lab — Service Worker（Phase 8）
   - 作用範圍只限 lab/（註冊時 scope './'）；不會影響 111～115 原始網頁或同網域其他網站。
   - 快取名稱一律以 gsat-vocab-lab- 開頭並含版本與組建編號；清理時只刪除本專案自己的舊快取，
     絕不刪除 IndexedDB、localStorage 或其他網站的快取。
   - 檔案清單與 SHA-256 由 tools/build_offline.mjs 產生（下方 GENERATED 區塊），安裝時逐一驗證，
     任何核心檔案驗證失敗就放棄這次安裝、繼續使用目前版本，避免「新版 HTML 搭配舊版 JS 或字庫」。
   - 只快取清單中的網站檔案；學生匯出的備份、使用者上傳的檔案、測試與開發檔案都不在清單內。
   - 新版安裝完成後會等待（waiting），直到學生在網站上按「立即更新」才啟用；不會在練習中強制重新整理。
   ========================================================================== */
'use strict';

const PREFIX = 'gsat-vocab-lab-';
/* ---- BEGIN GENERATED（node lab/tools/build_offline.mjs；請勿手動修改） ---- */
const VERSION = '8.6.0';
const BUILD = '14def6243af1';
const CORE = [
  ["assets/favicon.svg","edc7a418a0a7fa3e1cf66d60eb81fe46584b919a50596696cb5674a44ead7d5a",265],
  ["assets/icons/apple-touch-icon-180.png","461e7a08fe5ddb0410ee8fb51ae481cecf2b2f33371c1770b1f8dc36746d2670",3431],
  ["assets/icons/icon-192.png","0166cca3c27af95ae539a5a1932a1f0a2cd258cf085ed13fb79a74ae4773a801",6075],
  ["assets/icons/icon-512.png","0f64f1fa8a8b3b3ff08bc5f0f2e8f4fc9e17c33457ed49b96e1fa6fd9a4aa7be",20068],
  ["assets/icons/maskable-192.png","73438c56f9660e77ced65d6275f2e8be825cba511bf4acbce8d988a9b6ebd2ef",3123],
  ["assets/icons/maskable-512.png","74772f6fab42a3a2f22f0805f57b5915575785021d218b1535efc97347f01d33",11181],
  ["css/analytics.css","34ffd4bc0cb9dcffc10d507d9a73506d23c21a4f0ae9f5fde2195f3b379783a6",20841],
  ["css/app.css","9cc66398618796cc95f2a25ba4ffdc7f8658a9869de18070029b170071eeabe5",66823],
  ["css/flashcards.css","b7990357c7dc99660bb6c373a17a80212a84137d84be0b48139d258858276436",31876],
  ["css/mine.css","d116a0e04b5ddf9c4df8d5305b583c6125570ee480d65c944d7277c89d979717",21938],
  ["css/planner.css","1de58b271254c8c0c4f37652e2bc42f143fcb8dcdb152b99a37212817b6d4f79",27442],
  ["css/quiz.css","edb8898cf2b905630003241fcccf5245628df99e296348bd4e831c6dcfc27b9f",46110],
  ["css/review.css","8980b65bc9f96f9d6c3f3b03a88dbb649d5b2803059e68cb9fbc09769db0944f",22898],
  ["css/tools.css","54e176bb0bb314366f2e64926c7f3552e881ddcf744c6a1b0a851121bc3fcdc5",12132],
  ["data/canonical-senses.json","f67b9fa24a08bd8f0acfeed857f44914057abd3fbe034ee08443977cabb7bdae",42099],
  ["data/changelog.json","4d27e8f84c42a03066f540f9f0282581ed3d5e8b6a700633de4f0b990cd46a14",16530],
  ["data/lexicon.json","72f5b02a97fb731d4ff333981d63b4fb1c02d2f759443333c75932f78ed31396",2593167],
  ["data/manifest.json","9577df43e53d6738c69fa1d1db3360d8d3fbffe0a487a4dda02894ebb3a1230a",2973],
  ["data/quiz/index.json","9571ae35cdd3d55e6c51cbeec63989867f5d5c46b1842ed5dc789b5c8453464d",47968],
  ["data/quiz/manifest.json","a21232ba848da52037ee97527160ae8911074ccb3de4ff773f4c5c738bb55cb0",8563],
  ["data/quiz/mock-gsat.json","14fa1f2eb9fe9213c8d06fb95780890bc0c59dcbe8670b78ec22aabcb6d5f022",68010],
  ["data/quiz/review-overrides.json","67fa58f014a46fb108cbcaf308900130d02253f1f995be10f4ee17e17f124040",92864],
  ["data/quiz/templates/question-bank-template.csv","ee3140c5656698e8e309c34abfe5b6dad293e108b8c6a1d1d59520cef3ca3045",778],
  ["data/quiz/templates/question-bank-template.json","9b746efdaa55e575eb2e8df690f5452157ec86352ebcf4fcc38a01f1e55de279",1389],
  ["data/supplement/mock-vocab.json","eae3d8ea695e2e3bbf648ebc8645e73d4ab11478eccc4faf2b0eec7daa73b2c0",60309],
  ["index.html","3530157cf305380b7435d5f1dec1936eff252ef940de5dd06c7a9fc753235efe",14533],
  ["js/analytics/advice.js","d2e6aa820be2344d7ccc6d0f1456a888d8080c9794035391573455d6901fbd88",7293],
  ["js/analytics/astore.js","1310556a1e585d0d3809bf1c6202e902fb3114f47d07f54a6d2180181bd6b0d6",13232],
  ["js/analytics/charts.js","525acce91b86423ea58ce3298ec19ec6f98d30cddbed520f8a17f1d92152a120",15900],
  ["js/analytics/diagnose.js","7a9c3e4026190f34d541a8fa1264c1925dbd0604785dc216a6d4da1bf23aeadd",11653],
  ["js/analytics/engine.js","15ddec6c84dcca1e876a707e03149077281ea34b58d017e77e148a738970d3d7",6983],
  ["js/analytics/facts.js","a673df0fe8d69c6b4744a43ec7255e0a564a3feede34fc7bc7bfc36133da2ca6",12668],
  ["js/analytics/metrics.js","a4bbda3689130e94c6e949f6710415db91d4bccc60e28569c369b4871b6d228f",28690],
  ["js/analytics/range.js","7f7f83c5a00a162229e4416e345e178d225868f6ba89bd04abae485391c44594",5175],
  ["js/analytics/report.js","5a21ba02412c19b2ae43fdde0349ea88ca63842e39095ae6ced14de7284497ef",11756],
  ["js/analytics/summary.js","79894f13ad2915849146fe5a7d245489a2081674babe1a511b9bee8b788bccdf",3387],
  ["js/app.js","294cecf5552977b86978ed5ec44f067a65005b2afb0c25af230f5eeeeb0a3ed9",18773],
  ["js/backup.js","117ab379e6d7e597169b441baff40d61cef563bc92c628cd0caa9272636c8e68",31328],
  ["js/canon.js","883d15265c52968aa310723336bbd8d859fa1f6e944c61e2578bf50e4cef5d87",10663],
  ["js/canonmigrate.js","a5adcf53b3fc79de0e45778508531b77c954dfaae02331355f90208dc73ee698",17158],
  ["js/data.js","2a9a726f70115dab2e41444565af58d2b907388724e667cf0b9d697d0b595897",25914],
  ["js/favstar.js","ba5d11fbe55cf9bf8af102556da742bf67bb20ef0bb176ff47e8b475bddf74dd",6605],
  ["js/flashcards/cloze.js","19ed1f0b99fd9133ab3f5877e290bcb5bfe64c802cdc6690f238db0e20dfc2b0",14102],
  ["js/flashcards/deck.js","2a4608b4db0a02aa242a3494c8950e92d6184fcef7b40f88c4a87070e53eb5e3",11752],
  ["js/flashcards/fcsettings.js","a95fba0add6e232786390ac7fa7c73a52b4352bdb44027a4791aec2ce01a2ea5",4865],
  ["js/flashcards/gesture.js","4e0e1610814dd44e97196cc74dc53064909c1361dd34f42858d4435b614d0e72",4573],
  ["js/flashcards/render.js","2c94b50def0038f7b9dc3dbe4ef17595989e0e85e20e31647a2ee1402f332472",15487],
  ["js/flashcards/session.js","fd90f7a8e82ccb74aa5bb018bed4588d92d5c7013903e5f6d6959b78a72ba14c",6742],
  ["js/flashcards/speech.js","68039525e99865a8b9ea4f36d7d4582332bb448efef69b502857427366d0c42a",18303],
  ["js/guide.js","e43af24a76a5054390e5cf4b49cdda7f55b6a324ea1fef9dbe29f4d3e0a21091",5587],
  ["js/levels.js","4d1a1e55d561ad7331b5adcaa0ab8792a0b29c9a2714d5f21e1808935247b102",766],
  ["js/mine/launch.js","6cd7809a9738c1728bab5daed0628ca91a0119b027652b70bfbfc84d8d72410d",3977],
  ["js/mine/model.js","106326087360951bd30d41a405e88e261760a69354d2b8af311bf054d7a66b5b",16781],
  ["js/mine/mstore.js","3f1de3fb5001ed7043e3cb3d663056acc7af3d588d6ef6f2c44589efc39299cd",20891],
  ["js/mine/organize.js","f3d634508877c154f77d04af37c89453af8bb0f88dc06dd15a7131827620338b",15892],
  ["js/mine/smart.js","ba587ad1a09b1e19b2ee5e0e1c659066d0accf2f2f74af300c96c7476f3b0f27",7180],
  ["js/nav.js","a3e209c007ab502c29d218f7bbd8f9277cafe261fcb0be78d83dc78c58891b26",4770],
  ["js/planner/activity.js","9e5bcd563eb0c24ee35ca6d50cf76aa429047c7ae11317bf098aff4fca326624",6439],
  ["js/planner/calc.js","4c4058c60ef6c40a506977567a61c6a65389b35728110f38bd1096283214de31",32444],
  ["js/planner/engine.js","da640af3cfdcfd79e6d8862717f72051c9984040c10a242bebc0639626e81cce",17981],
  ["js/planner/exam.js","1e639d3fc7df85f93e25e6ce2387960b1bc9eba50a9eb16486d7b302b594707c",1751],
  ["js/planner/handoff.js","fcb412ac10b2a827759f6eeec82a13e0b60541f70f6825a39be7981478f3e6b6",1500],
  ["js/planner/insights.js","334a0bee1c36a908ecc55627052d3123ae3d9ca3c813e17d59e9130dbeab9a37",12184],
  ["js/planner/launch.js","5ead0f2d99d0db88251799c0d3c9806708f259249c23672da21f0f5aecd43b60",4042],
  ["js/planner/model.js","970161a8d495491481717355f412bf4ac82d5d0a9c843a88cfa8cfe13e51f93d",23902],
  ["js/planner/pstore.js","60b073aeb1a0f7963ffe157c9bbaa0e2b676872c02ffd0434715d4b9f4df898a",20480],
  ["js/progress.js","0686d761abb7e93b158a66d848057bd94fc5ec9b2d07e191781fd826951d26b3",4333],
  ["js/pwa.js","3d686291a1a28f24c561c2447df18a2234410d211f611a5d57ee019516e4458c",16738],
  ["js/quiz/answer.js","0b763995edf559b1afeb6a1c0c4a77ac1e0cd7bf2b4e0a1a8cbb51ec3b79111f",11091],
  ["js/quiz/bank.js","b0840d900200783a7734042735aedf2043f79a19819a812cb6edd058f2ca5d5d",7753],
  ["js/quiz/builder.js","c202be8c60af6d902c55f40e4a550dde5d79162e47956f9a405154163de8ea0e",22144],
  ["js/quiz/generate.js","2d183d3016cb45d039e62bcf4d9a5f997ada3c7cd235c361ad04583e413adabb",41389],
  ["js/quiz/inflect.js","c7972a6a599739ecf77b2508e823bdaf38bd144029e4d4ca1726ac4de3471d5b",9171],
  ["js/quiz/lang.js","96af365d3f12ec6a522a8f0f8fa4ea13ac1dde29c82a1c4e8d69ebdffd65ca54",10044],
  ["js/quiz/notebook.js","fe32087ee534701361f0ce530b30e907555382f053dfb7f10ee0a6de3753ad8e",10105],
  ["js/quiz/optsense.js","d5b7d91b2512c9553a1a037a30ae4effae5684209dc153f9e8cd155a6662b78f",18544],
  ["js/quiz/qsettings.js","07f53915b580b2d335ae7e57a20af20771152454bb93333d6fb5c92734c57881",3481],
  ["js/quiz/qstore.js","896b3a0aefe0a8c4628be55706f2388c63d853aeb8e3eac083675761b3725461",27817],
  ["js/quiz/qview.js","390a929dcd97118d6c76327da34330ea0cc1bd2bbeb5e5813eec46b0f9adbeb4",8057],
  ["js/quiz/render.js","c4a59e932d026a8b27605a24a19f61ae7c519d4d5de2758d97d58dcf8f5aad54",16058],
  ["js/quiz/results.js","7592486cc9950d0eba26817060b7c87fb349aa39485903638ecce4a7d89ec0f0",17195],
  ["js/quiz/runner.js","03b9dafdfb4caec11ea15566842e8cfff5174f41c2541362b37ba66e45fd7038",32715],
  ["js/quiz/scoring.js","b4ba03a5213e4c2736862d998f63ff1ad3c16d0b707a6d086cc732f17d43884f",7934],
  ["js/quiz/teacher.js","ce7769863ccb6796912494689554b94095c61441a107b95ecc28a314a9f0378a",28444],
  ["js/quiz/types.js","ec38c029771b2e768aefa2940d3c0578b449a1853fce4d1f1d387e153f90354d",7256],
  ["js/quiz/validate.js","af07d0b9b6c20cb3031934fddce2a0dfa744f68adb0da9e7e31ca2674c6222f0",11335],
  ["js/reviewlog.js","1ea5f4dd371308c0be18b4d65ef2b161b95f97bea9ce875ed359a8c5f1e1c68e",10332],
  ["js/search.js","dbba81ebfc08f3bea1616da78cc4b369fe9ab7dfa35e27d6bfd740fe7da350d2",14566],
  ["js/settings.js","4248adabe7532496332c296cefaff06f3f6072f74451bc03d0bb9290524e76cb",6877],
  ["js/site.js","3d39123c493e7d91c4fefc97c11ab0d3866c41e7ae656416a0194b51b67f01ec",3443],
  ["js/srs/engine.js","8502327173c66227b66b7a6ad2ed117497edfb3a9b86260978dc6d76215c63a6",28208],
  ["js/srs/evidence.js","e1c5f759a21760a329c89e773f5cf35c83bbda0c56b579a18025f323f934df79",3774],
  ["js/srs/fsrs.js","bf32940a8fb0ae261cbd6c1d1104d58d7f7035eb293d4d24f60bf07cf7298b42",6392],
  ["js/srs/model.js","536d9c58f29afdbda7eaa2239336a569a3d954f3792027519176044941b1be46",29088],
  ["js/srs/session.js","e5e7b3343360e54e93889aa2576429d30c8c6cc0860648169029ad0bc4584060",8021],
  ["js/srs/settings.js","d23905212555a9037aa8bca4816366f46d96ccbf85457e9db3ed2a3a52d4d3fe",5571],
  ["js/srs/time.js","bf526f9827f522be693b021320862071ff0bde58e9dafce3f063e8cf3f329253",3838],
  ["js/store.js","463719d315c9cd18f4e842901b0a57f8c63b2e2834519e9b66b309c974dc5dce",36447],
  ["js/tools/csv.js","cfaa6c55bb5abebbb2447a9fb871fd4984be30a36a540a008fd4373f27303b9b",2091],
  ["js/tools/export.js","56b94b740c5b71140cf9e1628838dbcaa76783940d141fe84dcc333e7c64e751",9535],
  ["js/ui.js","0bee36e51056ad2d0206f8267db8e8e775cefe7980a417416a61b65651a5542f",8112],
  ["js/views/analytics.js","e77ac1e6f2404c6b4d1054096067a8cd1bc938fedb30551f40410fa171b2dbdc",97640],
  ["js/views/errorbook.js","980f3e2a8bf3df446c829cc9ee1981947380eb663e566254c729d008046a91d2",25647],
  ["js/views/flashcards.js","55bf6b900560986b80005fc750a1e0ff0c79f6adc305bfd445f7fdf8a34a4ed0",79128],
  ["js/views/gsat.js","f0e1dd3ba1815771874e9be0f2c58ffe808067184b14586eb81685c10bfcfdbd",27564],
  ["js/views/home.js","d755247fe81b65aec80c935a72e5bccba23ad7f0a497495d492a1bfd13c56b29",18709],
  ["js/views/library.js","bd6ee2fe126af41580edc53bd0389594da02485b97ad9ea162e61a8fe0b872f7",86729],
  ["js/views/mine.js","237c8f314d59608e3a2ee576d782902c9cebb4192991743c7a871179bd646da9",19439],
  ["js/views/planner-ui.js","ec4b012dd9dd9e3fb8821a936e2a5641ed99da6ab211ae720c527cdc6dbb7f7e",10787],
  ["js/views/planner-wizard.js","f0aa393b19138f79912d30ffb69be50901f72047407faf8c89e50f7d554a44bd",47974],
  ["js/views/planner.js","5a29a4e1f62c6a9fa1473e56bec35d69d3a9d1b0e0e98ae993bdacab2e040dab",64772],
  ["js/views/quiz.js","d982e5bf5d8b41660355028d86052b78c82c2b509b77f268b3e07f695dcdea8c",73658],
  ["js/views/review.js","f7072bf70a193d6e01841e27f5e3d59d1efabdbd9c81ba9bbcacd2c08caa3d02",108214],
  ["js/views/settings.js","159e5e3e8835ffa929aca47b172171fb53c041fbb550b33107d129d72b1aefc0",60462],
  ["js/views/tools.js","007fa77dfec5665f60f899755df8cdc88fc94caeb4efcb345a686e9144afba39",42278],
  ["js/voice.js","c710141497c58aaa80c82bf267daf43c679d07e7a7c309a0869d7163649e6a24",2664],
  ["manifest.webmanifest","cb2bcf61165a8171550f90fe1d3e270dc5870b28cd786aa86ddaae4b1b9d6794",960],
  ["vendor/ts-fsrs-5.4.2/index.mjs","ad4a4b3b7e259fcbf02764454c8f9db4ea3bf5aae2f473198129ecb7728f1a19",61245],
];
const EXTRA = [
  ["data/quiz/auto/cloze-choice.json","f99df017e5039826ad3b20d36d95fb98ef78670c2a54606469e70888106e78d3",1926327],
  ["data/quiz/auto/cloze-typing.json","ad9a6d537631d33ebf91cb86fbacb827fe3865aae8eb2eb2a283078c15d2f09d",1726346],
  ["data/quiz/auto/listen-spell.json","771d8e8b4e12fee624e9d808f7e6b876a23cd37de55f77b632d62a1a33a9bec6",710105],
  ["data/quiz/auto/listening.json","c0b7e216d81eed2a1a4816010f7d7c4fa1a392c51fc765ad2fd7594f4768e88b",1267829],
  ["data/quiz/auto/matching.json","4f74242b9b8fcddfd6f3ec30fc5a7ea8aa98be2fdfac504c58539c4918301f5d",654630],
  ["data/quiz/auto/meaning-choice.json","4011840a6b40e8fabfdc38deca94715de6d218f6032f3755dfb874cb72bc2ddd",1591978],
  ["data/quiz/auto/polysemy.json","f9f2d5d32c2db7c39c8440c2d7cd631c93014f7ead72dc49e9f44aaf4fdec41e",334764],
  ["data/quiz/auto/pos-choice.json","ed843ca150d90fbd2f4af37a73df4ade3f9346311174fad53ae6c061a049fc01",1687359],
  ["data/quiz/auto/preposition.json","5a645f5ee7e1ec4007bf4c565d34ec585730efdfbb2ec414326ced63117ebf31",119833],
  ["data/quiz/auto/rare-sense.json","1dcf7a57cb3b19dbe586ec37e6f0f7bd83947d6c8f406f0bbb4db85567ee4956",168922],
  ["data/quiz/auto/spelling.json","ecf6122543fd89a548fbf70a1e3afde59eb99e6efc253c67f48af692187ba642",537287],
  ["data/quiz/auto/word-choice.json","e5c094503cf7ec7eab325656ad29b27d6dfd1ed401ca0209b47917fe95bf0a66",1187474],
];
/* ---- END GENERATED ---- */

const CACHE = `${PREFIX}${VERSION}-${BUILD}`;
const SCOPE = self.registration.scope;
const abs = p => new URL(p, SCOPE).href;
const ITEMS = new Map();
CORE.forEach(([p, h, n]) => ITEMS.set(abs(p), { p, h, n, core: true }));
EXTRA.forEach(([p, h, n]) => ITEMS.set(abs(p), { p, h, n, core: false }));
const SHELL = abs('index.html');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json', csv: 'text/csv; charset=utf-8' };
const typeOf = p => TYPES[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

async function sha256(buf) {
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function wrap(buf, item, ct) {
  return new Response(buf, { status: 200, headers: { 'Content-Type': ct || typeOf(item.p), 'X-Gsat-Hash': item.h, 'X-Gsat-Version': VERSION } });
}
/* 從網路下載並驗證雜湊；通過才回傳可放入快取的 Response
   Phase 8.1：先用 cache:'no-cache'（向伺服器確認 ETag；檔案沒變時伺服器回 304，直接沿用瀏覽器剛載入網頁時已下載的內容），
   避免第一次開啟時每個檔案下載兩次；內容一樣要通過 SHA-256 驗證，不符時才改用 cache:'reload' 強制重新下載一次。 */
async function fetchOnce(item, mode) {
  const res = await fetch(abs(item.p), { cache: mode, credentials: 'same-origin' });
  if (!res.ok) throw new Error(`http-${res.status} ${item.p}`);
  const buf = await res.arrayBuffer();
  return { buf, ok: (await sha256(buf)) === item.h, ct: res.headers.get('Content-Type') };
}
async function fetchVerified(item) {
  let r = await fetchOnce(item, 'no-cache');
  if (!r.ok) r = await fetchOnce(item, 'reload');
  if (!r.ok) throw new Error(`hash-mismatch ${item.p}`);
  return wrap(r.buf, item, r.ct);
}
async function ownOldCaches() {
  const keys = await caches.keys();
  return keys.filter(k => k.startsWith(PREFIX) && k !== CACHE);
}
/* 舊快取中雜湊相同的檔案直接沿用，不重新下載 */
async function fromOld(olds, url, item) {
  for (const name of olds) {
    const c = await caches.open(name);
    const r = await c.match(url);
    if (r && r.headers.get('X-Gsat-Hash') === item.h) return r;
  }
  return null;
}
async function hadBefore(olds, url) {
  for (const name of olds) { const c = await caches.open(name); if (await c.match(url)) return true; }
  return false;
}
async function pool(list, n, fn) {
  const out = []; let i = 0;
  const run = async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]).then(v => ({ ok: true, v }), err => ({ ok: false, err })); } };
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, run));
  return out;
}

async function install() {
  const created = !(await caches.has(CACHE));
  const cache = await caches.open(CACHE);
  const olds = await ownOldCaches();
  const core = [...ITEMS.entries()].filter(([, it]) => it.core);
  const res = await pool(core, 6, async ([url, it]) => {
    const cur = await cache.match(url);
    if (cur && cur.headers.get('X-Gsat-Hash') === it.h) return;
    const old = await fromOld(olds, url, it);
    await cache.put(url, old || await fetchVerified(it));
  });
  const bad = res.filter(r => !r.ok);
  if (bad.length) {
    /* 核心檔案不完整：刪除這個不完整的新快取並放棄安裝，舊版繼續運作 */
    if (created) await caches.delete(CACHE);
    throw new Error(`install-failed: ${bad.length} file(s): ${bad.slice(0, 3).map(b => b.err && b.err.message).join('; ')}`);
  }
  /* 測驗題庫（選用）：之前已下載過的題型才更新；雜湊相同直接沿用 */
  const extra = [...ITEMS.entries()].filter(([, it]) => !it.core);
  await pool(extra, 3, async ([url, it]) => {
    if (await cache.match(url)) return;
    const old = await fromOld(olds, url, it);
    if (old) { await cache.put(url, old); return; }
    if (await hadBefore(olds, url)) await cache.put(url, await fetchVerified(it));
  });
}
self.addEventListener('install', e => { e.waitUntil(install()); });

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const olds = await ownOldCaches();
    await Promise.all(olds.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function serveShell(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(SHELL);
  if (hit) return hit;
  try { return await fetch(req); }
  catch (e) {
    return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GSAT Vocabulary Lab</title><body style="font-family:system-ui,sans-serif;padding:24px;line-height:1.7"><h1 style="font-size:20px">目前無法連線</h1><p>這台裝置還沒有完成離線下載。請連上網路後重新開啟；妳的學習紀錄仍保存在這台裝置的瀏覽器中。</p><p><button onclick="location.reload()">重新載入</button></p></body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
async function serveAsset(e, url, item) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(url);
  if (hit) return hit;
  let res;
  try { res = await fetch(e.request); }
  catch (err) { return new Response('', { status: 503, statusText: 'offline' }); }
  if (res.ok) {
    /* 驗證後才放入快取（題庫第一次使用時自動下載，之後可離線使用） */
    const copy = res.clone();
    e.waitUntil(copy.arrayBuffer().then(async buf => {
      if (await sha256(buf) === item.h) await cache.put(url, wrap(buf, item, copy.headers.get('Content-Type')));
    }).catch(() => {}));
  }
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const key = u.origin + u.pathname;
  if (!key.startsWith(SCOPE)) return;
  if (req.mode === 'navigate') {
    if (key === SCOPE || key === SHELL) e.respondWith(serveShell(req));
    return;
  }
  const item = ITEMS.get(key);
  if (!item) return;  // 不在清單中的檔案（測試、文件、開發檔案）一律直接走網路，不快取
  e.respondWith(serveAsset(e, key, item));
});

async function status() {
  const cache = await caches.open(CACHE);
  const out = { version: VERSION, build: BUILD, cache: CACHE, core: { total: 0, cached: 0, bytes: 0 }, extra: { total: 0, cached: 0, bytes: 0, items: [] }, missing: [] };
  for (const [url, it] of ITEMS) {
    const g = it.core ? out.core : out.extra;
    g.total++;
    const has = !!(await cache.match(url));
    if (has) { g.cached++; g.bytes += it.n; } else if (it.core) out.missing.push(it.p);
    if (!it.core) g.items.push({ p: it.p, n: it.n, cached: has });
  }
  out.ready = out.core.total > 0 && out.core.cached === out.core.total;
  return out;
}
async function cacheExtra(only) {
  const cache = await caches.open(CACHE);
  const list = [...ITEMS.entries()].filter(([, it]) => !it.core && (!only || only.includes(it.p)));
  const res = await pool(list, 3, async ([url, it]) => { if (!(await cache.match(url))) await cache.put(url, await fetchVerified(it)); });
  return { ok: res.every(r => r.ok), failed: res.filter(r => !r.ok).length };
}
async function repair() {
  const cache = await caches.open(CACHE);
  const res = await pool([...ITEMS.entries()].filter(([, it]) => it.core), 6, async ([url, it]) => {
    const r = await cache.match(url);
    if (r) { const buf = await r.clone().arrayBuffer(); if (await sha256(buf) === it.h) return; }
    await cache.put(url, await fetchVerified(it));
  });
  return { ok: res.every(r => r.ok), failed: res.filter(r => !r.ok).length };
}
self.addEventListener('message', e => {
  const d = e.data || {};
  const port = e.ports && e.ports[0];
  const reply = msg => { if (port) port.postMessage(msg); };
  const fail = err => reply({ ok: false, error: String(err && err.message || err) });
  if (d.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (d.type === 'STATUS') e.waitUntil(status().then(reply, fail));
  else if (d.type === 'CACHE_EXTRA') e.waitUntil(cacheExtra(Array.isArray(d.only) ? d.only : null).then(reply, fail));
  else if (d.type === 'REPAIR') e.waitUntil(repair().then(reply, fail));
});
