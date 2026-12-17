// ====== НАСТРОЙКИ ======
const SUPABASE_URL = "https://jndrxhmlgamzlqcfpqun.supabase.co";
const SUPABASE_KEY = "sb_publishable_lT94AQ-q-57M620LTo3NYQ_2zXO53GO";
const PHOTO_BUCKET = "player-photos";
const MUSIC_BUCKET = "player-music";
const SEASON_PARAM = "p_year";

const H = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };
const REST = SUPABASE_URL + "/rest/v1/";
const pub = (bucket, p) => `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${encodeURIComponent(p)}`;
const isUrl = v => /^https?:\/\//i.test(v);
const fmt = (v, d = 0) => v == null ? "—" : Number(v).toLocaleString("ru", { maximumFractionDigits: d });

async function api(path, opts) {
  const r = await fetch(REST + path, { headers: H, ...opts });
  if (!r.ok) throw new Error(`Ошибка запроса (${r.status})`);
  return r.json();
}

// В списке игроков остаются те, чьё посещение не ниже MIN_SHARE от лучшего посещения сезона (как на statistics.html),
// плюс игроки из таблицы achievement_extra_players за этот сезон.
// MIN_SHARE = 9/39: в 2026 у лучшего 39 туров, порог — 9 туров (≈23,1% от лучшего).
const MIN_SHARE = 9 / 39;

// ===== Игроки + посещаемость + рейтинг за сезон =====
async function getPlayersWithAttendance(year) {
  const players = await api("players?select=id,name");

  const yearQ = year == null || year === "" ? "" : `&year=eq.${encodeURIComponent(year)}`;
  let stats = [];
  try {
    stats = await api(`player_overall_stats?select=player_id,attendance_pct,rating,productivity_value${yearQ}`);
  } catch (e) {
    stats = await api("player_overall_stats?select=player_id,attendance_pct,rating,productivity_value");
  }

  // игроки, которых нужно показывать независимо от порога посещения
  let extra = new Set();
  try {
    const ex = await api(`achievement_extra_players?select=player_id${yearQ}`);
    extra = new Set(ex.map(r => r.player_id));
  } catch (e) {}

  const acc = {};
  for (const r of stats) {
    if (!r.player_id) continue;
    if (!acc[r.player_id]) acc[r.player_id] = { attSum: 0, attN: 0, ratSum: 0, ratN: 0, valSum: 0, valN: 0 };
    if (r.attendance_pct != null) { acc[r.player_id].attSum += Number(r.attendance_pct); acc[r.player_id].attN += 1; }
    if (r.rating != null)         { acc[r.player_id].ratSum += Number(r.rating);         acc[r.player_id].ratN += 1; }
    if (r.productivity_value != null) { acc[r.player_id].valSum += Number(r.productivity_value); acc[r.player_id].valN += 1; }
  }

  const list = players.map(p => {
    const a = acc[p.id];
    return {
      id: p.id,
      name: p.name,
      att: a && a.attN ? a.attSum / a.attN : null,
      rating: a && a.ratN ? a.ratSum / a.ratN : null,
      value: a && a.valN ? a.valSum / a.valN : null
    };
  });

  // ограничение как на сводной статистике + исключения из achievement_extra_players
  const best = Math.max(0, ...list.map(p => p.att || 0));
  const cut = best * MIN_SHARE - 1e-9;
  const shown = best ? list.filter(p => extra.has(p.id) || (p.att || 0) >= cut) : list;

  // сортировка по «Ценности в сезоне» (productivity_value) по убыванию
  shown.sort((a, b) => {
    const av = a.value == null ? -Infinity : a.value;
    const bv = b.value == null ? -Infinity : b.value;
    if (bv !== av) return bv - av;
    const ar = a.rating == null ? -Infinity : a.rating;
    const br = b.rating == null ? -Infinity : b.rating;
    if (br !== ar) return br - ar;
    return a.name.localeCompare(b.name, "ru");
  });

  return shown;
}

async function getSeasons() {
  const rows = await api("tours?select=tour_year&order=tour_year.desc");
  const set = new Set();
  for (const r of rows) if (r.tour_year != null && r.tour_year !== "") set.add(String(r.tour_year));
  return [...set];
}

async function getStats(id, year) {
  const body = { p_player_id: id };
  if (year != null && year !== "") body[SEASON_PARAM] = year;
  const rows = await api("rpc/get_player_overall_stats", { method: "POST", body: JSON.stringify(body) });
  return rows[0];
}

