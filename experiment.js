// 動画評価実験（Study 2・本実験）のアンケート：jsPsych の試作（2026-12-18）
//
// 割当は journal_plan.md §6.2：系列の群 g（0・1・2）× 提示順 o（0〜3）＝ 12種類。
// リンクは1つ（?type なし）。開いたときに Apps Script（apps_script/Code.gs）に種類を聞き、
// 回答を終えた人数がいちばん少ない種類を割り当てる（assigned_by = server）。
// Apps Script に届かないとき・ENDPOINT が空のときは無作為に選ぶ（assigned_by = random）。
//   type = g × 4 + o + 1
//   o 0：易→難・低が先、1：易→難・高が先、2：難→易・低が先、3：難→易・高が先
// ?type=1〜12 を付けると、その種類で始める（確認用。assigned_by = url）。
// ?pid=… を付けると参加者 ID として記録する。参加者ごとの token は自動で作る。
// ?debug=1 のときは、動画の途中でも次へ進めて、上に割当を表示する（確認用）。
//
// 設問の文言は ~/Documents/修士研究/動画評価実験本調査/動画評価実験内容.docx（12/17）から。
// 注意確認（3問）は 12/18 に外した（知り合いから集めるため）。除外のための質問は、最後に「4本を通して触っていた場所」を1問だけ聞く。
// 回答は最後に Apps Script へ送り、スプレッドシートに保存する。送れなかったときは CSV を保存してもらう。
// 同じブラウザで最後まで答えた人には、2回目は答えられないと表示する（確認モードを除く）。

// Apps Script のウェブアプリの URL（…/exec）。デプロイしたらここに入れる。
const ENDPOINT = "https://script.google.com/macros/s/AKfycbzo78RrXqSG6t7UMU86w8qaKfcKLGkvddyuH-DBQCvbdCZEfBa05yZhcN6FaQrirBRc/exec";

const params = new URLSearchParams(window.location.search);
const DEBUG = params.get("debug") === "1";

// ---- 割当 -------------------------------------------------------------
const ORDERS = [
  { screens: ["E", "H"], lowFirst: true,  label: "易→難・低が先" },
  { screens: ["E", "H"], lowFirst: false, label: "易→難・高が先" },
  { screens: ["H", "E"], lowFirst: true,  label: "難→易・低が先" },
  { screens: ["H", "E"], lowFirst: false, label: "難→易・高が先" },
];
const SCREEN_NUM = { E: 1, H: 2 };          // journal_plan.md の s
const SCREEN_NAME = { E: "簡単なパズル", H: "難しいパズル" };

function clipsFor(g, screen) {
  const s = SCREEN_NUM[screen];
  return {
    low: `M-${screen}-low-${(g + s) % 3}`,
    high: `M-${screen}-high-${(g + s + 1) % 3}`,
  };
}

const token = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, "").slice(0, 16);
const DONE_KEY = "exp3_main_done";

async function getAssignment() {
  const t = parseInt(params.get("type"), 10);
  if (t >= 1 && t <= 12) return { type: t, assignedBy: "url" };
  if (ENDPOINT) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const r = await fetch(`${ENDPOINT}?action=assign&token=${token}`, { signal: ctrl.signal });
      clearTimeout(timer);
      const j = await r.json();
      if (j.ok && j.type >= 1 && j.type <= 12) return { type: j.type, assignedBy: "server" };
    } catch (e) { console.warn("割当に失敗", e); }
  }
  return { type: 1 + Math.floor(Math.random() * 12), assignedBy: "random" };
}

(async () => {
  if (!DEBUG && localStorage.getItem(DONE_KEY)) {
    document.body.innerHTML = '<div style="max-width:640px;margin:80px auto;font-family:sans-serif;line-height:1.8">' +
      "<p>このアンケートには、すでにこのブラウザで回答していただいています。</p><p>ご協力ありがとうございました。</p></div>";
    return;
  }
  // 同意（2026-12-20、倫理申請の実験説明書）。同意する前は割当を聞かず、何も送らない
  const consentAt = await askConsent();
  if (!consentAt) return;
  document.body.insertAdjacentHTML("beforeend", '<p id="loading" style="text-align:center;margin-top:80px">読み込んでいます…</p>');
  const a = await getAssignment();
  document.getElementById("loading")?.remove();
  run(a.type, a.assignedBy, consentAt);
})();

