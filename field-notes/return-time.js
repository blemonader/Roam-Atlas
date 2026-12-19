'use strict';
function minutesSinceMidnight(value) {
  const time = /^(\d{2}):(\d{2})$/.exec(value);
  if (!time || +time[1] > 23 || +time[2] > 59) return null;
  return +time[1] * 60 + +time[2];
}
function clock(minutes) {
  const pad = x => String(x).padStart(2, '0');
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
}
function returnPlan(arriveTime, departTime, walk, buffer) {
  const arrive = minutesSinceMidnight(arriveTime);
  const departure = minutesSinceMidnight(departTime);
  if (arrive === null || departure === null || ![walk, buffer].every(x => Number.isInteger(x) && x >= 0 && x <= 180)) {
    return { kind: 'invalid' };
  }
  if (departure <= arrive) return { kind: 'out-of-order' };
  const turn = departure - walk - buffer;
  if (turn <= arrive) return { kind: 'too-tight' };
  return { kind: 'ok', turningTime: clock(turn), spare: turn - arrive };
}

if (typeof module !== 'undefined') module.exports = { returnPlan };
if (typeof document !== 'undefined') {
  const form = document.getElementById('return-form');
  const result = document.getElementById('return-result');
  document.getElementById('return-widget').hidden = false;
  form.addEventListener('input', () => {
    result.textContent = result.textContent ? '输入已改，点「算折返时间」重新计算。' : '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(form);
    const minute = field => {
      const value = fields.get(field);
      return value === '' || value === null ? NaN : Number(value);
    };
    const plan = returnPlan(fields.get('arrive'), fields.get('departure'), minute('walk'), minute('buffer'));
    if (plan.kind === 'ok') {
      result.textContent = '最晚 ' + plan.turningTime + ' 开始折返。预计到站后有 ' + plan.spare + ' 分钟，包含从终点走到折返点的时间。';
    } else if (plan.kind === 'out-of-order') {
      result.textContent = '返程发车需晚于到达时间；这张卡不计算跨夜行程。';
    } else if (plan.kind === 'too-tight') {
      result.textContent = '这一班车没留出散步的时间。先核对其他可行班次，或缩短散步路线。';
    } else {
      result.textContent = '请填好两项时刻，以及 0 到 180 之间的整分钟数。';
    }
  });
}