// ачивка игрока в выбранном сезоне (таблица achievements)
async function getAchievement(id, year) {
  if (!id || year == null || year === "") return null;
  try {
    const rows = await api(`achievements?select=achievement&player_id=eq.${id}&year=eq.${encodeURIComponent(year)}&limit=1`);
    return rows[0] ? rows[0].achievement : null;
  } catch (e) { return null; }
}

const getMusicLink = async id => (await api(`players?select=music_track_link&id=eq.${id}`))[0]?.music_track_link || null;

let MAX = {};
// Шкалы идут от 0: до абсолютного максимума (очки — 3, рейтинг и ценность — 100), а если его нет (голы, пасы, Г+П) — до максимума среди игроков сезона
const MAX_KEYS = ["avg_goals_per_tour","avg_assists_per_tour","avg_goal_assists_per_tour"];
const MAX_SELECT = MAX_KEYS.concat(["avg_dry_per_tour","is_goalkeeper"]).join(",");
async function loadMax(year) {
  try {
    const yearQ = year == null || year === "" ? "" : `&year=eq.${encodeURIComponent(year)}`;
    const rows = await api(`player_overall_stats?select=${MAX_SELECT}${yearQ}`);
    for (const k of MAX_KEYS) MAX[k] = Math.max(0, ...rows.map(r => Number(r[k]) || 0));
    // у вратарей шкала «сухих матчей за тур» — до лучшего вратаря сезона
    MAX.avg_dry_per_tour = Math.max(0, ...rows.filter(r => r.is_goalkeeper).map(r => Number(r.avg_dry_per_tour) || 0));
  } catch (e) {}
}

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

const TIPS = {
  points:      "1 место — 3 очка, 2 место — 2 очка, 3 место — 0 очков.",
  goalAssists: "Г+П — голы + передачи.",
  dry:         "Сухой матч — матч, в котором вратарь не пропустил ни одного гола.",
  avg:         "Ср. — среднее за тур.",
  value:       "Ценность в сезоне — рейтинг с учётом посещения.",
  attendance:  "Посещение — доля сыгранных туров.",
  rating:      "Рейтинг — показатель продуктивности (от 60 до 100). Считаем индекс: 60% — средние очки за тур от максимума 3, 40% — средние «гол+пас» за тур от лучшего показателя сезона. Рейтинг = 60 + 40 × (0.6 × P/3 + 0.4 × GA/GA_max)^0.75, где P — очки за тур, GA — гол+пас за тур, GA_max — лучший средний гол+пас в лиге за сезон. У вратарей вместо «гол+пас» главный показатель — сухие матчи за тур, а голы и пасы учитываются с меньшим весом."
};

function hint(key) {
  const wrap = el("span", "hint");
  const b = el("button"); b.type = "button"; b.textContent = "?"; b.setAttribute("aria-label", "Подсказка");
  const tip = el("span", "tip", TIPS[key] || "");
  wrap.append(b, tip);
  b.addEventListener("click", e => {
    e.stopPropagation();
    const wasOpen = wrap.classList.contains("open");
    document.querySelectorAll(".hint.open").forEach(x => x.classList.remove("open"));
    if (!wasOpen) wrap.classList.add("open");
  });
  return wrap;
}

function fitName(box, nm) {
  let f = 1.7; nm.style.fontSize = f + "em";
  while (nm.offsetWidth > box.clientWidth && f > 0.8) { f -= 0.05; nm.style.fontSize = f + "em"; }
}

function labelWithHint(text, key) {
  const d = el("div", "tl"); d.append(el("span", null, text));
  if (key) d.append(hint(key));
  return d;
}

function tile(label, value, max, suffix, key) {
  const t = el("div", "tile"), row = el("div", "trow");
  const tv = el("div", "tv", fmt(value, 2)); if (suffix) tv.append(el("small", null, suffix));
  row.append(labelWithHint(label, key), tv);
  const bar = el("div", "bar"), i = el("i");
  i.style.width = (max > 0 ? Math.min(100, (Number(value) || 0) / max * 100) : 0) + "%";
  bar.append(i); t.append(row, bar); return t;
}

function totalCell(labelText, value, key) {
  const d = el("div"); d.append(el("b", null, typeof value === "string" ? value : fmt(value)));
  const s = el("span"); s.append(el("span", null, labelText));
  if (key) s.append(hint(key));
  d.append(s); return d;
}