// 実験説明書（consent.js の CONSENT_HTML）を見せ、「同意する」で次へ。「同意しない」なら終わる
function askConsent() {
  return new Promise((resolve) => {
    const box = document.createElement("div");
    box.id = "consent";
    box.innerHTML = `
      <p>このアンケートは研究のために行うものです。はじめに、次の実験説明書をお読みください。</p>
      <div class="consent-doc">${CONSENT_HTML}</div>
      <p class="note">文字が小さいときは、ページをタップすると大きく開けます。<a href="consent/explanation.pdf?v=20261221a" target="_blank" rel="noopener">PDF</a> でも見られます。</p>
      <p>上の説明を読み、内容を理解したうえで、研究に参加することに同意しますか。</p>
      <div class="consent-buttons">
        <button id="consent-yes" class="jspsych-btn">同意する</button>
        <button id="consent-no" class="jspsych-btn">同意しない</button>
      </div>`;
    document.body.appendChild(box);
    window.scrollTo(0, 0);
    box.querySelector("#consent-yes").onclick = () => {
      box.remove();
      window.scrollTo(0, 0);
      resolve(new Date().toISOString());
    };
    box.querySelector("#consent-no").onclick = () => {
      box.innerHTML = "<p>ご確認いただき、ありがとうございました。</p><p>同意されない場合は、このままページを閉じてください。回答は記録されていません。</p>";
      window.scrollTo(0, 0);
      resolve(null);
    };
  });
}

