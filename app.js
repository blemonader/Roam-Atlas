'use strict';
const $ = id => document.getElementById(id);
const storageKey = 'roam.museum.v1.notebook';
const byId = new Map(exhibits.map(item => [item.id, item]));
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let active = null;
let audioRun = null;
let audioContext = null;
let saved = new Set();
try {
  const value = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(value)) saved = new Set(value.filter(id => byId.has(id)));
} catch {} // The exhibit still works if storage is disabled.
const route = (id, stop = 1) => '#exhibit/' + id + '/' + stop;
const two = n => String(n).padStart(2, '0');

$('cards').innerHTML = exhibits.map(e =>
  '<a class="card" data-theme="' + e.id + '" href="' + route(e.id) + '">' +
  '<div class="card-art" aria-hidden="true"><svg viewBox="0 0 300 114" fill="none" stroke="currentColor">' + e.art + '</svg></div>' +
  '<div class="card-body"><p class="eyebrow">展厅 ' + e.number + ' / ' + e.theme + '</p><h3>' + e.title +
  '</h3><p>' + e.lead + '</p><div class="card-footer"><span>进入展厅</span><span aria-hidden="true">↗</span></div></div></a>'
).join('');

function renderSaved() {
  $('count').textContent = saved.size;
  $('saved').innerHTML = saved.size ? '<ul class="saved-list">' + [...saved].map(id => {
    const e = byId.get(id);
    return '<li><a href="' + route(id) + '">' + e.title + '</a><button type="button" data-remove="' + id +
      '" aria-label="从旅册移除' + e.title + '">移除</button></li>';
  }).join('') + '</ul>' : '<p class="empty">旅册还是空的。进入展厅后，挑一条让你想出门的路线。</p>';
  if (active) {
    const isSaved = saved.has(active.e.id);
    $('save').textContent = isSaved ? '已存入旅册' : '存入旅册';
    $('save').setAttribute('aria-pressed', String(isSaved));
  }
}
function changeSaved(id, keep) {
  if (!byId.has(id)) return;
  if (keep) saved.add(id); else saved.delete(id);
  try { localStorage.setItem(storageKey, JSON.stringify([...saved])); } catch {}
  renderSaved();
}
function renderRoute(move) {
  if (/^#(?:guide\/[0-7](?:\/[0-2])?|cities|ideas(?:\/[0-3])?|saved|sources)$/.test(location.hash)) {
    location.replace(new URL('./guides/' + location.hash, location.href).href);
    return;
  }
  const match = /^#exhibit\/([a-z]+)\/([1-3])$/.exec(location.hash);
  const e = match && byId.get(match[1]);
  stopSound();
  if (!e) {
    active = null;
    $('exhibit').hidden = true;
    document.title = '漫游志｜线上旅行博物馆';
    const anchor = location.hash.slice(1);
    if (move && ['galleries','notebook','about','top'].includes(anchor)) {
      $(anchor).scrollIntoView({behavior:reduceMotion() ? 'instant' : 'smooth', block:'start'});
    }
    return;
  }
  const index = Number(match[2]) - 1;
  const stop = e.stops[index];
  active = {e, index, stop};
  const box = $('exhibit');
  box.dataset.theme = e.id;
  box.hidden = false;
  $('exhibit-label').textContent = '展厅 ' + e.number + ' / ' + e.theme;
  $('exhibit-title').textContent = e.title;
  $('exhibit-lede').textContent = e.lead;
  $('stops').innerHTML = e.stops.map((step,i) => '<a href="' + route(e.id,i+1) + '"' +
    (i === index ? ' aria-current="step"' : '') + '><b>' + two(i+1) + '</b> ' + step.name + '</a>').join('');
  $('stop-kicker').textContent = '第 ' + (index+1) + ' 站 / 03';
  $('stop-title').textContent = stop.title;
  $('stop-story').textContent = stop.story;
  $('stop-prompt').textContent = '可以带走的观察：' + stop.prompt;
  $('sound-meta').textContent = stop.sound + '｜合成声景，非现场录音';
  $('sound-status').textContent = '';
  $('next').href = index === 2 ? '#notebook' : route(e.id,index+2);
  $('next').textContent = index === 2 ? '查看旅册 →' : '下一站 →';
  document.title = e.title + '｜漫游志';
  renderSaved();
  if (move) {
    const heading = $('exhibit-title');
    heading.focus({preventScroll:true});
    box.scrollIntoView({behavior:reduceMotion() ? 'instant' : 'smooth', block:'start'});
  }
}
$('save').addEventListener('click', () => {
  if (active) changeSaved(active.e.id, !saved.has(active.e.id));
});
$('saved').addEventListener('click', event => {
  const button = event.target.closest('button[data-remove]');
  if (!button) return;
  changeSaved(button.dataset.remove, false);
  const next = $('saved').querySelector('button');
  if (next) next.focus();
  else { $('notebook-title').tabIndex = -1; $('notebook-title').focus(); }
});