// ====== СКАЧАТЬ PDF ======
const LIB_HTML2IMG = "https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js";
const LIB_JSPDF    = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
const loaded = {};
function loadScript(src) {
  return loaded[src] || (loaded[src] = new Promise((ok, fail) => {
    const s = document.createElement("script"); s.src = src; s.onload = ok;
    s.onerror = () => { delete loaded[src]; fail(new Error("Не удалось загрузить " + src)); };
    document.head.append(s);
  }));
}

const blobToDataURL = b => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = fail; r.readAsDataURL(b); });
async function urlToDataURL(u) {
  const r = await fetch(u, { mode: "cors", cache: "reload" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return blobToDataURL(await r.blob());
}

// Шрифт Oswald (кириллица + латиница) вшиваем в картинку, иначе в PDF будет другой шрифт
let fontCssCache = null;
async function fontEmbedCss() {
  if (fontCssCache != null) return fontCssCache;
  try {
    const href = [...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.href).find(h => h.includes("fonts.googleapis.com"));
    if (!href) return (fontCssCache = "");
    const css = await (await fetch(href)).text();
    const blocks = css.split("/* ").slice(1).filter(b => /^(cyrillic|latin) \*\//.test(b)).map(b => "/* " + b);
    let out = blocks.join("\n");
    for (const u of new Set([...out.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))) {
      out = out.split(u).join(await urlToDataURL(u));
    }
    return (fontCssCache = out);
  } catch (e) { return ""; }   // без шрифта PDF всё равно сделается, но с запасным шрифтом
}

// Фото игрока → data:URL, иначе браузер может не отдать его при «фотографировании» карточки
async function inlineImages(root) {
  for (const img of root.querySelectorAll("img")) {
    try { img.src = await urlToDataURL(img.currentSrc || img.src); }
    catch (e) { img.replaceWith(el("div", "ph", "👤")); }
  }
}

// Карточка → страница A4 (только карточка на тёмно-зелёном фоне) → объект jsPDF
async function cardToPdf(card) {
  await Promise.all([loadScript(LIB_HTML2IMG), loadScript(LIB_JSPDF)]);
  const fontCSS = await fontEmbedCss();

  const holder = el("div", "pdf-holder");
  try {
    const sheet = el("div", "pdf-sheet");
    const clone = card.cloneNode(true);
    await inlineImages(clone);
    sheet.append(clone);
    holder.append(sheet); document.body.append(holder);

    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const box = clone.querySelector(".namebox"), nm = clone.querySelector(".nm");
    if (box && nm) fitName(box, nm);

    const opts = { pixelRatio: 3, quality: 0.95, width: 794, height: 1123, fontEmbedCSS: fontCSS || undefined };
    // Safari с первого раза часто рисует пустые картинки — делаем «прогревочный» проход
    if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await htmlToImage.toJpeg(sheet, opts);
    const dataUrl = await htmlToImage.toJpeg(sheet, opts);

    const pdf = new window.jspdf.jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    pdf.addImage(dataUrl, "JPEG", 0, 0, 210, 297);
    return pdf;
  } finally { holder.remove(); }
}

const safeName = s => String(s).replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim() || "card";

async function downloadPdf(card, playerName, season, btn) {
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = "Готовлю PDF…";
  try {
    const pdf = await cardToPdf(card);
    pdf.save(safeName([playerName, season].filter(Boolean).join(" — ")) + ".pdf");
  } catch (e) {
    console.error(e);
    alert("Не получилось создать PDF: " + e.message);
  } finally {
    btn.disabled = false; btn.textContent = label;
  }
}

// Строит DOM карточки игрока (без вставки на страницу)
function buildCard(s, yearForLabel, ach) {
  const card = el("div", "card"), top = el("div", "top"), left = el("div", "left");
  left.append(el("div", "rating", fmt(s.rating, 1)), el("div", "rl", "РЕЙТИНГ"));
  const prod = el("div", "prod2");
  prod.append(el("div", "rating", fmt(s.productivity_value, 0)), el("div", "rl", "ЦЕННОСТЬ В СЕЗОНЕ")); left.append(prod);

  const photo = el("div", "photo");
  if (s.photo_url) {
    const img = new Image(); img.alt = s.player_name;
    img.onerror = () => photo.replaceChildren(el("div", "ph", "👤"));
    img.src = isUrl(s.photo_url) ? s.photo_url : pub(PHOTO_BUCKET, s.photo_url);
    photo.append(img);
  } else photo.append(el("div", "ph", "👤"));
  top.append(left, photo);

  const box = el("div", "namebox"), nm = el("span", "nm", s.player_name); box.append(nm);

  const season = (s.year != null && s.year !== "") ? String(s.year) : (yearForLabel ? String(yearForLabel) : null);
  card.append(top, box, el("div", "league", "Лига Пивных Животов"));
  if (season) card.append(el("div", "season", "Сезон " + season));
  if (ach) {
    // «звание — расшифровка — цифра»: звание отдельной строкой, ниже расшифровка и цифра
    const parts = String(ach).split(" — ");
    const box = el("div", "ach");
    if (parts.length >= 2) { box.append(el("b", null, parts[0]), el("span", null, parts.slice(1).join(" — "))); }
    else box.append(el("b", null, ach));
    card.append(box);
  }

  const isGK = !!s.is_goalkeeper;
  const stats = el("div", "stats");
  [["ГОЛЫ", s.goals], ["ПАСЫ", s.assists], isGK ? ["СУХИЕ МАТЧИ", s.gk_dry_matches] : ["Г+П", s.goal_assists],
   ["ТУРЫ", s.played_tours], ["ОЧКИ", s.points], ["ПОСЕЩЕНИЕ", s.attendance_pct == null ? null : fmt(s.attendance_pct, 0) + "%"]]
    .forEach(([label, v]) => { const r = el("div", "stat", typeof v === "string" ? v : fmt(v)); r.append(el("span", null, label)); stats.append(r); });
  card.append(stats);
  return { card, box, nm, season };
}

function render(s, yearForLabel, ach) {
  const root = document.getElementById("root");
  root.replaceChildren();
  if (!s) { root.append(el("p", "err", "Нет данных по этому игроку за выбранный сезон")); return; }

  const { card, box, nm, season } = buildCard(s, yearForLabel, ach);
  const isGK = !!s.is_goalkeeper;

  const side = el("div", "side");

  const avg = el("div", "panel");
  const avgTitle = el("div", "ptitle"); avgTitle.append(el("span", null, "В среднем за тур"), hint("avg"));
  avg.append(avgTitle,
    tile("Очки", s.avg_points_per_tour, 3, null, "points"),
    tile("Голы", s.avg_goals_per_tour, MAX.avg_goals_per_tour),
    tile("Пасы", s.avg_assists_per_tour, MAX.avg_assists_per_tour),
    isGK ? tile("Сухие матчи", s.avg_dry_per_tour, MAX.avg_dry_per_tour, null, "dry")
         : tile("Г+П",  s.avg_goal_assists_per_tour, MAX.avg_goal_assists_per_tour, null, "goalAssists"));

  const att = el("div", "panel"); att.append(el("div", "ptitle", "Оценка"));
  att.append(
    tile("Рейтинг",  s.rating, 100, null, "rating"),
    tile("Ценность в сезоне", s.productivity_value, 100, null, "value"));

  const tot = el("div", "panel"); tot.append(el("div", "ptitle", "Всего"));
  const g = el("div", "totals");
  g.append(
    totalCell("ГОЛЫ", s.goals),
    totalCell("ПАСЫ", s.assists),
    isGK ? totalCell("СУХИЕ МАТЧИ", s.gk_dry_matches, "dry") : totalCell("Г+П",  s.goal_assists, "goalAssists"),
    totalCell("ТУРЫ", s.played_tours),
    totalCell("ОЧКИ", s.points, "points"),
    totalCell("ПОСЕЩЕНИЕ", s.attendance_pct == null ? null : fmt(s.attendance_pct, 0) + "%", "attendance"));
  tot.append(g);

  side.append(avg, att, tot);

  const cardCol = el("div", "cardcol");
  const dl = el("button", "dl", "⬇ Скачать PDF"); dl.type = "button";
  dl.addEventListener("click", () => downloadPdf(card, s.player_name, season, dl));
  cardCol.append(card, dl);

  root.append(cardCol, side);
  fitName(box, nm);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitName(box, nm));
}

document.addEventListener("click", () => document.querySelectorAll(".hint.open").forEach(x => x.classList.remove("open")));
document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll(".hint.open").forEach(x => x.classList.remove("open")); });