function run(type, assignedBy, consentAt) {
const group = Math.floor((type - 1) / 4);
const orderIdx = (type - 1) % 4;
const order = ORDERS[orderIdx];
const pid = params.get("pid") || "";

// 見せる順の4本
const sequence = [];   // {screen, level, clip, block (1・2), pos_in_block (1・2), position (1〜4)}
order.screens.forEach((screen, b) => {
  const c = clipsFor(group, screen);
  const levels = order.lowFirst ? ["low", "high"] : ["high", "low"];
  levels.forEach((level, k) => {
    sequence.push({ screen, level, clip: c[level], block: b + 1, pos_in_block: k + 1,
                    position: sequence.length + 1 });
  });
});
const videoPath = (clip) => `videos/${clip}.mp4`;

// ---- jsPsych ----------------------------------------------------------
const jsPsych = initJsPsych({
  on_finish: () => window.removeEventListener("beforeunload", warnLeave),
});
jsPsych.data.addProperties({
  pid, token, type, group, order: orderIdx, order_label: order.label, assigned_by: assignedBy,
  started_at: new Date().toISOString(), user_agent: navigator.userAgent,
  consent: true, consent_at: consentAt,
});

// 途中でページを閉じる・戻るのを防ぐ（ブラウザの確認を出す）
function warnLeave(e) { e.preventDefault(); e.returnValue = ""; }
window.addEventListener("beforeunload", warnLeave);
// ほかのタブへ移った回数を数える（動画を見ていなかった目安）
let hiddenCount = 0;
document.addEventListener("visibilitychange", () => { if (document.hidden) hiddenCount++; });

if (DEBUG) {
  const bar = document.createElement("div");
  bar.className = "debugbar";
  bar.textContent = `確認モード｜type ${type}（${assignedBy}）・群 g${group}・${order.label}｜` +
    sequence.map((x) => x.clip).join(" → ");
  document.body.appendChild(bar);
}

const timeline = [];

// 端末：スマートフォンでも答えられる（2026-12-20、本人の決定）。端末と画面の大きさを記録し、
// パソコンだけに絞った分析もできるようにする。向きの案内は出さない（2026-12-20、本人の決定。縦の方が見やすい）。
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
jsPsych.data.addProperties({
  is_mobile: isMobile, screen_w: screen.width, screen_h: screen.height,
  viewport_w0: window.innerWidth, viewport_h0: window.innerHeight,
});

// 動画の読み込み（割り当てた4本だけ）
timeline.push({
  type: jsPsychPreload,
  video: sequence.map((x) => videoPath(x.clip)),
  message: "<p>動画を読み込んでいます。しばらくお待ちください。</p>",
  error_message: "<p>動画を読み込めませんでした。ページを開き直してください。</p>",
  show_detailed_errors: DEBUG,
  max_load_time: 180000,
});

// 説明
timeline.push({
  type: jsPsychHtmlButtonResponse,
  stimulus: `<div class="left">
    <h2>ロボットの動画についてのアンケート</h2>
    <p>本調査では、ロボットがパズルを解いている様子の動画を見ていただきます。
    ロボットは、簡単なパズルと難しいパズルの2つに挑戦します。
    それぞれのパズルについて約1分の動画を2本ずつ、合わせて4本見ていただきます。
    1本ごとに最後まで見てから、質問に答えてください。見終わったあと、必要ならもう一度見ることもできます。
    同じパズルの2本を見終わったら、2本を比べる質問があります。</p>
    <p><b>音声ありで視聴してください。</b>所要時間は約15分です。</p>
    <p class="note">前の画面に戻ることはできません。途中でページを閉じたり再読み込みしたりしないでください。</p>
  </div>`,
  choices: ["始める"],
  data: { phase: "intro" },
});

// 年齢・性別
const ageOptions = ['<option value="" selected disabled>選んでください</option>']
  .concat(Array.from({ length: 82 }, (_, i) => `<option value="${18 + i}">${18 + i}</option>`))
  .join("");
timeline.push({
  type: jsPsychSurveyHtmlForm,
  preamble: "<p>はじめに、あなたについておたずねします。</p>",
  html: `<div class="left" style="margin: 0 auto; width: 460px;">
    <p>年齢<br><select name="age" required>${ageOptions}</select> 歳</p>
    <p>性別<br>
      <label><input type="radio" name="gender" value="男性" required> 男性</label>
      <label><input type="radio" name="gender" value="女性"> 女性</label>
      <label><input type="radio" name="gender" value="その他"> その他</label>
      <label><input type="radio" name="gender" value="回答しない"> 回答しない</label></p>
  </div>`,
  button_label: "次へ",
  data: { phase: "demographics" },
});

// 7段階の目盛り
const scale7 = (left, right) =>
  [`1<br>${left}`, "2", "3", "4", "5", "6", `7<br>${right}`];
const AGREE = scale7("まったくそう思わない", "とてもそう思う");
const DIFF = scale7("まったく難しくない", "とても難しい");

order.screens.forEach((screen, b) => {
  const inBlock = sequence.filter((x) => x.block === b + 1);
  const intro = b === 0
    ? `これから、ロボットが<b>${SCREEN_NAME[screen]}</b>を解いている動画を2本見ていただきます。2本とも同じパズルです。`
    : `次に、ロボットが<b>${SCREEN_NAME[screen]}</b>を解いている動画を2本見ていただきます。2本とも同じパズルです。`;
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<p>${intro}</p>`,
    choices: ["次へ"],
    data: { phase: "block_intro", screen, block: b + 1 },
  });

  inBlock.forEach((v) => {
    const common = { screen: v.screen, level: v.level, clip: v.clip, block: v.block,
                     pos_in_block: v.pos_in_block, position: v.position };
    // 再生の前に1回押してもらう（音声つきの自動再生をブラウザに許してもらうため）
    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<p>${v.pos_in_block}本目の動画です。</p><p>準備ができたら「再生する」を押してください。動画はすぐに始まります。</p>`,
      choices: ["再生する"],
      data: { phase: "video_ready", ...common },
    });
    // 動画の試行。1回目（phase video）は最後まで見ないと「次へ」を押せない。
    // 見返し（phase video_replay、2026-12-21 本人の決定）は、途中でも「次へ」で進める
    let replayCount = 0;   // この動画を見返した回数
    const videoTrial = (replay) => {
      let hiddenAtStart = 0;
      let videoInfo = {};
      let el = null;
      return {
        type: jsPsychVideoButtonResponse,
        stimulus: [videoPath(v.clip)],
        width: 960,   // CSS で画面の幅・高さに収める（index.html）
        autoplay: true,
        controls: false,
        choices: ["次へ"],
        prompt: replay
          ? '<p class="note">もう一度再生しています。途中でも「次へ」を押すと質問に進めます。</p>'
          : '<p class="note">動画が終わると「次へ」を押せるようになります。</p>',
        response_allowed_while_playing: replay || DEBUG,
        css_classes: ["video-trial"],   // 押せるようになった「次へ」を青くする（index.html）
        data: { phase: replay ? "video_replay" : "video", ...common },
        on_load: () => {
          hiddenAtStart = hiddenCount;
          videoInfo = { play_started: null, ended_at: null, pauses: 0 };
          const t0 = performance.now();
          el = document.querySelector("#jspsych-video-button-response-stimulus");
          if (!el) return;
          el.addEventListener("playing", () => { if (videoInfo.play_started === null) videoInfo.play_started = performance.now() - t0; });
          el.addEventListener("pause", () => { if (!el.ended) videoInfo.pauses++; });
          el.addEventListener("ended", () => { videoInfo.ended_at = performance.now() - t0; });
          el.addEventListener("loadedmetadata", () => { videoInfo.duration = el.duration; });
        },
        on_finish: (d) => {
          if (replay) d.replay_index = ++replayCount;
          d.video_play_started_ms = videoInfo.play_started;
          d.video_ended_ms = videoInfo.ended_at;
          d.video_completed = videoInfo.ended_at !== null;
          d.video_watched_s = el ? (videoInfo.ended_at !== null ? el.duration : el.currentTime) : null;
          d.video_pauses = videoInfo.pauses;
          d.video_duration_s = videoInfo.duration ?? null;
          d.tab_hidden_during_video = hiddenCount - hiddenAtStart;
          d.viewport_w = window.innerWidth;
          d.viewport_h = window.innerHeight;
          d.landscape = window.innerWidth > window.innerHeight;
        },
      };
    };
    timeline.push(videoTrial(false));
    // 見返し：「もう一度見る」を選ぶたびに最初から再生する（回数の上限なし）
    timeline.push({
      timeline: [
        {
          type: jsPsychHtmlButtonResponse,
          stimulus: "<p>この動画を、もう一度見ることもできます。</p>",
          choices: ["もう一度見る", "質問に進む"],
          data: { phase: "replay_choice", ...common },
          on_finish: (d) => { d.replay = d.response === 0; },
        },
        {
          timeline: [videoTrial(true)],
          conditional_function: () => jsPsych.data.getLastTrialData().values()[0].replay === true,
        },
      ],
      loop_function: (data) => data.filter({ phase: "replay_choice" }).values().slice(-1)[0]?.replay === true,
    });
    timeline.push({
      type: jsPsychSurveyLikert,
      preamble: `<p>いま見た動画（${SCREEN_NAME[screen]}・${v.pos_in_block}本目）について答えてください。</p>`,
      questions: [
        { prompt: "このロボットは、パズルを解くのに深く考え込んでいるように見えた。", labels: AGREE, required: true, name: "kangaekomi" },
        { prompt: "このパズルは、ロボットにとってどのくらい難しかったと思いますか。", labels: DIFF, required: true, name: "diff_robot" },
        { prompt: "このパズルは、あなたにとってどのくらい難しいと思いますか。", labels: DIFF, required: true, name: "diff_self" },
        { prompt: "ロボットの振る舞いは、パズルを解く様子として自然だった。", labels: AGREE, required: true, name: "natural" },
      ],
      button_label: "次へ",
      scale_width: isMobile ? null : 800,   // スマートフォンでは画面の幅に合わせる
      data: { phase: "rating", ...common },
      on_finish: (d) => {
        // 目盛りは 0 始まりで返るので 1〜7 にする
        for (const k of ["kangaekomi", "diff_robot", "diff_self", "natural"]) d[k] = d.response[k] + 1;
        d.n_replays = replayCount;
      },
    });
  });

  // 対比較
  const first = inBlock[0], second = inBlock[1];
  timeline.push({
    type: jsPsychSurveyMultiChoice,
    preamble: `<p>${SCREEN_NAME[screen]}の2本の動画を比べて答えてください。</p>`,
    questions: [
      { prompt: "どちらの動画の方が、ロボットがパズルを解くのに深く考え込んでいるように見えましたか。",
        options: ["1本目", "2本目"], required: true, horizontal: true, name: "pair_kangaekomi" },
      { prompt: "どちらの動画の方が、ロボットの振る舞いが自然に見えましたか。",
        options: ["1本目", "2本目"], required: true, horizontal: true, name: "pair_natural" },
    ],
    button_label: "次へ",
    data: { phase: "pair", screen, block: b + 1, first_clip: first.clip, second_clip: second.clip,
            first_level: first.level, second_level: second.level },
    on_finish: (d) => {
      const lvl = (ans) => (ans === "1本目" ? first.level : second.level);
      d.pair_kangaekomi_level = lvl(d.response.pair_kangaekomi);
      d.pair_natural_level = lvl(d.response.pair_natural);
      d.pair_kangaekomi_chose_high = d.pair_kangaekomi_level === "high";
      d.pair_natural_chose_high = d.pair_natural_level === "high";
    },
  });
});