// Waveforms are generated in this browser. No recordings or samples are fetched.
function stopSound(message = '') {
  if (audioRun) {
    const run = audioRun;
    audioRun = null;
    run.source.onended = null;
    try { run.source.stop(); } catch {}
    run.source.disconnect();
  }
  $('sound').textContent = '播放环境声';
  $('sound').setAttribute('aria-pressed', 'false');
  if (message) $('sound-status').textContent = message;
}
const envelope = (t,center,width) => Math.exp(-Math.pow((t-center)/width,2));
function synthesize(ctx,style) {
  const seconds = 9;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1,rate * seconds,rate);
  const samples = buffer.getChannelData(0);
  let seed = 1234567;
  let filtered = 0;
  let softer = 0;
  const tau = 2 * Math.PI;
  for (let i=0;i<samples.length;i++) {
    const t=i/rate;
    seed = (1664525 * seed + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    filtered += .012 * (noise-filtered);
    softer += .002 * (noise-softer);
    const fade=Math.min(t/.5, 1, (seconds-t)/.65);
    let wave=0;
    if (style==='engine') wave = .12 * Math.sin(tau*(43*t + .42*t*t)) * (.72+.28*Math.sin(5*t)) + .65*softer
      + .09*envelope(t,5.9,.22)*Math.sin(tau*685*t);
    if (style==='wind') wave = filtered * (.5+.35*Math.sin(1.38*t)) + .56*softer;
    if (style==='bell') wave = .07*Math.sin(tau*725*t)*(envelope(t,1.4,.2)+envelope(t,3,.3))
      + .06*Math.sin(tau*518*t)*envelope(t,3.2,.29) + .5*softer;
    if (style==='taps') wave = .26*(filtered + .13*noise) * [.8,1.2,2.4,3.9,4.1,5.4,6.7,7.2]
      .reduce((sum,start)=>sum+envelope(t,start,.075),0) + .35*filtered;
    if (style==='steam') wave = .42*filtered*(.45+.54*envelope(t,5.2,2.7)) + .012*Math.sin(tau*390*t)*envelope(t,6.8,.5);
    if (style==='wave') wave = (.75*filtered+.4*softer) * (.23+.7*Math.pow((1+Math.cos(1.55*t))/2,2));
    samples[i] = fade * wave;
  }
  return buffer;
}
$('sound').addEventListener('click', async () => {
  if (!active) return;
  if (audioRun) { stopSound('已停止。'); return; }
  const selected = active;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) { $('sound-status').textContent = '这个浏览器不支持播放合成声景。'; return; }
  $('sound').disabled = true;
  try {
    audioContext ||= new AudioContext();
    await audioContext.resume();
    if (selected !== active) return;
    const source = audioContext.createBufferSource();
    source.buffer = synthesize(audioContext,selected.stop.style);
    source.connect(audioContext.destination);
    audioRun = {source};
    source.onended = () => { if (audioRun?.source === source) stopSound('播放结束。'); };
    source.start();
    $('sound').textContent = '停止环境声';
    $('sound').setAttribute('aria-pressed','true');
    $('sound-status').textContent = '正在播放约 9 秒的合成声景。';
  } catch {
    stopSound('播放没有启动，请重试。');
  } finally {
    $('sound').disabled = false;
  }
});
window.addEventListener('hashchange', () => renderRoute(true));
window.addEventListener('pagehide', () => stopSound());
renderSaved();
renderRoute(Boolean(location.hash.startsWith('#exhibit/')));