// ====== МУЗЫКА ======
const audio = new Audio(); audio.loop = true;
const btn = document.getElementById("music"), link = document.getElementById("trackLink");
let hasTrack = false, userPaused = false;
const sync = () => { btn.textContent = audio.paused ? "♪" : "❚❚"; btn.classList.toggle("on", !audio.paused); };
audio.onplay = audio.onpause = sync;
audio.onerror = () => { hasTrack = false; btn.hidden = true; };
function tryPlay() { if (hasTrack && !userPaused) audio.play().catch(() => {}); }
btn.onclick = () => { if (audio.paused) { userPaused = false; audio.play().catch(() => {}); } else { userPaused = true; audio.pause(); } };
["pointerdown", "keydown"].forEach(ev => addEventListener(ev, e => {
  if (e.target.closest && e.target.closest("#music")) return;
  if (audio.paused) tryPlay();
}));

function setMusic(v) {
  audio.pause(); hasTrack = false; btn.hidden = true; link.hidden = true;
  if (!v) return;
  if (isUrl(v) && !/\.(mp3|m4a|aac|ogg|wav|webm)(\?|$)/i.test(v) && !v.includes("/storage/v1/object/")) {
    link.href = v; link.hidden = false; return;
  }
  audio.src = isUrl(v) ? v : pub(MUSIC_BUCKET, v);
  hasTrack = true; btn.hidden = false; sync(); tryPlay();
}