// 除外のための質問：4本を通してロボットが触っていた場所（2026-12-18、本人の決定。文言は本人の案）。
// 4本の評定・対比較がすべて終わった後に置く（先に聞くと、操作している要因を教えてしまう）。
// 正解は「口や顎のあたり」（左手で触る）。標準姿勢の左手が腰、右手がお腹の前にあるので、腰・お腹は選択肢に入れない。
const TOUCH_OPTIONS = ["口や顎のあたり", "もう片方の腕", "頭の上", "どこも触っていなかった"];
const TOUCH_CORRECT = "口や顎のあたり";
timeline.push({
  type: jsPsychSurveyMultiChoice,
  questions: [
    { prompt: "これまでにご覧いただいた4本の動画を通して、ロボットは手で自分の体のどこを触っていましたか。<br>最もあてはまるものを1つ選んでください。",
      options: TOUCH_OPTIONS, required: true, name: "touch_place" },
  ],
  button_label: "次へ",
  data: { phase: "touch_check" },
  on_finish: (d) => {
    d.touch_place = d.response.touch_place;
    d.touch_correct = d.touch_place === TOUCH_CORRECT;
  },
});

// 終わり：回答を Apps Script に送る
const TRIAL_KEYS = ["trial_index", "phase", "rt", "screen", "level", "clip", "block", "pos_in_block", "position",
  "video_completed", "video_pauses", "video_duration_s", "tab_hidden_during_video",
  "replay_index", "video_watched_s", "n_replays",
  "kangaekomi", "diff_robot", "diff_self", "natural",
  "first_level", "second_level", "pair_kangaekomi_level", "pair_natural_level", "touch_place", "touch_correct"];

function buildPayload() {
  const all = jsPsych.data.get();
  const demo = all.filter({ phase: "demographics" }).values()[0] || {};
  const touch = all.filter({ phase: "touch_check" }).values()[0] || {};
  const base = { token, type, group, order: orderIdx, assigned_by: assignedBy };
  const trials = all.values()
    .filter((d) => ["video", "video_replay", "rating", "pair", "touch_check"].includes(d.phase))
    .map((d) => {
      const row = { ...base };
      TRIAL_KEYS.forEach((k) => { if (d[k] !== undefined) row[k] = d[k]; });
      return row;
    });
  return {
    participant: { ...base, order_label: order.label,
      age: demo.response ? demo.response.age : "", gender: demo.response ? demo.response.gender : "",
      n_videos_completed: all.filter({ phase: "video" }).filter({ video_completed: true }).count(),
      touch_place: touch.touch_place ?? "", touch_correct: touch.touch_correct ?? "",
      started_at: all.values()[0]?.started_at ?? "", user_agent: navigator.userAgent },
    trials,
    csv: all.csv(),
  };
}

async function sendData() {
  if (!ENDPOINT) return false;
  const body = JSON.stringify(buildPayload());
  for (let i = 0; i < 3; i++) {
    try {
      // text/plain にすると、ブラウザの事前確認（CORS のプリフライト）が起きない
      const r = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
      const j = await r.json();
      if (j.ok) return true;
    } catch (e) { console.warn("送信に失敗", e); }
    await new Promise((res) => setTimeout(res, 2000));
  }
  return false;
}

timeline.push({
  type: jsPsychHtmlButtonResponse,
  stimulus: `<h2>ご協力ありがとうございました</h2><p id="sendstatus">回答を送信しています。このままお待ちください…</p>`,
  choices: [],
  data: { phase: "end" },
  on_load: async () => {
    const ok = await sendData();
    const el = document.getElementById("sendstatus");
    if (ok) {
      if (!DEBUG) localStorage.setItem(DONE_KEY, new Date().toISOString());
      window.removeEventListener("beforeunload", warnLeave);
      el.innerHTML = "回答を送信しました。このページを閉じてかまいません。";
    } else {
      el.innerHTML = (ENDPOINT ? "回答を送信できませんでした。お手数ですが、下のボタンでファイルを保存し、アンケートを送った人に渡してください。"
                               : "（試作：送信先が未設定です。下のボタンで CSV を保存できます）") +
        '<br><button class="jspsych-btn" id="savecsv" style="margin-top:1em">回答をファイルに保存</button>';
      document.getElementById("savecsv").onclick = () => {
        jsPsych.data.get().localSave("csv", `exp3_main_type${type}_${token}.csv`);
        window.removeEventListener("beforeunload", warnLeave);
      };
    }
    if (DEBUG) {
      const n = jsPsych.data.get().filter({ phase: "video" }).filter({ video_completed: true }).count();
      el.insertAdjacentHTML("beforeend", `<p class="note">確認モード：最後まで再生した動画 ${n}/4 本</p>`);
    }
  },
});

jsPsych.run(timeline);
}  // run の終わり