// ====== УПРАВЛЕНИЕ ======
const picker = document.getElementById("picker");
const seasonPicker = document.getElementById("seasonPicker");
const REFRESH_MS = 10000;
let lastSig = "", curMusic;

function currentSelection() { return { id: picker.value, year: seasonPicker.value }; }

async function rebuildPlayerList(year) {
  const players = await getPlayersWithAttendance(year);

  const prevId = picker.value;
  picker.replaceChildren();
  players.forEach(p => {
    const valStr = p.value == null ? "—" : Number(p.value).toFixed(1);
    const o = el("option", null, `${p.name} — Ценность в сезоне ${valStr}`);
    o.value = p.id;
    picker.append(o);
  });

  if (prevId && players.some(p => p.id === prevId)) picker.value = prevId;
}

async function show() {
  const { id, year } = currentSelection();
  if (!id) return;
  try {
    const [s, ach] = await Promise.all([getStats(id, year), getAchievement(id, year)]);
    lastSig = JSON.stringify([s, MAX, year, ach]); render(s, year, ach);
    getMusicLink(id).then(m => { if (id === picker.value) { curMusic = m; setMusic(m); } })
                    .catch(() => { curMusic = null; setMusic(null); });
  } catch (e) { document.getElementById("root").replaceChildren(el("p", "err", e.message)); }
}

let busy = false;
async function refresh() {
  if (busy || document.hidden || !picker.value) return;
  busy = true;
  const { id, year } = currentSelection();
  try {
    const [s, , ach] = await Promise.all([getStats(id, year), loadMax(year), getAchievement(id, year)]);
    const sig = JSON.stringify([s, MAX, year, ach]);
    if (id === picker.value && seasonPicker.value === year && sig !== lastSig) { lastSig = sig; render(s, year, ach); }
    const m = await getMusicLink(id);
    if (id === picker.value && m !== curMusic) { curMusic = m; setMusic(m); }
  } catch (e) {}
  finally { busy = false; }
}
setInterval(refresh, REFRESH_MS);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

(async () => {
  try {
    const seasons = await getSeasons();

    seasons.forEach(y => { const o = el("option", null, y); o.value = y; seasonPicker.append(o); });

    const qs = new URLSearchParams(location.search);
    const qid = qs.get("id"), qyear = qs.get("year") || qs.get("season");
    if (qyear && seasons.includes(qyear)) seasonPicker.value = qyear;
    const currentYear = seasonPicker.value || seasons[0] || "";

    await Promise.all([rebuildPlayerList(currentYear), loadMax(currentYear)]);

    if (qid && [...picker.options].some(o => o.value === qid)) picker.value = qid;

    picker.onchange = show;
    seasonPicker.onchange = async () => {
      await Promise.all([rebuildPlayerList(seasonPicker.value), loadMax(seasonPicker.value)]);
      await show();
    };

    if (picker.value) show();
  } catch (e) { document.getElementById("root").append(el("p", "err", e.message)); }
})();
